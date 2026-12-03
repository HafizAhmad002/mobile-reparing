import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Search, X } from 'lucide-react'
import Select from '../../ui/Select'
import { phoneBrands, tabletBrands } from '../../../data/catalog'
import { CATEGORIES, bookUrl, pick, priceRows, searchModels } from '../../../lib/priceTable'
import { useSettings } from '../../../lib/settings'

const label = 'mb-1.5 block text-[13px] font-bold text-body'

function BookButton({ to, name }) {
  return (
    <Link to={to} aria-label={`Book: ${name}`} className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-5 text-[13px] font-bold text-white transition-colors hover:bg-accent-dark">
      Book <ArrowRight size={14} strokeWidth={2.4} aria-hidden="true" />
    </Link>
  )
}

// "Our Repair Prices": choose phone or tablet, a brand or a model, and a kind of repair
export default function PriceTable() {
  useSettings() // prices are changed in Admin → Settings
  const [kind, setKind] = useState('phone')
  const [brand, setBrand] = useState('Apple')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')

  const brands = kind === 'phone' ? phoneBrands : tabletBrands
  const q = query.trim()
  const found = q ? searchModels(kind, brand, q) : null
  const shownBrand = found?.brand || brand
  const exact = found?.models.length === 1 ? found.models[0] : ''
  const rows = q && !found ? [] : pick(priceRows(kind, shownBrand, found?.models), category)

  const pickKind = (k) => { setKind(k); setBrand(k === 'phone' ? 'Apple' : 'Apple iPad'); setQuery('') }

  return (
    <div className="rounded-xl border border-line bg-white p-4 sm:p-6">
      <div className="grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-[auto_230px_minmax(0,1fr)] lg:items-end lg:gap-4">
        <div className="inline-grid grid-cols-2 self-end rounded-lg bg-band p-1" role="group" aria-label="Device type">
          {[['phone', 'Phones'], ['tablet', 'Tablets']].map(([k, name]) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => pickKind(k)}
              className={`h-10 rounded-md px-6 text-sm font-bold transition-colors ${kind === k ? 'bg-accent text-white' : 'text-ink hover:text-accent'}`}>
              {name}
            </button>
          ))}
        </div>
        <Select label="Brand" value={shownBrand} onChange={(v) => { setBrand(v); setQuery('') }} options={brands.map((b) => ({ value: b.name, label: b.name }))} />
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor="price-search" className={label}>Search model</label>
          <div className="relative">
            <Search size={17} strokeWidth={2.2} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input id="price-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. iPhone 14 Pro"
              className="h-12 w-full rounded-lg border border-field bg-white pl-11 pr-11 text-[15px] outline-none placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent [&::-webkit-search-cancel-button]:hidden" />
            {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted hover:bg-tint hover:text-ink"><X size={15} /></button>}
          </div>
        </div>
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]" role="group" aria-label="Repair type">
        {CATEGORIES.map((c) => (
          <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}
            className={`h-11 shrink-0 rounded-lg border px-5 text-sm font-semibold transition-colors ${category === c.id ? 'border-accent bg-accent text-white' : 'border-line bg-white text-body hover:border-accent'}`}>
            {c.label}
          </button>
        ))}
      </div>

      <p className="min-h-5 pt-2 text-[13px] text-muted" role="status">
        {found ? `Showing prices for ${found.brand} ${exact || `models matching “${q}”`}` : ''}
      </p>

      {rows.length ? (
        <>
          <table className="mt-1 w-full table-fixed text-left max-md:hidden">
            <caption className="sr-only">Repair prices</caption>
            <thead>
              <tr className="bg-accent text-sm text-white">
                <th scope="col" className="w-[34%] rounded-tl-lg px-6 py-3.5 font-bold">Repair</th>
                <th scope="col" className="w-[38%] px-6 py-3.5 font-bold">Model</th>
                <th scope="col" className="px-6 py-3.5 font-bold">Price</th>
                <th scope="col" className="w-[136px] rounded-tr-lg px-4 py-3.5"><span className="sr-only">Book</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line hover:bg-page/70">
                  <th scope="row" className="px-6 py-2.5 text-[15px] font-bold">{r.repair}</th>
                  <td className="px-6 py-2.5 text-[15px] text-body">{r.model}</td>
                  <td className={`px-6 py-2.5 text-[15px] font-extrabold ${r.free ? 'text-success' : ''}`}>{r.price}</td>
                  <td className="px-4 py-2.5 text-right"><BookButton to={bookUrl(kind, shownBrand, r, exact)} name={`${r.repair}, ${r.model}`} /></td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Phones: one card per price */}
          <ul className="mt-1 divide-y divide-line overflow-hidden rounded-xl border border-line md:hidden" aria-label="Repair prices">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-bold leading-snug">{r.repair}</p>
                  <p className="text-[13px] text-muted">{r.model}</p>
                  <p className={`mt-0.5 text-[15px] font-extrabold ${r.free ? 'text-success' : 'text-accent'}`}>{r.price}</p>
                </div>
                <BookButton to={bookUrl(kind, shownBrand, r, exact)} name={`${r.repair}, ${r.model}`} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="mt-1 rounded-xl border border-dashed border-field px-5 py-10 text-center">
          <p className="text-lg font-bold">No model called “{q}” in our list</p>
          <p className="mt-1 text-sm text-muted">We can still quote it. Tell us the model and the problem.</p>
          <Link to={`/book?${new URLSearchParams({ kind, brand: 'Other', note: q })}`} className="mt-4 inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-6 text-sm font-bold text-white">Book anyway <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
      )}

      <p className="mt-4 text-[13px] text-muted">Model not listed? We quote it individually — the price is always confirmed before we start.</p>
    </div>
  )
}
