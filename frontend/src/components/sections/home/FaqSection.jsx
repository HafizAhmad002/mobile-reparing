import { H2 } from './HomeHeading'
import Backdrop from '../../Backdrop'
import { Link } from 'react-router-dom'
import Accordion from '../../ui/Accordion'
import { BUSINESS } from '../../../data/business'
import { SITE } from '../../../data/site'
import { useSettings } from '../../../lib/settings'

const questions = (months) => [
  { q: 'How do I book a repair?', a: 'Use the quote tool at the top of this page: choose your device, brand, model and problem, see the starting price, then continue to booking. We confirm the exact price before any work starts.' },
  { q: 'How long does a repair take?', a: 'Most screen and battery repairs are finished in one visit. If a part needs ordering, we tell you before we start.' },
  { q: 'Do you repair tablets?', a: 'Yes. We repair phones and tablets — choose Tablet in the quote tool, or message us with your model.' },
  { q: 'Can I check repair prices online?', a: 'Yes. Our price list shows prices by model, and your exact price is always agreed before we start.' },
  { q: 'Do repairs include a warranty?', a: `Yes, every repair includes a ${months ? `${months}-month ` : ''}warranty on parts and labour.` },
  { q: 'Can I contact the repair team?', a: SITE.whatsapp ? 'Yes. WhatsApp is the fastest way, or you can use the contact form.' : 'Yes. Use the form on our Contact page and we will reply.' },
]

export default function FaqSection() {
  useSettings()
  return (
    <section className="band-y on-photo on-dark photo-even">
      <Backdrop name="tools" />
      <div className="wrap grid items-start gap-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
        <div>
          <h2 className={H2}>Frequently asked questions</h2>
          <p className="mt-3 text-base leading-relaxed text-tint">Something else? <Link to="/contact" className="font-semibold text-white underline underline-offset-4">Ask us</Link> and a real person will reply.</p>
        </div>
        <div className="rounded-xl bg-white px-5 py-1 text-ink sm:px-7">
          <Accordion items={questions(BUSINESS.warrantyMonths)} idPrefix="home-faq" />
        </div>
      </div>
    </section>
  )
}
