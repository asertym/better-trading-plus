import { browser } from 'wxt/browser'
import { reportIntegrationIssue } from '../diagnostics'

// Called from the background worker; the manifest version keeps the
// User-Agent current with every release instead of a hardcoded one.
function userAgent() {
  try {
    return `BetterTrading/${browser.runtime.getManifest().version} (+https://github.com/poe-world/better-trading)`
  } catch {
    // No manifest outside the extension runtime (e.g. tests).
    return 'BetterTrading (+https://github.com/poe-world/better-trading)'
  }
}

export function requestOverview(
  version: '1' | '2',
  league: string,
  source: 'stash/current/item' | 'exchange/current',
  type: string
) {
  return fetch(
    `https://poe.ninja/poe${version}/api/economy/${source}/overview?league=${encodeURIComponent(league)}&type=${encodeURIComponent(type)}`,
    {
      signal: AbortSignal.timeout(15000),
      headers: {
        'User-Agent': userAgent(),
      },
    }
  )
}

export async function fetchCurrencyOverview(version: '1' | '2', league: string) {
  try {
    const response = await requestOverview(version, league, 'exchange/current', 'Currency')
    if (!response.ok) throw new Error('Currency request failed')
    return await response.json()
  } catch {
    reportIntegrationIssue('poe-ninja', 'Currency overview request failed')
    return null
  }
}
