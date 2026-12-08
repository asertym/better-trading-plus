import { expect, it, vi } from 'vitest'
import { timeAgo } from '../../src/lib/timeAgo'

it('formats relative ages', () => {
  vi.useFakeTimers()
  try {
    const now = Date.now()
    vi.setSystemTime(now)
    expect(timeAgo(new Date(now - 30 * 1000).toISOString())).toBe('less than a minute ago')
    expect(timeAgo(new Date(now - 5 * 60 * 1000).toISOString())).toBe('5 minutes ago')
    expect(timeAgo(new Date(now - 3 * 60 * 60 * 1000).toISOString())).toBe('about 3 hours ago')
    expect(timeAgo(new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString())).toBe('3 days ago')
  } finally {
    vi.useRealTimers()
  }
})
