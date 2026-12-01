// Tiny synthesized sound effects (Web Audio, no asset files). Muted state persists per browser.
const MUTE_KEY = 'studio-sim-muted'
let ctx: AudioContext | null = null
let muted = (() => { try { return localStorage.getItem(MUTE_KEY) === '1' } catch { return false } })()
let lastPlayed = 0

export const isMuted = () => muted
export function setMuted(m: boolean) {
  muted = m
  try { localStorage.setItem(MUTE_KEY, m ? '1' : '0') } catch { /* per-session only */ }
}

function audio() {
  if (muted || typeof window === 'undefined') return null
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

/** One note: frequency (Hz), start offset and duration in seconds. */
function note(a: AudioContext, freq: number, at: number, dur: number, type: OscillatorType = 'triangle', vol = 0.06) {
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.value = freq
  const t = a.currentTime + at
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + dur + 0.05)
}

const play = (fn: (a: AudioContext) => void, force = false) => {
  const now = performance.now()
  if (!force && now - lastPlayed < 250) return // fast-forward can fire many events per second
  const a = audio()
  if (!a) return
  lastPlayed = now
  fn(a)
}

const C = 523.25, E = 659.25, G = 783.99, C2 = 1046.5

export const sfx = {
  click: () => play(a => note(a, 880, 0, 0.05, 'square', 0.02), true),
  good: () => play(a => { note(a, E, 0, 0.12); note(a, G, 0.08, 0.18) }),
  bad: () => play(a => { note(a, 220, 0, 0.25, 'sawtooth', 0.04); note(a, 165, 0.12, 0.3, 'sawtooth', 0.04) }),
  event: () => play(a => { note(a, 660, 0, 0.1, 'sine', 0.07); note(a, 990, 0.1, 0.15, 'sine', 0.07) }, true),
  coin: () => play(a => { note(a, 1318, 0, 0.08, 'square', 0.03); note(a, 1760, 0.06, 0.14, 'square', 0.03) }),
  award: () => play(a => [C, E, G, C2, G, C2].forEach((f, i) => note(a, f, i * 0.09, 0.25)), true),
  /** Release jingle: triumphant for hits, deflating for flops. */
  review: (score: number) => play(a => {
    if (score >= 8) [C, E, G, C2].forEach((f, i) => note(a, f, i * 0.12, 0.35, 'triangle', 0.07))
    else if (score >= 6) [C, E, G].forEach((f, i) => note(a, f, i * 0.12, 0.3))
    else [392, 370, 349, 330].forEach((f, i) => note(a, f, i * 0.22, 0.3, 'sawtooth', 0.035))
  }, true),
}
