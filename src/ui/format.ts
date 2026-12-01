// Number formatting for the UI.
export { money } from '../sim/core'
export const num = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}K` : Math.round(n).toLocaleString()
export const pct = (n: number) => `${Math.round(n * 100)}%`
