export type SearchInputKind = 'item' | 'stat'

export function createSearchInputs() {
  const kinds = new WeakMap<HTMLInputElement, SearchInputKind>()
  const remember = (input: HTMLInputElement, placeholder = input.placeholder) => {
    if (!input.matches('input.multiselect__input')) return
    // PoE2's primary stat selector is "+ Add Stat Group" (per-group filters use
    // "+ Add Stat Filter"); match by prefix so placeholder variants still work.
    if (placeholder.startsWith('+ Add Stat')) kinds.set(input, 'stat')
    else if (placeholder.startsWith('Search Items')) kinds.set(input, 'item')
    else if (input.closest('.search-bar .search-left')) kinds.set(input, 'item')
    else if (input.closest('.filter-group-select, .filter-select-mutate'))
      kinds.set(input, 'stat')
  }
  const inputs = () =>
    Array.from(document.querySelectorAll<HTMLInputElement>('input.multiselect__input'))
  const refresh = () => inputs().forEach((input) => remember(input))
  return {
    remember,
    refresh,
    kind: (input: HTMLInputElement) => kinds.get(input),
    find: (kind: SearchInputKind) => {
      refresh()
      return inputs().find(
        (input) =>
          !input.disabled &&
          (kinds.get(input) === kind ||
            (kind === 'item' && Boolean(input.closest('.search-bar .search-left'))))
      )
    },
  }
}

export function itemSearchText() {
  return document.querySelector<HTMLInputElement>('.search-bar .search-left input')?.value ?? ''
}

export function placeSearchWarning(input: HTMLInputElement, warning: HTMLElement) {
  const parent = input.closest('.search-bar') ?? input.parentElement
  if (parent && warning.parentElement !== parent) parent.append(warning)
}
