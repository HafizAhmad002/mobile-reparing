import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BarChart3, CalendarDays, ExternalLink, Inbox, LayoutDashboard, Lock, Mail, MessageCircle, Settings as SettingsIcon, Smartphone, Trash2, Users, Wrench } from 'lucide-react'
import Button from '../components/ui/Button'
import Field from '../components/ui/Field'
import Overview from '../components/admin/Overview'
import Orders from '../components/admin/Orders'
import Schedule from '../components/admin/Schedule'
import Settings from '../components/admin/Settings'
import Customers from '../components/admin/Customers'
import Reports from '../components/admin/Reports'
import NotificationBell, { NotificationsPage, useAdminNotificationWatcher } from '../components/admin/Notifications'
import { customersResource, templatesResource, useCustomers } from '../lib/customers'
import { ADMIN_LOGOUT, getToken } from '../lib/api'
import { loadAdminSettings } from '../lib/settings'
import { stockResource } from '../lib/stock'
import OrderDrawer from '../components/admin/OrderDrawer'
import Toaster from '../components/ui/Toast'
import GlobalSearch from '../components/admin/GlobalSearch'
import { Search } from 'lucide-react'
import { SharingContext, useLocationSharing } from '../lib/liveLocation'
import { dayKey } from '../components/admin/shared'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { adminLogin, clearAdminData, deleteMessage, lockAdmin, messagesResource, notificationsResource, ordersResource, prefsResource, setMessageRead, useMessages, useOrders } from '../lib/store'

const SECTIONS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, text: 'Your business at a glance.' },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays, text: 'Visits, drives and free time.' },
  { id: 'orders', label: 'Orders', icon: Inbox, text: 'Every repair booking and accessory order. Click one to see everything.' },
  { id: 'customers', label: 'Customers', icon: Users, text: 'Everyone who has booked. Notes, tags and follow-ups.' },
  { id: 'reports', label: 'Reports', icon: BarChart3, text: 'Money, jobs and the activity log for any dates.' },
  { id: 'messages', label: 'Messages', icon: Mail, text: 'Messages sent from the Contact page.' },
  { id: 'settings', label: 'Settings', icon: SettingsIcon, text: 'Working hours, start location, service area, prices, templates and notifications.' },
]
// Pages that are not in the menu
const EXTRA = [{ id: 'notifications', label: 'Notifications', icon: SettingsIcon, text: 'Everything that happened, newest first.' }]

// One message from the Contact page. Answer it by email or WhatsApp.
function MessageCard({ m }) {
  const isEmail = /@/.test(m.contact || '')
  const phone = m.phone || (!isEmail ? m.contact : '')
  const digits = String(phone || '').replace(/\D/g, '')
  return (
    <li className={`rounded-xl border bg-white p-5 ${m.read ? 'border-line' : 'border-accent/40 shadow-[0_10px_30px_-20px_rgba(30,79,216,0.6)]'}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 font-extrabold">{m.name}
            {!m.read && <span className="rounded-lg bg-accent px-2 py-0.5 text-[10px] font-bold text-white">NEW</span>}
          </p>
          <p className="text-sm text-muted">{m.contact}{m.phone ? ` · ${m.phone}` : ''} · <span className="font-semibold text-accent">{m.topic}</span>{m.phoneModel ? ` · ${m.phoneModel}` : ''}</p>
        </div>
        <span className="text-xs text-muted">{new Date(m.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
      </div>
      <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed">{m.message}</p>
      {m.attachments?.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2.5" aria-label={`Files from ${m.name}`}>
          {m.attachments.map((a) => (
            <li key={a.url}>
              <a href={a.url} target="_blank" rel="noreferrer" title={a.name} className="grid size-[84px] place-items-center overflow-hidden rounded-lg border border-line bg-tint text-center text-xs font-bold text-accent hover:border-accent">
                {a.type.startsWith('image/') ? <img src={a.url} alt={a.name} className="size-full object-cover" /> : 'Open video'}
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted">Reply by email, WhatsApp or phone.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {isEmail && <a href={`mailto:${m.contact}?subject=${encodeURIComponent(`Re: ${m.topic}`)}`} className="inline-flex h-10 items-center gap-2 rounded-lg border border-field px-4 text-sm font-bold hover:border-accent hover:text-accent"><Mail size={15} aria-hidden="true" /> Email</a>}
        {digits.length >= 9 && <a href={`https://wa.me/${digits.startsWith('0') ? `44${digits.slice(1)}` : digits}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border border-field px-4 text-sm font-bold hover:border-whatsapp hover:text-whatsapp"><MessageCircle size={15} aria-hidden="true" /> WhatsApp</a>}
        {!m.read && <button type="button" onClick={() => setMessageRead(m.id)} className="inline-flex h-10 items-center rounded-lg px-4 text-sm font-bold text-muted hover:bg-[#F2EFE6]">Mark as read</button>}
        <button type="button" onClick={() => window.confirm(`Delete the message from ${m.name}?`) && deleteMessage(m.id)} className="ml-auto inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-bold text-danger hover:bg-[#FDECEA]"><Trash2 size={15} aria-hidden="true" /> Delete</button>
      </div>
    </li>
  )
}

function Messages() {
  const messages = useMessages()
  if (!messages.length) return <p className="rounded-xl border border-line bg-white p-10 text-center text-muted">No messages yet.</p>
  return <ul className="space-y-3">{messages.map((m) => <MessageCard key={m.id} m={m} />)}</ul>
}

// Runs the notification watcher once for the whole admin panel
function NotificationWatcher() {
  useAdminNotificationWatcher()
  return null
}

function Login({ onUnlock }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <div className="grid min-h-screen place-items-center bg-page px-6">
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (!email.trim() || !code) return setError('Enter your email and password.')
          setBusy(true)
          try {
            // The server checks the password and limits wrong tries
            await adminLogin(email.trim(), code)
            onUnlock()
          } catch (err) {
            setError(err.message)
            setBusy(false)
          }
        }}
        className="w-full max-w-[400px] rounded-xl border border-line bg-white p-8 shadow-[0_30px_80px_-40px_rgba(14,15,19,0.35)]"
      >
        <span className="grid size-12 place-items-center rounded-2xl bg-accent text-white"><Lock size={20} strokeWidth={2} aria-hidden="true" /></span>
        <h1 className="mt-5 text-2xl font-extrabold tracking-[-0.02em]">FixPoint Admin</h1>
        <p className="mt-1 text-sm text-muted">Log in with your admin email and password.</p>
        <Field className="mt-5" label="Email" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        <Field className="mt-3" label="Password" type="password" value={code} onChange={(e) => { setCode(e.target.value); setError('') }} autoComplete="current-password" />
        {error && <p role="alert" className="mt-2 text-xs font-semibold text-danger">{error}</p>}
        <Button type="submit" variant="dark" disabled={busy} className="mt-5 w-full">{busy ? 'Please wait…' : 'Log in'}</Button>
        <Link to="/" className="mt-4 block text-center text-sm font-bold text-accent">Back to site</Link>
      </form>
    </div>
  )
}

const ADMIN_DATA = [ordersResource, messagesResource, notificationsResource, prefsResource, customersResource, templatesResource, stockResource]

// Loads everything once, then shows the dashboard
function AdminLoader() {
  const [state, setState] = useState({ ready: false, error: '' })
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let live = true
    Promise.all([loadAdminSettings(), ...ADMIN_DATA.map((r) => r.reload())])
      .then(() => live && setState({ ready: true, error: '' }))
      .catch((error) => live && setState({ ready: false, error: error.message }))
    return () => { live = false }
  }, [tries])

  if (state.ready) return <Dashboard />
  return (
    <div className="grid min-h-screen place-items-center bg-page px-6 text-center">
      {state.error ? (
        <div>
          <p role="alert" className="max-w-[360px] text-body">{state.error}</p>
          <Button variant="dark" className="mt-4" onClick={() => { setState({ ready: false, error: '' }); setTries((n) => n + 1) }}>Try again</Button>
          <button type="button" onClick={lockAdmin} className="mt-3 block w-full text-sm font-bold text-muted">Log out</button>
        </div>
      ) : <p className="text-muted">Loading…</p>}
      <Toaster />
    </div>
  )
}

export default function Admin() {
  useDocumentTitle('Admin — FixPoint', 'FixPoint admin dashboard')
  const [unlocked, setUnlocked] = useState(() => Boolean(getToken()))
  // Logged out here, or the server said the login has ended
  useEffect(() => {
    const out = () => { clearAdminData(); [customersResource, templatesResource, stockResource].forEach((r) => r.reset()); setUnlocked(false) }
    window.addEventListener(ADMIN_LOGOUT, out)
    return () => window.removeEventListener(ADMIN_LOGOUT, out)
  }, [])
  if (!unlocked) return <Login onUnlock={() => setUnlocked(true)} />
  return <AdminLoader />
}

function Dashboard() {
  const [params, setParams] = useSearchParams()
  const tab = [...SECTIONS, ...EXTRA].some((s) => s.id === params.get('tab')) ? params.get('tab') : 'overview'
  const day = params.get('day') || dayKey(new Date())
  // Schedule view: from the URL, else Day on phones and Week on bigger screens
  const view = ['week', 'month', 'list', 'day'].includes(params.get('view')) ? params.get('view') : (typeof window !== 'undefined' && window.innerWidth < 768 ? 'day' : 'week')
  const [openId, setOpenId] = useState(null)
  const customers = useCustomers()
  // A link like /admin?tab=orders&open=FP-XXXX (from a notification) opens that order
  const openParam = params.get('open')
  const [openedParam, setOpenedParam] = useState(null)
  if (openParam && openParam !== openedParam && openParam.startsWith('FP-')) { setOpenedParam(openParam); setOpenId(openParam) }
  const orders = useOrders()
  const messages = useMessages()
  const sharing = useLocationSharing() // technician live location while "On the way"
  const [searching, setSearching] = useState(false)
  // Ctrl / Cmd + K opens the search
  useEffect(() => {
    const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching(true) } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const go = (id, extra = {}) => { setParams({ tab: id, ...extra }); window.scrollTo(0, 0) }
  const showDay = (date) => { setOpenId(null); go('schedule', { view: 'day', day: date }) }
  const section = [...SECTIONS, ...EXTRA].find((s) => s.id === tab)
  const today = dayKey(new Date())
  const badges = {
    schedule: orders.filter((o) => o.type === 'repair' && o.status !== 'cancelled' && o.slot?.date === today && o.slot.start).length,
    orders: orders.filter((o) => o.status === 'new').length,
    messages: messages.filter((m) => !m.read).length,
    customers: customers.filter((c) => !c.seen).length,
  }
  const lock = lockAdmin

  const navItem = (s, mobile) => {
    const Icon = s.icon
    const on = tab === s.id
    return (
      <button key={s.id} type="button" onClick={() => go(s.id)} aria-current={on ? 'page' : undefined}
        className={mobile
          ? `inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-4 text-sm font-bold ${on ? 'bg-accent text-white' : 'bg-white text-body'}`
          : `flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-bold transition-colors ${on ? 'bg-white text-ink shadow-[0_6px_20px_-12px_rgba(14,15,19,0.4)]' : 'text-[#CDD9CF] hover:bg-white/10 hover:text-white'}`}>
        <Icon size={18} strokeWidth={2} aria-hidden="true" className={!mobile && on ? 'text-accent' : ''} />
        <span className="flex-1 text-left">{s.label}</span>
        {badges[s.id] > 0 && <span className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold ${on ? 'bg-accent text-white' : mobile ? 'bg-tint text-accent' : 'bg-white/15 text-white'}`}>{badges[s.id]}</span>}
      </button>
    )
  }

  return (
    <SharingContext.Provider value={sharing}>
    <div className="min-h-screen bg-page">
      {/* Desktop side menu */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col bg-accent px-4 py-5 text-white lg:flex" aria-label="Admin menu">
        <div className="flex items-center gap-3 px-2">
          <span className="grid size-10 place-items-center rounded-xl bg-white text-ink"><Smartphone size={19} strokeWidth={2} aria-hidden="true" /></span>
          <div><p className="text-lg font-extrabold leading-tight tracking-[-0.02em]">FixPoint</p><p className="text-xs font-semibold text-[#9AA1AF]">Admin</p></div>
        </div>
        <nav className="mt-8 space-y-1" aria-label="Admin sections">{SECTIONS.map((s) => navItem(s, false))}</nav>
        <div className="mt-auto space-y-1 border-t border-white/10 pt-4">
          <Link to="/" className="flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-bold text-[#CDD9CF] hover:bg-white/10 hover:text-white"><ExternalLink size={18} aria-hidden="true" /> View website</Link>
          <button type="button" onClick={lock} className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-bold text-[#CDD9CF] hover:bg-white/10 hover:text-white"><Lock size={18} aria-hidden="true" /> Lock admin</button>
        </div>
      </aside>

      {/* Phones / tablets: top bar + scrollable tabs */}
      <header className="sticky top-0 z-40 border-b border-line bg-page/95 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-lg bg-accent text-white"><Smartphone size={17} strokeWidth={2} aria-hidden="true" /></span>
            <span className="text-lg font-extrabold tracking-[-0.02em]">FixPoint <span className="rounded-lg bg-tint px-2 py-0.5 text-xs font-bold text-accent">Admin</span></span>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setSearching(true)} aria-label="Search" className="grid size-10 place-items-center rounded-full text-body hover:bg-white"><Search size={18} /></button>
            <NotificationBell onViewAll={() => go('notifications')} />
            <Link to="/" aria-label="View website" className="grid size-10 place-items-center rounded-full text-body hover:bg-white"><ExternalLink size={18} /></Link>
            <button type="button" onClick={lock} aria-label="Lock admin" className="grid size-10 place-items-center rounded-full text-body hover:bg-white"><Lock size={18} /></button>
          </div>
        </div>
        <nav className="flex gap-2 overflow-x-auto px-5 pb-3 [scrollbar-width:none]" aria-label="Admin sections">{SECTIONS.map((s) => navItem(s, true))}</nav>
      </header>

      <main className="lg:pl-[260px]">
        {/* Slim top bar (desktop): notifications and the admin's initials */}
        <div className="sticky top-0 z-30 hidden h-14 items-center justify-end gap-3 border-b border-line bg-page/90 px-8 backdrop-blur lg:flex">
          <button type="button" onClick={() => setSearching(true)} className="mr-auto inline-flex h-10 w-[320px] items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm text-muted hover:border-field"><Search size={16} aria-hidden="true" /> Search orders, customers… <kbd className="ml-auto rounded border border-line px-1.5 text-[11px]">Ctrl K</kbd></button>
          <NotificationBell onViewAll={() => go('notifications')} />
          <span className="grid size-10 place-items-center rounded-full bg-accent text-sm font-extrabold text-white" title="Admin">AD</span>
        </div>
        <div className={`mx-auto px-5 py-6 sm:px-8 sm:py-8 ${tab === 'schedule' ? 'max-w-[1500px]' : 'max-w-[1100px]'}`}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2.5 text-[clamp(26px,3vw,34px)] font-extrabold leading-tight tracking-[-0.03em]">
                {tab === 'orders' && <Wrench size={24} className="hidden text-accent sm:block" aria-hidden="true" />}{section.label}
              </h1>
              <p className="mt-1 text-sm text-muted">{section.text}</p>
            </div>
          </div>
          {orders.length === 0 && tab === 'overview' && (
            <p className="mb-6 rounded-2xl border border-line bg-white px-4 py-3 text-sm text-body">No orders yet. New bookings and accessory orders will appear here.</p>
          )}

          {tab === 'overview' && <Overview orders={orders} onOpen={setOpenId} onSchedule={showDay} onCustomer={(id) => go('customers', { id })} />}
          {tab === 'schedule' && <Schedule orders={orders} date={day} view={view} onDate={(d) => setParams({ tab: 'schedule', view, day: d })} onView={(v) => setParams({ tab: 'schedule', view: v, day })} onOpen={setOpenId} />}
          {tab === 'orders' && <Orders orders={orders} onOpen={setOpenId} />}
          {tab === 'customers' && <Customers selectedId={params.get('id')} onSelect={(id) => setParams(id ? { tab: 'customers', id } : { tab: 'customers' })} onOpenOrder={setOpenId} />}
          {tab === 'messages' && <Messages />}
          {tab === 'settings' && <Settings />}
          {tab === 'notifications' && <NotificationsPage />}
          {tab === 'reports' && <Reports orders={orders} />}
        </div>
      </main>

      <Toaster />
      <NotificationWatcher />
      <GlobalSearch open={searching} onClose={() => setSearching(false)} onOrder={setOpenId} onCustomer={(id) => go('customers', { id })} onMessages={() => go('messages')} />
      <OrderDrawer order={orders.find((o) => o.id === openId) || null} onClose={() => setOpenId(null)} onViewDay={showDay} />
    </div>
    </SharingContext.Provider>
  )
}
