import { useEffect } from 'react'
import { isAdminSite } from '../lib/adminSite'

// Create or update one tag in <head>
function tag(selector, make) {
  let el = document.head.querySelector(selector)
  if (!el) {
    el = document.createElement(make[0])
    Object.entries(make[1]).forEach(([k, v]) => el.setAttribute(k, v))
    document.head.appendChild(el)
  }
  return el
}

// Sets what search engines and link previews read: title, description and the page's own address.
// hidden: pages that must not appear in search results (a customer's order, the 404 page).
// address: the page's one official address. Without it, the address the visitor is on is used.
export default function useDocumentTitle(title, description, { hidden = false, address: official } = {}) {
  useEffect(() => {
    document.title = title
    const { origin, pathname } = window.location
    const address = official || origin + (pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname) // /services/x/ and /services/x are one page
    tag('link[rel="canonical"]', ['link', { rel: 'canonical' }]).setAttribute('href', address)
    tag('meta[property="og:title"]', ['meta', { property: 'og:title' }]).setAttribute('content', title)
    tag('meta[property="og:url"]', ['meta', { property: 'og:url' }]).setAttribute('content', address)
    if (description) {
      tag('meta[name="description"]', ['meta', { name: 'description' }]).setAttribute('content', description)
      tag('meta[property="og:description"]', ['meta', { property: 'og:description' }]).setAttribute('content', description)
    }
    if (!hidden && !isAdminSite) return // nothing at the admin's address belongs in search results
    const robots = tag('meta[name="robots"]', ['meta', { name: 'robots' }])
    robots.setAttribute('content', 'noindex')
    return () => robots.remove()
  }, [title, description, hidden, official])
}
