import { useEffect, useRef, useState } from 'react'
import { AREAS, ENGINE_COMPONENTS, GAME_FEATURES, GENRE_BY_ID, MARKETING, SIZE_BY_ID, TOPIC_BY_ID, type Area, type SizeId } from '../sim/data'
import * as E from '../sim/engine'
import type { ContractOffer, Employee, MmoModel, Project, State } from '../sim/types'
import { act } from '../store'
import { Bar } from './bits'
import { money, num, pct } from './format'
import { Icon } from './icons'
import { ask } from './ask'
import { Select } from './Select'
import { isMobile } from './useMobile'

export interface Preset { kind: 'sequel' | 'remaster'; ref: number }

const AREA_LABEL: Record<Area, string> = { gameplay: 'Gameplay', story: 'Story', world: 'World', graphics: 'Graphics', audio: 'Audio', tech: 'Tech / AI' }
const comboWord = (topic: string, genre: string) => (E.comboFit(topic, genre) === 1 ? 'Great' : E.comboFit(topic, genre) > 0.5 ? 'Okay' : 'Poor')
const hintOf = (parts: (string | false)[]) => parts.filter(Boolean).join(' · ') || undefined
const even = () => Object.fromEntries(AREAS.map(a => [a, 50])) as Record<Area, number>
/** Slider values that exactly match what a genre's players want (100% focus fit). */
const idealAlloc = (genre: string) => Object.fromEntries(AREAS.map(a => [a, GENRE_BY_ID[genre].ideal[a] * 100])) as Record<Area, number>

function FocusSliders({ alloc, onChange }: { alloc: Record<Area, number>; onChange: (a: Record<Area, number>) => void }) {
  const total = AREAS.reduce((s, a) => s + alloc[a], 0) || 1
  return (
    <div className="sliders">
      {AREAS.map(a => (
        <label key={a} className="slider">
          <span>{AREA_LABEL[a]}</span>
          <input type="range" min={0} max={100} value={Math.round(alloc[a])} onChange={e => onChange({ ...alloc, [a]: +e.target.value })} />
          <b>{pct(alloc[a] / total)}</b>
        </label>
      ))}
    </div>
  )
}

function assignmentLabel(s: State, e: Employee) {
  if (e.assignment === 'idle') return 'idle'
  const p = E.projectOf(s, e)
  if (p) return p.name
  if (e.assignment.startsWith('live:')) return 'live ops'
  if (e.assignment.startsWith('support:')) return 'support'
  return e.assignment
}

/** Pick who works on a project. Defaults to the idle bench. */
export function TeamPicker({ s, team, setTeam, ideal }: { s: State; team: number[]; setTeam: (t: number[]) => void; ideal?: number }) {
  const toggle = (id: number) => setTeam(team.includes(id) ? team.filter(x => x !== id) : [...team, id])
  const pool = s.employees.filter(e => isFree(s, e) || team.includes(e.id))
  return (
    <fieldset>
      <legend>Team ({team.length}{ideal ? ` · ideal ${ideal}, max useful ${Math.ceil(ideal * 1.5)}` : ''})</legend>
      <div className="chips">
        {!pool.length && <span className="muted">Nobody is idle. Free someone up in the Staff tab.</span>}
        {pool.map(e => (
          <label key={e.id} className={`chip ${team.includes(e.id) ? 'on' : ''}`} title={`design ${Math.round(e.design)} · tech ${Math.round(e.tech)} · art ${Math.round(e.art)}`}>
            <input type="checkbox" checked={team.includes(e.id)} onChange={() => toggle(e.id)} />
            {e.name.split(' ')[0]} <small>{assignmentLabel(s, e)}</small>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
/** Idle and present (people left on a finished project count as idle). */
const isFree = (s: State, e: Employee) => !e.away && (e.assignment === 'idle' || (e.assignment.startsWith('dev:') && !E.projectOf(s, e)))
const benchIds = (s: State) => s.employees.filter(e => isFree(s, e)).map(e => e.id)

function RivalWatch({ s, genre }: { s: State; genre: string }) {
  const w = E.week(s)
  const upcoming = s.rivals.filter(r => r.next && !r.owned).map(r => ({ r, n: r.next! })).sort((a, b) => a.n.week - b.n.week)
  if (!upcoming.length) return null
  return (
    <div className="rival-watch">
      <b>Upcoming rival releases</b>
      {upcoming.slice(0, 5).map(({ r, n }) => (
        <div key={r.id} className={n.genre === genre ? 'clash' : ''}>
          <span className="dot" style={{ background: r.color }} /> {n.name} <small className="muted">· {r.name} · {GENRE_BY_ID[n.genre].name} · in {n.week - w} wk</small>
          {n.genre === genre && <small className="warn"> same genre!</small>}
        </div>
      ))}
    </div>
  )
}

function Planner({ s, preset, clearPreset, onDone }: { s: State; preset: Preset | null; clearPreset: () => void; onDone: () => void }) {
  const ref = preset ? s.games.find(g => g.id === preset.ref) : undefined
  const genres = E.unlockedGenres(s)
  const topics = E.unlockedTopics(s)
  const sizes = E.unlockedSizes(s)
  const plats = E.availablePlatforms(s)
  const series = ref ? s.games.filter(g => g.franchise === ref.franchise) : []
  const [name, setName] = useState(() => !ref ? E.randomTitle() : preset!.kind === 'remaster' ? `${ref.name} Remastered` : `${s.games.find(g => g.id === ref.franchise)?.name ?? ref.name} ${Math.max(...series.map(g => g.entry)) + 1}`)
  const [topic, setTopic] = useState(ref?.topic ?? topics[0])
  const [genre, setGenre] = useState(ref?.genre ?? genres[0])
  const [size, setSize] = useState<SizeId>(ref && sizes.includes(ref.size) ? ref.size : 'small')
  const [platforms, setPlatforms] = useState<string[]>(['pc'])
  const [manualAlloc, setAlloc] = useState(() => (ref ? idealAlloc(ref.genre) : even()))
  const [autoFocus, setAutoFocus] = useState(() => E.has(s, 'analytics'))
  const [mmoModel, setMmoModel] = useState<MmoModel>('sub')
  const [publisher, setPublisher] = useState<string>('')
  const [engineId, setEngineId] = useState<number | null>(null)
  const [features, setFeatures] = useState<string[]>([])
  const [crowdfund, setCrowdfund] = useState(false)
  const [team, setTeam] = useState<number[]>(() => benchIds(s))
  const [err, setErr] = useState<string | null>(null)

  const locked = !!ref
  const alloc = autoFocus && E.has(s, 'analytics') ? idealAlloc(genre) : manualAlloc
  const spec: E.ProjectSpec = {
    name, topic, genre, size: preset?.kind === 'remaster' && ref ? ref.size : size,
    platforms: platforms.filter(id => plats.some(p => p.id === id)), alloc, mmoModel,
    kind: preset?.kind ?? 'new', ref: ref?.id ?? null, publisher: publisher || null, team,
    engineId: engineId ?? E.bestEngine(s, genre, size === 'mmo').id,
    features, crowdfund: crowdfund && preset?.kind !== 'remaster' && !publisher,
  }
  const engineLevels = (s.engines.find(en => en.id === spec.engineId) ?? E.bestEngine(s)).levels
  const slots = E.featureSlots(s, spec.size)
  const era = E.eraLevel(E.year(s))
  const pubs = E.publishersFor(s, spec.size)
  const deal = pubs.find(p => p.id === publisher)
  const cost = E.projectCost(s, spec)
  const blocker = E.canStart(s, spec)
  const total = AREAS.reduce((sum, a) => sum + alloc[a], 0) || 1
  const norm = Object.fromEntries(AREAS.map(a => [a, alloc[a] / total])) as Record<Area, number>
  const analytics = E.has(s, 'analytics')
  const togglePlat = (id: string) => setPlatforms(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]))
  const start = () => {
    const e = act(st => E.startProject(st, spec))
    setErr(e)
    if (!e) { clearPreset(); onDone() }
  }
  // on phones the planner opens below the project cards, out of sight: bring it up
  const plannerRef = useRef<HTMLDivElement>(null)
  useEffect(() => { if (isMobile()) requestAnimationFrame(() => plannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }, [])

  return (
    <div className="planner" ref={plannerRef}>
      <div className="row between">
        <h2>{preset?.kind === 'sequel' ? 'Plan a sequel' : preset?.kind === 'remaster' ? 'Plan a remaster' : 'Plan a new game'}</h2>
        <div className="row">
          {preset && <button className="ghost" onClick={clearPreset}>New game instead</button>}
          <button className="ghost" onClick={() => { clearPreset(); onDone() }}><Icon name="close" size={14} /> Close</button>
        </div>
      </div>
      {ref && (
        <p className="hint">
          {preset!.kind === 'sequel'
            ? <>Sequel to <b>{ref.name}</b> ({ref.score.toFixed(1)}). Fans bring hype, but it must <b>beat the original's content</b> or reviewers call it more of the same. Releasing entries too close together causes franchise fatigue.</>
            : <>Remaster of <b>{ref.name}</b> ({ref.score.toFixed(1)}). Half the budget, ~45% of the dev time, with a head start on content and nostalgia hype.</>}
        </p>
      )}
      <div className="row">
        <label className="grow">Title<input value={name} onChange={e => setName(e.target.value)} maxLength={40} /></label>
        <button className="ghost" onClick={() => setName(E.randomTitle())} ><Icon name="dice" size={20} label="Random title" /></button>
      </div>
      <div className="row">
        <label className="grow">Topic
          <Select value={topic} onChange={setTopic} disabled={locked}
            options={(locked ? [topic] : topics).map(t => ({ value: t, label: TOPIC_BY_ID[t].name, hint: hintOf([analytics && `${comboWord(t, genre)} match with ${GENRE_BY_ID[genre].name}`, s.trend.topic === t && 'Trending now']) }))} />
        </label>
        <label className="grow">Genre
          <Select value={genre} onChange={setGenre} disabled={locked}
            options={(locked ? [genre] : genres).map(g => ({ value: g, label: GENRE_BY_ID[g].name, hint: hintOf([analytics && `focus fit ${pct(E.genreFit(norm, g))} · ${comboWord(topic, g).toLowerCase()} match with ${TOPIC_BY_ID[topic].name}`, s.trend.genre === g && 'Trending now']) }))} />
        </label>
        <label className="grow">Size
          <Select<SizeId> value={spec.size} onChange={setSize} disabled={preset?.kind === 'remaster'}
            options={sizes.map(z => ({ value: z, label: SIZE_BY_ID[z].name, hint: `${SIZE_BY_ID[z].minTeam}+ developers · ideal team ${SIZE_BY_ID[z].idealTeam}` }))} />
        </label>
      </div>
      <div className="row">
        <label className="grow">Engine
          <Select value={String(spec.engineId)} onChange={v => setEngineId(+v)}
            options={[...s.engines].reverse().map(en => {
              const q = E.genreQuality(en.levels, genre)
              return { value: String(en.id), label: en.name, hint: hintOf([`${q.toFixed(1)} for ${GENRE_BY_ID[genre].name} (era expects ${era})`, q < era - 0.5 && 'dated', spec.size === 'mmo' && en.levels.network < 2 && 'no MMO netcode', `tools +${Math.round((E.toolsSpeed(en.levels) - 1) * 100)}% speed`]) }
            })} />
        </label>
      </div>
      <RivalWatch s={s} genre={genre} />
      <TeamPicker s={s} team={team} setTeam={setTeam} ideal={SIZE_BY_ID[spec.size].idealTeam} />
      <fieldset>
        <legend>Platforms (up to 3)</legend>
        <div className="chips">
          {plats.map(p => (
            <label key={p.id} className={`chip ${platforms.includes(p.id) ? 'on' : ''} ${spec.size === 'mmo' && !p.mmo ? 'disabled' : ''}`} style={{ '--c': p.color } as React.CSSProperties}>
              <input type="checkbox" checked={platforms.includes(p.id)} disabled={spec.size === 'mmo' && !p.mmo} onChange={() => togglePlat(p.id)} />
              {p.name} <small>{num(E.platformUsers(s, p))} users · {p.license ? money(p.license) : 'free'}{p.retire && p.retire - E.year(s) <= 2 ? ' · ending soon' : ''}</small>
            </label>
          ))}
        </div>
      </fieldset>
      {spec.size === 'mmo' && (
        <fieldset>
          <legend>Business model</legend>
          <div className="chips">
            {([['sub', 'Subscription', 'Steady monthly fees, smaller audience'], ['f2p', 'Free-to-play', 'Huge audience, lives on the cash shop'], ['b2p', 'Buy-to-play', 'Box sales + light shop']] as const).map(([id, label, hint]) => (
              <label key={id} className={`chip ${mmoModel === id ? 'on' : ''}`} title={hint}>
                <input type="radio" name="model" checked={mmoModel === id} onChange={() => setMmoModel(id)} />{label}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset>
        <legend>Features ({features.length}/{slots}) <small className="muted">each adds budget and time; reviewers reward ones that suit the genre</small></legend>
        <div className="chips">
          {GAME_FEATURES.filter(f => !f.minYear || f.minYear <= E.year(s)).map(f => {
            const on = features.includes(f.id)
            const why = E.gameFeatureBlocker(s, f, engineLevels)
            const fit = E.featureFit(f, genre)
            const full = !on && features.length >= slots
            const fitWord = analytics ? (fit >= 0.03 ? 'great fit' : fit < 0 ? 'odd fit' : 'neutral') : null
            return (
              <label key={f.id} className={`chip ${on ? 'on' : ''} ${why || full ? 'disabled' : ''}`} title={`${f.desc}${why ? ` (${why})` : ''}`}
                style={fitWord ? ({ '--c': fit >= 0.03 ? 'var(--good)' : fit < 0 ? 'var(--bad)' : 'var(--accent)' } as React.CSSProperties) : undefined}>
                <input type="checkbox" checked={on} disabled={(!!why || full) && !on} onChange={() => setFeatures(on ? features.filter(x => x !== f.id) : [...features, f.id])} />
                {f.name} <small>{why ?? [fitWord, `+${Math.round(f.cost * 100)}% budget`, `${f.time >= 0 ? '+' : ''}${Math.round(f.time * 100)}% time`].filter(Boolean).join(' · ')}</small>
              </label>
            )
          })}
        </div>
        {!analytics && <p className="muted small-print">Research Player Analytics to see which features suit the genre.</p>}
      </fieldset>
      {E.has(s, 'crowdfunding') && preset?.kind !== 'remaster' && (
        <label className="toggle">
          <input type="checkbox" checked={crowdfund} disabled={!!publisher} onChange={e => setCrowdfund(e.target.checked)} />
          Crowdfund it <small className="muted">a 4-week backer campaign raises cash from fans and hype. Backers expect it on time and good (7+), or they turn on you.{publisher ? ' Not with a publisher.' : ''}</small>
        </label>
      )}
      <fieldset>
        <legend>Publishing</legend>
        <div className="chips">
          <label className={`chip ${!publisher ? 'on' : ''}`}><input type="radio" name="pub" checked={!publisher} onChange={() => setPublisher('')} />Self-publish <small>keep 100%</small></label>
          {pubs.map(p => (
            <label key={p.id} className={`chip ${publisher === p.id ? 'on' : ''} ${p.locked ? 'disabled' : ''}`}
              title={p.locked ? `Needs reputation ${p.minRep}+ and ${p.minFans.toLocaleString()} fans` : `+${p.hype} launch hype`}>
              <input type="radio" name="pub" checked={publisher === p.id} disabled={p.locked} onChange={() => setPublisher(p.id)} />
              {p.name} <small>{money(p.advanceCash)} advance · takes {pct(p.cut)}</small>
            </label>
          ))}
        </div>
        <p className="muted small-print">Your reputation: {E.reputation(s).toFixed(1)}. Publishers pay up front and add hype, but keep a share of every sale forever.</p>
      </fieldset>
      <fieldset>
        <legend>Development focus</legend>
        {E.has(s, 'analytics') && (
          <label className="toggle">
            <input type="checkbox" checked={autoFocus} onChange={e => setAutoFocus(e.target.checked)} />
            Auto focus <small className="muted">sets the sliders to exactly what {GENRE_BY_ID[genre].name} players want, and follows genre changes. Moving a slider turns it off.</small>
          </label>
        )}
        <FocusSliders alloc={alloc} onChange={a => { setAutoFocus(false); setAlloc(a) }} />
        {E.has(s, 'analytics') ? (
          <p className="hint"><Icon name="chart" /> Focus fit for {GENRE_BY_ID[genre].name}: <b>{pct(E.genreFit(norm, genre))}</b> <small className="muted">(how well your sliders match what {GENRE_BY_ID[genre].name} players want)</small> · {TOPIC_BY_ID[topic].name} + {GENRE_BY_ID[genre].name}: <b>{comboWord(topic, genre).toLowerCase()} match</b></p>
        ) : <p className="hint muted">Research Player Analytics to see how well your focus and topic suit the genre.</p>}
      </fieldset>
      <div className="row end">
        <span className="muted">Budget & licenses: <b>{money(cost)}</b>{deal && <> · advance <b>+{money(deal.advanceCash)}</b></>}</span>
        <button className="primary" disabled={!!blocker} title={blocker ?? ''} onClick={start}>Start development</button>
      </div>
      {(err || blocker) && <p className="error">{err || blocker}</p>}
    </div>
  )
}

function TeamRow({ s, p }: { s: State; p: Project }) {
  const team = E.projectTeam(s, p)
  const bench = s.employees.filter(e => isFree(s, e))
  return (
    <div className="chips">
      {team.map(e => (
        <span key={e.id} className="chip on">{e.name.split(' ')[0]}{e.away ? ' (away)' : ''}
          <button className="x" onClick={() => act(st => E.assign(st, e.id, 'idle'))} aria-label={`Remove ${e.name}`}>×</button>
        </span>
      ))}
      {bench.length > 0 && (
        <Select value="" inline placeholder="+ Add someone…" label="Add someone to this project" onChange={v => act(st => E.assign(st, +v, `dev:${p.id}`))}
          options={bench.map(e => ({ value: String(e.id), label: e.name, hint: assignmentLabel(s, e) }))} />
      )}
    </div>
  )
}

function ContractProgress({ s, p }: { s: State; p: Project }) {
  const c = p.contract!
  const left = c.deadline - E.week(s)
  return (
    <>
      <p className="muted">Client: {c.client} · pays <b>{money(c.pay)}</b> · late penalty {money(c.penalty)}</p>
      {Object.entries(c.req).map(([a, need]) => (
        <div key={a} className="mini-row"><span>{AREA_LABEL[a as Area]}</span><Bar value={p.points[a as Area]} max={need ?? 1} color="var(--ok)" label={`${Math.round(p.points[a as Area])}/${need}`} /></div>
      ))}
      <p className={left <= 1 ? 'error' : 'muted'}>{left >= 0 ? `${left} week${left === 1 ? '' : 's'} until the deadline` : 'Overdue!'}</p>
    </>
  )
}

/** Which engine a project is built on, and the option to move it to the newest one. */
function EngineRow({ s, p }: { s: State; p: Project }) {
  const up = E.projectEngineUpgrade(s, p)
  const era = E.eraLevel(E.year(s))
  const q = E.genreQuality(p.engine.levels, p.genre)
  const dated = q < era - 0.5
  return (
    <div className="engine-row">
      <div className="mini-row"><span>Engine</span>
        <b className={dated ? 'warn' : ''}>{p.engine.name} <small className="muted">· {q.toFixed(1)} for {GENRE_BY_ID[p.genre].name}, era expects {era}{dated ? ' — reviews will call it dated' : ''}</small></b>
      </div>
      {up && (
        <button className="small" disabled={s.cash < up.cost} onClick={() => ask(`Move "${p.name}" to ${up.target.name}? It costs ${money(up.cost)}, sets development back ${Math.round(up.setback * 100)}% and introduces some bugs.`, () => act(st => E.upgradeProjectEngine(st, p.id)))}>
          <Icon name="sparkle" size={14} /> Move to {up.target.name} <small>+{up.gain.toFixed(1)} · {money(up.cost)} · −{Math.round(up.setback * 100)}% progress</small>
        </button>
      )}
    </div>
  )
}

/** Playtests, early access and crowdfunding status for a game in development. */
function ProductionTools({ s, p }: { s: State; p: Project }) {
  const pt = E.playtestBlocker(s, p)
  const ea = E.earlyAccessBlocker(s, p)
  const cf = p.crowdfund
  const showPt = E.has(s, 'playtesting')
  const showEa = E.has(s, 'earlyaccess') && p.size !== 'mmo'
  if (!showPt && !showEa && !cf) return null
  return (
    <div className="production">
      {showPt && (
        <div>
          <button className="small" disabled={!!pt} title={pt ?? ''} onClick={() => act(st => E.playtest(st, p.id))}>
            <Icon name="flask" size={14} /> Playtest <small>{pt && pt !== 'Not enough cash' ? pt : money(E.playtestCost(s, p))}</small>
          </button>
          {p.playtest && (
            <p className="small-print">
              Testers predict <b>{p.playtest.score.toFixed(1)}</b> if it shipped today <small className="muted">({E.week(s) - p.playtest.week} wk ago)</small>
              <br /><small className="muted">{p.playtest.notes.join(' · ')}</small>
            </p>
          )}
        </div>
      )}
      {showEa && (
        <div>
          {p.earlyAccess
            ? <p className="small-print"><b>In early access</b> · {num(p.earlyAccess.units)} players · {money(p.earlyAccess.revenue)} so far · feedback +{Math.round(p.earlyAccess.boost * 100)}% content <small className="muted">(launch hype will be smaller)</small></p>
            : <button className="small" disabled={!!ea} title={ea ?? ''} onClick={() => ask(`Launch "${p.name}" in early access? It earns money while you finish it, and player feedback adds content, but the full launch will have less hype.`, () => act(st => E.startEarlyAccess(st, p.id)), { confirmLabel: 'Launch early access' })}>
                <Icon name="rocket" size={14} /> Early access <small>{ea ?? 'sell it unfinished'}</small>
              </button>}
        </div>
      )}
      {cf && (
        <p className="small-print">
          <b>Crowdfunding</b> · {cf.weeksLeft > 0 ? `${cf.weeksLeft} week${cf.weeksLeft > 1 ? 's' : ''} left · ${money(cf.raised)} pledged so far` : `${num(cf.backers)} backers raised ${money(cf.raised)}`}
          {' · '}<span className={E.week(s) > cf.promise ? 'error' : 'muted'}>promised by week {cf.promise}{E.week(s) > cf.promise ? ' — late!' : ` (${cf.promise - E.week(s)} wk left)`}</span>
        </p>
      )}
    </div>
  )
}

function ProjectDetail({ s, p }: { s: State; p: Project }) {
  const size = SIZE_BY_ID[p.size]
  const team = E.teamOn(s, `dev:${p.id}`)
  const left = E.daysLeft(s, p)
  const pts = AREAS.reduce((sum, a) => sum + p.points[a], 0)
  const maxPt = Math.max(1, ...AREAS.map(a => p.points[a]))
  const ref = p.ref !== null ? s.games.find(g => g.id === p.ref) : undefined
  if (p.build) return (
    <div className="progress-panel">
      <p className="muted">Building a custom engine · {E.COMPONENT_IDS.map(c => `${ENGINE_COMPONENTS.find(x => x.id === c)!.name} ${p.build!.levels[c]}`).join(' · ')}</p>
      <p className="muted">~{Number.isFinite(left) ? Math.ceil(left / 7) : '∞'} weeks left at this team size. Tech skill matters most.</p>
      <h3>Team</h3>
      <TeamRow s={s} p={p} />
      {!team.length && <p className="error">Nobody is working on this — the engine is stalled.</p>}
      <div className="row end">
        <button className="danger ghost" onClick={() => ask('Scrap this engine? The money spent is lost.', () => act(st => E.cancelProject(st, p.id)))}>Scrap engine</button>
      </div>
    </div>
  )
  if (p.contract) return (
    <div className="progress-panel">
      <ContractProgress s={s} p={p} />
      <h3>Team</h3>
      <TeamRow s={s} p={p} />
      <div className="row end">
        <button className="danger ghost" onClick={() => ask('Abandon this contract? The client will charge the penalty.', () => act(st => E.cancelProject(st, p.id)))}>Abandon contract</button>
      </div>
    </div>
  )
  return (
    <div className="progress-panel">
      <p className="muted">{size.name} {TOPIC_BY_ID[p.topic].name} {GENRE_BY_ID[p.genre].name} · {p.platforms.map(id => E.platformById(s, id).name).join(', ')}</p>
      <div className="chips small">
        {p.kind !== 'new' && ref && <span className="chip on">{p.kind === 'sequel' ? 'Sequel to' : 'Remaster of'} {ref.name}</span>}
        {p.publisher && <span className="chip on">{p.publisher.name} · {pct(p.publisher.cut)} cut</span>}
        {p.overpromised && <span className="chip on" style={{ '--c': 'var(--bad)' } as React.CSSProperties}>Big promises made</span>}
        {p.features?.map(id => <span key={id} className="chip">{GAME_FEATURES.find(f => f.id === id)?.name ?? id}</span>)}
      </div>
      <ProductionTools s={s} p={p} />
      {p.phase === 'dev' && <p className="muted">~{Number.isFinite(left) ? Math.ceil(left / 7) : '∞'} weeks left at this team size</p>}
      <h3>Team <small className="muted">{team.length} working · ideal {size.idealTeam}{team.length > size.idealTeam * 1.5 ? ' · too many cooks!' : ''}</small></h3>
      <TeamRow s={s} p={p} />
      {!team.length && <p className="error">Nobody is working on this — the project is stalled.</p>}
      <div className="grid2">
        <div>
          <h3>Design points <small className="muted">{Math.round(pts)}</small></h3>
          {AREAS.map(a => <div key={a} className="mini-row"><span>{AREA_LABEL[a]}</span><Bar value={p.points[a]} max={maxPt} label={Math.round(p.points[a])} /></div>)}
        </div>
        <div>
          <h3>Status</h3>
          <EngineRow s={s} p={p} />
          <div className="mini-row"><span>Bugs</span><Bar value={p.bugs} max={Math.max(10, pts * 0.4)} color="var(--bad)" label={Math.round(p.bugs)} /></div>
          <div className="mini-row"><span>Hype</span><Bar value={p.hype} color="var(--hype)" label={Math.round(p.hype)} /></div>
          <label className="toggle">
            <input type="checkbox" checked={p.crunch} onChange={e => act(st => E.setCrunch(st, p.id, e.target.checked))} />
            <Icon name="fire" /> Crunch <small className="muted">+35% output, +20% speed, more bugs, burns energy & morale{p.crunchWeeks > 0 ? ` · ${p.crunchWeeks} wk so far` : ''}</small>
          </label>
          <h3>Marketing</h3>
          <div className="row wrap">
            {MARKETING.map(m => {
              const left = m.max - (p.ads[m.id] ?? 0)
              const locked = m.requires && !E.has(s, m.requires)
              return (
                <button key={m.id} disabled={!!locked || left <= 0 || s.cash < m.cost} onClick={() => act(st => E.marketing(st, p.id, m.id))}
                  title={locked ? 'Needs research' : `+${m.hype} hype · ${left} of ${m.max} left for this game`}>
                  {m.name} <small>{locked ? 'needs research' : left <= 0 ? 'used up' : `${money(m.cost)} · ${left}/${m.max} left`}</small>
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <RivalWatch s={s} genre={p.genre} />
      <div className="row between">
        <h3>Focus <small className="muted">(adjustable mid-development)</small></h3>
        {E.has(s, 'analytics') && (
          <button className="small" disabled={E.genreFit(p.alloc, p.genre) > 0.999} onClick={() => act(st => E.setAlloc(st, p.id, idealAlloc(p.genre)))}>
            <Icon name="chart" size={14} /> {E.genreFit(p.alloc, p.genre) > 0.999 ? 'Perfect focus' : `Auto focus · fit ${pct(E.genreFit(p.alloc, p.genre))}`}
          </button>
        )}
      </div>
      <FocusSliders alloc={Object.fromEntries(AREAS.map(a => [a, p.alloc[a] * 100])) as Record<Area, number>} onChange={a => act(st => E.setAlloc(st, p.id, a))} />
      <div className="row end">
        <button className="danger ghost" onClick={() => ask('Cancel this project? Spent budget is lost.', () => act(st => E.cancelProject(st, p.id)))}>Cancel project</button>
        <button className="primary" disabled={p.phase !== 'polish'} onClick={() => act(st => E.releaseProject(st, p.id))}><Icon name="rocket" /> Release game</button>
      </div>
    </div>
  )
}

function ProjectCard({ s, p, open, onToggle }: { s: State; p: Project; open: boolean; onToggle: () => void }) {
  const label = p.build ? `Engine · ${Math.round(p.progress * 100)}%` : p.contract ? `Contract · ${Math.round(p.progress * 100)}%` : p.phase === 'dev' ? `${Math.round(p.progress * 100)}%` : `Polishing · ${Math.round(p.bugs)} bugs`
  return (
    <div className={`card project ${open ? 'open' : ''}`}>
      <button className="project-head" onClick={onToggle} aria-expanded={open}>
        <span className="grow">
          <b>{p.name}</b>
          <small className="muted"> · {E.projectTeam(s, p).length} people{p.crunch && <> · <Icon name="fire" size={13} /> crunch</>}</small>
        </span>
        <span className={`phase ${p.contract || p.build ? 'contract' : p.phase}`}>{label}</span>
      </button>
      <Bar value={p.progress} max={1} color={p.contract ? 'var(--ok)' : 'var(--good)'} />
      {open && <ProjectDetail s={s} p={p} />}
    </div>
  )
}

function OfferCard({ s, o }: { s: State; o: ContractOffer }) {
  const [picking, setPicking] = useState(false)
  const [team, setTeam] = useState<number[]>(() => benchIds(s))
  const [err, setErr] = useState<string | null>(null)
  const full = E.slotsUsed(s) >= E.maxProjects(s)
  return (
    <div className="card research">
      <b>{o.title}</b>
      <p className="muted">{o.client} · {o.weeks} weeks · expires in {o.expires - E.week(s)}w</p>
      <p>{Object.entries(o.req).map(([a, n]) => `${AREA_LABEL[a as Area]} ${n}`).join(' · ')}</p>
      <p><b>{money(o.pay)}</b> <small className="muted">· penalty {money(o.penalty)}</small></p>
      {picking && <TeamPicker s={s} team={team} setTeam={setTeam} />}
      {err && <p className="error">{err}</p>}
      <button disabled={full} title={full ? 'No free project slot' : ''} onClick={() => picking ? setErr(act(st => E.acceptContract(st, o.id, team))) : setPicking(true)}>
        {picking ? 'Sign contract' : 'Accept…'}
      </button>
    </div>
  )
}

export function ProjectPanel({ s, preset, clearPreset }: { s: State; preset: Preset | null; clearPreset: () => void }) {
  const [planning, setPlanning] = useState(false)
  const [openId, setOpenId] = useState<number | null>(null)
  const slots = E.maxProjects(s)
  const free = E.slotsUsed(s) < slots
  const showPlanner = free && (planning || !!preset || E.slotsUsed(s) === 0)
  const open = openId ?? (s.projects.length === 1 ? s.projects[0].id : null)
  return (
    <div>
      <div className="row between">
        <h2>Projects <small className="muted">{E.slotsUsed(s)}/{slots} slots{s.projects.some(p => p.build) ? ' + engine R&D' : ''}</small></h2>
        {free && !showPlanner && <button className="primary" onClick={() => setPlanning(true)}>+ New game</button>}
      </div>
      {s.projects.map(p => <ProjectCard key={p.id} s={s} p={p} open={open === p.id} onToggle={() => setOpenId(open === p.id ? -1 : p.id)} />)}
      {showPlanner && <div className="card"><Planner s={s} preset={preset} clearPreset={clearPreset} onDone={() => setPlanning(false)} key={`${s.games.length}-${preset?.kind}-${preset?.ref}`} /></div>}
      {!free && <p className="hint">All project slots are busy. Bigger offices can run more projects at once.</p>}
      <h2>Contract offers <small className="muted">guaranteed pay — if you deliver on time</small></h2>
      <div className="research-grid">{s.contractOffers.map(o => <OfferCard key={o.id} s={s} o={o} />)}</div>
    </div>
  )
}
