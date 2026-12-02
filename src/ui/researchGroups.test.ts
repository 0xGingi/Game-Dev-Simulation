import { expect, test } from 'bun:test'
import { RESEARCH } from '../sim/data'
import { inResearchTab, researchGroup } from './researchGroups'

test('every research item shows up in a named Research tab group', () => {
  const orphans = RESEARCH.filter(r => inResearchTab(r.id) && researchGroup(r.id) === 'Other').map(r => r.id)
  expect(orphans).toEqual([])
})
