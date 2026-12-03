// Customers for the admin panel: everyone who has booked, grouped by phone number (by the backend).
// Notes, tags and follow-ups are private to the admin.
import { useMemo } from 'react'
import { api, attempt } from './api'
import { createResource } from './resource'
import { messagesResource, notificationsResource, ordersResource, useOrders } from './store'

export const TAGS = ['VIP', 'Follow up', 'Business', 'Repeat', 'Difficult']
const call = (path, options = {}) => api(`/admin${path}`, { ...options, admin: true })

export const customersResource = createResource(() => call('/customers'), [])

export function useCustomers() {
  const list = customersResource.use()
  const orders = useOrders()
  return useMemo(() => {
    const byId = new Map(orders.map((o) => [o.id, o]))
    return list.map((c) => ({ ...c, orders: c.orderIds.map((id) => byId.get(id)).filter(Boolean), followUpDate: c.followUpDate || '' }))
  }, [list, orders])
}

// Send a change, then load the list again
const change = (path, options) => attempt(async () => {
  await call(path, options)
  await customersResource.reload()
})
const patchLocal = (id, patch) => customersResource.set((list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)))

export function updateMeta(id, patch) {
  const body = { id, ...patch }
  if ('followUpDate' in patch) body.followUpDate = patch.followUpDate || null
  patchLocal(id, patch)
  return change('/customers/meta', { method: 'PATCH', body })
}
export const markCustomerSeen = (id) => {
  if (customersResource.get().some((c) => c.id === id && !c.seen)) updateMeta(id, { seen: true })
}
export const addNote = (id, text) => change('/customers/notes', { method: 'POST', body: { id, text } })
export const editNote = (noteId, text) => change(`/customers/notes/${noteId}`, { method: 'PATCH', body: { text } })
export const deleteNote = (noteId) => change(`/customers/notes/${noteId}`, { method: 'DELETE' })
export const logFollowUp = (id, { channel, template, message }) =>
  change('/customers/follow-ups', { method: 'POST', body: { id, channel, outcome: template, note: message.slice(0, 2000) } })

// UK GDPR erasure, done by the backend: orders keep their prices, personal details are removed
export const eraseCustomer = (c) => attempt(async () => {
  await call('/customers/erase', { method: 'POST', body: { id: c.id } })
  await Promise.all([ordersResource.reload(), customersResource.reload(), messagesResource.reload(), notificationsResource.reload()])
})

// Stop spreadsheet programs running text typed by a customer as a formula
const safe = (v) => {
  const text = String(v ?? '')
  return /^[=+\-@\t\r]/.test(text) && !/^[+-][\d ]+$/.test(text) ? `'${text}` : text
}
const csvCell = (v) => `"${safe(v).replace(/"/g, '""')}"`
export function customersCsv(list) {
  const head = ['Name', 'Email', 'Phone', 'Postcode', 'First booking', 'Orders', 'Completed', 'Total spent (GBP)', 'Last order', 'Last contacted', 'Tags']
  const rows = list.map((c) => [c.name, c.email, c.phone, c.postcode, c.createdAt?.slice(0, 10), c.orderCount, c.completed, c.spent, c.lastOrder?.slice(0, 10), c.lastContactedAt?.slice(0, 10), c.tags.join('; ')])
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n')
}

/* ------------------------------- templates ------------------------------ */
// type: 'service' (always allowed) | 'marketing' (only with consent)
export const templatesResource = createResource(() => call('/templates'), [])
export const useTemplates = () => templatesResource.use()
export function saveTemplates(list) {
  templatesResource.set(list)
  return attempt(() => call('/templates', { method: 'PUT', body: list })
    .catch((error) => { templatesResource.refresh(); throw error }))
}

// Fill {first_name} etc. for one customer
export function fillTemplate(text, c, { reviewLink = '[review link]' } = {}) {
  const last = c.orders?.[0]
  const device = last?.device ? `${last.device.model || last.device.brand}` : 'phone'
  return text
    .replace(/\{first_name\}/g, (c.name || '').split(' ')[0] || 'there')
    .replace(/\{device\}/g, device)
    .replace(/\{order_ref\}/g, last?.id || '')
    .replace(/\{booking_link\}/g, `${window.location.origin}/book`)
    .replace(/\{review_link\}/g, reviewLink)
}
