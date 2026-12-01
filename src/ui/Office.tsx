import { useRef, useState } from 'react'
import { OFFICES, PERK_BY_ID } from '../sim/data'
import { OFFICE_H as H, OFFICE_W as W, PERK_RADIUS, WALL, deskPos, deskScale, moveDesk, movePerk, perkPos, seatingBonus } from '../sim/layout'
import { projectOf } from '../sim/staff'
import type { Employee, Point, State } from '../sim/types'
import { act } from '../store'

function bubble(s: State, e: Employee) {
  if (e.away) return { vacation: '🏖️', training: '📚', conference: '🎤' }[e.away.kind]
  if (e.assignment.startsWith('dev:')) {
    const p = projectOf(s, e)
    return !p ? '💤' : p.crunch ? '🔥' : p.contract ? '💼' : p.phase === 'polish' ? '🐞' : '💡'
  }
  if (e.assignment === 'research') return '🔬'
  if (e.assignment === 'contract') return '💼'
  if (e.assignment.startsWith('live:')) return '🌐'
  if (e.assignment.startsWith('support:')) return '🧰'
  return '💤'
}

function Desk({ s, e, x, y, k, onSelect }: { s: State; e?: Employee; x: number; y: number; k: number; onSelect: (id: number) => void }) {
  const busy = e && !e.away && bubble(s, e) !== '💤'
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`} className={e ? 'desk has-emp' : 'desk'} onClick={() => e && onSelect(e.id)}>
      {e && <title>{`${e.name} — ${e.away ? e.away.kind : e.assignment}`}</title>}
      {/* chair */}
      <rect x={-22} y={-70} width={44} height={50} rx={10} fill="#3d3d55" />
      {e && !e.away && (
        <g className={busy ? 'worker working' : 'worker'}>
          <rect x={-20} y={-48} width={40} height={42} rx={14} fill={e.look.shirt} />
          <circle cx={0} cy={-62} r={17} fill={e.look.skin} />
          <path d="M -17 -64 A 17 17 0 0 1 17 -64 Q 10 -74 -2 -72 Q -12 -71 -17 -64 Z" fill={e.look.hair} />
          <circle cx={-6} cy={-60} r={2} fill="#222" />
          <circle cx={6} cy={-60} r={2} fill="#222" />
          <g className="arms">
            <rect x={-26} y={-30} width={12} height={22} rx={6} fill={e.look.shirt} />
            <rect x={14} y={-30} width={12} height={22} rx={6} fill={e.look.shirt} />
          </g>
        </g>
      )}
      {/* desk */}
      <rect x={-60} y={-12} width={120} height={14} rx={3} fill="#c8a165" />
      <rect x={-60} y={2} width={120} height={8} fill="#a7834c" />
      <rect x={-55} y={10} width={8} height={34} fill="#8a6a3c" />
      <rect x={47} y={10} width={8} height={34} fill="#8a6a3c" />
      {/* monitor (back faces us), keyboard, mug */}
      <rect x={-56} y={-50} width={36} height={30} rx={3} fill="#2b2b3a" />
      <rect x={-41} y={-20} width={6} height={9} fill="#2b2b3a" />
      <rect x={-56} y={-50} width={36} height={3} fill={busy ? '#7fdbff' : '#555'} className={busy ? 'glow' : ''} />
      <rect x={-12} y={-16} width={30} height={5} rx={2} fill="#ddd" />
      <rect x={34} y={-24} width={9} height={11} rx={2} fill="#fff" />
      {e && (
        <g className={e.away ? 'bubble away' : 'bubble'}>
          <circle cx={e.away ? 0 : 26} cy={e.away ? -50 : -90} r={15} fill="#fff" stroke="#0002" />
          <text x={e.away ? 0 : 26} y={e.away ? -45 : -85} textAnchor="middle" fontSize={16}>{bubble(s, e)}</text>
        </g>
      )}
      {e && <text y={36} textAnchor="middle" className="nametag">{e.name.split(' ')[0]}</text>}
    </g>
  )
}

/** Office perk furniture. Origin is the bottom-left of a ~60px wide footprint; drawings go upward. */
function PerkArt({ id }: { id: string }) {
  switch (id) {
    case 'coffee': return (
      <g><rect x={12} y={-50} width={34} height={50} rx={4} fill="#3e2723" /><rect x={18} y={-44} width={22} height={12} rx={2} fill="#795548" />
        <circle cx={40} cy={-26} r={3} fill="#ff5252" className="led" /><rect x={22} y={-14} width={12} height={10} rx={2} fill="#fff" /></g>)
    case 'arcade': return (
      <g><path d="M 12 0 L 12 -80 L 50 -80 L 50 0 Z" fill="#6a1b9a" /><rect x={16} y={-72} width={30} height={24} fill="#80deea" className="glow" />
        <rect x={14} y={-44} width={34} height={8} fill="#4a148c" /><circle cx={24} cy={-40} r={3} fill="#ffeb3b" /><circle cx={36} cy={-40} r={3} fill="#f44336" /></g>)
    case 'library': return (
      <g><rect x={2} y={-78} width={60} height={78} fill="#6d4c41" />
        {[0, 1, 2].map(r => <g key={r}>{[0, 1, 2, 3, 4, 5].map(b => <rect key={b} x={6 + b * 9} y={-72 + r * 25} width={7} height={20} fill={['#e57373', '#64b5f6', '#ffd54f', '#81c784', '#ba68c8', '#4db6ac'][(b + r) % 6]} />)}</g>)}</g>)
    case 'kitchen': return (
      <g><rect x={0} y={-74} width={24} height={74} rx={3} fill="#eceff1" stroke="#b0bec5" /><rect x={20} y={-60} width={2} height={14} fill="#90a4ae" />
        <rect x={26} y={-34} width={38} height={34} fill="#8d6e63" /><rect x={26} y={-38} width={38} height={5} fill="#d7ccc8" /><circle cx={45} cy={-44} r={6} fill="#ff7043" /></g>)
    case 'gym': return (
      <g><rect x={4} y={-22} width={56} height={8} rx={3} fill="#455a64" /><rect x={12} y={-14} width={4} height={14} fill="#37474f" /><rect x={48} y={-14} width={4} height={14} fill="#37474f" />
        <rect x={10} y={-46} width={44} height={4} fill="#9e9e9e" /><rect x={4} y={-54} width={8} height={20} rx={2} fill="#212121" /><rect x={52} y={-54} width={8} height={20} rx={2} fill="#212121" /></g>)
    case 'lounge': return (
      <g><rect x={0} y={-34} width={64} height={24} rx={10} fill="#26a69a" /><rect x={0} y={-20} width={64} height={20} rx={6} fill="#00897b" />
        <rect x={8} y={-30} width={16} height={10} rx={4} fill="#ffcc80" /></g>)
    case 'qalab': return (
      <g><rect x={2} y={-28} width={60} height={6} fill="#78909c" /><rect x={8} y={-22} width={4} height={22} fill="#607d8b" /><rect x={52} y={-22} width={4} height={22} fill="#607d8b" />
        <rect x={18} y={-56} width={28} height={24} rx={2} fill="#263238" /><text x={32} y={-38} textAnchor="middle" fontSize={14}>🐞</text></g>)
    case 'mocap': return (
      <g><rect x={2} y={-84} width={60} height={4} fill="#424242" /><rect x={2} y={-84} width={4} height={84} fill="#424242" /><rect x={58} y={-84} width={4} height={84} fill="#424242" />
        <circle cx={32} cy={-62} r={8} fill="#616161" /><rect x={25} y={-52} width={14} height={28} rx={5} fill="#616161" /><rect x={25} y={-24} width={5} height={24} fill="#616161" /><rect x={34} y={-24} width={5} height={24} fill="#616161" />
        {[[32, -66], [26, -46], [38, -46], [28, -14], [36, -14]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2} fill="#76ff03" className="led" />)}</g>)
    default: return null
  }
}

type Drag = { kind: 'desk' | 'perk'; key: number | string; p: Point; off: Point }

export function Office({ s, onSelect, editing = false }: { s: State; onSelect: (id: number) => void; editing?: boolean }) {
  const o = OFFICES[s.officeTier]
  const k = deskScale(s)
  const top = [...s.games].sort((a, b) => b.score - a.score).slice(0, 3)
  const trophies = s.awards.filter(a => a.mine).length
  const mmoOnline = s.games.filter(g => g.mmo?.online).length
  const garage = s.officeTier === 0
  const svgRef = useRef<SVGSVGElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)

  const toSvg = (ev: React.PointerEvent): Point => {
    const svg = svgRef.current!
    const pt = svg.createSVGPoint()
    pt.x = ev.clientX
    pt.y = ev.clientY
    const r = pt.matrixTransform(svg.getScreenCTM()!.inverse())
    return { x: r.x, y: r.y }
  }
  const startDrag = (kind: Drag['kind'], key: number | string, at: Point) => (ev: React.PointerEvent) => {
    if (!editing) return
    ev.stopPropagation()
    svgRef.current?.setPointerCapture(ev.pointerId)
    const m = toSvg(ev)
    setDrag({ kind, key, p: at, off: { x: at.x - m.x, y: at.y - m.y } })
  }
  const onMove = (ev: React.PointerEvent) => {
    if (!drag) return
    const m = toSvg(ev)
    setDrag({ ...drag, p: { x: m.x + drag.off.x, y: m.y + drag.off.y } })
  }
  const onUp = () => {
    if (!drag) return
    const d = drag
    act(st => (d.kind === 'desk' ? moveDesk(st, d.key as number, d.p) : movePerk(st, d.key as string, d.p)))
    setDrag(null)
  }
  const deskAt = (i: number) => (drag?.kind === 'desk' && drag.key === i ? drag.p : deskPos(s, i))
  const perkAt = (id: string) => (drag?.kind === 'perk' && drag.key === id ? drag.p : perkPos(s, id))

  // Painter's order: things lower on the floor are drawn on top.
  const items = [
    ...Array.from({ length: o.cap }, (_, i) => ({ y: deskAt(i).y, key: `d${i}`, node: (
      <g key={`d${i}`} onPointerDown={startDrag('desk', i, deskAt(i))} className={editing ? 'draggable' : ''}>
        <Desk s={s} e={s.employees[i]} x={deskAt(i).x} y={deskAt(i).y} k={k} onSelect={id => !editing && onSelect(id)} />
        {editing && s.employees[i] && (() => {
          const b = seatingBonus(s, s.employees[i])
          const total = Math.round((b.perks + b.team) * 100)
          return <text x={deskAt(i).x} y={deskAt(i).y + 58 * k} textAnchor="middle" className="seat-bonus">{total ? `+${total}%` : '±0%'}</text>
        })()}
      </g>
    ) })),
    ...s.perks.map(id => ({ y: perkAt(id).y, key: id, node: (
      <g key={id} transform={`translate(${perkAt(id).x - 32} ${perkAt(id).y})`} onPointerDown={startDrag('perk', id, perkAt(id))} className={editing ? 'draggable' : ''}>
        <title>{PERK_BY_ID[id]?.name}</title>
        <PerkArt id={id} />
      </g>
    ) })),
  ].sort((a, b) => a.y - b.y)

  return (
    <svg ref={svgRef} className={`office ${editing ? 'editing' : ''}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${o.name} with ${s.employees.length} staff`}
      onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => setDrag(null)}>
      <rect width={W} height={WALL} fill={o.wall} />
      <rect y={WALL} width={W} height={H - WALL} fill={o.floor} />
      {Array.from({ length: 12 }, (_, i) => <line key={i} x1={i * 80} y1={WALL} x2={i * 80 - 120} y2={H} stroke="#0000000d" strokeWidth={2} />)}
      <rect y={WALL - 10} width={W} height={10} fill="#00000022" />

      {garage ? (
        <g>
          <rect x={560} y={30} width={340} height={180} fill="#b0bec5" />
          {Array.from({ length: 7 }, (_, i) => <rect key={i} x={560} y={30 + i * 26} width={340} height={3} fill="#90a4ae" />)}
          <rect x={60} y={60} width={130} height={10} fill="#6d4c41" />
          <rect x={70} y={36} width={22} height={24} fill="#e57373" /><rect x={100} y={44} width={30} height={16} fill="#64b5f6" />
          <rect x={140} y={40} width={16} height={20} fill="#ffd54f" />
        </g>
      ) : (
        <g>
          {[0, 1].map(i => (
            <g key={i} transform={`translate(${60 + i * 180} 40)`}>
              <rect width={140} height={100} rx={4} fill="#bfe6ff" stroke="#fff" strokeWidth={6} />
              <circle cx={30} cy={30} r={12} fill="#fff8" /><circle cx={45} cy={28} r={16} fill="#fff8" />
              <line x1={70} y1={0} x2={70} y2={100} stroke="#fff" strokeWidth={4} />
            </g>
          ))}
        </g>
      )}

      {top.map((g, i) => (
        <g key={g.id} transform={`translate(${garage ? 230 + i * 100 : 420 + i * 100} 40)`}>
          <title>{`${g.name} — ${g.score.toFixed(1)}`}</title>
          <rect width={80} height={104} rx={3} fill="#fff" stroke="#333" strokeWidth={3} />
          <rect x={6} y={6} width={68} height={70} fill={`hsl(${(g.id * 67) % 360} 60% 60%)`} />
          <text x={40} y={50} textAnchor="middle" fontSize={30} fill="#fff" fontWeight={700}>{g.name.slice(0, 1).toUpperCase()}</text>
          <text x={40} y={95} textAnchor="middle" fontSize={13} fontWeight={700}>★ {g.score.toFixed(1)}</text>
        </g>
      ))}

      {trophies > 0 && (
        <g transform="translate(40 160)">
          <rect width={Math.min(10, trophies) * 26 + 10} height={8} fill="#6d4c41" />
          {Array.from({ length: Math.min(10, trophies) }, (_, i) => <text key={i} x={6 + i * 26} y={-2} fontSize={22}>🏆</text>)}
        </g>
      )}

      {s.projects.length > 0 && !garage && (
        <g transform="translate(705 40)">
          <rect width={170} height={110} rx={4} fill="#fafafa" stroke="#bbb" strokeWidth={4} />
          {s.projects.slice(0, 4).map((p, i) => (
            <g key={p.id} transform={`translate(10 ${10 + i * 24})`}>
              <text y={10} fontSize={11} fontWeight={700} fill="#333">{p.name.slice(0, 22)}</text>
              <rect y={14} width={150} height={6} rx={3} fill="#ddd" />
              <rect y={14} width={150 * p.progress} height={6} rx={3} fill={p.contract ? '#f0a83a' : p.phase === 'polish' ? '#5b7cfa' : '#4caf50'} />
            </g>
          ))}
        </g>
      )}

      {mmoOnline > 0 && (
        <g transform={`translate(${W - 70} ${WALL - 150})`}>
          <rect width={50} height={200} rx={4} fill="#263238" />
          {Array.from({ length: Math.min(9, 3 + mmoOnline * 2) }, (_, i) => (
            <g key={i}>
              <rect x={6} y={10 + i * 20} width={38} height={14} fill="#37474f" />
              <circle cx={14} cy={17 + i * 20} r={2.5} fill="#69f0ae" className="led" style={{ animationDelay: `${(i * 0.37) % 1}s` }} />
              <circle cx={22} cy={17 + i * 20} r={2.5} fill="#ffd740" className="led" style={{ animationDelay: `${(i * 0.61) % 1}s` }} />
            </g>
          ))}
        </g>
      )}

      <text x={W - 20} y={H - 14} textAnchor="end" className="office-name">{o.name}</text>
      <g transform={`translate(30 ${H - 70})`}>
        <rect x={-14} y={30} width={28} height={26} rx={4} fill="#a1665e" />
        <circle cy={18} r={18} fill="#4caf50" /><circle cx={-12} cy={6} r={12} fill="#66bb6a" /><circle cx={12} cy={4} r={13} fill="#43a047" />
      </g>

      {editing && s.perks.map(id => (
        <circle key={`r-${id}`} cx={perkAt(id).x} cy={perkAt(id).y - 20} r={PERK_RADIUS} className="perk-radius" />
      ))}
      {items.map(it => it.node)}
    </svg>
  )
}
