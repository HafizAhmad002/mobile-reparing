// What customers do: book, track, change or cancel, review, buy accessories, send a message.
// Plus the unhappy paths: wrong input, outside the area, server down, double clicks.
import { ADMIN, ADMIN_SITE, API } from './env.js'
import { DIDSBURY, adminHeaders, expect, orders, test } from './fixtures.js'
import { openAdmin, settle, sidewaysScroll, watchErrors } from './helpers.js'

const BOOK = '/book?kind=phone&brand=Apple&model=iPhone+13&issue=screen'

async function toDetails(page) {
  await page.goto(BOOK)
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByRole('heading', { name: 'Where and when?' })).toBeVisible()
}
async function fillDetails(page, { name = 'Pat Brown', phone = '07700 900200', email = 'pat@example.com', postcode = 'M20 6AG' } = {}) {
  await page.getByLabel('Full name').fill(name)
  await page.getByLabel('Phone number').fill(phone)
  await page.getByLabel('Email').fill(email)
  await page.getByRole('combobox', { name: /Address we should visit/ }).fill('8 Barlow Moor Road')
  await page.getByLabel('Postcode (optional)').fill(postcode)
  await page.getByLabel('Full name').click() // closes the address suggestions
}

// A Photon answer for one address
const found = (title, p) => ({ features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { osm_type: 'W', osm_id: p.lat * 1000, name: title, street: title, city: p.town, postcode: p.postcode, countrycode: 'GB' } }] })

test.describe('check any address on the map', () => {
  for (const [path, label] of [['/', 'home'], ['/areas', 'areas']]) {
    test(`${label}: an address inside the area gets a green message, one outside a red message`, async ({ page }) => {
      await page.route(/photon\.komoot\.io\/api/, (r) => {
        const leeds = decodeURIComponent(r.request().url()).toLowerCase().includes('leeds')
        return r.fulfill({ json: leeds ? found('Leeds Road', { lat: 53.7997, lon: -1.5492, town: 'Leeds', postcode: 'LS1 4AP' }) : found('Barlow Moor Road', { ...DIDSBURY, town: 'Manchester', postcode: 'M20 6AG' }) })
      })
      await page.goto(path)
      const box = page.getByRole('combobox', { name: /Check any address/ })
      await box.scrollIntoViewIfNeeded()
      await box.fill('Barlow Moor')
      await page.getByRole('option', { name: /Barlow Moor Road/ }).click()
      const message = page.locator('[aria-live="polite"]', { hasText: 'we come to' })
      await expect(message).toContainText('Yes, we come to Barlow Moor Road, Manchester')
      await expect(message.getByRole('link', { name: 'Book a visit' })).toBeVisible()
      await expect(message).toHaveClass(/./) // the message is the green one
      await expect(message.locator('p')).toHaveClass(/text-success/)
      await box.fill('Leeds Road')
      await page.getByRole('option', { name: /Leeds Road/ }).click()
      await expect(page.locator('[aria-live="polite"] p.text-danger')).toContainText('we don’t cover Leeds Road yet')
      await expect(page.getByRole('link', { name: 'Book a visit' })).toHaveCount(0)
    })
  }

  test('areas: the typed address names the Book button; outside the area it is red and cannot be pressed', async ({ page }) => {
    await page.route(/photon\.komoot\.io\/api/, (r) => {
      const leeds = decodeURIComponent(r.request().url()).toLowerCase().includes('leeds')
      return r.fulfill({ json: leeds ? found('Leeds Road', { lat: 53.7997, lon: -1.5492, town: 'Leeds', postcode: 'LS1 4AP' }) : found('Barlow Moor Road', { ...DIDSBURY, town: 'Manchester', postcode: 'M20 6AG' }) })
    })
    await page.goto('/areas')
    await page.getByRole('list', { name: 'Areas' }).getByRole('button', { name: 'Stockport' }).click()
    await expect(page.getByRole('link', { name: 'Book in Stockport' })).toBeVisible()
    const box = page.getByRole('combobox', { name: /Check any address/ })
    await box.fill('Leeds Road')
    await page.getByRole('option', { name: /Leeds Road/ }).click()
    await expect(page.getByRole('button', { name: 'Book in Leeds Road' })).toBeDisabled()
    await expect(page.getByText('Outside our area. We only cover Manchester.')).toBeVisible()
    await box.fill('Barlow Moor')
    await page.getByRole('option', { name: /Barlow Moor Road/ }).click()
    await expect(page.getByRole('link', { name: 'Book in Barlow Moor Road' })).toBeVisible()
    // Choosing an area again empties the box
    await page.getByRole('list', { name: 'Areas' }).getByRole('button', { name: 'Sale' }).click()
    await expect(box).toHaveValue('')
    await expect(page.getByRole('link', { name: 'Book in Sale' })).toBeVisible()
  })

  test('an address in another country is found too, and gets the red "not yet" message', async ({ page }) => {
    let asked = ''
    await page.route(/photon\.komoot\.io\/api/, (r) => {
      asked = decodeURIComponent(r.request().url())
      return r.fulfill({ json: { features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [2.3522, 48.8566] }, properties: { osm_type: 'W', osm_id: 1, name: 'Rue de Rivoli', street: 'Rue de Rivoli', city: 'Paris', country: 'France', countrycode: 'FR', postcode: '75001' } }] } })
    })
    await page.goto('/areas')
    const box = page.getByRole('combobox', { name: /Check any address/ })
    await box.scrollIntoViewIfNeeded()
    await box.fill('Rue de Rivoli Paris')
    await page.getByRole('option', { name: /Rue de Rivoli/ }).click()
    expect(asked).not.toContain('bbox') // not limited to the UK
    await expect(page.locator('[aria-live="polite"] p.text-danger')).toContainText('we don’t cover Rue de Rivoli yet')
    await expect(page.getByRole('link', { name: 'Book a visit' })).toHaveCount(0)
  })
})

test.describe('booking', () => {
  test('required fields are explained and the first one is focused', async ({ page }) => {
    await toDetails(page)
    await page.getByRole('button', { name: 'Review' }).click()
    await expect(page.getByText('Please enter your name.')).toBeVisible()
    await expect(page.getByText('Please enter your email.')).toBeVisible()
    await expect(page.getByLabel('Full name')).toBeFocused()
    await expect(page.getByLabel('Full name')).toHaveAttribute('aria-invalid', 'true')
  })

  test('a wrong phone number and email are refused', async ({ page }) => {
    await toDetails(page)
    await fillDetails(page, { phone: '12345', email: 'not-an-email' })
    await page.getByRole('button', { name: 'Review' }).click()
    await expect(page.getByText('That email does not look right.')).toBeVisible()
    await expect(page.getByLabel('Phone number')).toHaveAttribute('aria-invalid', 'true')
  })

  test('an address outside the area cannot be booked', async ({ page }) => {
    await toDetails(page)
    await fillDetails(page, { postcode: 'LS1 4AP' })
    await expect(page.getByText('Sorry, we don’t cover this area yet').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Review' })).toBeDisabled()
  })

  test('an address we cannot place or an outside postcode explains it under the map, even after a day is picked', async ({ page }) => {
    await page.route(/photon\.komoot\.io\/api/, (r) => r.fulfill({ json: { features: [] } }))
    await toDetails(page)
    const address = page.getByRole('combobox', { name: /Address we should visit/ })
    // An address that is not on the map and no postcode: a short message, and no day can be picked
    await address.fill('12 Nowhere Lane, Atlantis')
    await page.getByLabel('Full name').click()
    await expect(page.getByText('Sorry, this is out of our service area.')).toBeVisible()
    await expect(page.getByRole('button', { name: /Preferred day/ })).toBeDisabled()
    // A postcode outside Manchester: one short red message, and still no day
    await page.getByLabel('Postcode (optional)').fill('LS1 4AP')
    await expect(page.getByRole('alert').filter({ hasText: 'Sorry, we don’t cover this area yet' }).first()).toBeVisible()
    await expect(page.getByText('No times for this area.')).toBeVisible()
    await expect(page.getByRole('button', { name: /Preferred day/ })).toBeDisabled()
  })

  test('each problem shows its price for the chosen phone, with extra services and a total', async ({ page }) => {
    await page.goto('/book?kind=phone&brand=Apple&model=iPhone+13')
    const price = page.getByRole('region', { name: 'Your price' })
    await page.getByRole('button', { name: /^Screen replacement/ }).click()
    await expect(page.getByRole('button', { name: /^Screen replacement/ })).toContainText('£55')
    await expect(price).toContainText('£55')
    await expect(page.getByRole('button', { name: /^SIM reader/ })).toHaveCount(0)
    await page.getByRole('button', { name: /^Extra services/ }).click()
    await page.getByRole('button', { name: /^SIM reader/ }).click()
    await expect(price).toContainText('£55 + quote')
    await page.getByRole('button', { name: /^Other problem/ }).click()
    await expect(page.getByLabel('Tell us more (optional)')).toBeFocused()
    await expect(price).toContainText('Other problem')
  })

  test('the last step shows the repair and price, not the personal details again', async ({ page }) => {
    await toDetails(page)
    await fillDetails(page)
    await page.getByText('Earliest free times').locator('..').getByRole('button').first().click()
    await page.getByRole('button', { name: 'Review' }).click()
    await expect(page.getByText('Total price')).toBeVisible()
    await expect(page.getByRole('main')).not.toContainText('pat@example.com')
    await expect(page.getByRole('main')).not.toContainText('8 Barlow Moor Road')
    await expect(page.getByRole('main').getByRole('link', { name: /WhatsApp us|Message us/ })).toBeVisible()
  })

  test('book a repair, see the tracking number, and the draft is cleared', async ({ page, request }) => {
    const errors = watchErrors(page)
    await toDetails(page)
    await fillDetails(page)
    // The first of the earliest free times
    await page.getByText('Earliest free times').locator('..').getByRole('button').first().click()
    await page.getByRole('button', { name: 'Review' }).click()
    await expect(page.getByRole('heading', { name: 'Check and send' })).toBeVisible()
    await expect(page.getByText('Apple iPhone 13')).toBeVisible()
    await page.getByRole('button', { name: 'Send booking request' }).dblclick() // an impatient customer
    await expect(page.getByRole('heading', { name: 'Thank you, Pat!' })).toBeVisible()
    await expect(page.getByText(/^FP-[A-Z0-9]{6}$/)).toBeVisible()
    await expect(page.getByRole('button', { name: /calendar/i }), 'no calendar button on the thank-you page').toHaveCount(0)
    expect(await page.evaluate(() => sessionStorage.getItem('fp_booking_draft'))).toBeNull()
    // Only the reference and 4 digits stay in the browser, no name or address
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/Pat|Barlow|900200/)
    const mine = (await orders(request)).filter((o) => o.customer.name === 'Pat Brown')
    expect(mine, 'a double click must not book twice').toHaveLength(1)
    expect(errors).toEqual([])
  })

  // The free address service is sometimes down: the address, postcode and times must still work
  test('without live suggestions the address is searched once typing pauses, with no error message', async ({ page }) => {
    await page.route(/photon\.komoot\.io/, (r) => r.abort())
    let searches = 0
    await page.route(/nominatim\.openstreetmap\.org\/search/, (r) => {
      searches += 1
      return r.fulfill({ json: [{ osm_type: 'way', osm_id: 1, lat: String(DIDSBURY.lat), lon: String(DIDSBURY.lon), address: { house_number: '8', road: 'Barlow Moor Road', city: 'Manchester', postcode: 'M20 6AG' } }] })
    })
    await toDetails(page)
    const box = page.getByRole('combobox', { name: /Address we should visit/ })
    await box.pressSequentially('8 Barlow Moor', { delay: 20 })
    expect(searches, 'OpenStreetMap search must not be used on every key').toBe(0)
    await page.getByRole('option', { name: /8 Barlow Moor Road/ }).click()
    expect(searches).toBe(1)
    await expect(page.getByText(/suggestions are not available/i)).toHaveCount(0)
    await expect(box).toHaveValue('8 Barlow Moor Road, Manchester')
    await expect(page.getByLabel('Postcode (optional)')).toHaveValue('M20 6AG')
    await page.getByText('Earliest free times').locator('..').getByRole('button').first().click()
    await expect(page.getByRole('group', { name: /Arrival time/ }).getByRole('button', { pressed: true })).toBeVisible()
  })

  test('without live suggestions a postcode can be chosen and the street is kept', async ({ page }) => {
    await page.route(/photon\.komoot\.io/, (r) => r.abort())
    await page.route(/api\.postcodes\.io\/postcodes\?q=/, (r) => r.fulfill({ json: { status: 200, result: [{ postcode: 'M20 6AG', latitude: DIDSBURY.lat, longitude: DIDSBURY.lon, admin_ward: 'Didsbury West', admin_district: 'Manchester' }] } }))
    await toDetails(page)
    const box = page.getByRole('combobox', { name: /Address we should visit/ })
    await box.pressSequentially('8 Barlow Moor Road, M20 6', { delay: 20 })
    await page.getByRole('option', { name: /M20 6AG/ }).click()
    await expect(box).toHaveValue('8 Barlow Moor Road')
    await expect(page.getByLabel('Postcode (optional)')).toHaveValue('M20 6AG')
    await expect(page.getByText('Earliest free times')).toBeVisible()
  })

  test('answers survive a refresh', async ({ page }) => {
    await page.goto('/book')
    await page.getByRole('combobox', { name: /Brand/ }).click()
    await page.getByRole('option', { name: 'Apple', exact: true }).first().click()
    await page.reload()
    await expect(page.getByRole('combobox', { name: /Brand/ })).toContainText('Apple')
  })

  test('if the server is down the customer is told, and nothing is lost', async ({ page }) => {
    await toDetails(page)
    await fillDetails(page, { name: 'Offline Olly' })
    await page.getByText('Earliest free times').locator('..').getByRole('button').first().click()
    await page.getByRole('button', { name: 'Review' }).click()
    await page.route(`${API}/api/orders/repairs`, (r) => r.abort())
    await page.getByRole('button', { name: 'Send booking request' }).click()
    await expect(page.getByRole('alert')).toContainText(/connection|reach|server|internet|try again/i)
    await expect(page.getByRole('button', { name: 'Send booking request' })).toBeEnabled()
  })

  test('two customers cannot take the same time', async ({ request }) => {
    const free = await (await request.get(`${API}/api/availability/earliest?lat=53.4167&lon=-2.2306`)).json()
    const slot = (free.items || free.slots || free.days || free)[0]
    const body = (n) => ({
      customer: { name: `Racer ${n}`, phone: `07700 90030${n}`, email: `racer${n}@example.com`, address: '1 Race Road', postcode: 'M20 6AG' },
      device: { kind: 'phone', brand: 'Apple', model: 'iPhone 12' }, issues: ['screen'], location: { lat: 53.4167, lon: -2.2306 },
      slot: { date: slot.date, start: slot.start },
    })
    const results = await Promise.all([1, 2].map((n) => request.post(`${API}/api/orders/repairs`, { data: body(n) })))
    expect(results.map((r) => r.status()).sort()).toEqual([201, 409])
  })
})

test.describe('tracking', () => {
  test('a wrong reference shows no details, and no phone digits are asked for', async ({ page, request }) => {
    const [one] = await orders(request)
    await page.goto('/track')
    await expect(page.getByLabel('Last 4 digits of phone')).toHaveCount(0)
    await page.getByLabel('Booking reference').fill('FP-ZZZZZZ')
    await page.getByRole('button', { name: 'Track' }).click()
    await expect(page.getByRole('alert')).toContainText('can’t find that booking')
    await expect(page.getByText(one.customer.name)).toHaveCount(0)
  })

  test('send a message and cancel a booking', async ({ page, request }) => {
    // A visit that is at least a day away: customers cannot cancel online within 2 hours of the visit
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
    const mine = (await orders(request)).find((o) => o.status === 'new' && o.slot?.date >= tomorrow)
    await page.goto('/track')
    await page.getByLabel('Booking reference').fill(mine.id)
    await page.getByRole('button', { name: 'Track' }).click()
    await expect(page.getByText(mine.id).first()).toBeVisible()
    await page.getByPlaceholder('Write a message').fill('Please ring the top bell.')
    await page.getByRole('button', { name: /send/i }).first().click()
    await expect(page.getByText('Please ring the top bell.')).toBeVisible()
    await page.getByRole('button', { name: /cancel/i }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('button', { name: 'Cancel booking' })).toBeDisabled()
    await dialog.getByRole('combobox', { name: /Why are you cancelling/ }).click()
    await page.getByRole('option', { name: 'The time doesn’t suit me' }).click()
    await dialog.getByRole('button', { name: 'Cancel booking' }).click()
    await expect.poll(async () => (await orders(request)).find((o) => o.id === mine.id).status).toBe('cancelled')
  })

  test('a finished repair shows the thank-you, the review and a receipt', async ({ page, request }) => {
    const errors = watchErrors(page)
    const done = (await orders(request)).find((o) => o.status === 'completed')
    await page.goto(`/track/${done.id}`)
    await settle(page)
    await expect(page.getByText(/thank you/i).first()).toBeVisible()
    await page.goto(`/receipt/${done.id}`)
    await expect(page.getByText(done.receipt.number)).toBeVisible()
    await page.emulateMedia({ media: 'print' })
    await expect(page.getByText('£89').first()).toBeVisible()
    await expect(page.getByText('-£5.00')).toBeVisible() // the discount line
    await expect(page.getByText('£84.00').first()).toBeVisible() // what was paid
    expect(errors).toEqual([])
  })

  test('when the admin confirms, the customer sees it without refreshing the page', async ({ page, request }) => {
    const free = await (await request.get(`${API}/api/availability/earliest?lat=53.4167&lon=-2.2306`)).json()
    const slot = free[free.length - 1]
    const made = await request.post(`${API}/api/orders/repairs`, { data: {
      customer: { name: 'Live Lee', phone: '07700 900777', email: 'live@example.com', address: '1 Live Road', postcode: 'M20 6AG' },
      device: { kind: 'phone', brand: 'Apple', model: 'iPhone 12' }, issues: ['screen'], location: { lat: 53.4167, lon: -2.2306 },
      slot: { date: slot.date, start: slot.start },
    } })
    expect(made.status()).toBe(201)
    const ref = (await made.json()).order.id
    await page.goto(`/track/${ref}`)
    await expect(page.getByText('Thank you for your booking!')).toBeVisible()
    // The admin confirms the visit; the page is not reloaded
    const confirm = await request.post(`${API}/api/admin/orders/${ref}/status`, { data: { status: 'confirmed' }, headers: await adminHeaders(request) })
    expect(confirm.ok()).toBeTruthy()
    await expect(page.getByText('Thank you for your booking!')).toHaveCount(0, { timeout: 15_000 })
    await expect(page.getByText('Confirmed').first()).toBeVisible()
  })

  test('a receipt only opens for a real booking reference', async ({ page }) => {
    await page.goto('/receipt/FP-ZZZZZZ')
    await expect(page.getByText(/receipt is not available/i)).toBeVisible()
  })

  test('the owner reply reaches the customer', async ({ request }) => {
    const one = (await orders(request)).find((o) => o.status === 'repairing')
    const sent = await request.post(`${API}/api/admin/orders/${one.id}/messages`, { headers: await adminHeaders(request), data: { text: 'Nearly done.' } })
    expect(sent.status()).toBe(201)
    const seen = await (await request.get(`${API}/api/orders/${one.id}`)).json()
    expect(JSON.stringify(seen.order)).toContain('Nearly done.')
  })
})

test.describe('shop and contact', () => {
  test('add to the cart and send an order; the server sets the price', async ({ page, request }) => {
    const errors = watchErrors(page)
    await page.goto('/shop')
    await page.getByRole('button', { name: /add .*to cart|add to cart/i }).first().click()
    const cart = page.getByRole('dialog', { name: 'Your cart' })
    if (!await cart.isVisible()) await page.getByRole('button', { name: /^open cart/i }).click()
    await cart.getByRole('button', { name: 'Send order' }).click()
    await expect(cart.getByRole('alert')).toContainText('brand and model')
    await cart.getByRole('combobox', { name: /Brand/ }).click()
    await page.getByRole('option', { name: 'Apple', exact: true }).first().click()
    await cart.getByRole('combobox', { name: /Model/ }).click()
    await page.getByRole('option').first().click()
    await cart.getByLabel('Name').fill('Casey Shop')
    await cart.getByLabel('Phone number').fill('07700 900400')
    await cart.getByRole('combobox', { name: /Address/ }).fill('2 Shop Street')
    await cart.getByLabel('Name').click()
    await cart.getByRole('button', { name: 'Send order' }).click()
    await expect(cart.getByText(/FP-[A-Z0-9]{6}/).first()).toBeVisible()
    const [mine] = (await orders(request)).filter((o) => o.customer.name === 'Casey Shop')
    expect(mine).toBeTruthy()
    expect(errors).toEqual([])

    // Its tracking page shows delivery steps, not the repair steps
    await page.goto(`/track/${mine.id}`)
    const steps = page.locator('ol').first()
    for (const name of ['Order placed', 'Confirmed', 'Out for delivery', 'Delivered']) await expect(steps.getByText(name, { exact: true })).toBeVisible()
    await expect(steps.getByText('Repairing')).toHaveCount(0)
    await expect(page.getByText('We will confirm your order and the delivery time shortly.')).toBeVisible()
    // The admin moves it on without a repair step, and the page follows
    const headers = await adminHeaders(request)
    for (const status of ['confirmed', 'on-the-way']) {
      expect((await request.post(`${API}/api/admin/orders/${mine.id}/status`, { data: { status }, headers })).ok()).toBeTruthy()
    }
    expect((await request.post(`${API}/api/admin/orders/${mine.id}/status`, { data: { status: 'repairing' }, headers })).status()).toBe(409)
    // The customer sees, without refreshing, that the parcel is out and when it left
    await expect(page.getByText(/Your order is out for delivery \(left at/)).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText(/Out for delivery since/)).toBeVisible()
  })

  test('the admin confirms an accessory order with one click (no day or time to choose), then sends it out', async ({ page, request }) => {
    const items = await (await request.get(`${API}/api/accessories`)).json()
    const item = (items.items || items).find((i) => i.stock == null || i.stock > 0)
    const made = await request.post(`${API}/api/orders/accessories`, { data: {
      customer: { name: 'Parcel Pat', phone: '07700 900555', email: '', address: '3 Parcel Road', postcode: 'M20 6AG' },
      device: { kind: 'phone', brand: 'Apple', model: 'iPhone 12' }, items: [{ id: item.id, qty: 1 }],
    } })
    expect(made.status(), await made.text()).toBe(201)
    const mine = (await made.json()).order
    await openAdmin(page, 'orders', `&open=${mine.id}`)
    await page.getByRole('button', { name: /^1?\s*Confirm$/ }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0) // no "choose a day" box
    await expect.poll(async () => (await orders(request)).find((o) => o.id === mine.id).status).toBe('confirmed')
    await page.getByRole('button', { name: /Out for delivery/ }).click()
    await expect.poll(async () => (await orders(request)).find((o) => o.id === mine.id).status).toBe('on-the-way')
    // "Delivered" asks only for the price and payment (no parts or warranty)
    await page.getByRole('button', { name: /Delivered/ }).first().click()
    const box = page.getByRole('dialog', { name: 'Mark as delivered' })
    await expect(box).toBeVisible()
    await expect(box.getByText('Parts used (optional)')).toHaveCount(0)
    await box.getByLabel('Price (£)').fill('12')
    await box.getByRole('checkbox').uncheck().catch(() => {})
    await box.getByRole('button', { name: 'Delivered' }).click()
    await expect.poll(async () => (await orders(request)).find((o) => o.id === mine.id).status).toBe('completed')
  })

  test('the contact form asks for what is missing, then sends', async ({ page }) => {
    await page.goto('/contact')
    await page.getByRole('button', { name: 'Send message' }).click()
    await expect(page.locator('form [aria-invalid="true"], form [role="alert"], form .text-danger').first()).toBeVisible()
    await page.getByLabel('Your name').fill('Robin Message')
    await page.getByLabel('Phone or email').fill('robin@example.com')
    await page.getByLabel('Message', { exact: true }).fill('Do you fix a Pixel 7 screen?')
    await page.getByRole('button', { name: 'Send message' }).click()
    await expect(page.getByRole('button', { name: 'Send another' })).toBeVisible()
  })

  test('reviews that cannot load are not shown as "no reviews"', async ({ page }) => {
    await page.route(`${API}/api/reviews`, (r) => r.fulfill({ status: 500, json: { detail: 'broken' } }))
    await page.goto('/')
    await expect(page.getByText('We couldn’t load the reviews just now.')).toBeVisible()
    await expect(page.getByText('No reviews yet.')).toHaveCount(0)
  })

  test('a slow server does not leave a blank screen', async ({ page }) => {
    await page.route(`${API}/api/settings`, async (r) => { await new Promise((done) => setTimeout(done, 6000)); await r.continue() })
    const start = Date.now()
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(Date.now() - start).toBeLessThan(4000)
  })
})

test.describe('cart and favourites', () => {
  test('are kept in cookies for this visitor only', async ({ page, context, browser }) => {
    await page.goto('/shop')
    await page.getByRole('button', { name: 'Add Clear phone case to favourites' }).click()
    await page.getByRole('button', { name: 'Add to cart' }).first().click()
    const kept = Object.fromEntries((await context.cookies()).map((c) => [c.name, c]))
    for (const name of ['fp_cart', 'fp_favourites']) {
      expect(kept[name].sameSite, name).toBe('Lax')
      expect(kept[name].expires, `${name} lasts months`).toBeGreaterThan(Date.now() / 1000 + 170 * 86400)
    }

    // Coming back later, on any page
    const again = await context.newPage()
    await again.goto('/prices')
    await expect(again.getByRole('button', { name: 'Open cart, 1 item' })).toBeVisible()
    await again.getByRole('link', { name: 'Your favourites, 1 item' }).click()
    await expect(again.getByRole('button', { name: 'Favourites (1)' })).toHaveAttribute('aria-pressed', 'true')
    await expect(again.getByRole('list', { name: 'Accessories' }).getByRole('listitem')).toHaveCount(1)
    for (const width of [320, 1100]) {
      await again.setViewportSize({ width, height: 800 })
      expect(await sidewaysScroll(again), `${width}px`).toBe(0)
    }
    // Removing the last favourite shows everything again
    await again.getByRole('button', { name: 'Remove Clear phone case from favourites' }).click()
    await expect(again).toHaveURL(/\/shop$/)
    expect((await context.cookies()).map((c) => c.name)).not.toContain('fp_favourites')

    // Another person has their own, empty
    const other = await browser.newContext()
    const theirs = await other.newPage()
    await theirs.goto('/prices')
    await expect(theirs.getByRole('button', { name: /^Open cart/ })).toHaveCount(0)
    await expect(theirs.getByRole('link', { name: /^Your favourites/ })).toHaveCount(0)
    await other.close()
  })

  test('a cart saved the old way is moved into the cookie', async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) localStorage.setItem('fp_cart', '{"glass":2}')
      sessionStorage.setItem('seeded', '1')
    })
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Open cart, 2 items' })).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('fp_cart'))).toBeNull()
  })
})

test.describe('admin address', () => {
  test('the public website shows nothing about the admin, even to a logged-in owner', async ({ page }) => {
    await openAdmin(page, 'overview')
    await page.goto('/')
    await expect(page.getByRole('link', { name: 'Admin panel' })).toHaveCount(0)
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(0)
    await page.setViewportSize({ width: 390, height: 800 })
    await page.getByRole('button', { name: 'Open menu' }).click()
    await expect(page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Admin panel' })).toHaveCount(0)
  })

  test('the admin address opens the admin panel itself and asks for the password', async ({ page }) => {
    await page.goto(ADMIN_SITE)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
    await page.locator('input[type="email"]').fill(ADMIN.email)
    await page.locator('input[type="password"]').fill(ADMIN.password)
    await page.locator('form button[type="submit"]').click()
    await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible()
  })

  test('"View website" in the admin panel leaves the admin address for the public website', async ({ page }) => {
    await page.goto(ADMIN_SITE)
    await page.locator('input[type="email"]').fill(ADMIN.email)
    await page.locator('input[type="password"]').fill(ADMIN.password)
    await page.locator('form button[type="submit"]').click()
    await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible()
    const link = page.getByRole('link', { name: 'View website' }).last()
    await expect(link).toHaveAttribute('href', 'http://localhost:5174/?from=admin') // the public address, not admin.…
    await link.click()
    await expect(page).toHaveURL('http://localhost:5174/')
    await expect(page.locator('input[type="email"]')).toHaveCount(0) // the public home page, not the admin login
    await expect(page.getByRole('link', { name: 'Admin panel' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Back to the admin dashboard' })).toBeVisible() // the owner can return
  })

  test('the admin login has "Forgot password?", and the emailed link opens a new-password form', async ({ page }) => {
    await page.goto(ADMIN_SITE)
    // The eye button shows and hides the password as it is typed
    const password = page.locator('input[autocomplete="current-password"]')
    await password.fill('secret-123')
    await expect(password).toHaveAttribute('type', 'password')
    await page.getByRole('button', { name: 'Show password' }).click()
    await expect(password).toHaveAttribute('type', 'text')
    await expect(password).toHaveValue('secret-123')
    await page.getByRole('button', { name: 'Hide password' }).click()
    await expect(password).toHaveAttribute('type', 'password')
    await page.getByRole('button', { name: 'Forgot password?' }).click()
    await expect(page.getByRole('heading', { name: 'Forgot password' })).toBeVisible()
    // Without email set up on the server, the owner is told so
    await page.getByLabel('Email').fill(ADMIN.email)
    await page.getByRole('button', { name: 'Email me a link' }).click()
    await expect(page.getByRole('alert')).toContainText(/email is not set up/i)
    // With email set up: "check your email"
    await page.route(`${API}/api/auth/forgot-password`, (r) => r.fulfill({ json: { ok: true } }))
    await page.getByRole('button', { name: 'Email me a link' }).click()
    await expect(page.getByText('Check your email')).toBeVisible()
    await page.getByRole('button', { name: 'Back to log in' }).click()
    await expect(page.getByRole('heading', { name: 'Admin' })).toBeVisible()

    // The link from the email: an old or wrong one is refused with a clear message
    await page.goto(`${ADMIN_SITE}/?reset=not-a-real-token-1234567890`)
    await expect(page.getByRole('heading', { name: 'New password' })).toBeVisible()
    await page.getByLabel('New password', { exact: true }).fill('short')
    await page.getByLabel('New password again').fill('short')
    await page.getByRole('button', { name: 'Save and log in' }).click()
    await expect(page.getByRole('alert')).toContainText('at least 10 characters')
    await page.getByLabel('New password', { exact: true }).fill('a-long-new-password')
    await page.getByLabel('New password again').fill('a-long-new-password')
    await page.getByRole('button', { name: 'Save and log in' }).click()
    await expect(page.getByRole('alert')).toContainText(/expired|already used/i)
  })

  test('the admin address has no public pages', async ({ page }) => {
    await page.goto(`${ADMIN_SITE}/services`)
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
    await page.goto(`${ADMIN_SITE}/admin`)
    await expect(page.locator('input[type="email"]')).toBeVisible() // /admin still works there
  })
})

test.describe('keyboard', () => {
  test('skip link, mobile menu focus and Escape', async ({ page }) => {
    await page.goto('/')
    await settle(page)
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
    await page.setViewportSize({ width: 390, height: 800 })
    const open = page.getByRole('button', { name: 'Open menu' })
    await open.click()
    const menu = page.getByRole('dialog', { name: 'Menu' })
    await expect(menu.getByRole('button', { name: 'Close menu' })).toBeFocused()
    for (let i = 0; i < 20; i++) await page.keyboard.press('Tab')
    expect(await menu.evaluate((el) => el.contains(document.activeElement))).toBe(true)
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(open).toBeFocused()
  })

  test('the quote finder works without a mouse and leads to booking', async ({ page }) => {
    await page.goto('/')
    const quote = page.locator('#quote')
    await quote.getByRole('button', { name: /^Phone/ }).press('Enter')
    await quote.getByRole('button', { name: 'Apple' }).press('Enter')
    await quote.getByRole('group', { name: 'Popular models' }).getByRole('button').first().press('Enter')
    await quote.getByRole('button', { name: /Screen/ }).press('Enter')
    await quote.getByRole('button', { name: 'Continue to booking' }).press('Enter')
    await expect(page).toHaveURL(/\/book\?/)
  })
})
