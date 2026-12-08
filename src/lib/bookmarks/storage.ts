import { browser } from 'wxt/browser'
import { sameEncodedSearch } from '../../integrations/poe-trade/encodedQuery'
import { getValue, setValue } from '../storage'

export interface TradePriceSnapshot {
  amount: number
  currency: string
  icon?: string
  /** Chaos-normalized value, for comparing visits across currencies. */
  chaos?: number
  /** When this observation was made (ISO date). */
  at?: string
  /** Listings the search matched; undefined when unknown. */
  count?: number
  /** false: only the loaded results were counted (display as "100+"). */
  countExact?: boolean
  /** The visit before this one, for the trend arrow. */
  previous?: Pick<TradePriceSnapshot, 'amount' | 'currency' | 'icon' | 'chaos'>
}
export interface Trade {
  id: string
  title: string
  completedAt: string | null
  location: { version: '1' | '2'; type: string; slug: string }
  lastObservedPrice?: TradePriceSnapshot
}
export interface Folder {
  id: string
  title: string
  version: '1' | '2'
  icon: string | null
  archivedAt: string | null
}
export async function getFolders(): Promise<Folder[]> {
  return ((await getValue<Folder[]>('bookmark-folders')) ?? []).map((folder) => ({
    ...folder,
    version: folder.version ?? '1',
    archivedAt: folder.archivedAt ?? null,
  }))
}
export async function getTrades(id: string): Promise<Trade[]> {
  return ((await getValue<Trade[]>(`bookmark-trades--${id}`)) ?? []).map((trade) => ({
    ...trade,
    location: { ...trade.location, version: trade.location.version ?? '1' },
  }))
}
export const saveFolders = (folders: Folder[]) => setValue('bookmark-folders', folders)
export const saveTrades = (id: string, trades: Trade[]) =>
  setValue(`bookmark-trades--${id}`, trades)

// Fold a fresh observation into the stored snapshot. Reloads within ten minutes
// are the same visit (previous is kept); otherwise the old snapshot becomes previous.
// Returns null when nothing changed, so callers skip the write.
export function nextTradeStats(
  existing: TradePriceSnapshot | null | undefined,
  observed: Omit<TradePriceSnapshot, 'previous'>
): TradePriceSnapshot | null {
  const signature = (snapshot: TradePriceSnapshot) =>
    `${snapshot.amount}|${snapshot.currency}|${snapshot.count ?? ''}`
  if (existing && signature(existing) === signature(observed)) {
    // Same price and count: only refresh the timestamp when it's stale.
    if (existing.at && Date.now() - Date.parse(existing.at) < 10 * 60 * 1000) return null
    return { ...existing, at: observed.at }
  }
  const sameVisit =
    existing?.at != null && Date.now() - Date.parse(existing.at) < 10 * 60 * 1000
  return { ...observed, previous: (sameVisit ? existing?.previous : existing) ?? undefined }
}

// Overwrite the trade's last observed stats in its folder.
export async function updateTradeStats(
  folderId: string,
  tradeId: string,
  stats: TradePriceSnapshot
): Promise<boolean> {
  const trades = await getTrades(folderId)
  const index = trades.findIndex((trade) => trade.id === tradeId)
  if (index < 0) return false
  trades[index] = { ...trades[index], lastObservedPrice: stats }
  await saveTrades(folderId, trades)
  return true
}

// Find all bookmarks whose search matches the given context. Exact slug match
// is preferred; when no raw slug matches, decoded queries are compared
// canonically (the site re-encodes the same query differently on each visit).
export async function findMatchingTrades(context: {
  version: '1' | '2'
  type: string
  slug: string
}): Promise<{ folder: Folder; trade: Trade }[]> {
  const folders = await getFolders()
  const candidates: { folder: Folder; trade: Trade }[] = []
  for (const folder of folders)
    for (const trade of await getTrades(folder.id))
      if (trade.location.version === context.version && trade.location.type === context.type)
        candidates.push({ folder, trade })
  const exact = candidates.filter((item) => item.trade.location.slug === context.slug)
  if (exact.length) return exact
  return (
    await Promise.all(
      candidates.map(async (item) =>
        (await sameEncodedSearch(item.trade.location.slug, context.slug)) ? item : undefined)
    )
  ).filter((item): item is { folder: Folder; trade: Trade } => item !== undefined)
}

// Remove the visible folder first. A failed content cleanup leaves recoverable,
// unreachable data rather than an existing folder with its trades erased.
export async function removeFolder(id: string) {
  await saveFolders((await getFolders()).filter((folder) => folder.id !== id))
  try {
    await browser.storage.local.remove(`bookmark-trades--${id}`)
  } catch {
    // The folder is removed; its orphaned trades may be cleaned up later.
  }
}
