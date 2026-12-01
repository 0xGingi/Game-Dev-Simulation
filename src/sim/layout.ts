// Office floor plan: where desks and perks sit, and the seating bonuses that come from it.
// Coordinates are scene pixels of the pixel-art office (OFFICE_W x OFFICE_H).
import { OFFICES } from './data'
import { clamp } from './core'
import type { Employee, Layout, Point, State } from './types'

export const OFFICE_W = 384
export const OFFICE_H = 216
export const WALL = 84
export const PERK_RADIUS = 84 // perks help desks within this distance
export const TEAM_RADIUS = 96 // teammates this close count as "seated together"

export const emptyLayout = (tier: number): Layout => ({ tier, desks: [], perks: {} })

function grid(s: State) {
  const cap = OFFICES[s.officeTier].cap
  const cols = cap <= 4 ? cap : cap <= 8 ? 4 : 6
  const rows = Math.ceil(cap / cols)
  return { cap, cols, rows, rowH: (OFFICE_H - WALL - 18) / rows }
}

const live = (s: State) => (s.layout.tier === s.officeTier ? s.layout : emptyLayout(s.officeTier))

export function deskPos(s: State, i: number): Point {
  const saved = live(s).desks[i]
  if (saved) return saved
  const { cols, rowH } = grid(s)
  return { x: Math.round((OFFICE_W / cols) * ((i % cols) + 0.5)), y: Math.round(WALL + 16 + rowH * (Math.floor(i / cols) + 0.5)) }
}

export function perkPos(s: State, id: string): Point {
  const saved = live(s).perks[id]
  if (saved) return saved
  const i = s.perks.indexOf(id)
  return { x: (s.officeTier === 0 ? 96 : 140) + i * 30 + 12, y: WALL + 4 }
}

const ensure = (s: State) => { if (s.layout.tier !== s.officeTier) s.layout = emptyLayout(s.officeTier) }
const onFloor = (p: Point, margin: number): Point => ({ x: Math.round(clamp(p.x, margin, OFFICE_W - margin)), y: Math.round(clamp(p.y, WALL + 18, OFFICE_H - 14)) })

export function moveDesk(s: State, i: number, p: Point) {
  ensure(s)
  s.layout.desks[i] = onFloor(p, 20)
}
export function movePerk(s: State, id: string, p: Point) {
  ensure(s)
  s.layout.perks[id] = { x: Math.round(clamp(p.x, 14, OFFICE_W - 14)), y: Math.round(clamp(p.y, WALL + 4, OFFICE_H - 2)) }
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
