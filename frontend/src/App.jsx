import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import ScrollToTop from './components/ScrollToTop'
import Layout from './components/Layout'
import Home from './pages/Home'
import NotFound from './pages/NotFound'
import { useSettings } from './lib/settings'
import { adminOpensHere, isAdminSite } from './lib/adminSite'

// Every other page is its own file, downloaded when it is first opened.
// (So customers never download the admin code.)
const Services = lazy(() => import('./pages/Services'))
const ServicePage = lazy(() => import('./pages/ServicePage'))
const Prices = lazy(() => import('./pages/Prices'))
const Booking = lazy(() => import('./pages/Booking'))
const Track = lazy(() => import('./pages/Track'))
const Shop = lazy(() => import('./pages/Shop'))
const Areas = lazy(() => import('./pages/Areas'))
const About = lazy(() => import('./pages/About'))
const Contact = lazy(() => import('./pages/Contact'))
const FAQ = lazy(() => import('./pages/FAQ'))
const Privacy = lazy(() => import('./pages/Privacy'))
const Terms = lazy(() => import('./pages/Terms'))
const Blog = lazy(() => import('./pages/Blog'))
const BlogPost = lazy(() => import('./pages/BlogPost'))
const Admin = lazy(() => import('./pages/Admin'))
const Receipt = lazy(() => import('./pages/Receipt'))

const alone = (page) => <Suspense fallback={<p className="grid min-h-screen place-items-center text-muted" role="status">Loading…</p>}>{page}</Suspense>

export default function App() {
  useSettings() // if the owner's settings arrive after the first screen, every page redraws with them
  return (
    <>
      <ScrollToTop />
      <Routes>
        {/* Pages with the shared header + footer */}
        <Route element={<Layout />}>
          {/* The admin's own address shows only the admin panel (below), not the public pages */}
          {!isAdminSite && (
            <>
              <Route path="/" element={<Home />} />
              <Route path="/services" element={<Services />} />
              <Route path="/services/:slug" element={<ServicePage />} />
              <Route path="/prices" element={<Prices />} />
              <Route path="/book" element={<Booking />} />
              <Route path="/track" element={<Track />} />
              <Route path="/track/:ref" element={<Track />} />
              <Route path="/shop" element={<Shop />} />
              <Route path="/areas" element={<Areas />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/faq" element={<FAQ />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/blog" element={<Blog />} />
              <Route path="/blog/:slug" element={<BlogPost />} />
            </>
          )}
          <Route path="*" element={<NotFound />} />
        </Route>
        {/* Pages with their own layout */}
        {/* admin.<domain> opens the panel at "/". /admin also works there and on your own computer, never on the public site. */}
        {isAdminSite && <Route path="/" element={alone(<Admin />)} />}
        {adminOpensHere && <Route path="/admin" element={alone(<Admin />)} />}
        <Route path="/receipt/:id" element={alone(<Receipt />)} />
      </Routes>
    </>
  )
}

