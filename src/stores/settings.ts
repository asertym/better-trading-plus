import { preferences } from '../lib/preferences'
import { create } from 'zustand'

export const enhancerIds = [
  'equivalent-pricings',
  'highlight-stat-filters',
  'coloured-meta-tags',
  'item-reference-links',
  'unique-price-sparklines',
] as const
// Hidden and disabled by default: less useful in modern PoE.
// 'maximum-sockets',
// 'regroup-similars',
export const searchEnhancementIds = [
  'search-history',
  'merged-live-searches',
  'search-filter-shortcuts',
  'focus-item-search',
  'focus-stat-search',
  'default-search-filter-tilde',
] as const

// Bookmarks panel display options (not trade-site enhancers).
export const hideBookmarkPricesId = 'hide-bookmark-prices' as const

// Preserve opt-in defaults when introducing settings to existing installations.
function initializeOptIn(flag: string, feature: string) {
  if (preferences.getItem(flag)) return
  const saved = preferences.getItem('bt-disabled-settings')
  if (saved !== null)
    preferences.setItem(
      'bt-disabled-settings',
      [...new Set([...saved.split(',').filter(Boolean), feature])].join(',')
    )
  preferences.setItem(flag, 'true')
}

initializeOptIn('bt-unique-sparklines-initialized', 'unique-price-sparklines')
initializeOptIn('bt-live-merge-initialized', 'merged-live-searches')
initializeOptIn('bt-search-tilde-initialized', 'default-search-filter-tilde')

// Combine the separate stat/search tilde toggles into one. Remap saved state so the
// combined toggle stays on if either input previously had tilde autofill enabled.
export function migrateTildeSetting() {
  const saved = preferences.getItem('bt-disabled-settings')
  if (saved === null) return
  const disabled = saved.split(',').filter(Boolean)
  const statOn = !disabled.includes('default-stat-filter-tilde')
  const searchOn = !disabled.includes('default-search-filter-tilde')
  const next = disabled.filter((id) => id !== 'default-stat-filter-tilde')
  if (statOn || searchOn) {
    const i = next.indexOf('default-search-filter-tilde')
    if (i !== -1) next.splice(i, 1)
  }
  preferences.setItem('bt-disabled-settings', next.join(','))
}
migrateTildeSetting()

export type SearchEnhancementId = (typeof searchEnhancementIds)[number]

export const useSettingsStore = create<{
  disabled: string[]
  toggle: (id: string) => void
}>((set) => ({
  disabled: preferences.getItem('bt-disabled-settings')?.split(',').filter(Boolean) ?? [
    ...new Set([
      ...(preferences.getItem('bt-disabled-enhancers') ?? '').split(',').filter(Boolean),
      'unique-price-sparklines',
      'merged-live-searches',
      'maximum-sockets',
      'regroup-similars',
      'default-search-filter-tilde',
    ]),
  ],
  toggle: (id) =>
    set((state) => {
      const disabled = state.disabled.includes(id)
        ? state.disabled.filter((value) => value !== id)
        : [...state.disabled, id]
      preferences.setItem('bt-disabled-settings', disabled.join(','))
      return { disabled }
    }),
}))

// Settings are shared by trade tabs; live subscriptions must stop in every tab
// when their enhancer is disabled elsewhere.
if (typeof window !== 'undefined')
  window.addEventListener('storage', (event) => {
    if (event.key === 'bt-disabled-settings' && event.newValue !== null)
      useSettingsStore.setState({ disabled: event.newValue.split(',').filter(Boolean) })
  })
