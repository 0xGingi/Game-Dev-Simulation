import { useState } from 'react'
import { PLATFORMS, SIZE_BY_ID } from '../sim/data'
import * as E from '../sim/engine'
import type { Game, State } from '../sim/types'
import { Score } from './bits'
import { money } from './format'

const YEAR_W = 72
const PAD = { l: 34, r: 16 }
const CHART_H = 240
const LANE_H = 16
const DOT_R = { small: 4, medium: 5, large: 6.5, aaa: 8, mmo: 8 }
const hue = (franchise: number) => `hsl(${(franchise * 67) % 360} 60% 50%)`

export function TimelinePanel({ s }: { s: State }) {
  const [rivals, setRivals] = useState(false)
  const years = E.year(s) + 1
  const width = PAD.l + PAD.r + years * YEAR_W
  const x = (week: number) => PAD.l + (week / E.WEEKS_PER_YEAR) * YEAR_W
  const y = (score: number) => 12 + (1 - (score - 1) / 9) * (CHART_H - 24)
  const series = Object.values(s.games.reduce<Record<number, Game[]>>((acc, g) => { (acc[g.franchise] ??= []).push(g); return acc }, {}))
  const lanes = [
    ...PLATFORMS.filter(p => p.release <= E.year(s)).map(p => ({ id: p.id, name: p.name, color: p.color, from: (p.release - 1) * 52, to: p.retire ? (p.retire - 1) * 52 : E.week(s), own: false })),
    ...s.consoles.map(c => ({ id: c.id, name: `${c.name} (yours)`, color: c.color, from: c.launchWeek, to: c.retired ? c.retiredWeek ?? c.launchWeek + c.history.length : Math.max(c.launchWeek, E.week(s)), own: true })),
  ]
  const lanesH = lanes.length * LANE_H + 8

  if (!s.games.length) return <p className="empty">Your studio's history will appear here as you release games.</p>
  return (
    <div>
      <div className="row between">
        <h2>Timeline</h2>
        <label className="toggle"><input type="checkbox" checked={rivals} onChange={e => setRivals(e.target.checked)} /> Show rival releases</label>
      </div>
      <div className="timeline-scroll" ref={el => { if (el && !el.dataset.seen) { el.dataset.seen = '1'; el.scrollLeft = el.scrollWidth } }}>
        <svg width={width} height={CHART_H + lanesH + 24} shapeRendering="crispEdges" role="img" aria-label="Timeline of your games by review score">
          {Array.from({ length: years }, (_, i) => (
            <g key={i}>
              <line x1={PAD.l + i * YEAR_W} x2={PAD.l + i * YEAR_W} y1={0} y2={CHART_H + lanesH} className="tl-grid" />
              <text x={PAD.l + i * YEAR_W + 4} y={CHART_H + lanesH + 16} className="tl-label">Y{i + 1}</text>
            </g>
          ))}
          {[2, 4, 6, 8, 10].map(v => (
            <g key={v}>
              <line x1={PAD.l} x2={width - PAD.r} y1={y(v)} y2={y(v)} className="tl-grid" />
              <text x={PAD.l - 6} y={y(v) + 4} textAnchor="end" className="tl-label">{v}</text>
            </g>
          ))}
          {rivals && s.releases.filter(r => !r.mine).map((r, i) => (
            <rect key={i} x={x(r.week) - 2} y={y(r.score) - 2} width={4} height={4} className="tl-rival"><title>{`${r.name} (${r.studio}) · ${r.score.toFixed(1)}`}</title></rect>
          ))}
          {series.filter(g => g.length > 1).map(g => (
            <polyline key={g[0].franchise} points={g.map(x2 => `${x(x2.releaseWeek)},${y(x2.score)}`).join(' ')} fill="none" stroke={hue(g[0].franchise)} strokeWidth={2} opacity={0.6} />
          ))}
          {s.games.map(g => (
            <g key={g.id}>
              <title>{`${g.name} · ${g.score.toFixed(1)} · ${SIZE_BY_ID[g.size].name}${g.mmo ? ' MMO' : ''} · ${E.dateLabel(s, g.releaseWeek)} · ${money(g.revenue)}${g.awards.length ? ' · Awards: ' + g.awards.join(', ') : ''}`}</title>
              {g.awards.length > 0 && <rect x={x(g.releaseWeek) - DOT_R[g.size] - 3} y={y(g.score) - DOT_R[g.size] - 3} width={DOT_R[g.size] * 2 + 6} height={DOT_R[g.size] * 2 + 6} fill="none" stroke="#f2c94c" strokeWidth={2} />}
              {g.mmo
                ? <rect x={x(g.releaseWeek) - DOT_R.mmo} y={y(g.score) - DOT_R.mmo} width={DOT_R.mmo * 2} height={DOT_R.mmo * 2} fill={hue(g.franchise)} stroke="#24203a" strokeWidth={1.5} />
                : <rect x={x(g.releaseWeek) - DOT_R[g.size]} y={y(g.score) - DOT_R[g.size]} width={DOT_R[g.size] * 2} height={DOT_R[g.size] * 2} fill={hue(g.franchise)} stroke="#24203a" strokeWidth={1.5} />}
            </g>
          ))}
          {lanes.map((l, i) => (
            <g key={l.id} transform={`translate(0 ${CHART_H + 6 + i * LANE_H})`}>
              <rect x={x(l.from)} width={Math.max(4, x(l.to) - x(l.from))} height={LANE_H - 4} fill={l.color} opacity={l.own ? 1 : 0.75} />
              <text x={x(l.from) + 4} y={LANE_H - 7} className="tl-lane">{l.name}</text>
            </g>
          ))}
        </svg>
      </div>
      <p className="muted small-print">Each block is one of your games, placed by review score (bigger = bigger production). Lines connect a franchise; gold frames mark award winners. Bars below are platform lifespans.</p>

      <h2>Franchises</h2>
      <table className="table">
        <tbody>
          {series.sort((a, b) => b.reduce((t, g) => t + g.revenue, 0) - a.reduce((t, g) => t + g.revenue, 0)).slice(0, 20).map(g => {
            const avg = g.reduce((t, x2) => t + x2.score, 0) / g.length
            return (
              <tr key={g[0].franchise}>
                <td><span className="dot" style={{ background: hue(g[0].franchise) }} /> {g[0].name}</td>
                <td className="muted">{g.length} game{g.length > 1 ? 's' : ''} · Y{Math.floor(g[0].releaseWeek / 52) + 1}–Y{Math.floor(g.at(-1)!.releaseWeek / 52) + 1}</td>
                <td className="num">{money(g.reduce((t, x2) => t + x2.revenue, 0))}</td>
                <td className="num"><Score v={avg} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
