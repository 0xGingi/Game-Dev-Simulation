import { useRef, useState, type ReactNode } from 'react'

/** Type a number (committed on Enter or blur, clamped), or nudge it with −/+ and arrow keys. Escape reverts. */
export function NumberField({ value, onChange, min, max, step = 1, label, stepper = false }: {
  value: number; onChange: (n: number) => void; min: number; max: number; step?: number; label: string; stepper?: boolean
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const cancelled = useRef(false)
  const clampTo = (n: number) => Math.min(max, Math.max(min, Math.round(n)))
  const commit = () => {
    if (!cancelled.current && draft !== null && draft !== '' && clampTo(+draft) !== value) onChange(clampTo(+draft))
    cancelled.current = false
    setDraft(null)
  }
  const nudge = (dir: 1 | -1) => { const n = clampTo(value + dir * step); if (n !== value) onChange(n) }
  return (
    <span className="numfield">
      {stepper && <button type="button" onClick={() => nudge(-1)} disabled={value <= min} aria-label={`Decrease ${label}`}>−</button>}
      <input
        type="text" inputMode="numeric" value={draft ?? String(value)} aria-label={label}
        onChange={e => setDraft(e.target.value.replace(/[^0-9]/g, ''))}
        onFocus={e => e.target.select()} onBlur={commit}
        onKeyDown={e => {
          if (e.key === 'Enter') e.currentTarget.blur()
          else if (e.key === 'Escape') { cancelled.current = true; e.currentTarget.blur() }
          else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && draft === null) { e.preventDefault(); nudge(e.key === 'ArrowUp' ? 1 : -1) }
        }}
      />
      {stepper && <button type="button" onClick={() => nudge(1)} disabled={value >= max} aria-label={`Increase ${label}`}>+</button>}
    </span>
  )
}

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
