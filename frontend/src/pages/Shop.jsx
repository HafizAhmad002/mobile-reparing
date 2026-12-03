import { useEffect, useState } from 'react'
import {
  ArrowRight, BadgeCheck, BatteryCharging, Cable, Headphones, Heart, LayoutGrid, Package,
  Plug, Search, SearchX, ShieldCheck, ShoppingCart, Smartphone, Truck, Wallet, X,
} from 'lucide-react'
import PhotoHero from '../components/PhotoHero'
import ProductCard from '../components/sections/shop/ProductCard'
import Button from '../components/ui/Button'
import Select from '../components/ui/Select'
import TileBar from '../components/ui/TileBar'
import { H2 } from '../components/sections/home/HomeHeading'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { accessories } from '../data/accessories'
import { SITE } from '../data/site'
import { useCatalog } from '../lib/stock'
import { money, openCart, useCart, useCartOpen, useSaved } from '../lib/cart'

const GROUPS = [
  { key: 'all', name: 'All', Icon: LayoutGrid },
  { key: 'cases', name: 'Cases', Icon: Smartphone },
  { key: 'chargers', name: 'Chargers', Icon: Plug },
  { key: 'cables', name: 'Cables', Icon: Cable },
  { key: 'earphones', name: 'Earphones', Icon: Headphones },
  { key: 'powerbanks', name: 'Power banks', Icon: BatteryCharging },
  { key: 'protectors', name: 'Screen protectors', Icon: ShieldCheck },
  { key: 'other', name: 'Other', Icon: Package },
]

const SORTS = [
  { value: 'recommended', label: 'Sort: Recommended' },
  { value: 'low', label: 'Price: low to high' },
  { value: 'high', label: 'Price: high to low' },
  { value: 'name', label: 'Name: A to Z' },
]
// Items without a price go last in both price orders
const compare = {
  low: (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity),
  high: (a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity),
  name: (a, b) => a.name.localeCompare(b.name),
}

const PROMO = ['case-clear', 'cable-usbc', 'charger-wall', 'earphones']

const FEATURES = [
  { Icon: BadgeCheck, title: 'Good quality', text: 'Checked before we sell' },
  { Icon: Truck, title: 'We bring it', text: 'To your door' },
  { Icon: Wallet, title: 'No payment now', text: 'You pay when we hand it over' },
]

function Hero({ onShop, count }) {
  return (
    <PhotoHero
      title="Phone"
      highlight="Accessories"
      text="Cases, screen glass, chargers, cables and more for your phone and tablet."
      image="/images/accessories/hero-desk.jpg"
      actions={(
        <>
          <Button size="lg" variant="white" onClick={onShop}>Shop Accessories <ArrowRight size={17} aria-hidden="true" /></Button>
          <Button size="lg" variant="outline" onClick={openCart}>View Cart{count ? ` (${count})` : ''}</Button>
        </>
      )}
      features={FEATURES}
    />
  )
}

// On phones and desktops alike: once something is in the cart, a bar leads to it.
// It steps aside near the footer, so it never covers the footer's links.
function CartBar({ count, total }) {
  const open = useCartOpen()
  const [atEnd, setAtEnd] = useState(false)
  useEffect(() => {
    const footer = document.querySelector('footer')
    if (!footer) return
    const watch = new IntersectionObserver(([e]) => setAtEnd(e.isIntersecting))
    watch.observe(footer)
    return () => watch.disconnect()
  }, [])
  if (!count || open || atEnd) return null
  return (
    <div className="fixed bottom-4 left-4 right-24 z-40 sm:left-1/2 sm:right-auto sm:w-[420px] sm:-translate-x-1/2">
      <button type="button" onClick={openCart} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl bg-accent px-5 text-left text-white shadow-[0_18px_40px_-18px_rgba(14,15,19,0.7)]">
        <span className="flex items-center gap-2 text-sm font-bold"><ShoppingCart size={18} aria-hidden="true" /> {count} {count === 1 ? 'item' : 'items'}{total != null ? ` · ${money(total)}` : ''}</span>
        <span className="flex items-center gap-1.5 text-sm font-extrabold">View cart <ArrowRight size={15} aria-hidden="true" /></span>
      </button>
    </div>
  )
}

export default function Shop() {
  useDocumentTitle('Phone Accessories — FixPoint Manchester', 'Good-quality phone accessories in Manchester: cases, screen glass, cables, chargers and more.')
  const catalog = useCatalog() // prices and stock from the server; sold-out items are hidden
  const cart = useCart()
  const saved = useSaved()
  const [group, setGroup] = useState('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('recommended')
  const [onlySaved, setOnlySaved] = useState(false)

  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const list = accessories
    .filter((a) => !catalog || catalog[a.id])
    .filter((a) => group === 'all' || a.group === group)
    .filter((a) => !onlySaved || saved.includes(a.id))
    .filter((a) => words.every((w) => `${a.name} ${a.text}`.toLowerCase().includes(w)))
    .map((a) => ({ ...a, price: catalog?.[a.id]?.price ?? null }))
    .sort(compare[sort] || ((a, b) => a.rank - b.rank))

  const showSaved = onlySaved && saved.length > 0
  useEffect(() => { if (!saved.length) setOnlySaved(false) }, [saved.length])
  const toList = () => document.getElementById('shop-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const reset = () => { setQuery(''); setGroup('all'); setOnlySaved(false) }

  return (
    <>
      <Hero onShop={toList} count={cart.count} />

      <div id="shop-list" className="wrap scroll-mt-[60px] pt-10">
        <TileBar tiles={GROUPS} active={group} onSelect={setGroup} label="Accessory types" columns="xl:grid-cols-8 xl:gap-3" />

        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <h2 className={H2}>Shop Accessories</h2>
          <Button onClick={openCart}><ShoppingCart size={17} aria-hidden="true" /> View Cart{cart.count ? ` (${cart.count})` : ''}</Button>
        </div>
        <p className="mt-2 text-[15px] leading-relaxed text-muted sm:text-base">Add what you need to your cart. We confirm the price and bring it to you — no payment online.</p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <label htmlFor="shop-search" className="sr-only">Search accessories</label>
            <Search size={19} strokeWidth={2} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input id="shop-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search accessories, e.g. USB-C cable"
              className="h-14 w-full rounded-lg border border-field bg-white pl-14 pr-12 text-base outline-none placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent [&::-webkit-search-cancel-button]:hidden" />
            {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-2.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-md text-muted hover:bg-tint hover:text-ink"><X size={16} /></button>}
          </div>
          {saved.length > 0 && (
            <button type="button" aria-pressed={showSaved} onClick={() => setOnlySaved((v) => !v)}
              className={`inline-flex h-14 items-center justify-center gap-2 rounded-lg border px-5 text-sm font-bold ${showSaved ? 'border-accent bg-accent text-white' : 'border-field bg-white hover:border-accent'}`}>
              <Heart size={17} aria-hidden="true" /> Saved ({saved.length})
            </button>
          )}
          <Select ariaLabel="Sort accessories" value={sort} onChange={setSort} options={SORTS} className="sm:w-[230px] [&_button]:!min-h-14" />
        </div>

        {list.length ? (
          <ul className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-3.5" aria-label="Accessories">
            {list.map((a) => <li key={a.id}><ProductCard item={a} quantity={cart.quantity(a.id)} saved={saved.includes(a.id)} /></li>)}
          </ul>
        ) : (
          <div className="mt-5 rounded-xl border-2 border-dashed border-field bg-white px-6 py-12 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-tint text-accent"><SearchX size={26} aria-hidden="true" /></span>
            <h3 className="mt-4 text-xl font-extrabold">Nothing matches</h3>
            <p className="mx-auto mt-2 max-w-[420px] text-[15px] text-muted">Try another word or see everything. We can often get what you need.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button onClick={reset}>Show all accessories</Button>
              <Button href={SITE.whatsapp} variant="secondary">Message us</Button>
            </div>
          </div>
        )}

        <section className="mt-16 grid items-center gap-8 rounded-xl bg-tint/70 p-6 sm:p-8 lg:mt-[90px] lg:grid-cols-[minmax(0,1fr)_auto_auto]" aria-labelledby="promo-title">
          <div>
            <h2 id="promo-title" className="max-w-[420px] text-[clamp(26px,2.8vw,36px)] font-extrabold leading-[1.15] tracking-[-0.03em]">Get the Best Accessories for Your Phone</h2>
            <p className="mt-2 text-sm text-body">Good quality • Fair prices • Brought to your door</p>
          </div>
          <div className="grid grid-cols-4 gap-2.5" aria-hidden="true">
            {PROMO.map((id) => <img key={id} src={`/images/accessories/${id}.webp`} alt="" loading="lazy" className="aspect-square w-full rounded-lg object-cover sm:w-[104px]" />)}
          </div>
          <Button size="lg" onClick={toList} className="justify-self-start">Shop Now <ArrowRight size={17} aria-hidden="true" /></Button>
        </section>
      </div>

      <CartBar count={cart.count} total={cart.priced ? cart.total : null} />
    </>
  )
}
