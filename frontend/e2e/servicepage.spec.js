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

// All the service pages: each has its own words, address, structured data, booking link and related links.
const PAGES = [
  { slug: 'battery-replacement', title: 'Phone Battery Replacement Manchester | We Come to You | FixZeno', h1: 'Phone Battery Replacement in Manchester', issue: 'battery', card: 'Battery replacement', cta: 'Book a battery replacement', priced: /£45 – £85/ },
  { slug: 'charging-port-repair', title: 'Charging Port Repair Manchester | We Come to You | FixZeno', h1: 'Phone Charging Port Repair in Manchester', issue: 'charging-port', card: 'Charging port repair', cta: 'Book a charging port repair', priced: /£25 – £40/ },
  { slug: 'water-damage-repair', title: 'Water Damage Phone Repair Manchester | FixZeno', h1: 'Water Damaged Phone Repair in Manchester', issue: 'water-damage', card: 'Water damage repair', cta: 'Book a water damage repair', free: true },
  { slug: 'back-glass-replacement', title: 'Back Glass Replacement Manchester | We Come to You | FixZeno', h1: 'Phone Back Glass Replacement in Manchester', issue: 'back-glass', card: 'Back glass replacement', cta: 'Book a back glass replacement', priced: /£50 – £120/ },
  { slug: 'camera-repair', title: 'Phone Camera Repair Manchester | We Come to You | FixZeno', h1: 'Phone Camera Repair in Manchester', issue: 'camera', card: 'Camera repair', cta: 'Book a camera repair', priced: /£30 – £60/ },
]

for (const p of PAGES) {
  test.describe(p.slug, () => {
    test('has its own title, address, structured data, price and links', async ({ page }) => {
      await page.goto(`/services/${p.slug}`)
      await settle(page)
      await expect(page).toHaveTitle(p.title)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.h1)
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://www.fixzeno.co.uk/services/${p.slug}`)
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', `https://www.fixzeno.co.uk/services/${p.slug}`)
      const types = await page.locator('script[type="application/ld+json"][data-jsonld]').evaluateAll((els) => els.map((e) => JSON.parse(e.textContent)['@type']))
      expect(types.sort()).toEqual(['BreadcrumbList', 'FAQPage'])
      // the price comes from the price list; a repair with no listed price says "Free check" instead of a table
      if (p.free) {
        await expect(page.getByText('Free check', { exact: true })).toBeVisible()
        await expect(page.getByRole('table')).toHaveCount(0)
      } else {
        await expect(page.getByRole('table')).toContainText(p.priced)
      }
      // the photo has a description, and the booking button opens the right repair
      await expect(page.locator('main img[alt]:not([alt=""])').first()).toBeVisible()
      await page.getByRole('link', { name: p.cta }).first().click()
      await expect(page).toHaveURL(new RegExp(`/book\\?issue=${p.issue}`))
    })

    test('links to related repairs, and is reached from the home card and the /services detail', async ({ page }) => {
      await page.goto(`/services/${p.slug}`)
      await settle(page)
      await expect(page.getByRole('heading', { name: 'Related repairs' })).toBeVisible()
      await expect(page.locator('main a[href="/services/screen-repair"]').first()).toBeVisible()
      await page.goto('/')
      await settle(page)
      await page.getByRole('link', { name: new RegExp(p.card, 'i') }).first().click()
      await expect(page).toHaveURL(new RegExp(`/services/${p.slug}$`))
      await page.goto(`/services#${p.issue}`)
      await settle(page)
      await page.getByRole('link', { name: /Full .* guide/ }).click()
      await expect(page).toHaveURL(new RegExp(`/services/${p.slug}$`))
    })
  })
}
