import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Header from './Header'
import Footer from './Footer'
import WhatsAppButton from './WhatsAppButton'
import CartDrawer from './cart/CartDrawer'
import Toaster from './ui/Toast'

// Plain pages that carry the faint repair-icon texture in one corner
const TEXTURE = { '/about': 'tex-a', '/blog': 'tex-a', '/contact': 'tex-b', '/faq': 'tex-a', '/book': 'tex-b', '/track': 'tex-a' }

// Shared shell for every page except /admin and receipts.
// The column is at least as tall as the screen, so the footer always ends the page (no gap below it).
export default function Layout() {
  const { pathname } = useLocation()
  const home = pathname === '/' // the home page ends with its own spacing
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      {/* The header stays while a page is being downloaded. The footer waits for the page, so it never jumps. */}
      <Suspense fallback={<main className="min-h-screen pt-[30vh] text-center text-muted"><p role="status">Loading…</p></main>}>
        <main id="main" tabIndex={-1} className={`flex-1 focus:outline-none ${home ? '' : 'pb-12 lg:pb-20'} ${TEXTURE[pathname] || ''}`}>
          <Outlet />
        </main>
        <Footer />
      </Suspense>
      <WhatsAppButton />
      <CartDrawer />
      <Toaster />
    </div>
  )
}
