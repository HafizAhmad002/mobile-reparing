import { Link } from 'react-router-dom'
import { Mail, MessageCircle } from 'lucide-react'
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
  // Only the links that exist: the owner adds Instagram / Facebook / WhatsApp in Admin → Settings
  const socials = [
    { label: 'Instagram', href: SITE.instagram, Icon: InstagramIcon },
    { label: 'Facebook', href: SITE.facebook, Icon: FacebookIcon },
    { label: 'WhatsApp', href: SITE.whatsapp, Icon: (p) => <MessageCircle size={18} strokeWidth={2} {...p} /> },
  ].filter((s) => s.href)
  return (
    <footer className="on-dark bg-accent text-white">
      <div className="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
        {/* Brand */}
        <div>
          <Logo light />
          <p className="mt-4 text-sm font-semibold">Phone repair, made simple.</p>
          <p className={`mt-3 max-w-[260px] text-sm leading-relaxed ${soft}`}>
            Doorstep phone and tablet repair across Manchester. We come to you.
          </p>
        </div>

        {/* Link columns */}
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="mb-3 text-sm font-semibold">{col.title}</h2>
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
          <h2 className="mb-3 text-sm font-semibold">Contact</h2>
          <ul className={`space-y-2.5 text-sm ${soft}`}>
            <li><a href={SITE.directions} target="_blank" rel="noreferrer" className="inline-block max-w-[240px] leading-relaxed hover:text-white hover:underline">{SITE.address}</a></li>
            {SITE.phone && <li><a href={SITE.phoneLink} className="break-words hover:text-white hover:underline">{SITE.phone}</a></li>}
            {/* The email set in Admin → Settings: one button with the icon and the address, opening a new email to it */}
            {SITE.email && (
              <li>
                <a href={SITE.emailLink} className="inline-flex min-h-11 max-w-full items-center gap-2.5 rounded-lg border border-white/25 px-3.5 py-2 text-white transition-colors hover:bg-white/10">
                  <Mail size={18} strokeWidth={2} className="shrink-0" aria-hidden="true" />
                  <span className="break-all">{SITE.email}</span>
                </a>
              </li>
            )}
            {SITE.hours && <li>{SITE.hours}</li>}
          </ul>
          {socials.length > 0 && <div className="mt-4 flex gap-2.5">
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
          </div>}
        </div>
      </div>

      {/* Bottom bar. The extra padding keeps the links clear of the floating WhatsApp button. */}
      <div className="border-t border-white/15">
        <div className={`wrap flex flex-wrap items-center justify-between gap-3 py-5 text-[13px] max-sm:pb-20 sm:max-[1420px]:pr-24 ${soft}`}>
          <p>© {new Date().getFullYear()} FixZeno. All rights reserved.</p>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {[['Privacy Policy', '/privacy'], ['Terms & Conditions', '/terms']].map(([t, to]) => (
              <Link key={t} to={to} className="inline-flex min-h-8 items-center underline underline-offset-4 hover:text-white">{t}</Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}
