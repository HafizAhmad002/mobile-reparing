// The public Repair Tips pages read the owner's posts from the database.
import { API } from './env.js'
import { expect, test } from './fixtures.js'
import { adminToken, settle } from './helpers.js'

const withToken = async (request) => ({ Authorization: `Bearer ${await adminToken(request)}` })

async function makePost(request, body, publish = true) {
  const headers = await withToken(request)
  const made = await (await request.post(`${API}/api/admin/blog`, { headers, data: { metaDescription: 'A test post.', ...body } })).json()
  if (publish) await request.patch(`${API}/api/admin/blog/${made.id}`, { headers, data: { status: 'published' } })
  return made
}
const removePost = async (request, id) => request.delete(`${API}/api/admin/blog/${id}`, { headers: await withToken(request) })

test('the blog lists the published posts and filters them', async ({ page }) => {
  await page.goto('/blog')
  await expect(page.getByRole('heading', { level: 1, name: 'Keep your phone healthy' })).toBeVisible()
  await settle(page)
  const cards = page.locator('main a[href^="/blog/"]')
  await expect(cards).toHaveCount(5)
  await page.getByRole('group', { name: 'Filter articles' }).getByRole('button', { name: 'Battery' }).click()
  await expect(cards).toHaveCount(1)
  await expect(cards.first()).toContainText('Battery')
  await page.getByRole('button', { name: 'All', exact: true }).click()
  await expect(cards).toHaveCount(5)
})

test('a post opens with its text, its related repair and the website’s own address', async ({ page }) => {
  await page.goto('/blog')
  await page.locator('main a[href="/blog/battery-signs"]').first().click()
  await expect(page).toHaveURL(/\/blog\/battery-signs$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('article p').first()).toBeVisible()
  await expect(page.locator('article a[href="/services/battery-replacement"]')).toContainText('Battery Replacement')
  await expect(page.locator('article').getByRole('link', { name: 'Book a repair' })).toBeVisible()
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.fixzeno.co.uk/blog/battery-signs')
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', 'https://www.fixzeno.co.uk/blog/battery-signs')
  await expect(page).toHaveTitle(/ — FixZeno$/)
  await expect(page.getByRole('heading', { name: 'More tips' })).toBeVisible()
})

test('an unknown or draft post is "Page not found"', async ({ page, request }) => {
  const draft = await makePost(request, { title: 'Still a draft', body: 'Not ready.' }, false)
  for (const slug of ['no-such-post', draft.slug]) {
    await page.goto(`/blog/${slug}`)
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  }
  await page.goto('/blog')
  await expect(page.getByText('Still a draft')).toHaveCount(0)
  await removePost(request, draft.id)
})

test('a new post shows at once, scripts in it do nothing, and an old address leads to the new one', async ({ page, request }) => {
  const made = await makePost(request, { title: 'E2E public post', category: 'Tips', body: 'Hello <script>window.hacked = 1</script> **world**\n\n<img src=x onerror="window.hacked = 2">' })
  await page.goto('/blog')
  await expect(page.locator(`main a[href="/blog/${made.slug}"]`)).toBeVisible()
  await page.goto(`/blog/${made.slug}`)
  await expect(page.locator('article strong')).toHaveText('world')
  expect(await page.evaluate(() => window.hacked)).toBeUndefined()
  await expect(page.locator('article img')).toHaveCount(0)

  await request.patch(`${API}/api/admin/blog/${made.id}`, { headers: await withToken(request), data: { slug: 'e2e-public-post-moved' } })
  await page.goto(`/blog/${made.slug}`)
  await expect(page).toHaveURL(/\/blog\/e2e-public-post-moved$/)
  await expect(page.getByRole('heading', { level: 1, name: 'E2E public post' })).toBeVisible()
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.fixzeno.co.uk/blog/e2e-public-post-moved')
  await removePost(request, made.id)
  await page.goto('/blog/e2e-public-post-moved')
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
})
