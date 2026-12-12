import useDocumentTitle from '../hooks/useDocumentTitle'
import Hero from '../components/sections/home/Hero'
import TrustStrip from '../components/sections/home/TrustStrip'
import ServicesGrid from '../components/sections/home/ServicesGrid'
import QuickQuote from '../components/sections/home/QuickQuote'
import FindDevice from '../components/sections/home/FindDevice'
import HowItWorks from '../components/sections/home/HowItWorks'
import AccessoriesBand from '../components/sections/home/AccessoriesBand'
import ServiceAreas from '../components/sections/home/ServiceAreas'
import Reviews from '../components/sections/home/Reviews'
import FaqSection from '../components/sections/home/FaqSection'
import CtaBand from '../components/sections/home/CtaBand'

export default function Home() {
  useDocumentTitle(
    'FixZeno — Doorstep Phone Repair in Manchester',
    'Professional phone and tablet repairs in Manchester with transparent pricing and convenient doorstep booking.',
  )
  return (
    <>
      <Hero />
      <TrustStrip />
      <QuickQuote />
      <ServicesGrid />
      <HowItWorks />
      <FindDevice />
      <AccessoriesBand />
      <ServiceAreas />
      <Reviews />
      <FaqSection />
      <CtaBand className="band-y" />
    </>
  )
}
