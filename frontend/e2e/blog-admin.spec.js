// The owner writes a blog post in Admin → Blog: toolbar, live preview, picture, publish, new address, delete.
import AxeBuilder from '@axe-core/playwright'
import { API } from './env.js'
import { expect, test } from './fixtures.js'
import { adminToken, openAdmin, sidewaysScroll, watchErrors } from './helpers.js'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64')
const TITLE = 'E2E: wet phone tips?'
const SLUG = 'e2e-wet-phone-tips'

// Takes away posts this test made, also when an earlier run stopped half way (the test database keeps them)
async function removeLeftovers(request) {
  const headers = { Authorization: `Bearer ${await adminToken(request)}` }
  const posts = await (await request.get(`${API}/api/admin/blog`, { headers })).json()
  for (const post of posts.filter((p) => p.title === TITLE)) await request.delete(`${API}/api/admin/blog/${post.id}`, { headers })
}

test('write, preview, publish, move and delete a post', async ({ page, request }) => {
  test.setTimeout(120_000)
  await removeLeftovers(request)
  const row = () => page.getByTestId('blog-list').locator('li', { hasText: TITLE })
  const errors = watchErrors(page)
  await openAdmin(page, 'blog')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Blog')
  await page.getByRole('button', { name: 'New post' }).click()

  // The web address follows the title until it is typed over
  await page.getByLabel('Title', { exact: true }).fill(TITLE)
  await expect(page.getByLabel('Web address')).toHaveValue(SLUG)
  await expect(page.getByText(`fixzeno.co.uk/blog/${SLUG}`)).toBeVisible()

  // The toolbar, and the live preview next to it (made by the server)
  const text = page.getByLabel('Article (Markdown)')
  const preview = page.getByTestId('live-preview')
  await text.fill('Switch it off')
  await text.selectText()
  await page.getByRole('button', { name: 'Bold' }).click()
  await expect(text).toHaveValue('**Switch it off**')
  await expect(preview.locator('strong')).toHaveText('Switch it off')

  await text.press('Control+End')
  await text.pressSequentially('\n\nWhat to do')
  await page.getByRole('button', { name: 'Heading' }).click()
  await expect(text).toHaveValue(/\n## What to do$/)
  await expect(preview.locator('h2')).toHaveText('What to do')

  await text.press('Control+End')
  await text.pressSequentially('\n\nDry it')
  await page.getByRole('button', { name: 'Bullet list' }).click()
  await expect(preview.locator('li')).toHaveText('Dry it')

  await text.press('Control+End')
  await text.pressSequentially('\n\nSee ')
  await page.getByRole('button', { name: 'Link' }).click()
  await expect(text).toHaveValue(/See \[link text\]\(https:\/\/\)$/)
  await text.pressSequentially('/services/water-damage-repair')
  await expect(preview.locator('a')).toHaveAttribute('href', '/services/water-damage-repair')

  // A script pasted in is not shown
  await text.press('Control+End')
  await text.pressSequentially('\n\n<script>window.hacked = 1</script> <b onclick="x()">safe</b>')
  await expect(preview.getByText('safe')).toBeVisible()
  await expect(preview.locator('script, [onclick]')).toHaveCount(0)

  // Publishing needs a meta description, and a picture needs a description
  const publish = page.getByRole('button', { name: 'Publish', exact: true })
  await expect(publish).toBeDisabled()
  await expect(page.getByText('Add a meta description (for Google) before publishing.')).toBeVisible()
  await page.getByLabel('Meta description').fill('What to do in the first ten minutes if your phone gets wet.')
  await expect(page.getByLabel('Meta description')).toHaveAttribute('maxlength', '160')
  await expect(page.getByText('59 / 160')).toBeVisible()
  await expect(publish).toBeEnabled()

  await page.locator('input[type=file]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: PNG })
  await expect(page.locator('img[src*="/files/"]').first()).toBeVisible()
  await expect(publish).toBeDisabled()
  await expect(page.getByText(/Describe the picture \(alt text\)\. It helps/)).toBeVisible()
  await page.getByLabel(/Describe the picture/).fill('A phone drying in a bowl of rice')
  await page.getByLabel('Related service page').click()
  await page.getByRole('option', { name: 'Water Damage Repair' }).click()

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.evaluate(() => window.scrollTo(0, 0)) // the top bar would cover the first button
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])

  // The whole article in a window
  await page.getByRole('button', { name: 'Preview' }).first().click()
  await expect(page.getByRole('dialog').getByRole('heading', { name: TITLE })).toBeVisible()
  await page.keyboard.press('Escape')

  // Still hidden from visitors until it is published
  await page.getByRole('button', { name: 'Save draft' }).click()
  await expect(page.getByText('Edit post')).toBeVisible()
  expect((await request.get(`${API}/api/blog/${SLUG}`)).status()).toBe(404)
  await page.getByRole('button', { name: 'Publish', exact: true }).click()
  await expect(page.getByTestId('blog-list')).toContainText(TITLE)
  await expect(page.getByTestId('blog-list')).toContainText('Published')

  const live = await (await request.get(`${API}/api/blog/${SLUG}`)).json()
  expect(live).toMatchObject({ title: TITLE, relatedService: 'water-damage-repair', imageAlt: 'A phone drying in a bowl of rice' })
  expect(live.image).toMatch(/\/files\/[0-9a-f]{48}\.webp$/)
  expect(live.bodyHtml).not.toMatch(/<script|onclick/)
  expect((await request.get(live.image)).headers()['content-type']).toBe('image/webp')

  // A new web address: the old one sends visitors on (301)
  await row().getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Web address').fill('e2e-wet-phone-new')
  await expect(page.getByText('The old address will send visitors to the new one.')).toBeVisible()
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByTestId('blog-list')).toContainText('/blog/e2e-wet-phone-new')
  const moved = await request.get(`${API}/api/blog/${SLUG}`, { maxRedirects: 0 })
  expect(moved.status()).toBe(301)
  expect(moved.headers().location).toBe('/api/blog/e2e-wet-phone-new')

  // Back to a draft, then delete (asks first)
  await row().getByRole('button', { name: 'Unpublish' }).click()
  await expect(row()).toContainText('Draft')
  expect((await request.get(`${API}/api/blog/e2e-wet-phone-new`)).status()).toBe(404)
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.getByRole('button', { name: `Delete ${TITLE}` }).click()
  await expect(page.getByTestId('blog-list')).toContainText(TITLE)
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: `Delete ${TITLE}` }).click()
  await expect(row()).toHaveCount(0)
  expect(errors).toEqual([])
  await removeLeftovers(request)
})

test('the editor fits every screen width', async ({ page }) => {
  const errors = watchErrors(page)
  await openAdmin(page, 'blog', '&post=new')
  await page.getByLabel('Article (Markdown)').fill('Some text **bold**')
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
