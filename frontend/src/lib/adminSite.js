// The admin panel has its own address (for example admin.your-domain.co.uk). The public website
// shows nothing about it. This only decides what is shown: the server checks every admin request.
const ADMIN_HOST = (import.meta.env.VITE_ADMIN_HOST || '').trim().toLowerCase()
  .replace(/^https?:\/\//, '').replace(/[/:].*$/, '')
const host = window.location.hostname

// True when the website was opened at the admin's address
export const isAdminSite = ADMIN_HOST ? host === ADMIN_HOST : host.startsWith('admin.')

// Whether /admin works at this address. Once VITE_ADMIN_HOST is set: only there, and on your computer.
export const adminOpensHere = isAdminSite || !ADMIN_HOST || ['localhost', '127.0.0.1', '[::1]'].includes(host)

// The address customers use, for links sent to them from the admin panel
export const PUBLIC_ORIGIN = (import.meta.env.VITE_SITE_URL || '').replace(/\/$/, '')
  || (isAdminSite ? window.location.origin.replace('//admin.', '//') : window.location.origin)

// Where the "Dashboard" button on the public website leads: the admin's own address when there is
// one (admin.<domain>), else /admin (on your own computer)
export const ADMIN_URL = ADMIN_HOST && !['localhost', '127.0.0.1', '[::1]'].includes(host)
  ? `${window.location.protocol}//${ADMIN_HOST}/`
  : '/admin'
