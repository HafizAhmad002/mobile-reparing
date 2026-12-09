// The rows of the Prices page, from the price list (data/prices.js):
// { id, repair, model, price, free, quote, category, issue }
import { phoneBrands, tabletBrands } from '../data/catalog'
import { androidRows, custom, extraRows, hasPrice, iphoneRows, phoneRows, priceText, tabletRows } from '../data/prices'
import { customRow, serviceRow } from './customPrices'
import { findRow } from './pricing'

export const CATEGORIES = [
  { id: 'all', label: 'All repairs' },
  { id: 'screen', label: 'Screen', repair: 'Screen replacement' },
  { id: 'battery', label: 'Battery', repair: 'Battery replacement' },
  { id: 'charging-port', label: 'Charging', repair: 'Charging port repair' },
  { id: 'back-glass', label: 'Back glass', repair: 'Back glass replacement' },
  { id: 'camera', label: 'Camera', repair: 'Camera repair' },
  { id: 'water-damage', label: 'Water damage', repair: 'Water damage check' },
  { id: 'speaker-mic', label: 'Speaker & mic', repair: 'Speaker & microphone repair' },
  { id: 'software-data', label: 'Software', repair: 'Software & data' },
  { id: 'other', label: 'Other' },
]
const MAIN = CATEGORIES.filter((c) => c.repair)
const categoryOf = (issue) => (MAIN.some((c) => c.id === issue) ? issue : 'other')

export const QUOTE = 'We’ll quote it'
const lower = (s) => String(s || '').toLowerCase()
const shown = (row) => (row.free ? 'Free' : row && hasPrice(row) ? `${priceText(row)}${row.was ? ` (was ${row.was})` : ''}` : QUOTE)

const OTHER_PROBLEM = { id: 'other-problem', repair: 'Other problem', model: 'Any model', price: 'After free check', category: 'other', issue: 'Other' }

// Extra services: the usual ones, then the services the owner added that are offered on this device
function extras({ kind, brand, model } = {}) {
  const usual = extraRows.filter((r) => !r.hidden)
    .map((r) => ({ id: r.id, repair: r.label, model: 'All models', price: shown(r), free: Boolean(r.free), category: 'other', issue: r.id, extra: true }))
  const ours = custom.services.flatMap((s) => {
    const listsBrand = s.models?.some((m) => m.kind === kind && lower(m.brand) === lower(brand))
    const row = model ? serviceRow(s, { kind, brand, model }) : s.onlyModels && !listsBrand ? null : serviceRow(s, null)
    if (!row) return []
    return [{ id: s.id, repair: s.name, model: model || (s.onlyModels ? 'Selected models' : 'All models'), price: shown(row), free: Boolean(row.free), quote: !hasPrice(row), offer: row.offer, category: 'other', issue: s.id, extra: true, note: s.description }]
  })
  return [...usual, ...ours]
}

// Tablets: the same price for every model, unless the owner priced a model themselves
function tablet(brand, model) {
  return tabletRows.filter((r) => !r.hidden).map((list) => {
    const mine = model && list.issue ? customRow({ kind: 'tablet', brand, model }, list.issue) : undefined
    const r = mine === undefined ? list : { id: list.id, label: list.label, issue: list.issue, ...(mine || {}) }
    return {
      id: r.id,
      repair: r.label,
      model: model || 'All tablets',
      price: shown(r),
      free: Boolean(r.free),
      quote: !hasPrice(r),
      estimate: r.min != null,
      category: categoryOf(r.issue),
      issue: r.issue || 'Other',
      note: r.issue ? '' : r.label,
    }
  })
}

// One phone model: the exact price of every repair
function phoneModel(brand, model) {
  const rows = MAIN.map((c) => {
    const row = findRow({ kind: 'phone', brand, model }, c.id)
    return { id: `m-${c.id}`, repair: c.repair, model, price: row ? shown(row) : QUOTE, free: Boolean(row?.free), quote: !row, estimate: row?.min != null, category: c.id, issue: c.id }
  })
  // Listed first: what we can price, then what we quote
  return [...rows.filter((r) => !r.quote), ...rows.filter((r) => r.quote)]
}

// The model's proper name (the key holds it in lower case)
const exactName = (brand, lowerModel) => phoneBrands.find((b) => b.name === brand)?.models.find((m) => lower(m.name) === lowerModel)?.name || lowerModel

// "iPhone 16 · 16 Plus" reads better than the full names repeated
function shortModels(models) {
  const [first, ...rest] = models
  const family = first.match(/^(iPhone|Galaxy|Pixel|OnePlus|Moto|Redmi|Poco|Xiaomi) /)?.[0]
  return [first, ...rest.map((m) => (family && m.startsWith(family) ? m.slice(family.length) : m))].join(' · ')
}

// A whole phone brand (no model chosen yet): its price list, repair by repair
function phoneBrand(brand, models) {
  const name = lower(brand)
  const mine = (r) => r.brands?.map(lower).includes(name)
  const listed = phoneRows().filter((r) => r.models && mine(r))
  const covered = new Set(listed.map((r) => r.issue))
  const ours = (name === 'apple' ? iphoneRows : androidRows).filter((r) => !r.models && !covered.has(r.issue) && (!r.brands || mine(r)))
  const wanted = models?.map(lower)
  // Models the owner priced themselves: they leave the shared rows and get a row of their own
  const own = Object.entries(custom.models)
    .map(([key, price]) => ({ key, price, parts: key.split('|') }))
    .filter((o) => o.parts[0] === 'phone' && o.parts[1] === name && (!wanted || wanted.includes(o.parts[2])))
  const ownKeys = new Set(own.map((o) => `${o.parts[2]}|${o.parts[3]}`))

  const rows = [...listed, ...ours].filter((r) => !r.hidden).flatMap((r) => {
    let which = `All ${brand === 'Apple' ? 'iPhone' : brand} models`
    if (r.models) {
      const fit = (wanted ? r.models.filter((m) => wanted.includes(lower(m))) : r.models).filter((m) => !ownKeys.has(`${lower(m)}|${r.issue}`))
      if (!fit.length) return []
      which = shortModels(fit)
    }
    const category = categoryOf(r.issue)
    const repair = MAIN.find((c) => c.id === category)?.repair || r.label
    return [{ id: r.id, repair, model: which, price: shown(r), free: Boolean(r.free), quote: !hasPrice(r), estimate: r.min != null, category, issue: r.issue }]
  })
  own.forEach(({ key, price, parts }) => {
    const category = categoryOf(parts[3])
    const shownModel = models?.find((m) => lower(m) === parts[2]) || exactName(brand, parts[2])
    const free = Boolean(price.free)
    rows.push({ id: `own-${key}`, repair: MAIN.find((c) => c.id === category)?.repair || parts[3], model: shownModel, price: shown(price), free, quote: !hasPrice(price), estimate: price.min != null, category, issue: parts[3] })
  })
  // Repairs with nothing listed for this brand
  MAIN.filter((c) => !rows.some((r) => r.category === c.id)).forEach((c) => {
    const free = c.id === 'water-damage'
    rows.push({ id: `quote-${c.id}`, repair: c.repair, model: models?.length === 1 ? models[0] : 'Your model', price: free ? 'Free' : QUOTE, free, quote: !free, category: c.id, issue: c.id })
  })
  // Priced repairs first, then the ones we quote; each in the order of the buttons above the table
  const order = (r) => { const i = MAIN.findIndex((c) => c.id === r.category); return i < 0 ? MAIN.length : i }
  return rows.sort((a, b) => Number(Boolean(a.quote)) - Number(Boolean(b.quote)) || order(a) - order(b))
}

/*
  Everything for a device kind ('phone' | 'tablet') and brand.
  model: one chosen model (exact prices). models: narrow a brand's list to these (from the search).
*/
export function priceRows(kind, brand, { model = '', models } = {}) {
  const rows = kind === 'tablet' ? tablet(brand, model) : model ? phoneModel(brand, model) : phoneBrand(brand, models)
  return { rows, extras: extras({ kind, brand, model }), other: OTHER_PROBLEM }
}

// Which rows to show for a chip: "All repairs" is the price list itself; "Other" adds the extra services
export function pick({ rows, extras: more, other }, category) {
  if (category === 'all') return [...rows, other]
  if (category === 'other') return [...rows.filter((r) => r.category === 'other'), ...more, other]
  return rows.filter((r) => r.category === category)
}

const brandsOf = (kind) => (kind === 'phone' ? phoneBrands : tabletBrands)

// Models matching what was typed. Prefers the chosen brand; otherwise the first brand that has a match.
export function searchModels(kind, brand, query) {
  const words = lower(query).split(/\s+/).filter(Boolean)
  const hits = brandsOf(kind)
    .map((b) => ({ brand: b.name, models: b.models.map((m) => m.name).filter((m) => words.every((w) => lower(`${b.name} ${m}`).includes(w))) }))
    .filter((b) => b.models.length)
  const found = hits.find((b) => b.brand === brand) || hits[0]
  if (!found) return null
  // "iPhone 13" typed in full means just that model, not also the 13 Pro and 13 mini
  const exact = found.models.find((m) => lower(m) === lower(query.trim()) || lower(`${found.brand} ${m}`) === lower(query.trim()))
  return { ...found, exact: exact || (found.models.length === 1 ? found.models[0] : '') }
}

// The models offered under the search box: the exact one first, then the closest matches
export function suggestions(kind, brand, query, count = 8) {
  const found = searchModels(kind, brand, query)
  if (!found) return []
  const first = found.exact ? [found.exact] : []
  return [...first, ...found.models.filter((m) => m !== found.exact)].slice(0, count).map((model) => ({ brand: found.brand, model }))
}

export function bookUrl(kind, brand, row, model) {
  if (row.id === 'other-problem') return '/book?issue=Other'
  if (row.extra) return `/book?issue=${row.issue}`
  return `/book?${new URLSearchParams({ kind, brand, ...(model && { model }), ...(row.issue && { issue: row.issue }), ...(row.note && { note: row.note }) })}`
}
