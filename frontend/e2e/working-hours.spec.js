// The owner can run the day from midnight to midnight: Admin → Settings → Hours → "Open 24 hours".
import { API } from './env.js'
import { expect, test } from './fixtures.js'
import { adminToken, openAdmin, watchErrors } from './helpers.js'

test('open 24 hours: switch on, save, the website shows it, switch off again', async ({ page, request }) => {
  test.setTimeout(120_000)
  const headers = { Authorization: `Bearer ${await adminToken(request)}` }
  const start = await (await request.get(`${API}/api/admin/settings`, { headers })).json()
  const before = start.schedule
  const errors = watchErrors(page)
  try {
    await openAdmin(page, 'settings')
    const toggle = page.getByRole('button', { name: 'Open 24 hours' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('12:00am (midnight)')).toBeVisible() // the end of the day is midnight
    await page.getByRole('button', { name: 'Save settings' }).click()
    await expect(page.getByText('Saved. The website now uses these settings.')).toBeVisible()

    const saved = (await (await request.get(`${API}/api/settings`)).json()).schedule
    expect([saved.dayStart, saved.dayEnd]).toEqual(['00:00', '24:00'])
    // the opening hours the website shows (top bar, footer, Contact page) say it too
    const shown = (await (await request.get(`${API}/api/settings`)).json()).business.hours
    expect(shown).toMatch(/open 24 hours/i)
    await page.goto('/contact')
    await expect(page.getByText(/open 24 hours/i).first()).toBeVisible()

    // and back to the owner's own hours
    await openAdmin(page, 'settings')
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await page.getByRole('button', { name: 'Save settings' }).click()
    await expect(page.getByText('Saved. The website now uses these settings.')).toBeVisible()
    const back = (await (await request.get(`${API}/api/settings`)).json()).schedule
    expect(back.dayEnd).not.toBe('24:00')
    // the website no longer says "open 24 hours"
    expect((await (await request.get(`${API}/api/settings`)).json()).business.hours).not.toMatch(/open 24 hours/i)
    expect(errors).toEqual([])
  } finally {
    await request.put(`${API}/api/admin/settings`, { headers, data: { schedule: before, business: start.business } })
  }
})
