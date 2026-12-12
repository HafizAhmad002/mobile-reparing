import { ArrowRight } from 'lucide-react'
import Button from '../../ui/Button'

// Top of the home page: heading, text and the two buttons on the left, a real repair photo on the right
export default function Hero() {
  const toQuote = () => document.getElementById('quote')?.scrollIntoView({ block: 'start' })
  return (
    <section className="bg-[#F4F6F5]">
      <div className="wrap grid items-center gap-8 py-10 md:py-12 lg:grid-cols-[minmax(0,11fr)_minmax(0,10fr)] lg:gap-16 lg:py-16">
        <div className="min-w-0">
          <h1 className="text-[clamp(36px,4.4vw,56px)] font-bold leading-[1.1] tracking-[-0.02em] text-ink">
            Phone repairs.{' '}
            <span className="block text-accent">We come to you.</span>
          </h1>
          <p className="mt-4 max-w-[540px] text-base leading-relaxed text-muted lg:text-lg">
            Book a convenient phone or tablet repair in Manchester, at home or at work. Know your price before we start.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button size="lg" onClick={toQuote}>Get a repair quote <ArrowRight size={17} aria-hidden="true" /></Button>
            <Button to="/prices" size="lg" variant="secondary">View repair prices</Button>
          </div>
        </div>
        {/* The photo's box has a fixed shape, so the page does not jump while it loads */}
        <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-photo shadow-[0_8px_24px_rgba(24,63,53,0.12)] lg:max-h-[440px]">
          <img
            src="/images/home/hero-repair.webp"
            alt="Hands fitting the circuit board back into an opened phone"
            width="1200"
            height="900"
            fetchpriority="high"
            className="size-full object-cover"
          />
        </div>
      </div>
    </section>
  )
}
