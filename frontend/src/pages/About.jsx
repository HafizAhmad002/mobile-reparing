import {
  ArrowRight, Award, Clock, Handshake, MapPin, MessageCircle, ShieldCheck, Smartphone, Smile, Star, Wallet, Zap,
} from 'lucide-react'
import Button from '../components/ui/Button'
import { H2 } from '../components/sections/home/HomeHeading'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { BUSINESS } from '../data/business'
import { SITE } from '../data/site'
import { useSettings } from '../lib/settings'

const IDEAS = [
  { Icon: Zap, title: 'Fast Service' },
  { Icon: Handshake, title: 'Honest Prices' },
  { Icon: Smile, title: 'Customer First' },
]
const REASONS = [
  { Icon: ShieldCheck, title: 'Professional Service', text: 'One technician does every repair.' },
  { Icon: Award, title: 'Quality Parts', text: 'Tested before they are fitted.' },
  { Icon: Clock, title: 'On-Time Service', text: 'We arrive in the time you choose.' },
  { Icon: Wallet, title: 'Affordable Prices', text: 'Agreed with you before work starts.' },
]

export default function About() {
  useDocumentTitle('About — FixPoint Manchester', 'Meet the person who repairs your phone. One technician, honest prices, doorstep repair in Manchester.')
  useSettings() // name, WhatsApp number and warranty come from Admin → Settings
  const name = BUSINESS.techName && !BUSINESS.techName.startsWith('[') ? BUSINESS.techName : '[Your name]'
  const message = BUSINESS.whatsapp || BUSINESS.phone ? { href: SITE.whatsapp } : { to: '/contact' }
  const months = BUSINESS.warrantyMonths

  const facts = [
    { Icon: Smartphone, big: months ? `${months}-Month` : 'Repair', small: 'Warranty on repairs' },
    { Icon: Star, big: 'No fix, no fee', small: 'Free if we can’t repair it' },
    { Icon: MapPin, big: 'Manchester', small: '& surrounding areas' },
  ]

  return (
    <>
      {/* Who */}
      <section className="wrap grid items-center gap-12 pt-10 lg:grid-cols-2 lg:pt-14">
        <div>
          <h1 className="text-[clamp(34px,4.2vw,54px)] font-extrabold leading-[1.12] tracking-[-0.035em] text-accent">
            Hi, I’m {name}.<br />I fix your phone{' '}
            <span className="relative inline-block">
              myself.
              <svg viewBox="0 0 300 14" preserveAspectRatio="none" className="absolute -bottom-1.5 left-0 h-2.5 w-full" aria-hidden="true">
                <path d="M3 11 C 70 3, 210 1, 297 8" fill="none" stroke="var(--color-orange)" strokeWidth="3.5" strokeLinecap="round" />
              </svg>
            </span>
          </h1>
          <p className="mt-6 max-w-[520px] text-[17px] leading-relaxed text-muted sm:text-lg">
            FixPoint is not a big company with a big team. It’s a dedicated repair service in Manchester, coming to your door with the tools to fix your phone or tablet while you wait.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button to="/book" size="lg">Book a Repair <ArrowRight size={17} aria-hidden="true" /></Button>
            <Button {...message} size="lg" variant="secondary"><MessageCircle size={18} aria-hidden="true" /> Message me</Button>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[600px] lg:max-w-none">
          <img src="/images/about/bench.jpg" alt="Gloved hands repairing an opened phone" width="860" height="620" fetchpriority="high"
            className="aspect-[860/620] w-full rounded-[40px] rounded-tr-xl object-cover shadow-[0_0_50px_-8px_rgba(80,160,90,0.55)] sm:rounded-[56px] sm:rounded-tr-2xl" />
          <div className="absolute left-[-4.8%] top-[4.3%] grid aspect-square w-[27%] place-content-center justify-items-center rounded-full bg-white text-center shadow-[0_18px_36px_-18px_rgba(24,63,53,0.55)]">
            <ShieldCheck className="size-7 fill-accent text-white sm:size-12" strokeWidth={1.8} aria-hidden="true" />
            <p className="mt-1 text-[11px] font-extrabold leading-tight sm:mt-1.5 sm:text-[15px]">Trusted<br />Service</p>
          </div>
        </div>
      </section>

      {/* Story */}
      <section className="wrap grid items-center gap-10 pt-16 lg:grid-cols-2 lg:gap-16 lg:pt-[90px]">
        <div className="relative mx-auto w-full max-w-[560px] lg:max-w-none">
          <span className="absolute inset-0 -translate-x-3 translate-y-3 -rotate-[3deg] rounded-[28px] border-2 border-accent/60" aria-hidden="true" />
          <img src="/images/about/story.jpg" alt="A technician’s gloved hands working on a phone at a desk" loading="lazy" width="756" height="472"
            className="relative aspect-[756/472] w-full -rotate-1 rounded-[24px] object-cover shadow-[0_24px_40px_-22px_rgba(24,63,53,0.6)]" />
        </div>
        <div>
          <h2 className={H2}>Driven by a simple idea</h2>
          <p className="mt-4 max-w-[540px] text-[17px] leading-relaxed text-muted sm:text-lg">
            FixPoint was built with one goal — to make phone repair easy, affordable and reliable for everyone in Manchester. We believe in quality work, honest service and putting customers first.
          </p>
          <ul className="mt-7 flex flex-wrap gap-y-4">
            {IDEAS.map(({ Icon, title }) => (
              <li key={title} className="flex items-center gap-3 pr-5 sm:border-r sm:border-line sm:last:border-0 sm:[&:not(:first-child)]:pl-5">
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-tint text-accent"><Icon size={22} strokeWidth={2.2} aria-hidden="true" /></span>
                <span className="text-sm font-bold">{title}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Why us, with the facts card beside it: same top, same bottom */}
      <section className="wrap grid gap-8 pt-16 lg:grid-cols-[minmax(0,1fr)_340px] lg:pt-[90px]">
        <div className="flex min-w-0 flex-col">
          <h2 className={H2}>One person, done properly</h2>
          <p className="mt-2 text-base text-muted sm:text-[17px]">With FixPoint, you get more than a repair — you get peace of mind.</p>
          <ul className="mt-6 grid flex-1 grid-cols-2 gap-3.5 md:grid-cols-4">
            {REASONS.map(({ Icon, title, text }) => (
              <li key={title} className="flex flex-col items-center rounded-xl border border-line bg-white px-3 py-6 text-center lg:pt-12">
                <span className="grid size-14 place-items-center rounded-full bg-tint text-accent"><Icon size={26} strokeWidth={2.2} aria-hidden="true" /></span>
                <h3 className="mt-4 text-[15px] font-bold leading-snug">{title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </div>

        <aside className="relative overflow-hidden rounded-xl bg-tint/70 p-6 sm:p-7" aria-labelledby="local-title">
          <img src="/images/home/manchester-town-hall.webp" alt="" loading="lazy"
            className="pointer-events-none absolute -right-8 bottom-0 h-[75%] w-[70%] object-cover opacity-30 mix-blend-multiply [mask-image:linear-gradient(to_left,black_35%,transparent)]" />
          <div className="relative">
            <h2 id="local-title" className="text-[22px] font-extrabold leading-snug tracking-[-0.02em] text-accent">Local repairs<br />you can trust</h2>
            <ul className="mt-5 space-y-5 border-t border-[#c4d4c0] pt-5">
              {facts.map(({ Icon, big, small }) => (
                <li key={small} className="flex items-center gap-3.5">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-accent"><Icon size={21} strokeWidth={2.2} aria-hidden="true" /></span>
                  <span className="leading-tight">
                    <span className="block text-lg font-extrabold">{big}</span>
                    <span className="text-[13px] text-body">{small}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </section>

      {/* Call to action */}
      <section className="wrap pt-10 lg:pt-14">
        <div className="relative flex flex-col items-start gap-6 overflow-hidden rounded-xl bg-accent px-6 py-8 text-white md:flex-row md:items-center md:px-14">
          <span className="pointer-events-none absolute -bottom-40 right-[22%] size-80 rounded-full border-[28px] border-white/[0.06]" aria-hidden="true" />
          <Smartphone className="size-16 shrink-0" strokeWidth={1.25} aria-hidden="true" />
          <div className="relative flex-1">
            <h2 className="text-[clamp(26px,3vw,36px)] font-extrabold tracking-[-0.03em]">Need a repair?</h2>
            <p className="mt-1 text-base text-[#D8E5D8] sm:text-lg">Get in touch today and let’s get your device fixed.</p>
          </div>
          <Button to="/contact" variant="white" size="lg" className="relative">Contact Us <ArrowRight size={17} aria-hidden="true" /></Button>
        </div>
      </section>
    </>
  )
}
