import { ArrowRight, MapPin } from 'lucide-react'
import Button from '../../ui/Button'

// Top of the home page: heading, text and the two buttons on the left, a real repair photo on the right
export default function Hero() {
  const toQuote = () => document.getElementById('quote')?.scrollIntoView({ block: 'start' })
  return (
    <section className="fx-aurora bg-[#F4F6F5]">
      <div className="wrap grid items-center gap-8 py-10 md:py-12 lg:grid-cols-[minmax(0,11fr)_minmax(0,10fr)] lg:gap-16 lg:py-16">
        <div className="min-w-0">
          <p className="mb-5 inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-medium text-body shadow-[0_1px_2px_rgba(32,37,34,0.06)]">
            <MapPin size={16} strokeWidth={2} className="text-accent" aria-hidden="true" /> Mobile Repair Experts in Manchester
          </p>
          <h1 className="text-[clamp(36px,4.4vw,56px)] font-bold leading-[1.1] tracking-[-0.02em] text-ink">
            Phone repairs.{' '}
            <span className="block text-[#1d6b49]">We come to you.</span>
          </h1>
          <p className="mt-4 max-w-[540px] text-base leading-relaxed text-muted lg:text-lg">
            Book a convenient phone or tablet repair in Manchester, at home or at work. Know your price before we start.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button size="lg" className="fx-moving" onClick={toQuote}>Get a repair quote <ArrowRight size={17} aria-hidden="true" /></Button>
            <Button to="/prices" size="lg" variant="secondary">View repair prices</Button>
          </div>
        </div>
        {/* The photo is cut on a slant with a soft green corner on top of it. Its box has a fixed
            shape, so the page does not jump while it loads. */}
        <div className="relative min-w-0 [filter:drop-shadow(0_10px_24px_rgba(24,63,53,0.18))]">
          <div className="aspect-[4/3] w-full overflow-hidden bg-photo [clip-path:polygon(14%_0,100%_0,100%_100%,0_100%)] lg:max-h-[440px]">
            <img
              src="/images/home/hero-repair.webp"
              alt="Hands fitting the circuit board back into an opened phone"
              width="1200"
              height="900"
              fetchpriority="high"
              className="size-full object-cover"
            />
          </div>
          <div aria-hidden="true" className="absolute bottom-0 right-0 h-[62%] w-[17%] bg-[#bcd9c4] [clip-path:polygon(55%_0,100%_0,100%_100%,0_100%)]" />
        </div>
      </div>
    </section>
  )
}
