import { useState } from 'react'
import { TRAIT_BY_ID, type Skill } from '../sim/data'
import * as E from '../sim/engine'
import type { Assignment, Employee, State } from '../sim/types'
import { act } from '../store'
import { Bar } from './bits'
import { money } from './format'
import { Icon } from './icons'
import { ask } from './ask'
import { Select } from './Select'

const SKILLS: Skill[] = ['design', 'tech', 'art']
const SKILL_COLOR: Record<Skill, string> = { design: '#ff8a65', tech: '#4fc3f7', art: '#ba68c8' }

function Skills({ e }: { e: Pick<Employee, Skill> }) {
  return <div className="skills">{SKILLS.map(k => <div key={k} className="mini-row"><span>{k}</span><Bar value={e[k]} color={SKILL_COLOR[k]} label={Math.round(e[k])} /></div>)}</div>
}

function Traits({ traits }: { traits: string[] }) {
  if (!traits.length) return null
  return <span className="traits">{traits.map(t => <span key={t} className="tag trait" title={TRAIT_BY_ID[t]?.desc}>{TRAIT_BY_ID[t]?.name ?? t}</span>)}</span>
}

function seat(s: State, e: Employee) {
  const b = E.seatingBonus(s, e)
  const parts = [b.team > 0.005 && `team +${Math.round(b.team * 100)}%`, b.perks > 0 && `perks +${Math.round(b.perks * 100)}%`].filter(Boolean)
  return parts.length ? ` · seat: ${parts.join(', ')}` : ''
}

function EmployeeRow({ s, e, selected }: { s: State; e: Employee; selected: boolean }) {
  const [skill, setSkill] = useState<Skill>('design')
  const lives = s.games.filter(g => g.mmo?.online)
  const supportable = s.games.filter(g => !g.mmo && (g.dlc.active || E.week(s) - g.releaseWeek < 156 || e.assignment === `support:${g.id}`))
  const fair = E.fairSalary(s, e)
  const away = e.away && ({ vacation: `On vacation (${e.away.days}d)`, training: `Training ${e.away.skill} (${e.away.days}d)`, conference: `At a conference (${e.away.days}d)`, strike: `On strike (${e.away.days}d)` })[e.away.kind]
  return (
    <div className={`card emp ${selected ? 'selected' : ''}`} id={`emp-${e.id}`}>
      <div className="row between">
        <div className="row">
          <span className="avatar" style={{ background: e.look.shirt }}><span style={{ background: e.look.skin }} /></span>
          <div>
            <h3>{e.name} {e.founder && <span className="tag">Founder</span>} <Traits traits={e.traits} /></h3>
            <p className="muted">{away || `${(E.productivity(s, e) * 100).toFixed(0)}% productivity`}{!away && seat(s, e)}</p>
          </div>
        </div>
        <div className="assign-select">
          <Select<Assignment> value={e.assignment} label={`${e.name}'s job`} onChange={v => act(st => E.assign(st, e.id, v))} options={[
            ...s.projects.map(p => ({ value: `dev:${p.id}` as Assignment, label: p.name, hint: p.contract ? 'Contract job' : 'Game project' })),
            ...(e.assignment.startsWith('dev:') && !E.projectOf(s, e) ? [{ value: e.assignment, label: 'Development (no project)' }] : []),
            { value: 'research', label: 'Research', hint: 'Earn research points' },
            { value: 'contract', label: 'Contract work', hint: 'Steady side income' },
            ...lives.map(g => ({ value: `live:${g.id}` as Assignment, label: `Live ops: ${g.name}` })),
            ...supportable.map(g => ({ value: `support:${g.id}` as Assignment, label: `Support: ${g.name}`, hint: g.dlc.active ? 'DLC in production' : 'Fixing bugs' })),
            { value: 'idle', label: 'Idle' },
          ]} />
        </div>
      </div>
      <div className="grid2">
        <Skills e={e} />
        <div className="skills">
          <div className="mini-row"><span>energy</span><Bar value={e.energy} color={e.energy > 40 ? 'var(--good)' : 'var(--bad)'} label={Math.round(e.energy)} /></div>
          <div className="mini-row"><span>morale</span><Bar value={e.morale} color={e.morale > 40 ? 'var(--accent)' : 'var(--bad)'} label={Math.round(e.morale)} /></div>
          {!e.founder && <div className="mini-row"><span>salary</span><b className={e.salary < fair * 0.95 ? 'warn' : ''}>{money(e.salary)}/wk <small className="muted">(fair {money(fair)})</small></b></div>}
        </div>
      </div>
      <div className="row wrap actions">
        <button disabled={!!e.away} onClick={() => act(st => E.vacation(st, e.id))}><Icon name="beach" /> Vacation</button>
        <Select<Skill> value={skill} inline label="Training skill" onChange={setSkill} options={SKILLS.map(k => ({ value: k, label: k[0].toUpperCase() + k.slice(1), hint: `Currently ${Math.round(e[k])}` }))} />
        <button disabled={!!e.away || s.cash < E.trainCost(s, e, skill)} onClick={() => act(st => E.train(st, e.id, skill))}><Icon name="book" /> Train <small>{money(E.trainCost(s, e, skill))}</small></button>
        {!e.founder && <>
          <button onClick={() => act(st => E.setSalary(st, e.id, e.salary * 1.1))}>Raise +10%</button>
          <button className="danger ghost" onClick={() => ask(`Fire ${e.name}? Severance is 4 weeks of salary.`, () => act(st => E.fire(st, e.id)))}>Fire</button>
        </>}
      </div>
    </div>
  )
}

export function StaffPanel({ s, selected }: { s: State; selected: number | null }) {
  const [err, setErr] = useState<string | null>(null)
  const cap = E.office(s).cap
  const count = (pred: (a: string) => boolean) => s.employees.filter(e => pred(e.assignment)).length
  const payroll = s.employees.reduce((sum, e) => sum + e.salary, 0)
  return (
    <div>
      <h2>Team <small className="muted">{s.employees.length}/{cap} desks · payroll {money(payroll)}/wk</small></h2>
      <div className="chips small">
        <span className="chip"><Icon name="idea" size={14} /> Projects {count(a => a.startsWith('dev:'))}</span>
        <span className="chip"><Icon name="flask" size={14} /> Research {count(a => a === 'research')}</span>
        <span className="chip"><Icon name="briefcase" size={14} /> Contract {count(a => a === 'contract')}</span>
        <span className="chip"><Icon name="globe" size={14} /> Live ops {count(a => a.startsWith('live:'))}</span>
        <span className="chip"><Icon name="toolbox" size={14} /> Support {count(a => a.startsWith('support:'))}</span>
        <span className="chip"><Icon name="sleep" size={14} /> Idle {count(a => a === 'idle')}</span>
      </div>
      {s.employees.map(e => <EmployeeRow key={e.id} s={s} e={e} selected={selected === e.id} />)}
      <h2>Job applicants <small className="muted">new applicants monthly · better reputation attracts better talent</small></h2>
      {err && <p className="error">{err}</p>}
      <div className="cands">
        {s.candidates.map(c => (
          <div key={c.id} className="card cand">
            <h3>{c.name}</h3>
            <Traits traits={c.traits} />
            <Skills e={c} />
            <p className="muted">{money(c.salary)}/wk · hiring fee {money(c.salary * 4)}</p>
            <button className="primary" disabled={s.employees.length >= cap} onClick={() => setErr(act(st => E.hire(st, c.id)))}>Hire</button>
          </div>
        ))}
        {!s.candidates.length && <p className="muted">No applicants right now.</p>}
      </div>
      {s.employees.length >= cap && <p className="hint">Office is full — upgrade in the Company tab to hire more.</p>}
    </div>
  )
}
