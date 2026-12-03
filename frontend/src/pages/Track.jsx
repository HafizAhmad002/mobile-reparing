import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { CalendarDays, Check, MapPin, MessageCircle, Phone, Search, Wallet } from 'lucide-react'
import Button from '../components/ui/Button'
import Field from '../components/ui/Field'
import Avatar from '../components/ui/Avatar'
import { toast } from '../components/ui/Toast'
import OrderChat from '../components/OrderChat'
import { RescheduleModal, CancelOrderModal, WarrantyModal } from '../components/CustomerOrderActions'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { STATUSES, forgetMyOrders, forgetOrder, lastFour, rememberOrder, statusLabel, useMyOrders } from '../lib/store'
import { lookupOrder, useOrderList, useTrackedOrder } from '../lib/tracking'
import { FLOW, answerQuote, customerCanChange, distanceKm, etaMinutes, warrantyUntil } from '../lib/orders'
import { deviceLabel, formatDate, formatDateTime, orderPriceLabel, timeAgo } from '../lib/format'
import { BUSINESS } from '../data/business'
import { SITE } from '../data/site'
import { H1 } from '../components/sections/home/HomeHeading'

const TrackMap = lazy(() => import('../components/TrackMap'))
const label = (id) => STATUSES.find((s) => s.id === id)?.label || id

// Steps with the time each one happened
function Timeline({ o }) {
  const reduce = useReducedMotion()
  const idx = FLOW.indexOf(o.status)
  const when = (s) => (s === 'new' ? o.createdAt : [...(o.statusHistory || [])].reverse().find((h) => h.to === s)?.at)
  const pct = idx <= 0 ? 0 : (idx / (FLOW.length - 1)) * 100
  return (
    <div className="relative">
      <div className="absolute left-[17px] top-4 bottom-4 w-0.5 bg-line sm:left-4 sm:right-4 sm:top-[17px] sm:bottom-auto sm:h-0.5 sm:w-auto" aria-hidden="true" />
      {/* Progress line (desktop): grows when the status moves on */}
      <motion.div className="absolute left-4 top-[17px] hidden h-0.5 bg-accent sm:block" aria-hidden="true"
        initial={false} animate={{ width: `calc(${pct}% * 0.8)` }} transition={{ duration: reduce ? 0 : 0.6 }} />
      <ol className="relative grid gap-4 sm:grid-cols-5">
        {FLOW.map((s, i) => {
          const done = i <= idx
          const current = i === idx
          return (
            <li key={s} className="flex items-center gap-3 sm:block sm:text-center">
              <span className={`relative grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold sm:mx-auto ${done ? 'bg-accent text-white' : 'bg-white text-muted ring-2 ring-line'}`}>
                {current && !reduce && <span className="absolute inset-0 animate-ping rounded-full bg-accent/40" aria-hidden="true" />}
                <span className="relative">{done ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : i + 1}</span>
              </span>
              <span className="sm:mt-2 sm:block">
                <span className={`block text-sm font-bold ${done ? 'text-ink' : 'text-muted'}`}>{label(s)}</span>
                {done && when(s) && <span className="block text-xs text-muted">{formatDateTime(when(s))}</span>}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

// tech: the technician's latest position from the server (refreshed with the order)
function LiveMap({ o, tech }) {
  const stale = tech && Date.now() - new Date(tech.at).getTime() > 120000
  return (
    <section className="rounded-xl border border-line bg-white p-5">
      <h2 className="flex items-center gap-2 text-lg font-extrabold"><span className="size-2.5 animate-pulse rounded-full bg-success" aria-hidden="true" /> Your technician is on the way</h2>
      <p className="mt-1 text-sm text-muted">
        {tech && o.location ? <>About <b className="text-ink">{etaMinutes(tech, o.location)} min</b> away (approx., {distanceKm(tech, o.location).toFixed(1)} km). {stale ? `Last updated ${timeAgo(tech.at)}.` : `Updated ${timeAgo(tech.at)}.`}</> : 'The live location will show here in a moment.'}
      </p>
      {o.location && (
        <Suspense fallback={<div className="mt-4 h-[280px] animate-pulse rounded-[10px] bg-band" />}>
          <TrackMap home={o.location} tech={tech} className="mt-4 h-[280px] sm:h-[340px]" />
        </Suspense>
      )}
    </section>
  )
}

function OrderView({ o, tech }) {
  const [modal, setModal] = useState(null)
  const prev = useRef(o.status)
  // Tell the customer when the status changes while the page is open
  useEffect(() => {
    if (prev.current !== o.status) { toast(`Update: ${label(o.status)}`, { tone: 'info' }); prev.current = o.status }
  }, [o.status])
  const until = warrantyUntil(o)
  const underWarranty = o.type === 'repair' && o.status === 'completed' && until && until > new Date()
  const wa = `${SITE.whatsapp}${SITE.whatsapp.includes('?') ? '&' : '?'}text=${encodeURIComponent(`Hi, it’s about my repair ${o.id}`)}`

  return (
    <div className="mt-8 space-y-5">
      <section className="rounded-xl border border-line bg-white p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted">{o.id}</p>
            <h2 className="text-2xl font-extrabold tracking-[-0.02em]">{o.type === 'accessory' ? 'Accessories order' : deviceLabel(o.device?.brand, o.device?.model)}</h2>
          </div>
          <span className={`rounded-lg px-4 py-1.5 text-sm font-bold ${o.status === 'completed' ? 'bg-success-tint text-success' : o.status === 'cancelled' ? 'bg-[#FDECEA] text-danger' : 'bg-tint text-accent'}`}>{statusLabel(o.status)}</span>
        </div>
        {o.status === 'cancelled'
          ? <p className="mt-6 rounded-2xl bg-[#FDECEA] p-4 text-sm text-danger">This booking was cancelled{o.cancelReason ? ` (${o.cancelReason.toLowerCase()})` : ''}.</p>
          : <div className="mt-8"><Timeline o={o} /></div>}
      </section>

      {o.quote?.status === 'pending' && (
        <section className="rounded-xl border-2 border-[#F2C94C] bg-[#FFFBEF] p-5">
          <h2 className="text-lg font-extrabold">New price for your repair: £{Number(o.quote.amount).toFixed(2)}</h2>
          {o.quote.note && <p className="mt-1 text-sm text-body">{o.quote.note}</p>}
          <p className="mt-1 text-xs text-muted">Nothing extra is done until you approve.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={async () => { if ((await answerQuote(o, true)).ok) toast('Thanks, the new price is approved.') }} className="!h-10 !text-sm">Approve £{Number(o.quote.amount).toFixed(2)}</Button>
            <button type="button" onClick={async () => { if ((await answerQuote(o, false)).ok) toast('Quote declined. We will be in touch.', { tone: 'info' }) }} className="h-10 rounded-lg px-4 text-sm font-bold text-danger hover:bg-[#FDECEA]">Decline</button>
          </div>
        </section>
      )}

      {o.status === 'on-the-way' && <LiveMap o={o} tech={tech} />}

      <div className="grid gap-5 md:grid-cols-[1fr_300px]">
        <section className="rounded-xl border border-line bg-white p-5">
          <h2 className="text-lg font-extrabold">Your visit</h2>
          <dl className="mt-3 space-y-2.5 text-sm">
            <div className="flex gap-3"><CalendarDays size={17} className="mt-0.5 shrink-0 text-accent" /><div><dt className="sr-only">When</dt><dd className="font-semibold">{o.slot?.date ? `${formatDate(o.slot.date, { year: true })}, ${o.slot.time || ''}` : 'We will call you to arrange a time'}</dd></div></div>
            <div className="flex gap-3"><MapPin size={17} className="mt-0.5 shrink-0 text-accent" /><div><dt className="sr-only">Address</dt><dd className="font-semibold">{[o.customer?.address, o.customer?.postcode].filter(Boolean).join(', ') || '—'}</dd>{o.notes && <dd className="text-xs text-muted">Access notes: {o.notes}</dd>}</div></div>
            <div className="flex gap-3"><Wallet size={17} className="mt-0.5 shrink-0 text-accent" /><div><dt className="sr-only">Price</dt><dd className="font-semibold">{o.price != null ? `£${Number(o.price).toFixed(2)}` : orderPriceLabel(o) === '—' ? 'Confirmed with you before we start' : orderPriceLabel(o)}</dd>{o.price == null && <dd className="text-xs text-muted">Final price agreed before any work starts.</dd>}</div></div>
          </dl>
          {o.receipt && (
            <div className="mt-4 rounded-2xl bg-success-tint p-3.5 text-sm">
              <b className="text-success">Receipt {o.receipt.number}</b>
              {until && <p className="text-body">Warranty until {formatDate(until, { year: true })}</p>}
              <Link to={`/receipt/${o.id}?p=${lastFour(o.customer?.phone)}`} className="mt-1 inline-block font-bold text-accent underline">View or download receipt</Link>
              {BUSINESS.reviewLink && <a href={BUSINESS.reviewLink} target="_blank" rel="noreferrer" className="mt-1 block font-bold text-accent underline">Leave a review</a>}
              {underWarranty && <Button variant="secondary" onClick={() => setModal('warranty')} className="mt-3 !h-10 !text-sm">Problem again? Claim warranty</Button>}
            </div>
          )}
          {customerCanChange(o) && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setModal('move')} className="!h-10 !text-sm">Change the time</Button>
              <button type="button" onClick={() => setModal('cancel')} className="h-10 rounded-lg px-4 text-sm font-bold text-danger hover:bg-[#FDECEA]">Cancel booking</button>
            </div>
          )}
        </section>
        <section className="rounded-xl border border-line bg-white p-5">
          <h2 className="text-lg font-extrabold">Your technician</h2>
          <div className="mt-3 flex items-center gap-3">
            <Avatar name={BUSINESS.techName} photo={BUSINESS.techPhoto} size="md" />
            <div><p className="font-bold">{BUSINESS.techName}</p><p className="text-xs text-muted">FixPoint, Manchester</p></div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <a href={SITE.phoneLink} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-field text-sm font-bold hover:border-accent hover:text-accent"><Phone size={14} /> Call</a>
            <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-field text-sm font-bold hover:border-whatsapp hover:text-whatsapp"><MessageCircle size={14} /> WhatsApp</a>
          </div>
        </section>
      </div>

      {o.type === 'repair' && (
        <section id="messages" className="scroll-mt-24 rounded-xl border border-line bg-white p-5">
          <h2 className="mb-3 text-lg font-extrabold">Messages</h2>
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
        <h2 className="text-lg font-extrabold">Your orders on this device</h2>
        <button type="button" onClick={forgetMyOrders} className="text-sm font-bold text-muted hover:text-danger">Remove from this device</button>
      </div>
      <ul className="mt-3 space-y-2">
        {list.map((o) => (
          <li key={o.id}>
            <Link to={`/track/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line px-4 py-3 transition-colors hover:border-accent">
              <span>
                <span className="block text-[15px] font-extrabold">{o.type === 'accessory' ? 'Accessories order' : deviceLabel(o.device?.brand, o.device?.model)}</span>
                <span className="block text-xs text-muted">{o.id}{o.slot?.date ? ` · ${formatDate(o.slot.date)}, ${o.slot.time || ''}` : ''}</span>
              </span>
              <span className="rounded-lg bg-tint px-3 py-1 text-xs font-bold text-accent">{statusLabel(o.status)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/*
  /track: orders made on this device are listed straight away. On another device, enter the
  reference and the last 4 digits of the phone number used to book. No account needed.
*/
export default function Track() {
  useDocumentTitle('Track Your Repair — FixPoint', 'See the status of your repair and where your technician is.')
  const { ref: routeRef } = useParams()
  const [params] = useSearchParams()
  const mine = useMyOrders()
  const clean = (v) => String(v || '').replace(/\s+/g, '').toUpperCase()
  const wanted = clean(routeRef || params.get('ref'))
  const linkDigits = params.get('p') || ''
  const [ref, setRef] = useState(wanted)
  const [digits, setDigits] = useState(linkDigits)
  const [found, setFound] = useState(null) // { id, phone } typed in the form
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { setFound(null); setError(''); if (wanted) setRef(wanted) }, [wanted])

  // Which order to show: typed in the form, remembered on this device, or in the link
  const saved = mine.find((o) => o.id === wanted)?.phone
  const phone = saved || (linkDigits.length >= 4 ? linkDigits : '')
  const active = found || (wanted && phone ? { id: wanted, phone } : null)
  const { data, loading, error: loadError } = useTrackedOrder(active?.id, active?.phone)
  const order = data?.order

  // Opened successfully: remember it on this device
  const openedId = order?.id
  useEffect(() => {
    if (openedId && active) rememberOrder(openedId, active.phone)
  }, [openedId]) // eslint-disable-line react-hooks/exhaustive-deps -- once per opened order
  const gone = loadError?.status === 404 && saved ? wanted : ''
  useEffect(() => { if (gone) forgetOrder(gone) }, [gone])

  const { list, failed } = useOrderList(order || active ? [] : mine)

  const submit = async (e) => {
    e.preventDefault()
    const four = digits.replace(/\D/g, '').slice(-4)
    if (!clean(ref) || four.length !== 4) { setError('Enter your booking reference and the last 4 digits of your phone number.'); return }
    setBusy(true)
    setError('')
    try {
      const result = await lookupOrder(clean(ref), four)
      rememberOrder(result.order.id, four)
      setFound({ id: result.order.id, phone: four })
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }
  const problem = error || loadError?.message

  return (
    <div className="mx-auto max-w-[900px] px-6 pb-12 pt-10 md:pb-16 lg:pt-[60px]">
      <h1 className={`${H1} ${order ? '' : 'text-center'}`}>Where is my repair?</h1>
      {loading && <p className="mt-8 text-muted" role="status">Loading your order…</p>}
      {!order && !loading && (
        <>
          {list.length > 0 && <MyOrders list={list} />}
          {failed && <p role="alert" className="mt-4 text-sm font-semibold text-danger">We couldn’t load your orders just now. Please try again in a moment.</p>}
          <p className="mx-auto mt-4 max-w-[560px] text-center text-[17px] leading-relaxed text-muted">Enter your booking reference (like FP-AB12CD) and the last 4 digits of the phone number you booked with. No account needed.</p>
          <form onSubmit={submit} className="mt-8 grid gap-4 rounded-xl border border-line bg-white p-6 sm:grid-cols-[1fr_180px_auto] sm:items-end">
            <Field label="Booking reference" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="FP-XXXXXX" />
            <Field label="Last 4 digits of phone" inputMode="numeric" maxLength={4} value={digits} onChange={(e) => setDigits(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="0123" />
            <Button type="submit" variant="dark" disabled={busy}><Search size={16} strokeWidth={2} /> {busy ? 'Checking…' : 'Track'}</Button>
          </form>
          {problem && <p role="alert" className="mt-4 rounded-2xl bg-white p-5 text-[15px] text-body">{problem} Or <a href={SITE.whatsapp} className="font-bold text-accent underline">message us</a>.</p>}
        </>
      )}
      {order && (
        <>
          {mine.length > 1 && <Link to="/track" onClick={() => setFound(null)} className="mt-4 inline-block text-sm font-bold text-accent hover:underline">See your other orders</Link>}
          <OrderView key={order.id} o={order} tech={data.technician} />
        </>
      )}
    </div>
  )
}
