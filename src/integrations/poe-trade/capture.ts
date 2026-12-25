import { installListingRequests } from './live/listingRequests'

// Runs in the page world so both Firefox and Chrome expose the site's actual requests.
export function installItemCapture() {
  const matches = (url: unknown) => {
    try {
      const parsed = new URL(String(url), location.href)
      return parsed.origin === location.origin && /^\/api\/trade2?\/fetch\//.test(parsed.pathname)
    } catch {
      return false
    }
  }
  const publish = (data: unknown) => {
    if (!data || typeof data !== 'object' || !('result' in data) || !Array.isArray(data.result)) return
    const items = data.result.slice(0, 100).flatMap((entry) => {
      const item = entry?.item
      return item
        ? [
            {
              id: entry.id,
              item: {
                name: item.name ?? '',
                baseType: item.baseType ?? '',
                typeLine: item.typeLine ?? '',
                frameType: item.frameType,
              },
            },
          ]
        : []
    })
    window.postMessage({ type: 'bt-result-items', payload: JSON.stringify(items) }, location.origin)
  }
  // Reuse the shared global request interception so there is one owner of the
  // fetch/XHR hooks; item capture only observes, it never rewrites URLs.
  return installListingRequests(
    (url) => (matches(url) ? { url, context: null } : undefined),
    (_context, _status, data) => publish(data)
  )
}
