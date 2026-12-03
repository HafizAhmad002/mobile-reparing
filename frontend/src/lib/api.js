// Every call to the backend goes through here.
import { toast } from '../components/ui/Toast'

// The backend's address. Set VITE_API_URL in frontend/.env for the live site.
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')
export const NO_SERVER = 'We can’t reach the server. Check your internet connection and try again.'

const TOKEN_KEY = 'fp_admin_token'
export const getToken = () => sessionStorage.getItem(TOKEN_KEY) || ''
export const setToken = (token) => sessionStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => sessionStorage.removeItem(TOKEN_KEY)
export const ADMIN_LOGOUT = 'fp-admin-logout'

export class ApiError extends Error {
  constructor(message, status, fields) {
    super(message)
    this.status = status
    this.fields = fields || {}
  }
}

/*
  api('/orders/lookup', { method: 'POST', body })
  phone: a customer's order phone (or its last 4 digits). admin: send the admin login token.
  form: FormData for file uploads.
*/
export async function api(path, { method = 'GET', body, form, phone, admin = false, headers = {}, signal } = {}) {
  const all = { ...headers }
  if (body !== undefined) all['Content-Type'] = 'application/json'
  if (phone) all['X-Order-Phone'] = String(phone).replace(/[^\d+]/g, '')
  const token = admin ? getToken() : ''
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
    // The admin login ran out (or the password changed): show the login screen again
    if (admin && response.status === 401 && token === getToken()) {
      clearToken()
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
