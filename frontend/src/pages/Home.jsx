import useDocumentTitle from '../hooks/useDocumentTitle'
import Hero from '../components/sections/home/Hero'
import TrustStrip from '../components/sections/home/TrustStrip'
import ServicesGrid from '../components/sections/home/ServicesGrid'
import IssueBanner from '../components/sections/home/IssueBanner'
import FindDevice from '../components/sections/home/FindDevice'
import HowItWorks from '../components/sections/home/HowItWorks'
import AccessoriesBand from '../components/sections/home/AccessoriesBand'
import ServiceAreas from '../components/sections/home/ServiceAreas'
import Reviews from '../components/sections/home/Reviews'
import FaqSection from '../components/sections/home/FaqSection'
import CtaBand from '../components/sections/home/CtaBand'

export default function Home() {
  useDocumentTitle(
    'FixPoint — Doorstep Phone Repair in Manchester',
    'Professional phone and tablet repairs in Manchester with transparent pricing and convenient doorstep booking.',
  )
  return (
    <>
      <Hero />
      <TrustStrip />
      <ServicesGrid />
      <IssueBanner />
      <FindDevice />
      <HowItWorks />
      <AccessoriesBand />
      <ServiceAreas />
      <Reviews />
      <FaqSection />
      <CtaBand />
    </>
  )
}
