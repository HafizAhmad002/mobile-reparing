import { ArrowRight, MapPin, ReceiptText, Wallet } from 'lucide-react'
import PhotoHero from '../../PhotoHero'
import Button from '../../ui/Button'
import QuickQuote from './QuickQuote'

const PROMISES = [
  { Icon: MapPin, title: 'We come to you', text: 'Home, office or café' },
  { Icon: ReceiptText, title: 'Price agreed first', text: 'Before any work starts' },
  { Icon: Wallet, title: 'Pay after the repair', text: 'Once your device works' },
]

export default function Hero() {
  return (
    <PhotoHero
      title="Your Device Deserves a"
      highlight="Better Fix."
      text="Professional phone and tablet repairs with reliable service, transparent pricing and convenient booking in Manchester."
      image="/images/prices/hero.jpg"
      position="object-[50%_55%]"
      actions={(
        <>
          <Button to="/book" size="lg" variant="white">Book a Repair <ArrowRight size={17} strokeWidth={2.25} aria-hidden="true" /></Button>
          <Button to="/services" size="lg" variant="outline">Explore Services</Button>
        </>
      )}
      features={PROMISES}
      overlap
    >
      <QuickQuote />
    </PhotoHero>
  )
}
