import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { BadgeCheck, Bell, BellRing, CalendarClock, CalendarX2, Inbox, Mail, PackageX, ShieldAlert, Star } from 'lucide-react'
import Popover from '../ui/Popover'
import { toast } from '../ui/Toast'
import { getAdminPrefs, markAllNotificationsRead, markNotificationRead, messagesResource, notificationsResource, ordersResource, sendTestEmail, useNotifications } from '../../lib/store'
import { timeAgo } from '../../lib/format'
import { customersResource } from '../../lib/customers'
import { dayKey } from './shared'

// Icon + colour per notification type
export const TYPE_STYLE = {
  new_order: { icon: Inbox, cls: 'bg-tint text-accent', group: 'orders' },
  order_cancelled: { icon: CalendarX2, cls: 'bg-danger-tint text-danger', group: 'orders' },
  order_rescheduled: { icon: CalendarClock, cls: 'bg-warning-tint text-warning', group: 'orders' },
  new_message: { icon: Mail, cls: 'bg-[#F1ECFB] text-[#5B34B5]', group: 'messages' },
  follow_up_due: { icon: BellRing, cls: 'bg-[#E3F4F8] text-[#0E6178]', group: 'customers' },
  low_stock: { icon: PackageX, cls: 'bg-warning-tint text-warning', group: 'orders' },
  quote_approved: { icon: BadgeCheck, cls: 'bg-success-tint text-success', group: 'orders' },
  quote_declined: { icon: CalendarX2, cls: 'bg-danger-tint text-danger', group: 'orders' },
  new_review: { icon: Star, cls: 'bg-success-tint text-success', group: 'orders' },
  warranty_claim: { icon: ShieldAlert, cls: 'bg-warning-tint text-warning', group: 'orders' },
}
const styleOf = (t) => TYPE_STYLE[t] || TYPE_STYLE.new_order

function Item({ n, onGo }) {
  const { icon: Icon, cls } = styleOf(n.type)
  return (
    <li>
      <button type="button" onClick={() => onGo(n)} className={`flex w-full items-start gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-page ${n.read ? '' : 'bg-tint/40'}`}>
        <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-full ${cls}`}><Icon size={16} aria-hidden="true" /></span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm ${n.read ? 'font-semibold text-body' : 'font-bold text-ink'}`}>{n.title}</span>
          <span className="block truncate text-xs text-muted">{n.body}</span>
          <span className="mt-0.5 block text-xs text-muted">{timeAgo(n.createdAt)}</span>
        </span>
        {!n.read && <span className="mt-2 size-2 shrink-0 rounded-full bg-accent" aria-label="unread" />}
      </button>
    </li>
  )
}

// Plays a short "ping" (no sound file needed)
function ping() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const o = ctx.createOscillator(); const g = ctx.createGain()
    o.frequency.value = 880; g.gain.setValueAtTime(0.12, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35)
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.35)
  } catch { /* sound not available */ }
}

/*
  Keeps the admin panel up to date (mount ONCE, in the Admin page): asks the server every 20 s while
  the tab is visible (60 s when hidden). New notifications show a toast, and a browser notification
  when the tab is hidden (if allowed in Settings).
*/
export function useAdminNotificationWatcher() {
  const navigate = useNavigate()
  const all = useNotifications()
  const seen = useRef(null) // ids already announced
  function go(n) {
    markNotificationRead(n.id)
    if (n.link) navigate(n.link)
  }

  // New orders and messages appear without a refresh: every few seconds while the tab is open, and
  // straight away when the admin comes back to it or the internet returns
  useEffect(() => {
    let timer
    let stopped = false
    const reload = () => Promise.all([notificationsResource, ordersResource, messagesResource, customersResource].map((r) => r.refresh()))
    const loop = () => {
      timer = setTimeout(async () => {
        await reload()
        if (!stopped) loop()
      }, document.visibilityState === 'visible' ? 8000 : 60000)
    }
    const now = () => { if (document.visibilityState === 'visible') reload() }
    loop()
    document.addEventListener('visibilitychange', now)
    window.addEventListener('focus', now)
    window.addEventListener('online', now)
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', now)
      window.removeEventListener('focus', now)
      window.removeEventListener('online', now)
    }
  }, [])

  // Announce new ones (toast / browser notification / sound)
  useEffect(() => {
    if (seen.current === null) { seen.current = new Set(all.map((n) => n.id)); return }
    const fresh = all.filter((n) => !seen.current.has(n.id) && !n.read)
    all.forEach((n) => seen.current.add(n.id))
    if (!fresh.length) return
    const prefs = getAdminPrefs()
    const n = fresh[0]
    toast(`${n.title} · ${n.body}`, { tone: 'info', action: n.link ? { label: 'View', onClick: () => go(n) } : undefined })
    if (prefs.sound) ping()
    if (document.visibilityState === 'hidden' && prefs.desktop && 'Notification' in window && Notification.permission === 'granted') {
      const bn = new Notification(n.title, { body: n.body, tag: n.id })
      bn.onclick = () => { window.focus(); go(n) }
    }
  }, [all]) // eslint-disable-line react-hooks/exhaustive-deps -- go() only navigates
}

/*
  Bell with unread badge + dropdown panel. It also watches for new notifications:
  checks every 20 s while the tab is visible (60 s when hidden) and on changes from other tabs,
  then shows a toast, and a browser notification when the tab is hidden (if allowed in Settings).
*/
export default function NotificationBell({ onViewAll }) {
  const reduce = useReducedMotion()
  const navigate = useNavigate()
  const all = useNotifications()
  const mine = all
  const unread = mine.filter((n) => !n.read).length
  const anchor = useRef(null)
  const [open, setOpen] = useState(false)

  function go(n) {
    markNotificationRead(n.id)
    setOpen(false)
    if (n.link) navigate(n.link)
  }

  const today = dayKey(new Date())
  const groups = [
    ['Today', mine.filter((n) => dayKey(new Date(n.createdAt)) === today).slice(0, 12)],
    ['Earlier', mine.filter((n) => dayKey(new Date(n.createdAt)) !== today).slice(0, 8)],
  ].filter(([, l]) => l.length)

  return (
    <div ref={anchor}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open}
        className={`relative grid size-10 place-items-center rounded-full border bg-white transition-colors ${open ? 'border-accent text-accent' : 'border-line text-ink hover:border-field'}`}>
        <Bell size={18} strokeWidth={2} />
        <AnimatePresence>
          {unread > 0 && (
            <motion.span key={unread} initial={reduce ? false : { scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 18 }}
              className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-lg bg-danger px-1 text-xs font-bold text-white ring-2 ring-white">
              {unread > 9 ? '9+' : unread}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      <Popover anchorRef={anchor} open={open} onClose={() => setOpen(false)} width={380} maxHeight={520} className="!p-0">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <p className="text-[15px] font-bold">Notifications</p>
          {unread > 0 && <button type="button" onClick={() => markAllNotificationsRead()} className="text-sm font-semibold text-accent hover:underline">Mark all as read</button>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 [scrollbar-width:thin]">
          {groups.length === 0 ? <p className="px-3 py-10 text-center text-sm text-muted">No notifications yet.</p> : groups.map(([label, list]) => (
            <div key={label}>
              <p className="px-3 pb-1 pt-2 text-sm font-semibold text-muted">{label}</p>
              <ul>{list.map((n) => <Item key={n.id} n={n} onGo={go} />)}</ul>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => { setOpen(false); onViewAll() }} className="shrink-0 border-t border-line py-3 text-sm font-semibold text-accent hover:bg-page">View all</button>
      </Popover>
    </div>
  )
}

/* ------------------------------- full page ------------------------------ */
const TABS = [['all', 'All'], ['unread', 'Unread'], ['orders', 'Orders'], ['messages', 'Messages'], ['customers', 'Customers']]
const PAGE = 20

export function NotificationsPage() {
  const navigate = useNavigate()
  const all = useNotifications()
  const [tab, setTab] = useState('all')
  const [page, setPage] = useState(1)
  const list = all.filter((n) => (tab === 'all' ? true : tab === 'unread' ? !n.read : styleOf(n.type).group === tab))
  const pages = Math.max(1, Math.ceil(list.length / PAGE))
  const shown = list.slice((page - 1) * PAGE, page * PAGE)
  const go = (n) => { markNotificationRead(n.id); if (n.link) navigate(n.link) }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter notifications">
          {TABS.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={tab === k} onClick={() => { setTab(k); setPage(1) }}
              className={`h-9 rounded-lg border px-4 text-sm font-semibold transition-colors ${tab === k ? 'border-accent bg-accent text-white' : 'border-line bg-white text-body hover:border-field'}`}>{label}</button>
          ))}
        </div>
        <button type="button" onClick={() => markAllNotificationsRead()} className="text-sm font-semibold text-accent hover:underline">Mark all as read</button>
      </div>
      <div className="rounded-xl border border-line bg-white p-2">
        {shown.length === 0 ? <p className="px-4 py-12 text-center text-sm text-muted">Nothing here.</p> : <ul>{shown.map((n) => <Item key={n.id} n={n} onGo={go} />)}</ul>}
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="h-10 rounded-lg border border-line bg-white px-4 text-sm font-semibold disabled:opacity-40">Previous</button>
          <span className="text-sm text-muted">Page {page} of {pages}</span>
          <button type="button" disabled={page === pages} onClick={() => setPage(page + 1)} className="h-10 rounded-lg border border-line bg-white px-4 text-sm font-semibold disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  )
}

/* --------------------------- settings section --------------------------- */
const TEST_RESULT = {
  sent: ['Sent. Check your inbox (and the spam folder).', 'text-success'],
  login: ['The email provider refused the user name or password. Check SMTP_USER and SMTP_PASSWORD.', 'text-danger'],
  failed: ['The email could not be sent. Check the SMTP settings and that the host and port are right.', 'text-danger'],
  off: ['Email is not set up yet. Add the SMTP settings (see docs/EMAIL_SETUP.md), restart the server, then try again.', 'text-muted'],
  error: ['Could not reach the server.', 'text-danger'],
}
// Shows whether the server can send email, and lets the admin try it
function EmailCheck({ ready }) {
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const test = async () => {
    setBusy(true)
    setResult(await sendTestEmail())
    setBusy(false)
  }
  const [text, cls] = TEST_RESULT[result] || [ready ? 'Email is set up.' : 'Email is not set up yet, so no emails are sent. See docs/EMAIL_SETUP.md.', ready ? 'text-success' : 'text-muted']
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-page p-4 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-sm"><b className="block text-ink">Email check</b><span role="status" className={`text-xs ${cls}`}>{text}</span></span>
      <button type="button" onClick={test} disabled={busy} className="h-10 shrink-0 rounded-lg border border-line bg-white px-4 text-sm font-semibold hover:border-ink disabled:opacity-50">{busy ? 'Sending…' : 'Send me a test email'}</button>
    </div>
  )
}

export function NotificationSettings({ prefs, onChange }) {
  const supported = typeof window !== 'undefined' && 'Notification' in window
  const [perm, setPerm] = useState(supported ? Notification.permission : 'unsupported')
  const allow = async () => {
    if (!supported) return
    const p = await Notification.requestPermission() // only when the admin clicks
    setPerm(p)
    onChange({ desktop: p === 'granted' })
  }
  const Toggle = ({ k, label, text }) => (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl bg-page p-4">
      <span className="text-sm"><b className="block text-ink">{label}</b><span className="text-xs text-muted">{text}</span></span>
      <input type="checkbox" role="switch" checked={Boolean(prefs[k])} onChange={(e) => onChange({ [k]: e.target.checked })} className="mt-1 size-5 shrink-0 accent-accent" />
    </label>
  )
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 rounded-2xl bg-page p-4 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-sm"><b className="block text-ink">Desktop notifications</b><span className="text-xs text-muted">{perm === 'granted' ? 'Allowed. You get a notification when this tab is in the background.' : perm === 'denied' ? 'Blocked in your browser settings. Allow notifications for this site there.' : perm === 'unsupported' ? 'This browser does not support notifications.' : 'Get a notification on your computer or phone when the tab is hidden.'}</span></span>
        {perm === 'default' && <button type="button" onClick={allow} className="h-10 shrink-0 rounded-lg bg-accent px-4 text-sm font-semibold text-white">Allow desktop notifications</button>}
        {perm === 'granted' && <input type="checkbox" role="switch" aria-label="Desktop notifications" checked={Boolean(prefs.desktop)} onChange={(e) => onChange({ desktop: e.target.checked })} className="size-5 accent-accent" />}
      </div>
      <Toggle k="sound" label="Play a sound" text="A short ping when something new arrives." />
      <Toggle k="emailOrders" label="Email me for new orders and messages" text="An email to your admin address for every new booking, order, warranty claim and customer message." />
      <EmailCheck ready={prefs.emailReady} />
    </div>
  )
}
