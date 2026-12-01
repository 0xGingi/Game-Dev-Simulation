import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createServer } from './app'

const dbPath = process.env.DB_PATH ?? 'data/saves.db'
mkdirSync(dirname(dbPath), { recursive: true })
const staticDir = process.env.STATIC_DIR || undefined
const server = createServer({ dbPath, port: Number(process.env.PORT ?? 3000), staticDir, clientIpHeader: process.env.CLIENT_IP_HEADER || undefined })
console.log(`listening on :${server.port} (db: ${dbPath}${staticDir ? `, serving ${staticDir}` : ''})`)
