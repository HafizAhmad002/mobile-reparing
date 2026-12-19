import { useEffect, useState } from 'react'
import WebsiteLink from './WebsiteLink'
import Button from '../ui/Button'
import Field from '../ui/Field'
import { H1 } from '../sections/home/HomeHeading'
import { api, setSession } from '../../lib/api'
import { isAdmin, logIn, logInHere, logOut } from '../../lib/auth'

const EMAIL = /^\S+@\S+\.\S+$/
const NOT_ADMIN = 'That email and password do not open the admin panel.'
const MIN_PASSWORD = 10

// The link in the "Forgot password?" email: …/?reset=<token>
const resetToken = () => new URLSearchParams(window.location.search).get('reset') || ''
function dropResetToken() {
  const url = new URL(window.location.href)
  url.searchParams.delete('reset')
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
}

// Shown at the admin address until the owner has logged in. The public website has no link to it.
// On the owner's own computer the server logs them straight in, so the form never appears.
// Also: "Forgot password?" (emails a link) and the page that link opens (choose a new password).
export default function AdminLogin() {
  const [token] = useState(resetToken)
  const [mode, setMode] = useState(token ? 'reset' : 'login') // login | forgot | sent | reset
  const [f, setF] = useState({ email: '', password: '', repeat: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key) => (e) => { setF((x) => ({ ...x, [key]: e.target.value })); setError('') }
  const [trying, setTrying] = useState(!token)
  useEffect(() => {
    if (token) return
    logInHere().catch((err) => {
      // status 0: the server did not answer (on your own computer: start-backend.bat is not running)
      if (err.status === 0) setError(err.message)
      setTrying(false)
    })
  }, [token])
  const go = (next) => { setMode(next); setError(''); setF((x) => ({ ...x, password: '', repeat: '' })) }

  const run = async (job) => {
    if (busy) return
    setBusy(true)
    try { await job() } catch (err) { setError(err.message) }
    setBusy(false)
  }

  const submitLogin = (e) => {
    e.preventDefault()
    const email = f.email.trim()
    if (!EMAIL.test(email)) return setError('Please enter a valid email address.')
    if (!f.password) return setError('Please enter your password.')
    run(async () => {
      // On success the admin panel takes over from this page
      const user = await logIn(email, f.password)
      if (isAdmin(user)) return
      logOut()
      setError(NOT_ADMIN)
    })
  }

  const submitForgot = (e) => {
    e.preventDefault()
    const email = f.email.trim()
    if (!EMAIL.test(email)) return setError('Please enter your login email.')
    run(async () => {
      await api('/auth/forgot-password', { method: 'POST', body: { email } })
      go('sent')
    })
  }

  const submitReset = (e) => {
    e.preventDefault()
    if (f.password.length < MIN_PASSWORD) return setError(`The new password needs at least ${MIN_PASSWORD} characters.`)
    if (f.password !== f.repeat) return setError('The two passwords are not the same.')
    run(async () => {
      const result = await api('/auth/reset-password', { method: 'POST', body: { token, newPassword: f.password } })
      dropResetToken()
      setSession(result.token, result.user) // logged in: the admin panel takes over
    })
  }

  if (trying) return <div className="grid min-h-screen place-items-center text-muted">Loading…</div>

  const alert = error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>
  const back = (
    <button type="button" onClick={() => { if (mode === 'reset') dropResetToken(); go('login') }} className="block w-full text-center text-sm font-semibold text-accent hover:underline">
      Back to log in
    </button>
  )
  const box = 'mt-8 space-y-4 rounded-xl border border-line bg-white p-6 sm:p-8'

  return (
    <div className="grid min-h-screen place-items-center bg-page px-6 py-10">
      <div className="w-full max-w-[420px]">
        <img src="/images/brand/logo.webp" alt="FixZeno logo" width="764" height="220" className="mx-auto mb-6 h-14 w-auto" />
        <h1 className={`${H1} text-center`}>{mode === 'login' ? 'Admin' : mode === 'reset' ? 'New password' : 'Forgot password'}</h1>

        {mode === 'login' && (
          <form onSubmit={submitLogin} noValidate className={box}>
            <Field label="Email" type="email" value={f.email} onChange={set('email')} autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            <Field label="Password" type="password" value={f.password} onChange={set('password')} autoComplete="current-password" />
            {alert}
            <Button type="submit" variant="dark" size="lg" disabled={busy} className="w-full">{busy ? 'Please wait…' : 'Log in'}</Button>
            <button type="button" onClick={() => go('forgot')} className="block w-full text-center text-sm font-semibold text-accent hover:underline">Forgot password?</button>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={submitForgot} noValidate className={box}>
            <p className="text-sm text-body">Type your login email. We will email you a link to choose a new password. The link works for 30 minutes.</p>
            <Field label="Email" type="email" value={f.email} onChange={set('email')} autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            {alert}
            <Button type="submit" variant="dark" size="lg" disabled={busy} className="w-full">{busy ? 'Sending…' : 'Email me a link'}</Button>
            {back}
          </form>
        )}

        {mode === 'sent' && (
          <div className={box} role="status">
            <p className="text-[15px] font-semibold text-ink">Check your email</p>
            <p className="text-sm text-body">If <b>{f.email.trim()}</b> is the admin login email, a link to choose a new password is on its way. It works for 30 minutes. Look in Spam too.</p>
            {back}
          </div>
        )}

        {mode === 'reset' && (
          <form onSubmit={submitReset} noValidate className={box}>
            <p className="text-sm text-body">Choose a new password for the admin panel (at least {MIN_PASSWORD} characters). Every device that is logged in will be logged out.</p>
            <Field label="New password" type="password" value={f.password} onChange={set('password')} autoComplete="new-password" />
            <Field label="New password again" type="password" value={f.repeat} onChange={set('repeat')} autoComplete="new-password" />
            {alert}
            <Button type="submit" variant="dark" size="lg" disabled={busy} className="w-full">{busy ? 'Saving…' : 'Save and log in'}</Button>
            {back}
          </form>
        )}

        <WebsiteLink className="mt-6 block text-center text-sm font-semibold text-accent hover:underline">Back to the website</WebsiteLink>
      </div>
    </div>
  )
}
