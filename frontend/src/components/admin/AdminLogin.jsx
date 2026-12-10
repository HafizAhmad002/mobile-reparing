import { useEffect, useState } from 'react'
import WebsiteLink from './WebsiteLink'
import Button from '../ui/Button'
import Field from '../ui/Field'
import { H1 } from '../sections/home/HomeHeading'
import { isAdmin, logIn, logInHere, logOut } from '../../lib/auth'

const EMAIL = /^\S+@\S+\.\S+$/
const NOT_ADMIN = 'That email and password do not open the admin panel.'

// Shown at /admin until the owner has logged in. The public website has no link to it.
// On the owner's own computer the server logs them straight in, so the form never appears.
export default function AdminLogin() {
  const [f, setF] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key) => (e) => { setF((x) => ({ ...x, [key]: e.target.value })); setError('') }
  const [trying, setTrying] = useState(true)
  useEffect(() => {
    logInHere().catch((err) => {
      // status 0: the server did not answer (on your own computer: start-backend.bat is not running)
      if (err.status === 0) setError(err.message)
      setTrying(false)
    })
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    const email = f.email.trim()
    if (!EMAIL.test(email)) return setError('Please enter a valid email address.')
    if (!f.password) return setError('Please enter your password.')
    setBusy(true)
    try {
      // On success the admin panel takes over from this page
      const user = await logIn(email, f.password)
      if (isAdmin(user)) return
      logOut()
      setError(NOT_ADMIN)
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  if (trying) return <div className="grid min-h-screen place-items-center text-muted">Loading…</div>

  return (
    <div className="grid min-h-screen place-items-center bg-page px-6 py-10">
      <div className="w-full max-w-[420px]">
        <img src="/images/brand/logo.webp" alt="FixZeno" width="764" height="220" className="mx-auto mb-6 h-14 w-auto" />
        <h1 className={`${H1} text-center`}>Admin</h1>
        <form onSubmit={submit} noValidate className="mt-8 space-y-4 rounded-xl border border-line bg-white p-6 sm:p-8">
          <Field label="Email" type="email" value={f.email} onChange={set('email')} autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          <Field label="Password" type="password" value={f.password} onChange={set('password')} autoComplete="current-password" />
          {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
          <Button type="submit" variant="dark" size="lg" disabled={busy} className="w-full">{busy ? 'Please wait…' : 'Log in'}</Button>
        </form>
        <WebsiteLink className="mt-6 block text-center text-sm font-semibold text-accent hover:underline">Back to the website</WebsiteLink>
      </div>
    </div>
  )
}
