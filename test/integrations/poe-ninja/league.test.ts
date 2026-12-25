import { expect, it } from 'vitest'
import { economyLeague, economyLeagueSlug } from '../../../src/integrations/poe-ninja/league'

it.each([
  ['poe2/Forbidden%20Rites', 'Forbidden Rites'],
  ['poe2/Forbidden Rites', 'Forbidden Rites'],
  ['Allflame', 'Allflame'],
  ['xbox/Allflame', undefined],
  ['sony/Standard', undefined],
  ['bad%zz', undefined],
])('normalizes trade league %s', (input, expected) => {
  expect(economyLeague(input)).toBe(expected)
})
// Slugs below match poe.ninja's live /api/data/index-state `url` values.
it.each([
  ['Conquerors of Wraeclast', 'conquerorsofwraeclast'],
  ['HC Conquerors of Wraeclast', 'conquerorsofwraeclasthc'],
  ['Standard', 'standard'],
  ['Hardcore', 'hardcore'],
  ['Early Access', 'earlyaccess'],
  ['HC Early Access', 'earlyaccesshc'],
  ['Forbidden Rites', 'forbiddenrites'],
  ['Runes of Aldur', 'runesofaldur'],
  ['HC Forbidden Rites', 'forbiddenriteshc'],
  ['Covens', 'covens'],
  ['Hardcore Covens', 'covenshc'],
  ['Allflame', 'allflame'],
  ['Hardcore Allflame', 'allflamehc'],
  ['SSF Covens', 'covensssf'],
  ['HC SSF Covens', 'covenshcssf'],
  ['Ruthless Covens', 'covensr'],
  ['HC Ruthless Covens', 'covenshcr'],
  ['SSF R Covens', 'covensssfr'],
  ['HC SSF R Covens', 'covenshcssfr'],
  ['Solo Self-Found', 'ssf'],
])('builds ninja page slug for %s', (input, expected) => {
  expect(economyLeagueSlug(input)).toBe(expected)
})
