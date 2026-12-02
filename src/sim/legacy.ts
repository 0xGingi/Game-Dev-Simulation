// The long game: a legacy score for your whole career, retiring (or selling out), and hosting your own expo.
import { LEGACY_TITLES } from './data'
import { clamp, inflation, log, spend, week, year } from './core'
import type { State } from './types'

/** Career score: great games that sold, awards, milestones and fans. */
export function legacyScore(s: State) {
  const games = s.games.filter(g => !g.indie).reduce((sum, g) => sum + (g.score / 10) ** 2 * Math.log10(1 + g.units) * 10 + (g.score >= 9 ? 100 : 0), 0)
  const awards = s.awards.filter(a => a.mine).length * 60
  return Math.round(games + awards + s.milestones.length * 25 + s.fans / 2000 + s.consoles.length * 150)
}
export const legacyTitle = (score: number) => [...LEGACY_TITLES].reverse().find(t => score >= t.min)!.name
export const nextTitle = (score: number) => LEGACY_TITLES.find(t => t.min > score) ?? null

export const RETIRE_YEAR = 30
export function retire(s: State, reason = 'retired') {
  if (s.retired) return
  const legacy = legacyScore(s)
  s.retired = { week: week(s), legacy, title: legacyTitle(legacy), reason }
  s.pause = true
  log(s, reason === 'buyout'
    ? `${s.company} has been sold. Your career ends with a legacy of ${legacy.toLocaleString()}: ${s.retired.title}.`
    : `You retire after ${year(s)} years. Legacy: ${legacy.toLocaleString()} — ${s.retired.title}.`, 'good', 'trophy')
}

// ---------- your own expo ----------
export const expoCost = (s: State) => Math.round(2e6 * inflation(s))
export function expoBlocker(s: State): string | null {
  if (year(s) < 15) return 'Available from year 15'
  if (s.fans < 1e5) return 'Needs 100,000 fans'
  if (week(s) - s.lastExpo < 52) return `Next expo in ${52 - (week(s) - s.lastExpo)} weeks`
  if (s.cash < expoCost(s)) return 'Not enough cash'
  return null
}
/** A showcase all about you: hype for everything in development, a sales bump for recent releases, more fans. */
export function hostExpo(s: State) {
  if (expoBlocker(s)) return
  spend(s, expoCost(s), 'marketing')
  s.lastExpo = week(s)
  for (const p of s.projects) if (!p.contract && !p.build) p.hype = clamp(p.hype + 25, 0, 100)
  for (const g of s.games) if (week(s) - g.releaseWeek < 26) { g.bumpWeek = week(s); g.bumpSize = Math.max(g.bumpSize, 0.6) }
  const fans = Math.round(s.fans * 0.03)
  s.fans += fans
  log(s, `${s.company} Expo was packed! Hype for every game in development, and ${fans.toLocaleString()} new fans.`, 'good', 'trophy')
}
