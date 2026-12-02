// Extra production tools: playtests (preview the reviews), early access (sell it unfinished) and crowdfunding.
import { AREAS, SIZE_BY_ID } from './data'
import { clamp, defaultPrice, earn, genrePop, has, inflation, log, rand, spend, week } from './core'
import { evaluate, projectById } from './projects'
import type { Project, State } from './types'

// ---------- playtests ----------
export const playtestCost = (s: State, p: Project) => Math.round(Math.max(5000 * inflation(s), p.cost * 0.02))
export function playtestBlocker(s: State, p: Project): string | null {
  if (!has(s, 'playtesting')) return 'Needs the Playtest lab'
  if (p.contract || p.build) return 'Not for this project'
  if (p.progress < 0.25) return 'Too early: wait until 25%'
  if (p.playtest && week(s) - p.playtest.week < 4) return `Next playtest in ${4 - (week(s) - p.playtest.week)} wk`
  if (s.cash < playtestCost(s, p)) return 'Not enough cash'
  return null
}
/** Testers predict the review (±0.3) and find some bugs. The prediction assumes you ship as-is today. */
export function playtest(s: State, pid: number) {
  const p = projectById(s, pid)
  if (!p || playtestBlocker(s, p)) return
  spend(s, playtestCost(s, p), 'production')
  const r = evaluate(s, p)
  p.playtest = { week: week(s), score: clamp(r.score + rand(-0.3, 0.3), 1, 10), notes: r.breakdown }
  p.bugs *= 0.9
  log(s, `Playtesters think "${p.name}" would review around ${p.playtest.score.toFixed(1)} if it shipped today.`)
}

// ---------- early access ----------
export function earlyAccessBlocker(s: State, p: Project): string | null {
  if (!has(s, 'earlyaccess')) return 'Needs Early access research'
  if (p.contract || p.build || p.size === 'mmo') return 'Not for this project'
  if (p.publisher) return 'Your publisher won’t allow it'
  if (p.earlyAccess) return 'Already in early access'
  if (p.phase !== 'dev' || p.progress < 0.5) return 'Needs 50% progress'
  return null
}
export function startEarlyAccess(s: State, pid: number) {
  const p = projectById(s, pid)
  if (!p || earlyAccessBlocker(s, p)) return
  p.earlyAccess = { since: week(s), units: 0, revenue: 0, boost: 0 }
  p.hype = Math.min(100, p.hype + 10)
  log(s, `"${p.name}" is out in early access. Players will pay to play it now and tell you what to fix.`, 'good')
}
/** Weekly early access sales (60% price, fading) and feedback that grows content up to +20%. */
function earlyAccessWeek(s: State, p: Project) {
  const ea = p.earlyAccess!
  const score = evaluate(s, p).score
  const fade = Math.exp(-(week(s) - ea.since) / 30)
  const units = Math.round((s.fans * 0.004 + p.hype * 40 + 300) * SIZE_BY_ID[p.size].reach * (score / 10) ** 2 * genrePop(s) * fade * rand(0.8, 1.2))
  const revenue = units * defaultPrice(s, p.size) * 0.6 * 0.7
  earn(s, revenue, 'sales')
  ea.units += units
  ea.revenue += revenue
  if (ea.boost < 0.2) {
    for (const a of AREAS) p.points[a] *= 1.008
    ea.boost += 0.008
  }
}

// ---------- crowdfunding ----------
/** Pledges over a four-week campaign: fans, hype and genre trends drive them. */
function crowdfundWeek(s: State, p: Project) {
  const cf = p.crowdfund!
  if (cf.weeksLeft <= 0) return
  const trend = (s.trend.genre === p.genre ? 1.4 : 1) * (s.trend.topic === p.topic ? 1.2 : 1)
  const pledged = Math.round((s.fans * 0.15 + 2000 * SIZE_BY_ID[p.size].reach + p.hype * 300) * trend * genrePop(s) * inflation(s) * rand(0.6, 1.4) / 4)
  cf.raised += pledged
  cf.backers += Math.round(pledged / (30 * inflation(s)))
  cf.weeksLeft--
  if (cf.weeksLeft === 0) {
    earn(s, cf.raised, 'crowdfunding')
    p.hype = Math.min(100, p.hype + 15)
    log(s, `The "${p.name}" campaign closed: ${cf.backers.toLocaleString()} backers pledged $${Math.round(cf.raised).toLocaleString()}. They expect it by week ${cf.promise}.`, 'good')
  }
}

export function productionWeek(s: State) {
  for (const p of s.projects) {
    if (p.earlyAccess) earlyAccessWeek(s, p)
    if (p.crowdfund) crowdfundWeek(s, p)
  }
}
