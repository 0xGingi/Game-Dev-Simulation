// Shared helpers used by every sim module. No game rules beyond tiny lookups live here.
import { ADJ, CONSOLE_TIERS, GENRES, NOUN, OFFICES, PC_PARTS, PLATFORM_BY_ID, PLATFORMS, RESEARCH_BY_ID, SIZE_BY_ID, START_GENRES, START_TOPICS, type Platform, type SizeId } from './data'
import type { Console, State } from './types'

export const DAYS_PER_WEEK = 7
export const WEEKS_PER_YEAR = 52

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
export const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo)
export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]
/** Stochastic rounding: 0.3 units/week still sells a copy ~30% of weeks, so nothing ever hits a hard zero. */
export const sround = (x: number) => Math.floor(x) + (Math.random() < x % 1 ? 1 : 0)
export const randomTitle = () => `${pick(ADJ)} ${pick(NOUN)}`

export const week = (s: State) => Math.floor(s.day / DAYS_PER_WEEK)
export const year = (s: State) => Math.floor(week(s) / WEEKS_PER_YEAR) + 1
export const yearF = (s: State) => week(s) / WEEKS_PER_YEAR + 1
export const has = (s: State, id: string) => s.research.includes(id)
export const hasPerk = (s: State, id: string) => s.perks.includes(id)
export const office = (s: State) => OFFICES[s.officeTier]

export function dateLabel(s: State, w = week(s)) {
  const wy = w % WEEKS_PER_YEAR
  return `Y${Math.floor(w / WEEKS_PER_YEAR) + 1} · M${Math.floor(wy / (WEEKS_PER_YEAR / 12)) + 1} · W${(wy % 4) + 1}`
}

/** Weekly series keep three years: enough for every chart, small enough for browser storage and cloud sync. */
export const HISTORY_WEEKS = 156
export function pushCapped(arr: number[], v: number) {
  arr.push(v)
  if (arr.length > HISTORY_WEEKS) arr.splice(0, arr.length - HISTORY_WEEKS)
}

export function log(s: State, text: string, kind: 'info' | 'good' | 'bad' = 'info', icon?: 'medal' | 'trophy') {
  s.log.push(icon ? { day: s.day, text, kind, icon } : { day: s.day, text, kind })
  if (s.log.length > 150) s.log.shift()
}

export type IncomeSource = 'sales' | 'mmo' | 'dlc' | 'contract' | 'licensing' | 'subsidiaries' | 'deals' | 'loans' | 'hardware' | 'royalties' | 'esports'
  | 'publishing' | 'branches' | 'media' | 'service' | 'store' | 'crowdfunding' | 'stock' | 'goals'
export type ExpenseCategory = 'salaries' | 'rent' | 'servers' | 'production' | 'marketing' | 'staff' | 'research' | 'loans' | 'hardware' | 'esports' | 'other'
  | 'publishing' | 'branches' | 'legal'

export function spend(s: State, amount: number, cat: ExpenseCategory) {
  s.cash -= amount
  s.weekOut[cat] = (s.weekOut[cat] ?? 0) + amount
}
export function earn(s: State, amount: number, src: IncomeSource) {
  s.cash += amount
  s.weekIn[src] = (s.weekIn[src] ?? 0) + amount
}

/** Studio reputation: recent critic average (5 if nothing shipped yet). */
export function reputation(s: State) {
  const recent = s.games.slice(-5)
  return recent.length ? recent.reduce((sum, g) => sum + g.score, 0) / recent.length : 5
}

// ---------- unlocks ----------
export const unlockedGenres = (s: State) => [...START_GENRES, ...s.research.filter(r => r.startsWith('genre:')).map(r => r.slice(6))]
export const unlockedTopics = (s: State) => [...START_TOPICS, ...s.research.filter(r => r.startsWith('topic:')).map(r => r.slice(6))]
export const unlockedSizes = (s: State): SizeId[] => ['small', ...s.research.filter(r => r.startsWith('size:')).map(r => r.slice(5) as SizeId)]
/** Bonus from a studio workstation part: 0 at tier 1, rising per tier (see PC_PARTS). */
export function pcBonus(s: State, part: (typeof PC_PARTS)[number]['id']) {
  const p = PC_PARTS.find(x => x.id === part)!
  return ((s.pc?.[part] ?? 1) - 1) * p.per
}
/** A player-made console, shaped like a built-in platform. Its audience is the units actually sold. */
const consolePlatform = (c: Console): Platform => ({
  id: c.id, name: c.name, release: 0, retire: null, peak: 0, growth: 0, spend: 1, license: 0, mmo: CONSOLE_TIERS[c.tier].mmo,
  aff: Object.fromEntries(GENRES.map(g => [g.id, 0.95])), color: c.color,
})
export const platformById = (s: State, id: string): Platform => {
  const c = s.consoles.find(x => x.id === id)
  return c ? consolePlatform(c) : PLATFORM_BY_ID[id]
}
export const availablePlatforms = (s: State) => [
  ...PLATFORMS.filter(p => p.release <= year(s) && (p.retire === null || p.retire > year(s))),
  ...s.consoles.filter(c => !c.retired && c.launchWeek <= week(s)).map(consolePlatform),
]
export const maxProjects = (s: State) => OFFICES[s.officeTier].projects

export function researchAvailable(s: State, id: string) {
  const r = RESEARCH_BY_ID[id]
  return !has(s, id) && (!r.requires || has(s, r.requires)) && (!r.minYear || year(s) >= r.minYear)
}

export function platformUsers(s: State, p: Platform, yf = yearF(s)) {
  const own = s.consoles.find(c => c.id === p.id)
  if (own) {
    const next = s.consoles.find(x => x.successorOf === own.id && x.backCompat && x.launchWeek <= week(s))
    return own.users + (next ? next.users * 0.3 : 0) // backwards-compatible successor owners buy old games too
  }
  if (yf < p.release) return 0
  const age = yf - p.release
  const ramp = Math.min(1, 0.15 + age / 2)
  const legacy = has(s, 'digital') ? 0.4 : 0.1
  const decline = p.retire !== null && yf > p.retire ? Math.max(legacy, 1 - (yf - p.retire) / 2) : 1
  return p.peak * ramp * decline * (1 + p.growth) ** age
}

export const money = (n: number) => {
  const a = Math.abs(n)
  const v = a >= 1e9 ? `${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `${(a / 1e6).toFixed(2)}M` : a >= 1e4 ? `${(a / 1e3).toFixed(1)}K` : Math.round(a).toLocaleString()
  return `${n < 0 ? '-' : ''}$${v}`
}

/** Wages and contract rates creep up every year. */
export const inflation = (s: State) => 1 + 0.05 * (year(s) - 1)

/** Share of a platform's users a single game in a genre can reach. Shrinks as the market fills with games. */
export const genrePop = (s: State) => 0.15 / (1 + 0.05 * (year(s) - 1))

export const defaultPrice = (s: State, size: SizeId) => Math.round(SIZE_BY_ID[size].price * (1 + 0.03 * (year(s) - 1)))
