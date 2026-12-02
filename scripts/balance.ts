// Balance harness: bots play the real simulation and print a yearly summary.
//   bun run balance                 # casual profile, 25 years, 5 runs
//   bun run balance expert 20 3     # profile, years, runs
// "casual" plays like a reasonable human (guesses genre mixes, polishes impatiently, hires slowly);
// "expert" knows every hidden number and never stops working.
import { GAME_FEATURES, GENRE_BY_ID, MARKETING, MMO_FEATURES, OFFICES, PC_PARTS, PERKS, RESEARCH, RESEARCH_BY_ID, SIZE_BY_ID, type Area, type SizeId } from '../src/sim/data'
import * as E from '../src/sim/engine'
import type { State } from '../src/sim/types'

type Profile = 'casual' | 'expert'
const [profile = 'casual', yearsArg = '25', runsArg = '5'] = process.argv.slice(2) as [Profile?, string?, string?]
const YEARS = +yearsArg
const RUNS = +runsArg
const r = Math.random
const chance = (p: number) => r() < p
const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)]

function allocFor(s: State, genre: string, expert: boolean) {
  const ideal = GENRE_BY_ID[genre].ideal
  if (expert) return { ...ideal }
  const know = E.has(s, 'analytics') ? 0.8 : 0.45 // humans guess until analytics tells them
  return Object.fromEntries(Object.entries(ideal).map(([a, v]) => [a, v * know + r() * (1 - know) * 0.35])) as Record<Area, number>
}

function planGame(s: State, team: number[], expert: boolean) {
  const genres = E.unlockedGenres(s)
  const topics = E.unlockedTopics(s)
  let genre = pick(genres)
  let topic = pick(topics)
  if (expert || chance(0.4)) {
    let best = { c: -1, g: genre, t: topic }
    for (const g of genres) for (const t of topics) {
      const c = E.comboFit(t, g) + (g === s.trend.genre ? 0.01 : 0)
      if (c > best.c) best = { c, g, t }
    }
    ;({ g: genre, t: topic } = best)
  }
  const sizes = E.unlockedSizes(s).filter(z => z !== 'mmo')
  const fits = sizes.filter(z => SIZE_BY_ID[z].minTeam <= team.length && team.length <= SIZE_BY_ID[z].idealTeam * 2 && E.projectCost(s, { size: z, platforms: ['pc'] }) < s.cash * (expert ? 0.5 : 0.35))
  if (!fits.length) return false
  const size: SizeId = expert || chance(0.6) ? fits.at(-1)! : pick(fits)
  const top = E.availablePlatforms(s).sort((a, b) => E.platformUsers(s, b) * (b.aff[genre] ?? 0.7) - E.platformUsers(s, a) * (a.aff[genre] ?? 0.7)).slice(0, 4)
  const platforms = expert ? top.slice(0, 2).map(p => p.id) : [...new Set([pick(top.slice(0, 2)).id, pick(top).id])]
  const own = s.consoles.find(c => !c.retired && c.launchWeek <= E.week(s))
  if (own && !platforms.includes(own.id)) platforms[platforms.length > 1 ? 1 : 0] = own.id
  // features: the expert picks ones that suit the genre; a casual player picks a couple of fun-sounding ones
  const levels = E.bestEngine(s, genre).levels
  const usable = GAME_FEATURES.filter(f => !E.gameFeatureBlocker(s, f, levels))
  const slots = E.featureSlots(s, size)
  const features = (expert ? usable.filter(f => E.featureFit(f, genre) >= 0.03) : usable.filter(() => chance(0.25))).slice(0, slots).map(f => f.id)
  const err = E.startProject(s, {
    name: E.randomTitle(), topic, genre, size, platforms, alloc: allocFor(s, genre, expert),
    team: team.slice(0, Math.ceil(SIZE_BY_ID[size].idealTeam * 1.5)), features,
    crowdfund: E.has(s, 'crowdfunding') && chance(expert ? 0.3 : 0.1),
  })
  const p = s.projects.at(-1)
  if (!err && p && !expert && chance(0.2)) p.crunch = true
  if (!err && p && chance(expert ? 0.6 : 0.3) && s.cash > 50_000) E.marketing(s, p.id, 'mag')
  // an aggressive player buys every campaign the caps allow
  if (!err && p && expert) for (const m of MARKETING) for (let i = 0; i < m.max; i++) if (s.cash > m.cost * 20) E.marketing(s, p.id, m.id)
  return !err
}

function maybeMmo(s: State, team: number[], expert: boolean) {
  const wants = E.unlockedSizes(s).includes('mmo') && !s.games.some(g => g.mmo?.online) && !s.projects.some(p => p.size === 'mmo')
  if (!wants || team.length < 6 || s.cash < (expert ? 3e7 : 6e7)) return false
  const genre = E.unlockedGenres(s).includes('rpg') ? 'rpg' : pick(E.unlockedGenres(s))
  return !E.startProject(s, { name: E.randomTitle(), topic: 'fantasy', genre, size: 'mmo', platforms: ['pc'], alloc: allocFor(s, genre, expert), mmoModel: 'sub', team })
}

/** Build a new engine from everything researched once it is clearly better than the best one owned. */
function maybeEngine(s: State, team: number[], expert: boolean) {
  const levels = E.allLevels(1)
  for (const c of E.COMPONENT_IDS) levels[c] = E.researchedLevel(s, c)
  const best = E.bestEngine(s)
  const gain = E.engineQuality(levels) - E.engineQuality(best.levels)
  const wantsNet = E.unlockedSizes(s).includes('mmo') && levels.network >= 2 && !s.engines.some(e => e.levels.network >= 2)
  if ((gain < 1 && !wantsNet) || s.projects.some(p => p.build) || s.cash < E.engineCost(s, levels) * (expert ? 3 : 5)) return false
  if (!expert && !chance(0.3)) return false
  return !E.startEngineBuild(s, `Engine ${s.engines.length}`, levels, team.slice(0, expert ? 8 : 2))
}

function monthly(s: State, expert: boolean) {
  const affordable = RESEARCH.filter(x => E.researchAvailable(s, x.id) && s.rp >= x.rp && s.cash > x.cash * 3)
  if (expert) affordable.forEach(x => E.buyResearch(s, x.id))
  else if (affordable.length) E.buyResearch(s, pick(affordable).id)

  const next = OFFICES[s.officeTier + 1]
  if (next && s.employees.length >= OFFICES[s.officeTier].cap && s.cash > next.cost * (expert ? 2 : 3)) E.moveOffice(s, s.officeTier + 1)
  const c = [...s.candidates].sort((a, b) => E.skillTotal(b) - E.skillTotal(a))[expert ? 0 : Math.floor(r() * s.candidates.length)]
  if (c && s.cash > c.salary * (expert ? 60 : 90) && (expert || chance(0.5)) && E.hire(s, c.id) === null) {
    if (!s.employees.some(e => e.assignment === 'research')) E.assign(s, s.employees.at(-1)!.id, 'research')
  }
  for (const part of PC_PARTS) if (!E.partBlocker(s, part.id) && s.cash > E.partCost(s, (s.pc[part.id] ?? 1) + 1) * (expert ? 8 : 20) && (expert || chance(0.3))) E.upgradePart(s, part.id)
  for (const p of PERKS) if (s.cash > p.cost * (expert ? 10 : 25)) E.buyPerk(s, p.id)
  for (const e of s.employees) if (e.energy < (expert ? 35 : 25) && !e.away) E.vacation(s, e.id)

  for (const g of s.games) if (g.mmo?.online) {
    E.autoSize(s, g.id)
    if (expert) for (const reg of ['eu', 'asia', 'sa', 'oce']) if (g.mmo.regions[reg] === undefined && s.cash > E.regionCost(s, reg) * 10) E.openRegion(s, g.id, reg)
    if (s.employees.filter(e => e.assignment === `live:${g.id}`).length < (expert ? 3 : 2)) {
      const e = s.employees.find(x => x.assignment === 'idle' && !x.founder)
      if (e) E.assign(s, e.id, `live:${g.id}`)
    }
    const up = E.engineUpgrade(s, g)
    if (!g.mmo.work && up && E.engineGap(s, g) > 0 && s.cash > up.cost * 3) E.startEngineUpgrade(s, g.id)
    const srv = E.serverUpgrade(s, g)
    if (srv && !srv.blocked && s.cash > srv.cost * (expert ? 4 : 10)) E.upgradeServers(s, g.id)
    if (!g.mmo.work && g.mmo.weeksLive > 40 && s.cash > E.expansionCost(s) * 3 && chance(0.5)) E.startExpansion(s, g.id)
    const feature = MMO_FEATURES.find(f => !E.featureBlocker(s, g.mmo!, f) && s.cash > E.featureCost(s, f) * (expert ? 4 : 8))
    if (!g.mmo.work && feature && (expert || chance(0.4))) E.startFeature(s, g.id, feature.id)
    const ev = ['worldboss', 'tournament', 'festival', 'xp'].find(id => !E.eventBlocker(s, g, id))
    if (ev && s.cash > E.liveEventCost(s, g, ev) * 10) E.runEvent(s, g.id, ev)
  }
  const dlc = s.games.find(g => !g.mmo && !g.dlc.active && g.score >= 7 && g.dlc.count < 2 && s.cash > E.dlcCost(s, g) * 5)
  if (dlc && (expert || chance(0.3))) E.startDlc(s, dlc.id)
  if (E.has(s, 'hardware') && !s.consoles.some(x => !x.retired) && s.cash > E.consoleRnd(s, 'standard', true) * (expert ? 3 : 6))
    E.designConsole(s, `Box ${s.consoles.length + 1}`, 'standard', E.refPrice(s, 'standard'), s.consoles.at(-1)?.id ?? null, true)
  for (const g of s.games) if (!E.canFoundLeague(s, g) && g.score >= 8 && s.games.filter(x => x.esports).length < (expert ? 3 : 1) && s.cash > 5e6) E.foundLeague(s, g.id)
  // expansion systems
  const pitch = [...s.pitches].sort((a, b) => b.lo + b.hi - a.lo - a.hi)[0]
  if (pitch && (pitch.lo + pitch.hi) / 2 >= (expert ? 6.5 : 6) && s.cash > pitch.ask * 10 && (expert || chance(0.3))) E.signPitch(s, pitch.id)
  for (const d of s.signed) if (expert && s.cash > E.promoteCost(s, d.size) * 20) E.promoteIndie(s, d.id)
  const region = E.BRANCH_REGIONS.find(x => !s.branches.some(b => b.region === x.id))
  if (region && E.has(s, 'satellite') && s.cash > E.branchOpenCost(s) * (expert ? 5 : 10) && (expert || chance(0.2)))
    E.openBranch(s, region.id, pick(['rpg', 'strategy', 'action', 'shooter', 'simulation']))
  for (const b of s.branches) if (s.cash > E.branchUpgradeCost(s, b) * (expert ? 5 : 10)) E.upgradeBranch(s, b.id)
  for (const o of [...s.mediaOffers]) if (expert || chance(0.5)) E.acceptMedia(s, o.id)
  if (E.has(s, 'storefront') && !s.store && s.cash > E.storeLaunchCost(s) * 5) E.launchStore(s)
  if (E.has(s, 'subscription') && !s.service && s.cash > E.serviceLaunchCost(s) * 5) E.launchService(s, 'Bot Pass')
  if (!E.expoBlocker(s) && s.cash > E.expoCost(s) * 10) E.hostExpo(s)
  if (s.cash < 0 && s.loans.length === 0) E.takeLoan(s, Math.round(E.maxLoan(s) / 2))
}

function play(expert: boolean) {
  const s = E.newGame('Bot')
  const rows: { cash: number; games: number; score: number; staff: number; fans: number; research: number; lead: number; rpYear: number; mix: string }[] = []
  const earnedRp = () => s.rp + s.research.reduce((sum, id) => sum + RESEARCH_BY_ID[id].rp, 0)
  let lastRp = 0, hardwareYear = 0
  for (let day = 1; day <= 364 * YEARS && !s.gameOver; day++) {
    if (s.event) E.resolveEvent(s, s.event.key === 'buyout' ? 1 : Math.max(0, s.event.options.findIndex(o => !o.disabled))) // bots never sell out
    s.lastReview = null
    for (const p of [...s.projects]) {
      if (p.phase !== 'polish' || p.contract) continue
      const waited = s.day - p.startDay
      if (expert ? p.bugs < 1 : p.bugs < 3 || chance(1 / 10) || waited > 400) E.releaseProject(s, p.id)
    }
    const bench = s.employees.filter(e => e.assignment === 'idle' && !e.away).map(e => e.id)
    const maxP = expert ? E.maxProjects(s) : Math.min(E.maxProjects(s), s.employees.length >= 6 ? 2 : 1)
    if (bench.length && maybeEngine(s, bench, expert)) bench.length = 0 // engine R&D doesn't take a game slot
    if (bench.length && E.slotsUsed(s) < maxP) {
      if (!maybeMmo(s, bench, expert) && !planGame(s, bench, expert) && s.contractOffers[0] && E.slotsUsed(s) < E.maxProjects(s)) E.acceptContract(s, s.contractOffers[0].id, bench)
    }
    if (day % 28 === 0) monthly(s, expert)
    E.tick(s)
    if (day % 364 === 0) {
      if (!hardwareYear && E.has(s, 'hardware')) hardwareYear = day / 364
      const rpYear = Math.round(earnedRp() - lastRp); lastRp = earnedRp()
      const recent = s.games.slice(-5)
      const year = s.ledger.slice(-52)
      const sum = (k: 'in' | 'out') => year.reduce<Record<string, number>>((acc, l) => { for (const [src, v] of Object.entries(l[k])) acc[src] = (acc[src] ?? 0) + v; return acc }, {})
      const fmt = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => `${k} ${E.money(v)}`).join(', ')
      rows.push({ cash: s.cash, games: s.games.length, score: recent.length ? recent.reduce((a, g) => a + g.score, 0) / recent.length : 0, staff: s.employees.length, fans: s.fans, research: s.research.length, lead: E.engineQuality(E.bestEngine(s).levels) - E.eraLevel(E.year(s)), rpYear, mix: `in: ${fmt(sum('in'))} | out: ${fmt(sum('out'))} | branch games ${E.money(s.games.filter(g => g.studio && !g.indie).reduce((a, g) => a + g.history.slice(-52).reduce((x, y) => x + y, 0), 0))}, indie share ${E.money(s.games.filter(g => g.indie).reduce((a, g) => a + g.history.slice(-52).reduce((x, y) => x + y, 0), 0))}` })
    }
  }
  if (process.env.SAVE) Bun.write(process.env.SAVE, JSON.stringify(s)) // dump the last run's state, e.g. for UI testing
  return { rows, hardwareYear, bankrupt: s.gameOver, awards: s.awards.filter(a => a.mine).length, total: s.awards.length }
}

const median = (xs: number[]) => { const a = [...xs].sort((x, y) => x - y); return a[Math.floor(a.length / 2)] ?? 0 }
const results = Array.from({ length: RUNS }, () => play(profile === 'expert'))
console.log(`profile=${profile} runs=${RUNS} bankrupt=${results.filter(x => x.bankrupt).length} awards won (median)=${median(results.map(x => x.awards))}/${median(results.map(x => x.total))}`)
console.log(`hardware lab researched (median year, 0 = never): ${median(results.map(x => x.hardwareYear || 99)) === 99 ? 'never' : median(results.map(x => x.hardwareYear || 99))}`)
console.log(`year      cash   games  score  staff     fans  research/${RESEARCH.length}  engine±era   RP/yr`)
for (let y = 0; y < YEARS; y++) {
  const at = results.map(x => x.rows[y]).filter(Boolean)
  if (!at.length) break
  const m = (k: 'cash' | 'games' | 'score' | 'staff' | 'fans' | 'research' | 'lead' | 'rpYear') => median(at.map(x => x[k]))
  console.log(`Y${String(y + 1).padEnd(3)} ${E.money(m('cash')).padStart(10)} ${String(m('games')).padStart(6)} ${m('score').toFixed(1).padStart(6)} ${String(m('staff')).padStart(6)} ${String(m('fans')).padStart(8)} ${String(m('research')).padStart(9)} ${m('lead').toFixed(1).padStart(10)} ${String(m('rpYear')).padStart(7)}`)
  if ((y + 1) % 5 === 0) console.log(`      run 1 last 52wk → ${at[0].mix}`)
}
