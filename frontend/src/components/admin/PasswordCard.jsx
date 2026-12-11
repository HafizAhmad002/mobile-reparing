import { useState } from 'react'
import Button from '../ui/Button'
import Field from '../ui/Field'
import { toast } from '../ui/Toast'
import { api, attempt, setSession, setToken } from '../../lib/api'
import { logOut, useUser } from '../../lib/auth'
import { Card } from './shared'

const EMPTY = { current: '', next: '', repeat: '' }

const EMAIL = /^\S+@\S+\.\S+$/

// Settings > Login: the email used to log in (and where "Forgot password?" links are sent)
function LoginEmailCard() {
  const user = useUser()
  const [f, setF] = useState({ email: '', current: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key) => (e) => { setF((x) => ({ ...x, [key]: e.target.value })); setError('') }
  const save = async (e) => {
    e.preventDefault()
    const email = f.email.trim()
    if (!EMAIL.test(email)) return setError('Type the new email address.')
    if (!f.current) return setError('Type your current password.')
    setBusy(true)
    try {
      const result = await api('/auth/change-email', { method: 'POST', body: { currentPassword: f.current, newEmail: email }, admin: true })
      setSession(result.token, result.user) // this device stays logged in; others are logged out
      setF({ email: '', current: '' })
      toast(`Login email changed to ${result.user.email}. Use it the next time you log in.`)
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }
  return (
    <Card title="Login email">
      <p className="text-sm text-body">You log in with <b className="text-ink">{user?.email}</b>. A “Forgot password?” link is sent to this address, so use an inbox you can open.</p>
      <form onSubmit={save} noValidate className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label="New login email" type="email" value={f.email} onChange={set('email')} autoComplete="email" autoCapitalize="none" spellCheck={false} />
        <Field label="Current password" type="password" value={f.current} onChange={set('current')} autoComplete="current-password" />
        {error && <p role="alert" className="text-xs font-semibold text-danger sm:col-span-2">{error}</p>}
        <div className="sm:col-span-2"><Button type="submit" variant="dark" disabled={busy}>{busy ? 'Saving…' : 'Change login email'}</Button></div>
      </form>
    </Card>
  )
}

// Settings > Login: change the login email or the password, or log out every device.
export default function PasswordCard() {
  return (
    <>
      <LoginEmailCard />
      <PasswordForm />
    </>
  )
}

function PasswordForm() {
  const [f, setF] = useState(EMPTY)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key) => (e) => { setF((x) => ({ ...x, [key]: e.target.value })); setError('') }

  const save = async (e) => {
    e.preventDefault()
    if (!f.current) return setError('Type your current password.')
    if (f.next.length < 10) return setError('The new password needs at least 10 characters.')
    if (f.next !== f.repeat) return setError('The two new passwords are not the same.')
    setBusy(true)
    try {
      const result = await api('/auth/change-password', { method: 'POST', body: { currentPassword: f.current, newPassword: f.next }, admin: true })
      setToken(result.token) // this device stays logged in; others are logged out
      setF(EMPTY)
      toast('Password changed. Other devices are logged out.')
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }
  const logOutEverywhere = async () => {
    if (!window.confirm('Log out on every phone and computer, including this one?')) return
    if ((await attempt(() => api('/auth/logout-all', { method: 'POST', admin: true }))).ok) logOut()
  }

  return (
    <Card title="Password">
      <form onSubmit={save} noValidate className="grid gap-3 sm:grid-cols-3">
        <Field label="Current password" type="password" value={f.current} onChange={set('current')} autoComplete="current-password" />
        <Field label="New password" type="password" value={f.next} onChange={set('next')} autoComplete="new-password" />
        <Field label="New password again" type="password" value={f.repeat} onChange={set('repeat')} autoComplete="new-password" />
        {error && <p role="alert" className="text-xs font-semibold text-danger sm:col-span-3">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-3">
          <Button type="submit" variant="dark" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</Button>
          <button type="button" onClick={logOutEverywhere} className="text-sm font-semibold text-muted hover:text-danger">Log out on all devices</button>
        </div>
      </form>
    </Card>
  )
}
