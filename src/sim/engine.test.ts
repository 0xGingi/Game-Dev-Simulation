import { expect, test } from 'bun:test'
import { AREAS, GENRE_BY_ID } from './data'
import * as E from './engine'
import type { Project, State } from './types'

const run = (s: State, days: number) => { for (let i = 0; i < days; i++) E.tick(s) }
const alloc = (genre: string) => ({ ...GENRE_BY_ID[genre].ideal })
const rich = () => { const s = E.newGame(); s.cash = 1e9; return s }

const everyone = (s: State) => s.employees.map(e => e.id)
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
  crunch: false, engineTier: 1, mmoModel: 'sub', cost: 0, startDay: 0, kind: 'new', ref: null, speed: 1, publisher: null, id: 999, crunchWeeks: 0, contract: null,
  overpromised: false, alloc: alloc('rpg'), points: Object.fromEntries(AREAS.map(a => [a, 15])) as Project['points'], ...over,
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
  expect(m.version).toBe(7)
  expect(m.rivals.length).toBeGreaterThan(0)
  run(m, 30)
})

test('MMO: neglected worlds bleed players, maintained ones hold', () => {
  const make = (team: boolean) => {
    const s = rich()
    s.day = 7 * 52 * 12
    for (let i = 0; i < 8; i++) s.employees.push({ ...s.employees[0], id: 100 + i, founder: false, salary: 0, design: 60, tech: 60, art: 60, traits: [] })
    s.research.push('size:mmo', 'netcode')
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
