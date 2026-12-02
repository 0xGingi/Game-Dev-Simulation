// Per-game features (multiplayer, open world, crafting…): picked when planning, limited by size.
// Each one costs budget and dev time; reviewers love the ones that suit the genre and frown at odd picks.
import { ENGINE_COMPONENTS, FEATURE_SLOTS, GAME_FEATURE_BY_ID, type GameFeature, type SizeId } from './data'
import { clamp, has, year } from './core'
import type { EngineLevels, State } from './types'

export const featureSlots = (s: State, size: SizeId) => FEATURE_SLOTS[size] + (has(s, 'features:2') ? 1 : 0)

/** Why a feature can't be picked (null = it can). Pass the engine's levels to check its requirement. */
export function gameFeatureBlocker(s: State, f: GameFeature, levels?: EngineLevels): string | null {
  if (f.minYear && year(s) < f.minYear) return `Available in year ${f.minYear}`
  if (f.requires && !has(s, f.requires)) return 'Needs research'
  if (f.engine && levels && levels[f.engine.c] < f.engine.level) return `Needs ${ENGINE_COMPONENTS.find(c => c.id === f.engine!.c)!.name} ${f.engine.level}`
  return null
}

/** How a single feature lands with this genre's players: + suits it, − odd choice. */
export function featureFit(f: GameFeature, genre: string) {
  return (f.universal ?? 0) + (f.good.includes(genre) ? 0.03 : f.bad?.includes(genre) ? -0.03 : 0.005)
}
const defs = (ids: string[] = []) => ids.map(id => GAME_FEATURE_BY_ID[id]).filter(Boolean)
/** Review multiplier from all picked features. */
export const featureMult = (ids: string[] | undefined, genre: string) => clamp(1 + defs(ids).reduce((sum, f) => sum + featureFit(f, genre), 0), 0.9, 1.12)
export const gameFeatureCost = (ids?: string[]) => defs(ids).reduce((sum, f) => sum + f.cost, 0)
export const featureTime = (ids?: string[]) => defs(ids).reduce((sum, f) => sum + f.time, 0)
export const featureHype = (ids?: string[]) => defs(ids).reduce((sum, f) => sum + (f.hype ?? 0), 0)
export const featureTail = (ids?: string[]) => 1 + defs(ids).reduce((sum, f) => sum + (f.tail ?? 0), 0)
export const featureRevenue = (ids?: string[]) => 1 + defs(ids).reduce((sum, f) => sum + (f.revenue ?? 0), 0)
export const featureModTools = (ids?: string[]) => defs(ids).some(f => f.modTools)
