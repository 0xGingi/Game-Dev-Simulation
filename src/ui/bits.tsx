import type { ReactNode } from 'react'
export { money } from '../sim/core'

export const num = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}K` : Math.round(n).toLocaleString()
export const pct = (n: number) => `${Math.round(n * 100)}%`

export function Bar({ value, max = 100, color = 'var(--accent)', label }: { value: number; max?: number; color?: string; label?: ReactNode }) {
  return (
    <div className="bar" title={typeof label === 'string' ? label : undefined}>
      <div className="bar-fill" style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%`, background: color }} />
      {label !== undefined && <span className="bar-label">{label}</span>}
    </div>
  )
}

export function Spark({ data, color = 'var(--accent)', height = 36, bars = false }: { data: number[]; color?: string; height?: number; bars?: boolean }) {
  if (data.length < 2) return <div className="spark-empty" style={{ height }}>no data yet</div>
  const max = Math.max(1, ...data)
  const w = 200
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${height - (v / max) * (height - 2)}`)
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" style={{ height }} role="img" aria-label="trend chart">
      {bars
        ? data.map((v, i) => <rect key={i} x={(i / data.length) * w} width={w / data.length - 0.5} y={height - (v / max) * height} height={(v / max) * height} fill={color} />)
        : <>
            <polygon points={`0,${height} ${pts.join(' ')} ${w},${height}`} fill={color} opacity={0.15} />
            <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          </>}
    </svg>
  )
}

export function Score({ v }: { v: number }) {
  const c = v >= 8.5 ? 'var(--great)' : v >= 7 ? 'var(--good)' : v >= 5 ? 'var(--ok)' : 'var(--bad)'
  return <span className="score" style={{ background: c }}>{v.toFixed(1)}</span>
}

export function Stat({ label, children }: { label: string; children: ReactNode }) {
  return <div className="stat"><span>{label}</span><b>{children}</b></div>
}
