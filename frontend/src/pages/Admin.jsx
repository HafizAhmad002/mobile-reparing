import { useEffect, useState } from 'react'
import { ButtonSize } from '../components/ui/buttonSize'
import { useSearchParams } from 'react-router-dom'
import { BarChart3, CalendarDays, ExternalLink, Inbox, LayoutDashboard, LogOut, Mail, MessageCircle, Navigation, Newspaper, Settings as SettingsIcon, ShieldCheck, Trash2, Users } from 'lucide-react'
import Button from '../components/ui/Button'
import WebsiteLink from '../components/admin/WebsiteLink'
import AdminLogin from '../components/admin/AdminLogin'
import Overview from '../components/admin/Overview'
import Orders from '../components/admin/Orders'
import Schedule from '../components/admin/Schedule'
import Settings from '../components/admin/Settings'
import Customers from '../components/admin/Customers'
import Warranty from '../components/admin/Warranty'
import PastCustomers, { pastCustomers } from '../components/admin/PastCustomers'
import Reports from '../components/admin/Reports'
import Blog from '../components/admin/Blog'
import NotificationBell, { NotificationsPage, useAdminNotificationWatcher } from '../components/admin/Notifications'
import { customersResource, templatesResource, useCustomers } from '../lib/customers'
import { ADMIN_LOGOUT } from '../lib/api'
import { isAdmin, logOut, useUser } from '../lib/auth'
import { loadAdminSettings } from '../lib/settings'
import { stockResource } from '../lib/stock'
import { blogResource } from '../lib/blog'
import OrderPage from '../components/admin/OrderPage'
import CurrentOrder from '../components/admin/CurrentOrder'
import Toaster from '../components/ui/Toast'
import GlobalSearch from '../components/admin/GlobalSearch'
import { Search } from 'lucide-react'
import { dayKey } from '../components/admin/shared'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { clearAdminData, deleteMessage, messagesResource, notificationsResource, ordersResource, prefsResource, setMessageRead, useMessages, useOrders } from '../lib/store'

// Which scheduled visits the admin has already looked at (kept on this device)
const SEEN_KEY = 'fixzeno.seenVisits'
const readSeenVisits = () => { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY)) || []) } catch { return new Set() } }
const saveSeenVisits = (set) => { try { localStorage.setItem(SEEN_KEY, JSON.stringify([...set])) } catch { /* storage full or blocked: the badge just shows again */ } }

const SECTIONS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, text: 'Your business at a glance.' },
  { id: 'current', label: 'Current order', icon: Navigation, text: 'The job to do now. Complete it and the next one appears.' },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays, text: 'Visits, drives and free time.' },
  { id: 'orders', label: 'Orders', icon: Inbox, text: 'Every repair booking and accessory order. Click one to see everything.' },
  { id: 'warranty', label: 'Warranty claims', icon: ShieldCheck, text: 'Customers who say a repair went wrong again. Read what they wrote, choose a time and confirm.' },
  { id: 'customers', label: 'Customers', icon: Users, text: 'Everyone who has booked. Notes and follow-ups.' },
  { id: 'reports', label: 'Reports', icon: BarChart3, text: 'Money, jobs and the activity log for any dates.' },
  { id: 'messages', label: 'Messages', icon: Mail, text: 'Messages from the Contact page, and customers you have already served (name, email, service).' },
  { id: 'blog', label: 'Blog', icon: Newspaper, text: 'Write, edit and publish the articles on the website’s Repair Tips page.' },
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
    <li className={`rounded-xl border bg-white p-5 ${m.read ? 'border-line' : 'border-accent'}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 font-bold">{m.name}
            {!m.read && <span className="rounded-lg bg-accent px-2 py-0.5 text-xs font-semibold text-white">NEW</span>}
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
              <a href={a.url} target="_blank" rel="noreferrer" title={a.name} className="grid size-[84px] place-items-center overflow-hidden rounded-lg border border-line bg-tint text-center text-xs font-semibold text-accent hover:border-accent">
                {a.type.startsWith('image/') ? <img src={a.url} alt={a.name} className="size-full object-cover" /> : 'Open video'}
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted">Reply by email, WhatsApp or phone.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {isEmail && <a href={`mailto:${m.contact}?subject=${encodeURIComponent(`Re: ${m.topic}`)}`} className="inline-flex h-10 items-center gap-2 rounded-lg border border-field px-4 text-sm font-semibold hover:border-accent hover:text-accent"><Mail size={15} aria-hidden="true" /> Email</a>}
        {digits.length >= 9 && <a href={`https://wa.me/${digits.startsWith('0') ? `44${digits.slice(1)}` : digits}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border border-field px-4 text-sm font-semibold hover:border-whatsapp hover:text-whatsapp"><MessageCircle size={15} aria-hidden="true" /> WhatsApp</a>}
        {!m.read && <button type="button" onClick={() => setMessageRead(m.id)} className="inline-flex h-10 items-center rounded-lg px-4 text-sm font-semibold text-muted hover:bg-page">Mark as read</button>}
        <button type="button" onClick={() => window.confirm(`Delete the message from ${m.name}?`) && deleteMessage(m.id)} className="ml-auto inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-danger hover:bg-danger-tint"><Trash2 size={15} aria-hidden="true" /> Delete</button>
      </div>
    </li>
  )
}

// Two lists: what people wrote on the Contact page, and customers we have already served
function Messages() {
  const messages = useMessages()
  const orders = useOrders()
  const [view, setView] = useState('inbox')
  const served = pastCustomers(orders).length
  const unread = messages.filter((m) => !m.read).length
  const tabs = [['inbox', 'Contact messages', unread], ['served', 'Past customers', served]]
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Messages" className="inline-flex rounded-xl border border-line bg-white p-1">
        {tabs.map(([id, label, count]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)} className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold ${view === id ? 'bg-ink text-white' : 'text-body hover:bg-page'}`}>
            {label}{count > 0 && <span className={`rounded-md px-1.5 text-xs ${view === id ? 'bg-white/20' : 'bg-page'}`}>{count}</span>}
          </button>
        ))}
      </div>
      {view === 'served' ? <PastCustomers orders={orders} />
        : !messages.length ? <p className="rounded-xl border border-line bg-white p-10 text-center text-muted">No messages yet.</p>
          : <ul className="space-y-3">{messages.map((m) => <MessageCard key={m.id} m={m} />)}</ul>}
    </div>
  )
}

// Runs the notification watcher once for the whole admin panel
function NotificationWatcher() {
  useAdminNotificationWatcher()
  return null
}

const ADMIN_DATA = [ordersResource, messagesResource, notificationsResource, prefsResource, customersResource, templatesResource, stockResource, blogResource]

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
          <button type="button" onClick={logOut} className="mt-3 block w-full text-sm font-semibold text-muted">Log out</button>
        </div>
      ) : <p className="text-muted">Loading…</p>}
      <Toaster />
    </div>
  )
}

// Only an admin account gets past the login: anyone else sees the login form.
export default function Admin() {
  useDocumentTitle('Admin — FixZeno', 'FixZeno admin dashboard', { hidden: true })
  const user = useUser()
  // Logged out here, or the server said the login has ended
  useEffect(() => {
    const out = () => { clearAdminData(); [customersResource, templatesResource, stockResource, blogResource].forEach((r) => r.reset()) }
    window.addEventListener(ADMIN_LOGOUT, out)
    return () => window.removeEventListener(ADMIN_LOGOUT, out)
  }, [])
  if (!isAdmin(user)) return <AdminLogin />
  return <ButtonSize.Provider value="sm"><AdminLoader /></ButtonSize.Provider>
}

function Dashboard() {
  const [params, setParams] = useSearchParams()
  const tab = [...SECTIONS, ...EXTRA].some((s) => s.id === params.get('tab')) ? params.get('tab') : 'overview'
  const day = params.get('day') || dayKey(new Date())
  // Schedule view: from the URL, else Day on phones and Week on bigger screens
  const view = ['week', 'month', 'list', 'day'].includes(params.get('view')) ? params.get('view') : (typeof window !== 'undefined' && window.innerWidth < 768 ? 'day' : 'week')
  // The order on screen is in the address (?open=FP-XXXX), so notification links and "back" work
  const openId = params.get('open')
  const setOpenId = (id) => {
    const next = new URLSearchParams(params)
    if (id) next.set('open', id)
    else next.delete('open')
    setParams(next)
    window.scrollTo(0, 0)
  }
  const customers = useCustomers()
  const orders = useOrders()
  const messages = useMessages()
  const [searching, setSearching] = useState(false)
  const [actionsSlot, setActionsSlot] = useState(null) // a page puts its main buttons here, beside its title
  // Ctrl / Cmd + K opens the search
  useEffect(() => {
    const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching(true) } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const go = (id, extra = {}) => { setParams({ tab: id, ...extra }); window.scrollTo(0, 0) }
  const showDay = (date) => go('schedule', { view: 'day', day: date })
  const openOrder = orders.find((o) => o.id === openId)
  const section = [...SECTIONS, ...EXTRA].find((s) => s.id === tab)
  const today = dayKey(new Date())
  // Schedule badge: visits (today or later) that this admin has not looked at yet. Opening Schedule clears it;
  // a new booking, or a visit moved to another time, shows it again. Finished and cancelled visits never count.
  const visitKeys = orders
    .filter((o) => o.type === 'repair' && !['cancelled', 'completed'].includes(o.status) && o.slot?.start && o.slot.date >= today)
    .map((o) => `${o.id}|${o.slot.date}|${o.slot.start}`)
  const [seenVisits, setSeenVisits] = useState(readSeenVisits)
  const visitsSig = visitKeys.join(',')
  useEffect(() => {
    if (tab !== 'schedule') return
    const next = new Set(visitsSig ? visitsSig.split(',') : [])
    setSeenVisits((prev) => { const same = prev.size === next.size && [...next].every((k) => prev.has(k)); return same ? prev : next })
    saveSeenVisits(next)
  }, [tab, visitsSig])
  const badges = {
    schedule: visitKeys.filter((k) => !seenVisits.has(k)).length,
    orders: orders.filter((o) => o.status === 'new' && !o.warrantyOf).length,
    warranty: orders.filter((o) => o.warrantyOf && o.status === 'new').length,
    messages: messages.filter((m) => !m.read).length,
    customers: customers.filter((c) => !c.seen).length,
  }
  const lock = logOut

  const navItem = (s, mobile) => {
    const Icon = s.icon
    const on = tab === s.id
    return (
      <button key={s.id} type="button" onClick={() => go(s.id)} aria-current={on ? 'page' : undefined}
        className={mobile
          ? `inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold ${on ? 'bg-accent text-white' : 'border border-line bg-white text-body'}`
          : `flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors ${on ? 'bg-white text-ink' : 'text-tint hover:bg-white/10 hover:text-white'}`}>
        <Icon size={18} strokeWidth={2} aria-hidden="true" className={!mobile && on ? 'text-accent' : ''} />
        <span className="flex-1 text-left">{s.label}</span>
        {badges[s.id] > 0 && <span className={`rounded-lg px-2 py-0.5 text-xs font-bold ${on ? 'bg-accent text-white' : mobile ? 'bg-tint text-accent' : 'bg-white/15 text-white'}`}>{badges[s.id]}</span>}
      </button>
    )
  }

  return (
    <div className="min-h-screen bg-page">
      {/* Desktop side menu */}
      <aside className="on-dark fixed inset-y-0 left-0 z-40 hidden w-[232px] flex-col overflow-y-auto bg-accent px-3 py-4 text-white lg:flex" aria-label="Admin menu">
        <div className="flex items-center gap-3 px-2">
          <img src="/images/brand/icon-192.png" alt="" aria-hidden="true" width="36" height="36" className="size-9 rounded-lg bg-white" />
          <div><p className="text-base font-bold leading-tight">FixZeno</p><p className="text-xs font-semibold text-sky">Admin</p></div>
        </div>
        <nav className="mt-6 space-y-0.5" aria-label="Admin sections">{SECTIONS.map((s) => navItem(s, false))}</nav>
        <div className="mt-auto space-y-1 border-t border-white/10 pt-4">
          <WebsiteLink className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-semibold text-tint hover:bg-white/10 hover:text-white"><ExternalLink size={18} aria-hidden="true" /> View website</WebsiteLink>
          <button type="button" onClick={lock} className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold text-tint hover:bg-white/10 hover:text-white"><LogOut size={18} aria-hidden="true" /> Log out</button>
        </div>
      </aside>

      {/* Phones / tablets: top bar + scrollable tabs */}
      <header className="sticky top-0 z-40 border-b border-line bg-white lg:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <img src="/images/brand/icon-192.png" alt="" aria-hidden="true" width="36" height="36" className="size-9 rounded-lg" />
            <span className="text-lg font-bold tracking-[-0.02em]">FixZeno <span className="rounded-lg bg-tint px-2 py-0.5 text-xs font-semibold text-accent">Admin</span></span>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setSearching(true)} aria-label="Search" className="grid size-10 place-items-center rounded-full text-body hover:bg-white"><Search size={18} /></button>
            <NotificationBell onViewAll={() => go('notifications')} />
            <WebsiteLink aria-label="View website" className="grid size-10 place-items-center rounded-full text-body hover:bg-white"><ExternalLink size={18} /></WebsiteLink>
            <button type="button" onClick={lock} aria-label="Log out" className="grid size-10 place-items-center rounded-full text-body hover:bg-white"><LogOut size={18} /></button>
          </div>
        </div>
        <nav className="flex gap-2 overflow-x-auto px-4 pb-3 [scrollbar-width:none]" aria-label="Admin sections">{SECTIONS.map((s) => navItem(s, true))}</nav>
      </header>

      <main className="lg:pl-[232px]">
        {/* Slim top bar (desktop): notifications and the admin's initials */}
        <div className="sticky top-0 z-30 hidden h-14 items-center justify-end gap-3 border-b border-line bg-white px-6 lg:flex">
          <button type="button" onClick={() => setSearching(true)} className="mr-auto inline-flex h-10 w-[320px] items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm text-muted hover:border-field"><Search size={16} aria-hidden="true" /> Search orders, customers… <kbd className="ml-auto rounded border border-line px-1.5 text-xs">Ctrl K</kbd></button>
          <NotificationBell onViewAll={() => go('notifications')} />
          <span className="grid size-10 place-items-center rounded-full bg-accent text-sm font-bold text-white" title="Admin">AD</span>
        </div>
        <div className={`mx-auto px-4 py-5 sm:px-6 sm:py-6 ${openOrder || tab === 'current' ? 'max-w-[1240px]' : tab === 'schedule' ? 'max-w-[1500px]' : 'max-w-[1180px]'}`}>
          {openOrder && <OrderPage key={openOrder.id} order={openOrder} onBack={() => setOpenId(null)} onViewDay={showDay} />}
          {/* Hidden, not removed, while an order is open: searches and filters stay as they were */}
          <div hidden={Boolean(openOrder)}>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2.5 text-2xl font-bold leading-tight tracking-[-0.02em]">
                {section.label}
              </h1>
              <p className="mt-1 text-sm text-muted">{section.text}</p>
            </div>
            <div ref={setActionsSlot} className="flex w-full gap-2 empty:hidden sm:w-auto" />
          </div>
          {orders.length === 0 && tab === 'overview' && (
            <p className="mb-6 rounded-2xl border border-line bg-white px-4 py-3 text-sm text-body">No orders yet. New bookings and accessory orders will appear here.</p>
          )}

          {tab === 'overview' && <Overview orders={orders} onOpen={setOpenId} onSchedule={showDay} onCustomer={(id) => go('customers', { id })} />}
          {tab === 'schedule' && <Schedule orders={orders} date={day} view={view} onDate={(d) => setParams({ tab: 'schedule', view, day: d })} onView={(v) => setParams({ tab: 'schedule', view: v, day })} onShow={(v, d) => setParams({ tab: 'schedule', view: v, day: d })} onOrders={(status) => go('orders', { status })} onOpen={setOpenId} actionsSlot={actionsSlot} />}
          {tab === 'warranty' && <Warranty orders={orders} onOpen={setOpenId} />}
          {tab === 'orders' && <Orders orders={orders} onOpen={setOpenId} initialStatus={params.get('status') || 'all'} />}
          {tab === 'customers' && <Customers selectedId={params.get('id')} onSelect={(id) => setParams(id ? { tab: 'customers', id } : { tab: 'customers' })} onOpenOrder={setOpenId} />}
          {tab === 'messages' && <Messages />}
          {tab === 'blog' && <Blog />}
          {tab === 'settings' && <Settings />}
          {tab === 'notifications' && <NotificationsPage />}
          {tab === 'reports' && <Reports orders={orders} />}
          {tab === 'current' && !openOrder && <CurrentOrder orders={orders} onOpen={setOpenId} onViewDay={showDay} />}
          </div>
        </div>
      </main>

      <Toaster />
      <NotificationWatcher />
      <GlobalSearch open={searching} onClose={() => setSearching(false)} onOrder={setOpenId} onCustomer={(id) => go('customers', { id })} onMessages={() => go('messages')} />
    </div>
  )
}
