// Going public: an IPO raises cash, then every quarter the market judges your revenue growth.
// Sell shares for cash (and lose control), buy them back, or take the company private again.
import { WEEKS_PER_YEAR, clamp, earn, inflation, log, pushCapped, rand, spend, week, year } from './core'
import { rivalValue } from './rivals'
import type { State } from './types'

const OPERATING = (src: string) => src !== 'loans' && src !== 'deals' && src !== 'stock'
const operatingIncome = (s: State, weeks: number) =>
  s.ledger.slice(-weeks).reduce((sum, l) => sum + Object.entries(l.in).reduce((a, [k, v]) => a + (OPERATING(k) ? v : 0), 0), 0)

/** What the market thinks the studio is worth. */
export function companyValue(s: State) {
  const debt = s.loans.reduce((sum, l) => sum + l.weekly * l.weeksLeft, 0)
  const owned = s.rivals.filter(r => r.owned).reduce((sum, r) => sum + rivalValue(s, r), 0)
  return Math.max(1e5, Math.round(Math.max(0, s.cash - debt) + operatingIncome(s, WEEKS_PER_YEAR) * 2.5 + s.fans * 15 * inflation(s) + owned))
}

export const IPO_MIN_VALUE = 5e7
export function ipoBlocker(s: State): string | null {
  if (s.stock) return 'Already public'
  if (year(s) < 10) return 'Available from year 10'
  if (companyValue(s) < IPO_MIN_VALUE * inflation(s)) return `Needs a company value of $${Math.round(IPO_MIN_VALUE * inflation(s) / 1e6)}M`
  return null
}
const TOTAL_SHARES = 1e8
export function ipo(s: State) {
  if (ipoBlocker(s)) return
  const value = companyValue(s)
  const price = value / TOTAL_SHARES
  s.stock = { total: TOTAL_SHARES, owned: TOTAL_SHARES * 0.7, price, history: [price], quarterRevenue: 0, lastQuarter: operatingIncome(s, 13), misses: 0, quarterStart: week(s), pledge: false }
  earn(s, value * 0.3, 'stock')
  log(s, `${s.company} is now public! The IPO sold 30% of the company for $${Math.round(value * 0.3).toLocaleString()}. Shareholders expect growth every quarter.`, 'good', 'trophy')
}

export const ownership = (s: State) => (s.stock ? s.stock.owned / s.stock.total : 1)
export function sellShares(s: State, pct: number) {
  const st = s.stock
  if (!st) return
  const n = Math.min(st.owned, st.total * pct)
  if (n <= 0) return
  st.owned -= n
  earn(s, n * st.price * 0.97, 'stock')
  st.price *= 1 - pct * 0.5 // the market notices insiders selling
  log(s, `Sold ${(n / st.total * 100).toFixed(0)}% of the company. You now own ${(ownership(s) * 100).toFixed(0)}%.`)
}
export const buyCost = (s: State, pct: number) => (s.stock ? Math.min(s.stock.total - s.stock.owned, s.stock.total * pct) * s.stock.price * 1.03 : 0)
export function buyShares(s: State, pct: number) {
  const st = s.stock
  if (!st || s.cash < buyCost(s, pct)) return
  const n = Math.min(st.total - st.owned, st.total * pct)
  spend(s, buyCost(s, pct), 'other')
  st.owned += n
  st.price *= 1 + pct * 0.3
}
export const privateCost = (s: State) => (s.stock ? (s.stock.total - s.stock.owned) * s.stock.price * 1.25 : 0)
export function goPrivate(s: State) {
  if (!s.stock || s.cash < privateCost(s)) return
  spend(s, privateCost(s), 'other')
  s.stock = null
  log(s, `${s.company} bought back every share and is a private company again.`, 'good')
}

/** Quarterly results: growth moves the share price; repeated misses anger the board if you don't hold a majority. */
function quarter(s: State) {
  const st = s.stock!
  const rev = operatingIncome(s, 13)
  const growth = st.lastQuarter > 0 ? (rev - st.lastQuarter) / st.lastQuarter : 0
  const fair = companyValue(s) / st.total
  st.price = Math.max(0.01, (st.price * 0.6 + fair * 0.4) * clamp(1 + growth * 0.6 + rand(-0.06, 0.06), 0.7, 1.4))
  st.misses = growth < -0.02 ? st.misses + 1 : 0
  st.lastQuarter = rev
  st.quarterStart = week(s)
  pushCapped(st.history, st.price)
  log(s, `Quarterly results: revenue $${Math.round(rev).toLocaleString()} (${growth >= 0 ? '+' : ''}${(growth * 100).toFixed(0)}%). Shares now $${st.price.toFixed(2)}.`, growth >= 0 ? 'good' : 'bad')
  if (st.misses >= 2 && ownership(s) < 0.5 && !s.event) {
    s.event = {
      key: 'board', title: 'The board is restless',
      text: `Two bad quarters in a row. You own only ${(ownership(s) * 100).toFixed(0)}% of ${s.company}, and the board wants action.`,
      options: [
        { label: 'Freeze salaries', hint: 'Everyone -15 morale; the board calms down' },
        { label: 'Promise a blockbuster', hint: 'Next release: 8+ lifts shares 15%, anything less sinks them 25%' },
        { label: `Special dividend ($${Math.round(companyValue(s) * 0.02).toLocaleString()})`, hint: 'Expensive, but shareholders are happy', disabled: s.cash < companyValue(s) * 0.02 },
      ],
      data: {},
    }
    s.pause = true
  }
}
export function resolveBoard(s: State, choice: number) {
  const st = s.stock
  if (!st) return
  if (choice === 0) for (const e of s.employees) e.morale = Math.max(0, e.morale - 15)
  if (choice === 1) st.pledge = true
  if (choice === 2) { spend(s, companyValue(s) * 0.02, 'other'); st.price *= 1.05 }
  st.misses = 0
}
/** Called when one of your games ships while a blockbuster is promised. */
export function pledgeResult(s: State, score: number) {
  const st = s.stock
  if (!st?.pledge) return
  st.pledge = false
  st.price *= score >= 8 ? 1.15 : 0.75
  log(s, score >= 8 ? 'You delivered the promised blockbuster. Shares jump.' : 'The promised blockbuster wasn’t one. Shares tumble.', score >= 8 ? 'good' : 'bad')
}

export function stockWeek(s: State) {
  if (s.stock && week(s) - s.stock.quarterStart >= 13) quarter(s)
}
