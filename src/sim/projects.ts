// Game projects (several at once, each with its own team), reviews, and contract jobs with deadlines.
import { AREAS, CLIENTS, CONTRACT_JOBS, GAME_FEATURE_BY_ID, GENRE_BY_ID, MARKETING, PUBLISHERS, SIZE_BY_ID, TOPIC_BY_ID, eraLevel, type Area, type SizeId } from './data'
import {
  WEEKS_PER_YEAR, clamp, defaultPrice, earn, has, inflation, log, maxProjects, pcBonus, pick,
  platformById, rand, reputation, spend, week, year,
} from './core'
import { bestEngine, engineById, engineCost, engineDesignBlocker, engineRef, engineValue, engineWork, genreQuality, toolsSpeed } from './engines'
import { gameFeatureBlocker, gameFeatureCost, featureHype, featureMult, featureModTools, featureSlots, featureTime } from './features'
import { launchMmo } from './mmo'
import { pushRelease } from './rivals'
import { pledgeResult } from './stock'
import { bugRate, productivity, skillFor, teamOn } from './staff'
import type { ContractOffer, Employee, EngineLevels, Game, MmoModel, Project, State } from './types'

// ---------- quality / reviews ----------
export const genreFit = (alloc: Record<Area, number>, genre: string) =>
  1 - 0.5 * AREAS.reduce((d, a) => d + Math.abs(alloc[a] - GENRE_BY_ID[genre].ideal[a]), 0)
export function comboFit(topic: string, genre: string) {
  const t = TOPIC_BY_ID[topic]
  return t.good.includes(genre) ? 1 : t.bad.includes(genre) ? 0.25 : 0.6
}
const platformFit = (s: State, platforms: string[], genre: string) =>
  platforms.reduce((sum, id) => sum + (platformById(s, id).aff[genre] ?? 0.7), 0) / platforms.length
const expectFor = (s: State, size: SizeId) => SIZE_BY_ID[size].expect * (1 + 0.08 * (year(s) - 1))

export function evaluate(s: State, p: Project) {
  const yr = year(s)
  const pts = AREAS.reduce((sum, a) => sum + p.points[a], 0)
  const r = pts / expectFor(s, p.size)
  const base = 10 * (1 - Math.exp(-1.2 * r))
  const ref = p.ref !== null ? s.games.find(g => g.id === p.ref) : undefined
  const fit = genreFit(p.alloc, p.genre)
  const tech = clamp(1 + 0.08 * (genreQuality(p.engine.levels, p.genre) - eraLevel(yr)), 0.6, 1.15)
  const bugMult = 1 - Math.min(0.5, (p.bugs / Math.max(1, pts)) * 1.5)
  const recent = p.kind === 'new' && s.games.slice(-2).some(gm => gm.topic === p.topic && gm.genre === p.genre)
  const seriesRecent = ref ? s.games.filter(g => g.franchise === ref.franchise && week(s) - g.releaseWeek < 104).length : 0
  const sequel = p.kind === 'sequel' && ref ? (r < ref.ratio * 0.95 ? 0.92 : r > ref.ratio * 1.15 ? 1.05 : 1) : 1
  const mults = {
    fit: 0.55 + 0.45 * fit, combo: 0.75 + 0.25 * comboFit(p.topic, p.genre), plat: 0.9 + 0.1 * platformFit(s, p.platforms, p.genre),
    tech, bugs: bugMult, repeat: recent ? 0.85 : 1, sequel, fatigue: p.kind === 'sequel' && seriesRecent >= 2 ? 0.9 : 1,
    nostalgia: p.kind === 'remaster' && ref && ref.score >= 8 ? 1.03 : 1,
    features: featureMult(p.features, p.genre),
  }
  let score = clamp(Object.values(mults).reduce((a, b) => a * b, base), 1, 10)
  const letdown = p.overpromised && score < 8
  if (letdown) score *= 0.94

  const note = (v: number, good: string, bad: string, okay?: string) => (v >= 0.97 ? good : v < 0.85 ? bad : okay ?? null)
  const breakdown = [
    r >= 1.3 ? 'Content: far beyond expectations' : r >= 0.9 ? 'Content: meets expectations' : 'Content: thin for its size and era',
    note(mults.fit, 'Focus: perfect for the genre', 'Focus: wrong priorities for this genre', 'Focus: decent for the genre'),
    note(mults.combo, 'Topic & genre: a great match', 'Topic & genre: an odd combination'),
    note(mults.plat, 'Platforms: ideal audience', 'Platforms: poor fit for this genre'),
    note(tech, 'Tech: cutting edge', 'Tech: engine feels dated'),
    note(bugMult, 'Stability: polished', 'Stability: riddled with bugs', 'Stability: some bugs'),
    recent ? 'Players feel they have played this before' : null,
    sequel > 1 ? 'Sequel: bigger and better than the original' : sequel < 1 ? 'Sequel: more of the same' : null,
    mults.fatigue < 1 ? 'Franchise fatigue is setting in' : null,
    mults.nostalgia > 1 ? 'Nostalgia: a beloved classic, lovingly restored' : null,
    p.features?.length ? (mults.features >= 1.04 ? 'Features: exactly what fans of the genre wanted' : mults.features < 1 ? 'Features: odd choices for this genre' : null) : null,
    letdown ? 'Did not live up to the hype you promised' : null,
  ].filter((x): x is string => !!x)
  return { score, breakdown, points: pts, ratio: r }
}

// ---------- starting projects ----------
export interface ProjectSpec {
  name: string; topic: string; genre: string; size: SizeId; platforms: string[]
  alloc: Record<Area, number>; mmoModel?: MmoModel
  kind?: 'new' | 'sequel' | 'remaster'; ref?: number | null; publisher?: string | null
  team: number[] // employee ids to move onto the project
  engineId?: number // defaults to the engine that suits the genre best
  features?: string[]
  crowdfund?: boolean
}

export const projectById = (s: State, id: number) => s.projects.find(p => p.id === id)
/** Game and contract projects use office slots; an engine build is separate R&D and doesn't. */
export const slotsUsed = (s: State) => s.projects.filter(p => !p.build).length
export const projectTeam = (s: State, p: Project) => s.employees.filter(e => e.assignment === `dev:${p.id}`)

export function projectCost(s: State, spec: Pick<ProjectSpec, 'size' | 'platforms' | 'kind' | 'features'>) {
  const size = SIZE_BY_ID[spec.size]
  // features cost a share of the size budget (with a floor so they aren't free on tiny games)
  const base = Math.max(size.budget, 20_000) * (1 + 0.08 * (year(s) - 1))
  const budget = size.budget * (1 + 0.08 * (year(s) - 1)) * (spec.kind === 'remaster' ? 0.5 : 1) + base * gameFeatureCost(spec.features)
  return Math.round(budget + spec.platforms.reduce((sum, id) => sum + platformById(s, id).license, 0))
}

export const canRemaster = (s: State, g: Game) =>
  !g.mmo && !g.remastered && !g.openSource && !g.indie && g.kind !== 'remaster' && g.score >= 6 && week(s) - g.releaseWeek >= WEEKS_PER_YEAR * 6

/** Publisher offers available for a project of this size. */
export function publishersFor(s: State, size: SizeId) {
  const rep = reputation(s)
  const estimate = (SIZE_BY_ID[size].budget + 25_000 * SIZE_BY_ID[size].reach) * (1 + 0.08 * (year(s) - 1))
  return PUBLISHERS.filter(p => p.sizes.includes(size)).map(p => ({
    ...p, advanceCash: Math.round(estimate * p.advance), locked: rep < p.minRep || s.fans < p.minFans,
  }))
}

export function canStart(s: State, spec: ProjectSpec): string | null {
  const size = SIZE_BY_ID[spec.size]
  if (slotsUsed(s) >= maxProjects(s)) return `Your office supports ${maxProjects(s)} project${maxProjects(s) > 1 ? 's' : ''} at once — move to a bigger one.`
  if (!spec.name.trim()) return 'Name your game.'
  if (!spec.platforms.length) return 'Pick at least one platform.'
  if (spec.platforms.length > 3) return 'Max 3 platforms.'
  if (spec.size === 'mmo' && !spec.platforms.every(id => platformById(s, id).mmo)) return 'MMOs need online-capable platforms.'
  const engine = engineById(s, spec.engineId) ?? bestEngine(s, spec.genre, spec.size === 'mmo')
  if (spec.size === 'mmo' && engine.levels.network < 2) return 'MMOs need an engine with Networking 2 or better.'
  const feats = spec.features ?? []
  if (feats.length > featureSlots(s, spec.size)) return `${SIZE_BY_ID[spec.size].name} games have room for ${featureSlots(s, spec.size)} feature${featureSlots(s, spec.size) > 1 ? 's' : ''}.`
  for (const id of feats) {
    const f = GAME_FEATURE_BY_ID[id]
    const why = f ? gameFeatureBlocker(s, f, engine.levels) : 'Unknown feature'
    if (why) return `${f?.name ?? id}: ${why.toLowerCase()}.`
  }
  if (spec.crowdfund && (!has(s, 'crowdfunding') || spec.kind === 'remaster' || spec.publisher)) return 'Crowdfunding needs research, and not with a publisher or for a remaster.'
  const ref = spec.ref != null ? s.games.find(g => g.id === spec.ref) : undefined
  if (spec.kind === 'remaster' && (!ref || !canRemaster(s, ref))) return 'That game cannot be remastered.'
  if (spec.kind === 'sequel' && !ref) return 'Pick the game this is a sequel to.'
  if (ref?.indie) return `That game belongs to ${ref.studio}.`
  if (spec.publisher && !publishersFor(s, spec.size).some(p => p.id === spec.publisher && !p.locked)) return 'That publisher will not sign this deal.'
  if (spec.team.length < size.minTeam) return `${size.name} games need a team of ${size.minTeam}+ (you picked ${spec.team.length}).`
  const advance = spec.publisher ? publishersFor(s, spec.size).find(p => p.id === spec.publisher)!.advanceCash : 0
  if (s.cash + advance < projectCost(s, spec)) return 'Not enough cash for budget & licenses.'
  return null
}

const normalize = (alloc: Record<Area, number>) => {
  const total = AREAS.reduce((sum, a) => sum + alloc[a], 0) || 1
  return Object.fromEntries(AREAS.map(a => [a, alloc[a] / total])) as Record<Area, number>
}
const zeroPoints = () => Object.fromEntries(AREAS.map(a => [a, 0])) as Record<Area, number>

function assignTeam(s: State, pid: number, team: number[]) {
  for (const e of s.employees) if (team.includes(e.id)) e.assignment = `dev:${pid}`
}

export function startProject(s: State, spec: ProjectSpec) {
  const err = canStart(s, spec)
  if (err) return err
  const kind = spec.kind ?? 'new'
  const ref = spec.ref != null ? s.games.find(g => g.id === spec.ref) ?? null : null
  if (ref && kind !== 'new') Object.assign(spec, { topic: ref.topic, genre: ref.genre })
  if (ref && kind === 'remaster') spec.size = ref.size
  const cost = projectCost(s, spec)
  spend(s, cost, 'production')
  const deal = spec.publisher ? publishersFor(s, spec.size).find(p => p.id === spec.publisher)! : null
  if (deal) earn(s, deal.advanceCash, 'deals')

  const head = kind === 'remaster' && ref ? expectFor(s, spec.size) * 0.4 * (ref.score / 10) : 0
  const p: Project = {
    id: s.nextId++, name: spec.name.trim(), topic: spec.topic, genre: spec.genre, size: spec.size, platforms: spec.platforms,
    mmoModel: spec.mmoModel ?? 'sub', alloc: normalize(spec.alloc), progress: 0, phase: 'dev',
    points: Object.fromEntries(AREAS.map(a => [a, head * GENRE_BY_ID[spec.genre].ideal[a]])) as Record<Area, number>,
    bugs: 0, crunch: false, engine: engineRef(engineById(s, spec.engineId) ?? bestEngine(s, spec.genre, spec.size === 'mmo')), build: null, cost, startDay: s.day,
    hype: !ref ? 0 : kind === 'sequel' ? clamp((ref.score - 5) * 8, 0, 40) : ref.score * 4,
    kind, ref: ref?.id ?? null, speed: kind === 'remaster' ? 0.45 : 1, crunchWeeks: 0, contract: null,
    publisher: deal ? { name: deal.name, cut: deal.cut, hype: deal.hype } : null, overpromised: false, ads: {},
    features: [...(spec.features ?? [])], playtest: null, earlyAccess: null, crowdfund: null,
  }
  p.speed *= 1 + featureTime(p.features)
  p.hype = Math.min(100, p.hype + featureHype(p.features))
  s.projects.push(p)
  assignTeam(s, p.id, spec.team)
  if (spec.crowdfund) {
    const weeks = Number.isFinite(daysLeft(s, p)) ? daysLeft(s, p) / 7 : 52
    p.crowdfund = { weeksLeft: 4, raised: 0, backers: 0, promise: week(s) + Math.ceil(weeks * 1.25) + 4 }
  }
  log(s, `Development started on "${p.name}".${deal ? ` ${deal.name} paid a ${deal.advanceCash.toLocaleString()} advance.` : ''}`)
  return null
}

/** Remove a finished/cancelled project and send its team to the bench. */
function endProject(s: State, p: Project) {
  s.projects = s.projects.filter(x => x !== p)
  for (const e of s.employees) if (e.assignment === `dev:${p.id}`) e.assignment = 'idle'
}

export function setAlloc(s: State, pid: number, alloc: Record<Area, number>) {
  const p = projectById(s, pid)
  if (p && !p.contract) p.alloc = normalize(alloc)
}
export function setCrunch(s: State, pid: number, on: boolean) {
  const p = projectById(s, pid)
  if (p) p.crunch = on
}

export function marketing(s: State, pid: number, id: string) {
  const p = projectById(s, pid)
  const m = MARKETING.find(x => x.id === id)
  if (!p || p.contract || !m || s.cash < m.cost || (m.requires && !has(s, m.requires)) || (p.ads[id] ?? 0) >= m.max) return
  spend(s, m.cost, 'marketing')
  p.ads[id] = (p.ads[id] ?? 0) + 1
  p.hype = Math.min(100, p.hype + m.hype * (1 - p.hype / 150))
  log(s, `${m.name} for "${p.name}" — hype is building.`)
}

/** Moving an in-progress game to your newest engine: costs cash, sets progress back and adds bugs. */
export function projectEngineUpgrade(s: State, p: Project) {
  if (p.contract || p.build) return null
  const best = bestEngine(s, p.genre)
  const gain = engineValue(best.levels, p.genre) - engineValue(p.engine.levels, p.genre)
  if (gain < 0.25) return null
  const jump = Math.max(1, Math.round(gain))
  const size = SIZE_BY_ID[p.size]
  return {
    target: best, gain,
    cost: Math.round((size.budget * 0.1 + 5000 * size.reach) * jump * (1 + 0.05 * (year(s) - 1))),
    setback: Math.min(0.5, 0.1 * jump), // share of development progress lost
    bugs: 0.05 * jump,
  }
}
export function upgradeProjectEngine(s: State, pid: number) {
  const p = projectById(s, pid)
  const up = p && projectEngineUpgrade(s, p)
  if (!p || !up || s.cash < up.cost) return
  spend(s, up.cost, 'production')
  p.engine = engineRef(up.target)
  p.progress = Math.max(0, p.progress - up.setback)
  if (p.phase === 'polish') p.phase = 'dev' // back to building on the new tech
  p.bugs += AREAS.reduce((sum, a) => sum + p.points[a], 0) * up.bugs // migration breaks things
  log(s, `"${p.name}" moved to the ${up.target.name} engine.`)
}

// ---------- building engines ----------
export function engineBuildBlocker(s: State, name: string, levels: EngineLevels, team: number[]) {
  if (s.projects.some(p => p.build)) return 'You are already building an engine.'
  if (!team.length) return 'Pick at least one person to build it.'
  return engineDesignBlocker(s, name, levels)
}
/** Building an engine is a project: it takes a slot and a team, and finishes when the work is done. */
export function startEngineBuild(s: State, name: string, levels: EngineLevels, team: number[]) {
  const err = engineBuildBlocker(s, name, levels, team)
  if (err) return err
  const cost = engineCost(s, levels)
  spend(s, cost, 'research')
  const p: Project = {
    id: s.nextId++, name: name.trim(), topic: 'scifi', genre: 'simulation', size: 'small', platforms: [], mmoModel: 'sub',
    alloc: { gameplay: 0.1, story: 0, world: 0.15, graphics: 0.15, audio: 0.1, tech: 0.5 }, progress: 0, phase: 'dev', points: zeroPoints(),
    bugs: 0, hype: 0, crunch: false, engine: engineRef(bestEngine(s)), build: { name: name.trim(), levels: { ...levels }, need: engineWork(levels) },
    cost, startDay: s.day, kind: 'engine', ref: null, speed: 1, crunchWeeks: 0, contract: null, publisher: null, overpromised: false, ads: {},
  }
  s.projects.push(p)
  assignTeam(s, p.id, team)
  log(s, `Engine work begins: ${p.name}.`)
  return null
}
function completeEngine(s: State, p: Project) {
  const b = p.build!
  s.engines.push({ id: s.nextId++, name: b.name, levels: b.levels, built: week(s) })
  log(s, `The ${b.name} engine is finished and ready for new projects.`, 'good')
  endProject(s, p)
}

export function cancelProject(s: State, pid: number) {
  const p = projectById(s, pid)
  if (!p) return
  if (p.contract) failContract(s, p, 'was abandoned')
  else log(s, `"${p.name}" was cancelled.`, 'bad')
  endProject(s, p)
}

/** Days left at the current team size (Infinity when nobody is assigned). */
/** Engine work points a team produces per day. Past 12 people, extra hands add nothing. */
export function buildRate(s: State, team: Employee[]) {
  const raw = team.reduce((sum, e) => sum + ((e.tech * 0.7 + e.design * 0.3) / 20) * productivity(s, e), 0)
  return raw * Math.min(1, 12 / Math.max(1, team.length)) * (1 + pcBonus(s, 'cpu'))
}

export function daysLeft(s: State, p: Project) {
  const n = teamOn(s, `dev:${p.id}`).length
  if (!n) return Infinity
  if (p.build) { const rate = buildRate(s, teamOn(s, `dev:${p.id}`)); return rate > 0 ? Math.ceil(((1 - p.progress) * p.build.need) / rate) : Infinity }
  const size = SIZE_BY_ID[p.size]
  const speed = (p.crunch ? 1.2 : 1) * toolsSpeed(p.engine.levels) * (1 + pcBonus(s, 'cpu'))
  return Math.ceil(((1 - p.progress) * size.days * p.speed * clamp((size.idealTeam / n) ** 0.6, 0.6, 3)) / speed)
}

/** Past 1.5x the ideal team size, extra people add no output at all. */
export const teamEfficiency = (size: SizeId, n: number) => Math.min(1, (SIZE_BY_ID[size].idealTeam * 1.5) / Math.max(1, n))

function devDayFor(s: State, p: Project) {
  const team = teamOn(s, `dev:${p.id}`)
  if (!team.length) return
  const size = SIZE_BY_ID[p.size]
  const qa = has(s, 'qa') ? 0.7 : 1
  const fixMult = s.perks.includes('qalab') ? 1.4 : 1
  // Brooks's law: oversized teams add no output, and coordination breeds bugs.
  const eff = p.contract ? 1 : teamEfficiency(p.size, team.length)
  const chaos = 1 + Math.max(0, team.length / size.idealTeam - 1) * 0.25
  if (p.build) {
    const work = buildRate(s, team)
    p.progress = Math.min(1, p.progress + work / p.build.need)
    s.rp += work * 0.15
    if (p.progress >= 1) completeEngine(s, p)
    return
  }
  const lessBugs = 1 - pcBonus(s, 'ram')
  // better tools and CPUs mean the same content in less time, not less content
  const fast = p.contract ? 1 : toolsSpeed(p.engine.levels) * (1 + pcBonus(s, 'cpu'))
  let out = 0
  for (const e of team) {
    const prod = productivity(s, e)
    if (p.phase === 'polish') { p.bugs = Math.max(0, p.bugs - (e.tech / 20) * prod * fixMult); continue }
    let mine = 0
    for (const a of AREAS) {
      const v = (p.alloc[a] * skillFor(s, e, a) / 20) * prod * eff * fast
      p.points[a] += v
      mine += v
    }
    out += mine
    if (!p.contract) p.bugs += mine * 0.22 * bugRate(e) * qa * chaos * lessBugs * (p.crunch ? 1.6 : 1)
  }
  s.rp += out * 0.35 // shipping games is the main RP source; a first small game still earns a topic
  if (p.contract) {
    const c = p.contract
    p.progress = Math.min(1, ...Object.entries(c.req).map(([a, need]) => p.points[a as Area] / (need ?? 1)))
    if (p.progress >= 1) completeContract(s, p)
    return
  }
  if (p.phase === 'dev') {
    const speed = (p.crunch ? 1.2 : 1) * fast
    p.progress += speed / (size.days * p.speed * clamp((size.idealTeam / team.length) ** 0.6, 0.6, 3))
    if (p.progress >= 1) {
      p.progress = 1
      p.phase = 'polish'
      s.pause = true
      log(s, `"${p.name}" is content complete! Polish to squash bugs, or release now.`, 'good')
    }
  }
}

export function devDay(s: State) {
  for (const p of [...s.projects]) devDayFor(s, p)
}

export function releaseProject(s: State, pid: number) {
  const p = projectById(s, pid)
  if (!p || p.contract || p.build || p.phase !== 'polish') return
  const { score, breakdown, points, ratio } = evaluate(s, p)
  const reviews = Array.from({ length: 4 }, () => Math.round(clamp(score + rand(-0.8, 0.8), 1, 10)))
  const critic = reviews.reduce((a, b) => a + b, 0) / 4
  const w = week(s)
  const ref = p.ref !== null ? s.games.find(g => g.id === p.ref) : undefined
  const id = s.nextId++
  const series = ref ? s.games.filter(g => g.franchise === ref.franchise) : []
  const game: Game = {
    id, name: p.name, topic: p.topic, genre: p.genre, size: p.size,
    platforms: p.platforms.map(pid => ({ id: pid, week: w, sold: 0 })), releaseWeek: w,
    reviews, score: critic, userScore: clamp(score, 1, 10), bugs: p.bugs, points, ratio, price: defaultPrice(s, p.size),
    hype: Math.min(100, p.hype + (p.publisher?.hype ?? 0) + reputation(s) * 1.5), units: 0, revenue: 0, cost: p.cost, history: [],
    discountWeeks: 0, discountCooldown: 0, patches: 0, breakdown,
    franchise: ref ? ref.franchise : id, entry: p.kind === 'sequel' ? Math.max(...series.map(g => g.entry)) + 1 : ref?.entry ?? 1,
    kind: p.kind === 'contract' || p.kind === 'engine' ? 'new' : p.kind, pubCut: p.publisher?.cut ?? 0, pubName: p.publisher?.name ?? null,
    dlc: { count: 0, progress: 0, need: 0, active: false }, bumpWeek: -999, bumpSize: 0, modTools: featureModTools(p.features), remastered: false, awards: [],
    features: p.features?.length ? [...p.features] : undefined,
  }
  const ea = p.earlyAccess
  if (ea) {
    game.hype *= 0.6 // most fans already bought in early access
    game.units += ea.units
    game.revenue += ea.revenue
    game.platforms[0].sold += ea.units
  }
  if (p.size === 'mmo') game.mmo = launchMmo(s, game, p.mmoModel, p.engine)
  if (ref && p.kind === 'remaster') { ref.remastered = true; ref.bumpWeek = w; ref.bumpSize = 0.4 }
  s.games.push(game)
  pushRelease(s, { name: game.name, studio: s.company, genre: game.genre, topic: game.topic, size: game.size, score: critic, week: w, mine: true, platforms: p.platforms })
  endProject(s, p)
  s.lastReview = game.id
  s.fans += Math.round(Math.max(0, critic - 5) * 50 * SIZE_BY_ID[p.size].reach)
  const lessons = Math.round(25 * critic * SIZE_BY_ID[p.size].reach) // post-mortem: every release teaches something
  s.rp += lessons
  if (critic >= 8) for (const e of s.employees) e.morale = Math.min(100, e.morale + 10)
  log(s, `"${game.name}" released to an average review of ${critic.toFixed(1)}. The post-mortem earned ${lessons} RP.`, critic >= 7 ? 'good' : critic < 5 ? 'bad' : 'info')
  pledgeResult(s, critic)
  const cf = p.crowdfund
  if (cf && cf.weeksLeft <= 0) {
    const late = w > cf.promise
    if (critic >= 8 && !late) { s.fans += Math.round(cf.backers * 0.5); log(s, `Backers of "${game.name}" are thrilled: delivered on time, and great.`, 'good') }
    else if (critic < 6 || late) { s.fans = Math.max(0, s.fans - Math.round(cf.backers * 0.6)); log(s, `Backers of "${game.name}" feel let down${late ? ': it shipped late' : ''}${critic < 6 ? ', and it isn\'t very good' : ''}.`, 'bad') }
  }
}

/** A released game record for something you didn't develop in-house (published indies, branch studios). */
export function addOutsideGame(s: State, o: { name: string; topic: string; genre: string; size: SizeId; score: number; hype: number; cost: number; studio: string; indie: boolean; share: number; platforms: string[] }) {
  const w = week(s)
  const reviews = Array.from({ length: 4 }, () => Math.round(clamp(o.score + rand(-0.8, 0.8), 1, 10)))
  const critic = reviews.reduce((a, b) => a + b, 0) / 4
  const id = s.nextId++
  const game: Game = {
    id, name: o.name, topic: o.topic, genre: o.genre, size: o.size, platforms: o.platforms.map(pid => ({ id: pid, week: w, sold: 0 })), releaseWeek: w,
    reviews, score: critic, userScore: clamp(o.score, 1, 10), bugs: 0, points: 0, ratio: 1, price: defaultPrice(s, o.size),
    hype: Math.min(100, o.hype + reputation(s)), units: 0, revenue: 0, cost: o.cost, history: [], discountWeeks: 0, discountCooldown: 0, patches: 0,
    breakdown: [`Developed by ${o.studio}`], franchise: id, entry: 1, kind: 'new', pubCut: 1 - o.share, pubName: o.indie ? o.studio : null,
    dlc: { count: 0, progress: 0, need: 0, active: false }, bumpWeek: -999, bumpSize: 0, modTools: false, remastered: false, awards: [],
    studio: o.studio, indie: o.indie || undefined,
  }
  s.games.push(game)
  pushRelease(s, { name: game.name, studio: s.company, genre: game.genre, topic: game.topic, size: game.size, score: critic, week: w, mine: true, platforms: o.platforms })
  s.fans += Math.round(Math.max(0, critic - 5) * (o.indie ? 15 : 40) * SIZE_BY_ID[o.size].reach)
  return game
}

// ---------- contract jobs ----------
function makeOffer(s: State): ContractOffer {
  const job = pick(CONTRACT_JOBS)
  const total = 40 * (1 + 0.3 * (year(s) - 1)) * rand(0.6, 1.8)
  const weights = job.areas.map(() => rand(0.5, 1.5))
  const wsum = weights.reduce((a, b) => a + b, 0)
  const req = Object.fromEntries(job.areas.map((a, i) => [a, Math.round((total * weights[i]) / wsum)]))
  const weeks = Math.ceil((total / (9 * (1 + 0.2 * (year(s) - 1)))) * rand(1.1, 1.6)) + 1
  const pay = Math.round(total * 250 * inflation(s) * rand(0.9, 1.25) / 100) * 100
  return { id: s.nextId++, client: pick(CLIENTS), title: job.title, req, weeks, pay, penalty: Math.round(pay * 0.5), expires: week(s) + 8 }
}
export function refreshOffers(s: State) {
  s.contractOffers = s.contractOffers.filter(o => o.expires > week(s))
  while (s.contractOffers.length < 3) s.contractOffers.push(makeOffer(s))
}

export function acceptContract(s: State, offerId: number, team: number[]) {
  const o = s.contractOffers.find(x => x.id === offerId)
  if (!o) return 'That offer is gone.'
  if (slotsUsed(s) >= maxProjects(s)) return 'No free project slot.'
  if (!team.length) return 'Pick at least one person.'
  const total = Object.values(o.req).reduce((a, b) => a + (b ?? 0), 0)
  const alloc = Object.fromEntries(AREAS.map(a => [a, (o.req[a] ?? 0) / total])) as Record<Area, number>
  const p: Project = {
    id: s.nextId++, name: `${o.title} for ${o.client}`, topic: 'fantasy', genre: 'action', size: 'small', platforms: [], mmoModel: 'sub',
    alloc, progress: 0, phase: 'dev', points: zeroPoints(), bugs: 0, hype: 0, crunch: false, engine: engineRef(bestEngine(s)), build: null, cost: 0,
    startDay: s.day, kind: 'contract', ref: null, speed: 1, crunchWeeks: 0, publisher: null, overpromised: false, ads: {},
    contract: { client: o.client, req: o.req, deadline: week(s) + o.weeks, pay: o.pay, penalty: o.penalty },
  }
  s.projects.push(p)
  s.contractOffers = s.contractOffers.filter(x => x !== o)
  assignTeam(s, p.id, team)
  log(s, `Signed a contract with ${o.client}: ${o.title} in ${o.weeks} weeks.`)
  return null
}

function completeContract(s: State, p: Project) {
  const c = p.contract!
  earn(s, c.pay, 'contract')
  s.fans += Math.round(c.pay / 500)
  s.stats.contracts++
  log(s, `Delivered "${p.name}" on time — ${c.client} paid ${c.pay.toLocaleString()}.`, 'good')
  endProject(s, p)
}
function failContract(s: State, p: Project, why: string) {
  const c = p.contract!
  spend(s, c.penalty, 'other')
  s.stats.contractsFailed++
  log(s, `"${p.name}" ${why}. ${c.client} charged a ${c.penalty.toLocaleString()} penalty.`, 'bad')
}

export function projectsWeek(s: State) {
  const w = week(s)
  for (const p of [...s.projects]) {
    p.hype = Math.max(0, p.hype - 0.7)
    p.crunchWeeks = p.crunch ? p.crunchWeeks + 1 : 0
    if (p.contract && w > p.contract.deadline) { failContract(s, p, 'missed its deadline'); endProject(s, p) }
  }
  if (w % 4 === 0) refreshOffers(s)
}
