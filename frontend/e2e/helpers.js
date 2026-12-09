import { expect } from '@playwright/test'
import { ADMIN, API } from './env.js'

// Wait until the page has its data and pictures
export async function settle(page) {
  await page.waitForLoadState('domcontentloaded')
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {})
  await page.evaluate(() => document.fonts.ready)
}

// Pictures further down load only when scrolled to, so scroll through before a full-page picture
export async function scrollThrough(page) {
  await page.evaluate(async () => {
    // "instant": the site scrolls smoothly, which would skip past pictures before they load
    const go = (top) => window.scrollTo({ top, behavior: 'instant' })
    for (let y = 0; y < document.body.scrollHeight; y += 600) { go(y); await new Promise((r) => setTimeout(r, 100)) }
    go(0)
  })
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 8_000 }).catch(() => {})
  await page.waitForTimeout(300)
}

export const sidewaysScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

// Page errors collected while a test runs
export function watchErrors(page) {
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e.message || e)))
  return errors
}

export async function openAdmin(page, tab, extra = '') {
  await page.goto(`/admin?tab=${tab}${extra}`)
  await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible({ timeout: 30_000 })
  await settle(page)
}

export async function adminToken(request) {
  const response = await request.post(`${API}/api/auth/login`, { data: ADMIN })
  return (await response.json()).token
}
export async function adminOrders(request) {
  const token = await adminToken(request)
  const response = await request.get(`${API}/api/admin/orders?count=100`, { headers: { Authorization: `Bearer ${token}` } })
  return (await response.json()).items
}
