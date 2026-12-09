import { Link } from 'react-router-dom'
import { Check, Scale, Wrench } from 'lucide-react'
import { SERVICE_AREA } from '../../../data/areas'
import { useSettings } from '../../../lib/settings'

function Card({ Icon, title, children }) {
  return (
    <li className="rounded-xl border border-line bg-white p-5 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-lg bg-tint text-accent"><Icon size={24} strokeWidth={2.25} aria-hidden="true" /></span>
      <h3 className="mt-4 text-base font-semibold">{title}</h3>
      <p className="mt-2 text-[13px] leading-relaxed text-body">{children}</p>
    </li>
  )
}

export default function PricingWorks() {
  useSettings() // extra districts with a call-out fee are set in Admin → Settings
  const extraFee = (SERVICE_AREA.districts || []).some((d) => d.fee > 0)
  return (
    <section className="grid items-center gap-8 rounded-xl bg-tint/70 p-6 sm:p-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,2fr)]" aria-labelledby="pricing-title">
      <div>
        <h2 id="pricing-title" className="text-[clamp(28px,2.8vw,34px)] font-bold leading-[1.15] tracking-[-0.02em]">Simple. Transparent.<br />No Hidden Costs.</h2>
        <p className="mt-3 text-sm text-body">We believe in honest pricing. Here’s how it works:</p>
      </div>
      <ul className="grid gap-4 md:grid-cols-3">
        <Card Icon={Scale} title="Priced for your device">Phones are priced model by model. Tablet prices are estimates, and we give you the exact figure before you agree.</Card>
        <Card Icon={Check} title="The visit is included">
          No call-out fee inside our {extraFee ? 'main area' : 'areas'}.<br />
          <Link to="/areas" className="font-semibold text-accent underline underline-offset-4">Check your area.</Link>
        </Card>
        <Card Icon={Wrench} title="Free if we can’t fix it">If the repair isn’t possible, you pay nothing for the check.</Card>
      </ul>
    </section>
  )
}
