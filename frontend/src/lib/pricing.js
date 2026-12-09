// Works out the price from the client's price list (data/prices.js) for a device + problems.
// It is shown as an estimate: the final price is always confirmed with the customer before work starts.
// backend/app/rules.py follows the same steps.
import { androidRows, custom, extraRows, hasPrice, iphoneRows, money, phoneRows, priceText, tabletRows } from '../data/prices'
import { customRow } from './customPrices'

const lower = (s) => String(s || '').trim().toLowerCase()

// The price-list row for one repair on one device, or null when it has to be quoted.
// The owner's own prices (one model, or a service they made up) come first; { own: false } skips them.
export function findRow({ kind, brand, model }, issue, { own = true } = {}) {
  if (issue === 'unsure') return { free: true }
  if (own) {
    const mine = customRow({ kind, brand, model }, issue)
    if (mine !== undefined) return mine
  }
  // Extra services (data backup, unlocking...) have one price for every device
  const extra = extraRows.find((r) => r.id === issue)
  if (extra) return extra

  // Tablets: one price per repair, whatever the model
  if (kind !== 'phone') return tabletRows.find((r) => r.issue === issue && !r.hidden && hasPrice(r)) || null

  if (issue === 'water-damage') return { free: true } // phones are checked for free

  const name = lower(brand)
  const mine = (r) => r.brands?.map(lower).includes(name)
  // When the spreadsheet prices this repair for this brand, only the customer's model counts
  const listed = phoneRows().filter((r) => r.models && r.issue === issue && mine(r))
  if (listed.length) return listed.find((r) => !r.hidden && r.models.map(lower).includes(lower(model))) || null

  const rows = name === 'apple' ? iphoneRows : androidRows
  return rows.find((r) => !r.models && !r.hidden && r.issue === issue && (!r.brands || mine(r))) || null
}

const QUOTED = { text: 'We’ll quote this one', quote: true }

/*
  What to show for one repair once the customer has picked a brand: the model's own price, or
  (before a model is picked) where that brand's prices start.
  Returns { text, quote?, free?, estimate? }.
*/
export function priceFor({ kind, brand, model }, issue) {
  if (!model && kind === 'phone' && !issue.startsWith('svc-')) {
    const name = lower(brand)
    const listed = phoneRows().filter((r) => r.models && !r.hidden && r.issue === issue && r.brands.map(lower).includes(name))
    // models the owner priced themselves count too
    const own = Object.entries(custom.models).filter(([k, p]) => k.startsWith(`phone|${name}|`) && k.endsWith(`|${issue}`) && hasPrice(p) && !p.free)
    const lows = [...listed, ...own.map(([, p]) => p)].map((r) => r.fixed ?? r.min ?? r.from).filter((n) => n != null)
    if (listed.length && lows.length) return { text: `From ${money(Math.min(...lows))}` }
  }
  const row = findRow({ kind, brand, model }, issue)
  if (!row || !hasPrice(row)) return QUOTED
  if (row.free) return { text: 'Free check', free: true }
  if (!model && kind === 'phone' && !issue.startsWith('svc-')) return { text: `From ${money(row.fixed ?? row.min ?? row.from)}` }
  return { text: priceText(row), estimate: row.min != null, offer: row.offer, was: row.was }
}

const amount = (row, key) => (row.free ? 0 : row[key] ?? row.fixed ?? row.from ?? 0)
const round = (n) => Math.round(n * 100) / 100

// Returns { min, max, plus, known, unknown } or null when none of the problems has a listed price.
//   known   = [{ issue, row }]  problems that have a price
//   unknown = [issue]           problems that will be quoted
export function estimate({ kind, brand, model, issues }) {
  const known = []
  const unknown = []
  ;(issues || []).forEach((issue) => {
    const row = findRow({ kind, brand, model }, issue)
    if (row) known.push({ issue, row })
    else unknown.push(issue)
  })
  if (!known.length) return null
  const sum = (key) => round(known.reduce((n, k) => n + amount(k.row, key), 0))
  return { min: sum('min'), max: sum('max'), plus: known.some((k) => k.row.plus), known, unknown }
}

export function estimateText(est) {
  if (!est) return null
  if (est.max === 0) return 'FREE'
  const more = est.plus ? '+' : ''
  return est.min === est.max ? `${money(est.min)}${more}` : `${money(est.min)} – ${money(est.max)}${more}`
}
