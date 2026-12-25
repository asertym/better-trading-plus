// Browser smoke check: launches Playwright Chromium, loads the built
// extension via CDP Extensions.loadUnpacked, and reports whether the
// panel host appears on the PoE2 exchange page. Headless may hit a
// Cloudflare challenge or OAuth redirect, so the page check is
// diagnostic only — failure to load the extension is the hard failure.
// Usage: pnpm run build && pnpm run test:browser
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

const outDir = join(process.cwd(), '.output/chrome-mv3-dev')
if (!existsSync(join(outDir, 'manifest.json'))) {
  console.error(`No dev build at ${outDir}. Run "pnpm run build" first.`)
  process.exit(1)
}

// Headless shell lacks Extensions.loadUnpacked; use headed full Chromium
// with a browser-level CDP session (page-level sessions can't load it).
const browser = await chromium.launch({ headless: false })
const cdp = await browser.newBrowserCDPSession()
const page = await browser.newPage()
const load = await cdp.send('Extensions.loadUnpacked', { path: outDir })
console.log('loadUnpacked:', JSON.stringify(load))
if (!load.id) {
  await browser.close()
  process.exit(1)
}

await page.goto(
  'https://pathofexile2.com/trade/exchange/poe2/Conquerors%20of%20Wraeclast/',
  { waitUntil: 'domcontentloaded', timeout: 30000 }
)
await page.waitForTimeout(15000)
console.log('url:', await page.evaluate('location.href'))
console.log('#trade:', await page.evaluate('!!document.querySelector("#trade")'))
console.log('.trade__main:', await page.evaluate('!!document.querySelector(".trade__main")'))
console.log(
  'panel host:',
  await page.evaluate('!!document.querySelector("better-trading-plus")')
)
await browser.close()
