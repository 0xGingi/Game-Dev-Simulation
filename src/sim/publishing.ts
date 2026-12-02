// Your publishing label: fund indie studios' games for a share of their sales, and open branch studios abroad
// that make games in their specialty genre for your catalog.
import { GENRES, GENRE_BY_ID, INDIE_STUDIOS, REGION_BY_ID, REGIONS, SIZE_BY_ID, TOPICS, eraLevel, type SizeId } from './data'
import { clamp, has, inflation, log, pick, rand, randomTitle, spend, week, year } from './core'
import { bestEngine, genreQuality } from './engines'
import { addOutsideGame } from './projects'
import { choosePlatforms } from './rivals'
import type { Branch, Pitch, State } from './types'

// ---------- indie pitches ----------
const PITCH = { small: { ask: 9e4, weeks: 16 }, medium: { ask: 4.5e5, weeks: 30 }, large: { ask: 2.1e6, weeks: 50 } }
const genresNow = (s: State) => GENRES.filter(g => (g.year ?? 1) <= year(s))

function makePitch(s: State): Pitch {
  const size = pick<Pitch['size']>(year(s) < 10 ? ['small', 'small', 'medium'] : ['small', 'medium', 'medium', 'large'])
  const genre = pick(genresNow(s)).id
  const fits = TOPICS.filter(t => t.good.includes(genre))
  const topic = (Math.random() < 0.6 && fits.length ? pick(fits) : pick(TOPICS)).id
  const quality = clamp((rand(3, 9.6) + rand(3, 9.6)) / 2 + rand(-0.5, 0.5), 2, 9.8) // most pitches are middling
  const err = has(s, 'scouting') ? 0.4 : 1.5
  const center = quality + rand(-err, err) * 0.6
  const base = PITCH[size]
  return {
    id: s.nextId++, studio: pick(INDIE_STUDIOS), title: randomTitle(), genre, topic, size, quality,
    lo: clamp(Math.round((center - err) * 2) / 2, 1, 10), hi: clamp(Math.round((center + err) * 2) / 2, 1, 10),
    ask: Math.round(base.ask * (1 + 0.08 * (year(s) - 1)) * rand(0.7, 1.3) / 1000) * 1000,
    weeks: Math.round(base.weeks * rand(0.8, 1.3)), share: pick([0.3, 0.4, 0.4, 0.5]), expires: week(s) + 8,
  }
}
export function refreshPitches(s: State) {
  if (!has(s, 'publishing')) return
  s.pitches = s.pitches.filter(p => p.expires > week(s))
  while (s.pitches.length < 3) s.pitches.push(makePitch(s))
}
export function signPitch(s: State, id: number) {
  const p = s.pitches.find(x => x.id === id)
  if (!p || s.cash < p.ask) return
  spend(s, p.ask, 'publishing')
  s.pitches = s.pitches.filter(x => x !== p)
  s.signed.push({ id: p.id, studio: p.studio, title: p.title, genre: p.genre, topic: p.topic, size: p.size, quality: p.quality, share: p.share, ask: p.ask, due: week(s) + p.weeks, hype: 0 })
  log(s, `Signed ${p.studio}'s "${p.title}". It's due in ${p.weeks} weeks; you keep ${Math.round(p.share * 100)}% of sales.`, 'good')
}
export const promoteCost = (s: State, size: Pitch['size']) => Math.round(2e4 * SIZE_BY_ID[size].reach * inflation(s))
export function promoteIndie(s: State, id: number) {
  const d = s.signed.find(x => x.id === id)
  if (!d || d.hype >= 60 || s.cash < promoteCost(s, d.size)) return
  spend(s, promoteCost(s, d.size), 'marketing')
  d.hype = Math.min(60, d.hype + 15)
}

function indieWeek(s: State) {
  const w = week(s)
  for (const d of [...s.signed]) {
    if (w < d.due) continue
    if (!d.delayed && Math.random() < 0.15) {
      const extra = Math.round(rand(4, 10))
      d.due += extra
      d.delayed = true
      log(s, `${d.studio} needs ${extra} more weeks for "${d.title}".`)
      continue
    }
    s.signed = s.signed.filter(x => x !== d)
    if (Math.random() < 0.04) {
      s.cash += d.ask * 0.5
      log(s, `${d.studio} folded before finishing "${d.title}". You recovered half the funding.`, 'bad')
      continue
    }
    const g = addOutsideGame(s, {
      name: d.title, topic: d.topic, genre: d.genre, size: d.size, score: d.quality, hype: d.hype + 10, cost: d.ask,
      studio: d.studio, indie: true, share: d.share, platforms: choosePlatforms(s, d.genre),
    })
    log(s, `You published ${d.studio}'s "${g.name}" to an average review of ${g.score.toFixed(1)}.`, g.score >= 7 ? 'good' : g.score < 5 ? 'bad' : 'info')
  }
}

// ---------- branch studios ----------
export const BRANCH_REGIONS = REGIONS.filter(r => r.id !== 'na')
export const MAX_BRANCH_LEVEL = 5
export const branchOpenCost = (s: State) => Math.round(2e6 * inflation(s))
export const branchUpkeep = (s: State, b: Branch) => Math.round(3e4 * b.level * inflation(s))
export const branchUpgradeCost = (s: State, b: Branch) => Math.round(1.5e6 * b.level ** 2 * inflation(s))
export const branchSize = (level: number): SizeId => (['small', 'medium', 'large', 'aaa', 'aaa'] as SizeId[])[level - 1]
const BRANCH_WEEKS: Record<SizeId, number> = { small: 20, medium: 30, large: 40, aaa: 52, mmo: 52 }
export const branchBudget = (s: State, size: SizeId) => Math.round(Math.max(SIZE_BY_ID[size].budget, 1e5) * (1 + 0.08 * (year(s) - 1)))

export function openBranch(s: State, region: string, genre: string) {
  if (!has(s, 'satellite') || s.branches.some(b => b.region === region) || !REGION_BY_ID[region] || s.cash < branchOpenCost(s)) return
  spend(s, branchOpenCost(s), 'branches')
  const b: Branch = { id: s.nextId++, name: `${s.company} ${REGION_BY_ID[region].name}`, region, genre, level: 1, progress: 0, need: 0, current: null, games: 0 }
  s.branches.push(b)
  log(s, `${b.name} opens its doors. It will make ${GENRE_BY_ID[genre].name} games for your catalog.`, 'good')
}
export function upgradeBranch(s: State, id: number) {
  const b = s.branches.find(x => x.id === id)
  if (!b || b.level >= MAX_BRANCH_LEVEL || s.cash < branchUpgradeCost(s, b)) return
  spend(s, branchUpgradeCost(s, b), 'branches')
  b.level++
  log(s, `${b.name} grows to level ${b.level}: ${SIZE_BY_ID[branchSize(b.level)].name} games from now on.`, 'good')
}
export function setBranchGenre(s: State, id: number, genre: string) {
  const b = s.branches.find(x => x.id === id)
  if (b && GENRE_BY_ID[genre]) b.genre = genre
}
export function closeBranch(s: State, id: number) {
  const b = s.branches.find(x => x.id === id)
  if (!b) return
  s.branches = s.branches.filter(x => x !== b)
  log(s, `${b.name} has closed.`, 'bad')
}

/** Expected review for a branch's next game: level, plus how modern your best engine is for the genre. */
export const branchQuality = (s: State, b: Branch) =>
  clamp(4.5 + b.level * 0.35 + (genreQuality(bestEngine(s, b.genre).levels, b.genre) - eraLevel(year(s))) * 0.4, 2, 9.6)

function branchWeek(s: State, b: Branch) {
  spend(s, branchUpkeep(s, b), 'branches')
  if (!b.current) {
    const size = branchSize(b.level)
    if (s.cash < branchBudget(s, size)) return // waits for funding
    spend(s, branchBudget(s, size), 'branches')
    const fits = TOPICS.filter(t => t.good.includes(b.genre))
    b.current = { name: randomTitle(), topic: (fits.length ? pick(fits) : pick(TOPICS)).id, size }
    b.progress = 0
    b.need = BRANCH_WEEKS[size]
  }
  b.progress += 1 + 0.1 * (b.level - 1)
  if (b.progress < b.need) return
  const c = b.current
  const g = addOutsideGame(s, {
    name: c.name, topic: c.topic, genre: b.genre, size: c.size, score: clamp(branchQuality(s, b) + rand(-1.2, 1.2), 1, 10), hype: 10 + b.level * 5,
    cost: branchBudget(s, c.size), studio: b.name, indie: false, share: 1, platforms: choosePlatforms(s, b.genre),
  })
  b.current = null
  b.games++
  log(s, `${b.name} released "${g.name}" (${g.score.toFixed(1)}).`, g.score >= 7 ? 'good' : 'info')
}

export function publishingWeek(s: State) {
  if (week(s) % 4 === 0) refreshPitches(s)
  indieWeek(s)
  for (const b of s.branches) branchWeek(s, b)
}
