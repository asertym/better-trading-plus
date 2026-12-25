import { expect, it } from 'vitest'
import { economyItemUrl } from '../../../src/integrations/poe-ninja/links'

// Regression for issue #15: the league segment must use ninja's
// space-stripped slug, not a hyphenated one.
it('builds the working poe.ninja item link for Conquerors of Wraeclast', () => {
  expect(
    economyItemUrl('2', 'Conquerors of Wraeclast', {
      category: 'unique-weapons',
      detailsId: 'greentusk-sanctuary-sword',
    })
  ).toBe(
    'https://poe.ninja/poe2/economy/conquerorsofwraeclast/unique-weapons/greentusk-sanctuary-sword'
  )
})
