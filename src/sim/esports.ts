// Esports leagues for competitive games: prize pools draw viewers, viewers bring sponsors,
// and a healthy scene keeps the game itself selling (or its MMO growing).
import { ESPORTS_GENRES } from './data'
import { earn, inflation, log, money, pushCapped, spend, week } from './core'
import { mmoMods } from './mmo'
import type { Game, State } from './types'

export const SEASON_WEEKS = 26
export const leagueSetupCost = (s: State) => Math.round(1e5 * inflation(s))
export const defaultPrize = (s: State) => Math.round(2.5e5 * inflation(s))

export function canFoundLeague(s: State, g: Game) {
  if (!s.research.includes('esports')) return 'Research Esports leagues first.'
  if (!ESPORTS_GENRES[g.genre]) return 'This genre is not competitive enough.'
  if (g.esports) return 'Already has a league.'
  if (g.score < 7) return 'Needs a game reviewed 7 or better.'
  if (g.mmo && !g.mmo.online) return 'The servers are offline.'
  if (s.cash < leagueSetupCost(s)) return 'Not enough cash.'
  return null
}

export function foundLeague(s: State, id: number) {
  const g = s.games.find(x => x.id === id)
  if (!g || canFoundLeague(s, g)) return
  spend(s, leagueSetupCost(s), 'esports')
  g.esports = { prize: defaultPrize(s), viewers: 0, season: 1, week: 0, history: [], revenue: 0 }
  log(s, `The ${g.name} Pro League is founded! Season 1 starts now.`, 'good')
}

export function setPrize(s: State, id: number, prize: number) {
  const e = s.games.find(x => x.id === id)?.esports
  if (e) e.prize = Math.max(0, Math.round(prize))
}

export function endLeague(s: State, id: number) {
  const g = s.games.find(x => x.id === id)
  if (!g?.esports) return
  log(s, `The ${g.name} Pro League has been shut down after ${g.esports.season} seasons.`, 'bad')
  g.esports = undefined
}

/** Viewers the scene would settle at with the current prize pool. */
export function targetViewers(s: State, g: Game) {
  const e = g.esports!
  const community = g.units + (g.mmo?.players ?? 0) * 4
  const age = week(s) - g.releaseWeek
  const fade = Math.max(0.3, Math.exp(-age / (52 * 6)))
  const base = Math.sqrt(community) * 50 * ESPORTS_GENRES[g.genre] * (g.userScore / 10) ** 2 * fade
  const spectators = g.mmo ? 1 + mmoMods(g.mmo).viewers : 1
  return base * spectators * (1 + 0.6 * Math.log10(1 + e.prize / (5e4 * inflation(s))))
}

export function esportsWeek(s: State, g: Game) {
  const e = g.esports
  if (!e) return
  if (g.mmo && !g.mmo.online) { endLeague(s, g.id); return }
  e.viewers += (targetViewers(s, g) - e.viewers) * 0.1
  pushCapped(e.history, Math.round(e.viewers))
  const revenue = e.viewers * 2.5 * inflation(s) // sponsors + broadcast rights
  earn(s, revenue, 'esports')
  spend(s, e.prize / SEASON_WEEKS, 'esports')
  e.revenue += revenue - e.prize / SEASON_WEEKS
  if (g.mmo) g.mmo.players += Math.round(e.viewers * 0.002) // spectators become players
  if (++e.week >= SEASON_WEEKS) {
    s.fans += Math.round(e.viewers * 0.05)
    g.bumpWeek = week(s)
    g.bumpSize = Math.max(g.bumpSize * 0.5, 0.5)
    log(s, `${g.name} season ${e.season} championship drew ${Math.round(e.viewers * 3).toLocaleString()} viewers and paid out ${money(e.prize)}.`, 'good')
    e.season++
    e.week = 0
  }
}
