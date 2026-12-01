// Cloud saves via the /api server. The sync key lives only in this browser (and wherever the player copies it).
import { dateLabel, migrate } from './sim/engine'
import type { State } from './sim/types'

const KEY = 'gds-cloud-key'
const AUTO = 'gds-cloud-auto'
const API = '/api/saves'
export const CLOUD_SLOTS = ['auto', '0', '1', '2'] as const
export type CloudSlot = (typeof CLOUD_SLOTS)[number]
export interface CloudSave { slot: CloudSlot; updated: number; size: number; meta: { company: string; date: string; cash: number; games: number; savedAt: number } }

const ls = {
  get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch { /* storage blocked */ } },
}

export const syncKey = () => ls.get(KEY)
export const isValidKey = (k: string) => /^[A-Za-z0-9_-]{32,64}$/.test(k.trim())
export function createKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(24)) // 192 bits
  const key = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  ls.set(KEY, key)
  return key
}
export const linkKey = (k: string) => ls.set(KEY, k.trim())
export const unlink = () => { ls.set(KEY, null); ls.set(AUTO, null) }
export const autoSyncOn = () => ls.get(AUTO) === '1'
export const setAutoSync = (on: boolean) => ls.set(AUTO, on ? '1' : '0')

let status: { busy: boolean; error: string | null; lastSync: number | null } = { busy: false, error: null, lastSync: null }
export const cloudStatus = () => status

async function call(path: string, init: RequestInit = {}) {
  const key = syncKey()
  if (!key) throw new Error('Cloud sync is not set up on this device.')
  const res = await fetch(`${API}${path}`, { ...init, headers: { ...init.headers, Authorization: `Bearer ${key}` } })
  if (!res.ok) {
    const msg = await res.json().then((b: { error?: string }) => b.error, () => null)
    throw new Error(res.status === 429 ? 'Too many requests — try again in a minute.' : msg ?? `Cloud error (${res.status})`)
  }
  return res
}

const gzip = (text: string) => new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
const gunzip = (data: ArrayBuffer) => new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).text()

export async function listCloud(): Promise<CloudSave[]> {
  return (await call('')).json()
}

export async function uploadCloud(slot: CloudSlot, s: State) {
  status = { ...status, busy: true }
  try {
    const meta = { company: s.company, date: dateLabel(s), cash: Math.round(s.cash), games: s.games.length, savedAt: Date.now() }
    await call(`/${slot}`, { method: 'PUT', headers: { 'X-Save-Meta': encodeURIComponent(JSON.stringify(meta)) }, body: await gzip(JSON.stringify(s)) })
    status = { busy: false, error: null, lastSync: Date.now() }
  } catch (e) {
    status = { ...status, busy: false, error: (e as Error).message }
    throw e
  }
}

/** Download a cloud save and return it as JSON text (the store validates and migrates it). */
export async function downloadCloud(slot: CloudSlot) {
  const text = await gunzip(await (await call(`/${slot}`)).arrayBuffer())
  migrate(JSON.parse(text)) // fail fast here if it isn't a save
  return text
}

export const deleteCloud = (slot: CloudSlot) => call(`/${slot}`, { method: 'DELETE' })

const AUTO_EVERY_MS = 60_000
/** Called after each autosave: pushes to the 'auto' cloud slot at most once a minute. */
export function maybeAutoUpload(s: State) {
  if (!autoSyncOn() || !syncKey() || status.busy) return
  if (status.lastSync && Date.now() - status.lastSync < AUTO_EVERY_MS) return
  uploadCloud('auto', s).catch(() => { /* surfaced through cloudStatus() */ })
}
