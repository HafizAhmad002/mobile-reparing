// A customer's own orders, loaded with the booking reference.
import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { ORDER_CHANGED } from './orders'
import { forgetOrder } from './store'

const EVERY_MS = 5000

// Calls `run` every few seconds while the page is visible, and straight away when the customer comes
// back to the tab, unlocks the phone or gets the internet back, so a change never waits for a refresh.
function useRefreshing(run) {
  useEffect(() => {
    const now = () => { if (document.visibilityState === 'visible') run() }
    const timer = setInterval(now, EVERY_MS)
    document.addEventListener('visibilitychange', now)
    window.addEventListener('focus', now)
    window.addEventListener('online', now)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', now)
      window.removeEventListener('focus', now)
      window.removeEventListener('online', now)
    }
  }, [run])
}

export const lookupOrder = (ref) => api('/orders/lookup', { method: 'POST', body: { ref } })

/*
  One order, refreshed while the page is visible (status, quote, messages, technician).
  Returns { data: { order, technician, etaMinutes, distanceKm, techName, techPhoto } | null,
  loading, error }.
*/
export function useTrackedOrder(id) {
  const [state, setState] = useState({ key: '', data: null, error: null })
  const key = id || ''

  const load = useCallback(async () => {
    if (!key) return
    try {
      const data = await api(`/orders/${encodeURIComponent(id)}`)
      setState({ key, data, error: null })
    } catch (error) {
      // A failed refresh keeps what is on screen
      setState((s) => (s.key === key && s.data ? s : { key, data: null, error }))
    }
  }, [key, id])

  useEffect(() => { load() }, [load])
  useRefreshing(load)
  useEffect(() => {
    const onChange = (e) => setState((s) => (s.data?.order.id === e.detail.id ? { ...s, data: { ...s.data, order: e.detail } } : s))
    window.addEventListener(ORDER_CHANGED, onChange)
    return () => window.removeEventListener(ORDER_CHANGED, onChange)
  }, [])

  const current = state.key === key
  return { data: current ? state.data : null, error: current ? state.error : null, loading: Boolean(key) && !current }
}

// The orders remembered on this device: [{ id }] -> [order]
export function useOrderList(entries) {
  const [state, setState] = useState({ list: [], failed: false })
  const key = entries.map((e) => e.id).join(',')
  const load = useCallback(() => {
    const wanted = key ? key.split(',') : []
    return Promise.allSettled(wanted.map((id) => api(`/orders/${id}`))).then((results) => {
      results.forEach((r, i) => { if (r.status === 'rejected' && r.reason.status === 404) forgetOrder(wanted[i]) })
      return {
        list: results.filter((r) => r.status === 'fulfilled').map((r) => r.value.order),
        failed: results.some((r) => r.status === 'rejected' && r.reason.status !== 404),
      }
    })
  }, [key])
  useEffect(() => {
    let live = true
    load().then((next) => live && setState(next))
    return () => { live = false }
  }, [load])
  // Keeps the list up to date too (status changes appear without a refresh)
  useRefreshing(useCallback(() => { if (key) load().then(setState) }, [key, load]))
  return state
}
