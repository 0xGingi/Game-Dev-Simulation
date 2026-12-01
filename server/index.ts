import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createServer } from './app'

const dbPath = process.env.DB_PATH ?? 'data/saves.db'
mkdirSync(dirname(dbPath), { recursive: true })
const server = createServer({ dbPath, port: Number(process.env.PORT ?? 3000) })
console.log(`cloud save API listening on :${server.port} (db: ${dbPath})`)
