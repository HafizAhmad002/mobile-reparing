// "View website" in the admin panel opens the public site with ?from=admin. That is remembered for this
// browser tab only, so the owner gets a "Dashboard" button back while looking around. Visitors who did not
// come from the admin panel never see it. (The button only links to the login page: the server still
// checks every admin request.)
const KEY = 'fixzeno.fromAdmin'

try {
  const url = new URL(window.location.href)
  if (url.searchParams.get('from') === 'admin') {
    sessionStorage.setItem(KEY, '1')
    url.searchParams.delete('from')
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  }
} catch { /* storage blocked: no button, nothing else changes */ }

// Same address (your own computer): the link itself sets it
export const markFromAdmin = () => { try { sessionStorage.setItem(KEY, '1') } catch { /* ignore */ } }

export const cameFromAdmin = () => {
  try { return sessionStorage.getItem(KEY) === '1' } catch { return false }
}
