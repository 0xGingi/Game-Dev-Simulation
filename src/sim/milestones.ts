// Studio milestones: checked weekly, each grants a small fan bonus once.
import { PERKS } from './data'
import { log } from './core'
import type { State } from './types'

export interface Milestone { id: string; name: string; desc: string; fans: number; check: (s: State) => boolean }

const mine = (s: State) => s.awards.filter(a => a.mine)
const peakPlayers = (s: State) => Math.max(0, ...s.games.map(g => g.mmo?.peak ?? 0))

export const MILESTONES: Milestone[] = [
  { id: 'first', name: 'Hello, World', desc: 'Release your first game.', fans: 100, check: s => s.games.length >= 1 },
  { id: 'good', name: 'Critical Darling', desc: 'Release a game averaging 8 or more.', fans: 500, check: s => s.games.some(g => g.score >= 8) },
  { id: 'perfect', name: 'Masterpiece', desc: 'Release a game with a perfect 10 average.', fans: 5000, check: s => s.games.some(g => g.score >= 10) },
  { id: 'team', name: 'Real Studio', desc: 'Employ 8 people.', fans: 300, check: s => s.employees.length >= 8 },
  { id: 'bigteam', name: 'Big Leagues', desc: 'Employ 20 people.', fans: 1500, check: s => s.employees.length >= 20 },
  { id: 'million', name: 'Millionaire', desc: 'Have $1M in the bank.', fans: 500, check: s => s.cash >= 1e6 },
  { id: 'hundred', name: 'Nine Figures', desc: 'Have $100M in the bank.', fans: 5000, check: s => s.cash >= 1e8 },
  { id: 'billion', name: 'Billionaire', desc: 'Have $1B in the bank.', fans: 20000, check: s => s.cash >= 1e9 },
  { id: 'fans', name: 'Fan Club', desc: 'Reach 100,000 fans.', fans: 0, check: s => s.fans >= 1e5 },
  { id: 'catalog', name: 'Back Catalog', desc: 'Release 25 games.', fans: 2000, check: s => s.games.length >= 25 },
  { id: 'trilogy', name: 'Trilogy', desc: 'Release the third entry in a franchise.', fans: 1500, check: s => s.games.some(g => g.entry >= 3) },
  { id: 'goty', name: 'Game of the Year', desc: 'Win Game of the Year.', fans: 3000, check: s => mine(s).some(a => a.title === 'Game of the Year') },
  { id: 'sweep', name: 'Awards Sweep', desc: 'Win 10 awards.', fans: 5000, check: s => mine(s).length >= 10 },
  { id: 'mmo', name: 'Living World', desc: 'Reach 100,000 players in an MMO.', fans: 4000, check: s => peakPlayers(s) >= 1e5 },
  { id: 'mmo1m', name: 'Digital Nation', desc: 'Reach 1,000,000 players in an MMO.', fans: 15000, check: s => peakPlayers(s) >= 1e6 },
  { id: 'mogul', name: 'Mogul', desc: 'Acquire a rival studio.', fans: 3000, check: s => s.rivals.some(r => r.owned) },
  { id: 'console', name: 'Platform Holder', desc: 'Launch your own console.', fans: 8000, check: s => s.consoles.some(c => c.users > 0) },
  { id: 'contracts', name: 'Reliable Partner', desc: 'Complete 5 contract jobs.', fans: 500, check: s => s.stats.contracts >= 5 },
  { id: 'perks', name: 'Dream Office', desc: 'Install every office perk.', fans: 2000, check: s => PERKS.every(p => s.perks.includes(p.id)) },
  { id: 'tower', name: 'Skyline', desc: 'Move into the Tower.', fans: 3000, check: s => s.officeTier >= 4 },
]

export function checkMilestones(s: State) {
  for (const m of MILESTONES) {
    if (s.milestones.includes(m.id) || !m.check(s)) continue
    s.milestones.push(m.id)
    s.fans += m.fans
    log(s, `Milestone: ${m.name} — ${m.desc}${m.fans ? ` (+${m.fans.toLocaleString()} fans)` : ''}`, 'good', 'medal')
  }
}
