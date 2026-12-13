import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { ArrowRight, Headset, ShieldCheck, Zap } from 'lucide-react'
import Button from '../components/ui/Button'
import PriceTable from '../components/sections/prices/PriceTable'
import PricingWorks from '../components/sections/prices/PricingWorks'
import CtaBand from '../components/sections/home/CtaBand'
import { H1, H2 } from '../components/sections/home/HomeHeading'
import Backdrop from '../components/Backdrop'
import useDocumentTitle from '../hooks/useDocumentTitle'

const FEATURES = [
  { Icon: ShieldCheck, title: 'Quality Service', text: 'Tested on the spot' },
  { Icon: Zap, title: 'Fast Turnaround', text: 'Often in one visit' },
  { Icon: Headset, title: 'Expert Technicians', text: 'Repaired in front of you' },
]

// Heading, text and buttons over a photo, then three short points. The price list below stays plain.
function Hero() {
  return (
    <section className="on-photo on-dark photo-strip">
      <Backdrop name="board" eager />
      <div className="wrap py-10 lg:py-14">
        <h1 className={H1}>Repair prices</h1>
        <p className="mt-4 max-w-[560px] text-base leading-relaxed text-tint lg:text-lg">
          Clear prices for phone and tablet repairs. Your exact price is agreed before we start.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button to="/book" size="lg" variant="white">Book a repair <ArrowRight size={17} aria-hidden="true" /></Button>
          <Button size="lg" variant="outline" onClick={() => document.getElementById('price-table')?.scrollIntoView({ behavior: 'smooth' })}>See the prices</Button>
        </div>
        <ul className="mt-6 flex flex-col gap-x-8 gap-y-3 border-t border-white/20 pt-5 sm:flex-row sm:flex-wrap">
          {FEATURES.map(({ Icon, title, text }) => (
            <li key={title} className="flex items-start gap-2.5">
              <Icon size={18} strokeWidth={2} className="mt-0.5 shrink-0 text-[#9fe0bc]" aria-hidden="true" />
              <span className="leading-snug">
                <span className="block text-sm font-semibold">{title}</span>
                <span className="text-[13px] text-tint">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function Prices() {
  useDocumentTitle('Repair Prices — FixZeno Manchester', 'Phone repair prices for iPhone, Samsung and Android in Manchester. Free diagnosis. Price agreed before we start.')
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
          <h2 className={H2}>Price list</h2>
          <Button to="/services" variant="secondary" size="sm">See repair services</Button>
        </div>
        <p className="mt-2 text-[15px] leading-relaxed text-muted sm:text-base">Choose your device to see its price. Prices include the part, fitting and the visit, and are confirmed before any work starts.</p>
        <div className="mt-6"><PriceTable /></div>
        <div className="mt-5"><PricingWorks /></div>
      </div>

      <CtaBand className="pt-5" />
    </>
  )
}
