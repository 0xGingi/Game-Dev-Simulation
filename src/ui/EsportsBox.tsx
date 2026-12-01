import { ESPORTS_GENRES } from '../sim/data'
import * as E from '../sim/engine'
import type { Game, State } from '../sim/types'
import { act } from '../store'
import { Bar, Spark, Stat } from './bits'
import { money, num } from './format'
import { Icon } from './icons'
import { ask } from './ask'

/** League controls for a competitive game. Renders nothing for genres that can't host esports. */
export function EsportsBox({ s, g }: { s: State; g: Game }) {
  if (!ESPORTS_GENRES[g.genre] || !E.has(s, 'esports')) return null
  const e = g.esports
  if (!e) {
    const why = E.canFoundLeague(s, g)
    return (
      <div className="support">
        <div className="row between">
          <b><Icon name="trophy" /> Esports</b>
          <button disabled={!!why} title={why ?? ''} onClick={() => act(st => E.foundLeague(st, g.id))}>Found a pro league <small>{money(E.leagueSetupCost(s))}</small></button>
        </div>
        {why && <small className="muted">{why}</small>}
      </div>
    )
  }
  const target = E.targetViewers(s, g)
  return (
    <div className="support">
      <div className="row between">
        <b><Icon name="trophy" /> {g.name} Pro League · season {e.season}</b>
        <button className="danger ghost" onClick={() => ask('Shut down the league?', () => act(st => E.endLeague(st, g.id)))}>End league</button>
      </div>
      <Spark data={e.history.slice(-104)} color="#f1c232" height={28} />
      <div className="stats">
        <Stat label="Viewers / wk">{num(e.viewers)}</Stat>
        <Stat label="Heading to">{num(target)}</Stat>
        <Stat label="League profit">{money(e.revenue)}</Stat>
      </div>
      <div className="mini-row"><span>Season</span><Bar value={e.week} max={E.SEASON_WEEKS} color="#f1c232" label={`${E.SEASON_WEEKS - e.week} wk to championship`} /></div>
      <label className="slider"><span>Prize pool</span>
        <input type="range" min={0} max={Math.round(E.defaultPrize(s) * 8)} step={Math.round(E.defaultPrize(s) / 10)} value={e.prize}
          onChange={ev => act(st => E.setPrize(st, g.id, +ev.target.value))} />
        <b>{money(e.prize)}</b>
      </label>
      <small className="muted">Bigger prize pools draw more viewers (sponsor money) but cost more each season. An active league fattens the game's long tail{g.mmo ? ' and brings new players into the world' : ''}.</small>
    </div>
  )
}
