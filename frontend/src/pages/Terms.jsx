import LegalPage from '../components/LegalPage'
import { BUSINESS } from '../data/business'
import { useSettings } from '../lib/settings'

export default function Terms() {
  useSettings() // the warranty length is set in Admin → Settings
  const months = BUSINESS.warrantyMonths
  return (
    <LegalPage
      title="Terms & Conditions"
      description="How FixZeno bookings, prices, payment, warranty and accessory orders work."
      intro="The simple rules for repairs and accessories. If something here is unclear, just ask us."
      sections={[
        ['Prices', 'Prices on this website are estimates from our price list. We look at the fault and agree the final price with you before any work begins.'],
        ['Booking and changes', 'Choose a day and time and we come to the address you give. You can change the time or cancel from the Track page, or by messaging us. Please tell us as early as you can if you cannot be there.'],
        ['Payment', 'You pay after the repair, once you have checked that your device works, or when we hand over your accessories. You do not pay anything when you book. If we cannot fix your device, you do not pay for the repair, and the diagnosis is free.'],
        ['Parts and warranty', months ? `We use quality replacement parts, not original ones, and we tell you what part is going in. Every completed repair has a ${months}-month warranty covering the replacement part and our work.` : 'We use quality replacement parts, not original ones, and we tell you what part is going in. Every completed repair has a warranty covering the replacement part and our work.', 'The warranty does not cover new damage, such as drops, liquid, or work done by someone else afterwards.'],
        ['Your data', 'Most repairs do not touch your data and we never ask for your passwords. Please back up your device if you can. You can watch the repair happen.'],
        ['Accessories', 'Accessories are checked before we sell them. The price you see is the price you pay, and you pay when we hand them over.'],
        ['Your rights', 'These terms do not take away any legal rights you have as a customer.'],
      ]}
    />
  )
}
