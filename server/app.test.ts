import { afterAll, expect, test } from 'bun:test'
import { createServer } from './app'

const server = createServer({ dbPath: ':memory:', port: 0 })
afterAll(() => server.stop(true))
const base = `http://localhost:${server.port}/api`
const key = 'k'.repeat(16) + crypto.randomUUID().replace(/-/g, '')
const auth = (k = key) => ({ Authorization: `Bearer ${k}` })
const meta = encodeURIComponent(JSON.stringify({ company: 'Test Co', date: 'Y3', cash: 1234, games: 5, savedAt: 1, evil: 'x'.repeat(5000) }))
const blob = Bun.gzipSync(JSON.stringify({ day: 100 }))

test('rejects requests without a valid key', async () => {
  expect((await fetch(`${base}/saves`)).status).toBe(401)
  expect((await fetch(`${base}/saves`, { headers: auth('short') })).status).toBe(401)
})

test('save, list, load and delete a slot', async () => {
  const put = await fetch(`${base}/saves/1`, { method: 'PUT', headers: { ...auth(), 'X-Save-Meta': meta }, body: blob })
  expect(put.status).toBe(200)
  const list = await (await fetch(`${base}/saves`, { headers: auth() })).json()
  expect(list).toHaveLength(1)
  expect(list[0].meta.company).toBe('Test Co')
  expect(list[0].meta.evil).toBeUndefined() // unknown meta fields are dropped
  const got = await fetch(`${base}/saves/1`, { headers: auth() })
  expect(JSON.parse(new TextDecoder().decode(Bun.gunzipSync(new Uint8Array(await got.arrayBuffer()))))).toEqual({ day: 100 })
  // another key cannot see it
  const other = await (await fetch(`${base}/saves`, { headers: auth('z'.repeat(40)) })).json()
  expect(other).toHaveLength(0)
  expect((await fetch(`${base}/saves/1`, { method: 'DELETE', headers: auth() })).status).toBe(200)
  expect((await fetch(`${base}/saves/1`, { headers: auth() })).status).toBe(404)
})

test('rejects unknown slots and non-gzip bodies', async () => {
  expect((await fetch(`${base}/saves/9`, { method: 'PUT', headers: { ...auth(), 'X-Save-Meta': meta }, body: blob })).status).toBe(400)
  expect((await fetch(`${base}/saves/0`, { method: 'PUT', headers: { ...auth(), 'X-Save-Meta': meta }, body: '{"day":1}'.repeat(5) })).status).toBe(400)
})
