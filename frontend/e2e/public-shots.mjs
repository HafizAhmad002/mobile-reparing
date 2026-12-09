// Pictures of the public pages of an already running site (read only):
//   node e2e/public-shots.mjs before http://localhost:5173
import { chromium } from '@playwright/test'
import path from 'node:path'
import { PUBLIC } from './routes.js'
import { scrollThrough, settle, sidewaysScroll } from './helpers.js'

const [set = 'before', site = 'http://localhost:5173', only = ''] = process.argv.slice(2)
const SIZES = [['desktop', 1440, 900], ['tablet', 820, 1180], ['mobile', 390, 844]]
const browser = await chromium.launch({ channel: 'chrome' })
for (const [size, width, height] of SIZES) {
  const page = await browser.newPage({ viewport: { width, height }, locale: 'en-GB' })
  for (const [name, url] of PUBLIC.filter(([n]) => !only || only.split(',').includes(n))) {
    await page.goto(site + url)
    await settle(page)
    await scrollThrough(page)
    const over = await sidewaysScroll(page)
    if (over > 0) console.log('SIDEWAYS SCROLL', size, name, over)
    await page.screenshot({ path: path.resolve('..', 'docs', 'audit', 'screens', set, size, `${name}.jpg`), fullPage: true, type: 'jpeg', quality: 60 })
  }
  await page.close()
  console.log(size, 'done')
}
await browser.close()
