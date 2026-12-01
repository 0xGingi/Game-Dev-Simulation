import { REGIONS } from '../sim/data'
import { EsportsBox } from './EsportsBox'
import * as E from '../sim/engine'
import type { Game, State } from '../sim/types'
import { act } from '../store'
import { Bar, Spark, Stat } from './bits'
import { money, num, pct } from './format'
import { Icon } from './icons'

const MODEL = { sub: 'Subscription', f2p: 'Free-to-play', b2p: 'Buy-to-play' }

function MmoCard({ s, g }: { s: State; g: Game }) {
  const m = g.mmo!
  const team = s.employees.filter(e => e.assignment === `live:${g.id}`)
  const idle = s.employees.filter(e => e.assignment === 'idle' && !e.away)
  const rate = team.filter(e => !e.away).reduce((sum, e) => sum + E.contentRate(s, e), 0)
  const patchNeed = E.patchNeed(m)
  const upkeep = E.totalServers(m) * E.serverCost(s) + team.reduce((sum, e) => sum + e.salary, 0)
  const income = g.history.at(-1) ?? 0
  const loadColor = m.lastLoad > 1 ? 'var(--bad)' : m.lastLoad > 0.85 ? 'var(--ok)' : 'var(--good)'

  return (
    <div className="card mmo">
      <div className="row between">
        <div>
          <h3>{g.name}</h3>
          <p className="muted">{MODEL[m.model]} · live {m.weeksLive} weeks · v{m.expansions + 1}.{m.patchNo}</p>
        </div>
        <div className="stats">
          <Stat label="Players">{num(m.players)}</Stat>
          <Stat label="Peak">{num(m.peak)}</Stat>
          <Stat label="Lapsed">{num(m.lapsed)}</Stat>
        </div>
      </div>
      <Spark data={m.history.slice(-104)} color="var(--accent)" />

      <div className="grid2">
        <div>
          <h4>World health</h4>
          <div className="mini-row"><span>Satisfaction</span><Bar value={m.satisfaction} color={m.satisfaction > 60 ? 'var(--good)' : m.satisfaction > 40 ? 'var(--ok)' : 'var(--bad)'} label={Math.round(m.satisfaction)} /></div>
          <div className="mini-row"><span>Freshness</span><Bar value={m.freshness} color="var(--accent)" label={Math.round(m.freshness)} /></div>
          <div className="mini-row"><span>Peak load</span><Bar value={m.lastLoad} max={1.5} color={loadColor} label={pct(m.lastLoad)} /></div>
          <div className="mini-row"><span title="Share of the world's players with a local server">Coverage</span><Bar value={E.coverage(m)} max={1} color="var(--accent)" label={pct(E.coverage(m))} /></div>
          <div className="mini-row"><span>Bugs</span><b>{Math.round(g.bugs)}</b></div>
          <h4>Regions <small className="muted">{money(E.serverCost(s))}/wk per server</small>
            <button className="ghost small" onClick={() => act(st => E.autoSize(st, g.id))}>Auto-size all</button></h4>
          {REGIONS.map(r => {
            const n = m.regions[r.id]
            if (n === undefined) return (
              <div key={r.id} className="region closed">
                <span>{r.name} <small className="muted">{pct(r.share)} of players</small></span>
                <button disabled={s.cash < E.regionCost(s, r.id)} onClick={() => act(st => E.openRegion(st, g.id, r.id))}>Open · {money(E.regionCost(s, r.id) + 4 * E.serverCost(s))}</button>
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
        </div>
        <div>
          <h4>Monetization <small className="muted">pain {pct(Math.min(1, E.monetizationPain(m)))}</small></h4>
          {m.model === 'sub' && (
            <label className="slider"><span>Sub / month</span>
              <input type="range" min={5} max={30} value={m.subPrice} onChange={e => act(st => E.setMmo(st, g.id, { subPrice: +e.target.value }))} /><b>${m.subPrice}</b>
            </label>
          )}
          <label className="slider"><span>Cash shop</span>
            <input type="range" min={0} max={100} value={Math.round(m.shop * 100)} onChange={e => act(st => E.setMmo(st, g.id, { shop: +e.target.value / 100 }))} /><b>{pct(m.shop)}</b>
          </label>
          <div className="stats">
            <Stat label="Revenue / wk">{money(income)}</Stat>
            <Stat label="Upkeep / wk">{money(upkeep)}</Stat>
          </div>
          <h4>Content pipeline <small className="muted">{rate.toFixed(1)} pts/wk</small></h4>
          <div className="mini-row"><span>Next patch</span><Bar value={m.content} max={patchNeed} label={`${Math.round(m.content)}/${patchNeed}`} /></div>
          {m.expansion && <div className="mini-row"><span>Expansion</span><Bar value={m.expansion.progress} max={m.expansion.need} color="var(--hype)" label={`${Math.round(m.expansion.progress)}/${m.expansion.need}`} /></div>}
        </div>
      </div>

      <EsportsBox s={s} g={g} />
      <h4>Live team ({team.length})</h4>
      <div className="chips">
        {team.map(e => (
          <span key={e.id} className="chip on">{e.name}{e.away ? ' (away)' : ''}
            <button className="x" onClick={() => act(st => E.assign(st, e.id, 'idle'))} aria-label={`Remove ${e.name}`}>×</button>
          </span>
        ))}
        {idle.length > 0 && (
          <select value="" onChange={e => e.target.value && act(st => E.assign(st, +e.target.value, `live:${g.id}`))}>
            <option value="">+ Assign idle staff…</option>
            {idle.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        )}
      </div>
      {!team.length && <p className="error">No live team: content will go stale and players will leave.</p>}

      <div className="row wrap actions">
        <button disabled={!!m.expansion || s.cash < E.expansionCost(s)} onClick={() => act(st => E.startExpansion(st, g.id))}><Icon name="box" /> Start expansion <small>{money(E.expansionCost(s))}</small></button>
        <button disabled={m.eventCooldown > 0 || s.cash < E.eventCost(g)} onClick={() => act(st => E.runEvent(st, g.id))}>
          <Icon name="party" /> {m.eventCooldown > 0 ? `Event cooldown ${m.eventCooldown}w` : 'Run in-game event'} <small>{money(E.eventCost(g))}</small>
        </button>
        {m.model !== 'f2p' && <button onClick={() => confirm('Convert to free-to-play? This cannot be undone.') && act(st => E.goFreeToPlay(st, g.id))}><Icon name="gift" /> Go free-to-play</button>}
        <button className="danger ghost" onClick={() => confirm(`Shut down "${g.name}" forever?`) && act(st => E.sunset(st, g.id))}>Sunset servers</button>
      </div>
    </div>
  )
}

export function LiveOpsPanel({ s }: { s: State }) {
  const live = s.games.filter(g => g.mmo?.online)
  if (!live.length) return <p className="empty">No live games. Research MMO development to run persistent online worlds — then keep them alive with servers, patches, expansions and events.</p>
  return <div>{live.map(g => <MmoCard key={g.id} s={s} g={g} />)}</div>
}
