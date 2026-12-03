// Data from the backend (admin lists), plus the few things kept in this browser.
import { useMemo, useSyncExternalStore } from 'react'
import { ADMIN_LOGOUT, api, attempt, clearToken, getToken, setToken } from './api'
import { createResource } from './resource'

const EVENT = 'fp-store'
const readRaw = (key) => localStorage.getItem(key) || ''
const parse = (raw, fallback) => {
  try { return raw ? JSON.parse(raw) : fallback } catch { return fallback }
}
export const write = (key, value) => {
  localStorage.setItem(key, JSON.stringify(value))
  window.dispatchEvent(new Event(EVENT))
}

// React hook for a value kept in this browser: re-renders when it changes (this tab or another).
export function useStored(key, fallback) {
  const raw = useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENT, cb)
      window.addEventListener('storage', cb)
      return () => {
        window.removeEventListener(EVENT, cb)
        window.removeEventListener('storage', cb)
      }
    },
    () => readRaw(key),
    () => '',
  )
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => parse(raw, fallback), [raw])
}

export const STATUSES = [
  { id: 'new', label: 'New' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'on-the-way', label: 'On the way' },
  { id: 'repairing', label: 'Repairing' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
]
export const statusLabel = (id) => STATUSES.find((s) => s.id === id)?.label || id
export const lastFour = (phone) => String(phone || '').replace(/\D/g, '').slice(-4)

/* ----------------------------- my orders ------------------------------ */
// There are no customer accounts. The website remembers which orders were made (or opened) on
// this device, with the last 4 phone digits, so they can be tracked again without typing.
const MY_ORDERS_KEY = 'fp_my_orders'
const cleanMine = (list) => (Array.isArray(list) ? list.filter((o) => o?.id && o?.phone) : [])
export function useMyOrders() {
  const list = useStored(MY_ORDERS_KEY, [])
  return useMemo(() => cleanMine(list), [list])
}
const myOrders = () => cleanMine(parse(readRaw(MY_ORDERS_KEY), []))
export function rememberOrder(id, phone) {
  const digits = lastFour(phone)
  const list = myOrders()
  if (list.some((o) => o.id === id && o.phone === digits)) return
  write(MY_ORDERS_KEY, [{ id, phone: digits }, ...list.filter((o) => o.id !== id)].slice(0, 20))
}
export const forgetOrder = (id) => write(MY_ORDERS_KEY, myOrders().filter((o) => o.id !== id))
export const forgetMyOrders = () => write(MY_ORDERS_KEY, [])

/* ------------------------------ contact form -------------------------- */
// Returns { id, uploadToken } so photos can be added to the message
export const addMessage = ({ name, contact, topic, phoneModel = '', message }) =>
  api('/contact', { method: 'POST', body: { name, contact, topic, phoneModel, message, website: '' } })

/* ------------------------------- admin data --------------------------- */
const admin = (path, options = {}) => api(`/admin${path}`, { ...options, admin: true })

const PAGE = 500
async function loadAllOrders() {
  const all = []
  for (;;) {
    const page = await admin(`/orders?count=${PAGE}&skip=${all.length}`)
    all.push(...page.items)
    if (page.items.length < PAGE || all.length >= page.total) return all
  }
}
export const ordersResource = createResource(loadAllOrders, [])
export const useOrders = () => ordersResource.use()
export const getOrders = () => ordersResource.get()

export const messagesResource = createResource(() => admin('/messages'), [])
export const useMessages = () => messagesResource.use()

export const notificationsResource = createResource(async () => (await admin('/notifications?count=500')).items, [])
export const useNotifications = () => notificationsResource.use()
export const getNotifications = () => notificationsResource.get()

// Put one changed (or new) order into the list without reloading everything
export function saveOrder(order) {
  ordersResource.set((list) => (list.some((o) => o.id === order.id) ? list.map((o) => (o.id === order.id ? order : o)) : [order, ...list]))
  return order
}

// An admin change to one order: PATCH / POST, then show the new version everywhere
export const orderAction = (id, path = '', options = {}) =>
  attempt(async () => saveOrder(await admin(`/orders/${id}${path}`, options)))

export function updateOrder(id, patch) {
  const { reviewRequestedAt, ...body } = patch
  if (reviewRequestedAt) body.reviewRequested = true
  return orderAction(id, '', { method: 'PATCH', body })
}

export const deleteOrder = (id) =>
  attempt(async () => {
    await admin(`/orders/${id}`, { method: 'DELETE' })
    ordersResource.set((list) => list.filter((o) => o.id !== id))
  })

export function setMessageRead(id, read = true) {
  messagesResource.set((list) => list.map((m) => (m.id === id ? { ...m, read } : m)))
  return attempt(() => admin(`/messages/${id}/read?read=${read}`, { method: 'POST' }))
}

export const deleteMessage = (id) =>
  attempt(async () => {
    await admin(`/messages/${id}`, { method: 'DELETE' })
    messagesResource.set((list) => list.filter((m) => m.id !== id))
  })

export function markNotificationRead(id) {
  notificationsResource.set((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)))
  return attempt(() => admin(`/notifications/${id}/read`, { method: 'POST' }))
}
export function markAllNotificationsRead() {
  notificationsResource.set((list) => list.map((n) => ({ ...n, read: true })))
  return attempt(() => admin('/notifications/read-all', { method: 'POST' }))
}

/* --------------------------- admin preferences -------------------------- */
// desktop: show browser notifications when the tab is hidden; sound: play a short sound;
// emailOrders: email the admin for new orders (needs the SMTP settings on the server)
const NO_PREFS = { desktop: false, sound: false, emailOrders: false }
export const prefsResource = createResource(() => admin('/preferences'), NO_PREFS)
export const useAdminPrefs = () => prefsResource.use()
export const getAdminPrefs = () => prefsResource.get()
export function setAdminPrefs(patch) {
  const next = { ...prefsResource.get(), ...patch }
  prefsResource.set(next)
  return attempt(() => admin('/preferences', { method: 'PUT', body: next }))
}

/* ------------------------------ admin login ------------------------------ */
export const isAdminUnlocked = () => Boolean(getToken())
export async function adminLogin(email, password) {
  const result = await api('/auth/login', { method: 'POST', body: { email, password } })
  setToken(result.token)
}
// Forget everything the admin loaded
export function clearAdminData() {
  ;[ordersResource, messagesResource, notificationsResource, prefsResource].forEach((r) => r.reset())
}
export function lockAdmin() {
  clearToken()
  window.dispatchEvent(new Event(ADMIN_LOGOUT))
}
