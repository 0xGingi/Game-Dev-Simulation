// MMO live operations: servers, content pipeline, population flows, monetization.
import { GENRE_BY_ID, REGION_BY_ID } from './data'
import { clamp, defaultPrice, earn, has, inflation, log, platformById, platformUsers, pushCapped, spend, year } from './core'
import { contentRate, teamOn } from './staff'
import type { Game, Mmo, MmoModel, State } from './types'

export const serverCapacity = (s: State) => (has(s, 'servertech') ? 3750 : 2500)
export const serverCost = (s: State) => (has(s, 'servertech') ? 3000 : 4000)
export const CONCURRENCY = 0.25
export const patchNeed = (m: Mmo) => 60 + m.expansions * 20
export const totalServers = (m: Mmo) => Object.values(m.regions).reduce((a, b) => a + b, 0)
/** Share of the world's players living in regions you host. */
export const coverage = (m: Mmo) => Object.keys(m.regions).reduce((sum, r) => sum + REGION_BY_ID[r].share, 0)
/** Players connect to their own region if it is open, otherwise they spread over open regions (with lag). */
export const regionPlayers = (m: Mmo, r: string) => (m.players * REGION_BY_ID[r].share) / Math.max(0.01, coverage(m))
export const regionLoad = (s: State, m: Mmo, r: string) => (regionPlayers(m, r) * CONCURRENCY) / Math.max(1, (m.regions[r] ?? 0) * serverCapacity(s))
export const regionCost = (s: State, r: string) => Math.round(REGION_BY_ID[r].cost * inflation(s))
export const serversNeeded = (s: State, m: Mmo, r: string) => Math.max(1, Math.ceil((regionPlayers(m, r) * CONCURRENCY) / serverCapacity(s) / 0.85))

export function mmoPotential(s: State, gm: Game) {
  const m = gm.mmo!
  const users = gm.platforms.reduce((sum, gp) => { const p = platformById(s, gp.id); return sum + platformUsers(s, p) * p.spend }, 0)
  const reach = m.model === 'f2p' ? 2.5 : m.model === 'b2p' ? 1.3 : 1
  const franchise = gm.entry > 1 ? 1.15 : 1
  const lag = coverage(m) + 0.5 * (1 - coverage(m)) // unserved regions still play, but far fewer of them
  return users * GENRE_BY_ID[gm.genre].mmoFit * 0.06 * (gm.userScore / 10) ** 3 * reach * franchise * lag
}

export function launchMmo(s: State, gm: Game, model: MmoModel): Mmo {
  const m: Mmo = {
    model, subPrice: 15, shop: model === 'f2p' ? 0.4 : 0.1, players: 0, lapsed: 0, peak: 0, regions: { na: 1 },
    freshness: 100, satisfaction: 70, content: 0, patchNo: 0, expansion: null, expansions: 0,
    eventCooldown: 0, online: true, weeksLive: 0, history: [], lastLoad: 0,
  }
  gm.mmo = m
  m.players = Math.round(mmoPotential(s, gm) * 0.15 * (1 + gm.hype / 50) + s.fans * 0.1)
  m.regions.na = serversNeeded(s, m, 'na')
  spend(s, m.regions.na * serverCost(s) * 2, 'servers') // initial hardware
  return m
}

export function monetizationPain(m: Mmo) {
  if (m.model === 'sub') return clamp((m.subPrice - 10) / 20, 0, 1) + m.shop * 0.5
  if (m.model === 'f2p') return m.shop ** 1.5
  return 0.05 + m.shop * 0.6
}

export function mmoWeek(s: State, gm: Game) {
  const m = gm.mmo!
  if (!m.online) return
  m.weeksLive++
  const production = teamOn(s, `live:${gm.id}`).reduce((sum, e) => sum + contentRate(s, e), 0)
  const keep = 1 - gm.pubCut

  // content pipeline: patches keep the world fresh, expansions reinvent it
  if (m.expansion) {
    m.expansion.progress += production * 0.7
    m.content += production * 0.3
    if (m.expansion.progress >= m.expansion.need) {
      m.expansion = null
      m.expansions++
      m.freshness = 100
      m.satisfaction = Math.min(100, m.satisfaction + 15)
      const back = Math.round(m.lapsed * 0.35)
      m.lapsed -= back
      m.players += back
      if (m.model !== 'f2p') {
        const box = (m.players * 0.5 + back) * defaultPrice(s, 'small') * 1.5 * 0.7 * keep
        earn(s, box, 'mmo')
        gm.revenue += box
      }
      log(s, `Expansion ${m.expansions} for "${gm.name}" launched! ${back.toLocaleString()} lapsed players return.`, 'good')
    }
  } else m.content += production
  if (m.content >= patchNeed(m)) {
    m.content -= patchNeed(m)
    m.patchNo++
    m.freshness = Math.min(100, m.freshness + 20)
    gm.bugs *= 0.75
    log(s, `"${gm.name}" content update ${m.expansions + 1}.${m.patchNo} is live.`)
  }
  m.freshness = Math.max(0, m.freshness - (3.5 + m.players / 2e6))

  // servers: each open region carries its own players plus a slice of the unserved ones
  const cover = coverage(m)
  let serverQ = 0
  let outage = false
  m.lastLoad = 0
  for (const r of Object.keys(m.regions)) {
    const load = regionLoad(s, m, r)
    m.lastLoad = Math.max(m.lastLoad, load)
    serverQ += (REGION_BY_ID[r].share / cover) * (load <= 0.85 ? 1 : clamp(1 - (load - 0.85) * 1.5, 0, 1))
    if (load > 1.3 && Math.random() < 0.5) {
      outage = true
      log(s, `"${gm.name}" ${REGION_BY_ID[r].name} servers crashed under load! Players are furious.`, 'bad')
    }
  }
  const lagPenalty = (1 - cover) * 25

  // satisfaction drifts towards a target built from the live-ops levers
  const bugQ = 1 - Math.min(1, (gm.bugs / Math.max(1, gm.points)) * 3)
  const target = 100 * (0.3 * (m.freshness / 100) + 0.25 * serverQ + 0.1 * bugQ + 0.15 * (1 - Math.min(1, monetizationPain(m))) + 0.2 * gm.userScore / 10)
    + (has(s, 'anticheat') ? 5 : 0) - (outage ? 15 : 0) - lagPenalty
  m.satisfaction = clamp(m.satisfaction + (target - m.satisfaction) * 0.25, 0, 100)

  // population flows
  const potential = mmoPotential(s, gm)
  const stale = 0.02 * (1 - m.freshness / 100) ** 2 // nothing new to do: even happy players drift away
  const churn = clamp((has(s, 'anticheat') ? 0.007 : 0.01) + 0.06 * (1 - m.satisfaction / 100) ** 2 + stale + (outage ? 0.03 : 0), 0, 0.5)
  const left = Math.round(m.players * churn)
  const room = Math.max(0, 1 - m.players / Math.max(1, potential))
  const wordOfMouth = m.players * 0.012 * clamp((m.satisfaction - 55) / 45, -0.5, 1)
  const joined = Math.max(0, Math.round(potential * 0.02 * room * (m.satisfaction / 70) + wordOfMouth))
  const returned = Math.round(m.lapsed * 0.01 * (m.freshness / 100))
  m.players = Math.max(0, m.players - left + joined + returned)
  m.lapsed = Math.round(m.lapsed * 0.985 + left - returned)
  m.peak = Math.max(m.peak, m.players)
  pushCapped(m.history, m.players)
  m.eventCooldown = Math.max(0, m.eventCooldown - 1)

  // money
  const sat = 0.5 + m.satisfaction / 200
  let revenue = 0
  if (m.model === 'sub') revenue = m.players * (m.subPrice / 4.33) + m.players * m.shop * 0.5
  else if (m.model === 'f2p') revenue = m.players * (0.15 + 3 * m.shop) / 4.33 * sat
  else revenue = m.players * (0.2 + m.shop) / 4.33 * sat // b2p box sales come through weeklySales
  revenue *= keep
  earn(s, revenue, 'mmo')
  gm.revenue += revenue
  pushCapped(gm.history, Math.round(revenue))
  spend(s, totalServers(m) * serverCost(s), 'servers')
}

const mmoOf = (s: State, id: number) => s.games.find(x => x.id === id && x.mmo?.online)
export function setServers(s: State, id: number, region: string, n: number) {
  const m = mmoOf(s, id)?.mmo
  if (!m || m.regions[region] === undefined) return
  n = clamp(Math.round(n), 1, 9999)
  const cur = m.regions[region]
  if (n > cur) {
    const cost = (n - cur) * serverCost(s) * 2
    if (s.cash < cost) return
    spend(s, cost, 'servers')
  }
  m.regions[region] = n
}
/** Open a datacenter in a new region: lag-free play for locals and a bigger potential audience. */
export function openRegion(s: State, id: number, region: string) {
  const gm = mmoOf(s, id)
  const m = gm?.mmo
  if (!gm || !m || m.regions[region] !== undefined || !REGION_BY_ID[region]) return
  const cost = regionCost(s, region) + 2 * serverCost(s) * 2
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
export function setMmo(s: State, id: number, patch: Partial<Pick<Mmo, 'subPrice' | 'shop'>>) {
  const gm = mmoOf(s, id)
  if (gm) Object.assign(gm.mmo!, patch)
}
export const expansionCost = (s: State) => Math.round(2e5 * (1 + 0.05 * (year(s) - 1)))
export function startExpansion(s: State, id: number) {
  const gm = mmoOf(s, id)
  if (!gm || gm.mmo!.expansion || s.cash < expansionCost(s)) return
  spend(s, expansionCost(s), 'production')
  gm.mmo!.expansion = { progress: 0, need: 250 + gm.mmo!.expansions * 100 }
  log(s, `Work begins on expansion ${gm.mmo!.expansions + 1} for "${gm.name}".`)
}
export const eventCost = (gm: Game) => Math.round(5000 + gm.mmo!.players * 0.1)
export function runEvent(s: State, id: number) {
  const gm = mmoOf(s, id)
  if (!gm || gm.mmo!.eventCooldown > 0 || s.cash < eventCost(gm)) return
  const m = gm.mmo!
  spend(s, eventCost(gm), 'marketing')
  m.eventCooldown = 8
  m.freshness = Math.min(100, m.freshness + 12)
  m.satisfaction = Math.min(100, m.satisfaction + 8)
  const back = Math.round(m.lapsed * 0.06)
  m.lapsed -= back
  m.players += back
  log(s, `In-game event in "${gm.name}" brings back ${back.toLocaleString()} players.`, 'good')
}
export function goFreeToPlay(s: State, id: number) {
  const gm = mmoOf(s, id)
  if (!gm || gm.mmo!.model === 'f2p') return
  const m = gm.mmo!
  m.model = 'f2p'
  m.shop = 0.4
  const back = Math.round(m.lapsed * 0.5)
  m.lapsed -= back
  m.players += back
  m.freshness = Math.min(100, m.freshness + 20)
  log(s, `"${gm.name}" goes free-to-play! ${back.toLocaleString()} players flood back in.`, 'good')
}
export function sunset(s: State, id: number) {
  const gm = mmoOf(s, id)
  if (!gm) return
  gm.mmo!.online = false
  gm.mmo!.players = 0
  for (const e of s.employees) if (e.assignment === `live:${id}`) e.assignment = 'idle'
  log(s, `The servers for "${gm.name}" have been shut down. Thanks for playing.`, 'bad')
}
