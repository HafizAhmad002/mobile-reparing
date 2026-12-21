// Fills the TEST database with a few orders and messages, so every screen has something to show.
import { ADMIN, API } from './env.js'
import { posts } from '../src/data/posts.js'

async function call(path, { method = 'GET', body, token, headers = {} } = {}) {
  const response = await fetch(`${API}/api${path}`, {
    method,
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }), ...headers },
    body: body && JSON.stringify(body),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(`${method} ${path} -> ${response.status} ${JSON.stringify(data)}`)
  return data
}

const PEOPLE = [
  ['Sam Taylor', '07700 900101', 'sam@example.com', '12 Wilmslow Road', 'M20 6AG', 'Apple', 'iPhone 13', ['screen'], 53.4167, -2.2306],
  ['Aisha Khan', '07700 900102', 'aisha@example.com', '14 Kennedy Street', 'M2 4BY', 'Samsung', 'Galaxy S23 Ultra', ['battery', 'charging-port'], 53.4794, -2.2419],
  ['Christopher Montgomery-Hollingworth', '07700 900103', 'christopher.montgomery-hollingworth@example.co.uk', 'Flat 24, Cornbrook House, 191 Chester Road', 'M15 4NG', 'Apple', 'iPhone 15 Pro Max', ['back-glass'], 53.4698, -2.2660],
  ['Maria Silva', '07700 900104', 'maria@example.com', '3 Barlow Moor Road', 'M21 8BF', 'Google', 'Pixel 8', ['camera'], 53.4415, -2.2767],
  ['Tom Walker', '07700 900105', 'tom@example.com', '21 Burton Road', 'M20 2WH', 'Apple', 'iPhone 12', ['battery'], 53.4208, -2.2330],
]
const STEPS = ['confirmed', 'on-the-way', 'repairing', 'completed']
// How far each test order has got
const REACHED = ['completed', 'repairing', 'confirmed', 'new', 'new']
export const COMPLETED_PHONE = '0101'

// The repair tips on /blog: the website's own articles, saved the way the owner would in Admin → Blog
const SERVICE_OF = { Battery: 'battery-replacement', Screen: 'screen-repair', 'Water damage': 'water-damage-repair' }
async function seedBlog(token) {
  if ((await call('/blog')).length) return
  for (const post of posts) {
    const made = await call('/admin/blog', {
      method: 'POST',
      token,
      body: {
        title: post.title, slug: post.slug, category: post.category, excerpt: post.excerpt, metaDescription: post.excerpt,
        body: post.body.join('\n\n'), image: post.image, imageAlt: post.imageAlt, relatedService: SERVICE_OF[post.category] || '',
      },
    })
    await call(`/admin/blog/${made.id}`, { method: 'PATCH', token, body: { status: 'published' } })
  }
}

export default async function seed() {
  const { token } = await call('/auth/login', { method: 'POST', body: ADMIN })
  await seedBlog(token)
  const existing = await call('/admin/orders?count=1', { token })
  if (existing.total > 0) return

  let day = 1
  for (const [i, p] of PEOPLE.entries()) {
    const [name, phone, email, address, postcode, brand, model, issues, lat, lon] = p
    let order
    // The first working day with this time free. The "new" order is booked the way a customer books;
    // orders the owner adds start as "confirmed".
    const asCustomer = REACHED[i] === 'new'
    for (; !order && day < 30; day++) {
      const date = new Date(Date.now() + day * 86400000).toISOString().slice(0, 10)
      const made = await call(asCustomer ? '/orders/repairs' : '/admin/orders', {
        method: 'POST',
        token: asCustomer ? undefined : token,
        body: { customer: { name, phone, email, address, postcode }, device: { kind: 'phone', brand, model }, issues, location: { lat, lon }, slot: { date, start: '10:00' } },
      }).catch((error) => { if (/ 409 | 422 /.test(error.message)) return null; throw error })
      order = made && (made.order || made)
    }
    if (!order) throw new Error(`no free time found for ${name}`)
    for (const status of STEPS.slice(STEPS.indexOf(order.status) + 1, STEPS.indexOf(REACHED[i]) + 1)) {
      const completion = status === 'completed' ? { price: 84, discount: 5, payment: 'card', warrantyMonths: 6, thankYou: 'Thank you Sam for choosing FixZeno.' } : undefined
      await call(`/admin/orders/${order.id}/status`, { method: 'POST', token, body: { status, completion } })
    }
    if (REACHED[i] === 'completed') {
      await call(`/orders/${order.id}/review`, { method: 'POST', headers: { 'X-Order-Phone': COMPLETED_PHONE }, body: { rating: 5, text: 'Arrived on time and replaced the screen at my kitchen table.' } })
    }
    if (REACHED[i] === 'repairing') await call(`/admin/orders/${order.id}/messages`, { method: 'POST', token, body: { text: 'Your new battery is fitted, testing now.' } })
  }
  await call('/contact', { method: 'POST', body: { name: 'Daniel Price', contact: 'daniel@example.com', topic: 'Tablet repair', phoneModel: 'iPad Air', message: 'Do you replace iPad screens at an office?', website: '' } })
}
