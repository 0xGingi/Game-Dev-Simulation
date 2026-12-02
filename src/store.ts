// Tiny external store: the sim mutates one State object, React re-renders on version bumps.
import { useSyncExternalStore } from 'react'
import { DAYS_PER_WEEK, dateLabel, migrate, newGame, tick } from './sim/engine'
import type { State } from './sim/types'
import { maybeAutoUpload } from './cloud'

const KEY = 'studio-sim-save'
// ms per in-game day; 0 = paused. Normal ≈ 5s per week, so a small game takes about a minute.
const SPEEDS = [0, 700, 280, 90]

function load(): State | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? migrate(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

const loaded = load()
let state: State = loaded ?? newGame()
let fresh = !loaded
let version = 0
let speed = 0
let timer: ReturnType<typeof setInterval> | undefined
const listeners = new Set<() => void>()

const emit = () => { version++; listeners.forEach(l => l()) }
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l) }

// ---------- hall of fame: finished careers, kept across games in this browser ----------
const HALL = 'studio-sim-hall'
export interface HallEntry { company: string; legacy: number; title: string; years: number; games: number; reason: string; at: number }
export function hallOfFame(): HallEntry[] {
  try { return JSON.parse(localStorage.getItem(HALL) ?? '[]') } catch { return [] }
}
export function recordRetirement(s: State) {
  if (!s.retired) return
  const list = hallOfFame()
  if (list.some(e => e.company === s.company && e.at === s.retired!.week)) return
  list.push({ company: s.company, legacy: s.retired.legacy, title: s.retired.title, years: Math.floor(s.retired.week / 52) + 1, games: s.games.length, reason: s.retired.reason, at: s.retired.week })
  list.sort((a, b) => b.legacy - a.legacy)
  try { localStorage.setItem(HALL, JSON.stringify(list.slice(0, 20))) } catch { /* ignore */ }
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage full/blocked: keep playing */ }
}

export function useGame() {
  useSyncExternalStore(subscribe, () => version, () => version)
  return { s: state, speed, fresh }
}

/** Run a mutation against the live state and re-render. */
export function act<T>(fn: (s: State) => T): T {
  const r = fn(state)
  emit()
  return r
}

export function setSpeed(n: number) {
  speed = n
  clearInterval(timer)
  if (n > 0) timer = setInterval(() => {
    tick(state)
    if (state.day % DAYS_PER_WEEK === 0) { save(); maybeAutoUpload(state) }
    if (state.pause || state.event || state.lastReview !== null || state.gameOver) {
      state.pause = false
      setSpeed(0)
    }
    emit()
  }, SPEEDS[n])
  emit()
}

/** Replace the current game with an imported save. Returns an error message on bad input. */
export function importSave(json: string): string | null {
  try {
    const s = migrate(JSON.parse(json))
    if (typeof s.day !== 'number' || !Array.isArray(s.employees)) return 'That file is not a save.'
    setSpeed(0)
    state = s
    fresh = false
    save()
    emit()
    return null
  } catch {
    return 'Could not read that save file.'
  }
}
export const exportSave = () => JSON.stringify(state)

// ---------- save slots ----------
export const SLOT_COUNT = 3
const slotKey = (n: number) => `${KEY}-slot-${n}`
export interface SlotMeta { company: string; date: string; cash: number; games: number; savedAt: number }

/** Slot summaries, stored separately so listing doesn't parse whole saves. */
export function listSlots(): (SlotMeta | null)[] {
  return Array.from({ length: SLOT_COUNT }, (_, n) => {
    try {
      const raw = localStorage.getItem(`${slotKey(n)}-meta`)
      return raw ? (JSON.parse(raw) as SlotMeta) : null
    } catch {
      return null
    }
  })
}
export function saveSlot(n: number): string | null {
  const meta: SlotMeta = { company: state.company, date: dateLabel(state), cash: state.cash, games: state.games.length, savedAt: Date.now() }
  try {
    localStorage.setItem(slotKey(n), JSON.stringify(state))
    localStorage.setItem(`${slotKey(n)}-meta`, JSON.stringify(meta))
    return null
  } catch {
    return 'Browser storage is full or blocked — try exporting the save instead.'
  }
}
export function loadSlot(n: number): string | null {
  try {
    const raw = localStorage.getItem(slotKey(n))
    return raw ? importSave(raw) : 'That slot is empty.'
  } catch {
    return 'Could not read that slot.'
  }
}
export function deleteSlot(n: number) {
  try {
    localStorage.removeItem(slotKey(n))
    localStorage.removeItem(`${slotKey(n)}-meta`)
  } catch { /* nothing to delete */ }
}

export function restart(company: string, tutorial = false) {
  setSpeed(0)
  state = newGame(company, tutorial)
  fresh = false
  save()
  emit()
}
