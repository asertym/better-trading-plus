import { expect, it, vi } from 'vitest'

const setUrl = (href: string) => vi.stubGlobal('location', { href })

// Each scenario gets a fresh module instance, like a fresh page load.
const freshPage = async () => {
  vi.resetModules()
  return import('../../../src/lib/results/pageCapture')
}

it('captures the first parseable price per search and re-captures on a new url', async () => {
  const { updateFirstListingPrice, getFirstListingPrice } = await freshPage()
  const priceA = { amount: 1, currency: 'chaos-orb' }
  setUrl('https://trade.example/search-a')
  // Boot pass: no rows yet; must not lock in undefined.
  expect(updateFirstListingPrice(undefined, false)).toBeUndefined()
  expect(getFirstListingPrice()).toBeUndefined()
  // A's rows arrive: this is the capture moment, and the value flows back.
  expect(updateFirstListingPrice(priceA, true)).toEqual(priceA)
  expect(getFirstListingPrice()).toEqual(priceA)
  // A re-sort re-renders fresh rows at the same url and must not overwrite.
  expect(updateFirstListingPrice({ amount: 99, currency: 'divine-orb' }, true)).toBeUndefined()
  expect(getFirstListingPrice()).toEqual(priceA)
  // Typing item B moves the url while A's rows are still on screen.
  setUrl('https://trade.example/search-b')
  expect(updateFirstListingPrice(priceA, false)).toBeUndefined()
  expect(getFirstListingPrice()).toBeUndefined()
  // B's rows arrive and must be captured.
  const priceB = { amount: 5, currency: 'divine-orb' }
  expect(updateFirstListingPrice(priceB, true)).toEqual(priceB)
  expect(getFirstListingPrice()).toEqual(priceB)
})
