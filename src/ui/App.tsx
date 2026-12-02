import { useEffect, useRef, useState } from 'react'
import { GENRE_BY_ID, TOPIC_BY_ID } from '../sim/data'
import * as E from '../sim/engine'
import type { LogEntry, State } from '../sim/types'
import { act, hallOfFame, listSlots, loadSlot, recordRetirement, restart, setSpeed, useGame } from '../store'
import { Score } from './bits'
import { money, num } from './format'
import { CatalogPanel } from './CatalogPanel'
import { LiveOpsPanel } from './LiveOpsPanel'
import { HardwarePanel } from './HardwarePanel'
import { MarketPanel } from './MarketPanel'
import { TimelinePanel } from './TimelinePanel'
import { EnginesPanel } from './EnginesPanel'
import { BusinessPanel } from './BusinessPanel'
import { CompanyPanel, HelpPanel, NewsPanel, ResearchPanel } from './MiscPanels'
import { Office } from './Office'
import { ProjectPanel, type Preset } from './ProjectPanel'
import { StaffPanel } from './StaffPanel'
import { Confetti } from './Confetti'
import { CloudLoader } from './CloudPanel'
import { DialogHost } from './Dialog'
import { isMuted, setMuted, sfx } from './sound'
import { Coach } from './Tutorial'
import { tutorialTab } from './tutorialSteps'
import { Icon, type IconName } from './icons'
import { isMobile, useMobile } from './useMobile'

const TABS = ['Project', 'Catalog', 'Live Ops', 'Staff', 'Research', 'Engines', 'Business', 'Market', 'Hardware', 'Timeline', 'Company', 'News', 'Help'] as const
type Tab = (typeof TABS)[number]
/** 'Studio' (the office + news) is its own view on phones; on wider screens it's always beside the panel. */
type View = Tab | 'Studio'
const PRIMARY: View[] = ['Studio', 'Project', 'Catalog', 'Staff']
const OUTLETS = ['Pixel Weekly', 'Respawn Review', 'The Joystick Journal', 'Save Point']
const TAB_ICON: Record<Tab, IconName> = {
  Project: 'pencil', Catalog: 'box', 'Live Ops': 'globe', Staff: 'person', Research: 'flask', Engines: 'wrench', Business: 'briefcase', Market: 'chart',
  Hardware: 'tv', Timeline: 'calendar', Company: 'coin', News: 'news', Help: 'question',
}
const viewIcon = (v: View): IconName => (v === 'Studio' ? 'home' : TAB_ICON[v])

/** Phone navigation: four primary views plus a sheet with everything else. */
function BottomNav({ tabs, view, setView, pulse, badges, muted, toggleMute }: {
  tabs: Tab[]; view: View; setView: (v: View) => void; pulse: string | undefined; badges: Partial<Record<View, React.ReactNode>>; muted: boolean; toggleMute: () => void
}) {
  const [open, setOpen] = useState(false)
  const rest = tabs.filter(t => !PRIMARY.includes(t))
  const inRest = rest.includes(view as Tab)
  const go = (v: View) => { setOpen(false); setView(v) }
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  return (
    <>
      <nav className="mnav" aria-label="Sections">
        {PRIMARY.map(v => (
          <button key={v} className={`${view === v && !open ? 'on' : ''} ${pulse === v && view !== v ? 'pulse' : ''}`} onClick={() => go(v)} aria-current={view === v ? 'page' : undefined}>
            <Icon name={viewIcon(v)} size={22} /><span>{v}</span>{badges[v] && <span className="mnav-badge">{badges[v]}</span>}
          </button>
        ))}
        <button className={`${inRest || open ? 'on' : ''} ${pulse && rest.includes(pulse as Tab) && view !== pulse ? 'pulse' : ''}`} onClick={() => setOpen(o => !o)} aria-expanded={open} aria-haspopup="dialog">
          <Icon name={inRest ? viewIcon(view) : 'more'} size={22} /><span>{inRest ? view : 'More'}</span>
        </button>
      </nav>
      {open && (
        <div className="sheet-bg" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-label="More sections" onClick={e => e.stopPropagation()}>
            <div className="sheet-grip" aria-hidden="true" />
            <div className="sheet-grid">
              {rest.map(t => (
                <button key={t} className={`${view === t ? 'on' : ''} ${pulse === t && view !== t ? 'pulse' : ''}`} onClick={() => go(t)} aria-current={view === t ? 'page' : undefined}>
                  <Icon name={TAB_ICON[t]} size={26} /><span>{t}</span>{badges[t] && <span className="mnav-badge">{badges[t]}</span>}
                </button>
              ))}
            </div>
            <div className="row between sheet-foot">
              <button onClick={toggleMute}><Icon name={muted ? 'mute' : 'speaker'} size={18} /> Sound {muted ? 'off' : 'on'}</button>
              <button className="ghost" onClick={() => setOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

/** Latest studio news under the monitor, so the log is visible without switching tabs. */
function Feed({ s, onAll }: { s: State; onAll: () => void }) {
  const items = s.log.slice(-12).reverse()
  return (
    <section className="feed" aria-label="Studio news">
      <div className="feed-head">
        <h3>Studio news</h3>
        <button className="small" onClick={onAll}>All news</button>
      </div>
      <ul>
        {items.map((l, i) => (
          <li key={`${l.day}-${i}`} className={l.kind}>
            {l.icon ? <Icon name={l.icon} size={16} /> : <span className="feed-dot" aria-hidden="true" />}
            <span className="feed-text">{l.text}</span>
            <small>{E.dateLabel(s, Math.floor(l.day / 7))}</small>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** One cell of the status display: icon, plain label, big value. */
function Readout({ icon, label, value, warn, note }: { icon: IconName; label: string; value: string; warn?: boolean; note?: React.ReactNode }) {
  return (
    <div className={`readout ${warn ? 'warn' : ''}`} title={`${label}: ${value}`}>
      <Icon name={icon} size={24} />
      <span className="readout-text">
        <small>{label}{note && <> {note}</>}</small>
        <b>{value}</b>
      </span>
    </div>
  )
}

/** End-of-career screen: legacy, a few numbers, and this browser's hall of fame. */
function Retired({ s }: { s: State }) {
  const r = s.retired!
  useEffect(() => { recordRetirement(s) }, [s])
  const hall = hallOfFame()
  const best = [...s.games].sort((a, b) => b.score - a.score)[0]
  return (
    <div className="modal-bg">
      <div className="modal">
        <h1><Icon name="trophy" size={30} /> {r.reason === 'buyout' ? 'Sold!' : 'Retired'}</h1>
        <p>{s.company}, {Math.floor(r.week / 52) + 1} years · {s.games.length} games · {s.awards.filter(a => a.mine).length} awards{best ? ` · best: "${best.name}" (${best.score.toFixed(1)})` : ''}</p>
        <p>Legacy <span className="legacy-score">{r.legacy.toLocaleString()}</span> — <b>{r.title}</b></p>
        {hall.length > 0 && (
          <>
            <h3>Hall of fame</h3>
            <ol>{hall.slice(0, 8).map(h => <li key={`${h.company}-${h.at}`}><b>{h.company}</b> · {h.legacy.toLocaleString()} · {h.title} <small className="muted">({h.years} yrs, {h.games} games{h.reason === 'buyout' ? ', sold' : ''})</small></li>)}</ol>
          </>
        )}
        <button className="primary big" onClick={() => restart(s.company)}>Start a new studio</button>
      </div>
    </div>
  )
}

function Toasts({ log, celebrate }: { log: LogEntry[]; celebrate: () => void }) {
  const last = useRef(log.at(-1))
  const [toasts, setToasts] = useState<(LogEntry & { key: number })[]>([])
  const newest = log.at(-1)
  useEffect(() => {
    if (newest === last.current) return
    // log is capped (shifted), so find new entries by reference rather than length
    const fresh = log.slice((last.current ? log.lastIndexOf(last.current) : -1) + 1).slice(-3)
    last.current = newest
    const items = fresh.map(l => ({ ...l, key: Math.random() }))
    const big = fresh.find(l => l.icon)
    if (big) { sfx.award(); celebrate() }
    else if (fresh.some(l => l.kind === 'bad')) sfx.bad()
    else if (fresh.some(l => l.kind === 'good')) sfx.good()
    setToasts(t => [...t, ...items].slice(-4))
    setTimeout(() => setToasts(t => t.filter(x => !items.includes(x))), 6000)
  }, [newest, log])
  return <div className="toasts" aria-live="polite">{toasts.map(t => <div key={t.key} className={`toast ${t.kind} ${t.icon ? 'milestone' : ''}`}>{t.icon && <Icon name={t.icon} size={20} />}{t.text}</div>)}</div>
}

function Welcome() {
  const [name, setName] = useState('Pixel Forge')
  const [tutorial, setTutorial] = useState(true)
  const slots = listSlots().map((m, n) => ({ m, n })).filter(x => x.m)
  return (
    <div className="modal-bg">
      <form className="modal" onSubmit={e => { e.preventDefault(); restart(name.trim() || 'Pixel Forge', tutorial) }}>
        <small className="muted eyebrow">Game Dev Simulation</small>
        <h1><Icon name="gamepad" size={30} /> Found your studio</h1>
        <p>Start in a garage with $50K and a dream. Make games, hire a team, research new tech — and maybe run an MMO empire one day.</p>
        <ul className="muted">
          <li>Your games keep selling for years: the better the game, the longer its tail.</li>
          <li>Patch, discount and port old games to squeeze more life out of your catalog.</li>
          <li>MMOs are living worlds: servers, content teams, expansions and monetization all matter.</li>
          <li>Rival studios compete for launch windows and awards — or you can buy them out.</li>
        </ul>
        <label>Company name<input autoFocus={!isMobile()} value={name} onChange={e => setName(e.target.value)} maxLength={30} /></label>
        <label className="toggle"><input type="checkbox" checked={tutorial} onChange={e => setTutorial(e.target.checked)} /> Show me the ropes (tutorial)</label>
        <button className="primary big">Start</button>
        {slots.length > 0 && (
          <div className="row wrap">
            <span className="muted">or continue:</span>
            {slots.map(({ m, n }) => <button key={n} type="button" onClick={() => loadSlot(n)}>{m!.company} · {m!.date}</button>)}
          </div>
        )}
        <CloudLoader />
      </form>
    </div>
  )
}

export function App() {
  const { s, speed, fresh } = useGame()
  const mobile = useMobile()
  const [tab, setTab] = useState<View>(() => (isMobile() ? 'Studio' : 'Project'))
  const [selected, setSelected] = useState<number | null>(null)
  const [preset, setPreset] = useState<Preset | null>(null)
  const [arranging, setArranging] = useState(false)
  const [muted, setMutedUi] = useState(isMuted)
  const [party, setParty] = useState(0)
  const review = s.lastReview !== null ? s.games.find(g => g.id === s.lastReview) : null
  const celebrate = () => { setParty(Date.now()); setTimeout(() => setParty(0), 3500) }
  const lastWeek = s.ledger.at(-1)
  const weekOfYear = E.week(s) % E.WEEKS_PER_YEAR
  const month = Math.floor(weekOfYear / (E.WEEKS_PER_YEAR / 12)) + 1
  const weekOfMonth = (weekOfYear % 4) + 1
  const net = lastWeek ? lastWeek.income - lastWeek.expenses : 0
  const pulse = tutorialTab(s)
  useEffect(() => { if (!mobile && tab === 'Studio') setTab('Project') }, [mobile, tab])
  useEffect(() => { if (mobile) window.scrollTo(0, 0) }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!review) return
    sfx.review(review.score)
    if (review.score >= 8) celebrate()
  }, [review?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (s.event) sfx.event() }, [s.event])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, select, textarea')) return
      if (e.code === 'Space') { e.preventDefault(); setSpeed(speed ? 0 : 1) }
      if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) setSpeed(+e.code.slice(5))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [speed])

  const selectEmp = (id: number) => {
    setSelected(id)
    setTab('Staff')
    setTimeout(() => document.getElementById(`emp-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50)
  }
  const liveCount = s.games.filter(g => g.mmo?.online).length
  const tabs = TABS.filter(t => t !== 'Hardware' || E.year(s) >= 12 || s.consoles.length > 0)
  const ready = s.projects.some(p => p.phase === 'polish' && !p.contract)
  const toggleMute = () => { setMuted(!muted); setMutedUi(!muted); if (muted) sfx.click() }
  const keypad = (
    <div className="keypad" role="group" aria-label="Game speed">
      {(['pause', 'play', 'fast', 'fastest'] as const).map((icon, i) => (
        <button key={i} className={speed === i ? 'on' : ''} onClick={() => { sfx.click(); setSpeed(i) }} title={['Pause (space)', 'Normal (1)', 'Fast (2)', 'Fastest (3)'][i]} aria-pressed={speed === i}>
          <Icon name={icon} size={18} label={['Pause', 'Play', 'Fast', 'Fastest'][i]} />
        </button>
      ))}
      {!mobile && <>
        <span className="keypad-gap" aria-hidden="true" />
        <button onClick={toggleMute} title={muted ? 'Unmute' : 'Mute'} aria-label={muted ? 'Unmute sound' : 'Mute sound'}><Icon name={muted ? 'mute' : 'speaker'} size={18} /></button>
      </>}
    </div>
  )
  const netNote = lastWeek && <span className={`net ${net >= 0 ? 'up' : 'down'}`} title="Last week's net"><Icon name={net >= 0 ? 'up' : 'down'} size={9} />{money(Math.abs(net))}/wk</span>

  return (
    <div className="app">
      {mobile ? (
        <header className="mtop">
          <div className="status" role="group" aria-label="Studio status">
            <Readout icon="calendar" label={`M${month} · W${weekOfMonth}`} value={`Y${E.year(s)}`} />
            <Readout icon="coin" label="Cash" value={money(s.cash)} warn={s.cash < 0} note={netNote} />
            <Readout icon="heart" label="Fans" value={num(s.fans)} />
            <Readout icon="flask" label="Research" value={`${num(s.rp)} RP`} />
          </div>
          <div className="mtop-row">
            {keypad}
            <div className="mtop-trend">
              <span><Icon name="star" size={13} /> Rep <b>{E.reputation(s).toFixed(1)}</b></span>
              <span><Icon name="fire" size={13} /> Hot <b>{GENRE_BY_ID[s.trend.genre].name}</b> · <b>{TOPIC_BY_ID[s.trend.topic].name}</b></span>
            </div>
          </div>
        </header>
      ) : (
      <header className="topbar">
        <div className="studio" title="Game Dev Simulation">
          <Icon name="gamepad" size={30} />
          <span><b>{s.company}</b><small>Game Dev Simulation</small></span>
        </div>
        <div className="status" role="group" aria-label="Studio status">
          <Readout icon="calendar" label={`Month ${month} · Week ${weekOfMonth}`} value={`Year ${E.year(s)}`} />
          <Readout icon="coin" label="Cash" value={money(s.cash)} warn={s.cash < 0} note={netNote} />
          <Readout icon="heart" label="Fans" value={s.fans.toLocaleString()} />
          <Readout icon="flask" label="Research" value={`${Math.floor(s.rp)} RP`} />
          <Readout icon="star" label="Reputation" value={E.reputation(s).toFixed(1)} />
          <Readout icon="fire" label="Hot genre" value={GENRE_BY_ID[s.trend.genre].name} />
          <Readout icon="sparkle" label="Hot topic" value={TOPIC_BY_ID[s.trend.topic].name} />
        </div>
        {keypad}
      </header>
      )}

      <main className={`layout ${mobile ? `mobile ${tab === 'Studio' ? 'show-stage' : 'show-panel'}` : ''}`}>
        <section className="stage">
          {mobile && tab === 'Studio' && <Coach s={s} speed={speed} tab={tab} setTab={t => setTab(t as Tab)} />}
          <div className="monitor">
            <div className="screen">
              <Office s={s} onSelect={selectEmp} editing={arranging} />
              {arranging && <div className="arrange-hint">Drag desks and perks. Teammates seated together work up to 8% faster, and each perk within reach adds 4% (max 12%).</div>}
              {lastWeek && speed > 0 && net !== 0 && <div key={lastWeek.week} className={`cash-float ${net > 0 ? 'up' : 'down'}`}>{net > 0 ? '+' : '-'}{money(Math.abs(net))}</div>}
              {speed === 0 && !review && !s.event && !arranging && <div className="paused">Paused — {mobile ? 'tap' : 'press'} <Icon name="play" size={12} />{mobile ? '' : ' or space'}</div>}
            </div>
            <div className="monitor-chin">
              <span className={`power-led ${speed > 0 ? 'on' : ''}`} aria-hidden="true" />
              <span className="model">{s.employees.length} staff · {s.projects.length} project{s.projects.length === 1 ? '' : 's'}</span>
              <div className="stage-tools">
                <button className={arranging ? 'primary' : ''} onClick={() => setArranging(a => !a)}>{arranging ? <><Icon name="check" size={14} /> Done arranging</> : <><Icon name="pencil" /> Arrange office</>}</button>
                {arranging && <button className="ghost" onClick={() => act(E.resetLayout)}>Reset layout</button>}
              </div>
            </div>
          </div>
          <Feed s={s} onAll={() => setTab('News')} />
        </section>
        <section className="panel">
          {!mobile && <nav className="tabs" aria-label="Sections">
            {tabs.map(t => (
              <button key={t} className={`${tab === t ? 'on' : ''} ${pulse === t && tab !== t ? 'pulse' : ''}`} onClick={() => setTab(t)} aria-current={tab === t ? 'page' : undefined}>
                <Icon name={TAB_ICON[t]} size={24} />
                <span>{t}{t === 'Live Ops' && liveCount > 0 ? ` (${liveCount})` : ''}</span>
                {t === 'Project' && ready && <Icon name="badgeCheck" size={12} label="Ready to release" className="tab-badge" />}
              </button>
            ))}
          </nav>}
          <div className="panel-body">
            {tab !== 'Studio' && <Coach s={s} speed={speed} tab={tab} setTab={t => setTab(t as Tab)} />}
            {tab === 'Project' && <ProjectPanel s={s} preset={preset} clearPreset={() => setPreset(null)} />}
            {tab === 'Catalog' && <CatalogPanel s={s} onPlan={p => { setPreset(p); setTab('Project') }} />}
            {tab === 'Live Ops' && <LiveOpsPanel s={s} />}
            {tab === 'Staff' && <StaffPanel s={s} selected={selected} />}
            {tab === 'Research' && <ResearchPanel s={s} />}
            {tab === 'Engines' && <EnginesPanel s={s} />}
            {tab === 'Business' && <BusinessPanel s={s} />}
            {tab === 'Company' && <CompanyPanel s={s} />}
            {tab === 'Market' && <MarketPanel s={s} />}
            {tab === 'Hardware' && <HardwarePanel s={s} />}
            {tab === 'Timeline' && <TimelinePanel s={s} />}
            {tab === 'News' && <NewsPanel s={s} />}
            {tab === 'Help' && <HelpPanel />}
          </div>
        </section>
      </main>

      {mobile && <BottomNav tabs={tabs} view={tab} setView={setTab} pulse={pulse} muted={muted} toggleMute={toggleMute}
        badges={{ Project: ready && <Icon name="badgeCheck" size={12} label="Ready to release" />, 'Live Ops': liveCount > 0 && liveCount }} />}
      <Toasts log={s.log} celebrate={celebrate} />
      {party > 0 && <Confetti key={party} />}

      {review && (
        <div className="modal-bg">
          <div className="modal review">
            <h1>{review.name}</h1>
            <p className="muted">The reviews are in!</p>
            <div className="reviewers">
              {review.reviews.map((r, i) => <div key={i} className="reviewer" style={{ animationDelay: `${0.25 + i * 0.35}s` }}><small>{OUTLETS[i]}</small><span className="big-score">{r}</span></div>)}
            </div>
            <p className="reveal" style={{ animationDelay: '1.7s' }}>Average <Score v={review.score} /></p>
            <ul className="breakdown">{review.breakdown.map(b => <li key={b}>{b}</li>)}</ul>
            <button className="primary big" onClick={() => { act(st => { st.lastReview = null }); setTab(review.mmo ? 'Live Ops' : 'Catalog') }}>Continue</button>
          </div>
        </div>
      )}

      {s.event && !review && (
        <div className="modal-bg">
          <div className="modal event">
            <h1>{s.event.title}</h1>
            <p>{s.event.text}</p>
            <div className="event-options">
              {s.event.options.map((o, i) => (
                <button key={i} disabled={o.disabled} onClick={() => act(st => E.resolveEvent(st, i))}>
                  {o.label}{o.hint && <small>{o.hint}</small>}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {s.gameOver && (
        <div className="modal-bg">
          <div className="modal">
            <h1><Icon name="coin" size={30} /> Bankrupt</h1>
            <p>{s.company} ran out of money in {E.dateLabel(s)} after releasing {s.games.length} games.</p>
            <button className="primary big" onClick={() => restart(s.company)}>Try again</button>
          </div>
        </div>
      )}

      {s.retired && <Retired s={s} />}

      {fresh && <Welcome />}
      <DialogHost />
    </div>
  )
}
