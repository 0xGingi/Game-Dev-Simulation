import { useState } from 'react'
import { MMO_EVENTS, MMO_FEATURES, REGIONS, SERVER_TIERS, type MmoEffects } from '../sim/data'
import * as E from '../sim/engine'
import type { Game, State } from '../sim/types'
import { act } from '../store'
import { Bar, Spark, Stat } from './bits'
import { EsportsBox } from './EsportsBox'
import { money, num, pct } from './format'
import { Icon } from './icons'
import { ask } from './ask'
import { Select } from './Select'

const MODEL = { sub: 'Subscription', f2p: 'Free-to-play', b2p: 'Buy-to-play' }
const SECTIONS = ['Overview', 'Development', 'Features', 'Events', 'Servers', 'Business'] as const
type Section = (typeof SECTIONS)[number]

/** Plain-language summary of what a feature does. */
function fxText(fx: MmoEffects) {
  const p = (v: number) => `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}%`
  return [
    fx.sat && `+${fx.sat} satisfaction`,
    fx.churn && `${p(fx.churn)} players quitting`,
    fx.joins && `${p(fx.joins)} new players`,
    fx.potential && `${p(fx.potential)} reachable audience`,
    fx.wom && `${p(fx.wom)} word of mouth`,
    fx.decay && `content stays fresh ${Math.round(-fx.decay * 100)}% longer`,
    fx.shop && `${p(fx.shop)} cash-shop revenue`,
    fx.revenue && `${p(fx.revenue)} all revenue`,
    fx.returning && `${p(fx.returning)} lapsed players returning`,
    fx.viewers && `${p(fx.viewers)} esports viewers`,
    fx.pain && 'players feel it in their wallet',
  ].filter(Boolean).join(' · ')
}

function Overview({ s, g }: { s: State; g: Game }) {
  const m = g.mmo!
  const team = s.employees.filter(e => e.assignment === `live:${g.id}`)
  const upkeep = E.totalServers(m) * E.serverCost(s, m) + team.reduce((sum, e) => sum + e.salary, 0)
  const gap = E.engineGap(s, g)
  const loadColor = m.lastLoad > 1 ? 'var(--bad)' : m.lastLoad > 0.85 ? 'var(--ok)' : 'var(--good)'
  return (
    <>
      <Spark data={m.history.slice(-104)} color="var(--phosphor)" />
      <div className="grid2">
        <div>
          <h4>World health</h4>
          <div className="mini-row"><span>Satisfaction</span><Bar value={m.satisfaction} color={m.satisfaction > 60 ? 'var(--good)' : m.satisfaction > 40 ? 'var(--ok)' : 'var(--bad)'} label={Math.round(m.satisfaction)} /></div>
          <div className="mini-row"><span>Freshness</span><Bar value={m.freshness} color="var(--accent)" label={Math.round(m.freshness)} /></div>
          <div className="mini-row"><span>Peak load</span><Bar value={m.lastLoad} max={1.5} color={loadColor} label={pct(m.lastLoad)} /></div>
          <div className="mini-row"><span title="Share of the world's players with a local server">Coverage</span><Bar value={E.coverage(m)} max={1} color="var(--accent)" label={pct(E.coverage(m))} /></div>
          <div className="mini-row"><span>Bugs</span><b>{Math.round(g.bugs)}</b></div>
        </div>
        <div>
          <h4>This week</h4>
          <div className="stats">
            <Stat label="Revenue">{money(g.history.at(-1) ?? 0)}</Stat>
            <Stat label="Upkeep">{money(upkeep)}</Stat>
          </div>
          <h4>Engine</h4>
          <p className={gap > 0 ? 'error' : 'muted'}>
            Runs on {m.engine.name} ({E.genreQuality(m.engine.levels, g.genre).toFixed(1)} for this genre, era expects {E.eraLevel(E.year(s))}). {gap > 0.5 ? 'Behind the times — players notice, and fewer new ones try it.' : 'Looks modern for its era.'}
          </p>
          <h4>Live team</h4>
          <p className="muted">{team.length ? `${team.length} people · ${m.work ? `building ${E.workLabel(s, m.work)}` : 'all hands on patches'}` : 'Nobody is assigned — the world will go stale.'}</p>
        </div>
      </div>
    </>
  )
}

function Development({ s, g }: { s: State; g: Game }) {
  const m = g.mmo!
  const team = s.employees.filter(e => e.assignment === `live:${g.id}`)
  const idle = s.employees.filter(e => e.assignment === 'idle' && !e.away)
  const rate = E.liveRate(s, g)
  const up = E.engineUpgrade(s, g)
  const eta = E.workEta(s, g)
  return (
    <>
      <h4>Live team <small className="muted">{rate.toFixed(1)} content points / week</small></h4>
      <div className="chips">
        {team.map(e => (
          <span key={e.id} className="chip on">{e.name}{e.away ? ' (away)' : ''}
            <button className="x" onClick={() => act(st => E.assign(st, e.id, 'idle'))} aria-label={`Remove ${e.name}`}>×</button>
          </span>
        ))}
        {idle.length > 0 && (
          <Select value="" inline placeholder="+ Assign idle staff…" label={`Assign someone to ${g.name}`} onChange={v => act(st => E.assign(st, +v, `live:${g.id}`))}
            options={idle.map(e => ({ value: String(e.id), label: e.name, hint: `${Math.round(E.contentRate(s, e) * 10) / 10} pts/wk` }))} />
        )}
      </div>
      {!team.length && <p className="error">No live team: content will go stale and players will leave.</p>}

      <h4>Where the team's time goes</h4>
      <label className="slider"><span>Big work</span>
        <input type="range" min={20} max={90} value={Math.round(m.focus * 100)} onChange={e => act(st => E.setMmo(st, g.id, { focus: +e.target.value / 100 }))} aria-label="Share of the team on big work" />
        <b>{pct(m.focus)}</b>
      </label>
      <p className="muted small-print">The rest goes to regular content patches. With nothing big in progress, everyone patches.</p>
      <div className="mini-row"><span>Next patch</span><Bar value={m.content} max={E.patchNeed(m)} label={`${Math.round(m.content)}/${E.patchNeed(m)}`} /></div>

      <h4>In progress</h4>
      {m.work ? (
        <div className="card">
          <div className="row between">
            <b>{E.workLabel(s, m.work)}</b>
            <button className="ghost danger" onClick={() => ask('Shelve this work? Progress and money spent are lost.', () => act(st => E.cancelWork(st, g.id)))}>Shelve</button>
          </div>
          <Bar value={m.work.progress} max={m.work.need} color="var(--hype)" label={`${Math.round(m.work.progress)}/${m.work.need}`} />
          <p className="muted small-print">{Number.isFinite(eta) ? `About ${eta} week${eta === 1 ? '' : 's'} left at this pace.` : 'Stalled — assign a live team.'}</p>
        </div>
      ) : <p className="muted">Nothing big in progress. Start an expansion, an engine upgrade, or a feature.</p>}

      <div className="research-grid">
        <div className="card research">
          <b><Icon name="box" /> Expansion {m.expansions + 1}</b>
          <p className="muted">A big content drop: fresh world, a wave of returning players{m.model !== 'f2p' ? ', and box sales' : ''}. {250 + m.expansions * 100} content points.</p>
          <button disabled={!!m.work || s.cash < E.expansionCost(s)} onClick={() => act(st => E.startExpansion(st, g.id))}>Start · {money(E.expansionCost(s))}</button>
        </div>
        <div className="card research">
          <b><Icon name="sparkle" /> Engine upgrade</b>
          {up
            ? <p className="muted">Move from {m.engine.name} to {up.target.name} ({up.changes}): better tech, happier players and a wave of returning ones. Networking fits more players per server; Tools speed up the live team. {up.need} content points.</p>
            : <p className="muted">{E.engineUpgradeNote(s, g)}</p>}
          <button disabled={!up || !!m.work || s.cash < (up?.cost ?? 0)} onClick={() => act(st => E.startEngineUpgrade(st, g.id))}>{up ? `Upgrade · ${money(up.cost)}` : 'Up to date'}</button>
        </div>
      </div>
    </>
  )
}

function Features({ s, g }: { s: State; g: Game }) {
  const m = g.mmo!
  return (
    <>
      <p className="muted">Features are built by the live team, one big job at a time. {m.features.length}/{MMO_FEATURES.length} built.</p>
      <div className="research-grid">
        {MMO_FEATURES.map(f => {
          const built = m.features.includes(f.id)
          const building = m.work?.kind === 'feature' && m.work.id === f.id
          const why = E.featureBlocker(s, m, f)
          return (
            <div key={f.id} className={`card research ${built ? 'current' : why && why !== 'Not enough cash' && why !== 'The live team is busy' ? 'locked' : ''}`}>
              <b>{built && <Icon name="badgeCheck" size={16} />} {f.name}</b>
              <p className="muted">{f.desc}</p>
              <small className="fx">{fxText(f.fx)}</small>
              {built ? <span className="tag">Built</span>
                : building ? <span className="tag">In progress</span>
                : <button disabled={!!why} title={why ?? ''} onClick={() => act(st => E.startFeature(st, g.id, f.id))}>
                    {why && why !== 'Not enough cash' ? why : `Build · ${money(E.featureCost(s, f))}`} <small>{f.need} pts</small>
                  </button>}
            </div>
          )
        })}
      </div>
    </>
  )
}

function Events({ s, g }: { s: State; g: Game }) {
  return (
    <div className="research-grid">
      {MMO_EVENTS.map(ev => {
        const why = E.eventBlocker(s, g, ev.id)
        return (
          <div key={ev.id} className={`card research ${why?.startsWith('Needs') ? 'locked' : ''}`}>
            <b><Icon name="party" /> {ev.name}</b>
            <p className="muted">{ev.desc}</p>
            <small className="fx">+{ev.fresh} freshness · +{ev.sat} satisfaction · {Math.round(ev.back * 100)}% of lapsed players return{ev.joins ? ' · new players' : ''} · every {ev.cooldown} wk</small>
            <button disabled={!!why} onClick={() => act(st => E.runEvent(st, g.id, ev.id))}>{why && why !== 'Not enough cash' ? why : `Run · ${money(E.liveEventCost(s, g, ev.id))}`}</button>
          </div>
        )
      })}
    </div>
  )
}

function Servers({ s, g }: { s: State; g: Game }) {
  const m = g.mmo!
  const up = E.serverUpgrade(s, g)
  return (
    <>
      <div className="card">
        <div className="row between">
          <span><b>{SERVER_TIERS[m.serverTier - 1].name}</b> <small className="muted">tier {m.serverTier}/{SERVER_TIERS.length} · {num(E.serverCapacity(s, m))} players per server</small></span>
          {up && <button disabled={!!up.blocked} title={up.blocked ?? ''} onClick={() => act(st => E.upgradeServers(st, g.id))}>{up.blocked && up.blocked !== 'Not enough cash' ? up.blocked : `${up.name} · ${money(up.cost)}`}</button>}
        </div>
        <p className="muted small-print">Better hardware packs more players per server, crashes less and keeps players happier. Networking in the engine adds capacity too.</p>
      </div>
      <div className="row between">
        <p className="muted">{money(E.serverCost(s, m))}/wk per server · keep each region under 85% load.</p>
        <button className="small" onClick={() => act(st => E.autoSize(st, g.id))}>Auto-size all</button>
      </div>
      {REGIONS.map(r => {
        const n = m.regions[r.id]
        if (n === undefined) return (
          <div key={r.id} className="region closed">
            <span>{r.name} <small className="muted">{pct(r.share)} of players</small></span>
            <button disabled={s.cash < E.regionCost(s, r.id)} onClick={() => act(st => E.openRegion(st, g.id, r.id))}>Open · {money(E.regionCost(s, r.id) + 4 * E.serverCost(s, m))}</button>
          </div>
        )
        const load = E.regionLoad(s, m, r.id)
        return (
          <div key={r.id} className="region">
            <span>{r.name}</span>
            <Bar value={load} max={1.5} color={load > 1 ? 'var(--bad)' : load > 0.85 ? 'var(--ok)' : 'var(--good)'} label={`${pct(load)} · ${num(E.regionPlayers(m, r.id))}`} />
            <span className="row">
              <button onClick={() => act(st => E.setServers(st, g.id, r.id, n - 1))} aria-label={`Fewer ${r.name} servers`}>−</button>
              <b className="count">{n}</b>
              <button onClick={() => act(st => E.setServers(st, g.id, r.id, n + 1))} aria-label={`More ${r.name} servers`}>+</button>
            </span>
          </div>
        )
      })}
    </>
  )
}

function Business({ s, g }: { s: State; g: Game }) {
  const m = g.mmo!
  const ports = E.portTargets(s, g)
  return (
    <>
      <h4>Platforms <small className="muted">{g.platforms.map(gp => E.platformById(s, gp.id).name).join(', ')}</small></h4>
      {ports.length > 0
        ? <Select value="" inline placeholder="Launch on another platform…" label={`Port ${g.name} to another platform`} onChange={v => act(st => E.port(st, g.id, v))}
            options={ports.map(p => ({ value: p.id, label: p.name, hint: `${money(E.portCost(s, g, p.id))} · ${num(E.platformUsers(s, p))} users`, disabled: s.cash < E.portCost(s, g, p.id) }))} />
        : <p className="muted">No other online-capable platforms right now. New consoles arrive over the years.</p>}
      <p className="muted small-print">Each platform adds its players to the world's potential audience. Add servers to match.</p>
      <h4>Monetization <small className="muted">player pain {pct(Math.min(1, E.monetizationPain(m)))}</small></h4>
      {m.model === 'sub' && (
        <label className="slider"><span>Sub / month</span>
          <input type="range" min={5} max={30} value={m.subPrice} onChange={e => act(st => E.setMmo(st, g.id, { subPrice: +e.target.value }))} /><b>${m.subPrice}</b>
        </label>
      )}
      <label className="slider"><span>Cash shop</span>
        <input type="range" min={0} max={100} value={Math.round(m.shop * 100)} onChange={e => act(st => E.setMmo(st, g.id, { shop: +e.target.value / 100 }))} /><b>{pct(m.shop)}</b>
      </label>
      <EsportsBox s={s} g={g} />
      <div className="row wrap actions">
        {m.model !== 'f2p' && <button onClick={() => ask('Convert to free-to-play? This cannot be undone.', () => act(st => E.goFreeToPlay(st, g.id)))}><Icon name="gift" /> Go free-to-play</button>}
        <button className="danger ghost" onClick={() => ask(`Shut down "${g.name}" forever?`, () => act(st => E.sunset(st, g.id)))}>Sunset servers</button>
      </div>
    </>
  )
}

function MmoCard({ s, g }: { s: State; g: Game }) {
  const m = g.mmo!
  const [section, setSection] = useState<Section>('Overview')
  return (
    <div className="card mmo">
      <div className="row between">
        <div>
          <h3>{g.name}</h3>
          <p className="muted">{MODEL[m.model]} · live {m.weeksLive} weeks · v{m.expansions + 1}.{m.patchNo} · {m.engine.name}</p>
        </div>
        <div className="stats">
          <Stat label="Players">{num(m.players)}</Stat>
          <Stat label="Peak">{num(m.peak)}</Stat>
          <Stat label="Lapsed">{num(m.lapsed)}</Stat>
        </div>
      </div>
      <div className="segmented" role="tablist" aria-label={`${g.name} sections`}>
        {SECTIONS.map(t => (
          <button key={t} role="tab" aria-selected={section === t} className={section === t ? 'on' : ''} onClick={() => setSection(t)}>
            {t}{t === 'Development' && m.work ? ' •' : ''}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {section === 'Overview' && <Overview s={s} g={g} />}
        {section === 'Development' && <Development s={s} g={g} />}
        {section === 'Features' && <Features s={s} g={g} />}
        {section === 'Events' && <Events s={s} g={g} />}
        {section === 'Servers' && <Servers s={s} g={g} />}
        {section === 'Business' && <Business s={s} g={g} />}
      </div>
    </div>
  )
}

export function LiveOpsPanel({ s }: { s: State }) {
  const live = s.games.filter(g => g.mmo?.online)
  if (!live.length) return <p className="empty">No live games. Research MMO development to run persistent online worlds — then keep them alive with servers, patches, features, engine upgrades, events and expansions.</p>
  return <div>{live.map(g => <MmoCard key={g.id} s={s} g={g} />)}</div>
}
