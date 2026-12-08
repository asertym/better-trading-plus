import { expect, it } from 'vitest'
import { encodeSearchQuery, sameEncodedSearch } from '../../../src/integrations/poe-trade/encodedQuery'

it('treats re-encoded versions of the same query as equal', async () => {
  const query = { name: { option: "Atziri's Foible" }, stats: [{ filters: [{ id: 'a' }] }] }
  const a = await encodeSearchQuery(query)
  // Key order and encoding details differ between visits.
  const b = await encodeSearchQuery({ stats: query.stats, name: query.name })
  expect(a).not.toBe(b)
  expect(await sameEncodedSearch(a, b)).toBe(true)
})
it('tells different queries apart', async () => {
  const a = await encodeSearchQuery({ name: { option: 'Flask' } })
  const b = await encodeSearchQuery({ name: { option: 'Amulet' } })
  expect(await sameEncodedSearch(a, b)).toBe(false)
})
it('rejects non-encoded or malformed slugs', async () => {
  expect(await sameEncodedSearch('plain', 'plain')).toBe(true)
  expect(await sameEncodedSearch('plain', 'H4sIxxxx')).toBe(false)
  expect(await sameEncodedSearch('H4sIxxxx', 'H4sIyyyy')).toBe(false)
})
