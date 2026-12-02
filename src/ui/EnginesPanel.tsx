import { useState } from 'react'
import { ENGINE_COMPONENTS, MAX_ENGINE_LEVEL, RESEARCH_BY_ID } from '../sim/data'
import * as E from '../sim/engine'
import type { EngineLevels, State } from '../sim/types'
import { act } from '../store'
import { Bar } from './bits'
import { money } from './format'
import { TeamPicker } from './ProjectPanel'
import { ask } from './ask'
import { Icon } from './icons'

const SHORT: Record<keyof EngineLevels, string> = { graphics: 'GFX', audio: 'SND', ai: 'AI', physics: 'PHY', network: 'NET', tools: 'TLS' }
const levelsText = (lv: EngineLevels) => E.COMPONENT_IDS.map(c => `${SHORT[c]} ${lv[c]}`).join(' · ')

function TechTracks({ s }: { s: State }) {
  const era = E.eraLevel(E.year(s))
  return (
    <div className="research-grid">
      {ENGINE_COMPONENTS.map(c => {
        const lv = E.researchedLevel(s, c.id)
        const next = lv < MAX_ENGINE_LEVEL ? RESEARCH_BY_ID[`tech:${c.id}:${lv + 1}`] : null
        const avail = next && E.researchAvailable(s, next.id)
        const why = next && !avail ? (next.requires && !E.has(s, next.requires) ? `Needs ${RESEARCH_BY_ID[next.requires].name}` : `Available in year ${next.minYear}`) : null
        return (
          <div key={c.id} className="card research">
            <b>{c.name} <small className="muted">level {lv}/{MAX_ENGINE_LEVEL}</small></b>
            <Bar value={lv} max={MAX_ENGINE_LEVEL} color={lv >= era ? 'var(--good)' : 'var(--ok)'} label={lv > era ? `ahead · year expects ${era}` : lv === era ? `up to date · year expects ${era}` : `behind · year expects ${era}`} />
            <p className="muted">{c.desc}</p>
            {next
              ? <button disabled={!avail || s.rp < next.rp || s.cash < next.cash} title={why ?? ''} onClick={() => act(st => E.buyResearch(st, next.id))}>
                  {why ?? `Level ${lv + 1} · ${next.rp} RP + ${money(next.cash)}`}
                </button>
              : <span className="tag">Maxed</span>}
          </div>
        )
      })}
    </div>
  )
}

function EngineList({ s }: { s: State }) {
  const era = E.eraLevel(E.year(s))
  const income = E.licensingIncome(s)
  return (
    <div className="research-grid">
      {[...s.engines].reverse().map(en => {
        const q = E.engineQuality(en.levels)
        const licensed = s.licensedEngine === en.id
        const inUse = s.projects.filter(p => p.engine.id === en.id).length + s.games.filter(g => g.mmo?.online && g.mmo.engine.id === en.id).length
        return (
          <div key={en.id} className={`card research ${licensed ? 'current' : ''}`}>
            <b>{en.name}{en.openSource && <span className="tag">Open source</span>}</b>
            <small className="muted">{levelsText(en.levels)}</small>
            <p className="muted">Quality {q.toFixed(1)} vs era {era}{q < era - 0.5 ? ' — dated' : ''} · built year {Math.floor(en.built / 52) + 1}{inUse ? ` · used by ${inUse}` : ''}</p>
            {en.openSource
              ? <small className="muted">Free for everyone. Community patches earn you research while it's your best open engine.</small>
              : <>
                  <label className="toggle">
                    <input type="checkbox" checked={licensed} onChange={e => act(st => E.setLicensedEngine(st, e.target.checked ? en.id : null))} />
                    License to rivals <small className="muted">{licensed ? (income ? `~${money(income)}/wk` : 'too dated — no buyers') : ''}</small>
                  </label>
                  <button className="ghost" onClick={() => ask(
                    `Open-source ${en.name}? ${E.openEngineFans(s, en) ? `About ${E.openEngineFans(s, en).toLocaleString()} fans cheer, and c` : 'It is too dated to impress anyone, but c'}ommunity patches earn about ${Math.round(2 * q)} RP a week (from your best open engine). It can never be licensed again, and rivals get your tech for free. This cannot be undone.`,
                    () => act(st => E.openSourceEngine(st, en.id)), { confirmLabel: 'Open-source it', danger: true })}>
                    <Icon name="gift" /> Open source
                  </button>
                </>}
          </div>
        )
      })}
    </div>
  )
}

function BuildForm({ s }: { s: State }) {
  const [name, setName] = useState(`Engine ${s.engines.length}`)
  const [levels, setLevels] = useState<EngineLevels>(() => Object.fromEntries(E.COMPONENT_IDS.map(c => [c, E.researchedLevel(s, c)])) as EngineLevels)
  const [team, setTeam] = useState<number[]>(() => s.employees.filter(e => e.assignment === 'idle' && !e.away).map(e => e.id))
  const [err, setErr] = useState<string | null>(null)
  const blocker = E.engineBuildBlocker(s, name, levels, team)
  const work = E.engineWork(levels)
  const rate = E.buildRate(s, s.employees.filter(e => team.includes(e.id)))
  return (
    <div className="card">
      <div className="row">
        <label className="grow">Engine name<input value={name} onChange={e => setName(e.target.value)} maxLength={32} /></label>
      </div>
      <div className="sliders">
        {ENGINE_COMPONENTS.map(c => {
          const max = E.researchedLevel(s, c.id)
          return (
            <label key={c.id} className="slider"><span>{c.name}</span>
              <input type="range" min={1} max={max} value={Math.min(levels[c.id], max)} disabled={max === 1} onChange={e => setLevels({ ...levels, [c.id]: +e.target.value })} aria-label={`${c.name} level`} />
              <b>{levels[c.id]}</b>
            </label>
          )
        })}
      </div>
      <TeamPicker s={s} team={team} setTeam={setTeam} />
      <div className="row end">
        <span className="muted">Cost <b>{money(E.engineCost(s, levels))}</b> · {work} work points{rate > 0 ? ` · about ${Math.ceil(work / rate / 7)} weeks with this team` : ''}</span>
        <button className="primary" disabled={!!blocker} title={blocker ?? ''} onClick={() => setErr(act(st => E.startEngineBuild(st, name, levels, team)))}>Start building</button>
      </div>
      {(err || blocker) && <p className="error">{err || blocker}</p>}
    </div>
  )
}

export function EnginesPanel({ s }: { s: State }) {
  return (
    <div>
      <p className="hint">Research engine tech in six tracks, then spend time building your own engines from it. Reviewers judge an engine by the parts a genre cares about (audio for rhythm games, graphics and physics for racers), so specialised engines work. Players in year {E.year(s)} expect level <b>{E.eraLevel(E.year(s))}</b>.</p>
      <h2>Tech research <small className="muted">{Math.floor(s.rp)} RP</small></h2>
      <TechTracks s={s} />
      <h2>Your engines</h2>
      <EngineList s={s} />
      <h2>Build a new engine <small className="muted">needs a team, but not a game slot · one at a time</small></h2>
      <BuildForm s={s} key={s.engines.length} />
    </div>
  )
}
