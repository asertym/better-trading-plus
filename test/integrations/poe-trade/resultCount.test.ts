// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { resultCount } from '../../../src/integrations/poe-trade/results'

afterEach(() => {
  document.body.innerHTML = ''
})
const setHeader = (text: string, loadMore = false) => {
  document.body.innerHTML = `
    <div class="results"><div class="row-total">${text}</div></div>
    <div class="resultset">
      ${loadMore ? '<button class="load-more-btn">Load more</button>' : ''}
      ${'<div class="row" data-id="1"></div>'.repeat(3)}
    </div>`
}

it('reads the exact matched total from the header', () => {
  setHeader('Showing 100 results (523 matched)')
  expect(resultCount()).toEqual({ count: 523, exact: true })
})
it('reads a full result set as exact', () => {
  setHeader('Showing 32 results')
  expect(resultCount()).toEqual({ count: 32, exact: true })
})
it('reports zero for no results', () => {
  setHeader('No results found')
  expect(resultCount()).toEqual({ count: 0, exact: true })
})
it('falls back to the loaded rows, inexact when more can be loaded', () => {
  setHeader('', true)
  expect(resultCount()).toEqual({ count: 3, exact: false })
  document.body.innerHTML = `<div class="resultset">${'<div class="row" data-id="1"></div>'.repeat(3)}</div>`
  expect(resultCount()).toEqual({ count: 3, exact: true })
})
it('returns undefined with no header and no rows', () => {
  document.body.innerHTML = ''
  expect(resultCount()).toBeUndefined()
})
