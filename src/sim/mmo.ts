// MMO live operations: servers, the live team's work (patches, expansions, engine upgrades, features),
// live events, population flows and monetization.
import { GENRE_BY_ID, MMO_EVENTS, MMO_FEATURE_BY_ID, REGION_BY_ID, SERVER_TIERS, eraLevel, type MmoEffects, type MmoFeature } from './data'
import { clamp, defaultPrice, earn, has, inflation, log, platformById, platformUsers, pushCapped, spend, year } from './core'
import { bestEngine, engineById, engineRef, engineValue, genreQuality, levelChanges, networkCapacity, toolsSpeed } from './engines'
import { contentRate, teamOn } from './staff'
import type { EngineLevels, EngineRef, Game, Mmo, MmoModel, State } from './types'

/** Players one server holds: server tech research, the hardware generation and the engine's networking. */
export const serverCapacity = (s: State, m: Mmo) => (has(s, 'servertech') ? 3750 : 2500) * (1 + 0.3 * (m.serverTier - 1)) * networkCapacity(m.engine.levels)
export const serverCost = (s: State, m: Mmo) => (has(s, 'servertech') ? 3000 : 4000) * (1 + 0.12 * (m.serverTier - 1))
export const CONCURRENCY = 0.25
export const patchNeed = (m: Mmo) => 60 + m.expansions * 20
export const totalServers = (m: Mmo) => Object.values(m.regions).reduce((a, b) => a + b, 0)
/** Share of the world's players living in regions you host. */
export const coverage = (m: Mmo) => Object.keys(m.regions).reduce((sum, r) => sum + REGION_BY_ID[r].share, 0)
/** Players connect to their own region if it is open, otherwise they spread over open regions (with lag). */
export const regionPlayers = (m: Mmo, r: string) => (m.players * REGION_BY_ID[r].share) / Math.max(0.01, coverage(m))
export const regionLoad = (s: State, m: Mmo, r: string) => (regionPlayers(m, r) * CONCURRENCY) / Math.max(1, (m.regions[r] ?? 0) * serverCapacity(s, m))
export const regionCost = (s: State, r: string) => Math.round(REGION_BY_ID[r].cost * inflation(s))
export const serversNeeded = (s: State, m: Mmo, r: string) => Math.max(1, Math.ceil((regionPlayers(m, r) * CONCURRENCY) / serverCapacity(s, m) / 0.85))

// ---------- features & engine ----------
const ZERO: Required<MmoEffects> = { sat: 0, churn: 0, joins: 0, potential: 0, shop: 0, revenue: 0, decay: 0, wom: 0, pain: 0, returning: 0, viewers: 0 }
/** Sum of every built feature's effects. */
export function mmoMods(m: Mmo): Required<MmoEffects> {
  const out = { ...ZERO }
  for (const id of m.features) for (const [k, v] of Object.entries(MMO_FEATURE_BY_ID[id]?.fx ?? {})) out[k as keyof MmoEffects] += v ?? 0
  return out
}
/** How far the world's engine sits behind what the era expects for its genre (negative = ahead). */
export const engineGap = (s: State, gm: Game) => eraLevel(year(s)) - genreQuality(gm.mmo!.engine.levels, gm.genre)
const engineSat = (gap: number) => (gap > 0 ? -Math.min(20, gap * 6) : Math.min(3, -gap * 3))
const engineReach = (gap: number) => (gap > 0 ? Math.max(0.5, 1 - gap * 0.1) : 1)

export function mmoPotential(s: State, gm: Game) {
  const m = gm.mmo!
  const users = gm.platforms.reduce((sum, gp) => { const p = platformById(s, gp.id); return sum + platformUsers(s, p) * p.spend }, 0)
  const reach = m.model === 'f2p' ? 2.5 : m.model === 'b2p' ? 1.3 : 1
  const franchise = gm.entry > 1 ? 1.15 : 1
  const lag = coverage(m) + 0.5 * (1 - coverage(m)) // unserved regions still play, but far fewer of them
  const extras = (1 + mmoMods(m).potential) * engineReach(engineGap(s, gm))
  return users * GENRE_BY_ID[gm.genre].mmoFit * 0.06 * (gm.userScore / 10) ** 3 * reach * franchise * lag * extras
}

export function launchMmo(s: State, gm: Game, model: MmoModel, engine: EngineRef = engineRef(bestEngine(s, gm.genre, true))): Mmo {
  const m: Mmo = {
    model, subPrice: 15, shop: model === 'f2p' ? 0.4 : 0.1, players: 0, lapsed: 0, peak: 0, regions: { na: 1 },
    freshness: 100, satisfaction: 70, content: 0, patchNo: 0, work: null, focus: 0.7, expansions: 0,
    engine, serverTier: 1, features: [], cooldowns: {}, online: true, weeksLive: 0, history: [], lastLoad: 0,
  }
  gm.mmo = m
  m.players = Math.round(mmoPotential(s, gm) * 0.15 * (1 + gm.hype / 50) + s.fans * 0.1)
  m.regions.na = serversNeeded(s, m, 'na')
  spend(s, m.regions.na * serverCost(s, m) * 2, 'servers') // initial hardware
  return m
}

export function monetizationPain(m: Mmo) {
  const base = m.model === 'sub' ? clamp((m.subPrice - 10) / 20, 0, 1) + m.shop * 0.5 : m.model === 'f2p' ? m.shop ** 1.5 : 0.05 + m.shop * 0.6
  return base + mmoMods(m).pain
}

const bringBack = (m: Mmo, share: number) => {
  const back = Math.round(m.lapsed * share * (1 + mmoMods(m).returning))
  m.lapsed -= back
  m.players += back
  return back
}

/** Finish whatever the live team was building. */
function completeWork(s: State, gm: Game) {
  const m = gm.mmo!
  const w = m.work!
  m.work = null
  if (w.kind === 'expansion') {
    m.expansions++
    m.freshness = 100
    m.satisfaction = Math.min(100, m.satisfaction + 15)
    const back = bringBack(m, 0.35)
    if (m.model !== 'f2p') {
      const box = (m.players * 0.5 + back) * defaultPrice(s, 'small') * 1.5 * 0.7 * (1 - gm.pubCut)
      earn(s, box, 'mmo')
      gm.revenue += box
    }
    log(s, `Expansion ${m.expansions} for "${gm.name}" launched! ${back.toLocaleString()} lapsed players return.`, 'good')
  } else if (w.kind === 'engine') {
    const e = engineById(s, w.target)
    if (e) m.engine = engineRef(e)
    m.freshness = Math.min(100, m.freshness + 25)
    m.satisfaction = Math.min(100, m.satisfaction + 10)
    gm.userScore = clamp(gm.userScore + 0.3, 1, Math.max(gm.userScore, Math.min(10, gm.score + 1.5)))
    const back = bringBack(m, 0.15)
    log(s, `"${gm.name}" now runs on the ${m.engine.name} engine. ${back.toLocaleString()} players come back to see the new look.`, 'good')
  } else if (w.id) {
    m.features.push(w.id)
    m.freshness = Math.min(100, m.freshness + 10)
    log(s, `"${gm.name}" added ${MMO_FEATURE_BY_ID[w.id].name.toLowerCase()}.`, 'good')
  }
}

/** Content points the live team makes per week; engine Tools speed it up. */
export const liveRate = (s: State, gm: Game) =>
  teamOn(s, `live:${gm.id}`).reduce((sum, e) => sum + contentRate(s, e), 0) * toolsSpeed(gm.mmo!.engine.levels)

export function mmoWeek(s: State, gm: Game) {
  const m = gm.mmo!
  if (!m.online) return
  m.weeksLive++
  const mods = mmoMods(m)
  const production = liveRate(s, gm)
  const keep = 1 - gm.pubCut

  // content pipeline: patches keep the world fresh; the work slot builds big things
  if (m.work) {
    m.work.progress += production * m.focus
    m.content += production * (1 - m.focus)
    if (m.work.progress >= m.work.need) completeWork(s, gm)
  } else m.content += production
  if (m.content >= patchNeed(m)) {
    m.content -= patchNeed(m)
    m.patchNo++
    m.freshness = Math.min(100, m.freshness + 20)
    gm.bugs *= 0.75
    log(s, `"${gm.name}" content update ${m.expansions + 1}.${m.patchNo} is live.`)
  }
  m.freshness = Math.max(0, m.freshness - (3.5 + m.players / 2e6) * Math.max(0.3, 1 + mods.decay))

  // servers: each open region carries its own players plus a slice of the unserved ones
  const cover = coverage(m)
  let serverQ = 0
  let outage = false
  m.lastLoad = 0
  for (const r of Object.keys(m.regions)) {
    const load = regionLoad(s, m, r)
    m.lastLoad = Math.max(m.lastLoad, load)
    serverQ += (REGION_BY_ID[r].share / cover) * (load <= 0.85 ? 1 : clamp(1 - (load - 0.85) * 1.5, 0, 1))
    if (load > 1.3 + 0.05 * (m.serverTier - 1) && Math.random() < 0.5) {
      outage = true
      log(s, `"${gm.name}" ${REGION_BY_ID[r].name} servers crashed under load! Players are furious.`, 'bad')
    }
  }
  const lagPenalty = (1 - cover) * 25

  // satisfaction drifts towards a target built from the live-ops levers
  const bugQ = 1 - Math.min(1, (gm.bugs / Math.max(1, gm.points)) * 3)
  const target = 100 * (0.3 * (m.freshness / 100) + 0.25 * serverQ + 0.1 * bugQ + 0.15 * (1 - Math.min(1, monetizationPain(m))) + 0.2 * gm.userScore / 10)
    + (has(s, 'anticheat') ? 5 : 0) - (outage ? 15 : 0) - lagPenalty + mods.sat + engineSat(engineGap(s, gm)) + 1.5 * (m.serverTier - 1)
  m.satisfaction = clamp(m.satisfaction + (target - m.satisfaction) * 0.25, 0, 100)

  // population flows
  const potential = mmoPotential(s, gm)
  const stale = 0.02 * (1 - m.freshness / 100) ** 2 // nothing new to do: even happy players drift away
  const churn = clamp(((has(s, 'anticheat') ? 0.007 : 0.01) + 0.06 * (1 - m.satisfaction / 100) ** 2 + stale + (outage ? 0.03 : 0)) * Math.max(0.3, 1 + mods.churn), 0, 0.5)
  const left = Math.round(m.players * churn)
  const room = Math.max(0, 1 - m.players / Math.max(1, potential))
  // good word of mouth recruits from the people not playing yet, so it fades as the world nears its market size
  const wom = clamp((m.satisfaction - 55) / 45, -0.5, 1)
  const wordOfMouth = m.players * 0.012 * wom * (wom > 0 ? (1 + mods.wom) * room : 1)
  const joined = Math.max(0, Math.round(potential * 0.02 * room * (m.satisfaction / 70) * (1 + mods.joins) + wordOfMouth))
  const returned = Math.round(m.lapsed * 0.01 * (m.freshness / 100) * (1 + mods.returning))
  m.players = Math.max(0, m.players - left + joined + returned)
  m.lapsed = Math.round(m.lapsed * 0.985 + left - returned)
  m.peak = Math.max(m.peak, m.players)
  pushCapped(m.history, m.players)
  for (const k of Object.keys(m.cooldowns)) m.cooldowns[k] = Math.max(0, m.cooldowns[k] - 1)

  // money
  const sat = 0.5 + m.satisfaction / 200
  const shop = m.shop * (1 + mods.shop)
  let revenue = 0
  if (m.model === 'sub') revenue = m.players * (m.subPrice / 4.33) + m.players * shop * 0.5
  else if (m.model === 'f2p') revenue = m.players * (0.15 + 3 * shop) / 4.33 * sat
  else revenue = m.players * (0.2 + shop) / 4.33 * sat // b2p box sales come through weeklySales
  revenue *= keep * (1 + mods.revenue)
  earn(s, revenue, 'mmo')
  gm.revenue += revenue
  pushCapped(gm.history, Math.round(revenue))
  spend(s, totalServers(m) * serverCost(s, m), 'servers')
}

// ---------- actions ----------
const mmoOf = (s: State, id: number) => s.games.find(x => x.id === id && x.mmo?.online)
export function setServers(s: State, id: number, region: string, n: number) {
  const m = mmoOf(s, id)?.mmo
  if (!m || m.regions[region] === undefined) return
  n = clamp(Math.round(n), 1, 9999)
  const cur = m.regions[region]
  if (n > cur) {
    const each = serverCost(s, m) * 2 // setup cost per new server
    const afford = Math.max(0, Math.floor(s.cash / each))
    if (afford < n - cur) log(s, `Only enough cash for ${afford} more ${REGION_BY_ID[region].name} server${afford === 1 ? '' : 's'}.`, 'bad')
    n = cur + Math.min(n - cur, afford)
    spend(s, (n - cur) * each, 'servers')
  }
  m.regions[region] = n
}
/** Open a datacenter in a new region: lag-free play for locals and a bigger potential audience. */
export function openRegion(s: State, id: number, region: string) {
  const gm = mmoOf(s, id)
  const m = gm?.mmo
  if (!gm || !m || m.regions[region] !== undefined || !REGION_BY_ID[region]) return
  const cost = regionCost(s, region) + 2 * serverCost(s, m) * 2
  if (s.cash < cost) return
  spend(s, cost, 'servers')
  m.regions[region] = 2
  log(s, `"${gm.name}" opened servers in ${REGION_BY_ID[region].name}.`, 'good')
}
/** Auto-size every open region for ~85% load. */
export function autoSize(s: State, id: number) {
  const m = mmoOf(s, id)?.mmo
  if (m) for (const r of Object.keys(m.regions)) setServers(s, id, r, serversNeeded(s, m, r))
}
export function setMmo(s: State, id: number, patch: Partial<Pick<Mmo, 'subPrice' | 'shop' | 'focus'>>) {
  const gm = mmoOf(s, id)
  if (!gm) return
  if (patch.focus !== undefined) patch.focus = clamp(patch.focus, 0.2, 0.9)
  Object.assign(gm.mmo!, patch)
}

// the work slot
export const expansionCost = (s: State) => Math.round(2e5 * (1 + 0.05 * (year(s) - 1)))
export function startExpansion(s: State, id: number) {
  const gm = mmoOf(s, id)
  if (!gm || gm.mmo!.work || s.cash < expansionCost(s)) return
  spend(s, expansionCost(s), 'production')
  gm.mmo!.work = { kind: 'expansion', progress: 0, need: 250 + gm.mmo!.expansions * 100 }
  log(s, `Work begins on expansion ${gm.mmo!.expansions + 1} for "${gm.name}".`)
}

/** Upgrading moves the world to the engine that suits its genre best; cost and effort grow with the jump. */
export function engineUpgrade(s: State, gm: Game) {
  const m = gm.mmo!
  const best = bestEngine(s, gm.genre, true)
  // compare levels, not ids: migrated saves can share an id. Better Networking or Tools alone is worth a move.
  const gain = engineValue(best.levels, gm.genre, true) - engineValue(m.engine.levels, gm.genre, true)
  if (gain < 0.1 || best.levels.network < 2) return null
  const jump = Math.max(1, Math.round(gain))
  return { target: best, gain, changes: levelChanges(m.engine.levels, best.levels), cost: Math.round(1.5e5 * jump * (1 + 0.05 * (year(s) - 1))), need: 80 + 40 * jump }
}
/** Why no engine upgrade is on offer, in plain words. */
export function engineUpgradeNote(s: State, gm: Game) {
  const value = (e: { levels: EngineLevels }) => engineValue(e.levels, gm.genre, true)
  const cur = value(gm.mmo!.engine)
  const better = s.engines.filter(e => value(e) - cur >= 0.1).sort((a, b) => value(b) - value(a))
  if (better.length) return `${better[0].name} is better for this game but has Networking ${better[0].levels.network}. MMOs need Networking 2+, so build a version with it.`
  return `Already on your best engine for this game (${gm.mmo!.engine.name}, ${genreQuality(gm.mmo!.engine.levels, gm.genre).toFixed(1)} for ${GENRE_BY_ID[gm.genre].name}). Researching tech isn't enough: build a new engine with it in the Engines tab.`
}
export function startEngineUpgrade(s: State, id: number) {
  const gm = mmoOf(s, id)
  const up = gm && engineUpgrade(s, gm)
  if (!gm || !up || gm.mmo!.work || s.cash < up.cost) return
  spend(s, up.cost, 'production')
  gm.mmo!.work = { kind: 'engine', target: up.target.id, progress: 0, need: up.need }
  log(s, `"${gm.name}" is being moved to the ${up.target.name} engine.`)
}

// server hardware generations
export function serverUpgrade(s: State, gm: Game) {
  const m = gm.mmo!
  const next = SERVER_TIERS[m.serverTier] // tiers are 1-based; index = next tier
  if (!next) return null
  const cost = Math.round(totalServers(m) * (has(s, 'servertech') ? 3000 : 4000) * 3 * (m.serverTier + 1) * (1 + 0.03 * (year(s) - 1)))
  return { tier: m.serverTier + 1, name: next.name, year: next.year, cost, blocked: year(s) < next.year ? `Available in year ${next.year}` : s.cash < cost ? 'Not enough cash' : null }
}
export function upgradeServers(s: State, id: number) {
  const gm = mmoOf(s, id)
  const up = gm && serverUpgrade(s, gm)
  if (!gm || !up || up.blocked) return
  spend(s, up.cost, 'servers')
  gm.mmo!.serverTier = up.tier
  log(s, `"${gm.name}" moved to ${up.name}: more players per server and fewer crashes.`, 'good')
}

export const featureCost = (s: State, f: MmoFeature) => Math.round(f.cost * (1 + 0.05 * (year(s) - 1)))
/** Why a feature can't be built right now (null = it can). */
export function featureBlocker(s: State, m: Mmo, f: MmoFeature): string | null {
  if (m.features.includes(f.id)) return 'Built'
  if (f.notFor && m.model === f.notFor) return 'Not for free-to-play games'
  if (f.minYear && year(s) < f.minYear) return `Available in year ${f.minYear}`
  if (f.requires && !m.features.includes(f.requires)) return `Needs ${MMO_FEATURE_BY_ID[f.requires].name}`
  if (m.work) return 'The live team is busy'
  if (s.cash < featureCost(s, f)) return 'Not enough cash'
  return null
}
export function startFeature(s: State, id: number, featureId: string) {
  const gm = mmoOf(s, id)
  const f = MMO_FEATURE_BY_ID[featureId]
  if (!gm || !f || featureBlocker(s, gm.mmo!, f)) return
  spend(s, featureCost(s, f), 'production')
  gm.mmo!.work = { kind: 'feature', id: f.id, progress: 0, need: f.need }
  log(s, `"${gm.name}" starts building ${f.name.toLowerCase()}.`)
}
export function cancelWork(s: State, id: number) {
  const gm = mmoOf(s, id)
  if (gm?.mmo?.work) { gm.mmo.work = null; log(s, `Work on "${gm.name}" was shelved.`) }
}
export const workLabel = (s: State, w: NonNullable<Mmo['work']>) =>
  w.kind === 'expansion' ? 'Expansion' : w.kind === 'engine' ? `Move to ${engineById(s, w.target)?.name ?? 'new engine'}` : MMO_FEATURE_BY_ID[w.id!]?.name ?? 'Feature'

// live events
export const liveEventCost = (s: State, gm: Game, eventId: string) => {
  const e = MMO_EVENTS.find(x => x.id === eventId)!
  return Math.round((e.base + gm.mmo!.players * e.perPlayer) * (1 + 0.03 * (year(s) - 1)))
}
export function eventBlocker(s: State, gm: Game, eventId: string): string | null {
  const e = MMO_EVENTS.find(x => x.id === eventId)
  const m = gm.mmo!
  if (!e) return 'Unknown event'
  if (e.requires && !m.features.includes(e.requires)) return `Needs ${MMO_FEATURE_BY_ID[e.requires].name}`
  if ((m.cooldowns[e.id] ?? 0) > 0) return `Ready in ${m.cooldowns[e.id]} wk`
  if (s.cash < liveEventCost(s, gm, e.id)) return 'Not enough cash'
  return null
}
export function runEvent(s: State, id: number, eventId = 'festival') {
  const gm = mmoOf(s, id)
  const e = MMO_EVENTS.find(x => x.id === eventId)
  if (!gm || !e || eventBlocker(s, gm, eventId)) return
  const m = gm.mmo!
  spend(s, liveEventCost(s, gm, e.id), 'marketing')
  m.cooldowns[e.id] = e.cooldown
  m.freshness = Math.min(100, m.freshness + e.fresh)
  m.satisfaction = Math.min(100, m.satisfaction + e.sat)
  const back = bringBack(m, e.back)
  const fresh = e.joins ? Math.round(mmoPotential(s, gm) * e.joins) : 0
  m.players += fresh
  log(s, `${e.name} in "${gm.name}" brings in ${(back + fresh).toLocaleString()} players.`, 'good')
}

export function goFreeToPlay(s: State, id: number) {
  const gm = mmoOf(s, id)
  if (!gm || gm.mmo!.model === 'f2p') return
  const m = gm.mmo!
  m.model = 'f2p'
  m.shop = 0.4
  m.features = m.features.filter(f => MMO_FEATURE_BY_ID[f]?.notFor !== 'f2p')
  const back = bringBack(m, 0.5)
  m.freshness = Math.min(100, m.freshness + 20)
  log(s, `"${gm.name}" goes free-to-play! ${back.toLocaleString()} players flood back in.`, 'good')
}
export function sunset(s: State, id: number) {
  const gm = mmoOf(s, id)
  if (!gm) return
  gm.mmo!.online = false
  gm.mmo!.players = 0
  gm.mmo!.work = null
  for (const e of s.employees) if (e.assignment === `live:${id}`) e.assignment = 'idle'
  log(s, `The servers for "${gm.name}" have been shut down. Thanks for playing.`, 'bad')
}

/** Weeks the current work item needs at this team's output (Infinity with no team). */
export function workEta(s: State, gm: Game) {
  const m = gm.mmo!
  if (!m.work) return 0
  const rate = liveRate(s, gm) * m.focus
  return rate > 0 ? Math.ceil((m.work.need - m.work.progress) / rate) : Infinity
}
