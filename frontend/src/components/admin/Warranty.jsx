import { useState } from 'react'
import { CalendarCheck, ExternalLink, MapPin, Phone, ShieldCheck } from 'lucide-react'
import Button from '../ui/Button'
import { ConfirmModal } from './StatusFlow'
import { StatusBadge, OPEN, longDate } from './shared'
import { warrantyUntil } from '../../lib/orders'
import { deviceLabel, formatDateTime, formatUkPhone, timeAgo } from '../../lib/format'

// Every "Problem again? Claim warranty" from a customer. The admin reads what the customer wrote,
// picks the day and time, and the customer is emailed the visit.
export default function Warranty({ orders, onOpen }) {
  const claims = orders.filter((o) => o.warrantyOf).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const open = claims.filter((o) => OPEN.includes(o.status))
  const closed = claims.filter((o) => !OPEN.includes(o.status))
  const [show, setShow] = useState('open')
  const [confirming, setConfirming] = useState(null)
  const list = show === 'open' ? open : closed
  const target = claims.find((o) => o.id === confirming)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5" role="group" aria-label="Filter warranty claims">
          {[['open', `Open (${open.length})`], ['closed', `Done (${closed.length})`]].map(([k, text]) => (
            <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)}
              className={`h-9 rounded-lg border px-4 text-sm font-semibold transition-colors ${show === k ? 'border-accent bg-accent text-white' : 'border-line bg-white text-body hover:border-field'}`}>{text}</button>
          ))}
        </div>
        <p className="text-sm text-muted">Confirming a claim emails the customer the day and time of your visit.</p>
      </div>

      {list.length === 0 ? (
        <p className="rounded-xl border border-line bg-white p-10 text-center text-muted">{show === 'open' ? 'No warranty claims waiting. When a customer claims warranty it appears here.' : 'No finished claims yet.'}</p>
      ) : (
        <ul className="space-y-3">
          {list.map((o) => {
            const original = orders.find((x) => x.id === o.warrantyOf)
            const until = original && warrantyUntil(original)
            return (
              <li key={o.id} className="rounded-xl border border-line bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-base font-bold">
                      <ShieldCheck size={18} className="text-warning" aria-hidden="true" />
                      {o.customer?.name}
                      <StatusBadge status={o.status} />
                    </p>
                    <p className="mt-0.5 text-xs text-muted">Claim {o.id} · sent {timeAgo(o.createdAt)} ({formatDateTime(o.createdAt)})</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {o.status === 'new' && <Button onClick={() => setConfirming(o.id)}><CalendarCheck size={16} /> Choose time &amp; confirm</Button>}
                    <Button variant="secondary" onClick={() => onOpen(o.id)}><ExternalLink size={15} /> Open claim</Button>
                  </div>
                </div>

                <blockquote className="mt-3 rounded-lg bg-warning-tint px-4 py-3 text-sm text-ink">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-warning">What the customer says</span>
                  <span className="whitespace-pre-line break-words">{o.issueNote || 'No message.'}</span>
                </blockquote>

                <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  <div><dt className="text-xs font-semibold text-muted">Repair under warranty</dt><dd><button type="button" onClick={() => onOpen(o.warrantyOf)} className="font-semibold text-accent hover:underline">{o.warrantyOf}</button>{o.device && <> · {deviceLabel(o.device.brand, o.device.model)}</>}{until && <span className="block text-xs text-muted">Warranty until {longDate(until.toISOString())}</span>}</dd></div>
                  <div><dt className="text-xs font-semibold text-muted">Visit</dt><dd className="font-semibold">{o.slot?.date ? `${longDate(o.slot.date)}, ${o.slot.time || ''}` : <span className="font-normal text-muted">Not arranged yet</span>}</dd></div>
                  <div><dt className="text-xs font-semibold text-muted">Contact</dt><dd className="flex flex-wrap items-center gap-x-3"><a href={`tel:${o.customer?.phone}`} className="inline-flex items-center gap-1 hover:text-accent"><Phone size={13} aria-hidden="true" /> {formatUkPhone(o.customer?.phone)}</a>{o.customer?.email && <a href={`mailto:${o.customer.email}`} className="break-all hover:text-accent">{o.customer.email}</a>}</dd></div>
                  <div><dt className="text-xs font-semibold text-muted">Address</dt><dd className="flex items-start gap-1"><MapPin size={13} className="mt-1 shrink-0" aria-hidden="true" />{[o.customer?.address, o.customer?.postcode].filter(Boolean).join(', ')}</dd></div>
                </dl>
              </li>
            )
          })}
        </ul>
      )}

      {target && <ConfirmModal o={target} onClose={() => setConfirming(null)} />}
    </div>
  )
}
