import { useMemo } from 'react'

const COLORS = ['#f1c232', '#5b7cfa', '#3fb37f', '#d65db1', '#e5534b', '#45b39d']

/** Pure-CSS confetti burst. Remount (change `key`) to fire again. Hidden under reduced motion. */
export function Confetti({ pieces = 70 }: { pieces?: number }) {
  const bits = useMemo(() => Array.from({ length: pieces }, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.6,
    dur: 1.8 + Math.random() * 1.4,
    rot: Math.random() * 720 - 360,
    drift: Math.random() * 160 - 80,
    color: COLORS[i % COLORS.length],
    w: 6 + Math.random() * 6,
  })), [pieces])
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <span key={i} style={{
          left: `${b.left}%`, width: Math.round(b.w), height: Math.round(b.w), background: b.color, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`,
          '--rot': `${b.rot}deg`, '--drift': `${b.drift}px`,
        } as React.CSSProperties} />
      ))}
    </div>
  )
}
