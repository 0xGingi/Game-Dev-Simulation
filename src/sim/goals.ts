// Yearly studio goals (optional targets with rewards) and market eras (multi-year sales climates).
import { MARKET_ERAS, PLATFORM_BY_ID, RESEARCH } from './data'
import { WEEKS_PER_YEAR, inflation, log, pick, rand, researchAvailable, week, year } from './core'
import type { Game, Goal, State } from './types'

const yearStart = (s: State) => (year(s) - 1) * WEEKS_PER_YEAR
const incomeThisYear = (s: State) =>
  s.ledger.filter(l => l.week >= yearStart(s)).reduce((sum, l) => sum + l.income - (l.in.loans ?? 0) - (l.in.deals ?? 0), 0)
  + Object.entries(s.weekIn).reduce((sum, [k, v]) => sum + (k === 'loans' || k === 'deals' ? 0 : v), 0)

/** Current value a goal is measured against. */
export function goalProgress(s: State, g: Goal) {
  const thisYear = s.games.filter(x => x.releaseWeek >= yearStart(s))
  switch (g.kind) {
    case 'score': return Math.max(0, ...thisYear.map(x => x.score))
    case 'income': return incomeThisYear(s)
    case 'fans': return s.fans
    case 'games': return thisYear.length
    case 'research': return s.research.length - s.goals.base.research
    case 'players': return Math.max(0, ...s.games.map(x => (x.mmo?.online ? x.mmo.players : 0)))
    case 'contracts': return s.stats.contracts - s.goals.base.contracts
  }
}

/** Three fresh goals for the year, scaled to where the studio is. */
export function newGoals(s: State) {
  const y = year(s)
  const cash = (k: number) => Math.round(25_000 * k * inflation(s) * (1 + 0.25 * (y - 1)) / 1000) * 1000
  const lastYear = s.ledger.slice(-WEEKS_PER_YEAR).reduce((sum, l) => sum + l.income - (l.in.loans ?? 0) - (l.in.deals ?? 0), 0)
  const peak = Math.max(0, ...s.games.map(x => (x.mmo?.online ? x.mmo.players : 0)))
  const openResearch = RESEARCH.filter(r => researchAvailable(s, r.id)).length
  const options: Goal[] = [
    { id: 'score', kind: 'score', target: Math.min(9, Math.round((6 + Math.min(2.5, y * 0.1)) * 2) / 2), text: '', reward: { fans: 1500 * y, cash: cash(1) }, done: false },
    { id: 'income', kind: 'income', target: Math.max(60_000, Math.round(lastYear * 1.25 / 1000) * 1000), text: '', reward: { rp: 40 * y }, done: false },
    { id: 'fans', kind: 'fans', target: Math.round((s.fans * 1.35 + 2000) / 100) * 100, text: '', reward: { cash: cash(1.5) }, done: false },
    { id: 'games', kind: 'games', target: Math.min(6, 1 + Math.floor(s.employees.length / 5)), text: '', reward: { rp: 30 * y, fans: 500 * y }, done: false },
    ...(openResearch >= 2 ? [{ id: 'research', kind: 'research' as const, target: Math.min(openResearch, 2 + Math.floor(y / 6)), text: '', reward: { cash: cash(2) }, done: false }] : []),
    ...(peak > 0 ? [{ id: 'players', kind: 'players' as const, target: Math.round(peak * 1.2), text: '', reward: { fans: 3000 * y }, done: false }] : []),
    ...(s.employees.length <= 10 ? [{ id: 'contracts', kind: 'contracts' as const, target: 2, text: '', reward: { cash: cash(1) }, done: false }] : []),
  ]
  const list: Goal[] = []
  while (list.length < 3 && options.length) list.push(options.splice(Math.floor(Math.random() * options.length), 1)[0])
  for (const g of list) g.text = goalText(g)
  s.goals = { year: y, base: { income: 0, games: s.games.length, research: s.research.length, contracts: s.stats.contracts }, list }
}

function goalText(g: Goal) {
  switch (g.kind) {
    case 'score': return `Release a game reviewed ${g.target} or better`
    case 'income': return `Earn $${Math.round(g.target).toLocaleString()} this year`
    case 'fans': return `Reach ${g.target.toLocaleString()} fans`
    case 'games': return `Release ${g.target} game${g.target > 1 ? 's' : ''} this year`
    case 'research': return `Complete ${g.target} research projects`
    case 'players': return `Have ${g.target.toLocaleString()} players in an MMO`
    case 'contracts': return `Deliver ${g.target} contracts`
  }
}
export const rewardText = (g: Goal) => [g.reward.cash && `$${g.reward.cash.toLocaleString()}`, g.reward.fans && `${g.reward.fans.toLocaleString()} fans`, g.reward.rp && `${g.reward.rp} RP`].filter(Boolean).join(' + ')

export function goalsWeek(s: State) {
  for (const g of s.goals.list) {
    if (g.done || goalProgress(s, g) < g.target) continue
    g.done = true
    if (g.reward.cash) { s.cash += g.reward.cash; s.weekIn.goals = (s.weekIn.goals ?? 0) + g.reward.cash }
    if (g.reward.fans) s.fans += g.reward.fans
    if (g.reward.rp) s.rp += g.reward.rp
    log(s, `Goal complete: ${g.text}. Reward: ${rewardText(g)}.`, 'good', 'medal')
  }
}

// ---------- market eras ----------
/** At each new year: maybe end the current era, maybe start a new one. */
export function rollEra(s: State) {
  const w = week(s)
  if (s.era && w >= s.era.until) {
    log(s, `The ${s.era.name.toLowerCase()} is over.`)
    s.era = null
  }
  if (!s.era && year(s) >= 3 && Math.random() < 0.35) {
    const e = pick([...MARKET_ERAS])
    s.era = { id: e.id, name: e.name, desc: e.desc, until: w + Math.round(rand(52, 104)) }
    log(s, `Market news: a ${e.name.toLowerCase()} begins. ${e.desc}`)
  }
}

/** Sales multiplier from the current era for one game on one platform. */
export function eraMult(s: State, gm: Game, platformId: string) {
  switch (s.era?.id) {
    case 'golden': return 1.2
    case 'crash': return 0.8
    case 'consolewar': return platformId === 'pc' ? 0.9 : PLATFORM_BY_ID[platformId]?.spend < 0.5 ? 1 : 1.2
    case 'indie': return gm.size === 'small' || gm.size === 'medium' ? 1.3 : gm.size === 'aaa' ? 0.9 : 1
    case 'blockbuster': return gm.size === 'large' || gm.size === 'aaa' ? 1.25 : gm.size === 'small' ? 0.85 : 1
    case 'retro': return week(s) - gm.releaseWeek >= WEEKS_PER_YEAR * 5 ? 2 : 1
    case 'mobile': return platformId === 'orbit' || platformId === 'orbitfold' ? 1.4 : 1
    default: return 1
  }
}
