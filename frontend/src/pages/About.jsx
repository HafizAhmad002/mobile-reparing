import { ArrowRight, Handshake, Headphones, MessageCircle, ShieldCheck, User, Wrench, Zap } from 'lucide-react'
import Button from '../components/ui/Button'
import { H1, H2 } from '../components/sections/home/HomeHeading'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { BUSINESS } from '../data/business'
import { SITE } from '../data/site'
import { useSettings } from '../lib/settings'

// A solid gear with a hole (the outline icon set has none)
const Gear = ({ size, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M19.43 12.98c.04-.32.07-.64.07-.98s-.03-.66-.07-.98l2.11-1.65c.19-.15.24-.42.12-.64l-2-3.46c-.12-.22-.39-.3-.61-.22l-2.49 1c-.52-.4-1.08-.73-1.69-.98l-.38-2.65C14.46 2.18 14.25 2 14 2h-4c-.25 0-.46.18-.49.42l-.38 2.65c-.61.25-1.17.59-1.69.98l-2.49-1c-.23-.09-.49 0-.61.22l-2 3.46c-.13.22-.07.49.12.64l2.11 1.65c-.04.32-.07.65-.07.98s.03.66.07.98l-2.11 1.65c-.19.15-.24.42-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1c.52.4 1.08.73 1.69.98l.38 2.65c.03.24.24.42.49.42h4c.25 0 .46-.18.49-.42l.38-2.65c.61-.25 1.17-.59 1.69-.98l2.49 1c.23.09.49 0 .61-.22l2-3.46c.12-.22.07-.49-.12-.64l-2.11-1.65zM12 15.5c-1.93 0-3.5-1.57-3.5-3.5s1.57-3.5 3.5-3.5 3.5 1.57 3.5 3.5-1.57 3.5-3.5 3.5z" />
  </svg>
)

const REASONS = [
  { Icon: ShieldCheck, title: 'Trusted Service', text: 'Your trust is our priority.', icon: 'fill-accent text-accent [&>path:last-child]:stroke-white' },
  { Icon: Zap, title: 'Fast Repair', text: 'Get back to what you love quickly.', icon: 'fill-accent text-accent' },
  { Icon: Gear, title: 'Quality Parts', text: 'Only the best components.', icon: 'text-accent' },
  { Icon: Headphones, title: 'Expert Support', text: 'Friendly help whenever you need.', icon: 'text-accent' },
]

// The photo in its slanted frame, with the green shapes behind it
function Portrait({ name }) {
  const frame = 'M92 500 L150 100 Q160 34 228 28 L548 6 Q604 4 594 62 L538 418 Q528 478 466 486 Q380 498 300 500 Z'
  return (
    <svg viewBox="0 0 620 500" className="block h-auto w-full overflow-visible" role="img" aria-label={`${name}, the FixPoint technician`}>
      <defs><clipPath id="portrait-frame"><path d={frame} /></clipPath></defs>
      <path d="M2 500 C-18 392 52 318 168 292 L140 500 Z" className="fill-sky opacity-50" />
      <path d="M44 500 L116 96 Q130 18 216 12 L590 -6 Q660 -6 644 70 L572 430 Q556 500 470 500 Z" className="fill-accent" />
      <path d="M590 500 C640 420 690 330 700 200 L760 500 Z" className="fill-sky opacity-40" />
      <path d={frame} fill="none" stroke="#fff" strokeWidth="8" />
      <image href="/images/about/ali.jpg" x="92" y="0" width="502" height="573" preserveAspectRatio="xMidYMin slice" clipPath="url(#portrait-frame)" />
      <g stroke="var(--color-accent)" strokeWidth="8" strokeLinecap="round" aria-hidden="true">
        <path d="M82 84 L66 54" />
        <path d="M70 108 L40 94" />
        <path d="M70 136 L44 140" />
      </g>
    </svg>
  )
}

export default function About() {
  useDocumentTitle('About — FixPoint Manchester', 'Meet the person who repairs your phone. Doorstep phone and tablet repair in Manchester.')
  useSettings() // name and WhatsApp number come from Admin → Settings
  const name = BUSINESS.techName && !BUSINESS.techName.startsWith('[') ? BUSINESS.techName : '[Your name]'
  const message = BUSINESS.whatsapp || BUSINESS.phone ? { href: SITE.whatsapp } : { to: '/contact' }

  return (
    <>
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-r from-page via-[#eef0e4] to-tint/70">
        <div className="wrap grid items-end gap-8 lg:grid-cols-2 lg:gap-10">
          <div className="self-center pt-10 lg:py-14">
            <p className="inline-flex items-center gap-2.5 rounded-full bg-tint px-4 py-2 text-sm font-bold text-accent">
              <User size={17} className="fill-accent" aria-hidden="true" /> About FixPoint
            </p>
            <h1 className={`${H1} mt-6`}>Your Trusted Phone<br className="max-sm:hidden" /> Repair Partner</h1>
            <p className="mt-5 max-w-[490px] text-[17px] leading-relaxed text-body sm:text-lg">
              At FixPoint, we believe in quality service, honest advice and complete customer satisfaction. We’re here to keep you connected with fast, reliable and affordable repair solutions.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button to="/book" size="lg"><Wrench size={18} aria-hidden="true" /> Book a Repair <ArrowRight size={17} aria-hidden="true" /></Button>
              <Button {...message} size="lg" variant="secondary"><MessageCircle size={18} aria-hidden="true" /> Message Me</Button>
            </div>
          </div>
          <div className="mx-auto w-full max-w-[600px] pt-2 lg:mr-0 lg:pt-6"><Portrait name={name} /></div>
        </div>
      </section>

      {/* The story, with the four promises beside it: same top, same bottom */}
      <section className="wrap grid gap-10 pt-14 lg:grid-cols-2 lg:gap-0 lg:pt-[70px]">
        <div className="lg:border-r lg:border-line lg:pr-12">
          <p className="flex items-center gap-2.5 text-sm font-bold text-accent"><span className="h-1 w-6 rounded-full bg-accent" aria-hidden="true" /> My Story</p>
          <h2 className={`${H2} mt-2`}>Hi, I’m {name}</h2>
          <p className="mt-4 text-base leading-relaxed text-muted sm:text-[17px]">
            I’m a passionate technician and a technology enthusiast with a strong focus on providing reliable phone repair services. With years of hands-on experience and a deep understanding of mobile devices, I started FixPoint to offer high-quality repair solutions in Manchester.
          </p>
          <p className="mt-3 text-base leading-relaxed text-muted sm:text-[17px]">
            My goal is simple — to help you get your device fixed quickly, affordably and with complete trust.
          </p>
          <div className="mt-6 inline-block" aria-hidden="true">
            <p className="font-script text-[40px] leading-none text-ink">{name}</p>
            <svg viewBox="0 0 240 14" preserveAspectRatio="none" className="mt-1 h-3 w-full text-ink"><path d="M28 11 C 90 3, 170 2, 238 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </div>
        </div>

        <ul className="grid auto-rows-fr grid-cols-2 gap-3.5 lg:pl-12">
          {REASONS.map(({ Icon, title, text, icon }) => (
            <li key={title} className="flex flex-col items-center justify-center rounded-xl border border-line bg-white px-3 py-6 text-center">
              <Icon size={44} strokeWidth={2} className={icon} aria-hidden="true" />
              <h3 className="mt-3 text-base font-extrabold sm:text-lg">{title}</h3>
              <p className="mt-1 max-w-[180px] text-[13px] leading-relaxed text-muted sm:text-sm">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="wrap pt-12 lg:pt-14">
        <div className="relative flex flex-col items-start gap-5 overflow-hidden rounded-xl bg-accent px-6 py-8 text-white md:flex-row md:items-center md:gap-8 md:px-12">
          <span className="pointer-events-none absolute -bottom-28 -right-12 size-72 rounded-full bg-white/[0.07]" aria-hidden="true" />
          <span className="pointer-events-none absolute -bottom-36 right-6 size-72 rounded-full bg-white/[0.05]" aria-hidden="true" />
          <Handshake className="size-16 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <div className="relative flex-1">
            <h2 className="text-[clamp(26px,2.8vw,32px)] font-extrabold tracking-[-0.03em]">Our Commitment</h2>
            <p className="mt-1.5 text-base leading-relaxed text-tint">We are committed to providing the best repair experience with honesty, care and professionalism.</p>
          </div>
          <Button to="/book" variant="white" size="lg" className="relative shrink-0">Book a Repair <ArrowRight size={17} aria-hidden="true" /></Button>
        </div>
      </section>
    </>
  )
}
