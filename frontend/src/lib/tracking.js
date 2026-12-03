// A customer's own orders, loaded with reference + phone digits.
import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { ORDER_CHANGED } from './orders'
import { forgetOrder } from './store'

const EVERY_MS = 15000

export const lookupOrder = (ref, phone) => api('/orders/lookup', { method: 'POST', body: { ref, phone } })

/*
  One order, refreshed while the page is visible (status, quote, messages, technician).
  Returns { data: { order, technician, etaMinutes, distanceKm, techName, techPhoto } | null,
  loading, error }.
*/
export function useTrackedOrder(id, phone) {
  const [state, setState] = useState({ key: '', data: null, error: null })
  const key = id && phone ? `${id}|${phone}` : ''

  const load = useCallback(async () => {
    if (!key) return
    try {
      const data = await api(`/orders/${encodeURIComponent(id)}`, { phone })
      setState({ key, data, error: null })
    } catch (error) {
      // A failed refresh keeps what is on screen
      setState((s) => (s.key === key && s.data ? s : { key, data: null, error }))
    }
  }, [key, id, phone])

  useEffect(() => {
    load()
    const timer = setInterval(() => { if (document.visibilityState === 'visible') load() }, EVERY_MS)
    const onChange = (e) => setState((s) => (s.data?.order.id === e.detail.id ? { ...s, data: { ...s.data, order: e.detail } } : s))
    window.addEventListener(ORDER_CHANGED, onChange)
    return () => { clearInterval(timer); window.removeEventListener(ORDER_CHANGED, onChange) }
  }, [load])

  const current = state.key === key
  return { data: current ? state.data : null, error: current ? state.error : null, loading: Boolean(key) && !current }
}

// The orders remembered on this device: [{ id, phone }] -> [order]
export function useOrderList(entries) {
  const [state, setState] = useState({ list: [], failed: false })
  const key = entries.map((e) => `${e.id}|${e.phone}`).join(',')
  useEffect(() => {
    let live = true
    const wanted = key ? key.split(',').map((x) => x.split('|')) : []
    Promise.allSettled(wanted.map(([id, phone]) => api(`/orders/${id}`, { phone }))).then((results) => {
      if (!live) return
      results.forEach((r, i) => { if (r.status === 'rejected' && r.reason.status === 404) forgetOrder(wanted[i][0]) })
      setState({
        list: results.filter((r) => r.status === 'fulfilled').map((r) => r.value.order),
        failed: results.some((r) => r.status === 'rejected' && r.reason.status !== 404),
      })
    })
    return () => { live = false }
  }, [key])
  return state
}
