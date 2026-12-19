// Accessories: what the shop shows, and what the owner changes in Admin → Settings.
// The built-in items live in data/accessories.js; the owner's changes and new items come from the backend.
// At 0 in stock an item is hidden. Completed accessory orders take items out of stock (done by the backend).
import { useMemo } from 'react'
import { api, attempt } from './api'
import { createResource } from './resource'
import { accessories as builtIn } from '../data/accessories'

const BUILT_IN = new Set(builtIn.map((a) => a.id))
export const GROUP_OPTIONS = [
  { value: 'cases', label: 'Cases' },
  { value: 'chargers', label: 'Chargers' },
  { value: 'cables', label: 'Cables' },
  { value: 'earphones', label: 'Earphones' },
  { value: 'powerbanks', label: 'Power banks' },
  { value: 'protectors', label: 'Screen protectors' },
  { value: 'other', label: 'Other' },
]
const CHANGEABLE = ['name', 'text', 'group', 'image'] // what the owner can change on any item

// One item as the shop shows it: the built-in details, then the owner's changes on top
export function itemOf(id, rows) {
  const row = rows?.[id]
  const base = builtIn.find((a) => a.id === id) || (row && { id, group: 'other', rank: 100, text: '' })
  if (!base) return null
  const own = Object.fromEntries(CHANGEABLE.filter((key) => row?.[key]).map((key) => [key, row[key]]))
  const item = { ...base, ...own, price: row?.price ?? null, custom: Boolean(row?.custom) }
  if (own.image && own.image !== base.image) delete item.alt // the owner's own picture: the built-in description would be wrong
  return item
}

// Built-in items first, then the owner's own. shownOnly: leave out what is sold out.
export function itemsFrom(rows, shownOnly) {
  const ids = [...builtIn.map((a) => a.id), ...Object.keys(rows || {}).filter((id) => !BUILT_IN.has(id))]
  return ids.filter((id) => !shownOnly || !rows || rows[id]).map((id) => itemOf(id, rows))
}

/* -------------------------------- shop --------------------------------- */
// What can be bought now: { [id]: item }. null while loading or if the server is down.
const catalog = createResource(async () => Object.fromEntries((await api('/accessories')).map((a) => [a.id, a])), null)
export function useCatalog() {
  return catalog.use()
}
export const refreshCatalog = () => catalog.refresh()
export function useAccessories() {
  const rows = catalog.use()
  return useMemo(() => itemsFrom(rows, true), [rows])
}

/* -------------------------------- admin -------------------------------- */
// { [id]: { stock: number | null, low: number, ... } }. stock null = not tracked.
export const stockResource = createResource(
  async () => Object.fromEntries((await api('/admin/accessories', { admin: true })).map((a) => [a.id, a])), {},
)
export const useStock = () => stockResource.use()
export function setStock(id, patch) {
  stockResource.set((all) => ({ ...all, [id]: { low: 2, stock: null, ...all[id], ...patch } }))
  return attempt(() => api(`/admin/accessories/${id}`, { method: 'PATCH', body: patch, admin: true })
    .catch((error) => { stockResource.refresh(); throw error }))
}

// Add, change or delete an item, then show the new list (here and in the shop)
const change = (path, options) => attempt(async () => {
  const result = await api(`/admin/accessories${path}`, { ...options, admin: true })
  await Promise.all([stockResource.refresh(), refreshCatalog()])
  return result
})
export const addAccessory = (body) => change('', { method: 'POST', body })
export const editAccessory = (id, body) => change(`/${id}`, { method: 'PATCH', body })
export const deleteAccessory = (id) => change(`/${id}`, { method: 'DELETE' })
