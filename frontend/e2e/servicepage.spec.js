// The single-service page (/services/screen-repair): its words, search-engine tags, links and the 404 for an unknown one.
import { expect, test } from './fixtures.js'
import { settle } from './helpers.js'

test.describe('screen repair page', () => {
  test('has its own title, description, address and structured data', async ({ page }) => {
    await page.goto('/services/screen-repair')
    await settle(page)
    await expect(page).toHaveTitle('Phone Screen Repair Manchester | We Come to You | FixZeno')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Phone Screen Repair in Manchester')
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /^Cracked phone screen\? .* From £\d+, no fix no fee, 3-month warranty\.$/)
    // always the real address, whatever address the page is opened on
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.fixzeno.co.uk/services/screen-repair')
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', 'https://www.fixzeno.co.uk/services/screen-repair')
    const types = await page.locator('script[type="application/ld+json"][data-jsonld]').evaluateAll((els) => els.map((e) => JSON.parse(e.textContent)['@type']))
    expect(types.sort()).toEqual(['BreadcrumbList', 'FAQPage'])
    // the FAQ in the data is on the page
    await expect(page.getByRole('button', { name: 'How long does a screen repair take?' })).toBeVisible()
  })

  test('a trailing slash is the same page, and the structured data goes when you leave', async ({ page }) => {
    await page.goto('/services/screen-repair/')
    await settle(page)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.fixzeno.co.uk/services/screen-repair')
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Services' }).click()
    await expect(page).toHaveURL(/\/services$/)
    await expect(page.locator('script[data-jsonld]')).toHaveCount(0)
  })

  test('prices come from the price list and the buttons open the booking', async ({ page }) => {
    await page.goto('/services/screen-repair')
    await settle(page)
    await expect(page.getByRole('row', { name: /^Samsung/ })).toContainText('£69')
    await expect(page.getByRole('link', { name: 'prices page' })).toHaveAttribute('href', '/prices')
    await page.getByRole('link', { name: 'Book a screen repair' }).first().click()
    await expect(page).toHaveURL(/\/book\?issue=screen/)
  })

  test('a brand link starts a booking for that brand', async ({ page }) => {
    await page.goto('/services/screen-repair')
    await settle(page)
    await expect(page.getByRole('link', { name: 'Google Pixel', exact: true })).toHaveAttribute('href', /issue=screen.*brand=Google\+Pixel/)
  })

  test('is reached from the home card and from the screen detail on /services', async ({ page }) => {
    await page.goto('/')
    await settle(page)
    await page.getByRole('link', { name: /Screen replacement/ }).first().click()
    await expect(page).toHaveURL(/\/services\/screen-repair$/)
    await page.goto('/services#screen')
    await settle(page)
    await page.getByRole('link', { name: /Full screen repair guide/ }).click()
    await expect(page).toHaveURL(/\/services\/screen-repair$/)
  })

  test('/services cards still open their detail on /services', async ({ page }) => {
    await page.goto('/services')
    await settle(page)
    await page.getByRole('link', { name: /Screen replacement/ }).first().click()
    await expect(page).toHaveURL(/\/services#screen$/)
    await expect(page.getByTestId('repair-price')).toBeVisible()
  })

  test('an unknown service shows the normal not-found page', async ({ page }) => {
    await page.goto('/services/no-such-service')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found')
  })
})
