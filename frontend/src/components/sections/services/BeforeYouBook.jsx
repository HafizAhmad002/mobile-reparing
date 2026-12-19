import { Link } from 'react-router-dom'
import { BadgeCheck, FileCheck, Headset, Smartphone, Tablet } from 'lucide-react'
import { H2 } from '../home/HomeHeading'
import { BUSINESS } from '../../../data/business'
import { SITE } from '../../../data/site'
import { services } from '../../../data/services'
import { useSettings } from '../../../lib/settings'

const LOGOS = [
  ['Apple', 'apple'], ['Samsung', 'samsung'], ['Google Pixel', 'google-pixel'], ['Xiaomi', 'xiaomi'],
  ['OnePlus', 'oneplus'], ['Oppo', 'oppo'], ['Motorola', 'motorola'], ['Huawei', 'huawei'],
]
const SCREEN_ALT = services.find((s) => s.id === 'screen').alt
const link = 'font-semibold text-accent underline underline-offset-4'

function Row({ Icon, title, children }) {
  return (
    <li className="flex gap-4 border-t border-line py-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-tint text-accent"><Icon size={20} strokeWidth={2} aria-hidden="true" /></span>
      <div className="min-w-0">
        <h3 className="text-[17px] font-semibold">{title}</h3>
        <div className="mt-1 text-[15px] leading-relaxed text-muted">{children}</div>
      </div>
    </li>
  )
}

export default function BeforeYouBook() {
  useSettings() // the warranty length and contact details come from Admin → Settings
  const months = BUSINESS.warrantyMonths
  return (
    <section className="border-y border-line bg-white/60 py-16 lg:py-[90px]">
      <div className="wrap grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] lg:gap-16">
        <figure className="flex flex-col">
          <div className="h-[280px] overflow-hidden rounded-xl sm:h-[400px] lg:h-full lg:min-h-[560px] lg:flex-1">
            <img src="/images/services/screen.webp" alt={SCREEN_ALT} loading="lazy" className="size-full scale-[1.25] object-cover" />
          </div>
          <figcaption className="mt-3 text-[13px] text-muted">Every repair is done with proper tools — at your home, office or a café.</figcaption>
        </figure>

        <div>
          <h2 className={H2}>Everything you need to know about our repairs</h2>
          <p className="mt-3 text-base text-muted">Clear answers on what we repair, how we work and what’s covered.</p>
          <ul className="mt-6">
            <Row Icon={Smartphone} title="Supported mobile brands">
              <p>Apple, Samsung, Google Pixel, Xiaomi, OnePlus, OPPO, Motorola, Huawei and more.</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {LOGOS.map(([name, file]) => (
                  <li key={file}>
                    <Link to={`/book?${new URLSearchParams({ kind: 'phone', brand: name })}`} aria-label={`Book a ${name} repair`} title={name}
                      className="grid h-11 w-[63px] place-items-center rounded-lg border border-line bg-white px-1.5 hover:border-accent">
                      <img src={`/images/brands/${file}.png`} alt={name} loading="lazy" className="h-7 w-full object-contain" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Row>
            <Row Icon={Tablet} title="Tablet repairs">
              Yes — screens, batteries and charging ports on tablets too. <Link to="/book?kind=tablet" className={link}>Tell us your model</Link> and we’ll confirm the price.
            </Row>
            <Row Icon={BadgeCheck} title="Repair quality">
              Parts are checked before fitting, and every repair is tested in front of you before you pay. If we can’t fix it, you don’t pay for the repair.
            </Row>
            <Row Icon={FileCheck} title="Warranty information">
              Every repair includes a {months ? `${months}-month ` : ''}warranty on parts and labour.
            </Row>
            <Row Icon={Headset} title="Customer support">
              A real person replies — {SITE.whatsapp && <><a href={SITE.whatsapp} className={link}>on WhatsApp</a>, </>}through the <Link to="/contact" className={link}>contact form</Link>.
            </Row>
          </ul>
        </div>
      </div>
    </section>
  )
}
