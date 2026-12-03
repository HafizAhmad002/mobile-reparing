import { Link } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import { SITE } from '../data/site'
import { useSettings } from '../lib/settings'
import { FacebookIcon, InstagramIcon } from './ui/SocialIcons'
import Logo from './ui/Logo'

const COLUMNS = [
  {
    title: 'Quick links',
    links: [
      { label: 'Services', to: '/services' },
      { label: 'Prices', to: '/prices' },
      { label: 'Accessories', to: '/shop' },
      { label: 'Areas', to: '/areas' },
      { label: 'Track your order', to: '/track' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About', to: '/about' },
      { label: 'Blog', to: '/blog' },
      { label: 'Contact', to: '/contact' },
      { label: 'FAQ', to: '/faq' },
    ],
  },
]

const soft = 'text-tint'

export default function Footer() {
  useSettings() // phone, email and hours come from Admin → Settings
  const socials = [
    { label: 'Instagram', href: '#', Icon: InstagramIcon },
    { label: 'Facebook', href: '#', Icon: FacebookIcon },
    { label: 'WhatsApp', href: SITE.whatsapp, Icon: (p) => <MessageCircle size={18} strokeWidth={2} {...p} /> },
  ]
  return (
    <footer className="bg-accent text-white">
      <div className="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
        {/* Brand */}
        <div>
          <Logo light />
          <p className="mt-4 text-sm font-bold">Phone Repair, Made Simple.</p>
          <p className={`mt-3 max-w-[260px] text-sm leading-relaxed ${soft}`}>
            Doorstep phone and tablet repair across Manchester. We come to you.
          </p>
        </div>

        {/* Link columns */}
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h3 className="mb-3 text-sm font-bold">{col.title}</h3>
            <ul className="space-y-0.5">
              {col.links.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className={`inline-flex min-h-8 items-center text-sm hover:text-white hover:underline ${soft}`}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        {/* Contact */}
        <div>
          <h3 className="mb-3 text-sm font-bold">Contact</h3>
          <ul className={`space-y-2.5 text-sm ${soft}`}>
            <li><a href={SITE.directions} target="_blank" rel="noreferrer" className="inline-block max-w-[240px] leading-relaxed hover:text-white hover:underline">{SITE.address}</a></li>
            <li><a href={SITE.phoneLink} className="break-words hover:text-white">{SITE.phone}</a></li>
            <li><a href={SITE.emailLink} className="break-all hover:text-white">{SITE.email}</a></li>
            <li>{SITE.hours}</li>
          </ul>
          <div className="mt-4 flex gap-2.5">
            {socials.map(({ label, href, Icon }) => (
              <a
                key={label}
                href={href}
                aria-label={label}
                className="grid size-11 place-items-center rounded-lg border border-white/25 text-white transition-colors hover:bg-white/10"
              >
                <Icon />
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom bar. The extra padding keeps the links clear of the floating WhatsApp button. */}
      <div className="border-t border-white/15">
        <div className={`wrap flex flex-wrap items-center justify-between gap-3 py-5 text-[13px] max-sm:pb-20 sm:max-[1420px]:pr-24 ${soft}`}>
          <p>© {new Date().getFullYear()} FixPoint. All rights reserved.</p>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {['Privacy Policy', 'Terms & Conditions'].map((t) => (
              <a key={t} href="#" className="inline-flex min-h-8 items-center underline underline-offset-4 hover:text-white">{t}</a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}
