// Accessory prices and stock. At 0 an item is hidden on the website.
// Completed accessory orders take items out of stock (done by the backend).
import { api, attempt } from './api'
import { createResource } from './resource'

/* -------------------------------- shop --------------------------------- */
// What can be bought now: { [id]: { price } }. null while loading or if the server is down.
const catalog = createResource(async () => Object.fromEntries((await api('/accessories')).map((a) => [a.id, a])), null)
export function useCatalog() {
  return catalog.use()
}
export const refreshCatalog = () => catalog.refresh()

/* -------------------------------- admin -------------------------------- */
// { [id]: { stock: number | null, low: number } }. stock null = not tracked.
export const stockResource = createResource(
  async () => Object.fromEntries((await api('/admin/accessories', { admin: true })).map((a) => [a.id, a])), {},
)
export const useStock = () => stockResource.use()
export function setStock(id, patch) {
  stockResource.set((all) => ({ ...all, [id]: { low: 2, stock: null, ...all[id], ...patch } }))
  return attempt(() => api(`/admin/accessories/${id}`, { method: 'PATCH', body: patch, admin: true })
    .catch((error) => { stockResource.refresh(); throw error }))
}
