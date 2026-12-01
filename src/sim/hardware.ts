// Your own game consoles: R&D, generations, backwards compatibility, hardware margins,
// a library (yours + third-party) that sells the box, and royalties from rivals who publish on it.
import { CONSOLE_TIERS, SIZE_BY_ID, type SizeId } from './data'
import { WEEKS_PER_YEAR, clamp, earn, inflation, log, money, pushCapped, rand, reputation, spend, week, year } from './core'
import type { Console, State } from './types'

export type Tier = Console['tier']
export const CONSOLE_DEV_WEEKS = 26
export const CONSOLE_LIFE_WEEKS = WEEKS_PER_YEAR * 8
const BC_RND = 1.25 // backwards compatibility costs 25% more R&D...
const BC_UNIT = 1.08 // ...and 8% more per unit

export const consoleRnd = (s: State, tier: Tier, backCompat = false) => Math.round(CONSOLE_TIERS[tier].rnd * inflation(s) * (backCompat ? BC_RND : 1))
export const refPrice = (s: State, tier: Tier) => Math.round(CONSOLE_TIERS[tier].price * (1 + 0.02 * (year(s) - 1)))
export const unitCostFor = (s: State, tier: Tier, backCompat = false) =>
  Math.round(CONSOLE_TIERS[tier].unitCost * (1 + 0.02 * (year(s) - 1)) * (backCompat ? BC_UNIT : 1))
export const consoleById = (s: State, id: string | null) => s.consoles.find(c => c.id === id)
const isLive = (s: State, c: Console | undefined): c is Console => !!c && c.launchWeek <= week(s)

/** The console that succeeded this one, if it has launched. */
export const successorOf = (s: State, c: Console) => s.consoles.find(x => x.successorOf === c.id && isLive(s, x))

export const ownLibrary = (s: State, c: Console) => s.games.filter(g => g.platforms.some(p => p.id === c.id)).length
/** Effective library: your games, half-weight third-party games, and half the predecessor's if backwards compatible. */
export function libraryOf(s: State, c: Console): number {
  const pred = c.backCompat ? consoleById(s, c.successorOf) : undefined
  return ownLibrary(s, c) + c.thirdParty * 0.5 + (pred ? libraryOf(s, pred) * 0.5 : 0)
}

export function canDesignConsole(s: State, tier: Tier, backCompat = false) {
  if (!s.research.includes('hardware')) return 'Research the Hardware lab first.'
  if (s.consoles.filter(c => !c.retired).length >= 2) return 'You can run at most two consoles at once.'
  if (s.cash < consoleRnd(s, tier, backCompat)) return 'Not enough cash for R&D.'
  return null
}

export function designConsole(s: State, name: string, tier: Tier, price: number, successorOf: string | null = null, backCompat = false) {
  const pred = consoleById(s, successorOf)
  const bc = !!pred && backCompat
  const err = canDesignConsole(s, tier, bc)
  if (err || !name.trim()) return err ?? 'Name your console.'
  const cost = consoleRnd(s, tier, bc)
  spend(s, cost, 'hardware')
  const c: Console = {
    id: `console:${s.nextId++}`, name: name.trim(), tier, price: Math.round(price), unitCost: unitCostFor(s, tier, bc),
    launchWeek: week(s) + CONSOLE_DEV_WEEKS, retired: false, users: 0, hype: pred ? 25 : 10,
    color: pred?.color ?? `hsl(${Math.round(rand(0, 360))} 55% 50%)`, history: [], revenue: 0, cost,
    gen: (pred?.gen ?? 0) + 1, successorOf: pred?.id ?? null, backCompat: bc, thirdParty: 0,
  }
  s.consoles.push(c)
  log(s, `${s.company} announced the ${c.name}${pred ? ` (generation ${c.gen}${bc ? ', plays ' + pred.name + ' games' : ''})` : ''}, launching in ${CONSOLE_DEV_WEEKS} weeks.`, 'good')
  return null
}

export const consoleAdCost = (s: State) => Math.round(1.5e6 * inflation(s))
export function advertiseConsole(s: State, id: string) {
  const c = consoleById(s, id)
  if (!c || c.retired || s.cash < consoleAdCost(s)) return
  spend(s, consoleAdCost(s), 'marketing')
  c.hype = Math.min(100, c.hype + 20 * (1 - c.hype / 130))
}
export function setConsolePrice(s: State, id: string, price: number) {
  const c = consoleById(s, id)
  if (c && !c.retired) c.price = clamp(Math.round(price), 49, 1999)
}
export function retireConsole(s: State, id: string) {
  const c = consoleById(s, id)
  if (!c || c.retired) return
  c.retired = true
  c.retiredWeek = week(s)
  log(s, `The ${c.name} has been discontinued after selling ${Math.round(c.users).toLocaleString()} units.`)
}

/** A rival published on your console: license fee now, and the library grows. */
export function thirdPartyRelease(s: State, c: Console, studio: string, game: string, size: SizeId, score: number) {
  const fee = 40_000 * SIZE_BY_ID[size].reach * inflation(s)
  c.thirdParty++
  c.revenue += fee
  earn(s, fee, 'royalties')
  if (c.thirdParty <= 3 || score >= 8) log(s, `${studio} released "${game}" on the ${c.name} (${money(fee)} license fee).`, 'good')
}

/** Weekly unit demand for a launched console. */
export function consoleDemand(s: State, c: Console) {
  const age = week(s) - c.launchWeek
  const tier = CONSOLE_TIERS[c.tier]
  const market = 1.2e7 * inflation(s)
  const appeal = clamp(reputation(s) / 10, 0.3, 1) * tier.power * (1 + 0.1 * (c.gen - 1))
  const priceFactor = Math.min(3, (refPrice(s, c.tier) / Math.max(1, c.price)) ** 1.6)
  const library = 0.1 + 0.3 * Math.min(6, libraryOf(s, c)) // a box with no games flops
  const launch = 1 + (2 + c.hype / 25) * Math.exp(-age / 10)
  const saturation = Math.max(0.05, 1 - c.users / (market * appeal))
  // Owners of the previous generation upgrade early, more eagerly when their old games still work.
  const pred = consoleById(s, c.successorOf)
  const upgrades = pred ? pred.users * (c.backCompat ? 0.012 : 0.007) * Math.exp(-age / 26) : 0
  return market * 0.0015 * appeal * priceFactor * library * launch * saturation + upgrades
}

export function hardwareWeek(s: State) {
  const w = week(s)
  for (const c of s.consoles) {
    if (w < c.launchWeek) continue
    if (w === c.launchWeek) log(s, `The ${c.name} is out! ${ownLibrary(s, c)} of your games are on it.`, 'good')
    if (c.retired) { c.users *= 0.995; continue }
    const units = Math.round(consoleDemand(s, c) * rand(0.9, 1.1))
    const margin = units * (c.price - c.unitCost) // can be negative: sell at a loss, win on software
    c.users += units
    pushCapped(c.history, units)
    c.revenue += margin
    if (margin >= 0) earn(s, margin, 'hardware')
    else spend(s, -margin, 'hardware')
    const royalties = c.users * 0.01 * Math.min(1, c.thirdParty / 10) * inflation(s) // ongoing cut of third-party sales
    earn(s, royalties, 'royalties')
    c.revenue += royalties
    const overhead = 150_000 * inflation(s) // support, warranty, manufacturing overhead
    spend(s, overhead, 'hardware')
    c.revenue -= overhead
    c.hype = Math.max(0, c.hype - 0.5)
    c.unitCost = Math.max(40, c.unitCost * 0.9995) // manufacturing gets cheaper over time
    if (w - c.launchWeek >= CONSOLE_LIFE_WEEKS) {
      retireConsole(s, c.id)
      log(s, `Consider designing a successor — ${money(c.revenue)} lifetime from the ${c.name}.`)
    }
  }
}
