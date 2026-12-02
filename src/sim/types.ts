import type { Area, SizeId, Skill } from './data'

export type Assignment = `dev:${number}` | 'research' | 'contract' | 'idle' | `live:${number}` | `support:${number}`

export interface Employee {
  id: number
  name: string
  design: number
  tech: number
  art: number
  salary: number // weekly
  morale: number // 0-100
  energy: number // 0-100
  assignment: Assignment
  away: null | { kind: 'vacation' | 'training' | 'conference' | 'strike'; days: number; skill?: Skill }
  founder?: boolean
  traits: string[]
  look: { skin: string; hair: string; shirt: string }
}

export type Candidate = Omit<Employee, 'assignment' | 'away' | 'morale' | 'energy'>

export type MmoModel = 'sub' | 'f2p' | 'b2p'

export interface Mmo {
  model: MmoModel
  subPrice: number // monthly
  shop: number // 0-1 cash shop aggressiveness
  players: number
  lapsed: number // former players who might come back
  peak: number
  regions: Record<string, number> // open regions -> server count
  freshness: number // 0-100, how new the content feels
  satisfaction: number // 0-100
  content: number // progress towards next patch
  patchNo: number
  /** The one big thing the live team is building (expansion, engine upgrade or feature). */
  work: null | { kind: 'expansion' | 'engine' | 'feature'; id?: string; target?: number; progress: number; need: number }
  serverTier: number // server hardware generation (1 = tower servers)
  focus: number // share of the live team's output going to `work` (rest goes to patches)
  expansions: number
  engine: EngineRef // engine the world runs on
  features: string[]
  cooldowns: Record<string, number> // weeks until each live event can run again
  online: boolean
  weeksLive: number
  history: number[] // players per week
  lastLoad: number
}

export interface Deal { name: string; cut: number; hype: number }

export interface ContractJob {
  client: string
  req: Partial<Record<Area, number>> // points needed per area
  deadline: number // week
  pay: number
  penalty: number
}

export interface ContractOffer {
  id: number
  client: string
  title: string
  req: Partial<Record<Area, number>>
  weeks: number
  pay: number
  penalty: number
  expires: number // week the offer disappears
}

export interface Console {
  id: string
  name: string
  tier: 'budget' | 'standard' | 'premium'
  price: number
  unitCost: number
  launchWeek: number
  retired: boolean
  retiredWeek?: number
  users: number
  hype: number
  color: string
  history: number[] // weekly units sold
  revenue: number
  cost: number
  gen: number // hardware generation (1 = first console)
  successorOf: string | null
  backCompat: boolean // plays the predecessor's games
  thirdParty: number // rival games released on it
}

/** Engine component levels (Graphics, Audio, AI, Physics, Networking, Tools). */
export type EngineLevels = Record<'graphics' | 'audio' | 'ai' | 'physics' | 'network' | 'tools', number>
export interface Engine { id: number; name: string; levels: EngineLevels; built: number; openSource?: boolean }
/** The engine a project or world is built on (a snapshot, so later engine builds don't change it). */
export interface EngineRef { id: number; name: string; levels: EngineLevels }

export interface Goal {
  id: string
  text: string
  kind: 'score' | 'income' | 'fans' | 'games' | 'research' | 'players' | 'contracts'
  target: number
  reward: { cash?: number; fans?: number; rp?: number }
  done: boolean
}

export interface MarketEra { id: string; name: string; desc: string; until: number }

export interface Project {
  id: number
  name: string
  topic: string
  genre: string
  size: SizeId
  platforms: string[]
  alloc: Record<Area, number>
  progress: number // 0..1
  phase: 'dev' | 'polish'
  points: Record<Area, number>
  bugs: number
  hype: number
  crunch: boolean
  engine: EngineRef
  build: null | { name: string; levels: EngineLevels; need: number } // set when the project is building an engine
  mmoModel: MmoModel
  cost: number
  startDay: number
  kind: 'new' | 'sequel' | 'remaster' | 'contract' | 'engine'
  ref: number | null // original game for sequels/remasters
  crunchWeeks: number
  contract: ContractJob | null
  speed: number // dev-time multiplier (remasters are quicker)
  publisher: Deal | null
  overpromised: boolean
  ads: Record<string, number> // marketing campaigns run, by type (each type has a per-project cap)
  features?: string[] // picked game features (see GAME_FEATURES)
  playtest?: { week: number; score: number; notes: string[] } | null
  earlyAccess?: { since: number; units: number; revenue: number; boost: number } | null
  crowdfund?: { weeksLeft: number; raised: number; backers: number; promise: number } | null
}

export interface GamePlatform { id: string; week: number; sold: number; community?: boolean } // community: fan port of an open-source game

export interface Game {
  id: number
  name: string
  topic: string
  genre: string
  size: SizeId
  platforms: GamePlatform[]
  releaseWeek: number
  reviews: number[]
  score: number // critic average
  userScore: number // moves with patches/updates
  bugs: number
  points: number
  ratio: number // content vs. expectations at launch (sequels must beat it)
  price: number
  hype: number
  units: number
  revenue: number
  cost: number
  history: number[] // weekly revenue
  discountWeeks: number
  discountCooldown: number
  patches: number
  breakdown: string[]
  franchise: number // id of the first game in the series
  entry: number // 1 = original, 2 = first sequel...
  kind: 'new' | 'sequel' | 'remaster'
  pubCut: number
  pubName: string | null
  dlc: { count: number; progress: number; need: number; active: boolean; auto?: boolean } // auto: start the next DLC when one ships
  bumpWeek: number // last time something reignited sales (DLC, award, streamer...)
  bumpSize: number
  modTools: boolean
  openSource?: boolean // community keeps it alive: ports to every platform, fatter long tail; no more DLC/remasters
  remastered: boolean
  awards: string[]
  mmo?: Mmo
  esports?: Esports
  features?: string[]
  studio?: string // made by someone else: an indie you published or one of your branch studios
  indie?: boolean // published indie game: their IP, so no sequels/remasters/DLC/open-sourcing
}

// ---------- expansion: publishing, branches, media, services, stock, legacy ----------
export interface Pitch {
  id: number; studio: string; title: string; genre: string; topic: string; size: 'small' | 'medium' | 'large'
  quality: number // the real review score it will get (hidden)
  lo: number; hi: number // your estimate
  ask: number; weeks: number; share: number // your share of revenue
  expires: number
}
export interface IndieDeal { id: number; studio: string; title: string; genre: string; topic: string; size: 'small' | 'medium' | 'large'; quality: number; share: number; ask: number; due: number; hype: number; delayed?: boolean }
export interface Branch {
  id: number; name: string; region: string; genre: string; level: number
  progress: number; need: number // work on the current game
  current: { name: string; topic: string; size: SizeId } | null
  games: number
}
export interface MediaOffer { id: number; franchise: number; kind: string; partner: string; upfront: number; royalty: number; weeks: number; expires: number }
export interface MediaDeal { id: number; franchise: number; kind: string; partner: string; title: string; royalty: number; weeksLeft: number; releaseWeek: number; quality: number | null }
export interface Service { name: string; price: number; subscribers: number; history: number[]; since: number }
export interface Store { share: number; since: number; history: number[] }
export interface Stock { total: number; owned: number; price: number; history: number[]; quarterRevenue: number; lastQuarter: number; misses: number; quarterStart: number; pledge: boolean }
export interface Retirement { week: number; legacy: number; title: string; reason: string }

export interface Rival {
  id: number
  name: string
  color: string
  skill: number // mean review score
  fans: number
  games: number
  cadence: number // average weeks between releases
  next: null | { week: number; name: string; genre: string; topic: string; size: SizeId; platforms: string[] }
  owned: boolean
  founded: number // year
}

export interface Release {
  name: string
  studio: string
  genre: string
  topic: string
  size: SizeId
  score: number
  week: number
  mine: boolean
  platforms: string[]
}

export interface Award { year: number; title: string; game: string; studio: string; mine: boolean }

export interface PendingEvent {
  key: string
  title: string
  text: string
  options: { label: string; hint?: string; disabled?: boolean }[]
  data: Record<string, number | string>
}

export interface Loan { id: number; weekly: number; weeksLeft: number; principal: number }

export interface Esports {
  prize: number // prize pool per season
  viewers: number // weekly average viewers
  season: number
  week: number // week within the current season
  history: number[] // viewers per week
  revenue: number
}

export interface Point { x: number; y: number }
/** Player-arranged office. Reset when moving to a new office. null = default spot. */
export interface Layout { tier: number; desks: (Point | null)[]; perks: Record<string, Point> }

/** `icon` marks celebratory entries (the UI shows it and plays a fanfare). */
export interface LogEntry { day: number; text: string; kind: 'info' | 'good' | 'bad'; icon?: 'medal' | 'trophy' }

export interface LedgerWeek {
  week: number
  income: number
  expenses: number
  in: Record<string, number>
  out: Record<string, number>
}

export interface State {
  version: number
  company: string
  day: number
  cash: number
  fans: number
  rp: number
  officeTier: number
  employees: Employee[]
  candidates: Candidate[]
  projects: Project[]
  contractOffers: ContractOffer[]
  consoles: Console[]
  milestones: string[]
  stats: { contracts: number; contractsFailed: number }
  history: { week: number; cash: number; fans: number; players: number }[]
  games: Game[]
  research: string[]
  ledger: LedgerWeek[]
  weekIn: Record<string, number>
  weekOut: Record<string, number>
  trend: { genre: string; topic: string; until: number }
  log: LogEntry[]
  nextId: number
  weeksInRed: number
  gameOver: boolean
  lastReview: number | null // game id to show in the review modal
  pause: boolean // engine asks the UI clock to pause (key moments)
  rivals: Rival[]
  releases: Release[]
  awards: Award[]
  event: PendingEvent | null
  eventCooldown: number
  loans: Loan[]
  perks: string[]
  licensedEngine: number | null // engine rented to rivals
  engines: Engine[]
  pc: Record<string, number> // workstation part tiers
  goals: { year: number; base: { income: number; games: number; research: number; contracts: number }; list: Goal[] }
  era: MarketEra | null
  layout: Layout
  tutorial: number // current tutorial step, -1 when finished or skipped
  pitches: Pitch[]
  signed: IndieDeal[]
  branches: Branch[]
  mediaOffers: MediaOffer[]
  mediaDeals: MediaDeal[]
  service: Service | null
  store: Store | null
  stock: Stock | null
  lastExpo: number // week of your last own expo (-999 = never)
  retired: Retirement | null
}
