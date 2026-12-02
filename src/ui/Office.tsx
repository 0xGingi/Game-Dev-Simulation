// The office, drawn as a native 384x216 pixel-art scene. Every coordinate is an integer scene pixel.
import { useRef, useState, type ReactNode } from 'react'
import { OFFICES, PERK_BY_ID } from '../sim/data'
import { OFFICE_H as H, OFFICE_W as W, PERK_RADIUS, WALL, deskPos, moveDesk, movePerk, perkPos, seatingBonus } from '../sim/layout'
import { projectOf } from '../sim/staff'
import type { Employee, Point, State } from '../sim/types'
import { act } from '../store'
import { Icon, type IconName } from './icons'
import { PAL, shade } from './palette'
import { Sprite } from './pixel'

const K = PAL.k
/** A solid pixel rectangle. */
const px = (x: number, y: number, w: number, h: number, fill: string, key?: string | number) =>
  <rect key={key} x={x} y={y} width={w} height={h} fill={fill} />

// ---------- sprites ----------
const PERSON_A = [
  '...HHHHHH...', '..HHHHHHHH..', '..HSSSSSSH..', '..SkSSSSkS..', '..SSSSSSSS..', '...SSssSS...', '....SSSS....',
  '..TTTTTTTT..', '.TTTTTTTTTT.', 'TTUTTTTTTUTT', 'TTUTTTTTTUTT', 'SSUTTTTTTUSS', 'SS.TTTTTT.SS',
]
const PERSON_B = [
  ...PERSON_A.slice(0, 9), 'TTUTTTTTTUTT', 'SSUTTTTTTUSS', 'SS.TTTTTT.SS', '...TTTTTT...',
]
const PLANT = [
  '...l..l.....', '..lLl.lL.l..', '.lLLllLl.lL.', '..lLLlLLlL..', '.lLlLLLlLLl.', '..lLLlLLL...', '....LLL.....',
  '..kkkkkkkk..', '..knnnnnnk..', '...knnnnk...', '...knnnnk...', '...kNNNNk...', '....kkkk....',
]
const STAR5 = ['..y..', '.yyy.', 'yyyyy', '.yyy.', '.y.y.']
const CLOUD = ['..ww....', '.wwwww..', 'wwwwwwww']

// ---------- room styles per office tier ----------
const ROOM = [
  { wall: '#8a8c96', wall2: '#777985', floor: '#9b9790', floor2: '#8d8982', floorKind: 'concrete' },
  { wall: '#7fb0a8', wall2: '#6f9f97', floor: '#c59a68', floor2: '#b18657', floorKind: 'planks' },
  { wall: '#7d8fd0', wall2: '#6c7ec0', floor: '#a7536b', floor2: '#97475e', floorKind: 'carpet' },
  { wall: '#88b07a', wall2: '#779f69', floor: '#d9d3c4', floor2: '#c3bcab', floorKind: 'tiles' },
  { wall: '#4b5170', wall2: '#40465f', floor: '#b7c1cf', floor2: '#a2adbd', floorKind: 'tiles' },
] as const

function Patterns({ tier }: { tier: number }) {
  const r = ROOM[tier]
  return (
    <defs>
      <pattern id={`wall-${tier}`} width={16} height={8} patternUnits="userSpaceOnUse">
        {px(0, 0, 16, 8, r.wall)}
        {tier === 0 ? <>{px(0, 7, 16, 1, r.wall2)}{px(0, 3, 16, 1, r.wall2)}{px(4, 0, 1, 3, r.wall2)}{px(12, 4, 1, 3, r.wall2)}</>
          : <>{px(0, 0, 2, 8, r.wall2)}{px(8, 0, 1, 8, r.wall2)}</>}
      </pattern>
      <pattern id={`floor-${tier}`} width={32} height={16} patternUnits="userSpaceOnUse">
        {px(0, 0, 32, 16, r.floor)}
        {r.floorKind === 'planks' && <>{px(0, 7, 32, 1, r.floor2)}{px(0, 15, 32, 1, r.floor2)}{px(10, 0, 1, 7, r.floor2)}{px(26, 8, 1, 7, r.floor2)}</>}
        {r.floorKind === 'tiles' && <>{px(0, 0, 16, 8, r.floor2)}{px(16, 8, 16, 8, r.floor2)}</>}
        {r.floorKind === 'carpet' && <>{px(3, 3, 1, 1, r.floor2)}{px(19, 11, 1, 1, r.floor2)}{px(11, 13, 1, 1, r.floor2)}{px(27, 5, 1, 1, r.floor2)}</>}
        {r.floorKind === 'concrete' && <>{px(5, 4, 2, 1, r.floor2)}{px(21, 12, 3, 1, r.floor2)}{px(14, 9, 1, 1, r.floor2)}</>}
      </pattern>
    </defs>
  )
}

// ---------- furniture & perks (origin: bottom-center, drawn upward) ----------
function PerkArt({ id }: { id: string }): ReactNode {
  switch (id) {
    case 'coffee': return <>{px(-8, -10, 16, 10, '#8a5a3c')}{px(-8, -10, 16, 2, '#a5683c')}{px(-5, -24, 10, 14, '#3e2a24')}{px(-4, -22, 8, 4, '#5a3d33')}{px(2, -17, 1, 1, PAL.r, 'l')}{px(-2, -14, 4, 3, PAL.w)}{px(-8, -1, 16, 1, K)}</>
    case 'arcade': return <>{px(-7, -32, 14, 32, PAL.P)}{px(-7, -32, 14, 4, PAL.y)}{px(-5, -26, 10, 9, K)}{px(-4, -25, 8, 7, PAL.c)}<rect x={-4} y={-25} width={8} height={2} fill="#bff4fb" className="px-glow" />{px(-8, -16, 16, 3, PAL.d)}{px(-5, -15, 1, 1, PAL.r)}{px(-2, -15, 1, 1, PAL.y)}{px(1, -15, 1, 1, PAL.l)}{px(-6, -12, 12, 12, PAL.p)}</>
    case 'library': return <>{px(-12, -30, 24, 30, PAL.N)}{px(-11, -29, 22, 28, PAL.n)}
      {[0, 1, 2].map(row => [0, 1, 2, 3, 4, 5, 6].map(b => px(-10 + b * 3, -27 + row * 9, 2, 7, [PAL.r, PAL.b, PAL.y, PAL.l, PAL.p, PAL.c, PAL.o][(b + row * 2) % 7], `${row}-${b}`)))}
      {px(-11, -20, 22, 1, PAL.N)}{px(-11, -11, 22, 1, PAL.N)}</>
    case 'kitchen': return <>{px(-12, -30, 10, 30, PAL.g)}{px(-12, -30, 10, 1, PAL.w)}{px(-12, -19, 10, 1, PAL.G)}{px(-4, -27, 1, 5, PAL.d)}{px(-1, -12, 13, 12, '#8a5a3c')}{px(-1, -13, 13, 2, '#d8d0c0')}{px(2, -15, 3, 2, PAL.d)}{px(7, -15, 3, 2, PAL.d)}{px(3, -16, 1, 1, PAL.o)}</>
    case 'gym': return <>{px(-12, -6, 24, 3, PAL.d)}{px(-10, -3, 2, 3, K)}{px(8, -3, 2, 3, K)}{px(-11, -20, 2, 14, PAL.G)}{px(9, -20, 2, 14, PAL.G)}{px(-12, -18, 24, 1, PAL.g)}{px(-13, -21, 3, 6, K)}{px(10, -21, 3, 6, K)}</>
    case 'lounge': return <>{px(-13, -12, 26, 6, '#2f9e8f')}{px(-13, -7, 26, 7, '#23807a')}{px(-15, -10, 3, 10, '#1d6b66')}{px(12, -10, 3, 10, '#1d6b66')}{px(-9, -10, 6, 3, PAL.t)}{px(-15, -1, 30, 1, K)}</>
    case 'qalab': return <>{px(-12, -11, 24, 2, PAL.G)}{px(-11, -9, 2, 9, PAL.d)}{px(9, -9, 2, 9, PAL.d)}{px(-7, -26, 14, 14, K)}{px(-6, -25, 12, 12, '#263238')}<Icon name="bug" size={12} x={-6} y={-25} /></>
    case 'mocap': return <>{px(-13, -34, 26, 2, PAL.d)}{px(-13, -34, 2, 34, PAL.d)}{px(11, -34, 2, 34, PAL.d)}{px(-2, -26, 4, 4, PAL.G)}{px(-3, -22, 6, 10, PAL.G)}{px(-3, -12, 2, 12, PAL.G)}{px(1, -12, 2, 12, PAL.G)}
      {[[-1, -25], [-3, -19], [2, -19], [-3, -5], [2, -5]].map(([x, y], i) => <rect key={i} x={x} y={y} width={1} height={1} fill="#76ff03" className="px-led" />)}</>
    default: return null
  }
}

// ---------- people ----------
function activityIcon(s: State, e: Employee): IconName {
  if (e.away) return ({ vacation: 'beach', training: 'book', conference: 'mic', strike: 'fire' } as const)[e.away.kind]
  if (e.assignment.startsWith('dev:')) {
    const p = projectOf(s, e)
    return !p ? 'sleep' : p.crunch ? 'fire' : p.contract ? 'briefcase' : p.phase === 'polish' ? 'bug' : 'idea'
  }
  if (e.assignment === 'research') return 'flask'
  if (e.assignment === 'contract') return 'briefcase'
  if (e.assignment.startsWith('live:')) return 'globe'
  if (e.assignment.startsWith('support:')) return 'toolbox'
  return 'sleep'
}

/** Pixel speech bubble (14x14 + tail) holding a 12px icon. */
function Bubble({ x, y, icon }: { x: number; y: number; icon: IconName }) {
  return (
    <g className="px-bubble">
      {px(x + 1, y, 12, 14, K)}{px(x, y + 1, 14, 12, K)}{px(x + 1, y + 1, 12, 12, PAL.w)}
      {px(x + 2, y + 14, 2, 1, K)}{px(x + 2, y + 15, 1, 1, K)}
      <Icon name={icon} size={12} x={x + 1} y={y + 1} />
    </g>
  )
}

function Desk({ s, e, x, y, onSelect }: { s: State; e?: Employee; x: number; y: number; onSelect: (id: number) => void }) {
  const icon = e ? activityIcon(s, e) : null
  const busy = !!e && !e.away && icon !== 'sleep'
  const pal = e && { S: e.look.skin, s: shade(e.look.skin, 0.82), H: e.look.hair, T: e.look.shirt, U: shade(e.look.shirt, 0.7) }
  return (
    <g className={e ? 'desk has-emp' : 'desk'} onClick={() => e && onSelect(e.id)}>
      {e && <title>{`${e.name} — ${e.away ? e.away.kind : e.assignment}`}</title>}
      {/* chair */}
      {px(x - 8, y - 15, 16, 13, K)}{px(x - 7, y - 14, 14, 12, '#4a4466')}{px(x - 7, y - 14, 14, 2, '#5d567e')}
      {e && !e.away && pal && (
        busy
          ? <><g className="px-frame-a"><Sprite rows={PERSON_A} x={x - 6} y={y - 12} pal={pal} /></g><g className="px-frame-b"><Sprite rows={PERSON_B} x={x - 6} y={y - 12} pal={pal} /></g></>
          : <Sprite rows={PERSON_A} x={x - 6} y={y - 12} pal={pal} />
      )}
      {/* desk */}
      {px(x - 17, y - 1, 34, 5, K)}{px(x - 16, y, 32, 3, '#c79a5c')}{px(x - 16, y, 32, 1, '#ddb57a')}
      {px(x - 16, y + 3, 32, 4, '#8f6738')}{px(x - 16, y + 7, 32, 1, K)}
      {px(x - 15, y + 8, 2, 4, '#6b4a26')}{px(x + 13, y + 8, 2, 4, '#6b4a26')}
      {/* monitor back, keyboard, mug */}
      {px(x - 16, y - 10, 12, 10, K)}{px(x - 15, y - 9, 10, 8, '#3b3a55')}
      <rect x={x - 15} y={y - 9} width={10} height={1} fill={busy ? PAL.c : '#55546e'} className={busy ? 'px-glow' : undefined} />
      {px(x - 11, y - 1, 2, 1, K)}
      {px(x - 2, y + 1, 9, 1, PAL.g)}
      {px(x + 10, y - 3, 3, 3, PAL.w)}{px(x + 13, y - 2, 1, 1, PAL.w)}
      {e && icon && <Bubble x={e.away ? x - 7 : x + 5} y={e.away ? y - 16 : y - 31} icon={icon} />}
      {e && <text x={x} y={y + 18} textAnchor="middle" className="px-name">{e.name.split(' ')[0]}</text>}
    </g>
  )
}

// ---------- room furniture ----------
function Window({ x, y }: { x: number; y: number }) {
  return (
    <g>
      {px(x, y, 44, 36, K)}{px(x + 1, y + 1, 42, 34, PAL.w)}{px(x + 3, y + 3, 38, 30, '#8fd3f4')}{px(x + 3, y + 23, 38, 10, '#b5e3f8')}
      <Sprite rows={CLOUD} x={x + 7} y={y + 8} /><Sprite rows={CLOUD} x={x + 26} y={y + 15} />
      {px(x + 21, y + 1, 2, 34, PAL.w)}{px(x - 2, y + 35, 48, 3, '#d8d0c0')}{px(x - 2, y + 38, 48, 1, K)}
    </g>
  )
}

function Poster({ x, y, letter, score, hue }: { x: number; y: number; letter: string; score: number; hue: number }) {
  return (
    <g>
      <title>{`${score.toFixed(1)}`}</title>
      {px(x, y, 24, 32, K)}{px(x + 1, y + 1, 22, 30, PAL.w)}{px(x + 3, y + 3, 18, 17, `hsl(${hue} 55% 55%)`)}
      <text x={x + 12} y={y + 16} textAnchor="middle" className="px-poster">{letter}</text>
      <Sprite rows={STAR5} x={x + 3} y={y + 23} />
      <text x={x + 15} y={y + 28} textAnchor="middle" className="px-tiny">{score.toFixed(1)}</text>
    </g>
  )
}

type Drag = { kind: 'desk' | 'perk'; key: number | string; p: Point; off: Point }

export function Office({ s, onSelect, editing = false }: { s: State; onSelect: (id: number) => void; editing?: boolean }) {
  const o = OFFICES[s.officeTier]
  const tier = s.officeTier
  const garage = tier === 0
  const top = [...s.games].sort((a, b) => b.score - a.score).slice(0, 3)
  const trophies = s.awards.filter(a => a.mine).length
  const mmoOnline = s.games.filter(g => g.mmo?.online).length
  const svgRef = useRef<SVGSVGElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)

  const toScene = (ev: React.PointerEvent): Point => {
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
    const m = toScene(ev)
    setDrag({ kind, key, p: at, off: { x: at.x - m.x, y: at.y - m.y } })
  }
  const onMove = (ev: React.PointerEvent) => {
    if (!drag) return
    const m = toScene(ev)
    setDrag({ ...drag, p: { x: Math.round(m.x + drag.off.x), y: Math.round(m.y + drag.off.y) } })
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
    ...Array.from({ length: o.cap }, (_, i) => {
      const p = deskAt(i)
      return { y: p.y, node: (
        <g key={`d${i}`} onPointerDown={startDrag('desk', i, p)} className={editing ? 'draggable' : ''}>
          <Desk s={s} e={s.employees[i]} x={p.x} y={p.y} onSelect={id => !editing && onSelect(id)} />
          {editing && s.employees[i] && (() => {
            const b = seatingBonus(s, s.employees[i])
            const total = Math.round((b.perks + b.team) * 100)
            return <text x={p.x} y={p.y + 26} textAnchor="middle" className="px-bonus">{total ? `+${total}%` : '±0%'}</text>
          })()}
        </g>
      ) }
    }),
    ...s.perks.map(id => {
      const p = perkAt(id)
      return { y: p.y - 6, node: (
        <g key={id} transform={`translate(${p.x} ${p.y})`} onPointerDown={startDrag('perk', id, p)} className={editing ? 'draggable' : ''}>
          <title>{PERK_BY_ID[id]?.name}</title>
          <PerkArt id={id} />
        </g>
      ) }
    }),
  ].sort((a, b) => a.y - b.y)

  return (
    <svg ref={svgRef} className={`office ${editing ? 'editing' : ''}`} viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges"
      role="img" aria-label={`${o.name} with ${s.employees.length} staff`} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => setDrag(null)}>
      <Patterns tier={tier} />
      <rect width={W} height={WALL} fill={`url(#wall-${tier})`} />
      <rect y={WALL} width={W} height={H - WALL} fill={`url(#floor-${tier})`} />
      {px(0, WALL - 4, W, 3, shade(ROOM[tier].wall, 0.6))}{px(0, WALL - 4, W, 1, shade(ROOM[tier].wall, 0.9))}{px(0, WALL - 1, W, 1, K)}

      {garage ? (
        <g>
          {px(232, 10, 132, 74, K)}{px(233, 11, 130, 73, '#b9bcc4')}
          {Array.from({ length: 9 }, (_, i) => px(233, 18 + i * 8, 130, 1, '#8f939d', i))}
          {px(16, 34, 52, 3, PAL.N)}{px(20, 22, 9, 12, PAL.r)}{px(31, 26, 14, 8, PAL.b)}{px(48, 24, 8, 10, PAL.y)}{px(16, 56, 52, 3, PAL.N)}{px(22, 46, 18, 10, PAL.l)}
        </g>
      ) : (
        <g><Window x={16} y={12} /><Window x={70} y={12} /></g>
      )}

      {top.map((g, i) => <Poster key={g.id} x={(garage ? 96 : 130) + i * 30} y={12} letter={g.name.slice(0, 1).toUpperCase()} score={g.score} hue={(g.id * 67) % 360} />)}

      {trophies > 0 && (
        <g>
          {px(14, 66, Math.min(10, trophies) * 13 + 4, 2, PAL.N)}{px(14, 68, Math.min(10, trophies) * 13 + 4, 1, K)}
          {Array.from({ length: Math.min(10, trophies) }, (_, i) => <Icon key={i} name="trophy" size={12} x={16 + i * 13} y={54} />)}
        </g>
      )}

      {s.projects.length > 0 && !garage && (
        <g>
          {px(254, 10, 84, 52, K)}{px(255, 11, 82, 50, PAL.w)}{px(255, 61, 82, 2, PAL.G)}
          {s.projects.slice(0, 4).map((p, i) => (
            <g key={p.id}>
              <text x={259} y={20 + i * 12} className="px-board">{p.name.slice(0, 18)}</text>
              {px(259, 22 + i * 12, 74, 3, PAL.g, `b${i}`)}
              {px(259, 22 + i * 12, Math.round(74 * p.progress), 3, p.contract ? PAL.o : p.phase === 'polish' ? PAL.b : PAL.l, `f${i}`)}
            </g>
          ))}
        </g>
      )}

      {mmoOnline > 0 && (
        <g>
          {px(350, 22, 24, 70, K)}{px(351, 23, 22, 68, '#263238')}
          {Array.from({ length: Math.min(8, 3 + mmoOnline * 2) }, (_, i) => (
            <g key={i}>
              {px(353, 25 + i * 8, 18, 6, '#37474f')}
              <rect x={355} y={27 + i * 8} width={2} height={2} fill="#69f0ae" className="px-led" style={{ animationDelay: `${(i * 0.37) % 1}s` }} />
              <rect x={359} y={27 + i * 8} width={2} height={2} fill="#ffd740" className="px-led" style={{ animationDelay: `${(i * 0.61) % 1}s` }} />
            </g>
          ))}
        </g>
      )}

      <Sprite rows={PLANT} x={4} y={H - 15} />
      <text x={W - 6} y={H - 5} textAnchor="end" className="px-room">{o.name}</text>

      {editing && s.perks.map(id => (
        <circle key={`r-${id}`} cx={perkAt(id).x} cy={perkAt(id).y - 8} r={PERK_RADIUS} className="perk-radius" />
      ))}
      {items.map(it => it.node)}
    </svg>
  )
}
