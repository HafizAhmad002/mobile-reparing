import { ArrowRight, MapPin } from 'lucide-react'
import Button from '../../ui/Button'
import Backdrop from '../../Backdrop'
import Skyline from '../../Skyline'

// Top of the home page: heading, text and the two buttons over a repair photo
export default function Hero() {
  const toQuote = () => document.getElementById('quote')?.scrollIntoView({ block: 'start' })
  return (
    <section className="on-photo on-dark photo-strip">
      <Backdrop name="soldering" eager />
      <div className="wrap flex flex-col justify-center py-10 md:min-h-[460px] md:py-14 lg:min-h-[520px]">
        <div className="max-w-[580px]">
          <Skyline className="mb-3 w-full max-w-[320px] text-[#9fe0bc]" />
          <p className="mb-4 flex items-center gap-2 text-sm font-semibold text-tint">
            <MapPin size={16} strokeWidth={2} className="text-[#9fe0bc]" aria-hidden="true" /> Mobile Repair Experts in Manchester
          </p>
          <h1 className="text-[clamp(36px,4.4vw,56px)] font-bold leading-[1.1] tracking-[-0.02em]">
            Phone repairs.{' '}
            <span className="glow-words block text-[#9fe0bc]">We come to you.</span>
          </h1>
          <p className="mt-4 max-w-[540px] text-base leading-relaxed text-tint lg:text-lg">
            Book a convenient phone or tablet repair in Manchester, at home or at work. Know your price before we start.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button size="lg" variant="white" className="fx-moving" onClick={toQuote}>Get a repair quote <ArrowRight size={17} aria-hidden="true" /></Button>
            <Button to="/prices" size="lg" variant="outline">View repair prices</Button>
          </div>
        </div>
      </div>
    </section>
  )
}
