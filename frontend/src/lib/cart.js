// The accessories cart and saved (♥) items. Kept in this browser, so they survive a page
// refresh and moving around the website. There are no customer accounts.
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { useStored, write } from './store'
import { refreshCatalog, useCatalog } from './stock'
import { accessories } from '../data/accessories'

const CART = 'fp_cart' // { [productId]: quantity }
const SAVED = 'fp_saved_items' // [productId]
export const MAX_QTY = 20 // the server's limit per product

const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}

export function setQty(id, qty) {
  const next = { ...read(CART, {}) }
  const value = Math.min(MAX_QTY, Math.max(0, qty))
  if (value) next[id] = value
  else delete next[id]
  write(CART, next)
}
export const clearCart = () => write(CART, {})

// The cart with today's prices from the server. Sold-out products drop out of the total.
export function useCart() {
  const stored = useStored(CART, {})
  const catalog = useCatalog() // null until the server answers
  useEffect(() => { refreshCatalog() }, [])
  return useMemo(() => {
    const all = Object.entries(stored || {})
      .map(([id, qty]) => {
        const item = accessories.find((a) => a.id === id)
        return item && { ...item, qty, price: catalog?.[id]?.price ?? null, gone: Boolean(catalog && !catalog[id]) }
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
  const list = useStored(SAVED, [])
  return Array.isArray(list) ? list : []
}
export function toggleSaved(id) {
  const list = read(SAVED, [])
  write(SAVED, list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
}

/* whether the cart panel is open */
let open = false
const listeners = new Set()
const setOpen = (value) => { open = value; listeners.forEach((fn) => fn()) }
export const openCart = () => setOpen(true)
export const closeCart = () => setOpen(false)
export const useCartOpen = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn) }, () => open)

export const money = (n) => `£${n.toFixed(2)}`
