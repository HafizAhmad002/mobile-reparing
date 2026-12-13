import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { loadPublicSettings } from './lib/settings'
import { adminOpensHere, isAdminSite } from './lib/adminSite'
import { startFx } from './lib/fx'
import App from './App'
import './index.css'
import './fx.css'
import './surfaces.css'

startFx()

// The owner's settings (hours, area, prices) usually arrive before the first page is drawn.
// If the server is slow, the page is shown anyway after a moment and updates when they arrive.
const soon = new Promise((done) => setTimeout(done, 800))
Promise.race([loadPublicSettings(), soon]).then(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </MotionConfig>
    </StrictMode>,
  )
})

// "Install FixZeno Admin" is offered only where the admin panel is, never on the public website
if (isAdminSite || (adminOpensHere && window.location.pathname.startsWith('/admin'))) {
  document.head.insertAdjacentHTML('beforeend', '<link rel="manifest" href="/manifest.webmanifest">')
}

// Installable admin (PWA): register the service worker on the live site only
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
