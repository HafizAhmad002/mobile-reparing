// Business settings the owner can change in Admin → Settings:
// working hours, repair length, start location, service area and prices.
//
// The defaults live in data/schedule.js, data/areas.js and data/prices.js. The saved values come
// from the backend and are copied INTO those objects, so every page that already uses
// SCHEDULE / SERVICE_AREA / the price rows sees the new values without any other code changes.
import { useSyncExternalStore } from 'react'
import { api, attempt } from './api'
import { SCHEDULE } from '../data/schedule'
import { SERVICE_AREA } from '../data/areas'
import { BUSINESS } from '../data/business'
import { SITE } from '../data/site'
import { formatUkPhone, normaliseUkPhone } from './format'
import { androidRows, custom, extraRows, honorRows, iphoneRows, motorolaRows, oneplusRows, oppoRows, pixelRows, samsungRows, tabletRows, xiaomiRows } from '../data/prices'

const PRICE_FIELDS = ['free', 'min', 'max', 'fixed', 'from', 'hidden'] // hidden: not shown on the website

export const PRICE_GROUPS = [
  { id: 'iphone', label: 'iPhone', rows: iphoneRows },
  { id: 'samsung', label: 'Samsung', rows: samsungRows },
  { id: 'pixel', label: 'Google Pixel', rows: pixelRows },
  { id: 'oneplus', label: 'OnePlus', rows: oneplusRows },
  { id: 'oppo', label: 'Oppo', rows: oppoRows },
  { id: 'motorola', label: 'Motorola', rows: motorolaRows },
  { id: 'xiaomi', label: 'Xiaomi / Redmi / Poco', rows: xiaomiRows },
  { id: 'honor', label: 'Honor / Huawei', rows: honorRows },
  { id: 'tablet', label: 'Tablets', rows: tabletRows },
  { id: 'android', label: 'Other Android', rows: androidRows },
  { id: 'extras', label: 'Extra services', rows: extraRows },
]
const allRows = PRICE_GROUPS.flatMap((g) => g.rows)

const clone = (v) => JSON.parse(JSON.stringify(v))
const pricePart = (row) => Object.fromEntries(PRICE_FIELDS.filter((k) => row[k] !== undefined && row[k] !== null).map((k) => [k, row[k]]))

// The original values (used by the Settings screen to mark what was changed)
export const DEFAULTS = {
  schedule: clone(SCHEDULE),
  area: clone(SERVICE_AREA),
  business: clone(BUSINESS),
  prices: Object.fromEntries(allRows.map((r) => [r.id, pricePart(r)])),
  modelPrices: {},
  services: [],
}

const SITE_DEFAULTS = clone(SITE)
// The owner's phone, WhatsApp, email and hours, used all over the website
function applyContact() {
  const { phone, whatsapp, email, hours, instagram, facebook } = BUSINESS
  SITE.phone = phone ? formatUkPhone(phone) : SITE_DEFAULTS.phone
  SITE.phoneLink = phone ? `tel:${phone}` : SITE_DEFAULTS.phoneLink
  // Only the WhatsApp number the owner entered (never the phone number): without one, the chat
  // buttons open the contact form. "07700 900123" becomes 447700900123, as wa.me needs.
  SITE.whatsapp = whatsapp ? `https://wa.me/${(normaliseUkPhone(whatsapp) || whatsapp).replace(/\D/g, '')}` : SITE_DEFAULTS.whatsapp
  SITE.whatsappNumber = whatsapp ? formatUkPhone(whatsapp) : ''
  SITE.email = email || SITE_DEFAULTS.email
  SITE.emailLink = email ? `mailto:${email}` : SITE_DEFAULTS.emailLink
  SITE.hours = hours || SITE_DEFAULTS.hours
  SITE.instagram = socialLink(instagram, 'https://instagram.com/')
  SITE.facebook = socialLink(facebook, 'https://facebook.com/')
}

// A social link must be a full address, or it would open a page on this website. Accepts
// "https://instagram.com/x", "instagram.com/x" and "@x" / "x".
function socialLink(value, home) {
  const text = String(value || '').trim()
  if (!text) return ''
  if (/^https?:\/\//i.test(text)) return text
  if (/^[\w-]+(\.[\w-]+)+\//.test(text)) return `https://${text}`
  return `${home}${text.replace(/^@/, '')}`
}

let version = 0
const listeners = new Set()

// Copy the backend's settings into the shared objects. s: { schedule, area, business, prices }
function apply(s) {
  Object.assign(SCHEDULE, clone(s.schedule))
  Object.assign(SERVICE_AREA, clone(s.area))
  Object.assign(BUSINESS, clone(s.business))
  applyContact()
  custom.models = s.modelPrices || {}
  custom.services = s.services || []
  custom.names = s.serviceNames || {}
  const saved = Object.fromEntries(Object.values(s.prices).flat().map((row) => [row.id, pricePart(row)]))
  allRows.forEach((row) => {
    if (!saved[row.id]) return
    PRICE_FIELDS.forEach((k) => delete row[k])
    Object.assign(row, saved[row.id])
  })
  version += 1
  listeners.forEach((fn) => fn())
}

// Re-render when the settings change
export const useSettings = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn) }, () => version)

// For visitors. If the server can't be reached the built-in values are shown.
export async function loadPublicSettings(timeoutMs = 4000) {
  try {
    apply(await api('/settings', { signal: AbortSignal.timeout(timeoutMs) }))
  } catch { /* keep the defaults */ }
}
// For the admin: includes the private start location
export const loadAdminSettings = async () => apply(await api('/admin/settings', { admin: true }))

// Current values as one editable object (what the Settings form starts from)
export function currentSettings() {
  return {
    schedule: clone(SCHEDULE),
    area: clone(SERVICE_AREA),
    business: clone(BUSINESS),
    prices: Object.fromEntries(allRows.map((r) => [r.id, pricePart(r)])),
    modelPrices: clone(custom.models),
    services: clone(custom.services),
  }
}

const send = (options) => attempt(async () => apply(await api('/admin/settings', { ...options, admin: true })))
// Send only the parts that changed, e.g. { schedule }
export const saveSettings = (change) => send({ method: 'PUT', body: change })
export const resetSettings = () => send({ method: 'DELETE' })

// Change part of the schedule settings (e.g. time off) without touching the rest
export const updateSchedule = (patch) => saveSettings({ schedule: { ...clone(SCHEDULE), ...patch } })
