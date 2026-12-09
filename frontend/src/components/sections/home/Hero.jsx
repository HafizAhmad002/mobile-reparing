import { ArrowRight } from 'lucide-react'
import PhotoHero from '../../PhotoHero'
import Button from '../../ui/Button'

export default function Hero() {
  const toQuote = () => document.getElementById('quote')?.scrollIntoView({ block: 'start' })
  return (
    <PhotoHero
      title="Phone repairs. We come to you."
      text="Book a convenient phone or tablet repair in Manchester, at home or at work. Know your price before we start."
      image="/images/home/hero-repair.webp"
      alt="Hands fitting the circuit board back into an opened phone"
      width="1200"
      height="900"
      actions={(
        <>
          <Button size="lg" onClick={toQuote}>Get a repair quote <ArrowRight size={17} aria-hidden="true" /></Button>
          <Button to="/prices" size="lg" variant="secondary">View repair prices</Button>
        </>
      )}
    />
  )
}
