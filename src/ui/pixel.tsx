// Pixel sprite renderer: sprites are rows of palette characters ('.' = transparent),
// drawn as crisp SVG rects (horizontal runs merged). Works inside other SVGs or standalone.
import { memo } from 'react'

/** Shared 16-bit palette. Characters map to colors; 'x' means currentColor. */
export const PAL: Record<string, string> = {
  k: '#24203a', // ink / outline
  w: '#f6f2ea', g: '#c7c3d6', G: '#8a86a0', d: '#55506d',
  r: '#e0484f', R: '#9c2a3a', o: '#f08a3c', y: '#f2c94c', Y: '#c98a1e',
  l: '#5fc46a', L: '#2f7d4a', c: '#57d6e8', b: '#4d6fd8', B: '#2c3f8f',
  p: '#8a5bd6', P: '#563a99', n: '#a5683c', N: '#6b3f24', t: '#e3b17a', m: '#ec7fb0',
  x: 'currentColor',
}

type Run = { x: number; y: number; w: number; ch: string }
const runsCache = new WeakMap<readonly string[], Run[]>()

function runsOf(rows: readonly string[]): Run[] {
  let runs = runsCache.get(rows)
  if (runs) return runs
  runs = []
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const ch = row[x]
      let w = 1
      while (row[x + w] === ch) w++
      if (ch !== '.' && ch !== ' ') runs!.push({ x, y, w, ch })
      x += w
    }
  })
  runsCache.set(rows, runs)
  return runs
}

/** Sprite as an SVG group at (x, y). `pal` overrides/extends the shared palette (e.g. skin, hair, shirt). */
export const Sprite = memo(function Sprite({ rows, x = 0, y = 0, pal }: { rows: readonly string[]; x?: number; y?: number; pal?: Record<string, string> }) {
  const colors = pal ? { ...PAL, ...pal } : PAL
  return (
    <g transform={`translate(${x} ${y})`} shapeRendering="crispEdges">
      {runsOf(rows).map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={colors[r.ch] ?? '#f0f'} />)}
    </g>
  )
})

/** Darken a #rrggbb color by a factor (0..1) — for sprite shading. */
export function shade(hex: string, f = 0.75) {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number) => Math.round(v * f).toString(16).padStart(2, '0')
  return `#${c(n >> 16)}${c((n >> 8) & 255)}${c(n & 255)}`
}
