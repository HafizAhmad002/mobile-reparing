// The accessories cart and favourite (♥) items. Kept in cookies on the visitor's own device, so
// each visitor sees their own after closing the website and coming back. No account needed.
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { toast } from '../components/ui/Toast'
import { readCookie, useCookie, writeCookie } from './cookies'
import { itemOf, refreshCatalog, useCatalog } from './stock'

const CART = 'fp_cart' // { [productId]: quantity }
const SAVED = 'fp_favourites' // [productId]
export const MAX_QTY = 20 // the server's limit per product
const MAX_PRODUCTS = 20 // the server's limit of different products in one order
const MAX_SAVED = 80 // a cookie holds only about 4 kB

// Carts and favourites kept the old way move into the cookies once
for (const [old, name] of [['fp_cart', CART], ['fp_saved_items', SAVED]]) {
  try {
    const value = JSON.parse(localStorage.getItem(old))
    if (value && !readCookie(name)) writeCookie(name, value)
    localStorage.removeItem(old)
  } catch { /* nothing usable to move */ }
}

export function setQty(id, qty) {
  const next = { ...readCookie(CART, {}) }
  const value = Math.min(MAX_QTY, Math.max(0, qty))
  if (value && !next[id] && Object.keys(next).length >= MAX_PRODUCTS) {
    toast(`One order can hold ${MAX_PRODUCTS} different products.`, { tone: 'info' })
    return
  }
  if (value) next[id] = value
  else delete next[id]
  writeCookie(CART, next)
}
export const clearCart = () => writeCookie(CART, {})

// The cart with today's prices from the server. Sold-out products drop out of the total.
export function useCart() {
  const stored = useCookie(CART, {})
  const catalog = useCatalog() // null until the server answers
  useEffect(() => { refreshCatalog() }, [])
  return useMemo(() => {
    const all = Object.entries(stored || {})
      .map(([id, qty]) => {
        const item = itemOf(id, catalog)
        return item && { ...item, qty, gone: Boolean(catalog && !catalog[id]) }
      })
      .filter(Boolean)
    const lines = all.filter((l) => !l.gone)
    return {
      lines,
      gone: all.filter((l) => l.gone),
      quantity: (id) => stored?.[id] || 0,
      count: lines.reduce((n, l) => n + l.qty, 0),
      priced: lines.every((l) => l.price != null),
      total: lines.reduce((n, l) => n + (l.price || 0) * l.qty, 0),
    }
  }, [stored, catalog])
}

export function useSaved() {
  const list = useCookie(SAVED, [])
  return Array.isArray(list) ? list : []
}
export function toggleSaved(id) {
  const list = readCookie(SAVED, [])
  writeCookie(SAVED, list.includes(id) ? list.filter((x) => x !== id) : [...list, id].slice(-MAX_SAVED))
}

/* whether the cart panel is open */
let open = false
const listeners = new Set()
const setOpen = (value) => { open = value; listeners.forEach((fn) => fn()) }
export const openCart = () => setOpen(true)
export const closeCart = () => setOpen(false)
export const useCartOpen = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn) }, () => open)

export const money = (n) => `£${n.toFixed(2)}`
