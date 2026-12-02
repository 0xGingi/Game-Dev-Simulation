// Pure simulation entry point: projects, reviews, catalog sales, DLC, company finances and the clock.
// One tick = one day; most economics run weekly. Other modules are re-exported so the UI imports one place.
import { ENGINE_COMPONENTS, GENRE_BY_ID, OFFICES, PC_PARTS, PERK_BY_ID, PLATFORMS, RESEARCH_BY_ID, SIZE_BY_ID, TOPIC_BY_ID, eraLevel, pcTierYear } from './data'
import {
  DAYS_PER_WEEK, WEEKS_PER_YEAR, availablePlatforms, genrePop, clamp, defaultPrice, earn, has, inflation, log, office,
  pick, platformById, pushCapped, HISTORY_WEEKS, platformUsers, rand, reputation, researchAvailable, sround, spend, week, year,
} from './core'
import { mmoWeek } from './mmo'
import { competition, rivalWeek, seedRivals, yearEndAwards } from './rivals'
import { rollEvent } from './events'
import { allLevels, communityRp, licensingIncome, starterEngine } from './engines'
import { eraMult, goalsWeek, newGoals, rollEra } from './goals'
import { featureRevenue, featureTail } from './features'
import { productionWeek } from './production'
import { publishingWeek, refreshPitches } from './publishing'
import { inService, mediaServicesWeek, storeBoost } from './media'
import { stockWeek } from './stock'
import { hardwareWeek } from './hardware'
import { checkMilestones } from './milestones'
import { esportsWeek } from './esports'
import { emptyLayout } from './layout'
import { devDay, projectsWeek, refreshOffers } from './projects'
import { contentRate, makeCandidate, productivity, skillTotal, staffDay, staffWeek, teamOn } from './staff'
import type { Game, State } from './types'

export * from './core'
export * from './staff'
export * from './mmo'
export * from './rivals'
export * from './projects'
export * from './hardware'
export * from './milestones'
export * from './esports'
export * from './layout'
export * from './engines'
export * from './goals'
export * from './features'
export * from './production'
export * from './publishing'
export * from './media'
export * from './stock'
export * from './legacy'
export { resolveEvent } from './events'

const SAVE_VERSION = 11

// ---------- new game / saves ----------
export function newGame(company = 'Pixel Forge', tutorial = false): State {
  const s: State = {
    version: SAVE_VERSION, company, day: 0, cash: 50_000, fans: 0, rp: 0, officeTier: 0,
    employees: [], candidates: [], projects: [], contractOffers: [], consoles: [], milestones: [], history: [],
    stats: { contracts: 0, contractsFailed: 0 }, games: [], research: [], ledger: [],
    weekIn: {}, weekOut: {}, trend: { genre: 'action', topic: 'fantasy', until: 26 },
    log: [], nextId: 1, weeksInRed: 0, gameOver: false, lastReview: null, pause: false,
    rivals: [], releases: [], awards: [], event: null, eventCooldown: 8,
    loans: [], perks: [], layout: emptyLayout(0), tutorial: tutorial ? 0 : -1,
    engines: [], licensedEngine: null, pc: defaultPc(), goals: { year: 0, base: { income: 0, games: 0, research: 0, contracts: 0 }, list: [] }, era: null,
    ...expansionDefaults(),
  }
  s.engines.push(starterEngine(s))
  s.employees.push({
    id: s.nextId++, name: 'You', design: 22, tech: 20, art: 12, salary: 0, morale: 100, energy: 100,
    assignment: 'idle', away: null, founder: true, traits: ['loyal'], look: { skin: '#f5d0b5', hair: '#2c1b10', shirt: '#f39c12' },
  })
  seedRivals(s)
  s.candidates = [makeCandidate(s), makeCandidate(s), makeCandidate(s)]
  refreshOffers(s)
  newGoals(s)
  log(s, `${company} is founded in a garage. Time to make your first game!`, 'good')
  return s
}

/** Set missing fields only. */
/** State introduced by the big expansion (save v11). */
const expansionDefaults = (): Pick<State, 'pitches' | 'signed' | 'branches' | 'mediaOffers' | 'mediaDeals' | 'service' | 'store' | 'stock' | 'lastExpo' | 'retired'> => ({
  pitches: [], signed: [], branches: [], mediaOffers: [], mediaDeals: [], service: null, store: null, stock: null, lastExpo: -999, retired: null,
})
const defaultPc = () => Object.fromEntries(PC_PARTS.map(p => [p.id, 1]))
const fill = <T extends object>(obj: T, defaults: Partial<T>) => Object.assign(obj, { ...defaults, ...obj })

/** Upgrade older saves in place. Each block fills in the fields that version introduced. */
export function migrate(raw: State): State {
  const s = raw as State & Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any -- legacy fields
  if (s.version < 2) {
    s.weekIn = {}; s.weekOut = {}
    delete s.weekIncome; delete s.weekExpenses
    s.ledger = s.ledger.map(l => ({ ...l, in: l.in ?? {}, out: l.out ?? {} }))
    Object.assign(s, { pause: false, releases: [], awards: [], event: null, eventCooldown: 8, crunchWeeks: 0, loans: [], perks: [], engineLicensing: false })
    seedRivals(s)
    for (const e of s.employees) e.traits ??= e.founder ? ['loyal'] : []
    for (const c of s.candidates) c.traits ??= []
    for (const g of s.games) fill(g, {
      ratio: 1, franchise: g.id, entry: 1, kind: 'new', pubCut: 0, pubName: null, bumpWeek: -999, bumpSize: 0,
      modTools: false, remastered: false, awards: [], dlc: { count: 0, progress: 0, need: 0, active: false },
    })
    if (s.project) fill(s.project, { kind: 'new', ref: null, speed: 1, publisher: null, overpromised: false })
    s.version = 2
  }
  if (s.version < 3) {
    // one project -> many; 'dev' assignment -> 'dev:<projectId>'; MMO servers -> regions
    const old = s.project as State['projects'][number] | null
    s.projects = []
    if (old) {
      old.id = s.nextId++
      fill(old, { crunchWeeks: s.crunchWeeks ?? 0, contract: null })
      s.projects.push(old)
    }
    for (const e of s.employees) if ((e.assignment as string) === 'dev') e.assignment = old ? `dev:${old.id}` : 'idle'
    for (const g of s.games) if (g.mmo && !g.mmo.regions) { g.mmo.regions = { na: Math.max(1, s.servers ?? (g.mmo as any).servers ?? 1) }; delete (g.mmo as any).servers }
    delete s.project; delete s.crunchWeeks
    Object.assign(s, { contractOffers: [], consoles: [], milestones: [], history: [], stats: { contracts: 0, contractsFailed: 0 } })
    refreshOffers(s)
    s.version = 3
  }
  if (s.version < 4) {
    s.layout = emptyLayout(s.officeTier)
    for (const c of s.consoles) fill(c, { gen: 1, successorOf: null, backCompat: false, thirdParty: 0 })
    for (const r of s.releases) r.platforms ??= []
    for (const r of s.rivals) if (r.next) r.next.platforms ??= []
    s.version = 4
  }
  if (s.version < 5) {
    s.tutorial = -1 // existing studios already know the ropes
    s.version = 5
  }
  if (s.version < 6) {
    const trim = (a: number[]) => a.splice(0, Math.max(0, a.length - HISTORY_WEEKS))
    for (const g of s.games) { trim(g.history); if (g.mmo) trim(g.mmo.history); if (g.esports) trim(g.esports.history) }
    for (const c of s.consoles) trim(c.history)
    s.version = 6
  }
  if (s.version < 7) {
    // office moved from a 960x540 vector scene to a 384x216 pixel scene
    const px = (p: { x: number; y: number }) => ({ x: Math.round(p.x * 0.4), y: Math.round(p.y * 0.4) })
    s.layout.desks = s.layout.desks.map(d => (d ? px(d) : null))
    s.layout.perks = Object.fromEntries(Object.entries(s.layout.perks).map(([k, v]) => [k, px(v)]))
    s.version = 7
  }
  if (s.version < 8) {
    // MMO work slot, engine versions, features and per-event cooldowns
    for (const g of s.games) {
      const m = g.mmo as (typeof g.mmo & { expansion?: { progress: number; need: number } | null; eventCooldown?: number }) | undefined
      if (!m) continue
      fill(m, { focus: 0.7, features: [], engine: eraLevel(Math.floor(g.releaseWeek / WEEKS_PER_YEAR) + 1) as never /* numeric until v10 */, cooldowns: { festival: m.eventCooldown ?? 0 } })
      m.work = m.expansion ? { kind: 'expansion', progress: m.expansion.progress, need: m.expansion.need } : m.work ?? null
      delete m.expansion; delete m.eventCooldown
    }
    s.version = 8
  }
  if (s.version < 9) {
    for (const p of s.projects) fill(p, { ads: {} })
    s.version = 9
  }
  if (s.version < 10) {
    // engine versions -> researched component levels + custom engines; workstations, server tiers, goals, eras
    const tiers = s.research.filter((id: string) => /^engine:\d+$/.test(id)).map((id: string) => +id.split(':')[1])
    const top = Math.max(1, ...tiers)
    s.research = s.research.filter((id: string) => !id.startsWith('engine:'))
    for (const c of ENGINE_COMPONENTS) for (let l = 2; l <= top; l++) s.research.push(`tech:${c.id}:${l}`)
    s.engines = [starterEngine(s)]
    if (top > 1) s.engines.push({ id: s.nextId++, name: `Legacy Engine v${top}`, levels: allLevels(top), built: week(s) })
    const best = s.engines.at(-1)!
    const ref = (n: number) => {
      const e = s.engines.find(x => x.levels.graphics === n)
      return e ? { id: e.id, name: e.name, levels: allLevels(n) } : { id: -n, name: `Engine v${n}`, levels: allLevels(n) } // retired version, no longer buildable
    }
    for (const p of s.projects) {
      const old = p as typeof p & { engineTier?: number }
      if (typeof p.engine !== 'object') p.engine = ref(old.engineTier ?? (p.engine as unknown as number) ?? 1)
      delete old.engineTier
      fill(p, { build: null })
    }
    for (const g of s.games) if (g.mmo) {
      if (typeof g.mmo.engine !== 'object') g.mmo.engine = ref(Math.min(top, (g.mmo.engine as unknown as number) || 1))
      fill(g.mmo, { serverTier: 1 })
    }
    s.licensedEngine = s.engineLicensing && top > 1 ? best.id : null
    delete s.engineLicensing
    fill(s, { pc: defaultPc(), era: null })
    newGoals(s)
    s.version = 10
  }
  if (s.version < 11) {
    fill(s, expansionDefaults())
    for (const p of s.projects) fill(p, { features: [], playtest: null, earlyAccess: null, crowdfund: null })
    // the tech tree, PC parts and server tiers now go further; nothing to convert
    s.version = 11
  }
  return s
}

// ---------- catalog sales: the long tail ----------
export function weeklySales(s: State, gm: Game) {
  if (gm.mmo && (!gm.mmo.online || gm.mmo.model !== 'b2p')) return { units: 0, revenue: 0 } // sub/F2P earn via live ops
  const w = week(s)
  const size = SIZE_BY_ID[gm.size]
  const appeal = (gm.userScore / 10) ** 3
  // Classics keep selling: tail floor rises with quality; digital storefronts and mod scenes fatten it.
  const tail = (0.012 + 0.05 * (gm.userScore / 10) ** 2) * (has(s, 'digital') ? 2 : 1) * (gm.modTools ? 1.6 : 1) * (gm.esports ? 1.4 : 1) * (gm.openSource ? 1.5 : 1) * featureTail(gm.features)
  const decay = 2 + gm.userScore * 0.9
  const onSale = gm.discountWeeks > 0
  const price = onSale ? gm.price * 0.5 : gm.price
  const priceMult = Math.min(4, (defaultPrice(s, gm.size) / Math.max(1, price)) ** 1.4) * (onSale ? 1.5 : 1)
  const trend = (s.trend.genre === gm.genre ? 1.4 : 1) * (s.trend.topic === gm.topic ? 1.2 : 1)
  const crowd = competition(s, gm)
  const bump = w >= gm.bumpWeek ? 1 + gm.bumpSize * Math.exp(-(w - gm.bumpWeek) / 3) : 1
  const series = gm.entry > 1 ? 1 + 0.15 * Math.min(3, gm.entry - 1) : 1
  let units = 0
  let gross = 0 // units weighted by how much of the price you keep on each platform
  const subscribed = inService(s, gm) ? 0.75 : 1 // some players play it on your subscription instead
  for (const gp of gm.platforms) {
    const p = platformById(s, gp.id)
    const age = w - gp.week
    const audience = platformUsers(s, p) * p.spend * genrePop(s) * (p.aff[gm.genre] ?? 0.7) * trend
    const curve = tail + (1 - tail) * Math.exp(-age / decay) * crowd
    const hype = 1 + (gm.hype / 60) * Math.exp(-age / 3)
    const potential = audience * appeal * 0.15 * size.reach * series
    const saturation = Math.max(0.2, 1 - gp.sold / Math.max(1, potential)) // ponytail: floor = new players keep discovering it
    const fanBoost = 1 + 0.35 * Math.log10(1 + s.fans / 5000) * Math.exp(-age / 4) // ponytail: log keeps the fan loop from snowballing
    const fanPort = gp.community ? 0.15 : 1 // fan-made ports reach a small slice of an official release
    const u = sround(audience * appeal * 0.012 * size.reach * series * curve * hype * fanBoost * bump * saturation * priceMult * eraMult(s, gm, gp.id) * fanPort * subscribed * rand(0.9, 1.1))
    gp.sold += u
    units += u
    gross += u * storeBoost(s, gp.id)
  }
  // 30% platform/retail cut (less through your own store), then the publisher's share
  return { units, revenue: gross * price * 0.7 * (1 - gm.pubCut) * featureRevenue(gm.features) }
}

const gameById = (s: State, id: number) => s.games.find(x => x.id === id)

export function setPrice(s: State, id: number, price: number) {
  const gm = gameById(s, id)
  if (gm) gm.price = clamp(Math.round(price), 1, 200)
}

export function discount(s: State, id: number) {
  const gm = gameById(s, id)
  if (!gm || gm.discountCooldown > 0) return
  gm.discountWeeks = 2
  gm.discountCooldown = 12
  log(s, `"${gm.name}" is 50% off for two weeks.`)
}

function fixBugs(gm: Game, amount: number) {
  const fixed = Math.min(gm.bugs, amount)
  gm.bugs -= fixed
  gm.userScore = clamp(gm.userScore + Math.min(0.8, (fixed / Math.max(1, gm.points)) * 4), 1, Math.max(gm.userScore, Math.min(10, gm.score + 1.5)))
  return fixed
}

export const patchCost = (gm: Game) => Math.round(2000 + gm.bugs * 150)
export function patch(s: State, id: number) {
  const gm = gameById(s, id)
  if (!gm || gm.bugs < 1 || s.cash < patchCost(gm)) return
  spend(s, patchCost(gm), 'production')
  const fixed = fixBugs(gm, gm.bugs * 0.6)
  gm.patches++
  log(s, `Patch 1.${gm.patches} for "${gm.name}" fixed ${Math.round(fixed)} bugs. Player sentiment improves.`, 'good')
}

/** Every missing port across the catalog, newest games first. */
// ---------- open source ----------
export const OPEN_SOURCE_AGE = WEEKS_PER_YEAR * 2
export const canOpenSource = (s: State, gm: Game) => !gm.openSource && !gm.indie && !gm.mmo?.online && week(s) - gm.releaseWeek >= OPEN_SOURCE_AGE
export const openGameFans = (gm: Game) => Math.round(500 + gm.units * 0.03 * (gm.userScore / 10) ** 2)
/** Fans port open-source games to every platform. They sell at tail level there: no launch spike. */
function communityPorts(s: State, gm: Game) {
  if (gm.mmo) return
  for (const p of availablePlatforms(s)) if (!gm.platforms.some(x => x.id === p.id)) gm.platforms.push({ id: p.id, week: gm.releaseWeek, sold: 0, community: true })
}
export function openSourceGame(s: State, id: number) {
  const gm = gameById(s, id)
  if (!gm || !canOpenSource(s, gm)) return
  const fans = openGameFans(gm)
  gm.openSource = true
  gm.dlc = { ...gm.dlc, active: false, auto: false }
  s.fans += fans
  communityPorts(s, gm)
  log(s, `"${gm.name}" is now open source. ${fans.toLocaleString()} new fans, and the community is porting it everywhere.`, 'good')
}

export const allPorts = (s: State) => [...s.games].sort((a, b) => b.releaseWeek - a.releaseWeek)
  .flatMap(gm => portTargets(s, gm).map(p => ({ game: gm.id, platform: p.id, cost: portCost(s, gm, p.id) })))
/** Port everything that's missing, newest games first, skipping what you can't afford. */
export function portAll(s: State) {
  let n = 0
  for (const x of allPorts(s)) if (s.cash >= x.cost) { port(s, x.game, x.platform, true); n++ }
  if (n) log(s, `Ported ${n} game${n > 1 ? 's' : ''} across your platforms.`, 'good')
  return n
}
export const portCost = (s: State, gm: Game, platform: string) =>
  Math.round(SIZE_BY_ID[gm.size].budget * 0.3 + 5000 * SIZE_BY_ID[gm.size].reach + platformById(s, platform).license)
/** Platforms a game can still be ported to. Live MMOs can only go to online-capable platforms. */
export const portTargets = (s: State, gm: Game) =>
  gm.openSource || (gm.mmo && !gm.mmo.online) ? [] : availablePlatforms(s).filter(p => !gm.platforms.some(x => x.id === p.id) && (!gm.mmo || p.mmo))
export function port(s: State, id: number, platform: string, quiet = false) {
  const gm = gameById(s, id)
  if (!gm || !portTargets(s, gm).some(p => p.id === platform)) return
  const cost = portCost(s, gm, platform)
  if (s.cash < cost) return
  spend(s, cost, 'production')
  gm.platforms.push({ id: platform, week: week(s), sold: 0 })
  if (!quiet) log(s, gm.mmo
    ? `"${gm.name}" launched on ${platformById(s, platform).name}. A new audience can join the world. Watch your server load.`
    : `"${gm.name}" was ported to ${platformById(s, platform).name}.`, 'good')
}

// ---------- DLC & post-launch support ----------
export const MAX_DLC = 6
export const dlcCost = (s: State, gm: Game) => Math.round(8000 * SIZE_BY_ID[gm.size].reach * (1 + 0.05 * (year(s) - 1)))
export function startDlc(s: State, id: number, auto = false) {
  const gm = gameById(s, id)
  if (!gm || gm.mmo || gm.openSource || gm.indie || gm.dlc.active || gm.dlc.count >= MAX_DLC || s.cash < dlcCost(s, gm)) return
  spend(s, dlcCost(s, gm), 'production')
  gm.dlc = { ...gm.dlc, active: true, progress: 0, need: Math.round(25 * SIZE_BY_ID[gm.size].reach * (1 + gm.dlc.count * 0.3)) }
  log(s, auto ? `The support team starts on DLC ${gm.dlc.count + 1} for "${gm.name}".` : `DLC ${gm.dlc.count + 1} for "${gm.name}" is in production. Assign a support team in Staff.`)
}
export function setAutoDlc(s: State, id: number, on: boolean) {
  const gm = gameById(s, id)
  if (gm) gm.dlc.auto = on
}

function supportWeek(s: State, gm: Game) {
  const production = teamOn(s, `support:${gm.id}`).reduce((sum, e) => sum + contentRate(s, e), 0)
  if (!production) return
  if (!gm.dlc.active && gm.dlc.auto) startDlc(s, gm.id, true) // stays inactive if maxed or unaffordable
  if (!gm.dlc.active) { fixBugs(gm, production * 0.5); return }
  gm.dlc.progress += production
  if (gm.dlc.progress < gm.dlc.need) return
  const attach = clamp(0.06 + 0.22 * (gm.userScore / 10) ** 2 - gm.dlc.count * 0.025, 0.02, 0.35)
  const units = Math.round(gm.units * attach)
  const price = Math.max(2, Math.round(gm.price * 0.4))
  const revenue = units * price * 0.7 * (1 - gm.pubCut)
  earn(s, revenue, 'dlc')
  gm.revenue += revenue
  if (gm.history.length) gm.history[gm.history.length - 1] += Math.round(revenue)
  gm.dlc = { ...gm.dlc, count: gm.dlc.count + 1, progress: 0, need: 0, active: false }
  gm.userScore = clamp(gm.userScore + 0.1, 1, Math.max(gm.userScore, Math.min(10, gm.score + 1.5)))
  gm.bumpWeek = week(s)
  gm.bumpSize = 0.7
  s.fans += Math.round(units * 0.02)
  log(s, `DLC ${gm.dlc.count} for "${gm.name}" sold ${units.toLocaleString()} copies and reignited interest in the game.`, 'good')
}

// ---------- company: research, office, perks, loans, licensing ----------
export function buyResearch(s: State, id: string) {
  const r = RESEARCH_BY_ID[id]
  if (!r || !researchAvailable(s, id) || s.rp < r.rp || s.cash < r.cash) return
  s.rp -= r.rp
  spend(s, r.cash, 'research')
  s.research.push(id)
  log(s, `Research complete: ${r.name}.`, 'good')
  if (id === 'publishing') refreshPitches(s) // first indie pitches arrive right away
}
export function moveOffice(s: State, tier: number) {
  const o = OFFICES[tier]
  if (!o || tier <= s.officeTier || s.cash < o.cost) return
  spend(s, o.cost, 'rent')
  s.officeTier = tier
  s.layout = emptyLayout(tier)
  log(s, `Moved into a new ${o.name}!`, 'good')
}
export function buyPerk(s: State, id: string) {
  const p = PERK_BY_ID[id]
  if (!p || s.perks.includes(id) || s.perks.length >= office(s).slots || s.cash < p.cost) return
  spend(s, p.cost, 'other')
  s.perks.push(id)
  log(s, `Installed a ${p.name.toLowerCase()} in the office.`, 'good')
}
export function sellPerk(s: State, id: string) {
  s.perks = s.perks.filter(x => x !== id)
}

export const maxLoan = (s: State) => Math.round(50_000 * (1 + 0.5 * (year(s) - 1)) * (reputation(s) / 5))
export const outstandingDebt = (s: State) => s.loans.reduce((sum, l) => sum + l.weekly * l.weeksLeft, 0)
export function takeLoan(s: State, amount: number) {
  if (amount <= 0 || outstandingDebt(s) + amount * 1.15 > maxLoan(s) * 1.15) return
  s.loans.push({ id: s.nextId++, principal: amount, weekly: (amount * 1.15) / WEEKS_PER_YEAR, weeksLeft: WEEKS_PER_YEAR })
  earn(s, amount, 'loans')
  log(s, `Took out a ${amount.toLocaleString()} bank loan (15% interest over a year).`)
}

// ---------- workstations ----------
/** Upgrading one part means buying it for every desk, so cost grows with the team. */
export const partCost = (s: State, tier: number) => Math.round(1500 * 2 ** (tier - 1) * inflation(s) * Math.max(1, s.employees.length))
export function partBlocker(s: State, part: string) {
  const def = PC_PARTS.find(p => p.id === part)
  const next = (s.pc[part] ?? 1) + 1
  if (!def || next > def.tiers.length) return 'Already top of the line.'
  if (year(s) < pcTierYear(next)) return `${def.tiers[next - 1]} arrives in year ${pcTierYear(next)}.`
  if (s.cash < partCost(s, next)) return 'Not enough cash.'
  return null
}
export function upgradePart(s: State, part: string) {
  if (partBlocker(s, part)) return
  const next = s.pc[part] + 1
  spend(s, partCost(s, next), 'other')
  s.pc[part] = next
  const def = PC_PARTS.find(p => p.id === part)!
  log(s, `Every workstation now has a ${def.tiers[next - 1]} (${def.name}).`, 'good')
}

// ---------- the clock ----------
function weekTick(s: State) {
  const w = week(s)
  for (const gm of s.games) {
    if (gm.mmo?.online) mmoWeek(s, gm)
    const { units, revenue } = weeklySales(s, gm)
    if (!gm.mmo || (gm.mmo.online && gm.mmo.model === 'b2p')) {
      gm.units += units
      gm.revenue += revenue
      if (gm.mmo) gm.history[gm.history.length - 1] += Math.round(revenue)
      else pushCapped(gm.history, Math.round(revenue))
      earn(s, revenue, 'sales')
      s.fans += Math.round(units * 0.01 * (gm.userScore / 10) ** 2 * (gm.studio ? 0.3 : 1)) // other studios' games win you fewer fans
    }
    if (!gm.mmo) supportWeek(s, gm)
    if (gm.openSource) communityPorts(s, gm)
    esportsWeek(s, gm)
    if (gm.discountWeeks > 0) gm.discountWeeks--
    if (gm.discountCooldown > 0) gm.discountCooldown--
  }
  s.fans = Math.round(s.fans * 0.997)

  rivalWeek(s)
  if (s.licensedEngine !== null) earn(s, licensingIncome(s), 'licensing')
  s.rp += communityRp(s)
  for (const e of teamOn(s, 'contract')) earn(s, (skillTotal(e) / 3) * 30 * productivity(s, e) * inflation(s), 'contract')

  spend(s, s.employees.reduce((sum, e) => sum + e.salary, 0), 'salaries')
  spend(s, office(s).rent, 'rent')
  for (const l of s.loans) { spend(s, l.weekly, 'loans'); l.weeksLeft-- }
  s.loans = s.loans.filter(l => l.weeksLeft > 0)

  projectsWeek(s)
  productionWeek(s)
  publishingWeek(s)
  mediaServicesWeek(s)
  stockWeek(s)
  hardwareWeek(s)
  staffWeek(s)

  if (w % 4 === 0) s.candidates = Array.from({ length: 3 + (s.officeTier > 1 ? 1 : 0) }, () => makeCandidate(s, (reputation(s) - 5) * 2))
  if (w >= s.trend.until) {
    s.trend = { genre: pick(Object.keys(GENRE_BY_ID)), topic: pick(Object.keys(TOPIC_BY_ID)), until: w + 26 }
    log(s, `Market trend: ${GENRE_BY_ID[s.trend.genre].name} games and ${TOPIC_BY_ID[s.trend.topic].name} themes are hot right now.`)
  }
  if (w % WEEKS_PER_YEAR === 0 && w > 0) {
    yearEndAwards(s)
    newGoals(s)
    rollEra(s)
    for (const p of PLATFORMS) {
      if (p.release === year(s)) log(s, `${p.name} launches! Dev kits are available.`, 'good')
      if (p.retire === year(s)) log(s, `${p.name} is discontinued. Its games live on in the bargain bin.`)
    }
  }

  s.eventCooldown = Math.max(0, s.eventCooldown - 1)
  rollEvent(s)
  checkMilestones(s)
  goalsWeek(s)
  if (w % 4 === 0) {
    s.history.push({ week: w, cash: Math.round(s.cash), fans: s.fans, players: s.games.reduce((sum, g) => sum + (g.mmo?.players ?? 0), 0) })
    if (s.history.length > 600) s.history.shift()
  }

  const sum = (r: Record<string, number>) => Math.round(Object.values(r).reduce((a, b) => a + b, 0))
  const round = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v)]))
  s.ledger.push({ week: w, income: sum(s.weekIn), expenses: sum(s.weekOut), in: round(s.weekIn), out: round(s.weekOut) })
  if (s.ledger.length > 104) s.ledger.shift()
  s.weekIn = {}
  s.weekOut = {}

  s.weeksInRed = s.cash < 0 ? s.weeksInRed + 1 : 0
  if (s.weeksInRed === 1) log(s, 'You are in the red! Twelve weeks of debt means bankruptcy. A bank loan might help.', 'bad')
  if (s.weeksInRed >= 12) {
    s.gameOver = true
    log(s, 'The bank has called in your debts. The studio is bankrupt.', 'bad')
  }
}

export function tick(s: State) {
  if (s.gameOver || s.retired) return
  s.day++
  devDay(s)
  staffDay(s)
  if (s.day % DAYS_PER_WEEK === 0) weekTick(s)
}
