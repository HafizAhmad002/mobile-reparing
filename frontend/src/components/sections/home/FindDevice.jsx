import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Smartphone, Tablet } from 'lucide-react'
import { H2 } from './HomeHeading'
import { phoneBrands, tabletBrands } from '../../../data/catalog'
import { PHONE_TILES, TABLET_TILES } from '../../../data/deviceBrands'

const POPULAR = 5 // models shown before "Show all"
const MAX_SEARCH = 40

const chip = 'inline-flex min-h-11 items-center rounded-md border border-line bg-white px-4 text-sm font-semibold transition-colors duration-200 hover:border-accent hover:text-accent motion-reduce:transition-none'
const bookUrl = (kind, brand, model) => `/book?${new URLSearchParams({ kind, brand, ...(model && { model }) })}`

function SearchBox({ id, label, value, onChange, placeholder }) {
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">{label}</label>
      <Search size={18} strokeWidth={2} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input id={id} type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="h-12 w-full rounded-lg border border-field bg-white pl-12 pr-4 text-[15px] outline-none focus:border-accent focus:ring-2 focus:ring-accent" />
    </div>
  )
}

export default function FindDevice() {
  const [kind, setKind] = useState('phone')
  const [picked, setPicked] = useState('Apple') // tile name
  const [brandQuery, setBrandQuery] = useState('')
  const [modelQuery, setModelQuery] = useState('')
  const [showAll, setShowAll] = useState(false)

  const tiles = kind === 'phone' ? PHONE_TILES : TABLET_TILES
  const catalog = kind === 'phone' ? phoneBrands : tabletBrands
  const bq = brandQuery.trim().toLowerCase()
  const shownTiles = tiles.filter((t) => t.name.toLowerCase().includes(bq))
  const tile = tiles.find((t) => t.name === picked) || tiles[0]
  const brand = catalog.find((b) => b.id === tile.catalog)

  const mq = modelQuery.trim().toLowerCase()
  const hits = mq
    ? catalog.flatMap((b) => b.models.filter((m) => `${b.name} ${m.name}`.toLowerCase().includes(mq)).map((m) => ({ brand: b.name, model: m.name })))
    : []
  const models = brand ? brand.models : []

  const switchKind = (k) => {
    setKind(k)
    setPicked(k === 'phone' ? 'Apple' : 'Apple iPad')
    setBrandQuery('')
    setModelQuery('')
    setShowAll(false)
  }

  return (
    <section className="band-y tex-b bg-[#F2F4F6]" aria-labelledby="find-title">
      <div className="wrap">
      <div className="grid items-center gap-8 lg:grid-cols-2">
        <div>
          <h2 id="find-title" className={H2}>Find your model</h2>
          <p className="mt-2 text-base text-muted">Know your device? Pick it here and start your booking straight away.</p>
          <div className="mt-5 inline-flex rounded-lg border border-line bg-white p-1" role="group" aria-label="Device type">
            {[['phone', 'Mobile', Smartphone], ['tablet', 'Tablet', Tablet]].map(([k, label, Icon]) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => switchKind(k)}
                className={`inline-flex min-h-11 items-center gap-2 rounded-md px-5 text-sm font-semibold transition-colors ${kind === k ? 'bg-accent text-white' : 'text-ink hover:text-accent'}`}>
                <Icon size={16} strokeWidth={2} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
        </div>
        <img src="/images/home/phones.jpg" alt="Recent iPhone, Samsung and Google Pixel phones, front and back" width="1116" height="311" loading="lazy" className="w-full rounded-sm lg:max-w-[560px] lg:justify-self-end" />
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <SearchBox id="brand-search" label="Search brand" placeholder="Search brand" value={brandQuery} onChange={setBrandQuery} />
        <SearchBox id="model-search" label="Search model" placeholder="Search model, e.g. iPhone 17 Pro" value={modelQuery} onChange={setModelQuery} />
      </div>

      {mq && (
        <div className="mt-4" aria-live="polite">
          {hits.length ? (
            <ul className="flex flex-wrap gap-2.5">
              {hits.slice(0, MAX_SEARCH).map((h) => (
                <li key={`${h.brand}-${h.model}`}><Link to={bookUrl(kind, h.brand, h.model)} className={chip}>{h.brand} {h.model}</Link></li>
              ))}
              {hits.length > MAX_SEARCH && <li className="self-center text-sm text-muted">…{hits.length - MAX_SEARCH} more: type a little more</li>}
            </ul>
          ) : (
            <p className="text-[15px] text-muted">No model found. <Link to="/book" className="font-semibold text-accent underline">Book anyway</Link> and type it in.</p>
          )}
        </div>
      )}

      <ul className="mt-6 grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3.5 lg:grid-cols-8">
        {shownTiles.map((t) => {
          const on = t.name === tile.name
          return (
            <li key={t.name}>
              <button type="button" aria-pressed={on} onClick={() => { setPicked(t.name); setShowAll(false) }}
                className={`flex h-[112px] w-full flex-col items-center justify-center gap-2 rounded-lg border bg-white px-2 shadow-[0_1px_3px_rgba(32,37,34,0.06)] transition-[border-color,box-shadow] duration-200 motion-reduce:transition-none ${on ? 'border-accent ring-1 ring-accent' : 'border-line hover:border-accent hover:shadow-[0_4px_12px_rgba(32,37,34,0.08)]'}`}>
                {t.logo
                  ? <img src={t.logo} alt={t.name} loading="lazy" className="h-[54px] w-full object-contain" />
                  : <span className="grid h-[54px] place-items-center text-accent" aria-hidden="true"><Tablet size={28} /></span>}
                <span className="text-[13px] font-semibold">{t.name}</span>
              </button>
            </li>
          )
        })}
        {!bq && (
          <li>
            <Link to={bookUrl(kind, 'Other')} className="grid h-[112px] place-items-center rounded-lg border border-dashed border-field px-2 text-center text-[13px] font-semibold text-accent hover:border-accent hover:bg-white">
              Other brands →
            </Link>
          </li>
        )}
        {bq && !shownTiles.length && (
          <li className="col-span-full py-4 text-[15px] text-muted">No brand found. <Link to={bookUrl(kind, brandQuery.trim())} className="font-semibold text-accent underline">Book “{brandQuery.trim()}” anyway</Link></li>
        )}
      </ul>

      <div className="mt-8 flex flex-wrap items-center gap-2.5 border-t border-line pt-6" aria-live="polite">
        {brand ? (
          <>
            <p className="mr-2 w-full text-sm font-semibold sm:w-auto">{showAll ? 'All' : 'Popular'} {tile.name.replace(' iPad', '')} models:</p>
            {(showAll ? models : models.slice(0, POPULAR)).map((m) => (
              <Link key={m.id} to={bookUrl(kind, brand.name, m.name)} className={chip}>{m.name}</Link>
            ))}
            {models.length > POPULAR && (
              <button type="button" onClick={() => setShowAll((v) => !v)} className="ml-1 min-h-11 text-sm font-semibold text-accent underline underline-offset-4">
                {showAll ? 'Show fewer' : `Show all ${models.length} models →`}
              </button>
            )}
          </>
        ) : (
          <p className="text-[15px] text-muted">
            We repair {tile.name} devices too. <Link to={bookUrl(kind, tile.name)} className="font-semibold text-accent underline">Tell us your model and book →</Link>
          </p>
        )}
      </div>
      </div>
    </section>
  )
}
