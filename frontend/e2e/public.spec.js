// Every public page: it opens, has one main heading, no script errors, no broken pictures,
// no sideways scrolling, and passes the automatic accessibility checks (WCAG 2.2 AA rules).
import AxeBuilder from '@axe-core/playwright'
import { API } from './env.js'
import { expect, test } from './fixtures.js'
import { PUBLIC } from './routes.js'
import { scrollThrough, settle, sidewaysScroll, watchErrors } from './helpers.js'

const WIDTHS = [320, 360, 375, 390, 414, 430, 768, 820, 1024, 1280, 1440, 1536, 1920]
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

const brief = (violations) => violations.map((v) => `${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)

for (const [name, url] of PUBLIC) {
  test.describe(name, () => {
    test('opens cleanly', async ({ page }) => {
      const errors = watchErrors(page)
      await page.goto(url)
      await settle(page)
      await scrollThrough(page)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.getAttribute('src')))
      expect(broken, 'broken pictures').toEqual([])
      expect(errors, 'script errors').toEqual([])
    })

    test('no sideways scrolling at any width', async ({ page }) => {
      await page.goto(url)
      await settle(page)
      const bad = []
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 })
        const over = await sidewaysScroll(page)
        if (over > 0) bad.push(`${width}px: ${over}px too wide`)
      }
      // A phone held sideways
      await page.setViewportSize({ width: 844, height: 390 })
      if (await sidewaysScroll(page) > 0) bad.push('844x390 landscape')
      expect(bad).toEqual([])
    })

    for (const [size, width] of [['phone', 390], ['desktop', 1280]]) {
      test(`accessibility (${size})`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' }) // fades finished, so colours are final
        await page.setViewportSize({ width, height: 900 })
        await page.goto(url)
        await settle(page)
        await scrollThrough(page)
        const { violations } = await new AxeBuilder({ page }).withTags(TAGS).exclude('.leaflet-container').analyze()
        expect(brief(violations)).toEqual([])
      })
    }
  })
}

test('the email set by the admin shows in the footer as one button: icon and address, opening an email', async ({ page, request }) => {
  const real = await (await request.get(`${API}/api/settings`)).json()
  const mine = 'hello@fixzeno.example'
  await page.route(/\/api\/settings$/, (r) => r.fulfill({ json: { ...real, business: { ...real.business, email: mine } } }))
  await page.goto('/')
  const button = page.locator('footer').getByRole('link', { name: mine })
  await expect(button).toBeVisible()
  await expect(button).toHaveAttribute('href', `mailto:${mine}`)
  await expect(button.locator('svg')).toBeVisible()
})

test('footer: phone and WhatsApp show icon + number; Instagram and Facebook are icons only and open the page', async ({ page, request, context }) => {
  const real = await (await request.get(`${API}/api/settings`)).json()
  const business = { ...real.business, phone: '07700 900123', whatsapp: '+44 7700 900456', instagram: 'instagram.com/fixzeno', facebook: 'https://facebook.com/fixzeno' }
  await page.route(/\/api\/settings$/, (r) => r.fulfill({ json: { ...real, business } }))
  await page.goto('/')
  const footer = page.locator('footer')
  const call = footer.getByRole('link', { name: /Call us/ })
  await expect(call).toContainText('07700 900123')
  await expect(call).toHaveAttribute('href', 'tel:07700 900123')
  await expect(call.locator('svg')).toBeVisible()
  const wa = footer.getByRole('link', { name: /WhatsApp: / })
  await expect(wa).toContainText('07700 900456')
  await expect(wa).toHaveAttribute('href', 'https://wa.me/447700900456')
  await expect(wa.locator('svg')).toBeVisible()
  for (const [name, href] of [['Instagram', 'https://instagram.com/fixzeno'], ['Facebook', 'https://facebook.com/fixzeno']]) {
    const icon = footer.getByRole('link', { name: new RegExp(`^${name}`) })
    await expect(icon).toHaveAttribute('href', href) // typed without https:// still works
    await expect(icon).toHaveAttribute('target', '_blank')
    await expect(icon.locator('svg')).toBeVisible()
    expect((await icon.innerText()).trim()).toBe('') // an icon, no words
  }
  await footer.screenshot({ path: 'test-results/footer-contact.png' })
})
