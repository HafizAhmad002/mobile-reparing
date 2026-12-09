import { MessageCircle } from 'lucide-react'
import { SITE } from '../data/site'
import { useSettings } from '../lib/settings'

// Floating WhatsApp button (all public pages): opens WhatsApp with a ready message.
// Quiet on purpose: no pulsing or bouncing.
export default function WhatsAppButton() {
  useSettings() // the number is set in Admin → Settings
  if (!SITE.whatsapp) return null // no number set yet: nothing to open
  return (
    <a
      href={`${SITE.whatsapp}?text=${encodeURIComponent('Hi, I need help with my phone repair')}`}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat with us on WhatsApp (opens WhatsApp)"
      title="Chat with us on WhatsApp"
      className="fixed bottom-4 right-4 z-40 grid size-14 place-items-center rounded-full bg-whatsapp text-white shadow-[0_4px_14px_rgba(0,0,0,0.2)] hover:brightness-110 sm:bottom-6 sm:right-6 print:hidden"
    >
      <MessageCircle size={26} strokeWidth={2} aria-hidden="true" />
    </a>
  )
}
