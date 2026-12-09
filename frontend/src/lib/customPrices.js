// The owner's own prices (Admin -> Settings -> Prices): the price of one repair on one model, and
// services made up by the owner. backend/app/rules.py follows the same steps.
import { custom, hasPrice, priceText } from '../data/prices'

const lower = (s) => String(s || '').trim().toLowerCase()
const MONEY = ['fixed', 'min', 'max', 'from']
export const SERVICE_ID = /^svc-/

export const modelKey = (kind, brand, model, issue) => `${kind}|${brand}|${model}|${issue}`.toLowerCase()
const todayUk = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) // YYYY-MM-DD

// Is this service's discount running today?
export const offerOn = (service, today = todayUk()) => Boolean(service.discount && !(service.discount.until && service.discount.until < today))

const round = (n) => Math.round(n * 100) / 100

// The service's price after its discount and extra charge
export function withOffer(base, service, today) {
  let row = { ...base }
  if (offerOn(service, today)) {
    const { type, value } = service.discount
    MONEY.forEach((k) => { if (row[k] != null) row[k] = round(Math.max(0, row[k] - (type === 'percent' ? (row[k] * value) / 100 : value))) })
  }
  const extra = service.extra?.amount
  if (extra) {
    if (row.free) row = { fixed: extra }
    else MONEY.forEach((k) => { if (row[k] != null) row[k] = round(row[k] + extra) })
  }
  return row
}

const same = (m, device) => m.kind === device.kind && lower(m.brand) === lower(device.brand) && lower(m.model) === lower(device.model)

/*
  What a service costs on a device, as a price row (plus `offer` / `was` when a discount is running),
  or null when it isn't offered there. Without a device (a general list) it shows the usual price.
*/
export function serviceRow(service, device) {
  if (service.active === false) return null
  const own = device ? service.models?.find((m) => same(m, device)) : null
  if (device && service.onlyModels && !own) return null
  let base = own && own.fee != null ? { fixed: own.fee } : { ...service.price }
  if (!device && !hasPrice(base)) {
    const fees = (service.models || []).map((m) => m.fee).filter((f) => f != null)
    if (fees.length) base = { from: Math.min(...fees) } // only the models have prices
  }
  const row = withOffer(base, service)
  if (offerOn(service) && hasPrice(base) && !base.free) return { ...row, offer: service.discount.label || 'Offer', was: priceText(base) }
  return row
}

// Services the owner added that are offered on this device (or all of them without a device)
export const servicesFor = (device) => custom.services.map((s) => ({ service: s, row: serviceRow(s, device) })).filter((x) => x.row)

// The owner's price for one repair: undefined = none set (use the price list), null = "we quote it"
export function customRow(device, issue) {
  if (SERVICE_ID.test(issue)) {
    const service = custom.services.find((s) => s.id === issue)
    const row = service && serviceRow(service, device)
    return row && hasPrice(row) ? row : null
  }
  const own = custom.models[modelKey(device.kind, device.brand, device.model, issue)]
  if (own === undefined) return undefined
  return hasPrice(own) && !own.hidden ? own : null
}

// The name of a service the owner added, even if it was deleted since
export const serviceName = (id) => custom.services.find((s) => s.id === id)?.name || custom.names[id] || ''
