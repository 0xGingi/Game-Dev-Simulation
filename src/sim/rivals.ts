// Competing studios: they announce and ship games, crowd your launch windows, win awards, and can be bought.
import { GENRE_BY_ID, GENRES, RIVALS, TOPICS, type SizeId } from './data'
import { WEEKS_PER_YEAR, availablePlatforms, clamp, earn, expectedTier, engineTier, log, pick, platformUsers, rand, randomTitle, reputation, spend, week, year } from './core'
import { thirdPartyRelease } from './hardware'
import type { Award, Game, Release, Rival, State } from './types'

export function seedRivals(s: State) {
  s.rivals = RIVALS.map(r => ({
    id: s.nextId++, name: r.name, color: r.color, skill: r.skill, fans: 2000 * r.skill, games: 0,
    cadence: Math.round(rand(18, 34)), next: null, owned: false, founded: r.founded,
  }))
}

export const activeRivals = (s: State) => s.rivals.filter(r => r.founded <= year(s))

export function rivalValue(s: State, r: Rival) {
  return Math.round((60_000 + r.fans * 25 + r.games * 40_000) * (r.skill / 5) ** 2 * (1 + 0.08 * (year(s) - 1)))
}
export const subsidiaryIncome = (s: State, r: Rival) => Math.round(rivalValue(s, r) * 0.004)

function rivalSize(s: State): SizeId {
  const yr = year(s)
  const pool: SizeId[] = yr < 4 ? ['small', 'small', 'medium'] : yr < 10 ? ['small', 'medium', 'medium', 'large'] : ['medium', 'large', 'large', 'aaa']
  return pick(pool)
}

export function pushRelease(s: State, r: Release) {
  s.releases.push(r)
  if (s.releases.length > 120) s.releases.shift()
}

/** Rivals ship where the buyers are: weighted by audience and genre fit. Your consoles get a reputation bonus. */
export function choosePlatforms(s: State, genre: string) {
  const pool = availablePlatforms(s).map(p => ({
    id: p.id,
    w: platformUsers(s, p) * p.spend * (p.aff[genre] ?? 0.7) * (s.consoles.some(c => c.id === p.id) ? 0.5 + reputation(s) / 10 : 1),
  })).filter(x => x.w > 0)
  const out: string[] = []
  const n = 1 + Math.floor(rand(0, 3))
  while (out.length < n && pool.length) {
    let roll = rand(0, pool.reduce((sum, x) => sum + x.w, 0))
    const i = Math.max(0, pool.findIndex(x => (roll -= x.w) <= 0))
    out.push(pool.splice(i, 1)[0].id)
  }
  return out
}

/** Your games launching next to strong same-genre rival releases on the same platforms sell less up front. */
export function competition(s: State, gm: Game) {
  const mine = new Set(gm.platforms.map(p => p.id))
  const crowd = s.releases
    .filter(r => !r.mine && r.genre === gm.genre && Math.abs(r.week - gm.releaseWeek) <= 4 && !s.rivals.some(x => x.owned && x.name === r.studio))
    .filter(r => !r.platforms?.length || r.platforms.some(p => mine.has(p)))
    .reduce((sum, r) => sum + r.score / 10, 0)
  return 1 / (1 + 0.3 * crowd)
}

export function rivalWeek(s: State) {
  const w = week(s)
  const licenseBoost = s.engineLicensing ? 0.003 : 0
  for (const r of activeRivals(s)) {
    r.skill = clamp(r.skill + 0.0016 + licenseBoost + rand(-0.003, 0.003), 3, 9) // rivals keep pace with rising standards
    if (r.owned) earn(s, subsidiaryIncome(s, r), 'subsidiaries')
    if (!r.next && Math.random() < 1 / r.cadence) {
      const genre = Math.random() < 0.35 ? s.trend.genre : pick(GENRES).id
      const topic = pick(TOPICS.filter(t => !t.bad.includes(genre))).id
      r.next = { week: w + Math.round(rand(6, 14)), name: randomTitle(), genre, topic, size: rivalSize(s), platforms: choosePlatforms(s, genre) }
      if (!r.owned) log(s, `${r.name} announced "${r.next.name}", a ${GENRE_BY_ID[genre].name} game due in ${r.next.week - w} weeks.`)
    }
    if (r.next && r.next.week <= w) {
      const n = r.next
      const score = Math.round(clamp(r.skill + rand(-2, 2.2) + (n.genre === s.trend.genre ? 0.3 : 0), 1, 10) * 10) / 10
      const platforms = n.platforms ?? []
      pushRelease(s, { name: n.name, studio: r.name, genre: n.genre, topic: n.topic, size: n.size, score, week: w, mine: r.owned, platforms })
      for (const c of s.consoles) if (platforms.includes(c.id)) thirdPartyRelease(s, c, r.name, n.name, n.size, score)
      r.games++
      r.fans = Math.round(r.fans * 0.97 + Math.max(0, score - 4) * 1500 * (n.size === 'aaa' ? 3 : n.size === 'large' ? 2 : 1))
      r.next = null
      if (r.owned) {
        s.fans += Math.round(Math.max(0, score - 5) * 400)
        log(s, `Your subsidiary ${r.name} released "${n.name}" (${score.toFixed(1)}).`, score >= 7 ? 'good' : 'info')
      } else if (score >= 8.5) log(s, `${r.name}'s "${n.name}" is a smash hit with ${score.toFixed(1)} average reviews.`)
    }
  }
}

export function acquire(s: State, id: number) {
  const r = s.rivals.find(x => x.id === id)
  if (!r || r.owned) return
  const price = rivalValue(s, r)
  if (s.cash < price) return
  spend(s, price, 'other')
  r.owned = true
  log(s, `${s.company} acquired ${r.name}! They will now pay dividends and stop competing with you.`, 'good')
}

/** Engine licensing pays when your tech is at or ahead of the era — but makes rivals better. */
export function licensingIncome(s: State) {
  const tier = engineTier(s)
  const lead = tier - expectedTier(year(s))
  if (lead < 0) return 0
  const buyers = activeRivals(s).filter(r => !r.owned).length
  return Math.round(400 * tier ** 2 * (1 + 0.1 * (year(s) - 1)) * (1 + lead * 0.5) * buyers)
}

/** Year-end awards: Game of the Year plus best-in-genre for every genre with releases. */
export function yearEndAwards(s: State) {
  const w = week(s)
  const y = Math.floor(w / WEEKS_PER_YEAR) // the year that just ended (1-based)
  const pool = s.releases.filter(r => r.week >= w - WEEKS_PER_YEAR && r.week < w)
  if (!pool.length) return
  const best = (list: Release[]) => list.reduce((a, b) => (b.score > a.score ? b : a))
  const won: Award[] = []
  const goty = best(pool)
  won.push({ year: y, title: 'Game of the Year', game: goty.name, studio: goty.studio, mine: goty.mine })
  for (const g of GENRES) {
    const list = pool.filter(r => r.genre === g.id)
    if (list.length >= 2) {
      const b = best(list)
      won.push({ year: y, title: `Best ${g.name}`, game: b.name, studio: b.studio, mine: b.mine })
    }
  }
  s.awards.push(...won)
  for (const a of won.filter(a => a.mine)) {
    const gm = s.games.find(g => g.name === a.game && g.releaseWeek >= w - WEEKS_PER_YEAR)
    const big = a.title === 'Game of the Year'
    if (gm) {
      gm.awards.push(`${a.title} Y${y}`)
      gm.bumpWeek = w
      gm.bumpSize = big ? 2 : 0.8
    }
    s.fans += Math.round(s.fans * (big ? 0.2 : 0.05) + (big ? 5000 : 1000))
    if (big) for (const e of s.employees) e.morale = Math.min(100, e.morale + 15)
  }
  const mine = won.filter(a => a.mine)
  log(s, `Year ${y} awards: Game of the Year goes to "${goty.name}" by ${goty.studio}.${mine.length ? ` You won ${mine.length} award${mine.length > 1 ? 's' : ''}!` : ''}`, mine.length ? 'good' : 'info', mine.length ? 'trophy' : undefined)
  if (mine.length) s.pause = true
}
