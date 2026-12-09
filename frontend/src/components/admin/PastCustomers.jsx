// Messages page, second tab: everyone we have already served (a completed order),
// with their name, email and what we did for them. Contact them by email or WhatsApp.
import { useMemo, useState } from 'react'
import { Mail, MessageCircle, Search } from 'lucide-react'
import { formatUkPhone, orderDevice } from '../../lib/format'
import { issueName, longDate, money } from './shared'

// What we did in one order, in plain words: "iPhone 13: Screen replacement, Battery" or "2× Case, Charger"
export function serviceText(o) {
  if (o.type === 'accessory') return (o.items || []).map((it) => `${it.qty}× ${it.name}`).join(', ') || 'Accessories'
  const what = (o.issues || []).map(issueName).join(', ') || 'Repair'
  const device = orderDevice(o)
  return device ? `${device}: ${what}` : what
}

// One row per customer (same email, else same phone), newest service first
export function pastCustomers(orders) {
  const map = new Map()
  const done = orders.filter((o) => o.status === 'completed' && (o.customer?.email || o.customer?.phone))
  for (const o of done) {
    const key = (o.customer.email || '').toLowerCase() || String(o.customer.phone).replace(/\D/g, '')
    const when = o.slot?.date || o.createdAt?.slice(0, 10) || ''
    const row = map.get(key) || { key, name: o.customer.name, email: o.customer.email || '', phone: o.customer.phone || '', jobs: [], last: '' }
    row.jobs.push({ id: o.id, when, text: serviceText(o), price: typeof o.price === 'number' ? o.price : null })
    if (when >= row.last) { row.last = when; row.name = o.customer.name || row.name; row.phone = o.customer.phone || row.phone }
    if (o.customer.email && !row.email) row.email = o.customer.email
    map.set(key, row)
  }
  const list = [...map.values()]
  for (const r of list) r.jobs.sort((a, b) => b.when.localeCompare(a.when))
  return list.sort((a, b) => b.last.localeCompare(a.last))
}

const button = 'inline-flex h-10 items-center gap-2 rounded-lg border border-field px-4 text-sm font-semibold'
const waNumber = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '')
  return digits.length >= 9 ? (digits.startsWith('0') ? `44${digits.slice(1)}` : digits) : ''
}

export default function PastCustomers({ orders }) {
  const [q, setQ] = useState('')
  const list = useMemo(() => pastCustomers(orders), [orders])
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (!words.length) return list
    return list.filter((c) => {
      const hay = `${c.name} ${c.email} ${c.phone} ${c.jobs.map((j) => j.text).join(' ')}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    })
  }, [list, q])

  if (!list.length) return <p className="rounded-xl border border-line bg-white p-10 text-center text-muted">No finished jobs yet. Customers appear here after you complete their order.</p>
  return (
    <div className="space-y-3">
      <label className="relative block">
        <span className="sr-only">Search past customers</span>
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, email or service" className="h-11 w-full rounded-lg border border-field bg-white pl-10 pr-3 text-sm outline-none focus:border-accent" />
      </label>
      {!shown.length && <p className="rounded-xl border border-line bg-white p-8 text-center text-muted">Nobody matches “{q}”.</p>}
      <ul className="space-y-3">
        {shown.map((c) => {
          const wa = waNumber(c.phone)
          return (
            <li key={c.key} className="rounded-xl border border-line bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold">{c.name}</p>
                  <p className="break-all text-sm text-muted">{c.email || 'No email'}{c.phone ? ` · ${formatUkPhone(c.phone)}` : ''}</p>
                </div>
                <span className="rounded-lg bg-success-tint px-2.5 py-1 text-xs font-semibold text-success">{c.jobs.length} {c.jobs.length === 1 ? 'job' : 'jobs'} done</span>
              </div>
              <ul className="mt-3 divide-y divide-line rounded-lg border border-line text-sm" aria-label={`Services for ${c.name}`}>
                {c.jobs.map((j) => (
                  <li key={j.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
                    <span className="min-w-0 font-semibold">{j.text}</span>
                    <span className="text-xs text-muted">{j.when ? longDate(j.when) : ''}{j.price != null ? ` · ${money(j.price)}` : ''} · {j.id}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                {c.email && <a href={`mailto:${c.email}?subject=${encodeURIComponent('FixZeno')}`} className={`${button} hover:border-accent hover:text-accent`}><Mail size={15} aria-hidden="true" /> Email</a>}
                {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className={`${button} hover:border-whatsapp hover:text-whatsapp`}><MessageCircle size={15} aria-hidden="true" /> WhatsApp</a>}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
