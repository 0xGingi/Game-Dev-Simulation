// Office floor plan: where desks and perks sit, and the seating bonuses that come from it.
// Coordinates are in the office SVG's space (OFFICE_W x OFFICE_H).
import { OFFICES } from './data'
import { clamp } from './core'
import type { Employee, Layout, Point, State } from './types'

export const OFFICE_W = 960
export const OFFICE_H = 540
export const WALL = 210
export const PERK_RADIUS = 210 // perks help desks within this distance
export const TEAM_RADIUS = 240 // teammates this close count as "seated together"

export const emptyLayout = (tier: number): Layout => ({ tier, desks: [], perks: {} })

function grid(s: State) {
  const cap = OFFICES[s.officeTier].cap
  const cols = cap <= 4 ? cap : cap <= 8 ? 4 : 6
  const rows = Math.ceil(cap / cols)
  return { cap, cols, rows, rowH: (OFFICE_H - WALL - 40) / rows }
}
export const deskScale = (s: State) => { const r = grid(s).rows; return r <= 2 ? 1 : r === 3 ? 0.8 : 0.68 }

const live = (s: State) => (s.layout.tier === s.officeTier ? s.layout : emptyLayout(s.officeTier))

export function deskPos(s: State, i: number): Point {
  const saved = live(s).desks[i]
  if (saved) return saved
  const { cols, rowH } = grid(s)
  return { x: (OFFICE_W / cols) * ((i % cols) + 0.5), y: WALL + 40 + rowH * (Math.floor(i / cols) + 0.55) }
}

export function perkPos(s: State, id: string): Point {
  const saved = live(s).perks[id]
  if (saved) return saved
  const i = s.perks.indexOf(id)
  return { x: (s.officeTier === 0 ? 210 : 330) + i * 68 + 32, y: WALL + 14 }
}

const ensure = (s: State) => { if (s.layout.tier !== s.officeTier) s.layout = emptyLayout(s.officeTier) }
const onFloor = (p: Point, margin: number): Point => ({ x: clamp(p.x, margin, OFFICE_W - margin), y: clamp(p.y, WALL + 40, OFFICE_H - 40) })

export function moveDesk(s: State, i: number, p: Point) {
  ensure(s)
  s.layout.desks[i] = onFloor(p, 60)
}
export function movePerk(s: State, id: string, p: Point) {
  ensure(s)
  s.layout.perks[id] = { x: clamp(p.x, 40, OFFICE_W - 40), y: clamp(p.y, WALL + 14, OFFICE_H - 10) }
}
export function resetLayout(s: State) {
  s.layout = emptyLayout(s.officeTier)
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/** Productivity bonus from where someone sits: nearby perks and teammates close by. */
export function seatingBonus(s: State, e: Employee) {
  const i = s.employees.indexOf(e)
  if (i < 0) return { perks: 0, team: 0 }
  const me = deskPos(s, i)
  const perks = Math.min(0.12, s.perks.filter(id => dist(me, perkPos(s, id)) <= PERK_RADIUS).length * 0.04)
  const mates = e.assignment === 'idle' ? [] : s.employees.filter(o => o !== e && o.assignment === e.assignment)
  const near = mates.filter(o => dist(me, deskPos(s, s.employees.indexOf(o))) <= TEAM_RADIUS).length
  return { perks, team: mates.length ? 0.08 * (near / mates.length) : 0 }
}
