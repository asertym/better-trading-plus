import { applyFilterText, applyCustomFilter, clearSearch } from '../integrations/poe-trade/search'
import { currentLocation } from '../integrations/poe-trade/location'
import {
  shortcutChoices,
  shortcutDefinitions,
  normalizeFilterTitle,
  resolveShortcutTitle,
} from './searchShortcutDefinitions'

function applyShortcut(key: string, value: string, warn: (message: string) => void) {
  const definition = shortcutDefinitions.find(
    ({ keys, title }) =>
      keys.some((alias) => alias === key) ||
      normalizeFilterTitle(resolveShortcutTitle(title, currentLocation().version)) === key
  )
  const argument = Object.hasOwn(shortcutChoices, value) ? shortcutChoices[value] : value
  const result = definition
    ? applyFilterText(definition.filter, argument)
    : applyCustomFilter(key, argument)
  for (const failure of result.failures)
    if (failure.reason !== 'invalid')
      warn(`${failure.message} The shortcut was kept in your search.`)
  return result.ok
}

// A shortcut token: an optional '~' prefix, a key, and its argument.
interface ShortcutToken {
  prefix: '~' | ''
  key: string
  argument: string
  start: number
  end: number
  /** True when a space follows the argument, i.e. the user paused after it. */
  paused: boolean
}

// Tokens begin at the start of the input or after whitespace, so a token typed
// mid-word is left alone. Full form: key;argument / key:argument. Short form:
// il40 / ilvl30-90 with no separator.
function findShortcutTokens(original: string): ShortcutToken[] {
  const tokens: ShortcutToken[] = []
  for (let i = 0; i < original.length; ) {
    if (i > 0 && !/\s/.test(original[i - 1])) {
      i++
      continue
    }
    let j = i
    const prefix = original[j] === '~' ? ('~' as const) : ('' as const)
    if (prefix) j++
    const full = /^([a-z][a-z0-9]*)([:;])(\S+)/i.exec(original.slice(j))
    if (full) {
      // The trailing space pauses the token, so it is consumed with the token.
      const paused = j + full[0].length < original.length
      let end = j + full[0].length
      while (end < original.length && /\s/.test(original[end])) end++
      tokens.push({ prefix, key: full[1], argument: full[3], start: i, end, paused })
      i = end
      continue
    }
    const short = /^(ilvl|il)(\d+(?:-\d*)?)/i.exec(original.slice(j))
    if (short) {
      const paused = j + short[0].length < original.length
      let end = j + short[0].length
      while (end < original.length && /\s/.test(original[end])) end++
      tokens.push({ prefix, key: short[1], argument: short[2], start: i, end, paused })
      i = end
      continue
    }
    i++
  }
  return tokens
}

// Consume only completed tokens, leaving unknown or invalid shortcuts available to edit.
export function consumeSearchShortcuts(
  input: HTMLInputElement,
  onWarnings?: (messages: string[]) => void,
  complete = false
) {
  const warnings = new Set<string>()
  const original = input.value
  // Reset commands take precedence over filter-setting tokens in the same input.
  const reset = complete
    ? /(?:^|\s)~?[:;](?:clear|rmrf)(?=\s|$)/i
    : /(?:^|\s)~?[:;](?:clear|rmrf)(?=\s)/i
  if (reset.test(original)) {
    if (!clearSearch()) {
      onWarnings?.(['The Clear button is unavailable. The shortcut was kept in your search.'])
      return false
    }
    input.value = ''
    onWarnings?.([])
    return true
  }
  const start = input.selectionStart ?? original.length
  const end = input.selectionEnd ?? start
  let removedBeforeStart = 0
  let removedBeforeEnd = 0
  const consumed: ShortcutToken[] = []
  for (const token of findShortcutTokens(original)) {
    // Only consume a shortcut once the user pauses with a space, so partial tokens stay editable.
    if (!complete && !token.paused) continue
    if (
      !applyShortcut(
        token.key.toLowerCase(),
        token.argument.toLowerCase(),
        (message) => warnings.add(message)
      )
    )
      continue
    const removed = token.end - token.start - token.prefix.length
    removedBeforeStart += Math.max(0, Math.min(removed, start - token.start - token.prefix.length))
    removedBeforeEnd += Math.max(0, Math.min(removed, end - token.start - token.prefix.length))
    consumed.push(token)
  }
  onWarnings?.([...warnings])
  let value = ''
  let cursor = 0
  for (const token of consumed) {
    value += original.slice(cursor, token.start) + token.prefix
    cursor = token.end
  }
  value += original.slice(cursor)
  if (value === original) return false
  input.value = value === '~' ? '' : value
  input.setSelectionRange(
    Math.min(input.value.length, start - removedBeforeStart),
    Math.min(input.value.length, end - removedBeforeEnd)
  )
  return true
}
