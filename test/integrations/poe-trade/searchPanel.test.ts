// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { liveSearchTitle, recommendTitle, searchedStats } from '../../../src/integrations/poe-trade/searchPanel'

afterEach(() => {
  document.body.innerHTML = ''
})

it('includes pseudo stat filters in result highlighting', () => {
  document.body.innerHTML =
    '<div class="search-advanced-pane"><div class="filter-group-body"><div class="filter"><div class="filter-title"><i class="mutate-type">pseudo</i><span>+# to Strength</span></div></div><div class="filter"><div class="filter-title"><i class="mutate-type">explicit</i><span>+# to maximum Life</span></div></div></div></div>'
  expect(searchedStats()).toEqual(['+# to strength', '+# to maximum life'])
})

it('reads the typed item name without a .search-panel ancestor', () => {
  document.body.innerHTML =
    '<div class="search-bar"><div class="search-left"><input value="Mageblood"></div></div>'
  expect(liveSearchTitle()).toBe('Mageblood')
  expect(recommendTitle()).toBe('Mageblood')
})

it('reads category and rarity, ignoring Any', () => {
  document.body.innerHTML =
    '<div class="search-advanced-items"><div class="filter-group"><div class="filter-property"><input value="Weapon"></div><div class="filter-property"><input value="Rare"></div></div></div>'
  expect(liveSearchTitle()).toBe('Weapon (Rare)')
  document.body.innerHTML =
    '<div class="search-advanced-items"><div class="filter-group"><div class="filter-property"><input value="Any"></div><div class="filter-property"><input value="Rare"></div></div></div>'
  expect(liveSearchTitle()).toBe('')
})

it('falls back to the selected stats when no item name or category is set', () => {
  document.body.innerHTML =
    '<div class="search-advanced-pane"><div class="filter-group-body"><div class="filter"><div class="filter-title"><i class="mutate-type">explicit</i><span>+# to Strength</span></div></div><div class="filter"><div class="filter-title"><i class="mutate-type">itemLevel</i><span>40</span></div></div></div></div>'
  expect(recommendTitle()).toBe('+# to strength · 40')
})

it('ignores ordinary field headings when collecting selected stat filters', () => {
  document.body.innerHTML =
    '<div class="search-advanced-pane"><div class="filter-group-body"><div class="filter"><div class="filter-title">Damage</div></div><div class="filter"><div class="filter-title">Strength</div></div><div class="filter"><div class="filter-title"><i class="mutate-type mutate-type-explicit">explicit</i> <span>+#% to Cold Resistance</span></div></div></div></div>'
  expect(searchedStats()).toEqual(['+#% to cold resistance'])
})
