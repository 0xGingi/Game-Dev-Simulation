import { expect, test } from 'bun:test'
import { AREAS, GENRE_BY_ID, MMO_FEATURE_BY_ID, MMO_FEATURES as MMO_FEATURES_ALL, RESEARCH } from './data'
import * as E from './engine'
import type { EngineLevels, Project, State } from './types'

const run = (s: State, days: number) => { for (let i = 0; i < days; i++) E.tick(s) }
const alloc = (genre: string) => ({ ...GENRE_BY_ID[genre].ideal })
const rich = () => { const s = E.newGame(); s.cash = 1e9; return s }

const everyone = (s: State) => s.employees.map(e => e.id)
/** Give the studio a finished engine with every component at level n (or custom levels). */
const addEngine = (s: State, n: number, over: Partial<EngineLevels> = {}) => {
  const e = { id: s.nextId++, name: `Test Engine ${n}`, levels: { ...E.allLevels(n), ...over }, built: E.week(s) }
  s.engines.push(e)
  return e
}
function ship(s: State, spec: Partial<E.ProjectSpec> = {}) {
  expect(E.startProject(s, { name: 'Test Quest', topic: 'fantasy', genre: 'adventure', size: 'small', platforms: ['pc'], alloc: alloc('adventure'), team: everyone(s), ...spec })).toBeNull()
  const p = s.projects.at(-1)!
  while (p.phase === 'dev') E.tick(s)
  run(s, 14) // polish
  E.releaseProject(s, p.id)
  return s.games.at(-1)!
}

const project = (over: Partial<Project>): Project => ({
  name: 'x', topic: 'fantasy', genre: 'rpg', size: 'small', platforms: ['pc'], progress: 1, phase: 'polish', bugs: 0, hype: 0,
  crunch: false, engine: { id: 0, name: 'Starter Kit', levels: E.allLevels(1) }, build: null, mmoModel: 'sub', cost: 0, startDay: 0, kind: 'new', ref: null, speed: 1, publisher: null, id: 999, crunchWeeks: 0, contract: null,
  overpromised: false, ads: {}, alloc: alloc('rpg'), points: Object.fromEntries(AREAS.map(a => [a, 15])) as Project['points'], ...over,
})

test('first game ships with sane reviews and earns money', () => {
  const s = E.newGame()
  const gm = ship(s)
  expect(gm.score).toBeGreaterThanOrEqual(3)
  expect(gm.score).toBeLessThanOrEqual(9)
  run(s, 7 * 20)
  expect(gm.revenue).toBeGreaterThan(5000)
})

test('long tail: games never go fully off the shelf', () => {
  const s = rich()
  const gm = ship(s)
  run(s, 7 * 52 * 15)
  expect(gm.history.slice(-52).reduce((a, b) => a + b, 0)).toBeGreaterThan(0)
})

test('genre focus matters', () => {
  const s = E.newGame()
  const good = E.evaluate(s, project({})).score
  const bad = E.evaluate(s, project({ alloc: { gameplay: 0, story: 0, world: 0, graphics: 0, audio: 1, tech: 0 } })).score
  expect(good).toBeGreaterThan(bad + 1)
})

test('overpromising hurts a game that is not great', () => {
  const s = E.newGame()
  const weak = { points: Object.fromEntries(AREAS.map(a => [a, 4])) as Project['points'] }
  expect(E.evaluate(s, project({ ...weak, overpromised: true })).score).toBeLessThan(E.evaluate(s, project(weak)).score)
})

test('sequels join the franchise and get a hype head start', () => {
  const s = rich()
  const first = ship(s)
  E.startProject(s, { name: 'Test Quest 2', topic: 'scifi', genre: 'puzzle', size: 'small', platforms: ['pc'], alloc: alloc('adventure'), kind: 'sequel', ref: first.id, team: everyone(s) })
  const p = s.projects[0]
  expect(p.topic).toBe(first.topic) // locked to the original
  expect(p.hype).toBeGreaterThanOrEqual(0)
  while (p.phase === 'dev') E.tick(s)
  E.releaseProject(s, p.id)
  const second = s.games.at(-1)!
  expect(second.franchise).toBe(first.franchise)
  expect(second.entry).toBe(2)
})

test('DLC built by a support team earns money', () => {
  const s = rich()
  const gm = ship(s)
  run(s, 7 * 10)
  E.startDlc(s, gm.id)
  expect(gm.dlc.active).toBe(true)
  E.assign(s, s.employees[0].id, `support:${gm.id}`)
  run(s, 7 * 30)
  expect(gm.dlc.count).toBeGreaterThanOrEqual(1)
  expect(s.ledger.some(l => (l.in.dlc ?? 0) > 0)).toBe(true)
})

test('rivals ship games and the year-end awards happen', () => {
  const s = rich()
  run(s, 7 * 52 * 3 + 7)
  expect(s.releases.some(r => !r.mine)).toBe(true)
  expect(s.awards.some(a => a.title === 'Game of the Year')).toBe(true)
})

test('crowded launch windows reduce early sales', () => {
  const s = rich()
  const gm = ship(s)
  const alone = E.competition(s, gm)
  for (let i = 0; i < 3; i++) E.pushRelease(s, { name: `R${i}`, studio: 'Bitwise Games', genre: gm.genre, topic: 'space', size: 'small', score: 9, week: gm.releaseWeek, mine: false, platforms: ['pc'] })
  expect(E.competition(s, gm)).toBeLessThan(alone)
})

test('loans pay out and are repaid with interest', () => {
  const s = E.newGame()
  const before = s.cash
  E.takeLoan(s, 20_000)
  expect(s.cash).toBe(before + 20_000)
  E.assign(s, s.employees[0].id, 'idle')
  run(s, 7 * 53)
  expect(s.loans.length).toBe(0)
})

test('events resolve and clear', () => {
  const s = rich()
  ship(s)
  s.event = { key: 'streamer', title: 't', text: 't', options: [{ label: 'ok' }], data: { id: s.games[0].id } }
  E.resolveEvent(s, 0)
  expect(s.event).toBeNull()
  expect(s.games[0].bumpSize).toBeGreaterThan(0)
})

test('v1 saves migrate', () => {
  const s = E.newGame() as any
  s.version = 1
  for (const k of ['rivals', 'releases', 'awards', 'loans', 'perks', 'weekIn', 'weekOut']) delete s[k]
  s.employees.forEach((e: any) => delete e.traits)
  const m = E.migrate(s)
  expect(m.version).toBe(11)
  expect(m.rivals.length).toBeGreaterThan(0)
  run(m, 30)
})

test('MMO: neglected worlds bleed players, maintained ones hold', () => {
  const make = (team: boolean) => {
    const s = rich()
    s.day = 7 * 52 * 12
    for (let i = 0; i < 8; i++) s.employees.push({ ...s.employees[0], id: 100 + i, founder: false, salary: 0, design: 60, tech: 60, art: 60, traits: [] })
    s.research.push('size:mmo', 'netcode')
    addEngine(s, 1, { network: 2 })
    expect(E.startProject(s, { name: 'Realm', topic: 'fantasy', genre: 'rpg', size: 'mmo', platforms: ['pc'], alloc: alloc('rpg'), mmoModel: 'sub', team: everyone(s) })).toBeNull()
    const p = s.projects[0]
    while (p.phase === 'dev') E.tick(s)
    run(s, 28)
    E.releaseProject(s, p.id)
    const gm = s.games.at(-1)!
    E.setServers(s, gm.id, 'na', 200)
    for (const e of s.employees) E.assign(s, e.id, team ? `live:${gm.id}` : 'idle')
    run(s, 7 * 80)
    return gm.mmo!
  }
  const kept = make(true)
  const neglected = make(false)
  expect(kept.players).toBeGreaterThan(neglected.players)
  expect(neglected.freshness).toBeLessThan(20)
})

test('two projects run in parallel with separate teams', () => {
  const s = rich()
  s.officeTier = 2
  s.employees.push({ ...s.employees[0], id: 500, founder: false, name: 'B', traits: [] })
  expect(E.startProject(s, { name: 'A', topic: 'fantasy', genre: 'rpg', size: 'small', platforms: ['pc'], alloc: alloc('rpg'), team: [s.employees[0].id] })).toBeNull()
  expect(E.startProject(s, { name: 'B', topic: 'farm', genre: 'puzzle', size: 'small', platforms: ['pc'], alloc: alloc('puzzle'), team: [500] })).toBeNull()
  run(s, 20)
  expect(s.projects.every(p => p.progress > 0)).toBe(true)
  expect(E.startProject(s, { name: 'C', topic: 'farm', genre: 'puzzle', size: 'small', platforms: ['pc'], alloc: alloc('puzzle'), team: [500] })).toContain('supports')
})

test('contracts pay on delivery and charge a penalty when late', () => {
  const s = rich()
  const o = s.contractOffers[0]
  const cash = s.cash
  expect(E.acceptContract(s, o.id, everyone(s))).toBeNull()
  run(s, 7 * (o.weeks + 2))
  expect(s.stats.contracts + s.stats.contractsFailed).toBe(1)
  expect(s.cash).not.toBe(cash)
  expect(s.projects.length).toBe(0)
  expect(s.employees[0].assignment).toBe('idle')
})

test('MMO regions: opening a region adds capacity and reach', () => {
  const s = rich()
  const gm = ship(s)
  gm.mmo = E.launchMmo(s, gm, 'sub')
  const before = E.mmoPotential(s, gm)
  E.openRegion(s, gm.id, 'eu')
  expect(gm.mmo.regions.eu).toBe(2)
  expect(E.mmoPotential(s, gm)).toBeGreaterThan(before)
  expect(E.totalServers(gm.mmo)).toBeGreaterThanOrEqual(3)
})

test('own console sells units after launch and becomes a platform', () => {
  const s = rich()
  s.day = 7 * 52 * 15
  s.research.push('hardware')
  expect(E.designConsole(s, 'Pixelbox', 'standard', 349)).toBeNull()
  const c = s.consoles[0]
  expect(E.availablePlatforms(s).some(p => p.id === c.id)).toBe(false)
  run(s, 7 * (E.CONSOLE_DEV_WEEKS + 10))
  expect(c.users).toBeGreaterThan(0)
  expect(E.availablePlatforms(s).some(p => p.id === c.id)).toBe(true)
})

test('milestones fire once', () => {
  const s = rich()
  ship(s)
  run(s, 7)
  expect(s.milestones).toContain('first')
  const n = s.milestones.length
  run(s, 7)
  expect(s.milestones.filter(m => m === 'first').length).toBe(1)
  expect(s.milestones.length).toBeGreaterThanOrEqual(n)
})

test('competition only counts rivals on the same platforms', () => {
  const s = rich()
  const gm = ship(s)
  const base = E.competition(s, gm)
  E.pushRelease(s, { name: 'R', studio: 'Bitwise Games', genre: gm.genre, topic: 'space', size: 'small', score: 9, week: gm.releaseWeek, mine: false, platforms: ['boxer'] })
  expect(E.competition(s, gm)).toBe(base) // gm is PC-only
})

test('rivals pick platforms and publish on your console for a fee', () => {
  const s = rich()
  s.day = 7 * 52 * 15
  s.research.push('hardware')
  E.designConsole(s, 'Pixelbox', 'standard', 349)
  const c = s.consoles[0]
  c.launchWeek = E.week(s)
  c.users = 5e7 // a dominant platform: rivals should flock to it
  for (let i = 0; i < 7 * 52 * 3 && c.thirdParty === 0; i++) E.tick(s)
  expect(c.thirdParty).toBeGreaterThan(0)
  expect(s.releases.filter(r => !r.mine).every(r => r.platforms.length >= 1)).toBe(true)
})

test('backwards-compatible successors inherit library and give old games new buyers', () => {
  const s = rich()
  s.day = 7 * 52 * 15
  s.research.push('hardware')
  E.designConsole(s, 'Box', 'standard', 349)
  const one = s.consoles[0]
  one.launchWeek = 0
  one.users = 1e6
  one.thirdParty = 4
  E.designConsole(s, 'Box 2', 'standard', 349, one.id, true)
  const two = s.consoles[1]
  expect(two.gen).toBe(2)
  expect(E.libraryOf(s, two)).toBeCloseTo(1) // half of the predecessor's effective 4 * 0.5
  two.launchWeek = 0
  two.users = 1e6
  expect(E.platformUsers(s, E.platformById(s, one.id))).toBe(1.3e6)
})

test('esports leagues draw viewers and earn sponsorship', () => {
  const s = rich()
  s.research.push('esports')
  const gm = ship(s, { genre: 'action', topic: 'ninja', alloc: alloc('action') })
  gm.score = 8
  gm.units = 500_000
  expect(E.canFoundLeague(s, gm)).toBeNull()
  E.foundLeague(s, gm.id)
  run(s, 7 * 30)
  expect(gm.esports!.viewers).toBeGreaterThan(1000)
  expect(gm.esports!.season).toBe(2)
  expect(s.ledger.some(l => (l.in.esports ?? 0) > 0)).toBe(true)
})

test('seating: teammates together and perks nearby boost productivity', () => {
  const s = rich()
  s.officeTier = 2
  for (let i = 0; i < 3; i++) s.employees.push({ ...s.employees[0], id: 600 + i, founder: false, traits: [], assignment: 'research' })
  s.employees[0].assignment = 'research'
  s.perks = ['coffee']
  const e = s.employees[0]
  E.moveDesk(s, 0, { x: 30, y: 200 })
  E.movePerk(s, 'coffee', { x: 360, y: 200 })
  for (let i = 1; i < 4; i++) E.moveDesk(s, i, { x: 340, y: 120 + i * 16 })
  const apart = E.productivity(s, e)
  E.moveDesk(s, 0, { x: 350, y: 190 })
  expect(E.productivity(s, e)).toBeGreaterThan(apart * 1.1)
  E.moveOffice(s, 3)
  expect(s.layout.desks.length).toBe(0) // new office, fresh layout
})

test('genre and topic data is consistent', async () => {
  const { GENRES, TOPICS } = await import('./data')
  const ids = new Set(GENRES.map(g => g.id))
  for (const g of GENRES) expect({ id: g.id, sum: Math.round(Object.values(g.ideal).reduce((a, b) => a + b, 0) * 100) }).toEqual({ id: g.id, sum: 100 })
  for (const t of TOPICS) for (const id of [...t.good, ...t.bad]) expect({ topic: t.name, id, known: ids.has(id) }).toEqual({ topic: t.name, id, known: true })
  expect(new Set(TOPICS.map(t => t.id)).size).toBe(TOPICS.length)
})

test('a first small game earns enough RP for the cheapest research', async () => {
  const { RESEARCH } = await import('./data')
  const s = E.newGame()
  ship(s)
  const cheapest = Math.min(...RESEARCH.filter(r => E.researchAvailable(s, r.id) && r.cash === 0).map(r => r.rp))
  expect(s.rp).toBeGreaterThanOrEqual(cheapest)
})

function liveMmo(year = 12) {
  const s = rich()
  s.day = 7 * 52 * (year - 1)
  const gm = ship(s, { genre: 'rpg', alloc: alloc('rpg') })
  gm.mmo = E.launchMmo(s, gm, 'sub', E.engineRef(addEngine(s, 1, { network: 2 })))
  for (let i = 0; i < 4; i++) s.employees.push({ ...s.employees[0], id: 950 + i, founder: false, traits: [], design: 60, tech: 60, art: 60, assignment: `live:${gm.id}` })
  return { s, gm, m: gm.mmo }
}

test('MMO features: one job at a time, effects apply when built', () => {
  const { s, gm, m } = liveMmo()
  expect(E.mmoMods(m).churn).toBe(0)
  E.startFeature(s, gm.id, 'guilds')
  expect(m.work?.id).toBe('guilds')
  expect(E.featureBlocker(s, m, MMO_FEATURE_BY_ID.auction)).toBe('The live team is busy')
  expect(E.featureBlocker(s, m, MMO_FEATURE_BY_ID.raids)).toBe('Needs Guilds')
  run(s, 7 * 10)
  expect(m.features).toContain('guilds')
  expect(m.work).toBeNull()
  expect(E.mmoMods(m).churn).toBeLessThan(0)
  expect(E.featureBlocker(s, m, MMO_FEATURE_BY_ID.raids)).toBeNull()
})

test('MMO engine: an outdated world is penalised until upgraded', () => {
  const { s, gm, m } = liveMmo(12)
  expect(E.engineGap(s, gm)).toBeGreaterThan(0)
  expect(E.engineUpgrade(s, gm)).toBeNull() // nothing better built yet
  const better = addEngine(s, 3)
  const before = E.mmoPotential(s, gm)
  E.startEngineUpgrade(s, gm.id)
  expect(m.work?.kind).toBe('engine')
  run(s, 7 * 20)
  expect(m.engine.id).toBe(better.id)
  expect(E.mmoPotential(s, gm)).toBeGreaterThan(before)
})

test('MMO events: requirements and per-event cooldowns', () => {
  const { s, gm, m } = liveMmo()
  expect(E.eventBlocker(s, gm, 'tournament')).toBe('Needs PvP arenas')
  E.runEvent(s, gm.id, 'xp')
  expect(m.cooldowns.xp).toBe(4)
  expect(E.eventBlocker(s, gm, 'xp')).toContain('Ready in')
  expect(E.eventBlocker(s, gm, 'festival')).toBeNull()
})

test('v7 saves migrate MMO expansions into the work slot', () => {
  const { s, m } = liveMmo()
  const legacy = s as any
  legacy.version = 7
  delete legacy.games.at(-1).mmo.work; delete legacy.games.at(-1).mmo.features; delete legacy.games.at(-1).mmo.engine; delete legacy.games.at(-1).mmo.cooldowns
  Object.assign(legacy.games.at(-1).mmo, { expansion: { progress: 40, need: 250 }, eventCooldown: 3 })
  const out = E.migrate(legacy)
  const mm = out.games.at(-1)!.mmo!
  expect(mm.work).toEqual({ kind: 'expansion', progress: 40, need: 250 })
  expect(mm.cooldowns.festival).toBe(3)
  expect(mm.features).toEqual([])
  expect(m).toBeDefined()
})

test('MMO population stays near its market even with every feature built', () => {
  const { s, gm, m } = liveMmo(20)
  m.features = MMO_FEATURES_ALL.map(f => f.id)
  m.satisfaction = 100
  E.setServers(s, gm.id, 'na', 5000)
  run(s, 7 * 52 * 3)
  expect(m.players).toBeLessThan(E.mmoPotential(s, gm) * 1.5)
})

test('projects can move to a newer engine mid-development', () => {
  const s = rich()
  s.day = 7 * 52 * 10 // year 11: the era expects engine v3
  E.startProject(s, { name: 'Late Tech', topic: 'fantasy', genre: 'rpg', size: 'small', platforms: ['pc'], alloc: alloc('rpg'), team: everyone(s) })
  const p = s.projects[0]
  run(s, 30)
  expect(E.projectEngineUpgrade(s, p)).toBeNull() // nothing newer researched yet
  const dated = E.evaluate(s, { ...p, bugs: 0 }).score
  const better = addEngine(s, 3)
  const up = E.projectEngineUpgrade(s, p)!
  const progress = p.progress
  const cash = s.cash
  E.upgradeProjectEngine(s, p.id)
  expect(p.engine.id).toBe(better.id)
  expect(p.progress).toBeCloseTo(Math.max(0, progress - up.setback))
  expect(s.cash).toBe(cash - up.cost)
  expect(E.evaluate(s, { ...p, bugs: 0 }).score).toBeGreaterThan(dated)
})

test('engine builds: research caps the design, the build takes a slot, and the engine lands when done', () => {
  const s = rich()
  s.day = 7 * 52 * 10
  const lv = { ...E.allLevels(1), graphics: 2 }
  expect(E.engineDesignBlocker(s, 'Spark', lv)).toContain('Research Graphics 2')
  s.research.push('tech:graphics:2')
  expect(E.researchedLevel(s, 'graphics')).toBe(2)
  expect(E.startEngineBuild(s, 'Spark', lv, everyone(s))).toBeNull()
  const p = s.projects[0]
  expect(p.build).not.toBeNull()
  expect(E.daysLeft(s, p)).toBeLessThan(Infinity)
  run(s, 7 * 52)
  expect(s.projects).toHaveLength(0)
  expect(s.games).toHaveLength(0)
  expect(s.engines.at(-1)!.name).toBe('Spark')
})

test('genre quality: an audio-heavy engine suits a rhythm game more than a racer', () => {
  const lv = { ...E.allLevels(2), audio: 6 }
  expect(E.genreQuality(lv, 'rhythm')).toBeGreaterThan(E.genreQuality(lv, 'racing'))
})

test('a modern engine reviews better than the starter kit', () => {
  const s = rich()
  s.day = 7 * 52 * 15
  const base = project({ genre: 'rpg' })
  const dated = E.evaluate(s, base).score
  const e = addEngine(s, 4)
  expect(E.evaluate(s, { ...base, engine: E.engineRef(e) }).score).toBeGreaterThan(dated)
})

test('MMOs need networking 2', () => {
  const s = rich()
  s.day = 7 * 52 * 12
  s.research.push('size:mmo', 'netcode')
  const spec = { name: 'World', topic: 'fantasy', genre: 'rpg', size: 'mmo' as const, platforms: ['pc'], alloc: alloc('rpg'), team: everyone(s) }
  expect(E.canStart(s, spec)).toContain('Networking')
  addEngine(s, 1, { network: 2 })
  expect(E.canStart(s, spec) ?? '').not.toContain('Networking')
})

test('workstations: parts unlock by year and boost skills', () => {
  const s = rich()
  expect(E.partBlocker(s, 'gpu')).toContain('year 6')
  s.day = 7 * 52 * 6
  const e = s.employees[0]
  const before = E.skillFor(s, e, 'graphics')
  E.upgradePart(s, 'gpu')
  expect(s.pc.gpu).toBe(2)
  expect(E.skillFor(s, e, 'graphics')).toBeGreaterThan(before)
})

test('server tiers: more players per server', () => {
  const { s, gm, m } = liveMmo(13)
  const cap = E.serverCapacity(s, m)
  const up = E.serverUpgrade(s, gm)!
  expect(up.blocked).toBeNull()
  E.upgradeServers(s, gm.id)
  expect(m.serverTier).toBe(2)
  expect(E.serverCapacity(s, m)).toBeGreaterThan(cap)
})

test('goals: three per year, rewards paid once', () => {
  const s = rich()
  expect(s.goals.list).toHaveLength(3)
  const g = s.goals.list[0]
  g.target = 0
  const before = { cash: s.cash, fans: s.fans, rp: s.rp }
  E.goalsWeek(s)
  E.goalsWeek(s)
  expect(g.done).toBe(true)
  expect(s.cash - before.cash + (s.fans - before.fans) + (s.rp - before.rp)).toBeGreaterThan(0)
  const paid = s.cash
  E.goalsWeek(s)
  expect(s.cash).toBe(paid)
  run(s, 7 * 52)
  expect(s.goals.year).toBe(2)
})

test('market eras change sales', () => {
  const s = rich()
  const gm = ship(s)
  s.era = { id: 'crash', name: 'Market crash', desc: '', until: 999 }
  expect(E.eraMult(s, gm, 'pc')).toBeLessThan(1)
  s.era = { id: 'indie', name: 'Indie boom', desc: '', until: 999 }
  expect(E.eraMult(s, gm, 'pc')).toBeGreaterThan(1)
})

test('v9 saves migrate engine versions into tech levels and a legacy engine', () => {
  const { s, gm } = liveMmo()
  E.startProject(s, { name: 'Old', topic: 'fantasy', genre: 'rpg', size: 'small', platforms: ['pc'], alloc: alloc('rpg'), team: [s.employees[0].id] })
  const legacy = s as any
  legacy.version = 9
  legacy.research.push('engine:2', 'engine:3')
  legacy.engineLicensing = true
  delete legacy.engines; delete legacy.licensedEngine; delete legacy.pc; delete legacy.goals; delete legacy.era
  legacy.games.at(-1).mmo.engine = 2
  delete legacy.games.at(-1).mmo.serverTier
  const p = legacy.projects.at(-1)
  p.engineTier = 3; delete p.engine; delete p.build
  const out = E.migrate(legacy)
  expect(out.version).toBe(11)
  expect(out.research.some(id => id.startsWith('engine:'))).toBe(false)
  expect(E.researchedLevel(out, 'audio')).toBe(3)
  expect(out.engines.map(e => e.name)).toEqual(['Starter Kit', 'Legacy Engine v3'])
  expect(out.licensedEngine).toBe(out.engines[1].id)
  expect(out.games.find(g => g.id === gm.id)!.mmo!.engine.levels.graphics).toBe(2)
  expect(out.games.find(g => g.id === gm.id)!.mmo!.serverTier).toBe(1)
  expect(out.projects.at(-1)!.engine.levels.graphics).toBe(3)
  expect(out.goals.list.length).toBeGreaterThan(0)
  expect(out.pc.cpu).toBe(1)
})

test('MMO upgrade compares engine levels, not ids (migrated saves)', () => {
  const { s, gm, m } = liveMmo(14)
  const best = addEngine(s, 3)
  m.engine = { id: best.id, name: best.name, levels: E.allLevels(2) } // old save: newest id, older levels
  expect(E.engineUpgrade(s, gm)?.target.id).toBe(best.id)
  m.engine = E.engineRef(best)
  expect(E.engineUpgrade(s, gm)).toBeNull()
  expect(E.engineUpgradeNote(s, gm)).toContain('build a new engine')
  addEngine(s, 4, { network: 1 })
  expect(E.engineUpgradeNote(s, gm)).toContain('Networking 1')
})

test('MMO upgrade counts networking and tools (Pyro 4.5 → Pyro 5)', () => {
  const { s, gm, m } = liveMmo(19)
  const old = addEngine(s, 5, { network: 4, tools: 4 })
  m.engine = E.engineRef(old)
  const cap = E.serverCapacity(s, m)
  const pyro5 = addEngine(s, 5)
  const up = E.engineUpgrade(s, gm)!
  expect(up.target.id).toBe(pyro5.id)
  expect(up.changes).toBe('Networking 4→5, Tools 4→5')
  E.startEngineUpgrade(s, gm.id)
  run(s, 7 * 30)
  expect(m.engine.id).toBe(pyro5.id)
  expect(E.serverCapacity(s, m)).toBeGreaterThan(cap)
  const now = E.liveRate(s, gm)
  m.engine = E.engineRef(old)
  expect(now).toBeCloseTo(E.liveRate(s, gm) * (1 + 0.025 / (1 + 0.025 * 3)), 5) // tools 5 vs 4, same team
})

test('live MMOs can be ported to online-capable platforms and grow their audience', () => {
  const { s, gm } = liveMmo(22) // Nova Station III (online) is out; Pocket-style handhelds are not online
  const targets = E.portTargets(s, gm)
  expect(targets.length).toBeGreaterThan(0)
  expect(targets.every(p => p.mmo)).toBe(true)
  const before = E.mmoPotential(s, gm)
  E.port(s, gm.id, targets[0].id)
  expect(gm.platforms.some(p => p.id === targets[0].id)).toBe(true)
  expect(E.mmoPotential(s, gm)).toBeGreaterThan(before)
  gm.mmo!.online = false
  expect(E.portTargets(s, gm)).toHaveLength(0)
})

test('port all: fills every missing platform, newest first, within budget', () => {
  const s = rich()
  ship(s); ship(s)
  s.day = 7 * 52 * 8 // more platforms are out
  const todo = E.allPorts(s)
  expect(todo.length).toBeGreaterThan(2)
  s.cash = todo[0].cost + 1 // only the first (newest game) is affordable
  expect(E.portAll(s)).toBe(1)
  s.cash = 1e9
  E.portAll(s)
  expect(E.allPorts(s)).toHaveLength(0)
})

test('auto DLC keeps a support team shipping DLC until the cap', () => {
  const s = rich()
  const gm = ship(s)
  for (const e of s.employees) e.assignment = `support:${gm.id}`
  E.setAutoDlc(s, gm.id, true)
  run(s, 7 * 52 * 6)
  expect(gm.dlc.count).toBe(E.MAX_DLC)
  expect(gm.dlc.active).toBe(false)
})

test('typing a big server count buys as many as you can afford', () => {
  const { s, gm, m } = liveMmo()
  const each = E.serverCost(s, m) * 2
  s.cash = each * 3.5
  E.setServers(s, gm.id, 'na', m.regions.na + 100)
  expect(m.regions.na).toBe(1 + 3)
  expect(s.log.at(-1)!.text).toContain('Only enough cash for 3')
  E.setServers(s, gm.id, 'na', 2) // scaling down is free
  expect(m.regions.na).toBe(2)
})

test('open-sourcing a game: fans, free community ports at tail level, no DLC or remaster', () => {
  const s = rich()
  const gm = ship(s)
  expect(E.canOpenSource(s, gm)).toBe(false) // too new
  s.day += 7 * 52 * 8
  expect(E.canOpenSource(s, gm)).toBe(true)
  const fans = s.fans
  E.openSourceGame(s, gm.id)
  expect(s.fans).toBeGreaterThan(fans)
  expect(gm.platforms.length).toBe(E.availablePlatforms(s).length)
  expect(gm.platforms.every(p => p.week === gm.releaseWeek)).toBe(true) // no launch spike
  expect(E.portTargets(s, gm)).toHaveLength(0)
  E.startDlc(s, gm.id)
  expect(gm.dlc.active).toBe(false)
  expect(E.canRemaster(s, gm)).toBe(false)
})

test('open-sourcing an engine: ends licensing, earns community RP, modern engines win fans', () => {
  const s = rich()
  s.day = 7 * 52 * 10 // era 3
  const e = addEngine(s, 3)
  E.setLicensedEngine(s, e.id)
  const fans = s.fans
  E.openSourceEngine(s, e.id)
  expect(s.licensedEngine).toBeNull()
  expect(s.fans).toBeGreaterThan(fans)
  E.setLicensedEngine(s, e.id)
  expect(s.licensedEngine).toBeNull()
  expect(E.communityRp(s)).toBe(6)
  expect(E.openEngineFans(s, s.engines[0])).toBeGreaterThan(0) // starter kit: 2 levels behind still counts a little
  s.day = 7 * 52 * 30
  expect(E.openEngineFans(s, s.engines[0])).toBe(0) // hopelessly dated
})

// ---------- expansion ----------
test('game features: slots, engine requirements, genre fit and cost', () => {
  const s = rich()
  s.day = 7 * 52 * 20
  const spec = { name: 'F', topic: 'fantasy', genre: 'rpg', size: 'small' as const, platforms: ['pc'], alloc: alloc('rpg'), team: everyone(s) }
  expect(E.canStart(s, { ...spec, features: ['branching', 'coop'] })).toContain('room for 1')
  expect(E.canStart(s, { ...spec, features: ['voice'] })).toContain('audio 4') // starter engine
  expect(E.projectCost(s, { ...spec, features: ['branching'] })).toBeGreaterThan(E.projectCost(s, spec))
  expect(E.featureMult(['branching'], 'rpg')).toBeGreaterThan(1)
  expect(E.featureMult(['branching'], 'racing')).toBeLessThan(1)
  const base = project({ genre: 'rpg' })
  expect(E.evaluate(s, { ...base, features: ['branching'] }).score).toBeGreaterThan(E.evaluate(s, base).score)
})

test('playtest previews the review; early access sells during development and adds content', () => {
  const s = rich()
  s.research.push('playtesting', 'earlyaccess', 'digital')
  E.startProject(s, { name: 'EA', topic: 'fantasy', genre: 'rpg', size: 'small', platforms: ['pc'], alloc: alloc('rpg'), team: everyone(s) })
  const p = s.projects[0]
  expect(E.playtestBlocker(s, p)).toContain('25%')
  while (p.progress < 0.55) E.tick(s)
  E.playtest(s, p.id)
  expect(p.playtest!.score).toBeGreaterThan(0)
  expect(E.playtestBlocker(s, p)).toContain('Next playtest')
  E.startEarlyAccess(s, p.id)
  const pts = AREAS.reduce((a, k) => a + p.points[k], 0)
  run(s, 7 * 4)
  expect(p.earlyAccess!.units).toBeGreaterThan(0)
  expect(AREAS.reduce((a, k) => a + p.points[k], 0)).toBeGreaterThan(pts)
  while (p.phase === 'dev') E.tick(s)
  const ea = p.earlyAccess!.units
  E.releaseProject(s, p.id)
  expect(s.games.at(-1)!.units).toBeGreaterThanOrEqual(ea)
})

test('crowdfunding raises money over four weeks', () => {
  const s = rich()
  s.research.push('crowdfunding'); s.fans = 50_000
  E.startProject(s, { name: 'CF', topic: 'fantasy', genre: 'rpg', size: 'small', platforms: ['pc'], alloc: alloc('rpg'), team: everyone(s), crowdfund: true })
  const p = s.projects[0]
  run(s, 7 * 5)
  expect(p.crowdfund!.weeksLeft).toBe(0)
  expect(p.crowdfund!.raised).toBeGreaterThan(0)
  expect(p.crowdfund!.backers).toBeGreaterThan(0)
})

test('publishing: sign a pitch, it ships into your catalog with your share', () => {
  const s = rich()
  s.day = 7 * 52 * 8
  s.research.push('publishing')
  E.refreshPitches(s)
  expect(s.pitches).toHaveLength(3)
  const pitch = s.pitches[0]
  expect(pitch.lo).toBeLessThanOrEqual(pitch.hi)
  E.signPitch(s, pitch.id)
  expect(s.signed).toHaveLength(1)
  run(s, 7 * (pitch.weeks + 12))
  const g = s.games.find(x => x.name === pitch.title)
  if (g) { // 4% of studios fold
    expect(g.indie).toBe(true)
    expect(g.pubCut).toBeCloseTo(1 - pitch.share)
    expect(E.canRemaster(s, g)).toBe(false)
  }
  expect(s.signed).toHaveLength(0)
})

test('branch studios make games in their genre', () => {
  const s = rich()
  s.day = 7 * 52 * 16
  s.research.push('publishing', 'satellite')
  E.openBranch(s, 'eu', 'strategy')
  expect(s.branches).toHaveLength(1)
  E.upgradeBranch(s, s.branches[0].id)
  run(s, 7 * 40)
  const made = s.games.filter(g => g.studio === s.branches[0].name)
  expect(made.length).toBeGreaterThan(0)
  expect(made.every(g => g.genre === 'strategy' && !g.indie)).toBe(true)
})

test('media deals: offers for famous franchises, royalties, film releases', () => {
  const s = rich()
  s.day = 7 * 52 * 16
  s.research.push('merch')
  const gm = ship(s)
  gm.units = 5e6; gm.userScore = 9
  for (let i = 1; i < 20 && !s.mediaOffers.length; i++) { s.day = 7 * 13 * (64 + i); E.mediaServicesWeek(s) } // offers come quarterly
  expect(s.mediaOffers.length).toBeGreaterThan(0)
  const o = s.mediaOffers[0]
  const cash = s.cash
  E.acceptMedia(s, o.id)
  expect(s.cash).toBeGreaterThan(cash)
  expect(s.mediaDeals).toHaveLength(1)
})

test('subscription service grows subscribers and cannibalizes old catalog sales a bit', () => {
  const s = rich()
  s.day = 7 * 52 * 30
  s.research.push('storefront', 'subscription', 'digital')
  for (let i = 0; i < 16; i++) { const g = ship(s); g.releaseWeek -= 60 }
  E.launchService(s, 'Pixel Pass')
  expect(s.service).not.toBeNull()
  expect(E.inService(s, s.games[0])).toBe(true)
  run(s, 7 * 20)
  expect(s.service!.subscribers).toBeGreaterThan(0)
  E.launchStore(s)
  run(s, 7 * 10)
  expect(s.store!.share).toBeGreaterThan(0.02)
  expect(E.storeBoost(s, 'pc')).toBeGreaterThan(1)
  expect(E.storeBoost(s, 'nova3')).toBe(1)
})

test('IPO raises cash; quarters move the share price; going private ends it', () => {
  const s = rich()
  s.day = 7 * 52 * 12
  expect(E.ipoBlocker(s)).toBeNull() // $1B cash is plenty of value
  const cash = s.cash
  E.ipo(s)
  expect(s.cash).toBeGreaterThan(cash)
  expect(E.ownership(s)).toBeCloseTo(0.7)
  run(s, 7 * 14)
  expect(s.stock!.history.length).toBeGreaterThan(1)
  E.sellShares(s, 0.1)
  expect(E.ownership(s)).toBeCloseTo(0.6)
  E.goPrivate(s)
  expect(s.stock).toBeNull()
})

test('legacy, expo and retirement', () => {
  const s = rich()
  ship(s)
  expect(E.legacyScore(s)).toBeGreaterThan(0)
  expect(E.legacyTitle(0)).toBe('Garage band')
  s.day = 7 * 52 * 20; s.fans = 2e5
  E.startProject(s, { name: 'Hype', topic: 'fantasy', genre: 'rpg', size: 'small', platforms: ['pc'], alloc: alloc('rpg'), team: everyone(s) })
  const hype = s.projects[0].hype
  E.hostExpo(s)
  expect(s.projects[0].hype).toBeGreaterThan(hype)
  expect(E.expoBlocker(s)).toContain('Next expo')
  E.retire(s)
  expect(s.retired!.title).toBeTruthy()
  const day = s.day
  E.tick(s)
  expect(s.day).toBe(day) // the clock stops
})

test('v10 saves gain the expansion fields', () => {
  const s = rich() as any
  s.version = 10
  for (const k of ['pitches', 'signed', 'branches', 'mediaOffers', 'mediaDeals', 'service', 'store', 'stock', 'lastExpo', 'retired']) delete s[k]
  const out = E.migrate(s)
  expect(out.version).toBe(11)
  expect(out.pitches).toEqual([])
  expect(out.lastExpo).toBe(-999)
  expect(out.retired).toBeNull()
})

test('the tech tree reaches level 15 and late consoles exist', () => {
  expect(RESEARCH.some(r => r.id === 'tech:graphics:15')).toBe(true)
  const s = rich()
  s.day = 7 * 52 * 59
  expect(E.availablePlatforms(s).some(p => p.id === 'holo')).toBe(true)
})
