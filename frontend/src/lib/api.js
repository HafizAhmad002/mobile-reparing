// Every call to the backend goes through here.
import { toast } from '../components/ui/Toast'

// The backend's address. Set VITE_API_URL in frontend/.env for the live site. Without it, a built
// site asks its own address: it never points a visitor's browser at "localhost".
export const API_URL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8000' : '')).replace(/\/$/, '')
export const NO_SERVER = import.meta.env.DEV // on your own computer, the usual reason is that it isn't started
  ? 'We can’t reach the server. Start the backend (start-backend.bat) and try again.'
  : 'We can’t reach the server. Check your internet connection and try again.'

// The login: { token, user: { name, email, phone, role } }.
// Admins are kept only for this tab (sessionStorage); customers stay logged in on this device.
export const SESSION_KEY = 'fp_session'
export const SESSION_EVENT = 'fp-session'
export const ADMIN_LOGOUT = 'fp-admin-logout'
export const sessionRaw = () => sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY) || ''
export function getSession() {
  try {
    const session = JSON.parse(sessionRaw() || 'null')
    return session?.token && session.user ? session : null
  } catch {
    return null
  }
}
export const getToken = () => getSession()?.token || ''
function saveSession(token, user) {
  const [keep, other] = user.role === 'admin' ? [sessionStorage, localStorage] : [localStorage, sessionStorage]
  other.removeItem(SESSION_KEY)
  keep.setItem(SESSION_KEY, JSON.stringify({ token, user }))
  window.dispatchEvent(new Event(SESSION_EVENT))
}
export const setSession = (token, user) => saveSession(token, user)
// A new token for the same person (after a password change)
export function setToken(token) {
  const session = getSession()
  if (session) saveSession(token, session.user)
}
export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY)
  localStorage.removeItem(SESSION_KEY)
  window.dispatchEvent(new Event(SESSION_EVENT))
}
export const clearToken = clearSession

export class ApiError extends Error {
  constructor(message, status, fields) {
    super(message)
    this.status = status
    this.fields = fields || {}
  }
}

/*
  api('/orders/lookup', { method: 'POST', body })
  phone: a customer's order phone (or its last 4 digits). admin / auth: send the login token
  (admin: only an admin's token works; auth: any logged-in person, or a guest if there is none).
  form: FormData for file uploads.
*/
export async function api(path, { method = 'GET', body, form, phone, admin = false, auth = false, headers = {}, signal } = {}) {
  const all = { ...headers }
  if (body !== undefined) all['Content-Type'] = 'application/json'
  if (phone) all['X-Order-Phone'] = String(phone).replace(/[^\d+]/g, '')
  const token = admin || auth ? getToken() : ''
  if (token) all.Authorization = `Bearer ${token}`
  let response
  try {
    response = await fetch(`${API_URL}/api${path}`, { method, headers: all, signal, body: form || (body === undefined ? undefined : JSON.stringify(body)) })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError(NO_SERVER, 0)
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    // The login ran out (or the password changed): the person is logged out
    if (token && response.status === 401 && token === getToken()) {
      clearSession()
      window.dispatchEvent(new Event(ADMIN_LOGOUT))
    }
    const detail = typeof data?.detail === 'string' ? data.detail : 'Something went wrong. Please try again.'
    throw new ApiError(detail, response.status, data?.fields)
  }
  return data
}

// For buttons: run an action and show the server's message if it fails.
// Returns { ok: true, data } or { ok: false, error }.
export async function attempt(action) {
  try {
    return { ok: true, data: await action() }
  } catch (error) {
    toast(error.message, { tone: 'error' })
    return { ok: false, error: error.message }
  }
}
