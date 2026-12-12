import { MapPin, ReceiptText, ShieldCheck, Wrench } from 'lucide-react'
import { BUSINESS } from '../../../data/business'
import { useSettings } from '../../../lib/settings'

// Four short promises under the hero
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
    <section className="border-y border-line bg-white" aria-label="Why FixZeno">
      <ul className="wrap grid grid-cols-1 gap-x-6 gap-y-5 py-6 min-[480px]:grid-cols-2 lg:grid-cols-4 lg:py-8">
        {items.map(({ Icon, title, text }) => (
          <li key={title} className="flex items-center gap-4">
            <Icon size={32} strokeWidth={1.5} className="shrink-0 text-accent" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-base font-semibold leading-snug text-ink">{title}</p>
              <p className="text-sm text-muted">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
