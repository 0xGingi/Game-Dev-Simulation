import { useEffect, useRef, useState } from 'react'
import { GENRE_BY_ID, TOPIC_BY_ID } from '../sim/data'
import * as E from '../sim/engine'
import type { LogEntry } from '../sim/types'
import { act, listSlots, loadSlot, restart, setSpeed, useGame } from '../store'
import { Score, money } from './bits'
import { CatalogPanel } from './CatalogPanel'
import { LiveOpsPanel } from './LiveOpsPanel'
import { HardwarePanel } from './HardwarePanel'
import { MarketPanel } from './MarketPanel'
import { TimelinePanel } from './TimelinePanel'
import { CompanyPanel, HelpPanel, NewsPanel, ResearchPanel } from './MiscPanels'
import { Office } from './Office'
import { ProjectPanel, type Preset } from './ProjectPanel'
import { StaffPanel } from './StaffPanel'
import { Confetti } from './Confetti'
import { CloudLoader } from './CloudPanel'
import { isMuted, setMuted, sfx } from './sound'
import { Coach, tutorialTab } from './Tutorial'

const TABS = ['Project', 'Catalog', 'Live Ops', 'Staff', 'Research', 'Market', 'Hardware', 'Timeline', 'Company', 'News', 'Help'] as const
type Tab = (typeof TABS)[number]
const OUTLETS = ['Pixel Weekly', 'Respawn Review', 'The Joystick Journal', 'Save Point']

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
    const big = fresh.find(l => l.text.startsWith('🏅') || (l.kind === 'good' && /award|Game of the Year/.test(l.text)))
    if (big) { sfx.award(); celebrate() }
    else if (fresh.some(l => l.kind === 'bad')) sfx.bad()
    else if (fresh.some(l => l.kind === 'good')) sfx.good()
    setToasts(t => [...t, ...items].slice(-4))
    setTimeout(() => setToasts(t => t.filter(x => !items.includes(x))), 6000)
  }, [newest, log])
  return <div className="toasts" aria-live="polite">{toasts.map(t => <div key={t.key} className={`toast ${t.kind} ${t.text.startsWith('🏅') ? 'milestone' : ''}`}>{t.text}</div>)}</div>
}

function Welcome() {
  const [name, setName] = useState('Pixel Forge')
  const [tutorial, setTutorial] = useState(true)
  const slots = listSlots().map((m, n) => ({ m, n })).filter(x => x.m)
  return (
    <div className="modal-bg">
      <form className="modal" onSubmit={e => { e.preventDefault(); restart(name.trim() || 'Pixel Forge', tutorial) }}>
        <small className="muted eyebrow">Game Dev Simulation</small>
        <h1>🎮 Found your studio</h1>
        <p>Start in a garage with $50K and a dream. Make games, hire a team, research new tech — and maybe run an MMO empire one day.</p>
        <ul className="muted">
          <li>Your games keep selling for years: the better the game, the longer its tail.</li>
          <li>Patch, discount and port old games to squeeze more life out of your catalog.</li>
          <li>MMOs are living worlds: servers, content teams, expansions and monetization all matter.</li>
          <li>Rival studios compete for launch windows and awards — or you can buy them out.</li>
        </ul>
        <label>Company name<input autoFocus value={name} onChange={e => setName(e.target.value)} maxLength={30} /></label>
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
  const [tab, setTab] = useState<Tab>('Project')
  const [selected, setSelected] = useState<number | null>(null)
  const [preset, setPreset] = useState<Preset | null>(null)
  const [arranging, setArranging] = useState(false)
  const [muted, setMutedUi] = useState(isMuted)
  const [party, setParty] = useState(0)
  const review = s.lastReview !== null ? s.games.find(g => g.id === s.lastReview) : null
  const celebrate = () => { setParty(Date.now()); setTimeout(() => setParty(0), 3500) }
  const lastWeek = s.ledger.at(-1)
  const net = lastWeek ? lastWeek.income - lastWeek.expenses : 0
  const pulse = tutorialTab(s)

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

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">🎮 {s.company}</div>
        <div className="kpis">
          <span title="Date">📅 {E.dateLabel(s)}</span>
          <span className={s.cash < 0 ? 'neg' : ''} title="Cash">💰 {money(s.cash)}{lastWeek && <small className={`net ${net >= 0 ? 'up' : 'down'}`} title="Last week's net">{net >= 0 ? '▲' : '▼'} {money(Math.abs(net))}</small>}</span>
          <span title="Fans">❤️ {s.fans.toLocaleString()}</span>
          <span title="Research points">🔬 {Math.floor(s.rp)}</span>
          <span title="Reputation (recent review average)">⭐ {E.reputation(s).toFixed(1)}</span>
          <span className="trend" title="Current market trend">🔥 {GENRE_BY_ID[s.trend.genre].name} / {TOPIC_BY_ID[s.trend.topic].name}</span>
        </div>
        <div className="speed" role="group" aria-label="Game speed">
          {['⏸', '▶', '⏩', '⏭'].map((icon, i) => (
            <button key={i} className={speed === i ? 'on' : ''} onClick={() => { sfx.click(); setSpeed(i) }} title={['Pause (space)', 'Normal (1)', 'Fast (2)', 'Fastest (3)'][i]}>{icon}</button>
          ))}
          <button onClick={() => { setMuted(!muted); setMutedUi(!muted); if (muted) sfx.click() }} title={muted ? 'Unmute' : 'Mute'} aria-label={muted ? 'Unmute sound' : 'Mute sound'}>{muted ? '🔇' : '🔊'}</button>
        </div>
      </header>

      <main className="layout">
        <section className="stage">
          <Office s={s} onSelect={selectEmp} editing={arranging} />
          <div className="stage-tools">
            <button className={arranging ? 'primary' : ''} onClick={() => setArranging(a => !a)}>{arranging ? '✓ Done arranging' : '✏️ Arrange office'}</button>
            {arranging && <button className="ghost" onClick={() => act(E.resetLayout)}>Reset layout</button>}
          </div>
          {arranging && <div className="arrange-hint">Drag desks and perks. Teammates seated together work up to 8% faster, and each perk within reach adds 4% (max 12%).</div>}
          {lastWeek && speed > 0 && net !== 0 && <div key={lastWeek.week} className={`cash-float ${net > 0 ? 'up' : 'down'}`}>{net > 0 ? '+' : '-'}{money(Math.abs(net))}</div>}
          {speed === 0 && !review && !s.event && !arranging && <div className="paused">Paused — press ▶ or space</div>}
        </section>
        <section className="panel">
          <nav className="tabs">
            {TABS.filter(t => t !== 'Hardware' || E.year(s) >= 12 || s.consoles.length > 0).map(t => (
              <button key={t} className={`${tab === t ? 'on' : ''} ${pulse === t && tab !== t ? 'pulse' : ''}`} onClick={() => setTab(t)}>
                {t}{t === 'Live Ops' && liveCount > 0 ? ` (${liveCount})` : ''}{t === 'Project' && s.projects.some(p => p.phase === 'polish' && !p.contract) ? ' ✅' : ''}
              </button>
            ))}
          </nav>
          <div className="panel-body">
            <Coach s={s} speed={speed} tab={tab} setTab={t => setTab(t as Tab)} />
            {tab === 'Project' && <ProjectPanel s={s} preset={preset} clearPreset={() => setPreset(null)} />}
            {tab === 'Catalog' && <CatalogPanel s={s} onPlan={p => { setPreset(p); setTab('Project') }} />}
            {tab === 'Live Ops' && <LiveOpsPanel s={s} />}
            {tab === 'Staff' && <StaffPanel s={s} selected={selected} />}
            {tab === 'Research' && <ResearchPanel s={s} />}
            {tab === 'Company' && <CompanyPanel s={s} />}
            {tab === 'Market' && <MarketPanel s={s} />}
            {tab === 'Hardware' && <HardwarePanel s={s} />}
            {tab === 'Timeline' && <TimelinePanel s={s} />}
            {tab === 'News' && <NewsPanel s={s} />}
            {tab === 'Help' && <HelpPanel />}
          </div>
        </section>
      </main>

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
            <h1>💸 Bankrupt</h1>
            <p>{s.company} ran out of money in {E.dateLabel(s)} after releasing {s.games.length} games.</p>
            <button className="primary big" onClick={() => restart(s.company)}>Try again</button>
          </div>
        </div>
      )}

      {fresh && <Welcome />}
    </div>
  )
}
