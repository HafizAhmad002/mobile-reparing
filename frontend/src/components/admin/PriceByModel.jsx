import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import Select from '../ui/Select'
import { phoneBrands, tabletBrands } from '../../data/catalog'
import { extraRows, hasPrice, priceText } from '../../data/prices'
import { modelKey } from '../../lib/customPrices'
import { findRow } from '../../lib/pricing'
import { CATEGORIES } from '../../lib/priceTable'
import { PriceInput, Help } from './priceInputs'

const brandsOf = (kind) => (kind === 'tablet' ? tabletBrands : phoneBrands)
const REPAIRS = [
  ...CATEGORIES.filter((c) => c.repair).map((c) => ({ id: c.id, label: c.repair })),
  ...extraRows.filter((r) => !r.hidden).map((r) => ({ id: r.id, label: r.label })),
]
const listText = (row) => (!row ? 'We quote it' : row.free ? 'Free' : hasPrice(row) ? priceText(row) : 'We quote it')
const ownText = (doc) => listText(doc)
// The price to start from when the owner changes a price: the one on the list now
const startFrom = (row) => {
  if (!row) return { fixed: 0 }
  if (row.free) return { free: true }
  const { min, max, fixed, from, plus } = row
  return Object.fromEntries(Object.entries({ min, max, fixed, from, plus }).filter(([, v]) => v != null))
}

// Admin: every phone and tablet, each repair with its own price
export default function PriceByModel({ value, onChange }) {
  const [kind, setKind] = useState('phone')
  const brands = brandsOf(kind)
  const [brandName, setBrandName] = useState(brands[0].name)
  const brand = brands.find((b) => b.name === brandName) || brands[0]
  const [model, setModel] = useState(brand.models[0].name)
  const device = { kind, brand: brand.name, model }

  const pickKind = (k) => {
    const first = brandsOf(k)[0]
    setKind(k); setBrandName(first.name); setModel(first.models[0].name)
  }
  const pickBrand = (name) => { setBrandName(name); setModel(brands.find((b) => b.name === name).models[0].name) }

  const set = (issue, doc) => onChange({ ...value, [modelKey(kind, brand.name, model, issue)]: doc })
  const reset = (issue) => { const { [modelKey(kind, brand.name, model, issue)]: _gone, ...rest } = value; onChange(rest) }
  const mine = Object.keys(value).filter((k) => k.startsWith(`${kind}|${brand.name}|${model}|`.toLowerCase())).length
  const all = useMemo(() => Object.entries(value).map(([key, doc]) => ({ key, doc, parts: key.split('|') })), [value])

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Phones or tablets">
        {[['phone', 'Phones'], ['tablet', 'Tablets']].map(([id, label]) => (
          <button key={id} type="button" aria-pressed={kind === id} onClick={() => pickKind(id)}
            className={`h-10 rounded-lg px-4 text-sm font-semibold transition-colors ${kind === id ? 'bg-accent text-white' : 'bg-page text-body hover:bg-line'}`}>{label}</button>
        ))}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Select label="Brand" value={brand.name} onChange={pickBrand} options={brands.map((b) => ({ value: b.name, label: b.name }))} />
        <Select label="Model" value={model} onChange={setModel} options={brand.models.map((m) => ({ value: m.name, label: m.name }))} />
      </div>
      <Help>Each model has its own price list. A price you change here is used on the Prices page, the Services page and for booking estimates, for this model only.</Help>

      <h3 className="mt-6 text-base font-bold tracking-[-0.02em]">{brand.name} {model}{mine > 0 && <span className="ml-2 rounded bg-tint px-1.5 py-0.5 align-middle text-xs font-semibold text-accent">{mine} CHANGED</span>}</h3>
      <ul className="mt-2" data-testid="model-prices">
        {REPAIRS.map(({ id, label }) => {
          const own = value[modelKey(kind, brand.name, model, id)]
          const list = findRow(device, id, { own: false })
          return (
            <li key={id} className="grid gap-2 border-b border-line py-3 last:border-0 sm:grid-cols-[1fr_minmax(0,430px)] sm:items-center sm:gap-4" data-repair={id}>
              <div>
                <p className="text-sm font-semibold">{label}{own && <span className="ml-1.5 rounded bg-tint px-1.5 py-0.5 text-xs font-semibold text-accent">CHANGED</span>}</p>
                <p className="text-xs text-muted">Price list: {listText(list)}</p>
              </div>
              {own ? (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="min-w-0 flex-1"><PriceInput label={`${label} on ${model}`} value={own} onChange={(doc) => set(id, doc)} /></div>
                  <button type="button" onClick={() => reset(id)} className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-muted hover:text-accent"><RotateCcw size={14} aria-hidden="true" /> Back to list price</button>
                </div>
              ) : (
                <div><button type="button" onClick={() => set(id, startFrom(list))} aria-label={`Change the price of ${label} on ${model}`} className="h-10 rounded-lg border border-field px-4 text-sm font-semibold hover:border-accent hover:text-accent">Change price</button></div>
              )}
            </li>
          )
        })}
      </ul>

      {all.length > 0 && (
        <details className="mt-6 rounded-xl bg-page p-4">
          <summary className="cursor-pointer text-sm font-semibold">All prices you changed ({all.length})</summary>
          <ul className="mt-3 max-h-72 space-y-1 overflow-auto text-sm">
            {all.map(({ key, doc, parts }) => (
              <li key={key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
                <span className="min-w-0">{brandsOf(parts[0]).find((b) => b.name.toLowerCase() === parts[1])?.name || parts[1]} {brandsOf(parts[0]).flatMap((b) => b.models).find((m) => m.name.toLowerCase() === parts[2])?.name || parts[2]} · {REPAIRS.find((r) => r.id === parts[3])?.label || parts[3]}</span>
                <span className="font-semibold">{ownText(doc)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
