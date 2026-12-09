// Who is logged in. Only the admin logs in on the website; the server says if the account is an admin.
import { useMemo, useSyncExternalStore } from 'react'
import { ADMIN_LOGOUT, SESSION_EVENT, api, clearSession, getSession, sessionRaw, setSession } from './api'
import { forgetMyOrders } from './store'

const subscribe = (callback) => {
  window.addEventListener(SESSION_EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(SESSION_EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}

// The logged-in person ({ name, email, phone, role }) or null. Updates when they log in or out.
export function useUser() {
  const raw = useSyncExternalStore(subscribe, sessionRaw, () => '')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => getSession()?.user || null, [raw])
}
export const currentUser = () => getSession()?.user || null
export const isAdmin = (user) => user?.role === 'admin'

async function start(path, body) {
  const result = await api(path, { method: 'POST', body })
  setSession(result.token, result.user)
  return result.user
}
export const logIn = (email, password) => start('/auth/login', { email, password })
// No password: the server only allows this on the owner's own computer
export const logInHere = () => start('/auth/local-admin')

export function logOut() {
  const wasCustomer = currentUser()?.role === 'customer'
  clearSession()
  window.dispatchEvent(new Event(ADMIN_LOGOUT)) // the admin panel forgets what it loaded
  if (wasCustomer) forgetMyOrders() // the next person on this computer doesn't see these orders
}
