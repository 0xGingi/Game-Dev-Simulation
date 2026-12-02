// Random decision events. Each template builds a choice (or returns null when it doesn't apply) and resolves it.
import { PLATFORM_BY_ID, SIZE_BY_ID } from './data'
import { clamp, earn, log, money, office, pick, rand, spend, week, year } from './core'
import { totalServers } from './mmo'
import { legacyScore, retire } from './legacy'
import { companyValue, resolveBoard } from './stock'
import { fairSalary, makeCandidate, skillTotal, trait } from './staff'
import type { Game, PendingEvent, State } from './types'

interface Template {
  key: string
  weight: number
  build: (s: State) => PendingEvent | null
  resolve: (s: State, choice: number, d: PendingEvent['data']) => void
}

const emp = (s: State, id: number | string) => s.employees.find(e => e.id === Number(id))
const game = (s: State, id: number | string) => s.games.find(g => g.id === Number(id))
const ev = (key: string, title: string, text: string, options: PendingEvent['options'], data: PendingEvent['data'] = {}): PendingEvent =>
  ({ key, title, text, options, data })
const bump = (g: Game, s: State, size: number) => { g.bumpWeek = week(s); g.bumpSize = size }
const live = (s: State) => s.games.filter(g => g.mmo?.online && g.mmo.players > 3000)
/** A random game project still in development (not a contract). */
const devProject = (s: State) => pick(s.projects.filter(p => !p.contract && p.phase === 'dev'))
const proj = (s: State, d: PendingEvent['data']) => s.projects.find(p => p.id === Number(d.pid))

const TEMPLATES: Template[] = [
  {
    key: 'raise', weight: 3,
    build: s => {
      const e = s.employees.find(e => !e.founder && !e.away && e.salary < fairSalary(s, e) * 1.05 && skillTotal(e) > 70)
      if (!e) return null
      return ev('raise', `${e.name} wants a raise`, `${e.name} has been growing fast and feels underpaid at ${money(e.salary)}/week.`, [
        { label: 'Give a 15% raise', hint: '+20 morale' },
        { label: `One-off bonus (${money(e.salary * 6)})`, hint: '+10 morale', disabled: s.cash < e.salary * 6 },
        { label: 'Not right now', hint: '-20 morale' },
      ], { id: e.id })
    },
    resolve: (s, c, d) => {
      const e = emp(s, d.id)
      if (!e) return
      if (c === 0) { e.salary = Math.round(e.salary * 1.15); e.morale = Math.min(100, e.morale + 20) }
      if (c === 1) { spend(s, e.salary * 6, 'staff'); e.morale = Math.min(100, e.morale + 10) }
      if (c === 2) e.morale = Math.max(0, e.morale - 20)
    },
  },
  {
    key: 'poach', weight: 2,
    build: s => {
      const rival = s.rivals.filter(r => !r.owned && r.founded <= year(s))
      const e = [...s.employees].filter(e => !e.founder && !e.away && !trait(e, 'loyal') && skillTotal(e) >= 110).sort((a, b) => skillTotal(b) - skillTotal(a))[0]
      if (!e || !rival.length) return null
      const r = pick(rival)
      return ev('poach', 'Poaching attempt!', `${r.name} offered ${e.name} a big pay rise to jump ship.`, [
        { label: 'Counter-offer (+30% salary)', hint: 'They stay, +10 morale' },
        { label: 'Appeal to loyalty', hint: '60% chance they stay (-10 morale)' },
        { label: 'Let them go' },
      ], { id: e.id, rival: r.name })
    },
    resolve: (s, c, d) => {
      const e = emp(s, d.id)
      if (!e) return
      const leave = () => { s.employees = s.employees.filter(x => x !== e); log(s, `${e.name} left for ${d.rival}.`, 'bad') }
      if (c === 0) { e.salary = Math.round(e.salary * 1.3); e.morale = Math.min(100, e.morale + 10) }
      if (c === 1) { if (Math.random() < 0.6) e.morale = Math.max(0, e.morale - 10); else leave() }
      if (c === 2) leave()
    },
  },
  {
    key: 'leak', weight: 2,
    build: s => {
      const p = devProject(s)
      if (!p || p.progress < 0.3 || p.progress > 0.9) return null
      return ev('leak', 'Build leaked!', `An early build of "${p.name}" is circulating online. People are... actually kind of into it?`, [
        { label: 'Embrace the buzz', hint: '+15 hype, but critics notice rough edges (+10% bugs)' },
        { label: `Lawyers, now (${money(15000 * SIZE_BY_ID[p.size].reach)})`, hint: 'Shut it down' },
        { label: 'Ignore it', hint: '+5 hype, team morale -5' },
      ], { pid: p.id })
    },
    resolve: (s, c, d) => {
      const p = proj(s, d)
      if (!p) return
      if (c === 0) { p.hype = Math.min(100, p.hype + 15); p.bugs *= 1.1 }
      if (c === 1) spend(s, 15000 * SIZE_BY_ID[p.size].reach, 'other')
      if (c === 2) { p.hype = Math.min(100, p.hype + 5); for (const e of s.employees) e.morale = Math.max(0, e.morale - 5) }
    },
  },
  {
    key: 'exclusive', weight: 2,
    build: s => {
      const p = devProject(s)
      const console = p?.platforms.find(id => id !== 'pc' && PLATFORM_BY_ID[id]) // never your own console
      if (!p || p.platforms.length < 2 || !console || p.size === 'mmo') return null
      const plat = PLATFORM_BY_ID[console]
      const offer = Math.round((plat.license * 3 + SIZE_BY_ID[p.size].budget * 0.6 + 20000) * (1 + 0.05 * year(s)))
      return ev('exclusive', 'Exclusivity offer', `${plat.name}'s platform holder will pay ${money(offer)} if "${p.name}" launches only on their system.`, [
        { label: `Take the money (${money(offer)})`, hint: `Drops all other platforms` },
        { label: 'Stay multi-platform' },
      ], { platform: console, offer, pid: p.id })
    },
    resolve: (s, c, d) => {
      const p = proj(s, d)
      if (c !== 0 || !p) return
      p.platforms = [String(d.platform)]
      earn(s, Number(d.offer), 'deals')
    },
  },
  {
    key: 'interview', weight: 2,
    build: s => {
      const p = devProject(s)
      if (!p || p.overpromised) return null
      return ev('interview', 'Magazine interview', `A big outlet wants to talk about "${p.name}".`, [
        { label: 'Promise the moon', hint: '+12 hype, but reviewers will hold you to it' },
        { label: 'Stay humble', hint: '+4 hype' },
      ], { pid: p.id })
    },
    resolve: (s, c, d) => {
      const p = proj(s, d)
      if (!p) return
      if (c === 0) { p.hype = Math.min(100, p.hype + 12); p.overpromised = true } else p.hype = Math.min(100, p.hype + 4)
    },
  },
  {
    key: 'exploit', weight: 3,
    build: s => {
      const g = live(s)[0]
      if (!g) return null
      const fix = Math.round(10000 + g.mmo!.players * 0.4)
      return ev('exploit', 'Duplication exploit!', `Players found a way to duplicate gold in "${g.name}". The economy is collapsing.`, [
        { label: `Emergency hotfix (${money(fix)})`, hint: 'Small freshness hit', disabled: s.cash < fix },
        { label: 'Roll back the servers', hint: '-8 satisfaction' },
        { label: 'Ignore it', hint: '-18 satisfaction, players leave' },
      ], { id: g.id, fix })
    },
    resolve: (s, c, d) => {
      const m = game(s, d.id)?.mmo
      if (!m) return
      if (c === 0) { spend(s, Number(d.fix), 'production'); m.freshness = Math.max(0, m.freshness - 5) }
      if (c === 1) m.satisfaction = Math.max(0, m.satisfaction - 8)
      if (c === 2) { m.satisfaction = Math.max(0, m.satisfaction - 18); const lost = Math.round(m.players * 0.06); m.players -= lost; m.lapsed += lost }
    },
  },
  {
    key: 'ddos', weight: 2,
    build: s => {
      const g = live(s)[0]
      if (!g) return null
      const cost = 25000 + totalServers(g.mmo!) * 2500
      return ev('ddos', 'DDoS attack', `"${g.name}" is being hammered by a denial-of-service attack.`, [
        { label: `Buy mitigation (${money(cost)})`, disabled: s.cash < cost },
        { label: 'Ride it out', hint: '-12 satisfaction, some players quit' },
      ], { id: g.id, cost })
    },
    resolve: (s, c, d) => {
      const m = game(s, d.id)?.mmo
      if (!m) return
      if (c === 0) spend(s, Number(d.cost), 'servers')
      else { m.satisfaction = Math.max(0, m.satisfaction - 12); const lost = Math.round(m.players * 0.04); m.players -= lost; m.lapsed += lost }
    },
  },
  {
    key: 'bundle', weight: 2,
    build: s => {
      const g = pick(s.games.filter(g => !g.mmo && week(s) - g.releaseWeek > 104 && g.score >= 5) as Game[])
      if (!g) return null
      return ev('bundle', 'Charity bundle', `A charity bundle wants to include "${g.name}". You won't earn from it, but lots of new players would discover your work.`, [
        { label: 'Join the bundle', hint: 'Fans up, renewed interest in the game' },
        { label: 'Decline' },
      ], { id: g.id })
    },
    resolve: (s, c, d) => {
      const g = game(s, d.id)
      if (c !== 0 || !g) return
      s.fans += Math.round(2000 + g.units * 0.05)
      g.userScore = clamp(g.userScore + 0.1, 1, 10)
      bump(g, s, 0.6)
      log(s, `"${g.name}" was a highlight of the charity bundle.`, 'good')
    },
  },
  {
    key: 'modding', weight: 2,
    build: s => {
      const g = pick(s.games.filter(g => !g.mmo && !g.modTools && g.score >= 7.5 && week(s) - g.releaseWeek > 40) as Game[])
      if (!g) return null
      const cost = Math.round(20000 * SIZE_BY_ID[g.size].reach)
      return ev('modding', 'Modding community', `Fans of "${g.name}" are begging for official mod tools.`, [
        { label: `Release mod tools (${money(cost)})`, hint: 'Permanently fattens the long tail', disabled: s.cash < cost },
        { label: 'Not now' },
      ], { id: g.id, cost })
    },
    resolve: (s, c, d) => {
      const g = game(s, d.id)
      if (c !== 0 || !g) return
      spend(s, Number(d.cost), 'production')
      g.modTools = true
      bump(g, s, 0.5)
      s.fans += 1500
      log(s, `Mod tools for "${g.name}" are out. The community goes wild.`, 'good')
    },
  },
  {
    key: 'burnout', weight: 5,
    build: s => {
      const p = s.projects.find(p => p.crunch && p.crunchWeeks >= 4)
      if (!p) return null
      const cost = s.employees.filter(e => e.assignment === `dev:${p.id}`).reduce((sum, e) => sum + e.salary, 0) * 2
      return ev('burnout', 'The team is exhausted', `The "${p.name}" team has been crunching for ${p.crunchWeeks} weeks and is close to breaking.`, [
        { label: 'End the crunch', hint: '+10 morale' },
        { label: `Overtime bonus (${money(cost)})`, hint: '+8 morale, keep crunching', disabled: s.cash < cost },
        { label: 'Push through', hint: '-20 morale' },
      ], { cost, pid: p.id })
    },
    resolve: (s, c, d) => {
      const p = proj(s, d)
      if (!p) return
      const devs = s.employees.filter(e => e.assignment === `dev:${p.id}`)
      if (c === 0) { p.crunch = false; devs.forEach(e => (e.morale = Math.min(100, e.morale + 10))) }
      if (c === 1) { spend(s, Number(d.cost), 'staff'); devs.forEach(e => (e.morale = Math.min(100, e.morale + 8))); p.crunchWeeks = 0 }
      if (c === 2) devs.forEach(e => (e.morale = Math.max(0, e.morale - 20)))
    },
  },
  {
    key: 'conference', weight: 1,
    build: s => {
      if (year(s) < 2) return null
      const cost = 4000 * year(s)
      return ev('conference', 'Speaking invitation', 'You have been invited to give a talk at the Game Developers Gathering.', [
        { label: `Go (${money(cost)})`, hint: 'Fans and hype; you are away for 5 days', disabled: s.cash < cost },
        { label: 'Decline' },
      ], { cost })
    },
    resolve: (s, c, d) => {
      if (c !== 0) return
      spend(s, Number(d.cost), 'marketing')
      s.fans += Math.round(500 + s.fans * 0.03)
      for (const p of s.projects) if (!p.contract) p.hype = Math.min(100, p.hype + 8)
      const f = s.employees.find(e => e.founder)
      if (f && !f.away) f.away = { kind: 'conference', days: 5 }
      log(s, 'Your talk was a hit!', 'good')
    },
  },
  {
    key: 'streamer', weight: 2,
    build: s => {
      const g = pick(s.games.filter(g => !g.mmo && g.score >= 6 && week(s) - g.releaseWeek > 8) as Game[])
      if (!g) return null
      return ev('streamer', 'Streamer spotlight', `A hugely popular streamer just spent a whole weekend playing "${g.name}". Sales are spiking!`, [{ label: 'Amazing!' }], { id: g.id })
    },
    resolve: (s, _c, d) => {
      const g = game(s, d.id)
      if (g) { bump(g, s, 1.2); s.fans += 1000 }
    },
  },
  {
    key: 'star', weight: 1,
    build: s => {
      if (s.employees.length >= office(s).cap) return null
      const c = makeCandidate(s, 18)
      c.salary = Math.round(c.salary * 1.3)
      return ev('star', 'A star wants to join', `${c.name} (design ${c.design}, tech ${c.tech}, art ${c.art}) is looking for a new studio and would love to join you.`, [
        { label: 'Add to applicants', hint: 'Hire them from the Staff tab' },
        { label: 'Pass' },
      ], { candidate: JSON.stringify(c) })
    },
    resolve: (s, c, d) => { if (c === 0) s.candidates.push(JSON.parse(String(d.candidate))) },
  },
  // ---------- expansion: people, press and the law ----------
  {
    key: 'strike', weight: 8,
    build: s => {
      const staff = s.employees.filter(e => !e.founder)
      if (staff.length < 20) return null
      const morale = staff.reduce((sum, e) => sum + e.morale, 0) / staff.length
      if (morale >= 35) return null
      const payroll = staff.reduce((sum, e) => sum + e.salary, 0)
      return ev('strike', 'Your staff are striking', `Average morale has fallen to ${Math.round(morale)}. ${staff.length} employees have walked out until things change.`, [
        { label: 'Give everyone a 10% raise', hint: '+25 morale' },
        { label: `One-off bonus (${money(payroll * 4)})`, hint: '+15 morale', disabled: s.cash < payroll * 4 },
        { label: 'Refuse', hint: 'Everyone stays out for two weeks' },
      ])
    },
    resolve: (s, c) => {
      const staff = s.employees.filter(e => !e.founder)
      if (c === 0) for (const e of staff) { e.salary = Math.round(e.salary * 1.1); e.morale = Math.min(100, e.morale + 25) }
      if (c === 1) { spend(s, staff.reduce((sum, e) => sum + e.salary, 0) * 4, 'staff'); for (const e of staff) e.morale = Math.min(100, e.morale + 15) }
      if (c === 2) { for (const e of staff) if (!e.away) { e.away = { kind: 'strike', days: 14 }; e.morale = Math.min(100, e.morale + 5) }; log(s, 'The strike goes on. Nothing gets made for two weeks.', 'bad') }
    },
  },
  {
    key: 'expose', weight: 4,
    build: s => {
      const p = s.projects.find(x => x.crunchWeeks >= 8)
      if (!p) return null
      return ev('expose', 'Crunch exposé', `A games journalist is about to publish a story on the endless crunch behind "${p.name}".`, [
        { label: 'Apologize and end all crunch', hint: '-2% fans, +15 morale' },
        { label: 'Deny everything', hint: 'Half the time it blows over; otherwise -8% fans and -10 morale' },
      ], { pid: p.id })
    },
    resolve: (s, c) => {
      if (c === 0) { s.fans = Math.round(s.fans * 0.98); for (const p of s.projects) p.crunch = false; for (const e of s.employees) e.morale = Math.min(100, e.morale + 15) }
      else if (Math.random() < 0.5) { s.fans = Math.round(s.fans * 0.92); for (const e of s.employees) e.morale = Math.max(0, e.morale - 10); log(s, 'The denial backfired. The story is everywhere.', 'bad') }
      else log(s, 'The story never ran.')
    },
  },
  {
    key: 'lawsuit', weight: 1,
    build: s => {
      if (year(s) < 10 || s.games.length < 10) return null
      const demand = Math.round(Math.max(5e4, companyValue(s) * 0.01) / 1000) * 1000
      return ev('lawsuit', 'Patent lawsuit', `A patent holding company claims your games infringe its patent on "a method for displaying a loading screen", and demands ${money(demand)}.`, [
        { label: `Settle (${money(demand)})`, disabled: s.cash < demand },
        { label: 'Fight it in court', hint: '60% you win (legal fees only); 40% you pay three times as much' },
      ], { demand })
    },
    resolve: (s, c, d) => {
      const demand = Number(d.demand)
      if (c === 0) { spend(s, demand, 'legal'); return }
      if (Math.random() < 0.6) { spend(s, demand * 0.1, 'legal'); log(s, 'You won the patent case. The judge was not impressed by the loading screen patent.', 'good') }
      else { spend(s, demand * 3, 'legal'); log(s, 'You lost the patent case and paid heavily.', 'bad') }
    },
  },
  {
    key: 'buyout', weight: 1,
    build: s => {
      if (year(s) < 25 || legacyScore(s) < 1500 || s.retired) return null
      const offer = Math.round(companyValue(s) * 1.5 / 1e5) * 1e5
      return ev('buyout', 'A buyout offer', `A giant media conglomerate offers ${money(offer)} to buy ${s.company} outright. Accepting ends your career here.`, [
        { label: 'Sell the studio', hint: 'Retire now with your legacy' },
        { label: 'Not for sale' },
      ], { offer })
    },
    resolve: (s, c, d) => { if (c === 0) { s.cash += Number(d.offer); retire(s, 'buyout') } },
  },
  // triggered by the stock market, never at random
  { key: 'board', weight: 0, build: () => null, resolve: (s, c) => resolveBoard(s, c) },
]
const BY_KEY = Object.fromEntries(TEMPLATES.map(t => [t.key, t]))

export function rollEvent(s: State) {
  if (s.event || s.eventCooldown > 0 || Math.random() > 0.07) return
  const ready = TEMPLATES.map(t => ({ t, e: t.build(s) })).filter((x): x is { t: Template; e: PendingEvent } => !!x.e)
  if (!ready.length) return
  let roll = rand(0, ready.reduce((sum, x) => sum + x.t.weight, 0))
  const chosen = ready.find(x => (roll -= x.t.weight) <= 0) ?? ready[0]
  s.event = chosen.e
  s.pause = true
}

export function resolveEvent(s: State, choice: number) {
  const e = s.event
  if (!e || e.options[choice]?.disabled) return
  s.event = null
  s.eventCooldown = 10 // weeks of quiet after each decision
  BY_KEY[e.key]?.resolve(s, choice, e.data)
}
