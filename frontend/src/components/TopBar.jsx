import { Link } from 'react-router-dom'
import { Clock, Mail, Phone, Star } from 'lucide-react'
import { WhatsAppIcon } from './ui/SocialIcons'
import { BUSINESS } from '../data/business'
import { SITE } from '../data/site'
import { useSettings } from '../lib/settings'

const link = 'inline-flex min-h-7 items-center gap-1.5 whitespace-nowrap font-semibold hover:text-[#7ee2ae]'

// The strip above the menu: the offer, opening hours and how to reach us. It scrolls away.
// Numbers, email, hours and warranty come from Admin → Settings; an empty one is left out.
export default function TopBar() {
  useSettings()
  const months = BUSINESS.warrantyMonths
  return (
    <div className="on-dark bg-[#0f2a22] text-white print:hidden">
      <div className="wrap flex min-h-10 flex-wrap items-center justify-center gap-x-6 gap-y-1 py-1.5 text-[13px] lg:justify-between">
        <p className="flex items-center gap-1.5">
          <Star size={14} className="shrink-0 fill-star text-star" aria-hidden="true" />
          <span><strong className="font-semibold">No fix, no fee</strong>{months ? ` · ${months}-month warranty` : ''}</span>
          <Link to="/areas" className="ml-2 hidden whitespace-nowrap text-sky underline underline-offset-4 hover:text-white sm:inline">Check your postcode</Link>
        </p>
        <p className="hidden items-center gap-1.5 text-[#7ee2ae] md:flex">
          <Clock size={14} className="shrink-0" aria-hidden="true" />
          <span className="font-semibold">Doorstep repairs in Manchester{SITE.hours ? ` · ${SITE.hours}` : ''}</span>
        </p>
        <ul className="flex flex-wrap items-center justify-center gap-x-5">
          {SITE.phone && <li><a href={SITE.phoneLink} className={link}><Phone size={14} aria-hidden="true" />{SITE.phone}</a></li>}
          {SITE.email && <li className="hidden sm:block"><a href={SITE.emailLink} className={link}><Mail size={14} aria-hidden="true" />{SITE.email}</a></li>}
          {SITE.whatsapp
            ? <li><a href={SITE.whatsapp} target="_blank" rel="noreferrer" className={link}><WhatsAppIcon width={15} height={15} />WhatsApp</a></li>
            : <li><Link to="/contact#message" className={link}><WhatsAppIcon width={15} height={15} />Message us</Link></li>}
        </ul>
      </div>
    </div>
  )
}
