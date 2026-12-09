// Pictures of every screen at desktop, tablet and phone sizes: SHOTS=before npx playwright test screens
import { test } from '@playwright/test'
import path from 'node:path'
import { ADMIN_TABS, PUBLIC } from './routes.js'
import { adminOrders, openAdmin, scrollThrough, settle } from './helpers.js'

const SET = process.env.SHOTS
const SIZES = [['desktop', 1440, 900], ['tablet', 820, 1180], ['mobile', 390, 844]]
const file = (size, name) => path.resolve('..', 'docs', 'audit', 'screens', SET, size, `${name}.jpg`)

test.describe('screen pictures', () => {
  test.skip(!SET, 'Set SHOTS=before or SHOTS=after to take pictures')

  for (const [size, width, height] of SIZES) {
    test(`public ${size}`, async ({ page, request }) => {
      test.setTimeout(240_000)
      await page.setViewportSize({ width, height })
      const orders = await adminOrders(request)
      const done = orders.find((o) => o.status === 'completed')
      const phone = done.customer.phone.replace(/\D/g, '').slice(-4)
      const more = [['track-completed', `/track/${done.id}?p=${phone}`], ['receipt', `/receipt/${done.id}?p=${phone}`]]
      for (const [name, url] of [...PUBLIC, ...more]) {
        await page.goto(url)
        await settle(page)
        await scrollThrough(page)
        await page.screenshot({ path: file(size, name), fullPage: true, type: 'jpeg', quality: 60 })
      }
    })
    test(`admin ${size}`, async ({ page, request }) => {
      test.setTimeout(240_000)
      await page.setViewportSize({ width, height })
      const orders = await adminOrders(request)
      const one = orders.find((o) => o.status === 'repairing') || orders[0]
      for (const tab of ADMIN_TABS) {
        await openAdmin(page, tab)
        await page.screenshot({ path: file(size, `admin-${tab}`), fullPage: true, type: 'jpeg', quality: 60 })
      }
      await openAdmin(page, 'orders', `&open=${one.id}`)
      await page.screenshot({ path: file(size, 'admin-order'), fullPage: true, type: 'jpeg', quality: 60 })
    })
  }
})
