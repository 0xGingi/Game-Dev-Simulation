// Employees: hiring, traits, productivity, energy/morale and growth.
import { AREAS, AREA_SKILL, FIRST, LAST, TRAITS, type Area, type Skill } from './data'
import { clamp, hasPerk, inflation, log, office, pcBonus, pick, rand, spend, year } from './core'
import { seatingBonus } from './layout'
import type { Assignment, Candidate, Employee, State } from './types'

const SKINS = ['#f5d0b5', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#a16e4b']
const HAIR = ['#2c1b10', '#6b3e26', '#d9a441', '#b03a2e', '#1c1c1c', '#e6e6e6', '#7b4fa0', '#3b7dd8']
const SHIRTS = ['#e74c3c', '#3498db', '#2ecc71', '#f39c12', '#9b59b6', '#1abc9c', '#34495e', '#e84393']
export const randomLook = () => ({ skin: pick(SKINS), hair: pick(HAIR), shirt: pick(SHIRTS) })

export const trait = (e: Pick<Employee, 'traits'>, id: string) => e.traits.includes(id)
export const skillTotal = (e: Pick<Employee, 'design' | 'tech' | 'art'>) => e.design + e.tech + e.art
export const fairSalary = (s: State, e: Pick<Employee, 'design' | 'tech' | 'art'>) => Math.round((120 + skillTotal(e) * 6) * inflation(s))

function randomTraits() {
  const n = Math.random() < 0.25 ? 0 : Math.random() < 0.75 ? 1 : 2
  const out: string[] = []
  while (out.length < n) {
    const t = pick(TRAITS).id
    if (!out.includes(t)) out.push(t)
  }
  return out
}

/** `boost` lets events generate star candidates. */
export function makeCandidate(s: State, boost = 0): Candidate {
  const base = 12 + (year(s) - 1) * 2 + rand(-6, 14) + boost
  const focus = pick<Skill>(['design', 'tech', 'art'])
  const sk = (k: Skill) => Math.round(clamp(base * (k === focus ? 1.4 : rand(0.5, 1)), 5, 95))
  const taken = new Set([...s.employees, ...s.candidates].map(e => e.name.split(' ')[0]))
  let first = pick(FIRST)
  for (let i = 0; i < 10 && taken.has(first); i++) first = pick(FIRST)
  const c = { id: s.nextId++, name: `${first} ${pick(LAST)}`, design: sk('design'), tech: sk('tech'), art: sk('art'), look: randomLook(), traits: randomTraits() }
  return { ...c, salary: Math.round(fairSalary(s, c) * rand(0.9, 1.2) * (1 + c.traits.length * 0.05)) }
}

export const teamOn = (s: State, a: Assignment) => s.employees.filter(e => !e.away && e.assignment === a)
/** The project an employee is developing, if any. */
export const projectOf = (s: State, e: Employee) => s.projects.find(p => e.assignment === `dev:${p.id}`)

/** Output multiplier from energy, morale, crunch, traits and teammates. 1.0 at full energy/morale. */
export function productivity(s: State, e: Employee) {
  const crunch = projectOf(s, e)?.crunch ? 1.35 : 1
  const self = (trait(e, 'speedy') ? 1.2 : 1) * (trait(e, 'diva') ? 1.2 : 1) * (trait(e, 'perfectionist') ? 0.9 : 1)
  const leaders = s.employees.filter(o => o !== e && !o.away && o.assignment === e.assignment && trait(o, 'leader')).length
  const seat = seatingBonus(s, e)
  return (0.5 + e.energy / 200) * (0.6 + e.morale / 250) * crunch * self * (1 + 0.06 * leaders) * (1 + seat.perks + seat.team)
}

export function skillFor(s: State, e: Employee, a: Area) {
  const raw = Object.entries(AREA_SKILL[a]).reduce((sum, [k, w]) => sum + e[k as Skill] * (w ?? 0), 0)
  const vision = trait(e, 'visionary') && (a === 'gameplay' || a === 'story' || a === 'world') ? 1.25 : 1
  const mocap = hasPerk(s, 'mocap') && (a === 'graphics' || a === 'world') ? 1.15 : 1
  // studio workstations: GPU helps visuals, sound card audio, monitors design work
  const pc = 1 + (a === 'graphics' || a === 'world' ? pcBonus(s, 'gpu') : a === 'audio' ? pcBonus(s, 'sound') : a === 'gameplay' || a === 'story' ? pcBonus(s, 'monitor') : 0)
  return raw * vision * mocap * pc
}

export const bugRate = (e: Employee) => (1 - e.tech / 130) * (trait(e, 'perfectionist') ? 0.65 : 1) * (trait(e, 'speedy') ? 1.25 : 1)

/** Live-ops / DLC content points per week. */
export const contentRate = (s: State, e: Employee) =>
  (skillTotal(e) / 3 / 10) * productivity(s, e) * (s.research.includes('liveops') ? 1.5 : 1) * (trait(e, 'netcoder') ? 1.4 : 1)

export const researchRate = (s: State, e: Employee) =>
  ((e.design + e.tech) / 2 / 25) * productivity(s, e) * (trait(e, 'scholar') ? 1.5 : 1) * (hasPerk(s, 'library') ? 1.15 : 1) * (1 + pcBonus(s, 'storage'))

// ---------- actions ----------
export function hire(s: State, id: number) {
  const c = s.candidates.find(x => x.id === id)
  if (!c || s.employees.length >= office(s).cap) return 'Office is full — move to a bigger one.'
  const fee = c.salary * 4
  if (s.cash < fee) return 'Not enough cash for the hiring fee.'
  spend(s, fee, 'staff')
  s.candidates = s.candidates.filter(x => x.id !== id)
  s.employees.push({ ...c, morale: 75, energy: 100, assignment: 'idle', away: null })
  log(s, `${c.name} joined the team.`, 'good')
  return null
}
export function fire(s: State, id: number) {
  const e = s.employees.find(x => x.id === id)
  if (!e || e.founder) return
  spend(s, e.salary * 4, 'staff') // severance
  s.employees = s.employees.filter(x => x.id !== id)
  for (const o of s.employees) o.morale = Math.max(0, o.morale - 4)
  log(s, `${e.name} was let go.`, 'bad')
}
export function assign(s: State, id: number, a: Assignment) {
  const e = s.employees.find(x => x.id === id)
  if (e) e.assignment = a
}
export const trainCost = (s: State, e: Employee, skill: Skill) => Math.round((2000 + e[skill] * 250) * (hasPerk(s, 'library') ? 0.7 : 1))
export function train(s: State, id: number, skill: Skill) {
  const e = s.employees.find(x => x.id === id)
  if (!e || e.away || s.cash < trainCost(s, e, skill)) return
  spend(s, trainCost(s, e, skill), 'staff')
  e.away = { kind: 'training', days: 14, skill }
}
export function vacation(s: State, id: number) {
  const e = s.employees.find(x => x.id === id)
  if (e && !e.away) e.away = { kind: 'vacation', days: 7 }
}
export function setSalary(s: State, id: number, salary: number) {
  const e = s.employees.find(x => x.id === id)
  if (e && !e.founder) e.salary = Math.max(0, Math.round(salary))
}

// ---------- clock ----------
export function staffDay(s: State) {
  const drain = (hasPerk(s, 'coffee') ? 0.8 : 1) * (hasPerk(s, 'gym') ? 0.75 : 1)
  for (const e of s.employees) {
    if (e.away) {
      if (e.away.kind === 'vacation') e.energy = Math.min(100, e.energy + (hasPerk(s, 'lounge') ? 16 : 8))
      if (--e.away.days <= 0) {
        if (e.away.kind === 'training' && e.away.skill) {
          const k = e.away.skill
          e[k] = Math.round(Math.min(100, e[k] + 7 * (1 - e[k] / 110)))
          log(s, `${e.name} finished ${k} training.`, 'good')
        }
        e.away = null
      }
      continue
    }
    const p = projectOf(s, e)
    const idle = e.assignment === 'idle' || (e.assignment.startsWith('dev:') && !p)
    const d = (p?.crunch ? -0.9 : -0.12) * drain * (trait(e, 'workhorse') ? 0.5 : 1)
    e.energy = clamp(e.energy + (idle ? (hasPerk(s, 'kitchen') ? 0.9 : 0.3) : d), 0, 100)
  }
  s.rp += s.employees.filter(e => !e.away && e.assignment === 'research').reduce((sum, e) => sum + researchRate(s, e), 0)
}

export function staffWeek(s: State) {
  const perkMorale = (hasPerk(s, 'arcade') ? 6 : 0) + (hasPerk(s, 'kitchen') ? 6 : 0) + (hasPerk(s, 'lounge') ? 4 : 0)
  for (const e of [...s.employees]) {
    if (e.away) continue
    const mentored = s.employees.some(o => o !== e && !o.away && o.assignment === e.assignment && trait(o, 'mentor')) ? 1.5 : 1
    const grow = (k: Skill, rate: number) => { e[k] = Math.min(100, e[k] + rate * mentored * (1 - e[k] / 100)) }
    const p = projectOf(s, e)
    if (p) {
      const alloc = p.alloc
      for (const a of AREAS) for (const [k, w] of Object.entries(AREA_SKILL[a])) grow(k as Skill, 0.9 * alloc[a] * (w ?? 0))
    } else if (e.assignment === 'research') { grow('design', 0.25); grow('tech', 0.25) }
    else if (e.assignment.startsWith('live:') || e.assignment.startsWith('support:')) { grow('design', 0.2); grow('tech', 0.2); grow('art', 0.2) }
    else if (e.assignment === 'contract') { grow('tech', 0.1); grow('design', 0.1) }
    if (e.founder) { e.morale = 100; continue }

    const fair = fairSalary(s, e)
    const pay = clamp(((e.salary - fair) / fair) * 40, -30, 15)
    const crunchHit = p?.crunch && !trait(e, 'nightowl') ? 25 : 0
    const target = 65 + pay + perkMorale - crunchHit - (e.energy < 30 ? 15 : 0) - (e.assignment === 'idle' ? 5 : 0) - (trait(e, 'diva') ? 12 : 0)
    e.morale = clamp(e.morale + (target - e.morale) * 0.15, 0, 100)
    if (e.morale < 20 && !trait(e, 'loyal') && Math.random() < 0.08) {
      s.employees = s.employees.filter(x => x !== e)
      log(s, `${e.name} quit, citing burnout and morale.`, 'bad')
    }
  }
}
