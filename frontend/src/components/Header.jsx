import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Heart, LayoutDashboard, Menu, ShoppingCart, Truck, X } from 'lucide-react'
import Button from './ui/Button'
import Logo from './ui/Logo'
import TopBar from './TopBar'
import { WhatsAppIcon } from './ui/SocialIcons'
import { SITE } from '../data/site'
import { useSettings } from '../lib/settings'
import useDialog from '../hooks/useDialog'
import { ADMIN_URL } from '../lib/adminSite'
import { cameFromAdmin } from '../lib/fromAdmin'
import { openCart, useCart, useSaved } from '../lib/cart'
import { useAccessories } from '../lib/stock'

export const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Services', to: '/services' },
  { label: 'Prices', to: '/prices' },
  { label: 'Accessories', to: '/shop' },
  { label: 'Areas', to: '/areas' },
  { label: 'About', to: '/about' },
  { label: 'Blog', to: '/blog' },
  { label: 'Contact', to: '/contact' },
]

// Track an order without any account (an icon on smaller screens; phones also have it in the menu)
// For the owner who came here with "View website" in the admin panel, it becomes a way back to the dashboard.
function TrackLink() {
  if (cameFromAdmin()) {
    return (
      <a href={ADMIN_URL} aria-label="Back to the admin dashboard" title="Back to the admin dashboard" className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-accent px-2.5 text-sm font-semibold text-accent transition-colors hover:bg-tint">
        <LayoutDashboard size={19} aria-hidden="true" /><span className="sr-only min-[1536px]:not-sr-only">Dashboard</span>
      </a>
    )
  }
  return (
    <NavLink to="/track" title="Track your order" className={({ isActive }) => `hidden h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-2.5 text-sm font-semibold transition-colors md:inline-flex ${isActive ? 'bg-tint text-accent' : 'text-body hover:bg-tint hover:text-accent'}`}>
      <Truck size={19} aria-hidden="true" /><span className="sr-only min-[1536px]:not-sr-only">Track order</span>
    </NavLink>
  )
}

// The green button beside "Book a repair": WhatsApp once a number is set in Admin → Settings,
// until then a message to us. The word shows where there is room for it.
function ChatButton() {
  useSettings()
  const inside = (
    <>
      <WhatsAppIcon width={18} height={18} />
      <span className="sr-only min-[1300px]:not-sr-only">{SITE.whatsapp ? 'WhatsApp' : 'Message us'}</span>
    </>
  )
  return SITE.whatsapp
    ? <Button href={SITE.whatsapp} target="_blank" rel="noreferrer" variant="whatsapp" size="sm" title="Chat on WhatsApp">{inside}</Button>
    : <Button to="/contact#message" variant="whatsapp" size="sm" title="Send us a message">{inside}</Button>
}

// Favourite items: shown everywhere once there is one, and opens the list of them
function FavouritesButton() {
  const saved = useSaved()
  const count = useAccessories().filter((a) => saved.includes(a.id)).length
  if (!count) return null
  return (
    <Link to="/shop?favourites=1" aria-label={`Your favourites, ${count} ${count === 1 ? 'item' : 'items'}`} title="Your favourites"
      className="relative grid size-11 shrink-0 place-items-center rounded-lg border border-field bg-white text-accent hover:border-accent">
      <Heart size={19} aria-hidden="true" />
      <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-semibold text-white">{count}</span>
    </Link>
  )
}

// The cart: shown on the accessories page, and everywhere once something is in it
function CartButton() {
  const { pathname } = useLocation()
  const { count } = useCart()
  if (!count && pathname !== '/shop') return null
  return (
    <button type="button" onClick={openCart} aria-label={`Open cart, ${count} ${count === 1 ? 'item' : 'items'}`} title="Your cart"
      className="relative grid size-11 shrink-0 place-items-center rounded-lg border border-field bg-white text-accent hover:border-accent">
      <ShoppingCart size={19} aria-hidden="true" />
      {count > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-semibold text-white">{count}</span>}
    </button>
  )
}

export default function Header() {
  const [open, setOpen] = useState(false)
  const reduce = useReducedMotion()
  const { pathname } = useLocation()

  // Close the mobile menu when the page changes
  useEffect(() => setOpen(false), [pathname])
  const menu = useDialog(open, () => setOpen(false), 'button')

  return (
    <>
      <a href="#main" className="sr-only z-[200] rounded-lg bg-accent px-4 py-3 font-semibold text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
      <TopBar />
      <header className="sticky top-0 z-50 border-b-2 border-[#bcd9c4] bg-white shadow-[0_2px_10px_rgba(24,63,53,0.06)] print:hidden">
        <div className="wrap flex h-[72px] items-center justify-between gap-3">
          <Logo />

          {/* Desktop nav */}
          <nav aria-label="Main" className="hidden items-center min-[1100px]:flex">
            {NAV_LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === '/'}
                className={({ isActive }) =>
                  `inline-flex h-11 items-center rounded-lg border-2 px-2.5 text-[15px] transition-colors min-[1440px]:px-3 ${
                    isActive
                      ? 'border-accent font-semibold text-accent'
                      : 'border-transparent font-medium text-body hover:text-accent'
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            <TrackLink />
            <FavouritesButton />
            <CartButton />
            <div className="hidden md:block">
              <ChatButton />
            </div>
            <div className="hidden sm:block">
              <Button to="/book" size="sm" className="fx-moving">Book a repair</Button>
            </div>
            <button
              type="button"
              aria-label="Open menu"
              aria-expanded={open}
              onClick={() => setOpen(true)}
              className="grid size-11 place-items-center rounded-lg border border-field bg-white text-ink min-[1100px]:hidden"
            >
              <Menu size={20} strokeWidth={2} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile menu */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="overlay"
              className="fixed inset-0 z-50 bg-ink/40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.aside
              key="panel"
              ref={menu}
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className="fixed inset-y-0 right-0 z-50 flex w-[min(86vw,360px)] flex-col bg-white p-5 shadow-[0_16px_40px_-20px_rgba(14,15,19,0.3)]"
              initial={reduce ? { opacity: 0 } : { x: '100%' }}
              animate={reduce ? { opacity: 1 } : { x: 0 }}
              exit={reduce ? { opacity: 0 } : { x: '100%' }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="mb-2 flex justify-end">
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => setOpen(false)}
                  className="grid size-11 place-items-center rounded-lg border border-field bg-white"
                >
                  <X size={20} strokeWidth={2} />
                </button>
              </div>
              <nav aria-label="Mobile" className="flex flex-1 flex-col overflow-y-auto">
                {cameFromAdmin() ? (
                  <a href={ADMIN_URL} className="mb-3 flex shrink-0 items-center gap-3 rounded-lg border border-accent bg-white px-4 py-3.5 text-base font-semibold text-accent">
                    <LayoutDashboard size={19} aria-hidden="true" /> Back to the dashboard
                  </a>
                ) : (
                  <Link to="/track" onClick={() => setOpen(false)} className="mb-3 flex shrink-0 items-center gap-3 rounded-lg border border-line bg-white px-4 py-3.5 text-base font-semibold text-ink">
                    <Truck size={19} className="text-accent" aria-hidden="true" /> Track your order
                  </Link>
                )}
                {NAV_LINKS.map((l) => (
                  <NavLink
                    key={l.to}
                    to={l.to}
                    end={l.to === '/'}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `border-b border-line py-3.5 text-lg font-semibold ${isActive ? 'text-accent' : 'text-ink'}`
                    }
                  >
                    {l.label}
                  </NavLink>
                ))}
              </nav>
              <Button to="/book" size="lg" className="mt-4 w-full" onClick={() => setOpen(false)}>
                Book a repair <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
              </Button>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
