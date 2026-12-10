// Every admin screen: it opens, works at phone and desktop width, and passes the accessibility checks.
// Plus the everyday jobs: search, open an order, move it on, answer a message.
import AxeBuilder from '@axe-core/playwright'
import { API } from './env.js'
import { expect, orders, test } from './fixtures.js'
import { ADMIN_TABS } from './routes.js'
import { openAdmin, settle, sidewaysScroll, watchErrors } from './helpers.js'

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const brief = (violations) => violations.map((v) => `${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)

for (const tab of ADMIN_TABS) {
  test.describe(`admin ${tab}`, () => {
    test('opens cleanly at every width', async ({ page }) => {
      const errors = watchErrors(page)
      await openAdmin(page, tab)
      const bad = []
      for (const width of [320, 390, 768, 1024, 1280, 1920]) {
        await page.setViewportSize({ width, height: 900 })
        await page.waitForTimeout(150)
        const over = await sidewaysScroll(page)
        if (over > 0) bad.push(`${width}px: ${over}px too wide`)
      }
      expect(bad).toEqual([])
      expect(errors).toEqual([])
    })

    for (const [size, width] of [['phone', 390], ['desktop', 1280]]) {
      test(`accessibility (${size})`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.setViewportSize({ width, height: 900 })
        await openAdmin(page, tab)
        const { violations } = await new AxeBuilder({ page }).withTags(TAGS).exclude('.leaflet-container').analyze()
        expect(brief(violations)).toEqual([])
      })
    }
  })
}

test('open an order: details, accessibility, no errors', async ({ page, request }) => {
  const errors = watchErrors(page)
  const one = (await orders(request)).find((o) => o.status === 'repairing')
  await openAdmin(page, 'orders', `&open=${one.id}`)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(one.customer.name)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).exclude('.leaflet-container').analyze()
  expect(brief(violations)).toEqual([])
  expect(errors).toEqual([])
})

test('completing a repair: the discount comes off the price and cannot be bigger than it', async ({ page, request }) => {
  const one = (await orders(request)).find((o) => o.status === 'repairing')
  test.skip(!one, 'no repair in progress in the test data')
  await openAdmin(page, 'orders', `&open=${one.id}`)
  await page.getByRole('button', { name: 'Complete', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Price (£)').fill('90')
  await dialog.getByLabel('Discount (£, optional)').fill('10')
  await expect(dialog.getByText('Customer pays')).toContainText('£80.00')
  await dialog.getByLabel('Discount (£, optional)').fill('95')
  await dialog.getByRole('button', { name: 'Complete', exact: true }).click()
  await expect(dialog.getByText('The discount cannot be more than the price.')).toBeVisible()
  await dialog.getByRole('button', { name: 'Not yet' }).click() // nothing was saved
  expect((await orders(request)).find((o) => o.id === one.id).status).toBe('repairing')
})

test('the Schedule number counts new visits only, and goes away once the admin has looked', async ({ page, request }) => {
  const free = await (await request.get(`${API}/api/availability/earliest?lat=53.4167&lon=-2.2306`)).json()
  const book = (n, slot) => request.post(`${API}/api/orders/repairs`, { data: {
    customer: { name: `Badge ${n}`, phone: `07700 90041${n}`, email: `badge${n}@example.com`, address: '1 Badge Road', postcode: 'M20 6AG' },
    device: { kind: 'phone', brand: 'Apple', model: 'iPhone 12' }, issues: ['screen'], location: { lat: 53.4167, lon: -2.2306 },
    slot: { date: slot.date, start: slot.start },
  } })
  expect((await book(1, free[0])).status()).toBe(201)
  const menu = page.getByRole('navigation', { name: 'Admin sections' }).first()
  const schedule = menu.getByRole('button', { name: /^Schedule/ })
  await page.addInitScript(() => { if (!sessionStorage.getItem('badge-test')) { localStorage.removeItem('fixzeno.seenVisits'); sessionStorage.setItem('badge-test', '1') } })
  await openAdmin(page, 'overview')
  await expect(schedule).toContainText(/\d/) // a visit nobody has looked at yet
  await schedule.click()
  await expect(schedule).not.toContainText(/\d/) // opened: the number is gone
  await page.reload()
  await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible()
  await page.getByRole('button', { name: /^Overview/ }).first().click()
  await expect(schedule).not.toContainText(/\d/) // and stays gone
  // A new booking brings it back (1), until Schedule is opened again
  expect((await book(2, free[1] || free[0])).status()).toBeLessThan(500)
  await page.reload()
  await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible()
  await expect(schedule).toContainText('1')
  await schedule.click()
  await expect(schedule).not.toContainText(/\d/)
})

test('"View website" leaves the admin panel for the home page (desktop menu and phone bar)', async ({ page }) => {
  await openAdmin(page, 'overview')
  await page.getByRole('link', { name: /view website/i }).first().click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Admin sections' })).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 800 })
  await openAdmin(page, 'overview')
  await page.getByRole('link', { name: 'View website' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('navigation', { name: 'Admin sections' })).toHaveCount(0)
})

test('after "View website" the owner gets a Dashboard button back; ordinary visitors never do', async ({ page, browser }) => {
  await openAdmin(page, 'overview')
  await page.getByRole('link', { name: /view website/i }).first().click()
  await expect(page).toHaveURL(/\/$/)
  const back = page.getByRole('link', { name: 'Back to the admin dashboard' })
  await expect(back).toBeVisible()
  await expect(page.getByRole('banner').getByRole('link', { name: /track/i })).toHaveCount(0) // it takes the place of the track-order icon
  await page.goto('/prices') // still there while looking around
  await expect(back).toBeVisible()
  await back.click()
  await expect(page).toHaveURL(/\/admin/)
  await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible()
  const visitor = await (await browser.newContext()).newPage()
  await visitor.goto('/')
  await expect(visitor.getByRole('link', { name: 'Back to the admin dashboard' })).toHaveCount(0)
  await expect(visitor.getByRole('banner').getByRole('link', { name: /track/i })).toBeVisible()
  await visitor.close()
})

test('the numbers on the schedule can be clicked to see what they count', async ({ page }) => {
  await openAdmin(page, 'schedule')
  await page.getByRole('button', { name: /completed this week/i }).click()
  await expect(page).toHaveURL(/view=week/)
  await expect(page.getByRole('group', { name: 'Filter by status' }).getByRole('button', { name: 'Completed', pressed: true })).toBeVisible()
  await page.getByRole('button', { name: /free days in the next 7/i }).click()
  await expect(page.getByRole('group', { name: 'Filter by status' }).getByRole('button', { name: 'All', pressed: true })).toBeVisible()
  await page.getByRole('button', { name: /awaiting confirmation/i }).click()
  await expect(page).toHaveURL(/tab=orders&status=new/)
  await expect(page.getByRole('combobox', { name: /Filter by status/ })).toContainText(/new/i)
})

test('global search finds an order and opens it', async ({ page, request }) => {
  const [one] = await orders(request)
  await openAdmin(page, 'overview')
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog')
  await expect(search).toBeVisible()
  await search.locator('input').fill(one.id)
  await search.getByText(one.customer.name).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(one.customer.name)
})

test('confirm a new order', async ({ page, request }) => {
  const one = (await orders(request)).find((o) => o.status === 'new')
  test.skip(!one, 'no new order left in the test data')
  await openAdmin(page, 'orders', `&open=${one.id}`)
  await page.getByRole('button', { name: /confirm/i }).first().click()
  const dialog = page.getByRole('dialog')
  if (await dialog.isVisible().catch(() => false)) await dialog.getByRole('button', { name: /confirm|yes/i }).first().click()
  await expect.poll(async () => (await orders(request)).find((o) => o.id === one.id).status).toBe('confirmed')
})

test('the admin shows an error, not a blank page, when the server fails', async ({ page }) => {
  await page.route(/\/api\/admin\/orders/, (r) => r.fulfill({ status: 500, json: { detail: 'The database is not answering.' } }))
  await page.goto('/admin')
  await settle(page)
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('after logging out the admin screens need a password', async ({ page }) => {
  await openAdmin(page, 'overview')
  // On the owner's own computer the admin opens without a password; a live website refuses that
  await page.route(/\/api\/auth\/local-admin/, (r) => r.fulfill({ status: 403, json: { detail: 'Not allowed.' } }))
  await page.getByRole('button', { name: 'Log out' }).first().click()
  await expect(page.locator('input[type="password"]')).toBeVisible()
})

test('Messages has a Past customers tab with name, email and the service done', async ({ page }) => {
  await openAdmin(page, 'messages')
  await page.getByRole('tab', { name: /Past customers/ }).click()
  const card = page.getByRole('listitem').filter({ hasText: 'Sam Taylor' }).first()
  await expect(card).toContainText('sam@example.com')
  await expect(card).toContainText('iPhone 13')
  await expect(card.getByRole('link', { name: 'Email' })).toHaveAttribute('href', /^mailto:sam@example\.com/)
  // an order that is not finished yet is not listed
  await expect(page.getByText('Aisha Khan')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Search past customers' }).fill('zzzz')
  await expect(page.getByText(/Nobody matches/)).toBeVisible()
  const axe = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  expect(brief(axe.violations)).toEqual([])
})

test('a warranty claim shows on the Warranty page with what the customer wrote',async ({ page, request }) => {
  const done = (await orders(request)).find((o) => o.status === 'completed' && !o.warrantyOf)
  const sent = await request.post(`${API}/api/orders/${done.id}/warranty-claim`, {
    data: { text: 'The screen flickers again after a day' },
  })
  expect([201, 409]).toContain(sent.status()) // 409: a claim is already open from an earlier run
  await openAdmin(page, 'warranty')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Warranty claims')
  await expect(page.getByText('What the customer says').first()).toBeVisible()
  await expect(page.getByText(/screen flickers again/).first()).toBeVisible()
  await page.getByRole('button', { name: /Choose time/ }).first().click()
  await expect(page.getByRole('dialog').getByText(/warranty claim is accepted/)).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await openAdmin(page, 'customers')
  await expect(page.getByRole('combobox', { name: 'Tag' })).toHaveCount(0) // no tags any more
})
