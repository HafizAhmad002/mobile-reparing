// Order status workflow: new -> confirmed -> on-the-way -> repairing -> completed (+ cancelled).
// The backend decides what is allowed. These functions send the actions to it.
import { api, attempt } from './api'
import { notificationsResource, orderAction, saveOrder, useStored } from './store'
import { BUSINESS } from '../data/business'
import { formatDate } from './format'

export const FLOW = ['new', 'confirmed', 'on-the-way', 'repairing', 'completed']
export const nextStatus = (s) => FLOW[FLOW.indexOf(s) + 1] || null
export const canCancel = (s) => !['completed', 'cancelled'].includes(s)
export const UNDO_MIN = 10
export const CANCEL_REASONS = ['Customer cancelled', 'No answer at the door', 'Not repairable', 'Other']

/* ---------------------------- customer messages --------------------------- */
// Ready-made texts the admin sends on WhatsApp
const visitText = (o) => (o.slot?.date ? `${formatDate(o.slot.date)}, ${o.slot.time || ''}`.trim() : 'to be arranged')
export const trackLink = (o) => `${window.location.origin}/track/${o.id}`
export const MESSAGES = {
  confirmed: (o) => `Your repair request ${o.id} is accepted. Technician visit: ${visitText(o)}.`,
  'on-the-way': (o) => `Your technician is on the way. Track the visit live: ${trackLink(o)}`,
  repairing: () => 'Your repair has started.',
  completed: (o) => `Your repair is complete. Receipt ${o.receipt?.number}.${BUSINESS.reviewLink ? ` We would love a review: ${BUSINESS.reviewLink}` : ''}`,
  cancelled: (o) => `Your booking ${o.id} has been cancelled${o.cancelReason ? ` (${o.cancelReason.toLowerCase()})` : ''}.`,
}

// WhatsApp link with a ready message for the customer
export const whatsappLink = (o, text) => {
  const digits = String(o.customer?.phone || '').replace(/\D/g, '').replace(/^0/, '44')
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : null
}

/* ------------------------------ live location ----------------------------- */
export const TECH_KEY = 'fp_tech_locations' // the technician's own phone: { [orderId]: point }
export const SHARE_KEY = 'fp_sharing' // { orderId, startedAt } while the technician shares the location
const readJson = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || '') ?? d } catch { return d } }
const changed = () => window.dispatchEvent(new Event('fp-store'))
const locationCall = (orderId, options) => api(`/admin/orders/${orderId}/location`, { ...options, admin: true })

export const getSharing = () => readJson(SHARE_KEY, null)
export const useTechLocations = () => useStored(TECH_KEY, {})
export function startSharing(orderId) {
  localStorage.setItem(SHARE_KEY, JSON.stringify({ orderId, startedAt: new Date().toISOString() }))
  changed()
}
// Privacy: the technician's position is removed from this phone and the server
export function clearTechLocation(orderId) {
  const all = readJson(TECH_KEY, {}); delete all[orderId]
  localStorage.setItem(TECH_KEY, JSON.stringify(all))
  changed()
}
export function stopSharing() {
  const orderId = getSharing()?.orderId
  localStorage.removeItem(SHARE_KEY)
  changed()
  if (orderId) {
    clearTechLocation(orderId)
    locationCall(orderId, { method: 'DELETE' }).catch(() => {})
  }
}
export function saveTechLocation(orderId, p) {
  const all = readJson(TECH_KEY, {})
  all[orderId] = { ...p, at: new Date().toISOString() }
  localStorage.setItem(TECH_KEY, JSON.stringify(all))
  changed()
  const number = (v) => (Number.isFinite(v) ? v : null)
  const body = { lat: p.lat, lon: p.lon, accuracy: number(p.accuracy), heading: number(p.heading), speed: number(p.speed) }
  // A missed point is fine: the next one is sent in a few seconds
  locationCall(orderId, { method: 'PUT', body }).catch(() => {})
}

// Straight-line distance (km) and an approximate drive time: distance x 1.4 road factor at 30 km/h
export function distanceKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
export const etaMinutes = (a, b) => Math.max(1, Math.round((distanceKm(a, b) * 1.4 / 30) * 60))

/* ------------------------------ admin actions ----------------------------- */
const post = (id, path, body) => orderAction(id, path, { method: 'POST', body })
const done = (result) => (result.ok ? { ok: true, order: result.data } : result)

// extra: { slot, reason, completion: { price, parts, partsCost, payment, warrantyMonths, notes } }
export async function changeStatus(order, to, extra = {}) {
  const { slot, reason = '', completion } = extra
  // A new visit time chosen while confirming is saved first
  if (slot && (slot.date !== order.slot?.date || slot.start !== order.slot?.start)) {
    const moved = await rescheduleVisit(order, slot)
    if (!moved.ok) return moved
  }
  const body = { status: to, reason }
  if (completion) {
    body.completion = {
      price: Number(completion.price),
      parts: completion.parts || '',
      partsCost: completion.partsCost === '' || completion.partsCost == null ? null : Number(completion.partsCost),
      payment: completion.payment,
      warrantyMonths: Number(completion.warrantyMonths),
      notes: completion.notes || '',
    }
  }
  const result = done(await post(order.id, '/status', body))
  if (result.ok && ['repairing', 'completed', 'cancelled'].includes(to) && getSharing()?.orderId === order.id) stopSharing()
  if (result.ok) notificationsResource.refresh() // e.g. "low stock"
  return result
}

export const rescheduleVisit = async (order, slot) => done(await post(order.id, '/reschedule', { date: slot.date, start: slot.start }))

// "Undo last step" within 10 minutes (e.g. tapped the wrong button)
export function canUndo(order) {
  const last = order.statusHistory?.[order.statusHistory.length - 1]
  return Boolean(last && last.by === 'admin' && last.to === order.status && Date.now() - new Date(last.at).getTime() < UNDO_MIN * 60000)
}
export const undoStatus = async (order) => done(await post(order.id, '/undo'))

export const sendQuote = async (order, amount, note = '') => done(await post(order.id, '/quote', { amount: Number(amount), note: note.trim() }))

export async function createBooking(booking) {
  const result = await attempt(async () => saveOrder(await api('/admin/orders', { method: 'POST', body: booking, admin: true })))
  return done(result)
}

/* -------------------------------- customer -------------------------------- */
// A customer proves the order is theirs with its phone number. The tracking page listens
// for ORDER_CHANGED so it shows the new version straight away.
export const ORDER_CHANGED = 'fp-order-changed'
const publish = (order) => window.dispatchEvent(new CustomEvent(ORDER_CHANGED, { detail: order }))

async function customerAction(order, path, body) {
  return done(await attempt(async () => {
    const next = await api(`/orders/${order.id}${path}`, { method: 'POST', body, phone: order.customer.phone })
    if (next.id === order.id) publish(next)
    return next
  }))
}

export const customerReschedule = (order, slot) => customerAction(order, '/reschedule', { date: slot.date, start: slot.start })
export const customerCancel = (order, reason) => customerAction(order, '/cancel', { reason })
export const answerQuote = (order, approve) => customerAction(order, '/quote-answer', { approve })
// A free follow-up visit linked to the original repair. Returns the new order.
export const claimWarranty = (order, text) => customerAction(order, '/warranty-claim', { text: text.trim() })

/* ------------------------- messages for one order ------------------------- */
// order.messages: [{ id, from: 'customer' | 'admin', text, photo?, at, readAt? }]
export async function addOrderMessage(order, side, text, photo = null) {
  const body = { text: text.trim(), photo }
  if (side === 'admin') return done(await post(order.id, '/messages', body))
  return customerAction(order, '/messages', body)
}
// Mark the other side's messages as read (silently: it is not something the user did)
export async function markOrderMessagesRead(order, reader) {
  if (!(order.messages || []).some((m) => m.from !== reader && !m.readAt)) return
  try {
    if (reader === 'admin') saveOrder(await api(`/admin/orders/${order.id}/messages/read`, { method: 'POST', admin: true }))
    else publish(await api(`/orders/${order.id}/messages/read`, { method: 'POST', phone: order.customer.phone }))
  } catch { /* tried again the next time the chat is opened */ }
}

// Customers can change or cancel until 2 hours before the visit (not once the technician is on the way)
export const CHANGE_LIMIT_HOURS = 2
export function customerCanChange(o) {
  if (!['new', 'confirmed'].includes(o.status) || !o.slot?.date) return false
  const start = new Date(`${o.slot.date}T${o.slot.start || '08:00'}:00`)
  return start.getTime() - Date.now() > CHANGE_LIMIT_HOURS * 3600000
}

// "Warranty until Tue 24 May 2027" (or null)
export function warrantyUntil(o) {
  if (!o.receipt?.issuedAt || !o.receipt.warrantyMonths) return null
  const d = new Date(o.receipt.issuedAt)
  d.setMonth(d.getMonth() + Number(o.receipt.warrantyMonths))
  return d
}

/* ------------------------------ calendar file ------------------------------ */
// .ics file for "Add to calendar" (times in UK local time)
export function icsFor(o) {
  const d = o.slot?.date?.replace(/-/g, '')
  const t = (hhmm) => `${hhmm.replace(':', '')}00`
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FixPoint//Booking//EN', 'BEGIN:VEVENT',
    `UID:${o.id}@fixpoint`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    o.slot?.start ? `DTSTART;TZID=Europe/London:${d}T${t(o.slot.start)}` : `DTSTART;VALUE=DATE:${d}`,
    o.slot?.end ? `DTEND;TZID=Europe/London:${d}T${t(o.slot.end)}` : '',
    `SUMMARY:FixPoint phone repair (${o.id})`,
    `LOCATION:${[o.customer?.address, o.customer?.postcode].filter(Boolean).join(', ').replace(/,/g, '\\,')}`,
    `DESCRIPTION:Track your repair: ${trackLink(o)}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean)
  return lines.join('\r\n')
}
export function downloadIcs(o) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([icsFor(o)], { type: 'text/calendar' }))
  a.download = `fixpoint-${o.id}.ics`
  a.click()
  URL.revokeObjectURL(a.href)
}
