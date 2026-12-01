// Pixel sprite renderer: sprites are rows of palette characters ('.' = transparent),
// drawn as crisp SVG rects (horizontal runs merged). Works inside other SVGs or standalone.
import { memo } from 'react'
import { PAL } from './palette'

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
