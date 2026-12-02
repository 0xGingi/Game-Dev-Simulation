// Static game content. Everything here is tuning data — tweak freely.

export const AREAS = ['gameplay', 'story', 'world', 'graphics', 'audio', 'tech'] as const
export type Area = (typeof AREAS)[number]
export type Skill = 'design' | 'tech' | 'art'

/** How much each skill drives each focus area. */
export const AREA_SKILL: Record<Area, Partial<Record<Skill, number>>> = {
  gameplay: { design: 1 },
  story: { design: 1 },
  world: { design: 0.5, art: 0.5 },
  graphics: { art: 1 },
  audio: { art: 1 },
  tech: { tech: 1 },
}

export interface Genre {
  id: string
  name: string
  ideal: Record<Area, number> // ideal focus split, sums to 1
  mmoFit: number // how well it works as an MMO
  year?: number // earliest year it can be researched
}

const g = (gameplay: number, story: number, world: number, graphics: number, audio: number, tech: number) =>
  ({ gameplay, story, world, graphics, audio, tech })

export const GENRES: Genre[] = [
  { id: 'action', name: 'Action', ideal: g(0.3, 0.05, 0.15, 0.25, 0.1, 0.15), mmoFit: 0.6 },
  { id: 'adventure', name: 'Adventure', ideal: g(0.1, 0.35, 0.25, 0.15, 0.1, 0.05), mmoFit: 0.4 },
  { id: 'puzzle', name: 'Puzzle', ideal: g(0.45, 0.05, 0.1, 0.15, 0.15, 0.1), mmoFit: 0.2 },
  { id: 'rpg', name: 'RPG', ideal: g(0.2, 0.25, 0.25, 0.1, 0.05, 0.15), mmoFit: 1 },
  { id: 'strategy', name: 'Strategy', ideal: g(0.35, 0.1, 0.15, 0.05, 0.05, 0.3), mmoFit: 0.5 },
  { id: 'simulation', name: 'Simulation', ideal: g(0.3, 0.05, 0.2, 0.1, 0.05, 0.3), mmoFit: 0.6 },
  { id: 'racing', name: 'Racing', ideal: g(0.25, 0, 0.15, 0.3, 0.1, 0.2), mmoFit: 0.4 },
  { id: 'shooter', name: 'Shooter', ideal: g(0.25, 0.05, 0.2, 0.2, 0.1, 0.2), mmoFit: 0.7 },
  { id: 'platformer', name: 'Platformer', ideal: g(0.4, 0.05, 0.2, 0.2, 0.1, 0.05), mmoFit: 0.2 },
  { id: 'sports', name: 'Sports', ideal: g(0.35, 0, 0.1, 0.25, 0.1, 0.2), mmoFit: 0.5, year: 2 },
  { id: 'fighting', name: 'Fighting', ideal: g(0.4, 0.05, 0.05, 0.25, 0.1, 0.15), mmoFit: 0.5, year: 3 },
  { id: 'visualnovel', name: 'Visual Novel', ideal: g(0.05, 0.55, 0.1, 0.2, 0.1, 0), mmoFit: 0.1, year: 4 },
  { id: 'rhythm', name: 'Rhythm', ideal: g(0.35, 0.05, 0.05, 0.15, 0.4, 0), mmoFit: 0.3, year: 5 },
  { id: 'stealth', name: 'Stealth', ideal: g(0.3, 0.2, 0.25, 0.1, 0.1, 0.05), mmoFit: 0.3, year: 7 },
  { id: 'survival', name: 'Survival', ideal: g(0.3, 0.1, 0.3, 0.1, 0.1, 0.1), mmoFit: 0.8, year: 10 },
  { id: 'roguelike', name: 'Roguelike', ideal: g(0.45, 0.05, 0.25, 0.05, 0.05, 0.15), mmoFit: 0.3, year: 12 },
  { id: 'sandbox', name: 'Sandbox', ideal: g(0.3, 0, 0.35, 0.1, 0.05, 0.2), mmoFit: 0.9, year: 14 },
]

export interface Topic { id: string; name: string; good: string[]; bad: string[] }
const t = (name: string, good: string[], bad: string[] = []): Topic =>
  ({ id: name.toLowerCase().replace(/[^a-z]/g, ''), name, good, bad })

export const TOPICS: Topic[] = [
  t('Fantasy', ['rpg', 'adventure', 'strategy', 'roguelike'], ['racing', 'sports']),
  t('Sci-Fi', ['shooter', 'strategy', 'rpg', 'survival']),
  t('Pirates', ['adventure', 'action', 'strategy'], ['puzzle', 'rhythm']),
  t('Detective', ['adventure', 'puzzle', 'visualnovel'], ['racing', 'shooter', 'sports']),
  t('Ninja', ['action', 'stealth', 'platformer', 'fighting'], ['simulation', 'strategy']),
  t('Farm', ['simulation', 'puzzle', 'sandbox'], ['shooter', 'racing', 'fighting']),
  t('Medieval', ['strategy', 'rpg', 'simulation'], ['racing', 'rhythm']),
  t('Zombies', ['shooter', 'action', 'survival'], ['racing', 'simulation', 'sports']),
  t('Space', ['simulation', 'strategy', 'shooter', 'sandbox']),
  t('City', ['simulation', 'strategy', 'sandbox'], ['shooter', 'rpg', 'fighting']),
  t('Cyberpunk', ['rpg', 'shooter', 'action', 'stealth'], ['puzzle', 'sports']),
  t('Street Racing', ['racing'], ['rpg', 'strategy', 'adventure', 'visualnovel']),
  t('Horror', ['adventure', 'action', 'shooter', 'survival', 'visualnovel'], ['racing', 'sports', 'rhythm']),
  t('Mythology', ['rpg', 'action', 'strategy', 'fighting']),
  t('Dinosaurs', ['action', 'simulation', 'survival']),
  t('Military', ['shooter', 'strategy', 'simulation', 'stealth'], ['puzzle', 'rhythm']),
  t('Post-Apocalyptic', ['rpg', 'shooter', 'survival'], ['puzzle', 'sports']),
  t('Superheroes', ['action', 'fighting'], ['puzzle', 'simulation']),
  t('Cooking', ['simulation', 'puzzle', 'rhythm'], ['shooter', 'rpg', 'fighting']),
  t('Dungeon', ['rpg', 'action', 'roguelike'], ['racing', 'sports']),
  t('Wild West', ['shooter', 'action', 'rpg'], ['puzzle', 'rhythm']),
  t('Vikings', ['strategy', 'action', 'survival'], ['racing', 'visualnovel']),
  t('Ancient Egypt', ['strategy', 'adventure', 'puzzle'], ['racing', 'shooter']),
  t('Samurai', ['action', 'fighting', 'stealth'], ['racing', 'puzzle']),
  t('Dragons', ['rpg', 'action', 'strategy'], ['racing', 'sports']),
  t('Vampires', ['rpg', 'action', 'visualnovel'], ['sports', 'racing']),
  t('Aliens', ['shooter', 'strategy', 'survival'], ['sports']),
  t('Robots', ['action', 'fighting', 'puzzle', 'platformer']),
  t('Mechs', ['shooter', 'fighting', 'strategy'], ['visualnovel', 'rhythm']),
  t('Steampunk', ['adventure', 'rpg', 'strategy'], ['sports']),
  t('Time Travel', ['adventure', 'puzzle', 'platformer'], ['sports', 'racing']),
  t('Spies', ['stealth', 'action', 'adventure'], ['rhythm', 'simulation']),
  t('Crime', ['action', 'shooter', 'stealth'], ['puzzle', 'rhythm']),
  t('Magic School', ['rpg', 'visualnovel', 'adventure'], ['shooter', 'racing']),
  t('Underwater', ['adventure', 'survival', 'simulation'], ['racing', 'fighting']),
  t('Monsters', ['rpg', 'action', 'fighting', 'roguelike']),
  t('Theme Park', ['simulation', 'strategy', 'sandbox'], ['shooter', 'fighting', 'stealth']),
  t('Pets', ['simulation', 'puzzle', 'platformer'], ['shooter', 'fighting', 'survival']),
  t('Sports Stars', ['sports', 'simulation'], ['rpg', 'stealth', 'visualnovel']),
  t('Music', ['rhythm', 'simulation', 'visualnovel'], ['shooter', 'strategy', 'survival']),
  t('Fairy Tale', ['adventure', 'platformer', 'puzzle', 'visualnovel'], ['shooter', 'sports']),
]
export const START_TOPICS = ['fantasy', 'scifi', 'pirates', 'detective', 'ninja', 'farm']
export const START_GENRES = ['action', 'adventure', 'puzzle']

export interface Platform {
  id: string
  name: string
  release: number // year (1-based)
  retire: number | null
  peak: number // users at plateau
  growth: number // yearly user growth after launch
  spend: number // purchase propensity (mobile users buy less)
  license: number // per-game dev kit / license fee
  mmo: boolean
  aff: Partial<Record<string, number>> // genre affinity, default 0.7
  color: string
}

export const PLATFORMS: Platform[] = [
  { id: 'pc', name: 'PC', release: 1, retire: null, peak: 1.2e6, growth: 0.12, spend: 1, license: 0, mmo: true, color: '#5b8def',
    aff: { strategy: 1, simulation: 1, rpg: 0.9, adventure: 0.9, shooter: 0.9, racing: 0.6 } },
  { id: 'boxer', name: 'Boxer Home', release: 1, retire: 8, peak: 4e6, growth: 0, spend: 1, license: 5e3, mmo: false, color: '#e06c5b',
    aff: { action: 1, racing: 0.9, puzzle: 0.8, rpg: 0.6, simulation: 0.5, strategy: 0.4 } },
  { id: 'pocket', name: 'PocketPal', release: 4, retire: 12, peak: 8e6, growth: 0, spend: 0.9, license: 2e4, mmo: false, color: '#9bbc0f',
    aff: { puzzle: 1, action: 0.9, rpg: 0.8, simulation: 0.6, strategy: 0.5, shooter: 0.4 } },
  { id: 'nova', name: 'Nova Station', release: 6, retire: 15, peak: 15e6, growth: 0, spend: 1, license: 6e4, mmo: false, color: '#8e7cc3',
    aff: { action: 1, racing: 1, shooter: 0.9, rpg: 0.9, adventure: 0.8, strategy: 0.5 } },
  { id: 'pocket2', name: 'PocketPal Prism', release: 11, retire: 19, peak: 18e6, growth: 0, spend: 0.9, license: 5e4, mmo: false, color: '#c27ba0',
    aff: { puzzle: 1, rpg: 0.9, action: 0.9, adventure: 0.8, shooter: 0.4 } },
  { id: 'nova2', name: 'Nova Station II', release: 13, retire: 23, peak: 30e6, growth: 0, spend: 1, license: 1.5e5, mmo: false, color: '#674ea7',
    aff: { action: 1, racing: 1, shooter: 1, rpg: 0.9, adventure: 0.8, strategy: 0.5 } },
  { id: 'kestrel', name: 'Kestrel Cube', release: 14, retire: 22, peak: 12e6, growth: 0, spend: 1, license: 1e5, mmo: false, color: '#f1c232',
    aff: { adventure: 1, action: 0.9, puzzle: 0.9, racing: 0.9, shooter: 0.6 } },
  { id: 'orbit', name: 'Orbit Mobile', release: 17, retire: null, peak: 2e8, growth: 0.05, spend: 0.12, license: 1e4, mmo: true, color: '#45b39d',
    aff: { puzzle: 1, simulation: 0.9, strategy: 0.8, rpg: 0.7, racing: 0.6, action: 0.5, adventure: 0.5, shooter: 0.4 } },
  { id: 'nova3', name: 'Nova Station III', release: 21, retire: 31, peak: 40e6, growth: 0, spend: 1, license: 2.5e5, mmo: true, color: '#351c75',
    aff: { action: 1, shooter: 1, racing: 1, rpg: 1, adventure: 0.8, strategy: 0.6 } },
  { id: 'kestrel2', name: 'Kestrel Dash', release: 22, retire: 30, peak: 25e6, growth: 0, spend: 1, license: 1.5e5, mmo: false, color: '#e69138',
    aff: { adventure: 1, action: 1, puzzle: 0.9, rpg: 0.9, racing: 0.9 } },
  { id: 'cloud', name: 'Gridcloud', release: 26, retire: null, peak: 3e7, growth: 0.1, spend: 0.8, license: 2e5, mmo: true, color: '#76a5af',
    aff: { action: 0.9, shooter: 0.9, rpg: 0.9, strategy: 0.8, adventure: 0.8 } },
  { id: 'nova4', name: 'Nova Station IV', release: 30, retire: 39, peak: 5e7, growth: 0.02, spend: 1, license: 3e5, mmo: true, color: '#20124d',
    aff: { action: 1, shooter: 1, racing: 1, rpg: 1, adventure: 0.9, strategy: 0.6 } },
  { id: 'pocket3', name: 'PocketPal Duo', release: 24, retire: 33, peak: 22e6, growth: 0, spend: 0.9, license: 8e4, mmo: false, color: '#d5a6bd',
    aff: { platformer: 1, rpg: 1, puzzle: 1, rhythm: 0.9, action: 0.9, roguelike: 0.9, visualnovel: 0.8, shooter: 0.4 } },
  { id: 'boxermini', name: 'Boxer Mini', release: 25, retire: 31, peak: 6e6, growth: 0, spend: 1, license: 3e4, mmo: false, color: '#ea9999',
    aff: { platformer: 1, puzzle: 1, action: 0.9, racing: 0.9, fighting: 0.9, rpg: 0.6, sandbox: 0.3, survival: 0.3 } },
  { id: 'lumen', name: 'Lumen VR', release: 27, retire: null, peak: 8e6, growth: 0.15, spend: 1, license: 1.5e5, mmo: false, color: '#a2c4c9',
    aff: { shooter: 1, rhythm: 1, simulation: 1, sports: 0.9, action: 0.8, puzzle: 0.8, adventure: 0.7, strategy: 0.4, visualnovel: 0.4 } },
  { id: 'kestrel3', name: 'Kestrel Wave', release: 31, retire: 41, peak: 3e7, growth: 0, spend: 1, license: 2e5, mmo: false, color: '#f6b26b',
    aff: { adventure: 1, platformer: 1, action: 1, sports: 0.9, rhythm: 0.9, fighting: 0.9, puzzle: 0.9 } },
  { id: 'orbitfold', name: 'Orbit Fold', release: 33, retire: null, peak: 6e7, growth: 0.06, spend: 0.25, license: 4e4, mmo: true, color: '#76c7a8',
    aff: { strategy: 0.9, rpg: 0.9, puzzle: 0.9, simulation: 0.9, visualnovel: 0.9, roguelike: 0.8, rhythm: 0.8, sandbox: 0.8, shooter: 0.5 } },
  { id: 'cloud2', name: 'Gridcloud Infinite', release: 35, retire: null, peak: 6e7, growth: 0.08, spend: 0.8, license: 3e5, mmo: true, color: '#9fc5e8',
    aff: { shooter: 0.9, rpg: 0.9, survival: 0.9, sandbox: 0.9, action: 0.9, strategy: 0.8, adventure: 0.8 } },
  { id: 'nova5', name: 'Nova Station V', release: 38, retire: 47, peak: 6e7, growth: 0, spend: 1, license: 4e5, mmo: true, color: '#3d2b8f',
    aff: { action: 1, shooter: 1, racing: 1, rpg: 1, fighting: 1, sports: 1, stealth: 1, adventure: 0.9, strategy: 0.6 } },
  { id: 'pocket4', name: 'PocketPal Halo', release: 40, retire: 49, peak: 3e7, growth: 0, spend: 0.9, license: 1.2e5, mmo: false, color: '#c27ba0',
    aff: { platformer: 1, rpg: 1, puzzle: 1, rhythm: 1, roguelike: 0.9, action: 0.9, visualnovel: 0.9 } },
  { id: 'lumen2', name: 'Lumen VR 2', release: 42, retire: null, peak: 2e7, growth: 0.1, spend: 1, license: 2.5e5, mmo: true, color: '#76a5af',
    aff: { shooter: 1, rhythm: 1, simulation: 1, sports: 1, action: 0.9, adventure: 0.8, survival: 0.8 } },
  { id: 'nova6', name: 'Nova Station VI', release: 46, retire: 56, peak: 7e7, growth: 0.02, spend: 1, license: 5e5, mmo: true, color: '#20124d',
    aff: { action: 1, shooter: 1, racing: 1, rpg: 1, fighting: 1, sports: 1, stealth: 1, survival: 1, adventure: 0.9 } },
  // ---- the far future ----
  { id: 'synapse', name: 'Synapse Link', release: 50, retire: null, peak: 3e7, growth: 0.12, spend: 1, license: 4e5, mmo: true, color: '#e06666',
    aff: { simulation: 1, rpg: 1, adventure: 1, rhythm: 1, survival: 0.9, sandbox: 0.9, shooter: 0.8, visualnovel: 0.8, puzzle: 0.6 } },
  { id: 'pocket5', name: 'PocketPal Nova', release: 51, retire: 60, peak: 4e7, growth: 0, spend: 0.9, license: 1.5e5, mmo: true, color: '#d5a6bd',
    aff: { platformer: 1, rpg: 1, puzzle: 1, rhythm: 1, roguelike: 1, action: 0.9, visualnovel: 0.9, sandbox: 0.7 } },
  { id: 'cloud3', name: 'Gridcloud Nexus', release: 53, retire: null, peak: 9e7, growth: 0.06, spend: 0.8, license: 4e5, mmo: true, color: '#6fa8dc',
    aff: { shooter: 1, rpg: 1, survival: 1, sandbox: 1, action: 0.9, strategy: 0.9, sports: 0.9 } },
  { id: 'nova7', name: 'Nova Station VII', release: 55, retire: null, peak: 8e7, growth: 0.02, spend: 1, license: 6e5, mmo: true, color: '#351c75',
    aff: { action: 1, shooter: 1, racing: 1, rpg: 1, fighting: 1, sports: 1, stealth: 1, survival: 1, adventure: 1 } },
  { id: 'holo', name: 'HoloDeck', release: 58, retire: null, peak: 5e7, growth: 0.1, spend: 1, license: 5e5, mmo: true, color: '#8e7cc3',
    aff: { simulation: 1, sports: 1, adventure: 1, racing: 1, rhythm: 1, shooter: 0.9, strategy: 0.9, sandbox: 0.9, puzzle: 0.8 } },
]

export type SizeId = 'small' | 'medium' | 'large' | 'aaa' | 'mmo'
export interface Size {
  id: SizeId
  name: string
  days: number // base dev time with the ideal team
  idealTeam: number
  minTeam: number
  expect: number // design points expected for a 7/10 in year 1
  reach: number // marketing reach / audience multiplier
  price: number // year-1 launch price
  budget: number // up-front production cost (assets, QA, etc.)
}
export const SIZES: Size[] = [
  { id: 'small', name: 'Small', days: 84, idealTeam: 1, minTeam: 1, expect: 83, reach: 1, price: 10, budget: 0 },
  { id: 'medium', name: 'Medium', days: 126, idealTeam: 3, minTeam: 2, expect: 450, reach: 2, price: 20, budget: 4e4 },
  { id: 'large', name: 'Large', days: 168, idealTeam: 6, minTeam: 3, expect: 1350, reach: 3, price: 35, budget: 6e5 },
  { id: 'aaa', name: 'AAA', days: 252, idealTeam: 12, minTeam: 6, expect: 4200, reach: 4.5, price: 60, budget: 1.2e7 },
  { id: 'mmo', name: 'MMO', days: 364, idealTeam: 10, minTeam: 5, expect: 5250, reach: 4, price: 40, budget: 2e7 },
]

export interface Office { name: string; cap: number; slots: number; projects: number; rent: number; cost: number; wall: string; floor: string }
export const OFFICES: Office[] = [
  { name: 'Garage', cap: 1, slots: 1, projects: 1, rent: 0, cost: 0, wall: '#8d6e63', floor: '#a1887f' },
  { name: 'Small Office', cap: 4, slots: 2, projects: 2, rent: 1500, cost: 5e4, wall: '#90a4ae', floor: '#cfd8dc' },
  { name: 'Studio', cap: 8, slots: 4, projects: 2, rent: 5000, cost: 3e5, wall: '#7e9cc6', floor: '#d7ccc8' },
  { name: 'Campus', cap: 16, slots: 6, projects: 3, rent: 14000, cost: 1.5e6, wall: '#6aa889', floor: '#e0e0e0' },
  { name: 'Tower', cap: 24, slots: 8, projects: 4, rent: 35000, cost: 6e6, wall: '#455a64', floor: '#eceff1' },
]

// ---------- engine technology ----------
export const ENGINE_COMPONENTS = [
  { id: 'graphics', name: 'Graphics', desc: 'Rendering: how good your games look.' },
  { id: 'audio', name: 'Audio', desc: 'Sound and music technology.' },
  { id: 'ai', name: 'AI', desc: 'Smarter enemies, companions and systems.' },
  { id: 'physics', name: 'Physics', desc: 'Believable worlds, movement and destruction.' },
  { id: 'network', name: 'Networking', desc: 'Online play. MMOs need level 2+; higher levels fit more players per server.' },
  { id: 'tools', name: 'Tools', desc: 'Editors and pipelines: each level speeds up development by 2.5%.' },
] as const
export const MAX_ENGINE_LEVEL = 15
/** Year a component level becomes researchable (level 1 is free). */
export const techYear = (level: number) => (level <= 1 ? 1 : 4 * level - 5)
/** Component level players expect from new games in a given year. */
export const eraLevel = (yr: number) => Math.min(MAX_ENGINE_LEVEL, 1 + Math.floor((yr - 1) / 4))

// ---------- studio workstations ----------
export const PC_PARTS = [
  { id: 'cpu', name: 'CPU', boosts: 'development speed', per: 0.025, tiers: ['Single-core', 'Dual-core', 'Quad-core', 'Octa-core', '16-core', '64-core', 'Quantum co-processor', 'Photonic CPU', 'Neural core', 'Singularity chip'] },
  { id: 'gpu', name: 'Graphics card', boosts: 'graphics & world points', per: 0.05, tiers: ['VGA card', '3D accelerator', 'Shader card', 'Unified GPU', 'Ray-tracing GPU', 'Neural GPU', 'Holo GPU', 'Lightfield GPU', 'Dream renderer', 'Reality engine'] },
  { id: 'ram', name: 'Memory', boosts: 'fewer bugs', per: 0.05, tiers: ['640 KB', '16 MB', '512 MB', '8 GB', '64 GB', '1 TB', 'Persistent memory', 'Quantum RAM', 'Lattice memory', 'Infinite cache'] },
  { id: 'storage', name: 'Storage', boosts: 'research speed', per: 0.06, tiers: ['Floppy drives', 'Hard disk', 'RAID array', 'SSD', 'NVMe', 'Optical crystal', 'DNA storage', 'Holographic vault', 'Atomic storage', 'Pocket universe'] },
  { id: 'sound', name: 'Sound card', boosts: 'audio points', per: 0.06, tiers: ['PC speaker', 'FM synth', 'Wavetable', 'Surround', 'Studio interface', 'Spatial audio', 'Neural synth', 'Bone conduction', 'Thought-tone', 'Harmonic field'] },
  { id: 'monitor', name: 'Monitor', boosts: 'gameplay & story points', per: 0.04, tiers: ['Green CRT', 'Color CRT', 'Flat CRT', 'LCD', 'Ultrawide', 'OLED pair', 'Holo display', 'Retinal projector', 'Neural overlay', 'Full immersion'] },
] as const
export const pcTierYear = (tier: number) => 1 + (tier - 1) * 5

// ---------- MMO server hardware ----------
export const SERVER_TIERS = ['Tower servers', 'Rack servers', 'Blade servers', 'Virtual cluster', 'Cloud autoscale', 'Edge network', 'Orbital datacenter', 'Quantum mesh', 'Neural grid'].map((name, i) => ({ name, year: 1 + i * 6 }))

// ---------- market eras ----------
export const MARKET_ERAS = [
  { id: 'golden', name: 'Golden age', desc: 'Players are buying everything: all game sales +20%.' },
  { id: 'crash', name: 'Market crash', desc: 'Wallets are tight: all game sales −20%.' },
  { id: 'consolewar', name: 'Console war', desc: 'Platform holders fight for players: console sales +20%, PC −10%.' },
  { id: 'indie', name: 'Indie boom', desc: 'Small, bold games are in: small & medium +30%, AAA −10%.' },
  { id: 'blockbuster', name: 'Blockbuster era', desc: 'Spectacle sells: large & AAA +25%, small −15%.' },
  { id: 'retro', name: 'Retro craze', desc: 'Nostalgia rules: games 5+ years old sell twice as well.' },
  { id: 'mobile', name: 'Mobile gold rush', desc: 'Phones everywhere: mobile sales +40%.' },
] as const

export interface Research {
  id: string
  name: string
  desc: string
  rp: number
  cash: number
  minYear?: number
  requires?: string
  unlock?: { genre?: string; topic?: string; size?: SizeId }
}

export const RESEARCH: Research[] = [
  ...GENRES.filter(x => !START_GENRES.includes(x.id)).map((x, i): Research => ({
    id: `genre:${x.id}`, name: `${x.name} genre`, desc: `Unlocks the ${x.name} genre.`,
    rp: (20 + i * 10) * 4, cash: 0, minYear: x.year, unlock: { genre: x.id },
  })),
  ...TOPICS.filter(x => !START_TOPICS.includes(x.id)).map((x, i): Research => ({
    id: `topic:${x.id}`, name: `${x.name} topic`, desc: `Unlocks the ${x.name} topic.`, rp: i < 6 ? 8 : 40, cash: 0, unlock: { topic: x.id },
  })),
  { id: 'size:medium', name: 'Medium games', desc: 'Bigger scope, bigger reach. Needs 2+ developers.', rp: 60, cash: 5e3, unlock: { size: 'medium' } },
  { id: 'size:large', name: 'Large games', desc: 'Needs 3+ developers.', rp: 400, cash: 4e4, requires: 'size:medium', unlock: { size: 'large' } },
  { id: 'size:aaa', name: 'AAA production', desc: 'Blockbusters. Needs 6+ developers.', rp: 1500, cash: 3e5, requires: 'size:large', minYear: 10, unlock: { size: 'aaa' } },
  { id: 'netcode', name: 'Netcode', desc: 'Online play foundations. Required for MMOs.', rp: 600, cash: 5e4, minYear: 7 },
  { id: 'size:mmo', name: 'MMO development', desc: 'Persistent online worlds with live operations. Needs 5+ developers.', rp: 2500, cash: 5e5, requires: 'netcode', minYear: 9, unlock: { size: 'mmo' } },
  // engine technology: one track per component; you then build engines from what you've researched
  ...ENGINE_COMPONENTS.flatMap(c => Array.from({ length: MAX_ENGINE_LEVEL - 1 }, (_, i): Research => {
    const level = i + 2
    return {
      id: `tech:${c.id}:${level}`, name: `${c.name} ${level}`, desc: `${c.desc} Lets you build engines with ${c.name} level ${level}.`,
      // ponytail: RP grows ~L^1.5 so it keeps pace with income (which grows ~linearly with the year)
      rp: Math.round(60 * level ** 1.5), cash: 5000 * level ** 2, minYear: techYear(level),
      requires: level > 2 ? `tech:${c.id}:${level - 1}` : c.id === 'network' ? 'netcode' : undefined,
    }
  })),
  { id: 'analytics', name: 'Player analytics', desc: 'Shows live genre-fit and topic-combo ratings while planning.', rp: 250, cash: 1e4 },
  { id: 'qa', name: 'QA department', desc: 'Developers create 30% fewer bugs.', rp: 400, cash: 3e4 },
  { id: 'marketing:tv', name: 'TV advertising', desc: 'Unlocks TV ad campaigns.', rp: 240, cash: 1e4, minYear: 4 },
  { id: 'marketing:expo', name: 'Expo presence', desc: 'Unlocks expo booths (huge hype).', rp: 800, cash: 5e4, minYear: 8 },
  { id: 'digital', name: 'Digital storefront', desc: 'Games sell more in their long tail, and retired platforms keep a larger legacy audience.', rp: 1000, cash: 1e5, minYear: 12 },
  { id: 'servertech', name: 'Server tech', desc: 'MMO servers hold 50% more players and cost 25% less.', rp: 1200, cash: 2e5, requires: 'netcode' },
  { id: 'liveops', name: 'Live-ops tooling', desc: 'Live teams produce MMO content 50% faster.', rp: 1000, cash: 1.5e5, requires: 'size:mmo' },
  { id: 'esports', name: 'Esports leagues', desc: 'Run professional leagues for competitive games (Action, Shooter, Strategy, Racing).', rp: 1000, cash: 1.5e5, minYear: 8 },
  { id: 'hardware', name: 'Hardware lab', desc: 'Design and launch your own game console.', rp: 4000, cash: 2e6, minYear: 14, requires: 'tech:graphics:4' },
  { id: 'anticheat', name: 'Anti-cheat & moderation', desc: 'MMO base churn reduced and satisfaction up.', rp: 800, cash: 1e5, requires: 'size:mmo' },
  // ---- expansion: production ----
  { id: 'playtesting', name: 'Playtest lab', desc: 'Run playtests during development to preview reviews.', rp: 300, cash: 2e4, minYear: 3 },
  { id: 'earlyaccess', name: 'Early access', desc: 'Sell unfinished games: income during development and player feedback, but a smaller launch.', rp: 600, cash: 5e4, minYear: 10, requires: 'digital' },
  { id: 'crowdfunding', name: 'Crowdfunding', desc: 'Fund new games with backer campaigns. Backers expect a good game, on time.', rp: 500, cash: 3e4, minYear: 9 },
  { id: 'features:2', name: 'Advanced features', desc: 'One more feature slot for every game size.', rp: 1500, cash: 3e5, minYear: 16 },
  // ---- expansion: business ----
  { id: 'publishing', name: 'Publishing label', desc: 'Sign and fund indie studios\' games for a share of their sales.', rp: 800, cash: 2e5, minYear: 7 },
  { id: 'scouting', name: 'Talent scouting', desc: 'Much better estimates of how good an indie pitch really is.', rp: 1000, cash: 2e5, requires: 'publishing' },
  { id: 'satellite', name: 'Satellite studios', desc: 'Open branch studios abroad that make games in their specialty genre.', rp: 2500, cash: 2e6, minYear: 15, requires: 'publishing' },
  { id: 'storefront', name: 'Own storefront', desc: 'Launch your own PC store: keep the platform cut on your games and take a fee on others.', rp: 2000, cash: 3e6, minYear: 20, requires: 'digital' },
  { id: 'subscription', name: 'Game subscription service', desc: 'An all-you-can-play subscription built on your back catalog.', rp: 3000, cash: 5e6, minYear: 28, requires: 'storefront' },
  { id: 'merch', name: 'Licensing office', desc: 'Sell your franchises to film, TV, comics and merchandise partners.', rp: 600, cash: 1e5, minYear: 8 },
]

export const GENRE_BY_ID = Object.fromEntries(GENRES.map(x => [x.id, x]))
export const TOPIC_BY_ID = Object.fromEntries(TOPICS.map(x => [x.id, x]))
export const PLATFORM_BY_ID = Object.fromEntries(PLATFORMS.map(x => [x.id, x]))
export const SIZE_BY_ID = Object.fromEntries(SIZES.map(x => [x.id, x])) as Record<SizeId, Size>
export const RESEARCH_BY_ID = Object.fromEntries(RESEARCH.map(x => [x.id, x]))

export const MARKETING = [
  { id: 'mag', name: 'Magazine ads', cost: 5e3, hype: 8, max: 3 },
  { id: 'tv', name: 'TV campaign', cost: 6e4, hype: 25, max: 2, requires: 'marketing:tv' },
  { id: 'expo', name: 'Expo booth', cost: 2e5, hype: 45, max: 1, requires: 'marketing:expo' },
]

export const FIRST = ['Alex', 'Sam', 'Jordan', 'Riley', 'Casey', 'Morgan', 'Taylor', 'Jamie', 'Avery', 'Quinn', 'Rowan', 'Kai', 'Noor', 'Ines', 'Mateo', 'Yuki', 'Priya', 'Lena', 'Omar', 'Zoe', 'Felix', 'Hana', 'Theo', 'Mila', 'Ravi', 'Ada', 'Leo', 'Sora', 'Iris', 'Bo']
export const LAST = ['Park', 'Silva', 'Novak', 'Okafor', 'Lind', 'Moreau', 'Tanaka', 'Haddad', 'Kowalski', 'Reyes', 'Berg', 'Chen', 'Duarte', 'Ivanova', 'Nakamura', 'Patel', 'Fischer', 'Adeyemi', 'Costa', 'Holm']

export const ADJ = ['Eternal', 'Lost', 'Neon', 'Crimson', 'Silent', 'Iron', 'Hidden', 'Wild', 'Final', 'Golden', 'Shattered', 'Tiny', 'Rogue', 'Hollow', 'Cosmic', 'Burning', 'Frozen', 'Savage', 'Ancient', 'Electric']
export const NOUN = ['Legends', 'Frontier', 'Kingdom', 'Odyssey', 'Protocol', 'Echoes', 'Saga', 'Rush', 'Tales', 'Dominion', 'Horizon', 'Quest', 'Empire', 'Signal', 'Abyss', 'Crown', 'Drift', 'Vanguard', 'Arcana', 'Outpost']

export interface Trait { id: string; name: string; desc: string }
export const TRAITS: Trait[] = [
  { id: 'perfectionist', name: 'Perfectionist', desc: 'Creates 35% fewer bugs but works 10% slower.' },
  { id: 'speedy', name: 'Speedy', desc: '+20% output, but 25% more bugs.' },
  { id: 'visionary', name: 'Visionary', desc: '+25% gameplay, story and world points.' },
  { id: 'mentor', name: 'Mentor', desc: 'Teammates on the same task learn 50% faster.' },
  { id: 'leader', name: 'Leader', desc: '+6% output for everyone else on the same task.' },
  { id: 'workhorse', name: 'Workhorse', desc: 'Energy drains at half speed.' },
  { id: 'diva', name: 'Diva', desc: '+20% output, but morale runs 12 points lower.' },
  { id: 'loyal', name: 'Loyal', desc: 'Never quits and cannot be poached.' },
  { id: 'netcoder', name: 'Netcoder', desc: '+40% live-ops and DLC content production.' },
  { id: 'scholar', name: 'Scholar', desc: '+50% research output.' },
  { id: 'nightowl', name: 'Night owl', desc: 'Crunch does not hurt their morale.' },
]
export const TRAIT_BY_ID = Object.fromEntries(TRAITS.map(x => [x.id, x]))

export interface Perk { id: string; name: string; desc: string; cost: number }
export const PERKS: Perk[] = [
  { id: 'coffee', name: 'Coffee machine', desc: 'Energy drains 20% slower.', cost: 3e3 },
  { id: 'arcade', name: 'Arcade cabinet', desc: '+6 morale for everyone.', cost: 1.2e4 },
  { id: 'library', name: 'Reference library', desc: '+15% research; training 30% cheaper.', cost: 2.5e4 },
  { id: 'kitchen', name: 'Chef kitchen', desc: '+6 morale; idle staff recover energy 3x faster.', cost: 6e4 },
  { id: 'gym', name: 'Gym', desc: 'Energy drains 25% slower.', cost: 1e5 },
  { id: 'lounge', name: 'Nap lounge', desc: 'Vacations twice as effective; +4 morale.', cost: 1.5e5 },
  { id: 'qalab', name: 'QA lab', desc: 'Polishing fixes bugs 40% faster.', cost: 2e5 },
  { id: 'mocap', name: 'Mocap studio', desc: '+15% graphics and world points.', cost: 4e5 },
]
export const PERK_BY_ID = Object.fromEntries(PERKS.map(x => [x.id, x]))

export interface Publisher { id: string; name: string; minRep: number; minFans: number; advance: number; cut: number; hype: number; sizes: SizeId[] }
export const PUBLISHERS: Publisher[] = [
  { id: 'lantern', name: 'Lantern Publishing', minRep: 0, minFans: 0, advance: 0.7, cut: 0.35, hype: 10, sizes: ['small', 'medium'] },
  { id: 'cobalt', name: 'Cobalt Interactive', minRep: 6, minFans: 3000, advance: 1.1, cut: 0.4, hype: 22, sizes: ['medium', 'large', 'aaa'] },
  { id: 'titan', name: 'Titan Media', minRep: 7.2, minFans: 40000, advance: 1.7, cut: 0.5, hype: 38, sizes: ['large', 'aaa', 'mmo'] },
]

export const RIVALS = [
  { name: 'Bitwise Games', color: '#e57373', skill: 5.8, founded: 1 },
  { name: 'Moonpie Studios', color: '#ba68c8', skill: 5.2, founded: 1 },
  { name: 'Kraken Works', color: '#4db6ac', skill: 6.2, founded: 1 },
  { name: 'Halcyon Soft', color: '#7986cb', skill: 5.6, founded: 2 },
  { name: 'Northstar Interactive', color: '#ffb74d', skill: 6.6, founded: 5 },
  { name: 'Redline Entertainment', color: '#f06292', skill: 6.9, founded: 9 },
  { name: 'Glimmer Games', color: '#aed581', skill: 6.5, founded: 13 },
  { name: 'Ironclad Digital', color: '#90a4ae', skill: 7.3, founded: 18 },
]

export const REGIONS = [
  { id: 'na', name: 'North America', share: 0.34, cost: 0 },
  { id: 'eu', name: 'Europe', share: 0.3, cost: 1.5e5 },
  { id: 'asia', name: 'Asia', share: 0.24, cost: 2.5e5 },
  { id: 'sa', name: 'South America', share: 0.07, cost: 1e5 },
  { id: 'oce', name: 'Oceania', share: 0.05, cost: 1e5 },
]
export const REGION_BY_ID = Object.fromEntries(REGIONS.map(x => [x.id, x]))

export const CONSOLE_TIERS = {
  budget: { name: 'Budget', power: 0.75, rnd: 1.5e7, unitCost: 175, price: 199, mmo: false },
  standard: { name: 'Standard', power: 1, rnd: 4e7, unitCost: 320, price: 349, mmo: true },
  premium: { name: 'Premium', power: 1.3, rnd: 9e7, unitCost: 480, price: 499, mmo: true },
} as const

export const CLIENTS = ['Titan Media', 'Cobalt Interactive', 'Lantern Publishing', 'Megabyte Toys', 'Orbit Telecom', 'Civic Simulations', 'Polar Pictures', 'Arcadia Arcades']
export const CONTRACT_JOBS: { title: string; areas: Area[] }[] = [
  { title: 'Port a racing game', areas: ['tech', 'graphics'] },
  { title: 'Licensed movie tie-in', areas: ['story', 'graphics', 'gameplay'] },
  { title: 'Educational game', areas: ['gameplay', 'story'] },
  { title: 'Arcade cabinet conversion', areas: ['tech', 'gameplay'] },
  { title: 'Toy line promo game', areas: ['graphics', 'audio'] },
  { title: 'Engine optimization', areas: ['tech'] },
  { title: 'Soundtrack & SFX package', areas: ['audio'] },
  { title: 'Level design outsourcing', areas: ['world', 'gameplay'] },
  { title: 'Cinematic trailer', areas: ['graphics', 'story', 'audio'] },
  { title: 'Simulation software', areas: ['tech', 'world'] },
]

/** How well each genre works as a spectator sport. Others cannot host leagues. */
export const ESPORTS_GENRES: Record<string, number> = { shooter: 1, strategy: 1, fighting: 0.95, sports: 0.9, action: 0.8, racing: 0.7, rhythm: 0.4 }

/** Genre affinities for the newer genres, merged into each platform (others default to 0.7). */
const EXTRA_AFF: Record<string, Partial<Record<string, number>>> = {
  pc: { survival: 1, sandbox: 1, roguelike: 1, visualnovel: 0.9, stealth: 0.9, fighting: 0.6, sports: 0.7, platformer: 0.6, rhythm: 0.5 },
  boxer: { platformer: 1, sports: 0.9, fighting: 0.8, rhythm: 0.5, visualnovel: 0.3 },
  pocket: { platformer: 1, rhythm: 0.9, visualnovel: 0.8, roguelike: 0.8, fighting: 0.6, sports: 0.7 },
  nova: { platformer: 1, fighting: 1, sports: 1, stealth: 0.9, rhythm: 0.8, visualnovel: 0.5 },
  pocket2: { platformer: 1, rhythm: 1, visualnovel: 0.9, roguelike: 0.9, fighting: 0.7 },
  nova2: { fighting: 1, sports: 1, stealth: 1, platformer: 0.9, survival: 0.8, rhythm: 0.8 },
  kestrel: { platformer: 1, rhythm: 0.9, sports: 0.9, fighting: 0.8, visualnovel: 0.6 },
  orbit: { rhythm: 1, visualnovel: 0.9, roguelike: 0.8, sports: 0.6, platformer: 0.7, sandbox: 0.7, fighting: 0.4, stealth: 0.4 },
  nova3: { fighting: 1, sports: 1, stealth: 1, survival: 0.9, sandbox: 0.9, platformer: 0.8 },
  kestrel2: { platformer: 1, rhythm: 1, sports: 0.9, fighting: 0.9, roguelike: 0.8 },
  cloud: { survival: 0.9, sandbox: 0.9, roguelike: 0.8, fighting: 0.8, sports: 0.8 },
  nova4: { fighting: 1, sports: 1, stealth: 1, survival: 1, sandbox: 0.9, platformer: 0.8 },
}
for (const p of PLATFORMS) p.aff = { ...EXTRA_AFF[p.id], ...p.aff }

// ---------- MMO live-ops content ----------
/** Additive modifiers a feature applies to its MMO (fractions unless noted). */
export interface MmoEffects {
  sat?: number // satisfaction points
  churn?: number // e.g. -0.15 = 15% less churn
  joins?: number // new-player inflow
  potential?: number // size of the reachable audience
  shop?: number // cash-shop revenue
  revenue?: number // all MMO revenue
  decay?: number // how fast content goes stale (negative = slower)
  wom?: number // word of mouth
  pain?: number // monetization pain added (0-1 scale)
  returning?: number // lapsed players coming back
  viewers?: number // esports viewers
}
export interface MmoFeature { id: string; name: string; desc: string; cost: number; need: number; requires?: string; minYear?: number; notFor?: 'f2p'; fx: MmoEffects }
export const MMO_FEATURES: MmoFeature[] = [
  { id: 'guilds', name: 'Guilds', desc: 'Players band together — and stick around.', cost: 5e4, need: 40, fx: { churn: -0.12 } },
  { id: 'freetrial', name: 'Free trial', desc: 'Let people try before they pay.', cost: 3e4, need: 20, notFor: 'f2p', fx: { joins: 0.2 } },
  { id: 'auction', name: 'Auction house', desc: 'A player economy keeps people trading, and spending.', cost: 8e4, need: 50, fx: { shop: 0.1, sat: 3 } },
  { id: 'crafting', name: 'Crafting & professions', desc: 'Long-term goals make content stay fresh longer.', cost: 9e4, need: 70, fx: { decay: -0.15, sat: 3 } },
  { id: 'mounts', name: 'Mounts & pets', desc: 'Collectible cosmetics for the cash shop.', cost: 6e4, need: 50, fx: { shop: 0.15 } },
  { id: 'pvp', name: 'PvP arenas', desc: 'Competitive play spreads by word of mouth. Unlocks PvP tournaments.', cost: 1.2e5, need: 70, fx: { sat: 4, wom: 0.2 } },
  { id: 'addons', name: 'UI add-on support', desc: 'Modders build the tools you never had time for.', cost: 5e4, need: 40, fx: { sat: 4, wom: 0.1 } },
  { id: 'dungeonfinder', name: 'Dungeon finder', desc: 'Matchmaking makes group content easy to join.', cost: 1e5, need: 60, requires: 'guilds', fx: { joins: 0.1, sat: 3 } },
  { id: 'raids', name: 'Raids', desc: 'Endgame challenges keep veterans busy. Unlocks world boss events.', cost: 1.5e5, need: 100, requires: 'guilds', fx: { decay: -0.2 } },
  { id: 'levelboost', name: 'Level boosts', desc: 'New and returning players can skip ahead — for a price.', cost: 4e4, need: 30, fx: { shop: 0.1, returning: 0.4, pain: 0.05 } },
  { id: 'localization', name: 'Localization', desc: 'Translated for every region you serve.', cost: 1.5e5, need: 80, fx: { potential: 0.1 } },
  { id: 'security', name: 'Account security & 2FA', desc: 'Fewer hacked accounts, a calmer community.', cost: 7e4, need: 40, minYear: 9, fx: { churn: -0.05, sat: 2 } },
  { id: 'voice', name: 'Built-in voice chat', desc: 'Groups form faster when they can talk.', cost: 9e4, need: 50, minYear: 10, fx: { sat: 3, churn: -0.05 } },
  { id: 'housing', name: 'Player housing', desc: 'Homes to decorate, furniture to buy.', cost: 2e5, need: 90, minYear: 12, fx: { sat: 5, shop: 0.12 } },
  { id: 'spectator', name: 'Spectator mode', desc: 'Watch the best players live. More esports viewers.', cost: 8e4, need: 50, requires: 'pvp', fx: { viewers: 0.25, wom: 0.05 } },
  { id: 'companion', name: 'Companion app', desc: 'Check the auction house from your phone.', cost: 1.2e5, need: 60, minYear: 17, fx: { churn: -0.06, potential: 0.04 } },
  { id: 'seasonpass', name: 'Season pass', desc: 'A seasonal reward track everyone works towards.', cost: 1.5e5, need: 70, minYear: 18, fx: { revenue: 0.12, decay: -0.1, pain: 0.05 } },
  { id: 'crossplay', name: 'Cross-platform play', desc: 'One world across every platform.', cost: 4e5, need: 120, minYear: 20, fx: { potential: 0.12, wom: 0.1 } },
]
export const MMO_FEATURE_BY_ID = Object.fromEntries(MMO_FEATURES.map(f => [f.id, f]))

export interface MmoEvent { id: string; name: string; desc: string; base: number; perPlayer: number; cooldown: number; fresh: number; sat: number; back: number; joins?: number; requires?: string }
export const MMO_EVENTS: MmoEvent[] = [
  { id: 'xp', name: 'Double XP weekend', desc: 'Cheap and quick. Tempts a few lapsed players back.', base: 3000, perPlayer: 0.03, cooldown: 4, fresh: 4, sat: 3, back: 0.03 },
  { id: 'festival', name: 'Seasonal festival', desc: 'Limited-time quests and cosmetics.', base: 5000, perPlayer: 0.1, cooldown: 8, fresh: 12, sat: 8, back: 0.06 },
  { id: 'tournament', name: 'PvP tournament', desc: 'A showcase that draws in new players.', base: 2e4, perPlayer: 0.05, cooldown: 10, fresh: 6, sat: 10, back: 0.03, joins: 0.01, requires: 'pvp' },
  { id: 'worldboss', name: 'World boss invasion', desc: 'The whole server rallies against one enemy.', base: 1.5e4, perPlayer: 0.08, cooldown: 12, fresh: 18, sat: 6, back: 0.08, requires: 'raids' },
]

// ---------- expansion: game features ----------
export interface GameFeature {
  id: string; name: string; desc: string
  good: string[]; bad?: string[]; universal?: number // review bonus everywhere
  cost: number; time: number // extra budget and dev time (share of base)
  engine?: { c: 'graphics' | 'audio' | 'ai' | 'physics' | 'network' | 'tools'; level: number }
  minYear?: number; requires?: string
  tail?: number; revenue?: number; modTools?: boolean; hype?: number
}
export const GAME_FEATURES: GameFeature[] = [
  { id: 'multiplayer', name: 'Online multiplayer', desc: 'Play together online. Keeps games selling for years.', good: ['shooter', 'action', 'racing', 'fighting', 'sports', 'survival', 'sandbox', 'strategy'], bad: ['visualnovel', 'puzzle', 'adventure'], cost: 0.15, time: 0.1, engine: { c: 'network', level: 2 }, tail: 0.2 },
  { id: 'coop', name: 'Co-op campaign', desc: 'Friends through the story together.', good: ['action', 'adventure', 'shooter', 'survival', 'platformer', 'rpg'], bad: ['visualnovel', 'fighting'], cost: 0.08, time: 0.06 },
  { id: 'openworld', name: 'Open world', desc: 'A huge seamless world. Expensive, and slow to build.', good: ['rpg', 'adventure', 'sandbox', 'survival', 'racing', 'action'], bad: ['puzzle', 'rhythm', 'visualnovel', 'fighting', 'platformer'], cost: 0.25, time: 0.2, engine: { c: 'physics', level: 3 } },
  { id: 'crafting', name: 'Crafting', desc: 'Gather, build, upgrade.', good: ['survival', 'sandbox', 'rpg'], bad: ['racing', 'sports', 'fighting', 'rhythm'], cost: 0.05, time: 0.05 },
  { id: 'procgen', name: 'Procedural generation', desc: 'Endless levels from clever algorithms. Saves some dev time.', good: ['roguelike', 'sandbox', 'survival', 'strategy'], bad: ['visualnovel', 'adventure', 'stealth'], cost: 0.05, time: -0.05, engine: { c: 'ai', level: 3 } },
  { id: 'branching', name: 'Branching story', desc: 'Choices that matter.', good: ['rpg', 'adventure', 'visualnovel', 'stealth'], bad: ['sports', 'racing', 'puzzle', 'rhythm'], cost: 0.08, time: 0.1 },
  { id: 'voice', name: 'Full voice acting', desc: 'Every line performed by real actors.', good: ['rpg', 'adventure', 'visualnovel', 'stealth', 'action'], bad: ['puzzle', 'sandbox'], cost: 0.15, time: 0.04, engine: { c: 'audio', level: 4 } },
  { id: 'editor', name: 'Level editor', desc: 'Players build and share content — a modding scene for life.', good: ['platformer', 'puzzle', 'strategy', 'sandbox', 'racing'], bad: ['visualnovel'], cost: 0.06, time: 0.06, modTools: true },
  { id: 'photomode', name: 'Photo mode', desc: 'Screenshots everywhere: free marketing.', good: ['racing', 'adventure', 'rpg', 'action', 'simulation'], cost: 0.02, time: 0.02, hype: 6, minYear: 18 },
  { id: 'accessibility', name: 'Accessibility suite', desc: 'Remappable controls, subtitles, assist modes. Everyone notices.', good: [], universal: 0.015, cost: 0.04, time: 0.03, minYear: 14 },
  { id: 'battlepass', name: 'Battle pass', desc: 'Seasonal rewards: more money, if the genre suits it.', good: ['shooter', 'fighting', 'sports', 'action'], bad: ['rpg', 'adventure', 'visualnovel', 'puzzle', 'platformer'], cost: 0.06, time: 0.04, revenue: 0.15, minYear: 22 },
  { id: 'crossplay', name: 'Cross-play', desc: 'Everyone plays together, whatever the platform.', good: ['shooter', 'fighting', 'sports', 'survival', 'racing'], cost: 0.08, time: 0.05, engine: { c: 'network', level: 5 }, tail: 0.15 },
  { id: 'destruction', name: 'Destructible worlds', desc: 'Blow up anything.', good: ['shooter', 'action', 'sandbox', 'survival'], bad: ['visualnovel', 'puzzle', 'rhythm'], cost: 0.1, time: 0.08, engine: { c: 'physics', level: 6 } },
  { id: 'companions', name: 'AI companions', desc: 'Sidekicks who feel alive.', good: ['rpg', 'adventure', 'stealth', 'survival'], bad: ['puzzle', 'racing', 'fighting'], cost: 0.08, time: 0.06, engine: { c: 'ai', level: 5 } },
  { id: 'raytracing', name: 'Ray tracing', desc: 'Light that behaves like light.', good: ['racing', 'shooter', 'action', 'adventure', 'stealth'], cost: 0.1, time: 0.05, engine: { c: 'graphics', level: 8 } },
  { id: 'vr', name: 'VR mode', desc: 'Step inside the game.', good: ['simulation', 'rhythm', 'shooter', 'racing'], bad: ['strategy', 'visualnovel', 'platformer'], cost: 0.12, time: 0.08, engine: { c: 'graphics', level: 6 }, minYear: 27 },
  { id: 'director', name: 'Adaptive AI director', desc: 'The game reads the player and adapts every encounter.', good: ['survival', 'stealth', 'shooter', 'roguelike', 'action'], cost: 0.12, time: 0.06, engine: { c: 'ai', level: 10 } },
  { id: 'neural', name: 'Neural interface', desc: 'Controls by thought on Synapse-era hardware.', good: ['simulation', 'rpg', 'adventure', 'rhythm'], universal: 0.01, cost: 0.15, time: 0.08, engine: { c: 'tools', level: 12 }, minYear: 50 },
  { id: 'holo', name: 'Holographic mode', desc: 'The game leaves the screen.', good: [], universal: 0.04, cost: 0.2, time: 0.1, engine: { c: 'graphics', level: 13 }, minYear: 54 },
]
export const GAME_FEATURE_BY_ID = Object.fromEntries(GAME_FEATURES.map(f => [f.id, f]))
export const FEATURE_SLOTS: Record<SizeId, number> = { small: 1, medium: 2, large: 3, aaa: 4, mmo: 4 }

// ---------- expansion: business ----------
export const INDIE_STUDIOS = ['Tiny Lantern', 'Bitterroot Games', 'Paper Moth', 'Hollow Oak', 'Static Bloom', 'Gravel & Glow', 'Kettle Fox', 'Two Left Pixels',
  'Salt Mine Studio', 'Velvet Byte', 'Cardboard Comet', 'Night Owl Works', 'Sundial Games', 'Pocket Thunder', 'Driftwood Labs', 'Neon Barn', 'Little Anvil', 'Quiet Riot Games']
export const MEDIA_PARTNERS = { merch: ['ToyForge', 'ShirtStack', 'Plushline'], comic: ['Inkwell Comics', 'Panel House'], tv: ['Streamly', 'Polar Pictures TV', 'Channel Nine-Nine'], movie: ['Polar Pictures', 'Titan Media', 'Starlight Studios'], park: ['Wonderworld Parks', 'Gigaland'] }
export const MEDIA_KINDS = [
  { id: 'merch', name: 'Merchandise line', fame: 3e5, minYear: 1, weeks: 104, upfront: 1, royalty: 1, release: 0 },
  { id: 'comic', name: 'Comic series', fame: 6e5, minYear: 6, weeks: 78, upfront: 0.6, royalty: 0.5, release: 0 },
  { id: 'tv', name: 'TV series', fame: 2e6, minYear: 12, weeks: 104, upfront: 3, royalty: 2, release: 39 },
  { id: 'movie', name: 'Feature film', fame: 4e6, minYear: 15, weeks: 52, upfront: 8, royalty: 6, release: 78 },
  { id: 'park', name: 'Theme park ride', fame: 1e7, minYear: 30, weeks: 260, upfront: 15, royalty: 4, release: 104 },
] as const
export type MediaKind = (typeof MEDIA_KINDS)[number]['id']
export const LEGACY_TITLES = [
  { min: 0, name: 'Garage band' }, { min: 400, name: 'Indie darling' }, { min: 1500, name: 'Respected studio' },
  { min: 4000, name: 'Industry heavyweight' }, { min: 9000, name: 'Industry titan' }, { min: 18000, name: 'Living legend' }, { min: 35000, name: 'Immortal' },
]
