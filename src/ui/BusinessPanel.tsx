import { useState } from 'react'
import { GENRES, GENRE_BY_ID, RESEARCH_BY_ID, SIZE_BY_ID, TOPIC_BY_ID } from '../sim/data'
import * as E from '../sim/engine'
import type { State } from '../sim/types'
import { act } from '../store'
import { ask } from './ask'
import { Bar, Spark, Stat } from './bits'
import { money, num, pct } from './format'
import { Icon } from './icons'
import { Select } from './Select'

const SECTIONS = ['Publishing', 'Studios', 'Media', 'Services', 'Stock'] as const
type Section = (typeof SECTIONS)[number]

/** What's needed to unlock a section: the research, its price, when it becomes available and what it requires first. */
function Locked({ s, id, extra }: { s: State; id: string; extra?: string }) {
  const r = RESEARCH_BY_ID[id]
  const chain: string[] = []
  for (let req = r.requires; req && !E.has(s, req); req = RESEARCH_BY_ID[req].requires) chain.unshift(RESEARCH_BY_ID[req].name)
  const when = r.minYear && E.year(s) < r.minYear ? ` It becomes available in year ${r.minYear}.` : ''
  return (
    <p className="empty">
      Research <b>{r.name}</b> in the Research tab to unlock this ({r.rp} RP{r.cash ? ` + ${money(r.cash)}` : ''}).{when}
      {chain.length > 0 && <> First you need: {chain.join(' → ')}.</>}{extra ? ` ${extra}` : ''}
    </p>
  )
}

function Publishing({ s }: { s: State }) {
  if (!E.has(s, 'publishing')) return <Locked s={s} id="publishing" extra="Fund indie studios' games and keep a share of every sale." />
  const w = E.week(s)
  return (
    <>
      <p className="hint">Indie studios pitch games to you every month. You pay their budget up front; when it ships you keep your share of every sale, forever. Estimates are rough{E.has(s, 'scouting') ? '' : ' until you research Talent scouting'}.</p>
      <h3>Pitches</h3>
      <div className="research-grid">
        {s.pitches.map(p => (
          <div key={p.id} className="card research">
            <b>{p.title}</b>
            <small className="muted">{p.studio} · {SIZE_BY_ID[p.size].name} {TOPIC_BY_ID[p.topic].name} {GENRE_BY_ID[p.genre].name}</small>
            <p className="muted">Expected review <b>{p.lo.toFixed(1)}–{p.hi.toFixed(1)}</b> · {p.weeks} weeks · you keep {pct(p.share)} · expires in {p.expires - w} wk</p>
            <button disabled={s.cash < p.ask} onClick={() => act(st => E.signPitch(st, p.id))}>Sign · {money(p.ask)}</button>
          </div>
        ))}
        {!s.pitches.length && <p className="muted">New pitches arrive every four weeks.</p>}
      </div>
      <h3>Signed games</h3>
      {s.signed.map(d => (
        <div key={d.id} className="card">
          <div className="row between">
            <span><b>{d.title}</b> <small className="muted">{d.studio} · {SIZE_BY_ID[d.size].name} {GENRE_BY_ID[d.genre].name} · due in {Math.max(0, d.due - w)} wk{d.delayed ? ' (delayed)' : ''}</small></span>
            <button className="small" disabled={d.hype >= 60 || s.cash < E.promoteCost(s, d.size)} onClick={() => act(st => E.promoteIndie(st, d.id))}>
              <Icon name="tv" size={14} /> Promote <small>{d.hype >= 60 ? 'maxed' : money(E.promoteCost(s, d.size))}</small>
            </button>
          </div>
          <div className="mini-row"><span>Hype</span><Bar value={d.hype} max={60} color="var(--hype)" label={Math.round(d.hype)} /></div>
        </div>
      ))}
      {!s.signed.length && <p className="muted">Nothing signed yet.</p>}
      <p className="muted small-print">Published games appear in your Catalog. Ports are up to you; sequels, remasters and DLC belong to the developer.</p>
    </>
  )
}

function Studios({ s }: { s: State }) {
  const [region, setRegion] = useState('')
  const [genre, setGenre] = useState(GENRES[0].id)
  if (!E.has(s, 'satellite')) return <Locked s={s} id="satellite" extra="Open branch studios abroad that make games for your catalog." />
  const free = E.BRANCH_REGIONS.filter(r => !s.branches.some(b => b.region === r.id))
  const genres = GENRES.filter(g => (g.year ?? 1) <= E.year(s))
  return (
    <>
      <p className="hint">Branch studios make games in their specialty genre on their own, using your best engine. Each game's budget comes out of your cash when it starts. Bigger branches make bigger games.</p>
      {s.branches.map(b => {
        const size = E.branchSize(b.level)
        return (
          <div key={b.id} className="card">
            <div className="row between">
              <span><b>{b.name}</b> <small className="muted">level {b.level}/{E.MAX_BRANCH_LEVEL} · {SIZE_BY_ID[size].name} games · {b.games} released · upkeep {money(E.branchUpkeep(s, b))}/wk</small></span>
              <span className="row">
                <Select value={b.genre} inline label={`${b.name} specialty`} onChange={v => act(st => E.setBranchGenre(st, b.id, v))} options={genres.map(g => ({ value: g.id, label: GENRE_BY_ID[g.id].name }))} />
                {b.level < E.MAX_BRANCH_LEVEL && <button className="small" disabled={s.cash < E.branchUpgradeCost(s, b)} onClick={() => act(st => E.upgradeBranch(st, b.id))}>Grow · {money(E.branchUpgradeCost(s, b))}</button>}
                <button className="small danger ghost" onClick={() => ask(`Close ${b.name}? The game in progress is lost.`, () => act(st => E.closeBranch(st, b.id)))}>Close</button>
              </span>
            </div>
            {b.current
              ? <div className="mini-row"><span>{b.current.name}</span><Bar value={b.progress} max={b.need} color="var(--good)" label={`${Math.round(b.progress / b.need * 100)}% · expect ~${E.branchQuality(s, b).toFixed(1)}`} /></div>
              : <p className="muted small-print">Waiting for {money(E.branchBudget(s, size))} to start the next game.</p>}
          </div>
        )
      })}
      {free.length > 0 && (
        <div className="card">
          <b>Open a branch</b>
          <div className="row wrap">
            <Select value={region} inline placeholder="Region…" label="Branch region" onChange={setRegion} options={free.map(r => ({ value: r.id, label: r.name }))} />
            <Select value={genre} inline label="Specialty genre" onChange={setGenre} options={genres.map(g => ({ value: g.id, label: GENRE_BY_ID[g.id].name }))} />
            <button disabled={!region || s.cash < E.branchOpenCost(s)} onClick={() => { act(st => E.openBranch(st, region, genre)); setRegion('') }}>Open · {money(E.branchOpenCost(s))}</button>
          </div>
        </div>
      )}
    </>
  )
}

function Media({ s }: { s: State }) {
  if (!E.has(s, 'merch')) return <Locked s={s} id="merch" extra="Sell your franchises to film, TV, comics and merchandise partners." />
  const fr = E.franchises(s).slice(0, 6)
  const w = E.week(s)
  return (
    <>
      <p className="hint">Partners make offers for your most famous franchises every quarter: merchandise first, then comics, TV, films and eventually theme parks. Films and shows can be hits that send fans back to the games, or flops.</p>
      <h3>Offers</h3>
      <div className="research-grid">
        {s.mediaOffers.map(o => {
          const k = E.mediaKind(o.kind)
          return (
            <div key={o.id} className="card research">
              <b>{k.name}: {E.franchiseName(s, o.franchise)}</b>
              <small className="muted">{o.partner} · expires in {o.expires - w} wk</small>
              <p className="muted">{money(o.upfront)} up front + {money(o.royalty)}/wk for {Math.round(o.weeks / 52 * 10) / 10} years{k.release ? `, starting when it comes out in ~${Math.round(k.release / 4.3)} months` : ''}</p>
              <div className="row">
                <button onClick={() => act(st => E.acceptMedia(st, o.id))}>Accept</button>
                <button className="ghost" onClick={() => act(st => E.declineMedia(st, o.id))}>Decline</button>
              </div>
            </div>
          )
        })}
        {!s.mediaOffers.length && <p className="muted">No offers right now. Famous franchises (lots of well-liked copies sold) attract them.</p>}
      </div>
      <h3>Deals</h3>
      {s.mediaDeals.map(d => (
        <div key={d.id} className="mini-row wide">
          <span>{d.title}</span>
          <small className="muted">{d.partner} · {w < d.releaseWeek ? `out in ${d.releaseWeek - w} wk` : `${d.quality !== null ? `rated ${d.quality.toFixed(1)} · ` : ''}${money(d.royalty * ((d.quality ?? 7) / 7))}/wk · ${d.weeksLeft} wk left`}</small>
        </div>
      ))}
      {!s.mediaDeals.length && <p className="muted">No deals yet.</p>}
      <h3>Franchise fame</h3>
      {fr.map(f => <div key={f.fid} className="mini-row wide"><span>{f.name} <small className="muted">· {f.entries} game{f.entries > 1 ? 's' : ''}</small></span><Bar value={f.fame} max={Math.max(1, fr[0]?.fame ?? 1)} label={num(f.fame)} /></div>)}
    </>
  )
}

function Services({ s }: { s: State }) {
  const [name, setName] = useState(`${s.company} Pass`)
  const sv = s.service
  const st = s.store
  return (
    <>
      <h3>Storefront</h3>
      {!E.has(s, 'storefront') ? <Locked s={s} id="storefront" /> : st ? (
        <div className="card">
          <div className="stats">
            <Stat label="PC market share">{pct(st.share)}</Stat>
            <Stat label="Fees / wk">{money(E.storeFees(s))}</Stat>
            <Stat label="Upkeep / wk">{money(E.storeUpkeep(s))}</Stat>
          </div>
          <Spark data={st.history.slice(-104)} color="var(--good)" />
          <p className="muted small-print">You keep the platform cut on the {pct(st.share)} of your PC sales that go through your store (PC revenue +{pct(E.storeBoost(s, 'pc') - 1)}). Share grows with your catalog, toward {pct(E.storeTargetShare(s))}.</p>
          <button className="small danger ghost" onClick={() => ask('Close your storefront?', () => act(x => E.closeStore(x)))}>Close store</button>
        </div>
      ) : (
        <div className="card"><p className="muted">Sell games on PC without the middleman, and charge other studios a fee.</p>
          <button disabled={s.cash < E.storeLaunchCost(s)} onClick={() => act(x => E.launchStore(x))}>Launch store · {money(E.storeLaunchCost(s))}</button></div>
      )}
      <h3>Subscription service</h3>
      {!E.has(s, 'subscription') ? <Locked s={s} id="subscription" /> : sv ? (
        <div className="card">
          <div className="stats">
            <Stat label="Subscribers">{num(sv.subscribers)}</Stat>
            <Stat label="Heading to">{num(E.serviceTarget(s))}</Stat>
            <Stat label="Revenue / wk">{money(sv.subscribers * sv.price * 12 / 52 * 0.85)}</Stat>
          </div>
          <Spark data={sv.history.slice(-104)} color="var(--accent)" />
          <label className="slider"><span>Price / month</span>
            <input type="range" min={3} max={40} value={sv.price} onChange={e => act(x => E.setServicePrice(x, +e.target.value))} /><b>${sv.price}</b>
          </label>
          <p className="muted small-print">{s.games.filter(g => E.inService(s, g)).length} games included (everything 6+ months old except live MMOs). They sell 25% less on their own while subscribers play them here. Better games mean more subscribers.</p>
          <button className="small danger ghost" onClick={() => ask(`Shut down ${sv.name}?`, () => act(x => E.closeService(x)))}>Shut down</button>
        </div>
      ) : (
        <div className="card">
          <p className="muted">Your whole back catalog for a monthly fee. Needs {E.SERVICE_MIN_GAMES}+ released games (you have {s.games.length}).</p>
          <div className="row">
            <label className="grow">Name<input value={name} onChange={e => setName(e.target.value)} maxLength={24} /></label>
            <button disabled={s.games.length < E.SERVICE_MIN_GAMES || s.cash < E.serviceLaunchCost(s) || !name.trim()} onClick={() => act(x => E.launchService(x, name))}>Launch · {money(E.serviceLaunchCost(s))}</button>
          </div>
        </div>
      )}
    </>
  )
}

function Stock({ s }: { s: State }) {
  const st = s.stock
  const value = E.companyValue(s)
  if (!st) {
    const why = E.ipoBlocker(s)
    return (
      <>
        <p className="hint">Going public sells 30% of {s.company} for cash. After that, the market judges your revenue growth every quarter. If you own less than half and miss twice in a row, the board makes demands.</p>
        <div className="stats"><Stat label="Company value">{money(value)}</Stat></div>
        <button className="primary" disabled={!!why} title={why ?? ''} onClick={() => ask(`Go public? You raise about ${money(value * 0.3)} and keep 70% of the company.`, () => act(x => E.ipo(x)), { confirmLabel: 'Ring the bell' })}>
          <Icon name="chart" /> {why ?? `IPO · raise ${money(value * 0.3)}`}
        </button>
      </>
    )
  }
  const own = E.ownership(s)
  return (
    <>
      <div className="stats">
        <Stat label="Share price">${st.price.toFixed(2)}</Stat>
        <Stat label="Market cap">{money(st.price * st.total)}</Stat>
        <Stat label="You own">{pct(own)}</Stat>
        <Stat label="Next report">{Math.max(0, 13 - (E.week(s) - st.quarterStart))} wk</Stat>
      </div>
      <div className="biz-chart"><Spark data={st.history.slice(-40)} color={st.misses ? 'var(--bad)' : 'var(--good)'} height={48} /></div>
      {own < 0.5 && <p className="error">You no longer hold a majority. The board can make demands after bad quarters.</p>}
      {st.pledge && <p className="hint">You promised shareholders a blockbuster: your next release needs an 8+.</p>}
      <div className="row wrap">
        {[0.05, 0.1].map(f => <button key={f} disabled={own < f} onClick={() => ask(`Sell ${pct(f)} of the company for about ${money(st.total * f * st.price * 0.97)}?`, () => act(x => E.sellShares(x, f)))}>Sell {pct(f)} <small>{money(st.total * f * st.price * 0.97)}</small></button>)}
        {[0.05, 0.1].map(f => <button key={`b${f}`} disabled={own >= 1 || s.cash < E.buyCost(s, f)} onClick={() => act(x => E.buyShares(x, f))}>Buy back {pct(f)} <small>{money(E.buyCost(s, f))}</small></button>)}
        <button className="ghost" disabled={s.cash < E.privateCost(s)} onClick={() => ask(`Buy every outstanding share for ${money(E.privateCost(s))} and go private?`, () => act(x => E.goPrivate(x)), { confirmLabel: 'Go private' })}>Go private <small>{money(E.privateCost(s))}</small></button>
      </div>
    </>
  )
}

export function BusinessPanel({ s }: { s: State }) {
  const [section, setSection] = useState<Section>('Publishing')
  return (
    <div>
      <div className="segmented" role="tablist" aria-label="Business sections">
        {SECTIONS.map(t => <button key={t} role="tab" aria-selected={section === t} className={section === t ? 'on' : ''} onClick={() => setSection(t)}>{t}</button>)}
      </div>
      <div role="tabpanel">
        {section === 'Publishing' && <Publishing s={s} />}
        {section === 'Studios' && <Studios s={s} />}
        {section === 'Media' && <Media s={s} />}
        {section === 'Services' && <Services s={s} />}
        {section === 'Stock' && <Stock s={s} />}
      </div>
    </div>
  )
}
