import { Outlet, useLocation } from 'react-router-dom'
import Header from './Header'
import Footer from './Footer'
import WhatsAppButton from './WhatsAppButton'
import CartDrawer from './cart/CartDrawer'
import Toaster from './ui/Toast'

// Shared shell for every page except /admin and receipts.
// The column is at least as tall as the screen, so the footer always ends the page (no gap below it).
export default function Layout() {
  const home = useLocation().pathname === '/' // the home page ends with its own spacing
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main className={`flex-1 ${home ? '' : 'pb-16 lg:pb-[100px]'}`}>
        <Outlet />
      </main>
      <Footer />
      <WhatsAppButton />
      <CartDrawer />
      <Toaster />
    </div>
  )
}
