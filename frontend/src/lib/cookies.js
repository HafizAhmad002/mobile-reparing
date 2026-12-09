// Small values kept in a cookie on the visitor's own device.
import { useMemo, useSyncExternalStore } from 'react'

const EVENT = 'fp-cookie'
const KEEP = 60 * 60 * 24 * 180 // seconds: about six months
const unsaved = new Map() // used only while the browser refuses cookies

function raw(name) {
  if (unsaved.has(name)) return unsaved.get(name)
  const found = document.cookie.split('; ').find((part) => part.startsWith(`${name}=`))
  return found ? found.slice(name.length + 1) : ''
}

function parse(text, fallback) {
  try { return text ? JSON.parse(decodeURIComponent(text)) : fallback } catch { return fallback }
}

export const readCookie = (name, fallback) => parse(raw(name), fallback)

// An empty list or object removes the cookie
export function writeCookie(name, value) {
  const text = Object.keys(value).length ? encodeURIComponent(JSON.stringify(value)) : ''
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${name}=${text}; Max-Age=${text ? KEEP : 0}; Path=/; SameSite=Lax${secure}`
  unsaved.delete(name)
  if (raw(name) !== text) unsaved.set(name, text)
  window.dispatchEvent(new Event(EVENT))
}

// Cookies announce nothing, so what another tab changed is picked up on coming back to this one
function subscribe(changed) {
  window.addEventListener(EVENT, changed)
  window.addEventListener('focus', changed)
  return () => {
    window.removeEventListener(EVENT, changed)
    window.removeEventListener('focus', changed)
  }
}

export function useCookie(name, fallback) {
  const text = useSyncExternalStore(subscribe, () => raw(name), () => '')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => parse(text, fallback), [text])
}
