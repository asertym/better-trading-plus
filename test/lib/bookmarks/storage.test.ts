import { beforeEach, expect, it, vi } from 'vitest'
vi.mock('wxt/browser', () => ({
  browser: { storage: { local: { get: vi.fn(), set: vi.fn(), remove: vi.fn() } } },
}))
import { browser } from 'wxt/browser'
import {
  findMatchingTrades,
  getTrades,
  nextTradeStats,
  removeFolder,
  updateTradeStats,
} from '../../../src/lib/bookmarks/storage'
const stored: Record<string, unknown> = {}
beforeEach(() => {
  vi.resetAllMocks()
  for (const key of Object.keys(stored)) delete stored[key]
  stored['bookmark-folders'] = {
    value: [
      { id: 'one', version: '1', archivedAt: null },
      { id: 'two', version: '1', archivedAt: null },
    ],
    expiresAt: null,
  }
  stored['bookmark-trades--one'] = {
    value: [{ id: 'trade', location: { type: 'search', slug: 'abc' } }],
  }
  vi.mocked(browser.storage.local.get).mockImplementation((async (key: string) => ({
    [key]: stored[key],
  })) as typeof browser.storage.local.get)
  vi.mocked(browser.storage.local.set).mockImplementation(async (value) => {
    Object.assign(stored, value)
  })
  vi.mocked(browser.storage.local.remove).mockImplementation(async () => {
    delete stored['bookmark-trades--one']
  })
})
it('keeps trades intact when removing the folder fails', async () => {
  vi.mocked(browser.storage.local.set).mockRejectedValueOnce(new Error('Write failed'))
  await expect(removeFolder('one')).rejects.toThrow('Write failed')
  expect(browser.storage.local.remove).not.toHaveBeenCalled()
  expect(stored['bookmark-trades--one']).toBeDefined()
})
it('removes the visible folder even if orphaned data cleanup fails', async () => {
  vi.mocked(browser.storage.local.remove).mockRejectedValueOnce(new Error('Cleanup failed'))
  await removeFolder('one')
  expect(stored['bookmark-folders']).toMatchObject({ value: [{ id: 'two' }] })
  expect(stored['bookmark-trades--one']).toBeDefined()
})
it('removes the folder and its contents on success', async () => {
  await removeFolder('one')
  expect(stored['bookmark-folders']).toMatchObject({ value: [{ id: 'two' }] })
  expect(stored['bookmark-trades--one']).toBeUndefined()
})

it('overwrites the trade stats in its folder', async () => {
  expect(
    await updateTradeStats('one', 'trade', { amount: 12.5, currency: 'chaos-orb', at: 'now' })
  ).toBe(true)
  expect(stored['bookmark-trades--one']).toMatchObject({
    value: [{ id: 'trade', lastObservedPrice: { amount: 12.5, currency: 'chaos-orb', at: 'now' } }],
  })
  expect(await updateTradeStats('one', 'missing', { amount: 1, currency: 'chaos-orb' })).toBe(false)
})

it('folds fresh observations into the snapshot, keeping previous across visits', () => {
  vi.useFakeTimers()
  try {
    const now = Date.now()
    vi.setSystemTime(now)
    const firstAt = new Date(now).toISOString()
    const first = nextTradeStats(undefined, { amount: 12, currency: 'chaos-orb', at: firstAt, count: 5 })
    expect(first).toEqual({ amount: 12, currency: 'chaos-orb', at: firstAt, count: 5, previous: undefined })
    // A new visit (>10 min) shifts the old snapshot into previous.
    vi.advanceTimersByTime(11 * 60 * 1000)
    const secondAt = new Date(Date.now()).toISOString()
    const second = nextTradeStats(first, { amount: 9, currency: 'chaos-orb', at: secondAt, count: 5 })
    expect(second?.previous).toMatchObject({ amount: 12, currency: 'chaos-orb' })
    // Unchanged price and count within the same-visit window: no write.
    expect(nextTradeStats(second, { amount: 9, currency: 'chaos-orb', at: secondAt, count: 5 })).toBeNull()
  } finally {
    vi.useRealTimers()
  }
})

it('treats reloads within ten minutes as the same visit and skips unchanged writes', () => {
  vi.useFakeTimers()
  try {
    const now = Date.now()
    vi.setSystemTime(now)
    const first = nextTradeStats(undefined, {
      amount: 12,
      currency: 'chaos-orb',
      at: new Date(now).toISOString(),
      count: 5,
    })
    vi.advanceTimersByTime(9 * 60 * 1000)
    // Same visit: previous is kept, not shifted.
    const reload = nextTradeStats(first, {
      amount: 12,
      currency: 'chaos-orb',
      at: new Date(Date.now()).toISOString(),
      count: 5,
    })
    expect(reload).toBeNull()
    vi.advanceTimersByTime(2 * 60 * 1000)
    // Past the window with a changed count: previous shifts to the old snapshot.
    const next = nextTradeStats(first, {
      amount: 12,
      currency: 'chaos-orb',
      at: new Date(Date.now()).toISOString(),
      count: 6,
    })
    expect(next?.previous).toMatchObject({ amount: 12, count: 5 })
  } finally {
    vi.useRealTimers()
  }
})

it('bumps the timestamp when price and count are unchanged but the observation is stale', () => {
  vi.useFakeTimers()
  try {
    const now = Date.now()
    vi.setSystemTime(now)
    const stale = new Date(now - 11 * 60 * 1000).toISOString()
    const fresh = new Date(now).toISOString()
    const existing = nextTradeStats(undefined, {
      amount: 12,
      currency: 'chaos-orb',
      at: stale,
      count: 5,
    })
    // Same price and count, but the stored timestamp is over ten minutes old.
    const bumped = nextTradeStats(existing, { amount: 12, currency: 'chaos-orb', at: fresh, count: 5 })
    expect(bumped).not.toBeNull()
    expect(bumped?.at).toBe(fresh)
  } finally {
    vi.useRealTimers()
  }
})
it('does not replace unreadable or malformed trades with an empty collection', async () => {
  vi.mocked(browser.storage.local.get).mockRejectedValueOnce(new Error('Read failed'))
  await expect(getTrades('one')).rejects.toThrow('Read failed')
  stored['bookmark-trades--one'] = { value: [null] }
  await expect(getTrades('one')).rejects.toThrow()
  stored['bookmark-trades--two'] = {
    value: [{ id: 'healthy', title: 'Healthy', location: { type: 'search', slug: 'abc' } }],
  }
  expect(await getTrades('two')).toMatchObject([{ id: 'healthy', location: { version: '1' } }])
  expect(browser.storage.local.set).not.toHaveBeenCalled()
  expect(browser.storage.local.remove).not.toHaveBeenCalled()
  expect(stored['bookmark-trades--one']).toEqual({ value: [null] })
})

it('finds trades matching by exact slug', async () => {
  const results = await findMatchingTrades({ version: '1', type: 'search', slug: 'abc' })
  expect(results).toHaveLength(1)
  expect(results[0].trade.id).toBe('trade')
})
it('finds no trades when the slug does not match and decoded comparison fails', async () => {
  const results = await findMatchingTrades({ version: '1', type: 'search', slug: 'xyz' })
  expect(results).toHaveLength(0)
})
it('filters out trades with a different version or type', async () => {
  const results = await findMatchingTrades({ version: '2', type: 'search', slug: 'abc' })
  expect(results).toHaveLength(0)
})
