import { useRef, useState } from 'react'
import { OFFICES, PC_PARTS, PERKS, RESEARCH, RESEARCH_BY_ID } from '../sim/data'
import { MILESTONES } from '../sim/milestones'
import { CloudPanel } from './CloudPanel'
import * as E from '../sim/engine'
import type { State } from '../sim/types'
import { act, deleteSlot, exportSave, importSave, listSlots, loadSlot, restart, save, saveSlot } from '../store'
import { Bar, Spark, Stat } from './bits'
import { money } from './format'
import { Icon } from './icons'
import { Select } from './Select'
import { ask, askText } from './ask'

const GROUPS: [string, (id: string) => boolean][] = [
  ['Production', id => id.startsWith('size:') || id === 'qa' || id === 'analytics'],
  ['Technology', id => id === 'netcode' || id === 'hardware'],
  ['Online & live ops', id => ['servertech', 'liveops', 'anticheat'].includes(id)],
  ['Business', id => id.startsWith('marketing:') || id === 'digital'],
  ['Genres', id => id.startsWith('genre:')],
  ['Topics', id => id.startsWith('topic:')],
]

/** Assign or remove full-time researchers without going to the Staff tab. */
function Researchers({ s }: { s: State }) {
  const team = s.employees.filter(e => e.assignment === 'research')
  const idle = s.employees.filter(e => e.assignment === 'idle' && !e.away)
  return (
    <div className="card">
      <b><Icon name="flask" /> Researchers</b>
      <div className="chips">
        {team.map(e => (
          <span key={e.id} className="chip on">{e.name}{e.away ? ' (away)' : ''} <small>{Math.round(E.researchRate(s, e) * 7)} RP/wk</small>
            <button className="x" onClick={() => act(st => E.assign(st, e.id, 'idle'))} aria-label={`Remove ${e.name} from research`}>×</button>
          </span>
        ))}
        {idle.length > 0 && (
          <Select value="" inline placeholder="+ Assign idle staff…" label="Assign someone to research" onChange={v => act(st => E.assign(st, +v, 'research'))}
            options={idle.map(e => ({ value: String(e.id), label: e.name, hint: `${Math.round(E.researchRate(s, e) * 7)} RP/wk` }))} />
        )}
      </div>
      {!team.length && <p className="muted small-print">{idle.length ? 'Nobody is researching. Assign someone to earn RP every day.' : 'Nobody is free to research. Hire someone, or move a person here from the Staff tab (each person has a job menu).'}</p>}
      <p className="muted small-print">Researchers earn more with higher design and tech skills, the Library perk, the Scholar trait and better storage drives.</p>
    </div>
  )
}

export function ResearchPanel({ s }: { s: State }) {
  const rate = s.employees.filter(e => !e.away && e.assignment === 'research').reduce((sum, e) => sum + E.researchRate(s, e), 0) * 7
  return (
    <div>
      <p className="hint">You have <b>{Math.floor(s.rp)} RP</b>{rate > 0 && <> · +{rate.toFixed(0)}/week from researchers</>}. Every game you make earns RP as it's developed; researchers earn it full time.</p>
      <Researchers s={s} />
      {GROUPS.map(([name, match]) => {
        const items = RESEARCH.filter(r => match(r.id) && !E.has(s, r.id))
        if (!items.length) return null
        return (
          <section key={name}>
            <h3>{name}</h3>
            <div className="research-grid">
              {items.map(r => {
                const avail = E.researchAvailable(s, r.id)
                const why = !avail ? (r.requires && !E.has(s, r.requires) ? `Needs ${RESEARCH_BY_ID[r.requires].name}` : `Available in year ${r.minYear}`) : null
                return (
                  <div key={r.id} className={`card research ${avail ? '' : 'locked'}`}>
                    <b>{r.name}</b>
                    <p className="muted">{why ?? r.desc}</p>
                    <button disabled={!avail || s.rp < r.rp || s.cash < r.cash} onClick={() => act(st => E.buyResearch(st, r.id))}>
                      {r.rp} RP{r.cash ? ` + ${money(r.cash)}` : ''}
                    </button>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
      <p className="muted">Engine tech (graphics, audio, AI, physics, networking, tools) is researched in the <b>Engines</b> tab.</p>
      {s.research.length > 0 && <p className="muted">Completed: {s.research.filter(id => !id.startsWith('tech:')).map(id => RESEARCH_BY_ID[id].name).join(', ')}</p>}
    </div>
  )
}

const SOURCE_COLOR: Record<string, string> = {
  sales: '#3fb37f', mmo: '#5b7cfa', dlc: '#d65db1', contract: '#f0a83a', licensing: '#45b39d', subsidiaries: '#8e7cc3', deals: '#e69138', loans: '#90a4ae',
  salaries: '#e5534b', rent: '#c27ba0', servers: '#5b7cfa', production: '#f0a83a', marketing: '#d65db1', staff: '#e69138', research: '#45b39d', other: '#90a4ae',
}

function Breakdown({ title, totals }: { title: string; totals: Record<string, number> }) {
  const rows = Object.entries(totals).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const max = Math.max(1, ...rows.map(r => r[1]))
  return (
    <div>
      <h4>{title}</h4>
      {rows.length ? rows.map(([k, v]) => (
        <div key={k} className="mini-row"><span>{k}</span><Bar value={v} max={max} color={SOURCE_COLOR[k] ?? 'var(--accent)'} label={money(v)} /></div>
      )) : <p className="muted">Nothing yet.</p>}
    </div>
  )
}

function SaveTools({ s }: { s: State }) {
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [, refresh] = useState(0)
  const slots = listSlots()
  const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago` }
  const download = () => {
    const url = URL.createObjectURL(new Blob([exportSave()], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `${s.company.replace(/\W+/g, '-')}-Y${E.year(s)}.json` })
    a.click()
    URL.revokeObjectURL(url)
  }
  const upload = async (f: File | undefined) => {
    if (!f) return
    setMsg(importSave(await f.text()) ?? 'Save loaded!')
  }
  return (
    <>
    <div className="research-grid">
      {slots.map((m, n) => (
        <div key={n} className={`card research ${m ? '' : 'locked'}`}>
          <b>Slot {n + 1}</b>
          {m ? <p className="muted">{m.company} · {m.date}<br />{money(m.cash)} · {m.games} games · saved {ago(m.savedAt)}</p> : <p className="muted">Empty</p>}
          <div className="row wrap">
            <button onClick={() => { const go = () => { setMsg(saveSlot(n) ?? `Saved to slot ${n + 1}.`); refresh(x => x + 1) }; if (m) ask(`Overwrite slot ${n + 1}?`, go); else go() }}>Save here</button>
            {m && <button onClick={() => ask(`Load slot ${n + 1}? Your current game will be replaced — save it to a slot first to keep it.`, () => setMsg(loadSlot(n) ?? 'Loaded!'))}>Load</button>}
            {m && <button className="danger ghost" onClick={() => ask(`Delete slot ${n + 1}?`, () => { deleteSlot(n); refresh(x => x + 1) })}>Delete</button>}
          </div>
        </div>
      ))}
    </div>
    <div className="row wrap">
      <button onClick={save}><Icon name="floppy" /> Save now</button>
      <button onClick={download}><Icon name="download" size={14} /> Export save</button>
      <button onClick={() => file.current?.click()}><Icon name="upload" size={14} /> Import save</button>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => upload(e.target.files?.[0])} />
      <button className="danger ghost" onClick={() => ask('Start over? Your current save will be lost.', () => askText('Name your new company', s.company, 'Start').then(n => n && restart(n)), { confirmLabel: 'Start over' })}>New game</button>
      {msg && <span className="muted">{msg}</span>}
      <small className="muted">The current game autosaves every week in this browser.</small>
    </div>
    </>
  )
}

function Legacy({ s }: { s: State }) {
  const score = E.legacyScore(s)
  const next = E.nextTitle(score)
  const expo = E.expoBlocker(s)
  return (
    <>
      <h2>Legacy</h2>
      <div className="grid2">
        <div className="card">
          <p><span className="legacy-score">{score.toLocaleString()}</span> <b>{E.legacyTitle(score)}</b></p>
          {next && <Bar value={score} max={next.min} color="var(--gold)" label={`${next.name} at ${next.min.toLocaleString()}`} />}
          <p className="muted small-print">Great games that sold well, awards, milestones, fans and consoles all add to your legacy.</p>
          {E.year(s) >= E.RETIRE_YEAR
            ? <button className="ghost" onClick={() => ask(`Retire now with a legacy of ${score.toLocaleString()} (${E.legacyTitle(score)})? Your career ends and it goes into the hall of fame.`, () => act(st => E.retire(st)), { confirmLabel: 'Retire', danger: true })}><Icon name="trophy" /> Retire</button>
            : <p className="muted small-print">You can retire from year {E.RETIRE_YEAR}.</p>}
        </div>
        <div className="card">
          <b>{s.company} Expo</b>
          <p className="muted">Host your own yearly showcase: +25 hype for every game in development, a sales bump for recent releases, and 3% more fans.</p>
          <button disabled={!!expo} title={expo ?? ''} onClick={() => act(st => E.hostExpo(st))}><Icon name="party" /> {expo && expo !== 'Not enough cash' ? expo : `Host expo · ${money(E.expoCost(s))}`}</button>
        </div>
      </div>
    </>
  )
}

export function CompanyPanel({ s }: { s: State }) {
  const ledger = s.ledger.slice(-52)
  const recent = s.ledger.slice(-12)
  const totals = (k: 'in' | 'out') => recent.reduce<Record<string, number>>((acc, l) => {
    for (const [src, v] of Object.entries(l[k])) acc[src] = (acc[src] ?? 0) + v
    return acc
  }, {})
  const last = s.ledger.at(-1)
  const slots = E.office(s).slots
  const loanMax = Math.max(0, E.maxLoan(s) - s.loans.reduce((sum, l) => sum + l.principal, 0))
  return (
    <div>
      <h2>Finances</h2>
      <div className="stats summary">
        <Stat label="Cash">{money(s.cash)}</Stat>
        <Stat label="Last week net">{money((last?.income ?? 0) - (last?.expenses ?? 0))}</Stat>
        <Stat label="Fans">{s.fans.toLocaleString()}</Stat>
        <Stat label="Reputation">{E.reputation(s).toFixed(1)}</Stat>
      </div>
      <h4>Studio history <small className="muted">cash (green) · fans (pink), sampled monthly</small></h4>
      <Spark data={s.history.map(h => Math.max(0, h.cash))} color="var(--good)" height={50} />
      <Spark data={s.history.map(h => h.fans)} color="var(--hype)" height={36} />
      <h4>Weekly income vs expenses (last year)</h4>
      <Spark data={ledger.map(l => l.income)} color="var(--good)" bars height={44} />
      <Spark data={ledger.map(l => l.expenses)} color="var(--bad)" bars height={44} />
      <div className="grid2">
        <Breakdown title="Income, last 12 weeks" totals={totals('in')} />
        <Breakdown title="Expenses, last 12 weeks" totals={totals('out')} />
      </div>

      <h2>Milestones <small className="muted">{s.milestones.length}/{MILESTONES.length}</small></h2>
      <div className="milestones">
        {MILESTONES.map(m => (
          <div key={m.id} className={`milestone ${s.milestones.includes(m.id) ? 'done' : ''}`} title={m.desc}>
            <span><Icon name={s.milestones.includes(m.id) ? 'medal' : 'lock'} size={24} /></span><b>{m.name}</b><small>{m.desc}</small>
          </div>
        ))}
      </div>
      <p className="muted small-print">Contracts delivered: {s.stats.contracts} · missed: {s.stats.contractsFailed}</p>

      <Legacy s={s} />

      <h2>Goals for year {s.goals.year}</h2>
      <div className="research-grid">
        {s.goals.list.map(g => {
          const v = E.goalProgress(s, g)
          return (
            <div key={g.id} className={`card research ${g.done ? 'current' : ''}`}>
              <b>{g.done && <Icon name="badgeCheck" size={16} />} {g.text}</b>
              <Bar value={Math.min(v, g.target)} max={g.target} color="var(--good)" label={g.kind === 'income' ? money(v) : g.kind === 'score' ? v.toFixed(1) : Math.round(v).toLocaleString()} />
              <small className="muted">Reward: {E.rewardText(g)}</small>
            </div>
          )
        })}
      </div>
      <p className="muted small-print">New goals arrive every year. Unfinished ones simply expire.</p>

      <h2>Workstations <small className="muted">every desk gets the part · cost scales with staff</small></h2>
      <div className="research-grid">
        {PC_PARTS.map(part => {
          const tier = s.pc[part.id] ?? 1
          const why = E.partBlocker(s, part.id)
          return (
            <div key={part.id} className="card research">
              <b>{part.name} <small className="muted">tier {tier}/{part.tiers.length}</small></b>
              <p className="muted">{part.tiers[tier - 1]} · +{Math.round((tier - 1) * part.per * 100)}% {part.boosts}</p>
              {tier < part.tiers.length
                ? <button disabled={!!why} title={why ?? ''} onClick={() => act(st => E.upgradePart(st, part.id))}>
                    {why && why !== 'Not enough cash.' ? why : `${part.tiers[tier]} · ${money(E.partCost(s, tier + 1))}`}
                  </button>
                : <span className="tag">Top of the line</span>}
            </div>
          )
        })}
      </div>

      <h2>Bank</h2>
      <div className="grid2">
        <div className="card">
          <b>Bank loans</b>
          <p className="muted">15% interest, repaid weekly over one year. Limit grows with year and reputation.</p>
          {s.loans.map(l => <div key={l.id} className="mini-row"><span>{money(l.principal)}</span><Bar value={l.weeksLeft} max={52} color="var(--ok)" label={`${money(l.weekly)}/wk · ${l.weeksLeft} wk left`} /></div>)}
          <div className="row wrap">
            {[0.25, 0.5, 1].map(f => {
              const amt = Math.round((loanMax * f) / 1000) * 1000
              return <button key={f} disabled={amt < 1000} onClick={() => act(st => E.takeLoan(st, amt))}>Borrow {money(amt)}</button>
            })}
          </div>
        </div>
      </div>

      <h2>Office</h2>
      <div className="research-grid">
        {OFFICES.map((o, i) => (
          <div key={o.name} className={`card research ${i === s.officeTier ? 'current' : ''}`}>
            <b>{o.name}</b>
            <p className="muted">{o.cap} desks · {o.projects} project{o.projects > 1 ? 's' : ''} at once · {o.slots} perk slots · rent {money(o.rent)}/wk</p>
            {i === s.officeTier ? <span className="tag">Current</span>
              : i > s.officeTier ? <button disabled={s.cash < o.cost} onClick={() => act(st => E.moveOffice(st, i))}>Move · {money(o.cost)}</button>
              : <span className="muted">Outgrown</span>}
          </div>
        ))}
      </div>
      <h3>Perks <small className="muted">{s.perks.length}/{slots} slots used</small></h3>
      <div className="research-grid">
        {PERKS.map(p => {
          const owned = s.perks.includes(p.id)
          return (
            <div key={p.id} className={`card research ${owned ? 'current' : ''}`}>
              <b>{p.name}</b>
              <p className="muted">{p.desc}</p>
              {owned
                ? <button className="ghost" onClick={() => ask(`Remove the ${p.name.toLowerCase()}? No refund.`, () => act(st => E.sellPerk(st, p.id)))}>Installed · remove</button>
                : <button disabled={s.perks.length >= slots || s.cash < p.cost} onClick={() => act(st => E.buyPerk(st, p.id))}>Buy · {money(p.cost)}</button>}
            </div>
          )
        })}
      </div>

      <h2>Save</h2>
      <SaveTools s={s} />
      <CloudPanel s={s} />
    </div>
  )
}

export function NewsPanel({ s }: { s: State }) {
  const [filter, setFilter] = useState<'all' | 'good' | 'bad'>('all')
  return (
    <div>
      <div className="row end">
        {(['all', 'good', 'bad'] as const).map(f => <button key={f} className={filter === f ? 'primary' : 'ghost'} onClick={() => setFilter(f)}>{f}</button>)}
      </div>
      <ul className="news">
        {[...s.log].reverse().filter(l => filter === 'all' || l.kind === filter).map((l, i) => (
          <li key={i} className={l.kind}><small>{E.dateLabel(s, Math.floor(l.day / 7))}</small> {l.text}</li>
        ))}
      </ul>
    </div>
  )
}

export function HelpPanel() {
  return (
    <div className="help">
      <div className="row between">
        <h2>How to run a studio</h2>
        <button className="ghost" onClick={() => act(st => { st.tutorial = 0 })}>Replay tutorial</button>
      </div>
      <h3>Making games</h3>
      <p>Pick a topic, genre, size and platforms, then split focus across six areas. Each genre wants a different mix — research <b>Player Analytics</b> to see how well you match. Reviews compare your content against what players expect for that size <i>and year</i>, so stay ambitious. When content is complete, polish to remove bugs before releasing.</p>
      <h3>Projects & contracts</h3>
      <p>Each project has its own team — pick who works on it when you start, and move people between projects any time. Bigger offices run more projects at once. Teams beyond 1.5× a game's ideal size add nothing but bugs. Contract jobs pay a guaranteed fee if you hit the required points before the deadline, and charge a penalty if you don't.</p>
      <h3>The long tail</h3>
      <p>Games never leave the shelf. Sales spike at launch, then settle onto a floor that depends on quality. Patches raise player sentiment, 50%-off sales cause spikes, ports reach new audiences, DLC reignites interest, and mod tools and the Digital Storefront fatten the tail permanently.</p>
      <h3>Franchises</h3>
      <p>Sequels inherit hype from the original, but must beat its content or reviewers call them more of the same. Shipping entries too close together causes fatigue. Great old games (6+ years) can be remastered for a fraction of the cost.</p>
      <h3>Rivals</h3>
      <p>Rival studios announce games weeks ahead. Launching next to strong releases in the same genre <i>on the same platforms</i> cuts your launch sales, so check the Market tab and time your releases. Rivals publish where the audience is — including your own consoles, if they sell. Year-end awards boost fans and sales. With enough cash you can acquire rivals — they pay dividends and stop competing.</p>
      <h3>Engines</h3>
      <p>Research engine tech in six tracks (graphics, audio, AI, physics, networking, tools) in the <b>Engines</b> tab, then build your own engines from it. A build takes a project slot and a tech-heavy team. Reviews judge an engine by what its genre cares about against what the year expects, so a cheap audio-heavy engine can carry a rhythm game. Tools speed up development, and MMOs need Networking 2+. License an engine to rivals for weekly income — it only sells while it's modern.</p>
      <h3>Features & production</h3>
      <p>Each game gets feature slots (1 for small up to 4 for AAA and MMO; Advanced features research adds one). Multiplayer, open world, branching stories and more each cost budget and time; reviewers reward features that suit the genre and frown at odd ones. Some need a strong enough engine. Research the Playtest lab to preview reviews mid-development, Early access to sell unfinished games for income and feedback (at the cost of launch hype), and Crowdfunding to fund new games from backers, who expect a good game delivered on time.</p>
      <h3>Business</h3>
      <p>The Business tab grows with research. <b>Publishing</b>: fund indie pitches for a share of their sales (Talent scouting sharpens the estimates). <b>Studios</b>: open branch studios abroad that make games in their specialty genre. <b>Media</b>: famous franchises attract merch, comic, TV, film and theme park deals; films can be hits or flops. <b>Services</b>: your own PC store keeps the platform cut and earns fees; a subscription service turns the back catalog into monthly income (those games sell a bit less on their own). <b>Stock</b>: an IPO raises cash, then quarterly results move the share price; drop below 50% ownership and the board can make demands after bad quarters.</p>
      <h3>Endgame</h3>
      <p>The tech tree now runs to level 15, workstations to tier 10 and servers to tier 9, with new consoles until year 58. Your legacy score tracks your career; from year {E.RETIRE_YEAR} you can retire into this browser's hall of fame, or accept a buyout offer. Big studios can host their own yearly expo. Watch out for strikes when morale collapses, crunch exposés, and patent lawsuits.</p>
      <h3>Workstations, goals & eras</h3>
      <p>Upgrade every desk's CPU, graphics card, memory, storage, sound card and monitor in the Company tab as new parts come out: each tier gives a small permanent boost. Each year brings three optional goals with rewards. From year 3, market eras (golden ages, crashes, console wars, indie booms…) shift what sells for a year or two.</p>
      <h3>MMOs</h3>
      <p>MMOs are living worlds. Open server regions and keep each under 85% load, and upgrade server hardware as new tiers arrive for more players per server and fewer crashes. Your live team splits its time between regular patches and one big job: an expansion, a move to a better engine, or one of 18 features like guilds, raids, player housing or cross-play. Worlds on an old engine look dated and attract fewer players, so move them to new engines as you build them. Run live events (some unlocked by features), and balance monetization against player goodwill. Neglected worlds bleed players.</p>
      <h3>Hardware</h3>
      <p>From year 14 you can research a Hardware lab and build your own console. It takes half a year of R&D; after launch its audience is the units you sell. Price it below cost to grab market share, fill its library with your own games, and collect license fees when rivals publish on it. Successors can be backwards compatible: more expensive, but they inherit half the old library, owners upgrade faster, and old games keep selling.</p>
      <h3>Esports</h3>
      <p>Competitive games (Action, Shooter, Strategy, Racing) reviewed 7+ can host a pro league once researched. Prize pools draw viewers, viewers bring sponsor money, and every season ends in a championship that boosts fans and sales. A live league also thickens the game's long tail, and MMO leagues pull new players in.</p>
      <h3>Office layout</h3>
      <p>Use <b>Arrange office</b> to drag desks and perks around. Seating a team together makes them up to 8% faster, and each perk within reach of a desk adds 4% (up to 12%). Moving to a new office starts a fresh layout.</p>
      <h3>People</h3>
      <p>Staff improve by working. Watch energy (vacations, perks) and morale (fair pay, no endless crunch). Traits matter: perfectionists ship fewer bugs, mentors grow the team, netcoders power live ops. Better reputation attracts better applicants.</p>
      <h3>Money</h3>
      <p>Contract work pays the bills early on. Publishers give advances but take a cut forever. Bank loans can bridge a gap. Twelve weeks in the red means bankruptcy.</p>
      <h3>Shortcuts</h3>
      <p><kbd>Space</kbd> pause/resume · <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> game speed · the <Icon name="speaker" size={14} /> button in the top bar toggles sound</p>
    </div>
  )
}
