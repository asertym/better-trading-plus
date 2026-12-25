// Live item name / category typed in the search panel, before the site has
// re-encoded the URL slug. This is what the tab should show while searching,
// without a saved bookmark. Use the same selector as itemSearchText():
// requiring a .search-panel ancestor silently missed the name input.
export function liveSearchTitle() {
  const read = (selector: string) => document.querySelector<HTMLInputElement>(selector)?.value || ''
  const name = read('.search-bar .search-left input')
  if (name) return name
  const category = read(
    '.search-advanced-items .filter-group:nth-of-type(1) .filter-property:nth-of-type(1) input'
  )
  if (!category || category === 'Any') return ''
  const rarity = read(
    '.search-advanced-items .filter-group:nth-of-type(1) .filter-property:nth-of-type(2) input'
  )
  return category + (rarity && rarity !== 'Any' ? ` (${rarity})` : '')
}

export function recommendTitle() {
  return liveSearchTitle() || searchedStats().join(' · ')
}
export function searchedStats() {
  return [
    ...new Set(
      Array.from(
        document.querySelectorAll(
          '.search-advanced-pane .filter-group-body .filter:not(.disabled) .filter-title'
        ),
        (node) => {
          const type = node.querySelector('.mutate-type')?.textContent?.trim().toLowerCase()
          if (!type) return ''
          const value = (node.querySelector(':scope > span')?.textContent ?? node.textContent ?? '')
            .trim()
            .toLowerCase()
          return value
            .replace(/^\((?:pseudo|psuedo|enchant)\)\s*/, '')
            .replace(/^(?:pseudo|psuedo|enchant)\s+/, '')
        }
      ).filter(Boolean)
    ),
  ]
}

// Stable user-visible filter state; exclude extension decoration attributes.
export function statFilterState() {
  return JSON.stringify(
    Array.from(
      document.querySelectorAll<HTMLElement>('.search-advanced-pane .filter-group-body .filter')
    )
      .filter((filter) => filter.querySelector('.filter-title .mutate-type'))
      .map((filter) => [
        filter.querySelector('.filter-title')?.textContent?.trim(),
        filter.classList.contains('disabled'),
        Array.from(filter.querySelectorAll('input,select'), (input) =>
          input instanceof HTMLInputElement
            ? [input.value, input.checked]
            : (input as HTMLSelectElement).value
        ),
      ])
  )
}
