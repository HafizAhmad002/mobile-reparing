import { MessageCircle } from 'lucide-react'
import Reveal from '../components/Reveal'
import Accordion from '../components/ui/Accordion'
import Button from '../components/ui/Button'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { faqs } from '../data/content'
import { BUSINESS } from '../data/business'
import { SITE } from '../data/site'
import { useSettings } from '../lib/settings'

// Same layout as the Home FAQ: centered intro + WhatsApp on top, full-width question cards below
export default function FAQ() {
  useDocumentTitle('FAQ & Warranty — FixPoint Manchester', 'Answers about repair time, payment, warranty, parts, data safety and the areas we cover.')
  useSettings() // the warranty length is set in Admin → Settings
  const months = BUSINESS.warrantyMonths
  const items = faqs.map((f) => (f.q === 'Is there a warranty?' && months
    ? { ...f, a: `Yes. Every repair comes with a ${months}-month warranty covering the replacement part and the work.` }
    : f))
  return (
    <div className="wrap">
      <section className="pt-12 text-center md:pt-16">
        <h1 className="text-[clamp(38px,5vw,60px)] font-extrabold leading-[1.04] tracking-[-0.035em]">Got a question?</h1>
        <p className="mx-auto mt-5 max-w-[560px] text-[17px] leading-relaxed text-muted">
          Everything people ask before booking. Can’t find yours? Message us on WhatsApp.
        </p>
        <Button href={SITE.whatsapp} variant="whatsapp" className="mt-6">
          <MessageCircle size={18} strokeWidth={2} /> Chat on WhatsApp
        </Button>
      </section>
      <Reveal className="mt-10 sm:mt-12"><Accordion items={items} idPrefix="faq" /></Reveal>
    </div>
  )
}
