import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, MessageCircle, Search, Smartphone, X } from 'lucide-react'
import Button from '../../ui/Button'
import Select from '../../ui/Select'
import { phoneBrands, tabletBrands } from '../../../data/catalog'
import { BUSINESS } from '../../../data/business'
import { SITE } from '../../../data/site'
import { deviceLabel } from '../../../lib/format'
import { CATEGORIES, bookUrl, pick, priceRows, searchModels, suggestions } from '../../../lib/priceTable'
import { useSettings } from '../../../lib/settings'

const label = 'mb-1.5 block text-[13px] font-semibold text-body'
const brandsOf = (kind) => (kind === 'tablet' ? tabletBrands : phoneBrands)
const firstBrand = (kind) => brandsOf(kind)[0].name

function BookButton({ to, name }) {
  return (
    <Link to={to} aria-label={`Book: ${name}`} className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-5 text-[13px] font-semibold text-white transition-colors hover:bg-accent-dark">
      Book <ArrowRight size={14} strokeWidth={2.4} aria-hidden="true" />
    </Link>
  )
}

function Price({ row, className = '' }) {
  const tone = row.free ? 'text-success' : row.quote ? 'font-semibold text-muted' : ''
  return (
    <span className={`${tone} ${className}`}>
      {row.price}
      {row.estimate && <>{' '}<span className="ml-1 whitespace-nowrap rounded bg-tint px-1.5 py-0.5 align-middle text-xs font-semibold text-accent">estimate</span></>}
      {row.offer && <>{' '}<span className="ml-1 whitespace-nowrap rounded bg-accent px-1.5 py-0.5 align-middle text-xs font-semibold text-white">{row.offer}</span></>}
    </span>
  )
}

// The answer for one repair on one model, large and clear
function Result({ row, device, to }) {
  const hasNumber = Boolean(BUSINESS.whatsapp || BUSINESS.phone)
  const ask = `Hi, how much is ${row.repair.toLowerCase()} for my ${device}?`
  const note = row.free ? 'No charge for this one.'
    : row.quote ? 'We look at the fault and give you a price before any work starts.'
      : row.estimate ? 'An estimate from our price list. Your exact price is agreed before any work starts.'
        : 'From our price list. Agreed with you before any work starts.'
  return (
    <div className="mt-2 grid gap-5 rounded-xl bg-tint/70 p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center" aria-live="polite" data-testid="price-result">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-body">{device} · {row.repair}</p>
        <p className={`mt-1 font-bold leading-tight tracking-[-0.02em] text-accent ${row.quote ? 'text-[28px]' : 'text-[40px]'}`}>
          {row.quote ? 'We’ll quote this one' : row.price}
        </p>
        <p className="mt-1.5 text-sm text-muted">{note}</p>
      </div>
      <div className="flex flex-col gap-2.5 sm:flex-row md:flex-col">
        <Button to={to}>Book this repair <ArrowRight size={16} aria-hidden="true" /></Button>
        <Button {...(hasNumber ? { href: `${SITE.whatsapp}?text=${encodeURIComponent(ask)}`, target: '_blank', rel: 'noreferrer' } : { to: '/contact' })} variant="secondary">
          <MessageCircle size={17} aria-hidden="true" /> Ask about it
        </Button>
      </div>
    </div>
  )
}

// "Our Repair Prices": choose phone or tablet, then the brand and model (or type it), then the repair
export default function PriceTable() {
  useSettings() // prices are changed in Admin → Settings
  const [params] = useSearchParams() // /prices?brand=Samsung&model=Galaxy+A54&repair=screen
  const [start] = useState(() => {
    const kind = params.get('kind') === 'tablet' ? 'tablet' : 'phone'
    const brand = brandsOf(kind).find((b) => b.name === params.get('brand'))
    return {
      kind,
      brand: brand?.name || firstBrand(kind),
      model: brand?.models.find((m) => m.name === params.get('model'))?.name || '',
      category: CATEGORIES.find((c) => c.id === params.get('repair'))?.id || 'all',
    }
  })
  const [kind, setKind] = useState(start.kind)
  const [brand, setBrand] = useState(start.brand)
  const [model, setModel] = useState(start.model)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(start.category)

  const q = query.trim()
  const found = q ? searchModels(kind, brand, q) : null
  const shownBrand = found?.brand || brand
  const shownModel = q ? found?.exact || '' : model
  const list = q && !found ? null : priceRows(kind, shownBrand, { model: shownModel, models: found?.models })
  const rows = list ? pick(list, category) : []
  const device = shownModel ? deviceLabel(shownBrand, shownModel) : ''
  const answer = shownModel && category !== 'all' && category !== 'other' ? rows.find((r) => !r.quote) || rows[0] : null
  const offered = q ? suggestions(kind, brand, q).filter((s) => s.model !== shownModel) : [] // the other models that match
  const onlyAnswer = Boolean(answer) && rows.length === 1 // the card says it all: no one-line table under it

  const pickKind = (k) => { setKind(k); setBrand(firstBrand(k)); setModel(''); setQuery('') }
  const pickBrand = (name) => { setBrand(name); setModel(''); setQuery('') }
  const pickModel = (b, m) => { setBrand(b); setModel(m); setQuery('') }
  const current = brandsOf(kind).find((b) => b.name === shownBrand)

  return (
    <div className="rounded-xl border border-line bg-white p-4 sm:p-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.3fr)] lg:items-end lg:gap-4">
        <div className="inline-grid grid-cols-2 self-end rounded-lg bg-band p-1 sm:col-span-2 lg:col-span-1" role="group" aria-label="Device type">
          {[['phone', 'Phones'], ['tablet', 'Tablets']].map(([k, name]) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => pickKind(k)}
              className={`h-10 rounded-md px-6 text-sm font-semibold transition-colors ${kind === k ? 'bg-accent text-white' : 'text-ink hover:text-accent'}`}>
              {name}
            </button>
          ))}
        </div>
        <Select label="Brand" value={shownBrand} onChange={pickBrand} options={brandsOf(kind).map((b) => ({ value: b.name, label: b.name }))} />
        <Select label="Model" placeholder="Choose your model" value={shownModel} searchable onChange={(m) => pickModel(shownBrand, m)}
          options={[{ value: '', label: 'All models' }, ...(current?.models || []).map((m) => ({ value: m.name, label: m.name }))]} />
      </div>

      <div className="mt-3">
        <label htmlFor="price-search" className={label}>Or type your model</label>
        <div className="relative">
          <Search size={17} strokeWidth={2.2} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input id="price-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={kind === 'phone' ? 'e.g. iPhone 14 Pro or A54' : 'e.g. iPad Air or Tab S9'}
            onKeyDown={(e) => { if (e.key === 'Enter' && !shownModel && offered.length) { e.preventDefault(); pickModel(offered[0].brand, offered[0].model) } }}
            className="h-12 w-full rounded-lg border border-field bg-white pl-11 pr-11 text-[15px] outline-none placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent [&::-webkit-search-cancel-button]:hidden" />
          {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted hover:bg-tint hover:text-ink"><X size={15} /></button>}
        </div>
        {offered.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2" aria-label="Matching models">
            {offered.map((s) => (
              <li key={s.model}>
                <button type="button" onClick={() => pickModel(s.brand, s.model)} className="min-h-9 rounded-lg border border-line bg-white px-3 text-[13px] font-semibold hover:border-accent hover:bg-tint">{deviceLabel(s.brand, s.model)}</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]" role="group" aria-label="Repair type">
        {CATEGORIES.map((c) => (
          <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}
            className={`h-11 shrink-0 rounded-lg border px-5 text-sm font-semibold transition-colors ${category === c.id ? 'border-accent bg-accent text-white' : 'border-line bg-white text-body hover:border-accent'}`}>
            {c.label}
          </button>
        ))}
      </div>

      {answer && <Result row={answer} device={device} to={bookUrl(kind, shownBrand, answer, shownModel)} />}

      {list && !shownModel && (
        <p className="mt-3 flex items-center gap-2.5 rounded-lg bg-page px-4 py-3 text-sm font-semibold">
          <Smartphone size={18} className="shrink-0 text-accent" aria-hidden="true" />
          Choose your model to see its own price for each repair.
        </p>
      )}
      <p className="min-h-5 pt-2 text-[13px] text-muted" role="status">
        {device ? `Showing prices for ${device}` : found ? `Showing ${found.brand} models matching “${q}”` : ''}
      </p>

      {onlyAnswer ? null : rows.length ? (
        <>
          <table className="mt-1 w-full table-fixed text-left max-md:hidden">
            <caption className="sr-only">Repair prices</caption>
            <thead>
              <tr className="bg-accent text-sm text-white">
                <th scope="col" className="w-[30%] rounded-tl-lg px-6 py-3.5 font-semibold">Repair</th>
                <th scope="col" className="w-[38%] px-6 py-3.5 font-semibold">Model</th>
                <th scope="col" className="px-6 py-3.5 font-semibold">Price</th>
                <th scope="col" className="w-[136px] rounded-tr-lg px-4 py-3.5"><span className="sr-only">Book</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line hover:bg-page/70">
                  <th scope="row" className="px-6 py-2.5 text-[15px] font-semibold">{r.repair}</th>
                  <td className="px-6 py-2.5 text-sm leading-relaxed text-body">{r.model}</td>
                  <td className="px-6 py-2.5 text-[15px] font-bold"><Price row={r} /></td>
                  <td className="px-4 py-2.5 text-right"><BookButton to={bookUrl(kind, shownBrand, r, shownModel)} name={`${r.repair}, ${r.model}`} /></td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Phones: one card per price */}
          <ul className="mt-1 divide-y divide-line overflow-hidden rounded-xl border border-line md:hidden" aria-label="Repair prices">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold leading-snug">{r.repair}</p>
                  <p className="text-[13px] leading-snug text-muted">{r.model}</p>
                  <p className="mt-0.5 text-[15px] font-bold text-accent"><Price row={r} /></p>
                </div>
                <BookButton to={bookUrl(kind, shownBrand, r, shownModel)} name={`${r.repair}, ${r.model}`} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="mt-1 rounded-xl border border-dashed border-field px-5 py-10 text-center">
          <p className="text-lg font-semibold">No model called “{q}” in our list</p>
          <p className="mt-1 text-sm text-muted">We can still quote it. Tell us the model and the problem.</p>
          <Link to={`/book?${new URLSearchParams({ kind, brand: 'Other', note: q })}`} className="mt-4 inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-6 text-sm font-semibold text-white">Book anyway <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
      )}

      <p className="mt-4 text-[13px] text-muted">Model not listed? We quote it individually — the price is always confirmed before we start.</p>
    </div>
  )
}
