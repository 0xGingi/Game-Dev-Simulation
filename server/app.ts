// Cloud save API (and, in production, the built game). No accounts: a client-generated secret "sync key" is the
// credential. Only a SHA-256 hash of the key is stored. Saves are opaque gzip blobs (the client compresses).
import { Database } from 'bun:sqlite'
import { resolve, sep } from 'node:path'

export const SLOTS = ['auto', '0', '1', '2'] as const
const KEY_RE = /^[A-Za-z0-9_-]{32,64}$/
const MAX_SAVE_BYTES = 3 * 1024 * 1024
const MAX_META_CHARS = 600
const RATE = { windowMs: 60_000, reads: 120, writes: 30 }

interface Options {
  dbPath: string
  port: number
  /** Serve the built game from this folder (SPA fallback to index.html). */
  staticDir?: string
  /** Header set by a trusted proxy with the real client IP (e.g. fly-client-ip). Without one, the socket address is used. */
  clientIpHeader?: string
}

const COMPRESSIBLE = /\.(js|css|html|svg|json|webmanifest|txt)$/

/** Static files: fingerprinted /assets/ cache forever, everything else revalidates. Gzipped copies are cached in memory. */
function staticHandler(dir: string) {
  const root = resolve(dir)
  const gz = new Map<string, Uint8Array<ArrayBuffer>>() // ponytail: unbounded, fine for one small build folder
  return async (req: Request, pathname: string) => {
    let path = resolve(root, '.' + decodeURIComponent(pathname))
    if (path !== root && !path.startsWith(root + sep)) return new Response('not found', { status: 404 })
    let file = Bun.file(path)
    if (pathname.endsWith('/') || !(await file.exists())) { path = resolve(root, 'index.html'); file = Bun.file(path) }
    const headers: Record<string, string> = {
      'Content-Type': file.type,
      'Cache-Control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    }
    if (COMPRESSIBLE.test(path) && /\bgzip\b/.test(req.headers.get('accept-encoding') ?? '')) {
      let body = gz.get(path)
      if (!body) gz.set(path, (body = Bun.gzipSync(new Uint8Array(await file.arrayBuffer()))))
      return new Response(body, { headers: { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } })
    }
    return new Response(file, { headers })
  }
}


export function createServer({ dbPath, port, staticDir, clientIpHeader }: Options) {
  const serveStatic = staticDir ? staticHandler(staticDir) : null
  const db = new Database(dbPath, { create: true })
  db.run('PRAGMA journal_mode = WAL')
  db.run(`CREATE TABLE IF NOT EXISTS saves (
    owner TEXT NOT NULL, slot TEXT NOT NULL, meta TEXT NOT NULL, data BLOB NOT NULL, updated INTEGER NOT NULL,
    PRIMARY KEY (owner, slot))`)
  const list = db.query<{ slot: string; meta: string; updated: number; size: number }, [string]>(
    'SELECT slot, meta, updated, length(data) AS size FROM saves WHERE owner = ? ORDER BY slot')
  const get = db.query<{ data: Uint8Array<ArrayBuffer>; updated: number }, [string, string]>('SELECT data, updated FROM saves WHERE owner = ? AND slot = ?')
  const put = db.query('INSERT INTO saves (owner, slot, meta, data, updated) VALUES (?, ?, ?, ?, ?) ON CONFLICT(owner, slot) DO UPDATE SET meta = excluded.meta, data = excluded.data, updated = excluded.updated')
  const del = db.query('DELETE FROM saves WHERE owner = ? AND slot = ?')

  // ponytail: in-memory fixed-window rate limit; move to a shared store if this ever runs on more than one instance
  const hits = new Map<string, { start: number; reads: number; writes: number }>()
  const limited = (ip: string, write: boolean) => {
    const now = Date.now()
    let h = hits.get(ip)
    if (!h || now - h.start > RATE.windowMs) hits.set(ip, (h = { start: now, reads: 0, writes: 0 }))
    if (hits.size > 50_000) for (const [k, v] of hits) if (now - v.start > RATE.windowMs) hits.delete(k)
    return write ? ++h.writes > RATE.writes : ++h.reads > RATE.reads
  }

  const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
  const owner = (req: Request) => {
    const key = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''
    return KEY_RE.test(key) ? new Bun.CryptoHasher('sha256').update(key).digest('hex') : null
  }
  /** Keep only known, bounded meta fields; it is shown back to the player. */
  const cleanMeta = (raw: string | null) => {
    try {
      const m = JSON.parse(decodeURIComponent(raw ?? ''))
      const str = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '')
      const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
      const out = JSON.stringify({ company: str(m.company, 40), date: str(m.date, 40), cash: num(m.cash), games: num(m.games), savedAt: num(m.savedAt) })
      return out.length <= MAX_META_CHARS ? out : null
    } catch {
      return null
    }
  }

  return Bun.serve({
    port,
    maxRequestBodySize: MAX_SAVE_BYTES + 1024,
    async fetch(req, server) {
      const url = new URL(req.url)
      if (url.pathname === '/api/health') return json({ ok: true })
      if (serveStatic && !url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') return json({ error: 'method not allowed' }, 405)
        return serveStatic(req, url.pathname)
      }
      const m = url.pathname.match(/^\/api\/saves(?:\/([a-z0-9]+))?$/)
      if (!m) return json({ error: 'not found' }, 404)

      // Only trust a forwarding header we were told a proxy sets; otherwise clients could spoof it to dodge the limit.
      const ip = (clientIpHeader && req.headers.get(clientIpHeader)) || server.requestIP(req)?.address || 'unknown'
      if (limited(ip, req.method === 'PUT' || req.method === 'DELETE')) return json({ error: 'too many requests' }, 429)
      const who = owner(req)
      if (!who) return json({ error: 'missing or malformed sync key' }, 401)

      const slot = m[1]
      if (!slot) {
        if (req.method !== 'GET') return json({ error: 'method not allowed' }, 405)
        return json(list.all(who).map(r => ({ slot: r.slot, meta: JSON.parse(r.meta), updated: r.updated, size: r.size })))
      }
      if (!(SLOTS as readonly string[]).includes(slot)) return json({ error: 'unknown slot' }, 400)

      if (req.method === 'GET') {
        const row = get.get(who, slot)
        if (!row) return json({ error: 'empty slot' }, 404)
        return new Response(row.data, { headers: { 'Content-Type': 'application/gzip', 'X-Updated': String(row.updated), 'Cache-Control': 'no-store' } })
      }
      if (req.method === 'PUT') {
        const meta = cleanMeta(req.headers.get('x-save-meta'))
        if (!meta) return json({ error: 'bad meta' }, 400)
        const data = new Uint8Array(await req.arrayBuffer())
        if (data.length < 18 || data.length > MAX_SAVE_BYTES || data[0] !== 0x1f || data[1] !== 0x8b) return json({ error: 'save must be gzip, under 3MB' }, 400)
        const updated = Date.now()
        put.run(who, slot, meta, data, updated)
        return json({ ok: true, updated })
      }
      if (req.method === 'DELETE') {
        del.run(who, slot)
        return json({ ok: true })
      }
      return json({ error: 'method not allowed' }, 405)
    },
  })
}
