import { reportIntegrationIssue } from '../integrations/diagnostics'
import {
  findMatchingTrades,
  nextTradeStats,
  updateTradeStats,
  type Folder,
  type Trade,
  type TradePriceSnapshot,
} from './bookmarks/storage'
import { bookmarkQueryKeys } from './bookmarks/queryKeys'
import { subscribePageUpdates } from './page/updates'
import { installEnhancer, disposeEnhancer } from './results/enhancers/isolation'
import { enhanceCopyItem } from '../integrations/poe-trade/copyItem'
import resultsCss from '../integrations/poe-trade/results.css?inline'
import {
  resultRows,
  hasResultRows,
  isSearchElement,
  isModNode,
  readListingPrice,
  resultCount,
} from '../integrations/poe-trade/results'
import { useResultsStore } from '../stores/results'
import type { QueryClient } from '@tanstack/react-query'
import { useSettingsStore } from '../stores/settings'
import { usePinnedStore } from '../stores/pinned'
import { currentLocation } from '../integrations/poe-trade/location'
import { getCurrencyRatios } from './prices/currencyRatios'
import { createSimilarGroupState, regroupSimilarRows } from './results/similarGroups'
import { updateFirstListingPrice } from './results/pageCapture'
import { addEquivalentPrices } from './results/enhancers/equivalentPricing'
import { addPinButton } from './results/enhancers/pinning'
import { addItemLinks } from './results/enhancers/itemLinks'
import { addSocketWarning } from './results/enhancers/socketWarning'
import {
  clearHighlightedStats,
  highlightMatchingStats,
  statNeedles,
} from './results/enhancers/statHighlight'

export function startResultsController(client: QueryClient) {
  const style = document.createElement('style')
  style.textContent = resultsCss
  document.head.append(style)
  let stopped = false
  let running = false
  let pending = false
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let scheduled: ReturnType<typeof setTimeout> | undefined
  let ratioRequest: { key: string; value?: Record<string, number>; retryAfter?: number } | undefined
  let statsSlug: string | undefined
  let statsTargets: { folder: Folder; trade: Trade }[] = []
  const pricedRows = new Set<HTMLElement>()
  const cleanups = new Map<HTMLElement, (() => void)[]>()
  const toFirstListingPrice = (row: HTMLElement): TradePriceSnapshot | undefined => {
    const price = readListingPrice(row)
    return Number.isFinite(price.amount)
      ? { amount: price.amount, currency: price.currency, icon: price.icon?.src }
      : undefined
  }
  // The lowest loaded listing, chaos-normalized when ratios are available so visits
  // compare across currencies. Without ratios, only single-currency searches qualify.
  // shortcut: drops listings in currencies without a loaded ratio;
  // upgrade: fall back to single-currency mode when ratio coverage is incomplete.
  const lowestOf = (
    rows: HTMLElement[],
    ratios?: Record<string, number>
  ): TradePriceSnapshot | undefined => {
    let best:
      | { amount: number; currency: string; icon?: string; chaos?: number; value: number }
      | undefined
    let singleCurrency: string | undefined
    for (const row of rows) {
      const price = readListingPrice(row)
      if (!Number.isFinite(price.amount) || !price.currency) continue
      if (ratios) {
        const rate = ratios[price.currency]
        if (!rate) continue
        const chaos = price.amount * rate
        if (!best || chaos < best.value)
          best = { amount: price.amount, currency: price.currency, icon: price.icon?.src, chaos, value: chaos }
      } else {
        if (singleCurrency && singleCurrency !== price.currency) return undefined
        singleCurrency = price.currency
        if (!best || price.amount < best.value)
          best = { amount: price.amount, currency: price.currency, icon: price.icon?.src, value: price.amount }
      }
    }
    if (!best) return undefined
    const { value: _value, ...snapshot } = best
    return snapshot
  }
  // Record stats on the bookmark matching this search (if any). Folders and trades
  // come straight from storage (not the panel's query cache, which only holds what
  // the panel has rendered), so every bookmark is a candidate. The matched targets
  // are cached per slug so repeated DOM mutations on the same search skip the
  // N+1 storage reads.
  const recordBookmarkStats = (rows: HTMLElement[], ratios?: Record<string, number>) => {
    const context = currentLocation()
    if (context.type !== 'search' || !context.slug || !rows.length) return
    void (async () => {
      let targets = statsTargets
      if (statsSlug !== context.slug) {
        statsSlug = context.slug
        targets = await findMatchingTrades(context).catch(() => {
          reportIntegrationIssue('bookmarks', 'Stats trade lookup failed')
          return []
        })
        statsTargets = targets
      }
      if (!targets.length) return
      const price = lowestOf(rows, ratios)
      if (!price) return
      const count = resultCount()
      const observed: Omit<TradePriceSnapshot, 'previous'> = {
        ...price,
        at: new Date().toISOString(),
        ...(count ? { count: count.count, countExact: count.exact } : {}),
      }
      for (const { folder, trade } of targets) {
        const next = nextTradeStats(trade.lastObservedPrice, observed)
        if (!next) continue
        await updateTradeStats(folder.id, trade.id, next)
        if (!stopped) client.invalidateQueries({ queryKey: bookmarkQueryKeys.trades(folder.id) })
      }
    })()
  }
  const clearEnhancements = () => {
    for (const [row, disposers] of cleanups) {
      disposers.forEach(disposeEnhancer)
      disposeEnhancer(() => clearHighlightedStats(row))
      row.removeAttribute('bt-enhanced')
      row.removeAttribute('bt-regroup-state')
    }
    cleanups.clear()
    pricedRows.clear()
  }
  const schedule = () => {
    if (stopped || scheduled !== undefined) return
    scheduled = setTimeout(() => {
      scheduled = undefined
      void process()
    }, 0)
  }
  async function process() {
    if (stopped) return
    if (running) {
      pending = true
      return
    }
    running = true
    try {
      const rows = resultRows()
      for (const [row, disposers] of cleanups)
        if (!row.isConnected) {
          disposers.forEach(disposeEnhancer)
          cleanups.delete(row)
          pricedRows.delete(row)
        }
      updateFirstListingPrice(
        rows[0] ? toFirstListingPrice(rows[0]) : undefined,
        rows.some((row) => !cleanups.has(row))
      )
      if (!rows.length && usePinnedStore.getState().pinned.length)
        usePinnedStore.getState().setPinned([])
      const disabled = useSettingsStore.getState().disabled
      const context = currentLocation()
      const ratioKey = `${context.version}/${context.league}`
      if (
        !disabled.includes('equivalent-pricings') &&
        context.league &&
        (!ratioRequest ||
          ratioRequest.key !== ratioKey ||
          (ratioRequest.retryAfter !== undefined && Date.now() >= ratioRequest.retryAfter))
      ) {
        const request: NonNullable<typeof ratioRequest> = { key: ratioKey }
        ratioRequest = request
        // Pricing never delays copy, links, pinning, or other row enhancements.
        void getCurrencyRatios(client, context)
          .then((value) => {
            if (stopped || ratioRequest !== request) return
            request.value = value
            schedule()
          })
          .catch(() => {
            if (stopped || ratioRequest !== request) return
            request.retryAfter = Date.now() + 30_000
            clearTimeout(retryTimer)
            retryTimer = setTimeout(schedule, 30_000)
          })
      }
      const ratios = ratioRequest?.key === ratioKey ? ratioRequest.value : undefined
      recordBookmarkStats(rows, ratios)
      if (stopped) return
      if (disabled !== useSettingsStore.getState().disabled) {
        pending = true
        return
      }
      let needles: RegExp[] = []
      installEnhancer('Stat filter matching', [], () => {
        needles = statNeedles()
      })
      const similarGroup = createSimilarGroupState()
      for (const row of rows) {
        if (!row.isConnected) continue
        installEnhancer('Stat highlighting', [], () => {
          clearHighlightedStats(row)
          if (!disabled.includes('highlight-stat-filters')) highlightMatchingStats(row, needles)
        })
        if (!cleanups.has(row)) {
          const disposers: (() => void)[] = []
          cleanups.set(row, disposers)
          row.setAttribute('bt-enhanced', '')
          installEnhancer('Copy item', disposers, (_add, cleanup) =>
            cleanup(enhanceCopyItem(row, context.version))
          )
          installEnhancer('Pinning', disposers, (add) => addPinButton(row, add))
          if (!disabled.includes('item-reference-links'))
            installEnhancer('Item links', disposers, (add) =>
              addItemLinks(
                row,
                context.version,
                add,
                useResultsStore.getState().items.get(row.dataset.id ?? '')
              )
            )
          if (!disabled.includes('maximum-sockets') && context.version === '1')
            installEnhancer('Socket warning', disposers, (add) => addSocketWarning(row, add))
        }
        if (!disabled.includes('equivalent-pricings') && ratios && !pricedRows.has(row)) {
          installEnhancer('Equivalent pricing', cleanups.get(row)!, (add) =>
            addEquivalentPrices(row, ratios, add, context.version)
          )
          pricedRows.add(row)
        }
        if (!disabled.includes('regroup-similars'))
          installEnhancer('Similar grouping', [], () =>
            regroupSimilarRows(row, similarGroup, cleanups)
          )
      }
    } catch {
      reportIntegrationIssue('enhancers', 'Result processing failed')
    } finally {
      running = false
      if (pending) {
        pending = false
        schedule()
      }
    }
  }
  const unsubscribePage = subscribePageUpdates(({ mutations, contextChanged }) => {
    const newRows = resultRows().some((row) => !row.hasAttribute('bt-enhanced'))
    const changedSearch = mutations.some((mutation) => isSearchElement(mutation.target))
    const changedMods = mutations.some((mutation) => isModNode(mutation.target))
    if (newRows || changedSearch || changedMods || contextChanged || !hasResultRows()) schedule()
  }, 'Result enhancement updates')
  const unsubscribeItems = useResultsStore.subscribe((state, previous) => {
    if (useSettingsStore.getState().disabled.includes('item-reference-links')) return
    for (const [row, disposers] of cleanups) {
      const id = row.dataset.id ?? ''
      const item = state.items.get(id)
      if (!row.isConnected || !item || item === previous.items.get(id)) continue
      installEnhancer('Item links update', disposers, (add) => {
        row.querySelectorAll('.bt-item-links').forEach((node) => node.remove())
        addItemLinks(row, currentLocation().version, add, item)
      })
    }
  })
  const unsubscribeSettings = useSettingsStore.subscribe((state, old) => {
    if (state.disabled !== old.disabled) {
      clearEnhancements()
      void process()
    }
  })
  const unsubscribe = usePinnedStore.subscribe((state) => {
    for (const row of document.querySelectorAll<HTMLElement>('[bt-enhanced]')) {
      const pinned = state.pinned.some((item) => item.id === row.dataset.id)
      row.classList.toggle('bt-pinned', pinned)
      const button = row.querySelector('.bt-pin-button')
      if (button) button.textContent = pinned ? 'Unpin' : 'Pin'
    }
  })
  void process()
  return () => {
    stopped = true
    clearTimeout(retryTimer)
    clearTimeout(scheduled)
    unsubscribePage()
    unsubscribe()
    unsubscribeItems()
    unsubscribeSettings()
    style.remove()
    for (const row of document.querySelectorAll<HTMLElement>('[bt-enhanced]'))
      row.classList.remove('bt-pinned', 'bt-scroll-target')
    clearEnhancements()
  }
}
