import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { CalendarDays, Check, MapPin, MessageCircle, Phone, Truck, Wallet } from 'lucide-react'
import Button from '../components/ui/Button'
import Field from '../components/ui/Field'
import Avatar from '../components/ui/Avatar'
import { toast } from '../components/ui/Toast'
import OrderChat from '../components/OrderChat'
import OrderReview from '../components/OrderReview'
import { RescheduleModal, CancelOrderModal, WarrantyModal } from '../components/CustomerOrderActions'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { STATUSES, forgetMyOrders, forgetOrder, rememberOrder, statusLabel, useMyOrders } from '../lib/store'
import { lookupOrder, useOrderList, useTrackedOrder } from '../lib/tracking'
import { PAYMENT_NAMES, flowFor, stepLabel, answerQuote, customerCanChange, thankYouNote, warrantyUntil } from '../lib/orders'
import { deviceLabel, formatDate, formatDateTime, orderPriceLabel } from '../lib/format'
import { BUSINESS } from '../data/business'
import { SITE } from '../data/site'
import { H1 } from '../components/sections/home/HomeHeading'

const label = (id) => STATUSES.find((s) => s.id === id)?.label || id

// Accessory orders: when the parcel left, or when it arrived
const stepAt = (o, status) => [...(o.statusHistory || [])].reverse().find((h) => h.to === status)?.at
function deliveryWhen(o) {
  if (o.status === 'completed' && stepAt(o, 'completed')) return `Delivered ${formatDateTime(stepAt(o, 'completed'))}`
  if (o.status === 'on-the-way' && stepAt(o, 'on-the-way')) return `Out for delivery since ${formatDateTime(stepAt(o, 'on-the-way'))}`
  if (o.status === 'confirmed') return 'Confirmed. We will let you know when it is out for delivery.'
  return 'We will confirm your order soon.'
}

// Steps with the time each one happened
function Timeline({ o }) {
  const reduce = useReducedMotion()
  const flow = flowFor(o) // accessory orders: delivery steps, no repair
  const idx = flow.indexOf(o.status)
  const when = (s) => (s === 'new' ? o.createdAt : [...(o.statusHistory || [])].reverse().find((h) => h.to === s)?.at)
  const pct = idx <= 0 ? 0 : (idx / (flow.length - 1)) * 100
  return (
    <div className="relative">
      <div className="absolute left-[17px] top-4 bottom-4 w-0.5 bg-line sm:left-4 sm:right-4 sm:top-[17px] sm:bottom-auto sm:h-0.5 sm:w-auto" aria-hidden="true" />
      {/* Progress line (desktop): grows when the status moves on */}
      <motion.div className="absolute left-4 top-[17px] hidden h-0.5 bg-accent sm:block" aria-hidden="true"
        initial={false} animate={{ width: `calc(${pct}% * ${(flow.length - 1) / flow.length})` }} transition={{ duration: reduce ? 0 : 0.6 }} />
      <ol className={`relative grid gap-4 ${flow.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-5'}`}>
        {flow.map((s, i) => {
          const done = i <= idx
          const current = i === idx
          return (
            <li key={s} className="flex items-center gap-3 sm:block sm:text-center">
              <span className={`relative grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold sm:mx-auto ${done ? 'bg-accent text-white' : 'bg-white text-muted ring-2 ring-line'}`}>
                {current && !reduce && <span className="absolute inset-0 animate-ping rounded-full bg-accent/40" aria-hidden="true" />}
                <span className="relative">{done ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : i + 1}</span>
              </span>
              <span className="sm:mt-2 sm:block">
                <span className={`block text-sm font-semibold ${done ? 'text-ink' : 'text-muted'}`}>{stepLabel(o, s, label(s))}</span>
                {done && when(s) && <span className="block text-xs text-muted">{formatDateTime(when(s))}</span>}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function OrderView({ o, toReview }) {
  const [modal, setModal] = useState(null)
  const prev = useRef(o.status)
  // Tell the customer when the status changes while the page is open
  const statusName = stepLabel(o, o.status, label(o.status))
  useEffect(() => {
    if (prev.current !== o.status) { toast(`Update: ${statusName}`, { tone: 'info' }); prev.current = o.status }
  }, [o.status, statusName])
  const until = warrantyUntil(o)
  const underWarranty = o.type === 'repair' && o.status === 'completed' && until && until > new Date()
  const wa = SITE.whatsapp && `${SITE.whatsapp}?text=${encodeURIComponent(`Hi, it’s about my repair ${o.id}`)}`

  return (
    <div className="mt-8 space-y-5">
      <section className="rounded-xl border border-line bg-white p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted">{o.id}</p>
            <h2 className="text-2xl font-bold tracking-[-0.02em]">{o.type === 'accessory' ? 'Accessories order' : deviceLabel(o.device?.brand, o.device?.model)}</h2>
          </div>
          <span className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${o.status === 'completed' ? 'bg-success-tint text-success' : o.status === 'cancelled' ? 'bg-danger-tint text-danger' : 'bg-tint text-accent'}`}>{stepLabel(o, o.status, statusLabel(o.status))}</span>
        </div>
        {o.status === 'cancelled'
          ? <p className="mt-6 rounded-2xl bg-danger-tint p-4 text-sm text-danger">This {o.type === 'accessory' ? 'order' : 'booking'} was cancelled{o.cancelReason ? ` (${o.cancelReason.toLowerCase()})` : ''}.</p>
          : <div className="mt-8"><Timeline o={o} /></div>}
      </section>

      {o.status === 'new' && (
        <section className="rounded-xl border border-line bg-success-tint p-5">
          <h2 className="text-lg font-bold text-success">Thank you for your {o.type === 'accessory' ? 'order' : 'booking'}!</h2>
          <p className="mt-1 text-sm text-body">Your tracking number is <b>{o.id}</b>. {o.type === 'accessory' ? 'We will confirm your order and the delivery time shortly.' : 'We will confirm the time and price shortly.'}</p>
        </section>
      )}

      {o.status === 'completed' && o.receipt && (
        <section className="rounded-xl border border-line bg-success-tint p-5">
          <h2 className="text-lg font-bold text-success">Thank you!</h2>
          <p className="mt-1 whitespace-pre-line break-words text-sm text-body">{o.receipt.thankYou || thankYouNote(o)}</p>
          <dl className="mt-4 grid gap-3 rounded-lg bg-white p-4 text-sm sm:grid-cols-3">
            <div><dt className="text-muted">Final price</dt><dd className="font-bold">{o.price != null ? `£${Number(o.price).toFixed(2)}` : '—'}</dd>{o.receipt.discount > 0 && <dd className="text-xs text-success">Includes £{Number(o.receipt.discount).toFixed(2)} discount</dd>}</div>
            <div><dt className="text-muted">Payment</dt><dd className="font-bold">{PAYMENT_NAMES[o.receipt.payment] || '—'}</dd></div>
            <div><dt className="text-muted">Warranty</dt><dd className="font-bold">{until ? `Until ${formatDate(until, { year: true })}` : 'None'}</dd></div>
          </dl>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
            <Link to={`/receipt/${o.id}`} className="font-semibold text-accent underline">View or download receipt {o.receipt.number}</Link>
            {underWarranty && <Button variant="secondary" onClick={() => setModal('warranty')} className="!h-10 !text-sm">Problem again? Claim warranty</Button>}
          </div>
        </section>
      )}

      {o.status === 'completed' && <OrderReview order={o} jump={toReview} />}

      {o.quote?.status === 'pending' && (
        <section className="rounded-xl border-2 border-warning-line bg-warning-tint p-5">
          <h2 className="text-lg font-bold">New price for your repair: £{Number(o.quote.amount).toFixed(2)}</h2>
          {o.quote.note && <p className="mt-1 text-sm text-body">{o.quote.note}</p>}
          <p className="mt-1 text-xs text-muted">Nothing extra is done until you approve.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={async () => { if ((await answerQuote(o, true)).ok) toast('Thanks, the new price is approved.') }} className="!h-10 !text-sm">Approve £{Number(o.quote.amount).toFixed(2)}</Button>
            <button type="button" onClick={async () => { if ((await answerQuote(o, false)).ok) toast('Quote declined. We will be in touch.', { tone: 'info' }) }} className="h-10 rounded-lg px-4 text-sm font-semibold text-danger hover:bg-danger-tint">Decline</button>
          </div>
        </section>
      )}

      {o.status === 'on-the-way' && (
        <p className="flex items-center gap-2 rounded-xl border border-line bg-white p-5 text-lg font-bold">
          <span className="size-2.5 animate-pulse rounded-full bg-success" aria-hidden="true" /> {o.type === 'accessory' ? `Your order is out for delivery${stepAt(o, 'on-the-way') ? ` (left at ${formatDateTime(stepAt(o, 'on-the-way'))})` : ''}` : 'Your technician is on the way'}
        </p>
      )}

      <div className="grid gap-5 md:grid-cols-[1fr_300px]">
        <section className="rounded-xl border border-line bg-white p-5">
          <h2 className="text-lg font-bold">{o.type === 'accessory' ? 'Delivery' : 'Your visit'}</h2>
          <dl className="mt-3 space-y-2.5 text-sm">
            <div className="flex gap-3"><CalendarDays size={17} className="mt-0.5 shrink-0 text-accent" /><div><dt className="sr-only">When</dt><dd className="font-semibold">{o.type === 'accessory' ? deliveryWhen(o) : o.slot?.date ? `${formatDate(o.slot.date, { year: true })}, ${o.slot.time || ''}` : 'We will call you to arrange a time'}</dd></div></div>
            <div className="flex gap-3"><MapPin size={17} className="mt-0.5 shrink-0 text-accent" /><div><dt className="sr-only">Address</dt><dd className="font-semibold">{[o.customer?.address, o.customer?.postcode].filter(Boolean).join(', ') || '—'}</dd>{o.notes && <dd className="text-xs text-muted">Access notes: {o.notes}</dd>}</div></div>
            <div className="flex gap-3"><Wallet size={17} className="mt-0.5 shrink-0 text-accent" /><div><dt className="sr-only">Price</dt><dd className="font-semibold">{o.price != null ? `£${Number(o.price).toFixed(2)}` : orderPriceLabel(o) === '—' ? (o.type === 'accessory' ? 'We will confirm the price with you' : 'Confirmed with you before we start') : orderPriceLabel(o)}</dd>{o.price == null && o.type !== 'accessory' && <dd className="text-xs text-muted">Final price agreed before any work starts.</dd>}</div></div>
          </dl>
          {customerCanChange(o) && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setModal('move')} className="!h-10 !text-sm">Change the time</Button>
              <button type="button" onClick={() => setModal('cancel')} className="h-10 rounded-lg px-4 text-sm font-semibold text-danger hover:bg-danger-tint">Cancel booking</button>
            </div>
          )}
        </section>
        <section className="rounded-xl border border-line bg-white p-5">
          <h2 className="text-lg font-bold">{o.type === 'accessory' ? 'Need help?' : 'Your technician'}</h2>
          <div className="mt-3 flex items-center gap-3">
            <Avatar name={BUSINESS.techName} photo={BUSINESS.techPhoto} size="md" />
            <div><p className="font-semibold">{BUSINESS.techName}</p><p className="text-xs text-muted">FixZeno, Manchester</p></div>
          </div>
          <div className="mt-4 flex gap-2 *:flex-1">
            {!SITE.phone && !wa && <Link to="/contact" className="inline-flex h-10 items-center justify-center rounded-lg border border-field text-sm font-semibold hover:border-accent hover:text-accent">Contact us</Link>}
            {SITE.phone && <a href={SITE.phoneLink} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-field text-sm font-semibold hover:border-accent hover:text-accent"><Phone size={14} /> Call</a>}
            {wa && <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-field text-sm font-semibold hover:border-whatsapp hover:text-whatsapp"><MessageCircle size={14} /> WhatsApp</a>}
          </div>
        </section>
      </div>

      {o.type === 'repair' && (
        <section id="messages" className="scroll-mt-24 rounded-xl border border-line bg-white p-5">
          <h2 className="mb-3 text-lg font-bold">Messages</h2>
          <OrderChat order={o} side="customer" />
        </section>
      )}

      {modal === 'move' && <RescheduleModal order={o} onClose={() => setModal(null)} />}
      {modal === 'cancel' && <CancelOrderModal order={o} onClose={() => setModal(null)} />}
      {modal === 'warranty' && <WarrantyModal order={o} onClose={() => setModal(null)} />}
    </div>
  )
}

// Orders made or opened on this device: one tap to track, nothing to type
function MyOrders({ list }) {
  return (
    <section className="mt-8 rounded-xl border border-line bg-white p-6" aria-label="Your orders on this device">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Your orders on this device</h2>
        <button type="button" onClick={forgetMyOrders} className="text-sm font-semibold text-muted hover:text-danger">Remove from this device</button>
      </div>
      <ul className="mt-3 space-y-2">
        {list.map((o) => (
          <li key={o.id}>
            <Link to={`/track/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line px-4 py-3 transition-colors hover:border-accent">
              <span>
                <span className="block text-[15px] font-bold">{o.type === 'accessory' ? 'Accessories order' : deviceLabel(o.device?.brand, o.device?.model)}</span>
                <span className="block text-xs text-muted">{o.id}{o.slot?.date ? ` · ${formatDate(o.slot.date)}, ${o.slot.time || ''}` : ''}</span>
              </span>
              <span className="rounded-lg bg-tint px-3 py-1 text-xs font-semibold text-accent">{statusLabel(o.status)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/*
  /track: orders made on this device are listed straight away. On another device, enter the
  booking reference. No account needed.
*/
export default function Track() {
  const { ref: routeRef } = useParams()
  // A customer's own order page must never appear in search results
  useDocumentTitle('Track Your Repair — FixZeno', 'See the status of your repair and where your technician is.', { hidden: Boolean(routeRef) })
  const [params] = useSearchParams()
  const mine = useMyOrders()
  const clean = (v) => String(v || '').replace(/\s+/g, '').toUpperCase()
  const wanted = clean(routeRef || params.get('ref'))
  const [ref, setRef] = useState(wanted)
  const [found, setFound] = useState(null) // the reference typed in the form
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { setFound(null); setError(''); if (wanted) setRef(wanted) }, [wanted])

  // Which order to show: typed in the form, or in the link (/track/FP-XXXXXX)
  const saved = mine.some((o) => o.id === wanted)
  const active = found || (wanted ? { id: wanted } : null)
  const { data, loading, error: loadError } = useTrackedOrder(active?.id)
  const order = data?.order

  // Opened successfully: remember it on this device
  const openedId = order?.id
  useEffect(() => {
    if (openedId && active) rememberOrder(openedId)
  }, [openedId]) // eslint-disable-line react-hooks/exhaustive-deps -- once per opened order
  const gone = loadError?.status === 404 && saved ? wanted : ''
  useEffect(() => { if (gone) forgetOrder(gone) }, [gone])

  const { list, failed } = useOrderList(order || active ? [] : mine)

  const submit = async (e) => {
    e.preventDefault()
    if (!clean(ref)) { setError('Enter your booking reference.'); return }
    setBusy(true)
    setError('')
    try {
      const result = await lookupOrder(clean(ref))
      rememberOrder(result.order.id)
      setFound({ id: result.order.id })
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }
  const problem = error || loadError?.message

  return (
    <div className="mx-auto max-w-[900px] px-6 pb-12 pt-10 md:pb-16 lg:pt-[60px]">
      <h1 className={`${H1} ${order ? '' : 'text-center'}`}>{order?.type === 'accessory' ? 'Where is my order?' : 'Where is my repair?'}</h1>
      {loading && <p className="mt-8 text-muted" role="status">Loading your order…</p>}
      {!order && !loading && (
        <>
          {list.length > 0 && <MyOrders list={list} />}
          {failed && <p role="alert" className="mt-4 text-sm font-semibold text-danger">We couldn’t load your orders just now. Please try again in a moment.</p>}
          <p className="mx-auto mt-4 max-w-[560px] text-center text-[17px] leading-relaxed text-muted">Enter your booking reference (like FP-AB12CD). It is in your confirmation message. No account needed.</p>
          <form onSubmit={submit} className="mt-8 grid gap-4 rounded-xl border border-line bg-white p-6 sm:grid-cols-[1fr_auto] sm:items-end">
            <Field label="Booking reference" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="FP-XXXXXX" />
            <Button type="submit" variant="dark" disabled={busy}><Truck size={16} strokeWidth={2} /> {busy ? 'Checking…' : 'Track'}</Button>
          </form>
          {problem && <p role="alert" className="mt-4 rounded-2xl bg-white p-5 text-[15px] text-body">{problem} Or <a href={SITE.whatsapp || '/contact'} className="font-semibold text-accent underline">message us</a>.</p>}
        </>
      )}
      {order && (
        <>
          {mine.length > 1 && <Link to="/track" onClick={() => setFound(null)} className="mt-4 inline-block text-sm font-semibold text-accent hover:underline">See your other orders</Link>}
          <OrderView key={order.id} o={order} toReview={params.get('review') === '1'} />
        </>
      )}
    </div>
  )
}
