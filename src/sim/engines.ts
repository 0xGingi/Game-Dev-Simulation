// Custom engines: research component levels, then build named engines (as projects) from them.
// Reviews judge an engine by the components a genre cares about; Tools speed development,
// Networking gates MMOs and packs more players per server. Engines can be licensed to rivals.
import { ENGINE_COMPONENTS, GENRE_BY_ID, MAX_ENGINE_LEVEL, eraLevel } from './data'
import { has, inflation, log, week, year } from './core'
import type { Engine, EngineLevels, EngineRef, State } from './types'

export type Component = keyof EngineLevels
export const COMPONENT_IDS = ENGINE_COMPONENTS.map(c => c.id) as Component[]

export const allLevels = (n: number) => Object.fromEntries(COMPONENT_IDS.map(c => [c, n])) as EngineLevels
export const engineRef = (e: Engine): EngineRef => ({ id: e.id, name: e.name, levels: { ...e.levels } })

/** Highest level of a component you have researched (level 1 is always known). */
export function researchedLevel(s: State, c: Component) {
  let level = 1
  while (level < MAX_ENGINE_LEVEL && has(s, `tech:${c}:${level + 1}`)) level++
  return level
}

/** Overall quality: the four content components (Networking and Tools are utility). */
export const engineQuality = (lv: EngineLevels) => (lv.graphics + lv.audio + lv.ai + lv.physics) / 4

/** Quality as players of a genre experience it: a rhythm game cares about audio, a racer about graphics and physics. */
export function genreQuality(lv: EngineLevels, genre: string) {
  const i = GENRE_BY_ID[genre].ideal
  const w = { graphics: i.graphics + 0.3 * i.world, audio: i.audio, ai: i.tech + 0.3 * i.gameplay, physics: 0.7 * i.world + 0.4 * i.gameplay }
  const total = w.graphics + w.audio + w.ai + w.physics || 1
  return (w.graphics * lv.graphics + w.audio * lv.audio + w.ai * lv.ai + w.physics * lv.physics) / total
}
/** How far an engine sits above (+) or below (−) what the era expects for this genre. */
export const engineLead = (s: State, lv: EngineLevels, genre: string) => genreQuality(lv, genre) - eraLevel(year(s))

export const toolsSpeed = (lv: EngineLevels) => 1 + 0.025 * (lv.tools - 1)
export const networkCapacity = (lv: EngineLevels) => 1 + 0.05 * (lv.network - 1)

const squares = (lv: EngineLevels) => COMPONENT_IDS.reduce((sum, c) => sum + lv[c] ** 2, 0)
export const engineCost = (s: State, lv: EngineLevels) => Math.round(squares(lv) * 4000 * inflation(s))
/** Work points the build needs; the team produces them from tech (mostly) and design skill. */
export const engineWork = (lv: EngineLevels) => squares(lv) * 3

/** What an engine is worth to a game: genre quality first, plus a little for Tools (and Networking, for MMOs). */
export const engineValue = (lv: EngineLevels, genre: string, online = false) =>
  genreQuality(lv, genre) + 0.05 * (lv.tools - 1) + (online ? 0.1 * (lv.network - 1) : 0)
/** "Graphics 5→6, Networking 4→5" */
export const levelChanges = (from: EngineLevels, to: EngineLevels) =>
  ENGINE_COMPONENTS.filter(c => from[c.id] !== to[c.id]).map(c => `${c.name} ${from[c.id]}→${to[c.id]}`).join(', ')

/** The engine that suits a genre best (or the best overall). `online` prefers engines that can run an MMO. */
export function bestEngine(s: State, genre?: string, online = false): Engine {
  const score = (e: Engine) => (genre ? engineValue(e.levels, genre, online) : engineQuality(e.levels) + 0.05 * e.levels.tools)
  const pool = online && s.engines.some(e => e.levels.network >= 2) ? s.engines.filter(e => e.levels.network >= 2) : s.engines
  return pool.reduce((a, b) => (score(b) > score(a) ? b : a))
}
export const engineById = (s: State, id: number | null | undefined) => s.engines.find(e => e.id === id)

export function starterEngine(s: State): Engine {
  return { id: s.nextId++, name: 'Starter Kit', levels: allLevels(1), built: week(s) }
}

/** Why an engine design can't be built (null = it can). Team/slot checks live with projects. */
export function engineDesignBlocker(s: State, name: string, lv: EngineLevels) {
  if (!name.trim()) return 'Name your engine.'
  for (const c of COMPONENT_IDS) if (lv[c] < 1 || lv[c] > researchedLevel(s, c)) return `Research ${ENGINE_COMPONENTS.find(x => x.id === c)!.name} ${lv[c]} first.`
  if (s.engines.some(e => COMPONENT_IDS.every(c => e.levels[c] === lv[c]))) return 'You already have an engine with exactly these levels.'
  if (s.cash < engineCost(s, lv)) return 'Not enough cash.'
  return null
}

// ---------- licensing ----------
/** Weekly income from renting an engine to rivals. Only modern engines find buyers. */
export function licensingIncome(s: State) {
  const e = engineById(s, s.licensedEngine)
  if (!e) return 0
  const q = engineQuality(e.levels)
  const lead = q - eraLevel(year(s))
  if (lead < 0) return 0
  const buyers = s.rivals.filter(r => !r.owned && r.founded <= year(s)).length
  return Math.round(400 * q ** 2 * (1 + 0.1 * (year(s) - 1)) * (1 + lead * 0.5) * buyers)
}
export function setLicensedEngine(s: State, id: number | null) {
  const e = engineById(s, id)
  if (e?.openSource) return // it's free; nobody pays for it
  s.licensedEngine = e ? e.id : null
  log(s, e ? `${e.name} is now available for licensing. Rivals will get better tech too.` : 'Engine licensing ended.')
}

// ---------- open source ----------
/** Fans won by open-sourcing an engine: only engines near the state of the art impress anyone. */
export const openEngineFans = (s: State, e: Engine) => Math.round(2000 * Math.max(0, engineQuality(e.levels) - eraLevel(year(s)) + 3) ** 2)
/** Weekly RP from community patches to your best open-source engine. */
export const communityRp = (s: State) => 2 * Math.max(0, ...s.engines.filter(e => e.openSource).map(e => engineQuality(e.levels)))
export function openSourceEngine(s: State, id: number) {
  const e = engineById(s, id)
  if (!e || e.openSource) return
  const fans = openEngineFans(s, e)
  e.openSource = true
  if (s.licensedEngine === id) s.licensedEngine = null
  s.fans += fans
  log(s, `${e.name} is now open source.${fans ? ` ${fans.toLocaleString()} developers and players cheer.` : ''} Community patches will earn you research; rivals can use it too.`, 'good')
}

export { eraLevel }
