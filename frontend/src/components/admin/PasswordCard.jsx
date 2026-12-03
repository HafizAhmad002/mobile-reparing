import { useState } from 'react'
import Button from '../ui/Button'
import Field from '../ui/Field'
import { toast } from '../ui/Toast'
import { api, attempt, setToken } from '../../lib/api'
import { lockAdmin } from '../../lib/store'
import { Card } from './shared'

const EMPTY = { current: '', next: '', repeat: '' }

// Settings > Password: change the admin password, or log out every device.
export default function PasswordCard() {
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
    if ((await attempt(() => api('/auth/logout-all', { method: 'POST', admin: true }))).ok) lockAdmin()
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
          <button type="button" onClick={logOutEverywhere} className="text-sm font-bold text-muted hover:text-danger">Log out on all devices</button>
        </div>
      </form>
    </Card>
  )
}
