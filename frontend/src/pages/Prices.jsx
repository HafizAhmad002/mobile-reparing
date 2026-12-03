import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { ArrowRight, Headset, ShieldCheck, Zap } from 'lucide-react'
import Button from '../components/ui/Button'
import PriceTable from '../components/sections/prices/PriceTable'
import PricingWorks from '../components/sections/prices/PricingWorks'
import CtaBand from '../components/sections/home/CtaBand'
import { H2 } from '../components/sections/home/HomeHeading'
import useDocumentTitle from '../hooks/useDocumentTitle'

const FEATURES = [
  { Icon: ShieldCheck, title: 'Quality Service', text: 'Tested on the spot' },
  { Icon: Zap, title: 'Fast Turnaround', text: 'Often in one visit' },
  { Icon: Headset, title: 'Expert Technicians', text: 'Repaired in front of you' },
]

// No photo: the heading, text and buttons sit in the middle of one soft panel
function Hero() {
  return (
    <section className="wrap pt-6 lg:pt-10">
      <div className="rounded-xl bg-tint/70 px-5 py-10 text-center sm:px-8 lg:py-14">
        <h1 className="text-[clamp(38px,5vw,62px)] font-extrabold leading-[1.06] tracking-[-0.035em]">
          Repair{' '}
          <span className="relative inline-block text-accent">
            Prices
            <svg viewBox="0 0 300 14" preserveAspectRatio="none" className="absolute -bottom-1.5 left-0 h-2.5 w-full" aria-hidden="true">
              <path d="M3 11 C 70 3, 210 1, 297 8" fill="none" stroke="var(--color-orange)" strokeWidth="3.5" strokeLinecap="round" />
            </svg>
          </span>
        </h1>
        <p className="mx-auto mt-5 max-w-[560px] text-[17px] leading-relaxed text-muted sm:text-lg">
          Transparent and fair pricing for all your phone &amp; device repairs.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Button to="/book" size="lg">Book a Repair <ArrowRight size={17} strokeWidth={2.25} aria-hidden="true" /></Button>
          <Button size="lg" variant="secondary" onClick={() => document.getElementById('price-table')?.scrollIntoView({ behavior: 'smooth' })}>See the Prices</Button>
        </div>
        <ul className="mx-auto mt-9 grid max-w-[860px] gap-3 sm:grid-cols-3">
          {FEATURES.map(({ Icon, title, text }) => (
            <li key={title} className="flex items-center gap-3 rounded-lg bg-white px-4 py-3 text-left">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-tint text-accent"><Icon size={19} strokeWidth={2} aria-hidden="true" /></span>
              <span className="leading-tight">
                <span className="block text-sm font-bold">{title}</span>
                <span className="text-[13px] text-muted">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function Prices() {
  useDocumentTitle('Repair Prices — FixPoint Manchester', 'Phone repair prices for iPhone, Samsung and Android in Manchester. Free diagnosis. Price agreed before we start.')
  const { hash } = useLocation()
  // /prices#price-table goes straight to the prices
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [hash])

  return (
    <>
      <Hero />

      <div id="price-table" className="wrap scroll-mt-[60px] pt-12 lg:pt-16">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <h2 className={H2}>Our Repair Prices</h2>
          <Button to="/services">View Repair Services <ArrowRight size={16} aria-hidden="true" /></Button>
        </div>
        <p className="mt-2 text-[15px] leading-relaxed text-muted sm:text-base">Choose your device to see its price. Prices include the part, fitting and the visit, and are confirmed before any work starts.</p>
        <div className="mt-6"><PriceTable /></div>
        <div className="mt-5"><PricingWorks /></div>
      </div>

      <CtaBand className="pt-5" />
    </>
  )
}
