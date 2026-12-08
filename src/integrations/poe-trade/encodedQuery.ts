export async function decodeSearchQuery(slug: string) {
  const encoded = slug.replace(/-/g, '+').replace(/_/g, '/')
  const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0))
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  const data = JSON.parse(await new Response(stream).text())
  const query: unknown = data.query ?? data
  if (!query || typeof query !== 'object' || Array.isArray(query))
    throw new Error('Invalid search query')
  return query as Record<string, unknown>
}

// The site re-encodes the same query differently on each visit (even key order),
// so raw slug equality is unreliable; compare canonically sorted decoded forms.
const canonical = (value: unknown): unknown =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, entry]) => [key, canonical(entry)])
    : Array.isArray(value)
      ? value.map(canonical)
      : value
export async function sameEncodedSearch(a: string, b: string): Promise<boolean> {
  if (a === b) return true
  if (!a.startsWith('H4sI') || !b.startsWith('H4sI')) return false
  const json = async (slug: string) => {
    try {
      return JSON.stringify(canonical(await decodeSearchQuery(slug)))
    } catch {
      return null
    }
  }
  const [left, right] = await Promise.all([json(a), json(b)])
  return left !== null && left === right
}
export async function encodeSearchQuery(query: Record<string, unknown>) {
  const compressed = new Blob([JSON.stringify(query)])
    .stream()
    .pipeThrough(new CompressionStream('gzip'))
  const bytes = new Uint8Array(await new Response(compressed).arrayBuffer())
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
