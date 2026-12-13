import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, BadgeCheck, FileCheck, PenLine, Search, SearchX, Wrench, X } from 'lucide-react'
import Button from '../components/ui/Button'
import PhotoHero from '../components/PhotoHero'
import RepairImage from '../components/RepairImage'
import RepairBar from '../components/RepairBar'
import RepairDetail from '../components/sections/services/RepairDetail'
import BeforeYouBook from '../components/sections/services/BeforeYouBook'
import DescribeProblem from '../components/sections/services/DescribeProblem'
import { H2 } from '../components/sections/home/HomeHeading'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { brands } from '../data/catalog'
import { services } from '../data/services'
import { repairs } from '../data/repairs'
import { extraRows, freeFirst, priceText } from '../data/prices'
import { servicesFor } from '../lib/customPrices'
import { deviceLabel } from '../lib/format'
import { priceFor } from '../lib/pricing'
import { useSettings } from '../lib/settings'

// Search: every word typed must appear in the repair's text (name, description, signs, extra words)
const EXTRA_WORDS = {
  screen: 'display glass lcd oled smashed broken touch lines black',
  battery: 'charge drains dies dead power swollen percentage',
  'charging-port': 'charger cable usb plug socket lightning type-c not charging',
  camera: 'photo picture blurry lens focus selfie video',
  'water-damage': 'wet water liquid rain toilet drink dropped in water',
  speaker: 'sound audio volume call hear earpiece loudspeaker',
  microphone: 'mic voice recording hear call',
  'back-glass': 'rear back cover housing cracked back',
}
const matches = (text, q) => q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => text.toLowerCase().includes(w))
const repairText = (r) => [r.name, r.text, r.long, ...r.signs, EXTRA_WORDS[r.key] || ''].join(' ')
const software = services.find((s) => s.id === 'software-data')

const FEATURES = [
  { Icon: Wrench, title: 'Professional repairs', text: 'Tested on the spot' },
  { Icon: BadgeCheck, title: 'Quality parts', text: 'Checked first' },
  { Icon: FileCheck, title: 'Clear warranty', text: 'Explained upfront' },
]


function Hero() {
  return (
    <PhotoHero
      title="Our repair services in Manchester"
      text="From screen replacements to battery fixes, we repair smartphones and tablets at your door."
      image="/images/services/screen.webp"
      alt="A phone with a cracked screen on a repair mat with tools"
      width="800"
      height="800"
      actions={(
        <>
          <Button to="/book" size="lg">Book a repair <ArrowRight size={17} aria-hidden="true" /></Button>
          <Button to="/prices" size="lg" variant="secondary">View repair prices</Button>
        </>
      )}
      features={FEATURES}
    />
  )
}

// price: what this repair costs on the chosen device (the starting price until one is chosen)
function RepairCard({ r, price }) {
  return (
    <Link to={{ hash: r.key }} className="group flex h-full items-start gap-3.5 rounded-xl border border-line bg-white p-2.5 transition hover:border-accent sm:gap-4 sm:p-3">
      <RepairImage repair={r} className="h-[96px] w-[100px] shrink-0 rounded-lg sm:h-[114px] sm:w-[146px]" />
      <span className="flex min-w-0 flex-1 flex-col self-stretch py-1 pr-1">
        <h3 className="text-base font-semibold leading-snug tracking-[-0.01em] sm:text-lg">{r.name}</h3>
        <span className="mt-1 block flex-1 text-[13px] leading-relaxed text-muted sm:text-sm">{r.text}</span>
        <span className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="text-[15px] font-semibold" data-testid="card-price">{price}</span>
          <span className="fx-more -mr-1 inline-flex items-center gap-2 px-2.5 py-1.5 text-[13px] font-semibold">
            View details
            <ArrowRight size={15} aria-hidden="true" />
          </span>
        </span>
      </span>
    </Link>
  )
}

// Software work and the small jobs from the price list. Each one opens booking with it chosen.
function MoreServices({ items }) {
  if (!items.length) return null
  return (
    <section className="wrap section" aria-labelledby="more-title">
      <h2 id="more-title" className={H2}>More ways we can help</h2>
      <p className="mt-2 text-base text-muted">Software problems and small jobs. Choose one to book it.</p>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((r) => (
          <li key={r.id}>
            <Link to={`/book?issue=${r.id}`}
              className="group flex h-full items-center gap-4 rounded-xl border border-line bg-white p-5 transition hover:border-accent">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold leading-snug"><span className="sr-only">Book: </span>{r.label}</span>
                <span className={`mt-1 block text-sm font-semibold ${r.free ? 'text-success' : 'text-accent'}`}>{r.price}</span>
              </span>
              <span className="fx-more grid size-8 shrink-0 place-items-center"><ArrowRight size={16} aria-hidden="true" /></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function BookNow() {
  return (
    <section className="wrap">
      <div className="on-dark relative flex flex-col gap-6 overflow-hidden rounded-xl bg-accent p-6 text-white md:flex-row md:items-center md:gap-9 md:p-7">
        <img src="/images/services/camera.webp" alt="" loading="lazy" className="h-[150px] w-full rounded-lg object-cover md:w-[220px] md:shrink-0" />
        <div className="relative flex-1">
          <h2 className="text-[clamp(28px,2.8vw,34px)] font-bold leading-tight tracking-[-0.02em]">Need a repair?</h2>
          <p className="mt-2 max-w-[400px] text-base text-tint">Find your device and choose the repair service you need.</p>
        </div>
        <div className="relative flex flex-wrap gap-3 md:pr-4">
          <Button to="/book" variant="white" size="lg">Book a repair <ArrowRight size={17} aria-hidden="true" /></Button>
          <Button to="/contact" variant="outline" size="lg">Contact us</Button>
        </div>
      </div>
    </section>
  )
}

export default function Services() {
  useSettings() // extra service prices can be changed in Admin → Settings
  const navigate = useNavigate()
  const { hash } = useLocation()
  // /services#camera opens that repair. "speaker-mic" is the old name of the speaker card.
  const wanted = hash.slice(1).replace('speaker-mic', 'speaker')
  const selected = repairs.find((r) => r.key === wanted)
  const other = wanted === 'other' // "Other problem": describe it
  const open = Boolean(selected || other)
  const [query, setQuery] = useState('')
  const [device, setDevice] = useState({ brand: '', model: '' }) // kept while looking at other repairs
  const [note, setNote] = useState('') // the customer's own words, kept while looking around
  const [files, setFiles] = useState([])
  // A chosen brand or model changes every repair price on this page
  const picked = brands.find((b) => b.id === device.brand)
  const pickedName = picked ? (device.model ? deviceLabel(picked.name, device.model) : picked.name) : ''
  const priceOf = (issue) => (picked ? priceFor({ kind: picked.kind, brand: picked.name, model: device.model }, issue) : null)
  const softwarePrice = priceOf(software.id) || { text: 'Free check', free: true }
  const area = useRef(null)
  const first = useRef(true)

  const q = query.trim()
  const shown = q ? repairs.filter((r) => matches(repairText(r), q)) : repairs
  const more = [
    { id: software.id, label: software.name, price: softwarePrice.text, free: softwarePrice.free, text: [software.name, software.short, software.long, ...software.tags].join(' ') },
    ...freeFirst(extraRows).filter((r) => !r.hidden).map((r) => ({ id: r.id, label: r.label, price: priceText(r), free: r.free, text: r.label })),
    // services the owner added, priced for the chosen model
    ...servicesFor(picked ? { kind: picked.kind, brand: picked.name, model: device.model || '' } : null).map(({ service, row }) => ({ id: service.id, label: service.name, price: `${priceText(row)}${row.offer ? ` · ${row.offer}` : ''}`, free: row.free, text: `${service.name} ${service.description || ''}` })),
  ].filter((r) => !q || matches(r.text, q))
  const nothing = q && !shown.length && !more.length

  useDocumentTitle(
    'Phone Repair Services — FixZeno Manchester',
    'Screen, battery, charging port, camera, back glass, water damage and more — repaired at your door in Manchester.',
  )

  // Bring the tiles and the chosen repair into view (not on a plain first visit)
  useEffect(() => {
    if (open) setQuery('')
    if (open || !first.current) area.current?.scrollIntoView({ block: 'start', behavior: first.current ? 'instant' : 'smooth' })
    first.current = false
  }, [hash]) // eslint-disable-line react-hooks/exhaustive-deps

  const search = (value) => {
    setQuery(value)
    if (open) navigate({ hash: '' }, { replace: true })
  }
  const showAll = () => navigate({ hash: '' }, { replace: true })
  const describe = () => {
    if (nothing && !note.trim()) setNote(q) // what was searched for becomes the start of the description
    navigate({ hash: 'other' }, { replace: true })
  }

  return (
    <>
      <Hero />

      <div ref={area} className="wrap scroll-mt-[44px] pb-16 pt-10 lg:pb-[72px]">
        <RepairBar active={selected?.key || (other ? 'other' : '')} />

        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <h2 className={H2}>Popular repair services</h2>
          <Button to="/prices" variant="secondary" size="sm">Compare all prices</Button>
        </div>
        <p className="mt-2 text-[15px] leading-relaxed text-muted sm:text-base">Professional repairs for all popular brands and models. {picked ? `Prices shown for ${pickedName}` : 'Starting prices shown'} — your exact price is confirmed before any work begins.</p>

        <div className="relative mt-6">
          <label htmlFor="svc-search" className="sr-only">Search our services</label>
          <Search size={19} strokeWidth={2} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input id="svc-search" type="search" value={query} onChange={(e) => search(e.target.value)} placeholder="Search a repair, e.g. not charging"
            className="h-14 w-full rounded-lg border border-field bg-white pl-14 pr-12 text-base outline-none focus:border-accent focus:ring-2 focus:ring-accent [&::-webkit-search-cancel-button]:hidden" />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-2.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-md text-muted hover:bg-tint hover:text-ink"><X size={16} /></button>
          )}
        </div>
        {q && <p className="mt-3 text-sm text-muted" role="status">{nothing ? '' : `${shown.length + more.length} result${shown.length + more.length === 1 ? '' : 's'} for “${q}”${shown.length ? '' : ' — see below'}`}</p>}

        <div className="mt-5">
          {selected ? (
            <RepairDetail repair={selected} device={device} onDevice={setDevice} onBack={showAll} />
          ) : other ? (
            <DescribeProblem note={note} onNote={setNote} files={files} onFiles={setFiles} onClose={showAll} />
          ) : nothing ? (
            <div className="rounded-xl border-2 border-dashed border-field bg-white px-6 py-12 text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-full bg-tint text-accent"><SearchX size={26} aria-hidden="true" /></span>
              <h3 className="mt-4 text-xl font-bold">No service matches “{q}”</h3>
              <p className="mx-auto mt-2 max-w-[440px] text-[15px] leading-relaxed text-muted">No problem. Describe it in your own words and add a photo or video. We will check it for free and tell you the price.</p>
              <Button onClick={describe} className="mt-6"><PenLine size={16} aria-hidden="true" /> Describe your problem</Button>
            </div>
          ) : (
            <>
              {picked && (
                <p className="mb-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg bg-tint px-4 py-3 text-sm font-semibold" role="status">
                  <span>Showing prices for <b>{pickedName}</b></span>
                  <button type="button" onClick={() => setDevice({ brand: '', model: '' })} className="inline-flex min-h-8 items-center font-semibold text-accent underline underline-offset-4">Show all devices</button>
                </p>
              )}
              <ul className="grid gap-3.5 lg:grid-cols-2" aria-label="Repair services">
                {shown.map((r) => <li key={r.key}><RepairCard r={r} price={priceOf(r.issue)?.text || r.price} /></li>)}
              </ul>
            </>
          )}
        </div>

        {!other && <div className="on-dark mt-5 flex flex-col items-start justify-between gap-4 rounded-xl bg-accent px-6 py-5 text-white sm:flex-row sm:items-center">
          <div>
            <h3 className="text-lg font-semibold">Not sure what’s wrong?</h3>
            <p className="mt-1 text-sm leading-relaxed text-tint">Describe the problem or send a photo — we’ll tell you the right repair and the price.</p>
          </div>
          <Button variant="white" onClick={describe} className="shrink-0">Describe your issue <ArrowRight size={15} aria-hidden="true" /></Button>
        </div>}
      </div>

      <BeforeYouBook />
      <MoreServices items={more} />
      <BookNow />
    </>
  )
}
