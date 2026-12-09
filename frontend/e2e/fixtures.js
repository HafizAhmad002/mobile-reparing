// `test` with the outside map services replaced by fixed answers, so tests never depend on them
// (and nothing typed into a test is sent to anyone).
import { test as base, expect } from '@playwright/test'
import { API } from './env.js'

const TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN89+7dfwAJqAPjq5Wg/QAAAABJRU5ErkJggg==', 'base64')
export const DIDSBURY = { lat: 53.4167, lon: -2.2306 }
const LEEDS = { lat: 53.7997, lon: -1.5492 }

const place = (p) => ({ status: 200, result: { postcode: p.postcode, latitude: p.lat, longitude: p.lon, admin_district: p.town } })

export async function fakeMaps(page) {
  await page.route(/tile\.openstreetmap\.org/, (r) => r.fulfill({ contentType: 'image/png', body: TILE }))
  await page.route(/photon\.komoot\.io|nominatim\.openstreetmap\.org/, (r) => r.fulfill({ json: r.request().url().includes('nominatim') ? [] : { features: [] } }))
  await page.route(/api\.postcodes\.io/, (r) => {
    const url = decodeURIComponent(r.request().url()).toUpperCase().replace(/\s+/g, '')
    if (url.includes('LS14AP')) return r.fulfill({ json: place({ postcode: 'LS1 4AP', ...LEEDS, town: 'Leeds' }) })
    if (url.includes('ZZ99ZZ')) return r.fulfill({ status: 404, json: { status: 404, error: 'Postcode not found' } })
    return r.fulfill({ json: place({ postcode: 'M20 6AG', ...DIDSBURY, town: 'Manchester' }) })
  })
}

export const test = base.extend({
  page: async ({ page }, provide) => {
    await fakeMaps(page)
    await provide(page)
  },
})
export { expect }

// Call the test server directly
export async function adminHeaders(request) {
  const response = await request.post(`${API}/api/auth/local-admin`)
  const { token } = await response.json()
  return { Authorization: `Bearer ${token}` }
}
export async function orders(request) {
  const response = await request.get(`${API}/api/admin/orders?count=200`, { headers: await adminHeaders(request) })
  return (await response.json()).items
}
export const lastFour = (order) => order.customer.phone.replace(/\D/g, '').slice(-4)
