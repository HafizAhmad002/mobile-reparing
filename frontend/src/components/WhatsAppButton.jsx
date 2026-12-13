import { Link, useLocation } from 'react-router-dom'
import { WhatsAppIcon } from './ui/SocialIcons'
import { SITE } from '../data/site'
import { useSettings } from '../lib/settings'

const look = 'fixed bottom-4 right-4 z-40 inline-flex h-14 min-w-14 items-center justify-center gap-2.5 rounded-full bg-whatsapp text-[15px] font-semibold text-white shadow-[0_6px_18px_rgba(0,0,0,0.22)] transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(15,122,64,0.45)] sm:bottom-6 sm:right-6 sm:px-6 print:hidden'

// Floating "How can I help you?" button (all public pages). It opens WhatsApp with a ready message;
// until a number is set in Admin → Settings it opens the Contact page instead.
export default function WhatsAppButton() {
  useSettings()
  const { pathname } = useLocation()
  const inside = (
    <>
      <WhatsAppIcon width={26} height={26} />
      <span className="sr-only sm:not-sr-only">How can I help you?</span>
    </>
  )
  if (!SITE.whatsapp) return pathname === '/contact' ? null : <Link to="/contact#message" className={look}>{inside}</Link>
  return (
    <a href={`${SITE.whatsapp}?text=${encodeURIComponent('Hi, I need help with my phone repair')}`} target="_blank" rel="noreferrer" title="Chat with us on WhatsApp" className={look}>
      {inside}
    </a>
  )
}
