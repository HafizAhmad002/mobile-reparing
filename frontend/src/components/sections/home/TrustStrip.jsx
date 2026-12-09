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
    <section className="border-b border-line bg-white" aria-label="Why FixZeno">
      <ul className="wrap grid grid-cols-2 gap-x-4 gap-y-4 py-5 lg:grid-cols-4 lg:gap-6">
        {items.map(({ Icon, title, text }) => (
          <li key={title} className="flex items-start gap-3">
            <Icon size={20} strokeWidth={2} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[15px] font-semibold leading-snug">{title}</p>
              <p className="text-sm text-muted">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
