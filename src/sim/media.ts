// Franchise media (merch, comics, TV, film, theme parks), your own game subscription service, and your own PC store.
import { MEDIA_KINDS, MEDIA_PARTNERS, PLATFORM_BY_ID, SIZE_BY_ID } from './data'
import { WEEKS_PER_YEAR, availablePlatforms, clamp, earn, has, inflation, log, pick, platformUsers, pushCapped, rand, spend, week, year } from './core'
import type { Game, State } from './types'

// ---------- franchises ----------
/** A franchise's pull: copies sold, weighted by how well-liked each entry is. */
export const franchiseGames = (s: State, fid: number) => s.games.filter(g => g.franchise === fid && !g.indie)
export const franchiseFame = (s: State, fid: number) => franchiseGames(s, fid).reduce((sum, g) => sum + g.units * (g.userScore / 10) ** 2, 0)
export const franchiseName = (s: State, fid: number) => s.games.find(g => g.id === fid)?.name ?? 'Unknown'
export const franchises = (s: State) => [...new Set(s.games.filter(g => !g.indie).map(g => g.franchise))]
  .map(fid => ({ fid, name: franchiseName(s, fid), fame: franchiseFame(s, fid), entries: franchiseGames(s, fid).length }))
  .sort((a, b) => b.fame - a.fame)

export const mediaKind = (id: string) => MEDIA_KINDS.find(k => k.id === id)!

function makeMediaOffers(s: State) {
  if (!has(s, 'merch')) return
  s.mediaOffers = s.mediaOffers.filter(o => o.expires > week(s))
  for (const k of [...MEDIA_KINDS].reverse()) {
    if (s.mediaOffers.length >= 3 || year(s) < k.minYear) continue
    const taken = (fid: number) => s.mediaDeals.some(d => d.franchise === fid && d.kind === k.id) || s.mediaOffers.some(o => o.franchise === fid && o.kind === k.id)
    const f = franchises(s).find(x => x.fame >= k.fame && !taken(x.fid) && (k.id !== 'movie' || x.entries >= 2))
    if (!f || Math.random() < 0.4) continue
    const pull = Math.sqrt(f.fame / k.fame)
    s.mediaOffers.push({
      id: s.nextId++, franchise: f.fid, kind: k.id, partner: pick(MEDIA_PARTNERS[k.id]),
      upfront: Math.round(k.upfront * 1e5 * pull * inflation(s) * rand(0.8, 1.2) / 1000) * 1000,
      royalty: Math.round(k.royalty * 1e4 * pull * inflation(s) * rand(0.8, 1.2) / 100) * 100,
      weeks: k.weeks, expires: week(s) + 12,
    })
  }
}

export function acceptMedia(s: State, id: number) {
  const o = s.mediaOffers.find(x => x.id === id)
  if (!o) return
  const k = mediaKind(o.kind)
  s.mediaOffers = s.mediaOffers.filter(x => x !== o)
  earn(s, o.upfront, 'media')
  const title = `${franchiseName(s, o.franchise)}${k.id === 'movie' ? ': The Movie' : k.id === 'tv' ? ': The Series' : k.id === 'park' ? ' Adventure' : k.id === 'comic' ? ' Comics' : ' merch'}`
  s.mediaDeals.push({ id: o.id, franchise: o.franchise, kind: o.kind, partner: o.partner, title, royalty: o.royalty, weeksLeft: o.weeks, releaseWeek: week(s) + k.release, quality: k.release ? null : 7 })
  log(s, `${o.partner} signed ${title}: ${'$' + o.upfront.toLocaleString()} up front.${k.release ? ` It comes out in about ${Math.round(k.release / 4)} months.` : ''}`, 'good')
}
export const declineMedia = (s: State, id: number) => { s.mediaOffers = s.mediaOffers.filter(x => x.id !== id) }

/** A film or show lands: hits send fans back to the games, flops embarrass the franchise. */
function mediaRelease(s: State, d: State['mediaDeals'][number]) {
  const games = franchiseGames(s, d.franchise)
  const avg = games.reduce((sum, g) => sum + g.userScore, 0) / Math.max(1, games.length)
  d.quality = clamp(rand(2, 9) + (avg - 7) * 0.5, 1, 10)
  const q = d.quality
  if (q >= 7) {
    for (const g of games) { g.bumpWeek = week(s); g.bumpSize = Math.max(g.bumpSize, 1) }
    const fans = Math.round(Math.min(2e5, franchiseFame(s, d.franchise) * 0.005))
    s.fans += fans
    log(s, `${d.title} is a hit (${q.toFixed(1)}/10)! ${fans.toLocaleString()} new fans, and the games are selling again.`, 'good', 'trophy')
  } else if (q < 4) {
    s.fans = Math.round(s.fans * 0.98)
    for (const g of games) g.userScore = Math.max(1, g.userScore - 0.1)
    log(s, `${d.title} flopped (${q.toFixed(1)}/10). Fans of the games are not amused.`, 'bad')
  } else log(s, `${d.title} came out to a lukewarm reception (${q.toFixed(1)}/10).`)
}

function mediaWeek(s: State) {
  if (week(s) % 13 === 0) makeMediaOffers(s)
  for (const d of [...s.mediaDeals]) {
    if (week(s) < d.releaseWeek) continue
    if (d.quality === null) mediaRelease(s, d)
    earn(s, d.royalty * (d.quality! / 7), 'media')
    if (--d.weeksLeft <= 0) s.mediaDeals = s.mediaDeals.filter(x => x !== d)
  }
}

// ---------- subscription service ----------
export const serviceLaunchCost = (s: State) => Math.round(3e6 * inflation(s))
export const SERVICE_MIN_GAMES = 15
/** Games in the subscription: anything (not a live MMO) out for at least 6 months. */
export const inService = (s: State, g: Game) => !!s.service && !g.mmo?.online && week(s) - g.releaseWeek >= 26
export function serviceTarget(s: State) {
  const sv = s.service!
  // a deep library of big, well-liked games is what people subscribe for
  const value = s.games.filter(g => inService(s, g)).reduce((sum, g) => sum + (g.userScore / 10) ** 3 * SIZE_BY_ID[g.size].reach, 0)
  const appeal = 1 - Math.exp(-value / 60)
  const audience = availablePlatforms(s).reduce((sum, p) => sum + platformUsers(s, p), 0) * 0.002
  return Math.round(audience * appeal * (10 / sv.price) ** 1.3)
}
export function launchService(s: State, name: string) {
  if (s.service || !has(s, 'subscription') || s.games.length < SERVICE_MIN_GAMES || s.cash < serviceLaunchCost(s) || !name.trim()) return
  spend(s, serviceLaunchCost(s), 'production')
  s.service = { name: name.trim(), price: 10, subscribers: 0, history: [], since: week(s) }
  log(s, `${name.trim()} launches: your whole back catalog for a monthly fee. Catalog games sell a little less as players subscribe instead.`, 'good')
}
export function setServicePrice(s: State, price: number) { if (s.service) s.service.price = clamp(Math.round(price), 3, 40) }
export function closeService(s: State) {
  if (!s.service) return
  log(s, `${s.service.name} shut down. ${s.service.subscribers.toLocaleString()} subscribers are sad.`, 'bad')
  s.service = null
}
function serviceWeek(s: State) {
  const sv = s.service
  if (!sv) return
  sv.subscribers = Math.max(0, Math.round(sv.subscribers + (serviceTarget(s) - sv.subscribers) * 0.06))
  earn(s, sv.subscribers * sv.price * 12 / WEEKS_PER_YEAR * 0.85, 'service')
  spend(s, sv.subscribers * 0.04 * inflation(s), 'servers')
  pushCapped(sv.history, sv.subscribers)
}

// ---------- own storefront ----------
export const storeLaunchCost = (s: State) => Math.round(2e6 * inflation(s))
export const storeUpkeep = (s: State) => Math.round(3e4 * inflation(s))
export function launchStore(s: State) {
  if (s.store || !has(s, 'storefront') || s.cash < storeLaunchCost(s)) return
  spend(s, storeLaunchCost(s), 'production')
  s.store = { share: 0.02, since: week(s), history: [] }
  log(s, 'Your PC storefront is live. As it wins market share you keep more of every PC sale, and collect fees on other studios’ games.', 'good')
}
export function closeStore(s: State) { if (s.store) { s.store = null; log(s, 'Your storefront has closed.', 'bad') } }
export const storeTargetShare = (s: State) => clamp(0.08 + 0.25 * (1 - Math.exp(-s.games.length / 40)) + (s.service ? 0.1 : 0), 0, 0.5)
/** Weekly fees from other studios' PC sales through your store. */
export const storeFees = (s: State) => Math.round((s.store?.share ?? 0) * platformUsers(s, PLATFORM_BY_ID.pc) * 0.01 * inflation(s))
function storeWeek(s: State) {
  const st = s.store
  if (!st) return
  st.share += (storeTargetShare(s) - st.share) * 0.02
  earn(s, storeFees(s), 'store')
  spend(s, storeUpkeep(s), 'other')
  pushCapped(st.history, Math.round(st.share * 1000) / 10)
}
/** Revenue multiplier on PC sales of your own games: no platform cut on the share sold through your store. */
export const storeBoost = (s: State, platformId: string) => (platformId === 'pc' && s.store ? 1 + s.store.share * (0.3 / 0.7) : 1)

export function mediaServicesWeek(s: State) {
  mediaWeek(s)
  serviceWeek(s)
  storeWeek(s)
}

