import { ArrowRight, Handshake, Headphones, MessageCircle, ShieldCheck, User, Wrench, Zap } from 'lucide-react'
import Button from '../components/ui/Button'
import { H2 } from '../components/sections/home/HomeHeading'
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

export default function About() {
  useDocumentTitle('About — FixZeno Manchester', 'Meet the person who repairs your phone. Doorstep phone and tablet repair in Manchester.')
  useSettings() // name and WhatsApp number come from Admin → Settings
  const name = BUSINESS.techName && !BUSINESS.techName.startsWith('[') ? BUSINESS.techName : '[Your name]'
  const message = SITE.whatsapp ? { href: SITE.whatsapp } : { to: '/contact' }

  return (
    <>
      {/* The photo fills the top; its plain green left side holds the words. On phones the words sit under it */}
      <section className="on-dark relative isolate overflow-hidden bg-[#032b1d] text-white">
        <div className="relative lg:absolute lg:inset-0 lg:-z-10">
          <img src="/images/about/hero.jpg" alt={`${name}, the FixZeno technician, at the repair bench`} width="1774" height="887" fetchpriority="high"
            className="aspect-[4/3] w-full object-cover object-[72%_20%] sm:aspect-[2/1] lg:aspect-auto lg:h-full lg:object-[60%_25%]" />
          {/* Darkens the side under the words; on phones it fades the photo into the green below */}
          <span className="absolute inset-0 bg-gradient-to-t from-[#032b1d] to-transparent to-35% lg:bg-gradient-to-r lg:from-[#032b1d]/85 lg:via-[#032b1d]/55 lg:via-30% lg:to-48%" aria-hidden="true" />
        </div>
        <div className="wrap pb-10 pt-4 lg:flex lg:h-[clamp(520px,44vw,680px)] lg:items-end lg:pb-14 lg:pt-0">
          <div className="lg:max-w-[390px] xl:max-w-[460px]">
            <p className="inline-flex items-center gap-2.5 rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold ring-1 ring-white/20">
              <User size={17} className="fill-white" aria-hidden="true" /> About FixZeno
            </p>
            <h1 className="mt-5 text-[clamp(32px,3.6vw,52px)] font-bold leading-[1.1] tracking-[-0.02em]">Phone repair that<br className="max-sm:hidden" /> comes to you</h1>
            <p className="mt-4 max-w-[540px] text-base leading-relaxed text-tint xl:text-lg">
              Quality service, honest advice and fast, affordable repairs at your door in Manchester.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button to="/book" size="lg" variant="white"><Wrench size={18} aria-hidden="true" /> Book a repair <ArrowRight size={17} aria-hidden="true" /></Button>
              <Button {...message} size="lg" variant="outline"><MessageCircle size={18} aria-hidden="true" /> Message Me</Button>
            </div>
          </div>
        </div>
      </section>

      {/* The story, with the four promises beside it: same top, same bottom */}
      <section className="wrap grid gap-10 pt-14 lg:grid-cols-2 lg:gap-0 lg:pt-[70px]">
        <div className="lg:border-r lg:border-line lg:pr-12">
          <p className="flex items-center gap-2.5 text-sm font-semibold text-accent"><span className="h-1 w-6 rounded-full bg-accent" aria-hidden="true" /> My Story</p>
          <h2 className={`${H2} mt-2`}>Hi, I’m {name}</h2>
          <p className="mt-4 text-base leading-relaxed text-muted sm:text-[17px]">
            I’m a passionate technician and a technology enthusiast with a strong focus on providing reliable phone repair services. With years of hands-on experience and a deep understanding of mobile devices, I started FixZeno to offer high-quality repair solutions in Manchester.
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
              <h3 className="mt-3 text-base font-bold sm:text-lg">{title}</h3>
              <p className="mt-1 max-w-[180px] text-[13px] leading-relaxed text-muted sm:text-sm">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="wrap pt-12 lg:pt-14">
        <div className="on-dark vector deep flex flex-col items-start gap-5 overflow-hidden rounded-xl px-6 py-8 text-white md:flex-row md:items-center md:gap-8 md:px-12">
          <span className="pointer-events-none absolute -bottom-28 -right-12 size-72 rounded-full bg-white/[0.07]" aria-hidden="true" />
          <span className="pointer-events-none absolute -bottom-36 right-6 size-72 rounded-full bg-white/[0.05]" aria-hidden="true" />
          <Handshake className="size-16 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <div className="relative flex-1">
            <h2 className="text-[clamp(28px,2.8vw,34px)] font-bold tracking-[-0.02em]">Our commitment</h2>
            <p className="mt-1.5 text-base leading-relaxed text-tint">We are committed to providing the best repair experience with honesty, care and professionalism.</p>
          </div>
          <Button to="/book" variant="white" size="lg" className="relative shrink-0">Book a repair <ArrowRight size={17} aria-hidden="true" /></Button>
        </div>
      </section>
    </>
  )
}
