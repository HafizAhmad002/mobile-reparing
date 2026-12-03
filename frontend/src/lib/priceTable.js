// Turns the price list (data/prices.js, editable in Admin → Settings) into the rows of the
// Prices page table: { id, repair, model, price, free, category, issue }
import { phoneBrands, tabletBrands } from '../data/catalog'
import { androidRows, extraRows, iphoneRows, priceText } from '../data/prices'

export const CATEGORIES = [
  { id: 'all', label: 'All repairs' },
  { id: 'screen', label: 'Screen', repair: 'Screen replacement' },
  { id: 'battery', label: 'Battery', repair: 'Battery replacement' },
  { id: 'charging-port', label: 'Charging', repair: 'Charging port repair' },
  { id: 'camera', label: 'Camera', repair: 'Camera repair' },
  { id: 'back-glass', label: 'Back glass', repair: 'Back glass replacement' },
  { id: 'water-damage', label: 'Water damage', repair: 'Water damage diagnosis' },
  { id: 'other', label: 'Other' },
]
const MAIN = CATEGORIES.filter((c) => c.repair)

const lower = (s) => String(s || '').toLowerCase()
const capital = (s) => (/^i[A-Z]/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1)) // not "IPhone"
const money = (row) => (row.free ? 'Free' : priceText(row))

// "Screen replacement — iPhone 8 / 8 Plus / X" -> repair + model
function fromList(row, group) {
  const [head, tail] = row.label.split(' — ')
  const repair = head === 'Screen' ? 'Screen replacement' : head
  let model = row.free || !row.issue ? 'All models' : `All ${group} models`
  if (tail) model = tail === 'all models' ? `All ${group} models` : capital(tail.replaceAll(' / ', ' · '))
  const category = MAIN.some((c) => c.id === row.issue) ? row.issue : 'other'
  return { id: row.id, repair, model, price: money(row), free: Boolean(row.free), category, issue: row.issue }
}

// Does this price-list row apply to any of these models of this brand?
function applies(row, brand, models) {
  if (row.pattern) return brand === 'Samsung' && (!models || models.some((m) => new RegExp(row.pattern).test(m)))
  if (row.brands && !row.brands.map(lower).includes(lower(brand))) return false
  if (row.models && models) return models.some((m) => row.models.map(lower).includes(lower(m)))
  return true
}

const OTHER_PROBLEM = { id: 'other-problem', repair: 'Other problem', model: 'Any model', price: 'After free check', category: 'other', issue: 'Other' }

// All rows for a device kind ('phone' | 'tablet') and brand. models: narrow to these (from the search).
export function priceRows(kind, brand, models) {
  const apple = kind === 'phone' && brand === 'Apple'
  const source = kind === 'phone' ? (apple ? iphoneRows : androidRows) : []
  const group = apple ? 'iPhone' : 'Android'
  const rows = source.filter((r) => !r.hidden && applies(r, brand, models)).map((r) => fromList(r, group))
  // Repairs with no listed price for this device: water damage is always a free check, the rest are quoted
  MAIN.forEach((c) => {
    if (rows.some((r) => r.category === c.id)) return
    const free = c.id === 'water-damage'
    const model = models?.length === 1 ? models[0] : free ? 'All models' : `Your ${kind} model`
    rows.push({ id: `quote-${c.id}`, repair: c.repair, model, price: free ? 'Free' : 'Quoted on request', free, category: c.id, issue: c.id })
  })
  const extras = extraRows.filter((r) => !r.hidden).map((r) => ({ id: r.id, repair: r.label, model: 'All models', price: money(r), free: Boolean(r.free), category: 'other', issue: r.id, extra: true }))
  // Free ones first, otherwise the owner's order
  const ordered = [...rows.filter((r) => r.free), ...rows.filter((r) => !r.free)]
  return { rows: ordered, extras, other: OTHER_PROBLEM }
}

// Which rows to show for a chip: "All repairs" is the price list itself; "Other" adds the extra services
export function pick({ rows, extras, other }, category) {
  if (category === 'all') return [...rows, other]
  if (category === 'other') return [...rows.filter((r) => r.category === 'other'), ...extras, other]
  return rows.filter((r) => r.category === category)
}

// Models matching what was typed. Prefers the chosen brand; otherwise the first brand that has a match.
export function searchModels(kind, brand, query) {
  const words = lower(query).split(/\s+/).filter(Boolean)
  const list = kind === 'phone' ? phoneBrands : tabletBrands
  const hits = list
    .map((b) => ({ brand: b.name, models: b.models.map((m) => m.name).filter((m) => words.every((w) => lower(`${b.name} ${m}`).includes(w))) }))
    .filter((b) => b.models.length)
  const found = hits.find((b) => b.brand === brand) || hits[0]
  if (!found) return null
  // "iPhone 13" typed in full means just that model, not also the 13 Pro and 13 mini
  const exact = found.models.find((m) => lower(m) === lower(query.trim()) || lower(`${found.brand} ${m}`) === lower(query.trim()))
  return exact ? { brand: found.brand, models: [exact] } : found
}

export function bookUrl(kind, brand, row, model) {
  if (row.id === 'other-problem') return '/book?issue=Other'
  if (row.extra) return `/book?issue=${row.issue}`
  return `/book?${new URLSearchParams({ kind, brand, ...(model && { model }), ...(row.issue && { issue: row.issue }) })}`
}
