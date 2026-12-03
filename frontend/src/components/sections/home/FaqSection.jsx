import { H2 } from './HomeHeading'
import Button from '../../ui/Button'
import Accordion from '../../ui/Accordion'
import { BUSINESS } from '../../../data/business'
import { useSettings } from '../../../lib/settings'

const questions = (months) => [
  { q: 'How do I book a repair?', a: 'Use the quote tool at the top of this page: choose your device, brand, model and problem, see the starting price, then continue to booking. We confirm the exact price before any work starts.' },
  { q: 'How long does a repair take?', a: 'Most screen and battery repairs are finished in one visit. If a part needs ordering, we tell you before we start.' },
  { q: 'Do you repair tablets?', a: 'Yes. We repair phones and tablets — choose Tablet in the quote tool, or message us with your model.' },
  { q: 'Can I check repair prices online?', a: 'Yes. Our price list shows prices by model, and your exact price is always agreed before we start.' },
  { q: 'Do repairs include a warranty?', a: `Yes, every repair includes a ${months ? `${months}-month ` : ''}warranty on parts and labour.` },
  { q: 'Can I contact the repair team?', a: 'Yes. WhatsApp is the fastest way, or you can call or use the contact form.' },
]

export default function FaqSection() {
  useSettings()
  return (
    <section className="wrap py-16 lg:py-[100px]">
      <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-14">
        <div>
          <h2 className={H2}>Frequently asked questions</h2>
          <div className="mt-6 rounded-xl bg-accent p-7 text-white sm:p-8">
            <h3 className="text-xl font-bold">Need help?</h3>
            <p className="mt-3 text-[15px] text-[#D8E5D8]">Message us on WhatsApp or call — a real person will reply.</p>
            <Button to="/contact" variant="white" className="mt-5">Contact Us</Button>
          </div>
        </div>
        <Accordion items={questions(BUSINESS.warrantyMonths)} idPrefix="home-faq" />
      </div>
    </section>
  )
}
