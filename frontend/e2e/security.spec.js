// What a stranger must not be able to do. These talk to the test server directly.
import { API } from './env.js'
import { adminHeaders, expect, fakeMaps, lastFour, orders, test } from './fixtures.js'
import { openAdmin, watchErrors } from './helpers.js'

const ADMIN_PATHS = [
  '/admin/orders', '/admin/schedule', '/admin/customers', '/admin/customers/export.csv', '/admin/reports/summary',
  '/admin/reports/orders.csv', '/admin/settings', '/admin/accessories', '/admin/templates', '/admin/preferences',
  '/admin/notifications', '/admin/messages',
]

test('admin addresses refuse visitors and made-up tokens', async ({ request }) => {
  for (const path of ADMIN_PATHS) {
    expect((await request.get(`${API}/api${path}`)).status(), path).toBe(401)
    expect((await request.get(`${API}/api${path}`, { headers: { Authorization: 'Bearer made.up.token' } })).status(), path).toBe(401)
  }
  const [one] = await orders(request)
  expect((await request.delete(`${API}/api/admin/orders/${one.id}`)).status()).toBe(401)
  expect((await request.patch(`${API}/api/admin/orders/${one.id}`, { data: { price: 1 } })).status()).toBe(401)
})

test('one customer cannot open another customer’s order', async ({ request }) => {
  const list = await orders(request)
  const [mine, theirs] = list.filter((o) => o.customer.phone)
  const wrong = await request.get(`${API}/api/orders/${theirs.id}`, { headers: { 'X-Order-Phone': lastFour(mine) } })
  expect(wrong.status()).toBe(404)
  expect((await request.get(`${API}/api/orders/${theirs.id}`)).status()).toBe(401)
  expect(await wrong.text()).not.toContain(theirs.customer.name)
})

test('private details and admin notes are not sent to the customer', async ({ request }) => {
  const done = (await orders(request)).find((o) => o.status === 'completed')
  await request.patch(`${API}/api/admin/orders/${done.id}`, { headers: await adminHeaders(request), data: { adminNotes: 'SECRET-NOTE' } })
  const seen = await request.get(`${API}/api/orders/${done.id}`, { headers: { 'X-Order-Phone': lastFour(done) } })
  expect(await seen.text()).not.toContain('SECRET-NOTE')
  const reviews = await (await request.get(`${API}/api/reviews`)).text()
  for (const hidden of [done.customer.phone, done.customer.address, done.customer.email, 'Taylor']) expect(reviews).not.toContain(hidden)
})

test('database tricks in the login and lookup are refused', async ({ request }) => {
  const login = await request.post(`${API}/api/auth/login`, { data: { email: { $ne: null }, password: { $ne: null } } })
  expect(login.status()).toBe(422)
  const lookup = await request.post(`${API}/api/orders/lookup`, { data: { ref: { $ne: null }, phone: { $ne: null } } })
  expect(lookup.status()).toBe(422)
})

test('a file that only pretends to be a picture is refused', async ({ request }) => {
  const sent = await request.post(`${API}/api/contact`, { data: { name: 'Upload Test', contact: 'u@example.com', topic: 'Test', message: 'file test', website: '' } })
  const { id, uploadToken } = await sent.json()
  const fake = await request.post(`${API}/api/contact/${id}/attachments`, {
    headers: { 'X-Upload-Token': uploadToken },
    multipart: { file: { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('<script>alert(1)</script>') } },
  })
  expect([400, 415, 422]).toContain(fake.status())
})

test('typed markup is shown as text, never run', async ({ page, request }) => {
  const errors = watchErrors(page)
  let ran = false
  page.on('dialog', async (d) => { ran = true; await d.dismiss() })
  await request.post(`${API}/api/contact`, { data: { name: '<img src=x onerror=alert(1)>', contact: 'x@example.com', topic: 'Test', message: '<script>alert(2)</script>', website: '' } })
  await fakeMaps(page)
  await openAdmin(page, 'messages')
  await expect(page.getByText('<script>alert(2)</script>')).toBeVisible()
  expect(ran).toBe(false)
  expect(errors).toEqual([])
})

test('only the website’s own address may call the server from a browser', async ({ request }) => {
  const other = await request.fetch(`${API}/api/admin/orders`, { method: 'OPTIONS', headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'GET' } })
  expect(other.headers()['access-control-allow-origin']).toBeUndefined()
})

test('the server adds protective headers', async ({ request }) => {
  const headers = (await request.get(`${API}/api/settings`)).headers()
  expect(headers['x-content-type-options']).toBe('nosniff')
})

test('wrong guesses at a booking are limited', async ({ request }) => {
  const [one] = await orders(request)
  const statuses = []
  for (let i = 0; i < 12; i++) statuses.push((await request.post(`${API}/api/orders/lookup`, { data: { ref: one.id, phone: String(1000 + i) } })).status())
  expect(statuses).toContain(429)
})
