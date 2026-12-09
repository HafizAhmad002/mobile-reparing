// Prices supplied by the client (GBP).
//
// priceList.json holds the two price spreadsheets (phones per model, tablets per repair). It is
// written by `python tools/import_prices.py` — don't edit it by hand. Small changes are made in
// Admin → Settings. The rows below it cover repairs the spreadsheets don't list.
//
// Row shapes:
//   { fixed }            one price, e.g. £70
//   { min, max, plus }   a range, e.g. £55 – £280+
//   { from }             "From £15"
//   { free: true }       FREE
//   none of these        quoted for the customer
// `models` + `brands`: the phones a spreadsheet row applies to. `issue`: the repair on the booking page.
import list from './priceList.json'

export const iphoneRows = [
  ...list.phone.iphone,
  { id: 'ip-camera', label: 'Camera lens / rear camera', min: 30, max: 60, issue: 'camera' },
  { id: 'ip-water', label: 'Water damage diagnosis', free: true, issue: 'water-damage' },
  { id: 'ip-labour', label: 'Labour only (no parts needed)', fixed: 15, photo: 'parts' },
]
export const samsungRows = list.phone.samsung
export const pixelRows = list.phone.pixel
export const oneplusRows = list.phone.oneplus
export const oppoRows = list.phone.oppo
export const motorolaRows = list.phone.motorola
export const xiaomiRows = list.phone.xiaomi
export const honorRows = list.phone.honor
export const tabletRows = list.tablet

// Android phones: back glass and diagnosis for all of them; the other rows only apply to brands
// the spreadsheet has no prices for (a brand's own list always wins).
export const androidRows = [
  { id: 'an-screen-budget', label: 'Screen — budget Android phones', min: 25, max: 45, issue: 'screen', brands: ['Infinix', 'Tecno', 'Itel', 'Realme', 'Nokia'] },
  { id: 'an-battery', label: 'Battery replacement', min: 22, max: 35, issue: 'battery' },
  { id: 'an-port', label: 'Charging port', min: 25, max: 40, issue: 'charging-port' },
  { id: 'an-back', label: 'Back cover / camera glass', min: 20, max: 45, issue: 'back-glass' },
  { id: 'an-diag', label: 'Diagnosis & software update', free: true, issue: 'software-data', photo: 'phone-laptop' },
]

export const extraRows = [
  { id: 'ex-health', label: 'Full phone health check', free: true, photo: 'repair-mat', icon: 'ClipboardList' },
  { id: 'ex-backup', label: 'Data backup / transfer', fixed: 10, photo: 'backup', icon: 'HardDrive' },
  { id: 'ex-unlock', label: 'Phone unlocking', min: 15, max: 30, photo: 'phone-laptop', icon: 'Unlock' },
  { id: 'ex-protector', label: 'Screen protector installation', min: 5, max: 10, photo: 'protector', icon: 'ShieldCheck' },
  { id: 'ex-minor', label: 'Minor repair / quick fix', from: 15, photo: 'parts', icon: 'Wrench' },
  { id: 'ex-collect', label: 'Collection & delivery (local)', free: true, photo: 'on-the-go', icon: 'Truck' },
]

// Every phone price row (the spreadsheet's and ours)
export const phoneRows = () => [iphoneRows, samsungRows, pixelRows, oneplusRows, oppoRows, motorolaRows, xiaomiRows, honorRows, androidRows].flat()

// What the owner added in Admin -> Settings -> Prices (copied in by lib/settings.js):
//   models:   the price of one repair on one model, e.g. 'phone|apple|iphone 13|screen': { fixed: 49 }
//             (an empty price means "we quote it")
//   services: services the owner made up, with their own price, discount, extra charge and models
//   names:    every service name ever saved, so an old order still shows the name of a deleted service
export const custom = { models: {}, services: [], names: {} }

export const money = (n) => `£${Number.isInteger(n) ? n : Number(n).toFixed(2)}`

// A row with no price at all is quoted for the customer
export const hasPrice = (row) => Boolean(row.free) || [row.fixed, row.from, row.min].some((v) => v != null)

// "£35 – £45", "£55 – £280+", "From £15", "£70", "FREE" or "Quote"
export function priceText(row) {
  if (row.free) return 'FREE'
  if (row.from != null) return `From ${money(row.from)}`
  if (row.fixed != null) return money(row.fixed)
  if (row.min == null) return 'Quote'
  const more = row.plus ? '+' : ''
  if (row.min === row.max) return `${money(row.min)}${more}`
  return `${money(row.min)} – ${money(row.max)}${more}`
}

// The lowest listed phone price for a repair (shown as "From £…"), or null
export function lowestPhonePrice(issue) {
  const prices = phoneRows()
    .filter((r) => r.issue === issue && !r.hidden && !r.free)
    .map((r) => r.fixed ?? r.min ?? r.from)
    .filter((n) => n != null)
  return prices.length ? Math.min(...prices) : null
}

// Same rows with the FREE ones first (order otherwise unchanged). For display only:
// lib/pricing.js reads the original order.
export const freeFirst = (rows) => [...rows].sort((a, b) => Number(!!b.free) - Number(!!a.free))
