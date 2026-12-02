import { useState } from 'react'
import { CONSOLE_TIERS } from '../sim/data'
import * as E from '../sim/engine'
import type { Console, State } from '../sim/types'
import { act } from '../store'
import { NumberField, Spark, Stat } from './bits'
import { money, num } from './format'
import { Icon } from './icons'
import { ask } from './ask'
import { Select } from './Select'

const TIERS = Object.keys(CONSOLE_TIERS) as E.Tier[]

function Designer({ s }: { s: State }) {
  const [name, setName] = useState(`${s.company.split(' ')[0]} Box`)
  const [tier, setTier] = useState<E.Tier>('standard')
  const [price, setPrice] = useState(() => E.refPrice(s, 'standard'))
  const [err, setErr] = useState<string | null>(null)
  const [pred, setPred] = useState<string>(() => s.consoles.at(-1)?.id ?? '')
  const [bc, setBc] = useState(true)
  const backCompat = !!pred && bc
  const blocker = E.canDesignConsole(s, tier, backCompat)
  const unit = E.unitCostFor(s, tier, backCompat)
  return (
    <div className="card">
      <h3>Design a console</h3>
      <p className="muted">R&D takes {E.CONSOLE_DEV_WEEKS} weeks. Your console's audience is the number of units you actually sell, and its library of your games is what sells it. Rivals pay royalties to publish on it.</p>
      <div className="row">
        <label className="grow">Name<input value={name} onChange={e => setName(e.target.value)} maxLength={24} /></label>
        <label className="grow">Tier
          <Select<E.Tier> value={tier} onChange={t => { setTier(t); setPrice(E.refPrice(s, t)) }}
            options={TIERS.map(t => ({ value: t, label: CONSOLE_TIERS[t].name, hint: `R&D ${money(E.consoleRnd(s, t, backCompat))} · ${CONSOLE_TIERS[t].mmo ? 'supports online games' : 'no online games'}` }))} />
        </label>
        <label>Price $<NumberField value={price} min={49} max={1999} label="Console price" onChange={setPrice} /></label>
      </div>
      {s.consoles.length > 0 && (
        <div className="row wrap">
          <label className="grow">Successor to
            <Select value={pred || 'none'} onChange={v => setPred(v === 'none' ? '' : v)}
              options={[{ value: 'none', label: 'A brand new line' }, ...s.consoles.map(c => ({ value: c.id, label: c.name, hint: `Generation ${c.gen}${c.retired ? ' · discontinued' : ''}` }))]} />
          </label>
          {pred && (
            <label className="toggle">
              <input type="checkbox" checked={bc} onChange={e => setBc(e.target.checked)} />
              Backwards compatible <small className="muted">+25% R&D, +8% unit cost · inherits half the old library, owners upgrade faster, old games keep selling</small>
            </label>
          )}
        </div>
      )}
      <p className="muted small-print">
        Builds for ~{money(unit)} per unit · market expects ~{money(E.refPrice(s, tier))} · {price < unit ? <b className="warn">selling at a loss on every unit</b> : `${money(price - unit)} margin per unit`}
        {CONSOLE_TIERS[tier].mmo ? ' · supports online games' : ' · no online games'}
      </p>
      <div className="row end">
        <button className="primary" disabled={!!blocker} title={blocker ?? ''} onClick={() => setErr(act(st => E.designConsole(st, name, tier, price, pred || null, bc)))}>Start R&D</button>
      </div>
      {(err || blocker) && <p className="error">{err || blocker}</p>}
    </div>
  )
}

function ConsoleCard({ s, c }: { s: State; c: Console }) {
  const w = E.week(s)
  const status = c.retired ? 'Discontinued' : w < c.launchWeek ? `Launching in ${c.launchWeek - w} weeks` : `On sale · ${Math.floor((w - c.launchWeek) / 52)}y ${(w - c.launchWeek) % 52}w`
  return (
    <div className="card">
      <div className="row between">
        <div>
          <h3><span className="dot" style={{ background: c.color }} /> {c.name} <span className="tag">{CONSOLE_TIERS[c.tier].name} · gen {c.gen}</span>{c.backCompat && <span className="tag">Backwards compatible</span>}</h3>
          <p className="muted">{status} · {E.ownLibrary(s, c)} of your games · {c.thirdParty} third-party · library score {E.libraryOf(s, c).toFixed(1)}</p>
          {c.successorOf && <p className="muted small-print">Successor to {E.consoleById(s, c.successorOf)?.name}</p>}
          {E.successorOf(s, c) && <p className="muted small-print">Succeeded by {E.successorOf(s, c)!.name}</p>}
        </div>
        <div className="stats">
          <Stat label="Units sold">{num(c.users)}</Stat>
          <Stat label="Profit">{money(c.revenue - c.cost)}</Stat>
        </div>
      </div>
      <Spark data={c.history.slice(-104)} color={c.color} />
      {!c.retired && (
        <div className="row wrap actions">
          <label className="inline">Price $<NumberField value={c.price} min={49} max={1999} label={`${c.name} price`} onChange={v => act(st => E.setConsolePrice(st, c.id, v))} /></label>
          <span className="muted">unit cost {money(c.unitCost)} · hype {Math.round(c.hype)}</span>
          <button disabled={s.cash < E.consoleAdCost(s)} onClick={() => act(st => E.advertiseConsole(st, c.id))}><Icon name="tv" /> Ad blitz <small>{money(E.consoleAdCost(s))}</small></button>
          {w >= c.launchWeek && <button className="danger ghost" onClick={() => ask(`Discontinue the ${c.name}?`, () => act(st => E.retireConsole(st, c.id)))}>Discontinue</button>}
        </div>
      )}
    </div>
  )
}

export function HardwarePanel({ s }: { s: State }) {
  return (
    <div>
      {!E.has(s, 'hardware')
        ? <p className="hint">Research the <b>Hardware lab</b> (year 14+, needs Engine v4) to build your own consoles.</p>
        : <Designer s={s} />}
      {[...s.consoles].reverse().map(c => <ConsoleCard key={c.id} s={s} c={c} />)}
    </div>
  )
}
