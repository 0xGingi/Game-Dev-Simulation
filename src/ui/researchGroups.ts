// How the Research tab groups research. Engine tech lives in the Engines tab. Anything unmatched lands in "Other",
// so new research can never silently disappear (researchGroups.test.ts checks nothing does).
export const RESEARCH_GROUPS: [string, (id: string) => boolean][] = [
  ['Production', id => id.startsWith('size:') || ['qa', 'analytics', 'playtesting', 'earlyaccess', 'crowdfunding', 'features:2'].includes(id)],
  ['Technology', id => id === 'netcode' || id === 'hardware'],
  ['Online & live ops', id => ['servertech', 'liveops', 'anticheat', 'esports'].includes(id)],
  ['Business', id => id.startsWith('marketing:') || ['digital', 'publishing', 'scouting', 'satellite', 'storefront', 'subscription', 'merch'].includes(id)],
  ['Genres', id => id.startsWith('genre:')],
  ['Topics', id => id.startsWith('topic:')],
]
export const inResearchTab = (id: string) => !id.startsWith('tech:')
/** Group name for a research id ("Other" if no group claims it). */
export const researchGroup = (id: string) => RESEARCH_GROUPS.find(([, match]) => match(id))?.[0] ?? 'Other'
export const GROUP_NAMES = [...RESEARCH_GROUPS.map(([name]) => name), 'Other']
