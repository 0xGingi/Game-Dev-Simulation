import { useState } from 'react'
import { GENRE_BY_ID, SIZE_BY_ID, TOPIC_BY_ID } from '../sim/data'
import * as E from '../sim/engine'
import type { Game, State } from '../sim/types'
import { act } from '../store'
import { Bar, NumberField, Score, Spark, Stat } from './bits'
import { money, num, pct } from './format'
import { EsportsBox } from './EsportsBox'
import type { Preset } from './ProjectPanel'
import { Icon } from './icons'
import { Select } from './Select'
import { ask } from './ask'

function GameCard({ s, g, onPlan }: { s: State; g: Game; onPlan: (p: Preset) => void }) {
  const ports = E.portTargets(s, g)
  const lastWeek = g.history.at(-1) ?? 0
  const age = E.week(s) - g.releaseWeek
  const profit = g.revenue - g.cost
  const support = s.employees.filter(e => e.assignment === `support:${g.id}`)
  const idle = s.employees.filter(e => e.assignment === 'idle' && !e.away)
  const full = s.projects.length >= E.maxProjects(s)
  return (
    <div className="card game">
      <div className="row between">
        <div>
          <h3>{g.name} {g.mmo && <span className="tag">MMO{g.mmo.online ? '' : ' · offline'}</span>}{g.kind === 'remaster' && <span className="tag">Remaster</span>}{g.openSource && <span className="tag">Open source</span>}{E.inService(s, g) && <span className="tag">In {s.service!.name}</span>}</h3>
          <p className="muted">{SIZE_BY_ID[g.size].name} {TOPIC_BY_ID[g.topic].name} {GENRE_BY_ID[g.genre].name} · {age} weeks on sale{g.entry > 1 ? ` · entry #${g.entry} in series` : ''}</p>
          <div className="chips small">
            {g.platforms.map(p => { const pl = E.platformById(s, p.id); return <span key={p.id} className="chip on" style={{ '--c': pl.color } as React.CSSProperties}>{pl.name}</span> })}
            {g.indie ? <span className="chip">Published · made by {g.studio} · you keep {pct(1 - g.pubCut)}</span> : g.pubName && <span className="chip">{g.pubName} · {pct(g.pubCut)}</span>}
            {g.studio && !g.indie && <span className="chip">Made by {g.studio}</span>}
            {g.modTools && <span className="chip on"><Icon name="wrench" size={14} /> Mod tools</span>}
            {g.dlc.count > 0 && <span className="chip on">{g.dlc.count} DLC</span>}
            {g.awards.map(a => <span key={a} className="chip on award"><Icon name="trophy" size={14} /> {a}</span>)}
          </div>
        </div>
        <div className="scores">
          <Score v={g.score} />
          <small className="muted" title="Player sentiment, improved by patches, support and DLC">users {g.userScore.toFixed(1)}</small>
        </div>
      </div>
      <Spark data={g.history.slice(-104)} color={profit >= 0 ? 'var(--good)' : 'var(--bad)'} />
      <div className="stats">
        <Stat label="This week">{money(lastWeek)}</Stat>
        <Stat label="Units">{num(g.units)}</Stat>
        <Stat label="Revenue">{money(g.revenue)}</Stat>
        <Stat label="Profit">{money(profit)}</Stat>
      </div>
      <div className="row wrap actions">
        {!g.mmo && <>
          <label className="inline">Price $<NumberField value={g.price} min={1} max={200} label={`${g.name} price`} onChange={v => act(st => E.setPrice(st, g.id, v))} /></label>
          <button disabled={g.discountCooldown > 0} onClick={() => act(st => E.discount(st, g.id))}>
            <Icon name="tag" /> {g.discountWeeks > 0 ? 'On sale!' : g.discountCooldown > 0 ? `Sale cooldown ${g.discountCooldown}w` : '50% off sale'}
          </button>
          <button disabled={g.bugs < 1 || s.cash < E.patchCost(g)} onClick={() => act(st => E.patch(st, g.id))} title="Fixes 60% of remaining bugs, lifts player sentiment">
            <Icon name="bandage" /> Patch ({Math.round(g.bugs)} bugs) <small>{money(E.patchCost(g))}</small>
          </button>
        </>}
        {ports.length > 0 && (
          <Select value="" inline placeholder="Port to…" label={`Port ${g.name} to another platform`} onChange={v => act(st => E.port(st, g.id, v))}
            options={ports.map(p => ({ value: p.id, label: p.name, hint: `${money(E.portCost(s, g, p.id))} · ${num(E.platformUsers(s, p))} users`, disabled: s.cash < E.portCost(s, g, p.id) }))} />
        )}
        {!g.indie && <button onClick={() => onPlan({ kind: 'sequel', ref: g.id })} disabled={full} title={full ? 'All project slots are busy' : ''}><Icon name="sequel" /> Make a sequel</button>}
        {E.canRemaster(s, g) && <button onClick={() => onPlan({ kind: 'remaster', ref: g.id })} disabled={full}><Icon name="sparkle" /> Remaster</button>}
        {E.canOpenSource(s, g) && (
          <button className="ghost" title="Release the source code to the community" onClick={() => ask(
            `Open-source "${g.name}"? You gain about ${E.openGameFans(g).toLocaleString()} fans, the community ports it to every platform for free (now and in future), and its long tail sells 50% more. You can no longer make DLC or a remaster for it. This cannot be undone.`,
            () => act(st => E.openSourceGame(st, g.id)), { confirmLabel: 'Open-source it', danger: true })}>
            <Icon name="gift" /> Open source
          </button>
        )}
      </div>
      {!g.mmo && <EsportsBox s={s} g={g} />}
      {!g.mmo && g.openSource && <p className="muted small-print">Open source: the community keeps this game alive and ports it to new platforms as they launch.</p>}
      {!g.mmo && !g.openSource && !g.indie && (
        <div className="support">
          <div className="row between">
            <b>Post-launch support</b>
            <button disabled={g.dlc.active || g.dlc.count >= E.MAX_DLC || s.cash < E.dlcCost(s, g)} onClick={() => act(st => E.startDlc(st, g.id))}>
              <Icon name="box" /> {g.dlc.count >= E.MAX_DLC ? 'DLC maxed' : `Plan DLC ${g.dlc.count + 1}`} <small>{money(E.dlcCost(s, g))}</small>
            </button>
          </div>
          {g.dlc.active && <div className="mini-row"><span>DLC {g.dlc.count + 1}</span><Bar value={g.dlc.progress} max={g.dlc.need} color="var(--hype)" label={`${Math.round(g.dlc.progress)}/${g.dlc.need}`} /></div>}
          <div className="chips">
            {support.map(e => (
              <span key={e.id} className="chip on">{e.name}
                <button className="x" onClick={() => act(st => E.assign(st, e.id, 'idle'))} aria-label={`Remove ${e.name}`}>×</button>
              </span>
            ))}
            {idle.length > 0 && (
              <Select value="" inline placeholder="+ Assign idle staff…" label={`Assign someone to support ${g.name}`} onChange={v => act(st => E.assign(st, +v, `support:${g.id}`))}
                options={idle.map(e => ({ value: String(e.id), label: e.name }))} />
            )}
          </div>
          {g.dlc.count < E.MAX_DLC && (
            <label className="toggle">
              <input type="checkbox" checked={!!g.dlc.auto} onChange={e => act(st => E.setAutoDlc(st, g.id, e.target.checked))} />
              Keep making DLC <small className="muted">starts the next one automatically while a support team is assigned{g.dlc.count < E.MAX_DLC ? ` · ${E.MAX_DLC - g.dlc.count} left` : ''}</small>
            </label>
          )}
          {support.length > 0 && !g.dlc.active && <small className="muted">{g.dlc.auto && s.cash < E.dlcCost(s, g) ? 'Waiting for cash to fund the next DLC. Fixing bugs meanwhile.' : 'The support team is fixing bugs for free while no DLC is planned.'}</small>}
        </div>
      )}
    </div>
  )
}

export function CatalogPanel({ s, onPlan }: { s: State; onPlan: (p: Preset) => void }) {
  const [sort, setSort] = useState<'new' | 'week' | 'score' | 'revenue'>('new')
  if (!s.games.length) return <p className="empty">No games released yet. Your catalog will keep earning long after launch.</p>
  const weekly = s.games.reduce((sum, g) => sum + (g.history.at(-1) ?? 0), 0)
  const tail = s.games.filter(g => E.week(s) - g.releaseWeek > 26).reduce((sum, g) => sum + (g.history.at(-1) ?? 0), 0)
  const todo = E.allPorts(s)
  const cost = todo.reduce((sum, x) => sum + x.cost, 0)
  const key = { new: (g: Game) => g.releaseWeek, week: (g: Game) => g.history.at(-1) ?? 0, score: (g: Game) => g.score, revenue: (g: Game) => g.revenue }[sort]
  return (
    <div>
      <div className="stats summary">
        <Stat label="Games">{s.games.length}</Stat>
        <Stat label="Catalog revenue / wk">{money(weekly)}</Stat>
        <Stat label="Back catalog (6mo+) / wk">{money(tail)}</Stat>
        <Stat label="Lifetime revenue">{money(s.games.reduce((sum, g) => sum + g.revenue, 0))}</Stat>
      </div>
      <div className="row end">
        {todo.length > 0 && (
          <button onClick={() => ask(
            `Port ${todo.length} missing version${todo.length > 1 ? 's' : ''} for ${money(cost)}?${cost > s.cash ? ' You can’t afford all of them: newest games go first and the rest are skipped.' : ''}`,
            () => act(st => E.portAll(st)), { confirmLabel: 'Port all' })}>
            <Icon name="box" /> Port all to every platform <small>{todo.length} · {money(cost)}</small>
          </button>
        )}
        <span className="muted">Sort</span>
        <Select<typeof sort> value={sort} inline label="Sort games" onChange={setSort}
          options={[{ value: 'new', label: 'Newest' }, { value: 'week', label: 'This week' }, { value: 'score', label: 'Score' }, { value: 'revenue', label: 'Lifetime revenue' }]} />
      </div>
      {[...s.games].sort((a, b) => key(b) - key(a)).map(g => <GameCard key={g.id} s={s} g={g} onPlan={onPlan} />)}
    </div>
  )
}
