// Order status workflow: new -> confirmed -> on-the-way -> repairing -> completed (+ cancelled).
// The backend decides what is allowed. These functions send the actions to it.
import { api, attempt } from './api'
import { notificationsResource, orderAction, saveOrder } from './store'
import { BUSINESS } from '../data/business'
import { formatDate } from './format'
import { PUBLIC_ORIGIN } from './adminSite'

export const FLOW = ['new', 'confirmed', 'on-the-way', 'repairing', 'completed']
// Accessories are delivered, not repaired: no "repairing" step, and the steps have delivery names
export const ACCESSORY_FLOW = ['new', 'confirmed', 'on-the-way', 'completed']
export const flowFor = (o) => (o?.type === 'accessory' ? ACCESSORY_FLOW : FLOW)
const ACCESSORY_LABELS = { new: 'Order placed', confirmed: 'Confirmed', 'on-the-way': 'Out for delivery', completed: 'Delivered' }
// The name of a status for this order (accessory orders use delivery words)
export const stepLabel = (o, status, fallback) => (o?.type === 'accessory' && ACCESSORY_LABELS[status]) || fallback
export const nextStatus = (s, o) => { const flow = flowFor(o); return flow[flow.indexOf(s) + 1] || null }
export const canCancel = (s) => !['completed', 'cancelled'].includes(s)
export const UNDO_MIN = 10
export const CANCEL_REASONS = ['Customer cancelled', 'No answer at the door', 'Not repairable', 'Other']

/* ---------------------------- customer messages --------------------------- */
// Ready-made texts the admin sends on WhatsApp
const visitText = (o) => (o.slot?.date ? `${formatDate(o.slot.date)}, ${o.slot.time || ''}`.trim() : 'to be arranged')
export const trackLink = (o) => `${PUBLIC_ORIGIN}/track/${o.id}`
export const reviewLink = (o) => `${trackLink(o)}?review=1`
const firstName = (o) => o.customer?.name?.trim().split(/\s+/)[0] || ''
export const PAYMENT_NAMES = { cash: 'Cash', card: 'Card', bank: 'Bank transfer', unpaid: 'Not paid yet' }
// Written for the admin when completing a job; they can change it before sending
export const thankYouNote = (o) => {
  const what = o.type === 'accessory' ? 'order' : `${o.device?.model || 'phone'} repair`
  return `Thank you ${firstName(o)} for choosing FixZeno. Your ${what} is complete. If anything is not right, just message us and we will help.`
}
// The WhatsApp message for a completed job: thank-you, price, payment, warranty and review link
const completedText = (o) => {
  const r = o.receipt || {}
  const until = warrantyUntil(o)
  return [
    r.thankYou || thankYouNote(o),
    '',
    r.number && `Receipt: ${r.number}`,
    r.discount > 0 && o.price != null && `Price: £${(Number(o.price) + r.discount).toFixed(2)}`,
    r.discount > 0 && `Discount: -£${Number(r.discount).toFixed(2)}`,
    o.price != null && `Final price: £${Number(o.price).toFixed(2)}`,
    r.payment && `Payment: ${PAYMENT_NAMES[r.payment]}`,
    until && `Warranty: ${r.warrantyMonths} month${r.warrantyMonths > 1 ? 's' : ''}, until ${formatDate(until, { year: true })}`,
    '',
    `Your receipt: ${trackLink(o)}`,
    `Please leave us a review: ${reviewLink(o)}`,
    BUSINESS.reviewLink && `Google review: ${BUSINESS.reviewLink}`,
  ].filter((line) => line || line === '').join('\n')
}
export const reviewRequestText = (o) => `Hi ${firstName(o)}, thank you for choosing FixZeno! Could you leave us a quick review? ${reviewLink(o)}`
export const MESSAGES = {
  confirmed: (o) => (o.type === 'accessory' ? `Your order ${o.id} is confirmed. We will let you know when it is on its way.` : o.warrantyOf
    ? `Your warranty claim ${o.id} is accepted. Our technician will visit you: ${visitText(o)}.`
    : `Your repair request ${o.id} is accepted. Technician visit: ${visitText(o)}.`),
  'on-the-way': (o) => (o.type === 'accessory'
    ? `Your order ${o.id} is on its way to you. Details: ${trackLink(o)}`
    : `Your technician is on the way. Booking details: ${trackLink(o)}`),
  repairing: () => 'Your repair has started.',
  completed: completedText,
  cancelled: (o) => `Your booking ${o.id} has been cancelled${o.cancelReason ? ` (${o.cancelReason.toLowerCase()})` : ''}.`,
}

// WhatsApp link with a ready message for the customer
export const whatsappLink = (o, text) => {
  const digits = String(o.customer?.phone || '').replace(/\D/g, '').replace(/^0/, '44')
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : null
}

/* ------------------------------ admin actions ----------------------------- */
const post = (id, path, body) => orderAction(id, path, { method: 'POST', body })
const done = (result) => (result.ok ? { ok: true, order: result.data } : result)

// extra: { slot, reason, completion: { price, discount, parts, partsCost, payment, warrantyMonths, notes } }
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
      price: Number(completion.price), // what the customer pays, after the discount
      discount: Number(completion.discount) || 0,
      parts: completion.parts || '',
      partsCost: completion.partsCost === '' || completion.partsCost == null ? null : Number(completion.partsCost),
      payment: completion.payment,
      warrantyMonths: Number(completion.warrantyMonths),
      notes: completion.notes || '',
      thankYou: (completion.thankYou || '').trim(),
    }
  }
  const result = done(await post(order.id, '/status', body))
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
export const addReview = (order, rating, text) => customerAction(order, '/review', { rating, text: text.trim() })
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
