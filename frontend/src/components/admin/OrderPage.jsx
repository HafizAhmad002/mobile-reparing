import { lazy, Suspense, useState } from 'react'
import { ArrowLeft, CalendarDays, Mail, MapPin, MessageCircle, Navigation, Phone, Trash2 } from 'lucide-react'
import { deleteOrder, updateOrder } from '../../lib/store'
import StatusFlow from './StatusFlow'
import Select from '../ui/Select'
import Rating from '../ui/Rating'
import { sendQuote } from '../../lib/orders'
import { toast } from '../ui/Toast'
import OrderChat from '../OrderChat'
import { Attachments, DemoTag, StatusBadge, issueName, longDate, money } from './shared'
import { deviceLabel, formatDateTime, formatUkPhone, orderPriceLabel } from '../../lib/format'

const LocationMap = lazy(() => import('../LocationMap'))

// UK mobile "07…" -> WhatsApp "447…"
const waLink = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return null
  return `https://wa.me/${digits.startsWith('0') ? `44${digits.slice(1)}` : digits}`
}

const contactBtn = 'inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-field bg-white px-4 text-sm font-semibold sm:flex-none'

const Card = ({ title, children }) => (
  <section className="rounded-xl border border-line bg-white p-5">
    <h3 className="mb-3 text-sm font-semibold text-muted">{title}</h3>
    {children}
  </section>
)
const Row = ({ label, children }) => (
  <div className="flex justify-between gap-4 py-1.5 text-sm">
    <dt className="shrink-0 text-muted">{label}</dt>
    <dd className="min-w-0 break-words text-right font-semibold">{children}</dd>
  </div>
)

// Send the customer a new price (e.g. a different part is needed). They approve or decline on the track page.
function QuoteBox({ o }) {
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const q = o.quote
  const send = async () => {
    if (!(Number(amount) > 0)) return toast('Enter the new price.', { tone: 'error' })
    if (!(await sendQuote(o, amount, note)).ok) return
    setOpen(false); setAmount(''); setNote('')
    toast('Quote is on the tracking page. Please tell the customer.')
  }
  const tone = { pending: 'bg-warning-tint text-warning', approved: 'bg-success-tint text-success', declined: 'bg-danger-tint text-danger' }
  return (
    <div className="mt-4 border-t border-line pt-4">
      {q && <p className={`mb-3 rounded-lg px-4 py-2.5 text-sm font-semibold ${tone[q.status]}`}>Quote £{q.amount}: {q.status === 'pending' ? 'waiting for the customer' : q.status}{q.note ? ` · ${q.note}` : ''}</p>}
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="h-10 rounded-lg border border-field px-4 text-sm font-semibold hover:border-accent hover:text-accent">{q ? 'Send a new quote' : 'Send a quote for approval'}</button>
      ) : (
        <div className="space-y-2">
          <input aria-label="New price (£)" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="New price £" className="h-11 w-full rounded-lg border border-field px-4 text-[15px] outline-none focus:border-accent" />
          <textarea aria-label="Why the price changed" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why (e.g. the charging port also needs replacing)" className="w-full rounded-lg border border-field px-4 py-2.5 text-sm outline-none focus:border-accent" />
          <div className="flex gap-2">
            <button type="button" onClick={send} className="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white">Send to customer</button>
            <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-lg px-4 text-sm font-semibold text-muted">Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

// Where the customer is: the pin from their booking, with turn-by-turn directions to it
function CustomerLocation({ o }) {
  const home = o.location
  const address = [o.customer?.address, o.customer?.postcode].filter(Boolean).join(', ')
  return (
    <Card title="Customer location">
      <p className="flex items-start gap-2 text-[15px] font-semibold"><MapPin size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />{address || '—'}</p>
      {o.notes && <p className="mt-1 pl-[26px] text-sm text-muted">Access notes: <span className="text-ink">{o.notes}</span></p>}
      {home ? (
        <>
          <Suspense fallback={<div className="mt-3 h-[320px] animate-pulse rounded-[10px] bg-band" />}>
            <LocationMap point={home} readOnly label={`Map of ${o.customer?.name || 'the customer'}'s address`} className="mt-3 h-[320px]" />
          </Suspense>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${home.lat},${home.lon}&travelmode=driving`} target="_blank" rel="noreferrer" className="inline-flex h-10 grow items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-accent px-5 text-sm font-semibold text-white sm:grow-0"><Navigation size={15} aria-hidden="true" /> Navigate in Google Maps</a>
            <a href={`https://waze.com/ul?ll=${home.lat},${home.lon}&navigate=yes`} target="_blank" rel="noreferrer" className={`${contactBtn} hover:border-accent hover:text-accent`}>Waze</a>
          </div>
        </>
      ) : <p className="mt-3 text-sm text-muted">No map pin for this order.</p>}
    </Card>
  )
}

/*
  Everything about one order, as a full page. Changes save straight away.
  onBack: leave the page (not given on "Current order"). onViewDay(date): jump to that day in the Schedule.
*/
export default function OrderPage({ order: o, onBack, onViewDay }) {
  const set = (patch) => updateOrder(o.id, patch)
  const savePrice = (raw) => {
    const v = raw === '' ? null : Number(raw)
    if (v !== o.price && (v === null || Number.isFinite(v))) set({ price: v })
  }
  const remove = async () => {
    if (window.confirm(`Delete order ${o.id}? This cannot be undone.`) && (await deleteOrder(o.id)).ok) onBack?.()
  }
  const repair = o.type !== 'accessory'

  return (
    <div className="space-y-4">
      {onBack && (
        <button type="button" onClick={onBack} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-semibold hover:border-accent hover:text-accent">
          <ArrowLeft size={16} aria-hidden="true" /> Back
        </button>
      )}

      {/* Which order, and how to reach the customer */}
      <header className="flex flex-col gap-3 rounded-xl border border-line bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-muted">{repair ? 'Repair booking' : 'Accessory order'} · {formatDateTime(o.createdAt)}</p>
          <h1 className="mt-1 flex flex-wrap items-center gap-2.5 text-2xl font-bold tracking-[-0.02em]">{o.customer?.name || o.id}{o.demo && <DemoTag />}<StatusBadge status={o.status} /></h1>
          <p className="mt-1 text-sm text-body">{o.id}{o.slot?.date ? ` · ${longDate(o.slot.date)}, ${o.slot.time || ''}` : ''}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {o.customer?.phone && <a href={`tel:${String(o.customer.phone).replace(/\s/g, '')}`} className={`${contactBtn} hover:border-accent hover:text-accent`}><Phone size={15} aria-hidden="true" /> Call</a>}
          {waLink(o.customer?.phone) && <a href={waLink(o.customer.phone)} target="_blank" rel="noreferrer" className={`${contactBtn} hover:border-whatsapp hover:text-whatsapp`}><MessageCircle size={15} aria-hidden="true" /> WhatsApp</a>}
          {o.customer?.email && <a href={`mailto:${o.customer.email}`} className={`${contactBtn} hover:border-accent hover:text-accent`}><Mail size={15} aria-hidden="true" /> Email</a>}
        </div>
      </header>

      {o.manualCheck && (
        <p className="rounded-xl bg-warning-tint px-5 py-3 text-sm text-warning"><b>Check this address.</b> The postcode could not be checked automatically when this was booked.</p>
      )}

      <Card title="Status"><StatusFlow o={o} /></Card>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-4">
          <CustomerLocation o={o} />

          {repair ? (
            <Card title="Phone & problem">
              {o.warrantyOf && <p className="mb-2 rounded-lg bg-warning-tint px-4 py-2.5 text-sm text-warning"><b>Warranty claim</b> for {o.warrantyOf}. No charge if the fault is covered.</p>}
              <p className="text-base font-bold">{deviceLabel(o.device?.brand, o.device?.model)}</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {(o.issues || []).map((i) => <li key={i} className="rounded-lg bg-page px-3 py-1 text-xs font-semibold">{issueName(i)}</li>)}
              </ul>
              {o.issueNote && <blockquote className="mt-3 rounded-lg bg-page px-4 py-3 text-sm leading-relaxed">“{o.issueNote}”</blockquote>}
              {o.attachments?.length > 0 && (
                <>
                  <p className="mt-4 text-xs font-semibold text-muted">Customer photos / video ({o.attachments.length})</p>
                  <Attachments list={o.attachments} size="lg" />
                </>
              )}
            </Card>
          ) : (
            <Card title="Items">
              {o.device && <p className="mb-2 text-sm text-muted">For: <b className="text-ink">{deviceLabel(o.device.brand, o.device.model)}</b></p>}
              <ul className="divide-y divide-line rounded-lg border border-line text-sm">
                {(o.items || []).map((it) => (
                  <li key={it.id} className="flex justify-between gap-3 px-4 py-2.5"><span>{it.qty}× {it.name}</span><b>{it.price != null ? money(it.price * it.qty) : 'Price to confirm'}</b></li>
                ))}
              </ul>
            </Card>
          )}

          {repair && <Card title="Messages with the customer"><OrderChat order={o} side="admin" /></Card>}
        </div>

        <div className="min-w-0 space-y-4">
          <Card title="Customer">
            <dl>
              <Row label="Name">{o.customer?.name || '—'}</Row>
              <Row label="Phone">{formatUkPhone(o.customer?.phone) || '—'}</Row>
              {o.customer?.email && <Row label="Email">{o.customer.email}</Row>}
            </dl>
          </Card>

          {o.slot && (
            <Card title="Visit">
              <dl>
                <Row label="Day">{longDate(o.slot.date)}</Row>
                <Row label="Arrive">{o.slot.time || '—'}</Row>
                {o.slot.travelMin != null && <Row label="Drive there">about {o.slot.travelMin} min</Row>}
              </dl>
              {onViewDay && o.slot.date && (
                <button type="button" onClick={() => onViewDay(o.slot.date)} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline">
                  <CalendarDays size={15} aria-hidden="true" /> See this day in the schedule
                </button>
              )}
            </Card>
          )}

          <Card title="Price">
            {o.estimate && <p className="mb-2 text-sm text-muted">Estimate when booked: <b className="text-ink">{orderPriceLabel({ estimate: o.estimate }).replace('est. ', '')}</b></p>}
            <label htmlFor={`price-${o.id}`} className="mb-1.5 block text-[13px] font-semibold text-body">Final price (£)</label>
            <input
              id={`price-${o.id}`} key={`${o.id}-${o.price ?? 'none'}`} type="number" min="0" step="0.01" inputMode="decimal" placeholder="Not set yet"
              defaultValue={o.price ?? ''}
              onBlur={(e) => savePrice(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              className="h-11 w-full rounded-lg border border-field px-4 text-[15px] outline-none focus:border-accent focus:ring-2 focus:ring-accent"
            />
            <p className="mt-1.5 text-xs text-muted">Counted in sales when the order is completed.</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {[['paid', 'Paid'], ['unpaid', 'Not paid']].map(([k, t]) => {
                const on = k === 'paid' ? Boolean(o.paid) : !o.paid
                return <button key={k} type="button" aria-pressed={on} onClick={() => set(k === 'paid' ? { paid: true, paidAt: o.paidAt || new Date().toISOString(), payMethod: o.payMethod || o.receipt?.payment || 'cash' } : { paid: false, paidAt: null })}
                  className={`h-10 rounded-lg border px-4 text-sm font-semibold ${on ? (k === 'paid' ? 'border-success bg-success-tint text-success' : 'border-danger bg-danger-tint text-danger') : 'border-line text-muted'}`}>{t}</button>
              })}
              {o.paid && (
                <Select ariaLabel="Payment method" variant="compact" className="w-40" value={o.payMethod || o.receipt?.payment || 'cash'} onChange={(v) => set({ payMethod: v })} options={[{ value: 'cash', label: 'Cash' }, { value: 'card', label: 'Card' }, { value: 'bank', label: 'Bank transfer' }]} />
              )}
              {o.paidAt && <span className="text-xs text-muted">Paid {formatDateTime(o.paidAt)}</span>}
            </div>
            {repair && !['completed', 'cancelled'].includes(o.status) && <QuoteBox o={o} />}
            {o.receipt && <a href={`/receipt/${o.id}`} target="_blank" rel="opener" className="mt-3 inline-block text-sm font-semibold text-accent hover:underline">Open receipt {o.receipt.number}</a>}
          </Card>

          {o.review && (
            <Card title="Customer review">
              <Rating value={o.review.rating} />
              {o.review.text && <p className="mt-2 break-words text-sm text-body">“{o.review.text}”</p>}
              <p className="mt-2 text-xs text-muted">{o.review.hidden ? 'Hidden from the website.' : 'Shown on the website.'}</p>
              <button type="button" onClick={() => set({ reviewHidden: !o.review.hidden })} className="mt-3 h-10 rounded-lg border border-field px-4 text-sm font-semibold hover:border-accent hover:text-accent">{o.review.hidden ? 'Show on website' : 'Hide from website'}</button>
            </Card>
          )}

          <Card title="Admin notes (only you see these)">
            <textarea
              key={o.id}
              aria-label="Admin notes"
              defaultValue={o.adminNote || ''}
              onBlur={(e) => e.target.value !== (o.adminNote || '') && set({ adminNote: e.target.value })}
              rows={3}
              placeholder="e.g. Needs a screen ordered. Parking at the back."
              className="w-full rounded-lg border border-field px-4 py-3 text-[15px] outline-none focus:border-accent focus:ring-2 focus:ring-accent"
            />
          </Card>

          <button type="button" onClick={remove} className="inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-danger hover:bg-danger-tint"><Trash2 size={16} aria-hidden="true" /> Delete this order</button>
        </div>
      </div>
    </div>
  )
}
