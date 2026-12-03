import { MapPin, ReceiptText, ShieldCheck, Wrench } from 'lucide-react'
import { BUSINESS } from '../../../data/business'
import { useSettings } from '../../../lib/settings'

// Full-width white band with 4 trust points
export default function TrustStrip() {
  useSettings() // the warranty length is set in Admin → Settings
  const months = BUSINESS.warrantyMonths
  const items = [
    { Icon: Wrench, title: 'Professional repairs', text: 'Tested before we leave' },
    { Icon: ReceiptText, title: 'Transparent pricing', text: 'Agreed before we start' },
    { Icon: ShieldCheck, title: 'Warranty included', text: months ? `${months}-month warranty` : 'On parts and labour' },
    { Icon: MapPin, title: 'Local Manchester service', text: 'Home, office or café' },
  ]
  return (
    <section className="border-y border-line bg-white" aria-label="Why FixPoint">
      <ul className="wrap grid gap-5 py-6 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ Icon, title, text }) => (
          <li key={title} className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-tint text-accent">
              <Icon size={20} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <p className="text-[15px] font-bold">{title}</p>
              <p className="text-sm text-muted">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
