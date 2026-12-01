import { GENRE_BY_ID } from '../sim/data'
import * as E from '../sim/engine'
import type { State } from '../sim/types'
import { act } from '../store'
import { Bar, Score } from './bits'
import { money, num } from './format'
import { Icon } from './icons'
import { ask } from './ask'

export function MarketPanel({ s }: { s: State }) {
  const w = E.week(s)
  const rivals = E.activeRivals(s)
  const upcoming = rivals.filter(r => r.next && !r.owned).sort((a, b) => a.next!.week - b.next!.week)
  const plats = E.availablePlatforms(s).map(p => ({ p, users: E.platformUsers(s, p) * p.spend })).sort((a, b) => b.users - a.users)
  const maxUsers = Math.max(1, ...plats.map(x => x.users))
  const years = [...new Set(s.awards.map(a => a.year))].sort((a, b) => b - a).slice(0, 5)
  const platNames = (ids: string[] = []) => ids.map(id => E.platformById(s, id)?.name ?? id).join(', ')
  const recent = s.releases.filter(r => !r.mine && w - r.week < 104)
  const support = Object.entries(recent.reduce<Record<string, number>>((acc, r) => { for (const p of r.platforms ?? []) acc[p] = (acc[p] ?? 0) + 1; return acc }, {}))
    .sort((a, b) => b[1] - a[1])
  const maxSupport = Math.max(1, ...support.map(x => x[1]))

  return (
    <div>
      {s.era && <p className="hint"><b>{s.era.name}</b> · {s.era.desc} <small className="muted">~{Math.max(1, s.era.until - w)} weeks left</small></p>}
      <h2>Platforms <small className="muted">buying audience</small></h2>
      {plats.map(({ p, users }) => (
        <div key={p.id} className="mini-row wide">
          <span>{p.name}</span>
          <Bar value={users} max={maxUsers} color={p.color} label={`${num(users)}${p.retire && p.retire - E.year(s) <= 2 ? ' · ending soon' : ''}${p.mmo ? ' · online' : ''}`} />
        </div>
      ))}

      <h2>Where rivals publish <small className="muted">releases in the last 2 years</small></h2>
      {support.length ? support.map(([id, n]) => {
        const own = s.consoles.some(c => c.id === id)
        return <div key={id} className="mini-row wide"><span>{own && <Icon name="star" size={14} label="Your console" />} {E.platformById(s, id)?.name ?? id}</span><Bar value={n} max={maxSupport} color={E.platformById(s, id)?.color ?? 'var(--accent)'} label={`${n} games`} /></div>
      }) : <p className="muted">No rival releases yet.</p>}

      <h2>Coming soon</h2>
      {upcoming.length ? (
        <table className="table">
          <tbody>
            {upcoming.map(r => (
              <tr key={r.id} className={s.projects.some(p => !p.contract && p.genre === r.next!.genre) ? 'clash' : ''}>
                <td><span className="dot" style={{ background: r.color }} /> {r.next!.name}</td>
                <td className="muted">{r.name}</td>
                <td>{GENRE_BY_ID[r.next!.genre].name}<br /><small className="muted">{platNames(r.next!.platforms)}</small></td>
                <td className="num">{r.next!.week - w} wk</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="muted">No announcements right now.</p>}

      <h2>Recent releases</h2>
      <table className="table">
        <tbody>
          {[...s.releases].reverse().slice(0, 15).map((r, i) => (
            <tr key={i} className={r.mine ? 'mine' : ''}>
              <td>{r.name}</td>
              <td className="muted">{r.studio}</td>
              <td>{GENRE_BY_ID[r.genre].name}<br /><small className="muted">{platNames(r.platforms)}</small></td>
              <td className="num">{w - r.week}w ago</td>
              <td className="num"><Score v={r.score} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Rival studios</h2>
      <div className="research-grid">
        {rivals.map(r => {
          const value = E.rivalValue(s, r)
          return (
            <div key={r.id} className={`card research ${r.owned ? 'current' : ''}`}>
              <b><span className="dot" style={{ background: r.color }} /> {r.name}</b>
              <p className="muted">{r.games} games · {num(r.fans)} fans · quality ~{r.skill.toFixed(1)}</p>
              {r.owned
                ? <span className="tag">Subsidiary · {money(E.subsidiaryIncome(s, r))}/wk</span>
                : <button disabled={s.cash < value} onClick={() => ask(`Acquire ${r.name} for ${money(value)}?`, () => act(st => E.acquire(st, r.id)))}>Acquire · {money(value)}</button>}
            </div>
          )
        })}
      </div>

      <h2>Awards</h2>
      {years.length ? years.map(y => (
        <div key={y} className="card">
          <b>Year {y}</b>
          <ul className="awards">
            {s.awards.filter(a => a.year === y).map((a, i) => (
              <li key={i} className={a.mine ? 'mine' : ''}><Icon name="trophy" size={14} /> <b>{a.title}</b>: {a.game} <span className="muted">({a.studio})</span></li>
            ))}
          </ul>
        </div>
      )) : <p className="muted">The first awards are handed out at the end of year 1.</p>}
    </div>
  )
}
