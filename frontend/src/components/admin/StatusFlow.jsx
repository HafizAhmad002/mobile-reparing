import { useMemo, useState } from 'react'
import { Check, MessageCircle, Undo2, X } from 'lucide-react'
import Button from '../ui/Button'
import Modal from '../ui/Modal'
import Select from '../ui/Select'
import Field from '../ui/Field'
import DatePicker, { todayISO } from '../ui/DatePicker'
import { toast } from '../ui/Toast'
import { STATUSES, getOrders, updateOrder } from '../../lib/store'
import { BUSINESS } from '../../data/business'
import { SCHEDULE } from '../../data/schedule'
import { CANCEL_REASONS, MESSAGES, flowFor, PAYMENT_NAMES, UNDO_MIN, canCancel, canUndo, changeStatus, nextStatus, reviewRequestText, thankYouNote, undoStatus, whatsappLink } from '../../lib/orders'
import { freeSlots, isWorkDay, timeLabel, timeOffOn, toHHMM, toMin } from '../../lib/schedule'
import { formatDate, formatDateTime, lastBookableDay } from '../../lib/format'

const label = (id) => STATUSES.find((s) => s.id === id)?.label || id
// The four buttons, in order. Only the next one can be pressed.
const STEPS = [['confirmed', 'Confirm', 'Confirmed'], ['on-the-way', 'On the way', 'On the way'], ['repairing', 'Repairing', 'Repairing'], ['completed', 'Complete', 'Completed']]
// Accessory orders are delivered: no repair step
const DELIVERY_STEPS = [['confirmed', 'Confirm', 'Confirmed'], ['on-the-way', 'Out for delivery', 'Out for delivery'], ['completed', 'Delivered', 'Delivered']]
// The same for the thank-you sent when a job is completed
const DONE_NOTE = {
  sent: ['The thank-you has been emailed.', 'success'],
  failed: ['The email could not be sent, so message the customer yourself.', 'error'],
  off: ['Emails are switched off for now, so message the customer yourself.', 'info'],
  none: ['This customer has no email.', 'info'],
}
// What happened to the confirmation email (from the server)
const EMAIL_NOTE = {
  sent: ['Confirmed. The customer has been emailed.', 'success'],
  failed: ['Confirmed, but the email could not be sent. Tell the customer yourself.', 'error'],
  off: ['Confirmed. Emails are switched off for now, so tell the customer yourself.', 'info'],
  none: ['Confirmed. This customer has no email, so tell them yourself.', 'info'],
}
// What happened to the "out for delivery" email (accessory orders)
const SENT_NOTE = {
  sent: ['The customer has been emailed.', 'success'],
  failed: ['The email could not be sent, so tell the customer yourself.', 'error'],
  off: ['Emails are switched off for now.', 'info'],
  none: ['This customer has no email.', 'info'],
}
const pounds = (n) => `£${Number(n).toFixed(2)}`
const PAYMENTS = Object.entries(PAYMENT_NAMES).map(([value, label]) => ({ value, label }))

/* --------------------------------- confirm -------------------------------- */
export function ConfirmModal({ o, onClose }) {
  const claim = Boolean(o.warrantyOf)
  const [date, setDate] = useState(o.slot?.date || '')
  const [start, setStart] = useState(o.slot?.start ? toMin(o.slot.start) : null)
  const others = useMemo(() => getOrders().filter((x) => x.id !== o.id), [o.id])
  const point = o.location || SCHEDULE.BASE
  const slots = useMemo(() => (date ? freeSlots({ orders: others, date, point, now: new Date() }) : []), [others, date, point])
  // The booked time is always offered (it was free when the customer booked it)
  const options = useMemo(() => {
    const list = [...slots]
    if (o.slot?.start && date === o.slot.date && !list.some((s) => s.start === toMin(o.slot.start))) list.unshift({ start: toMin(o.slot.start), end: toMin(o.slot.end || o.slot.start) + 0, label: timeLabel(toMin(o.slot.start)), travel: o.slot.travelMin })
    return list.sort((a, b) => a.start - b.start)
  }, [slots, o.slot, date])
  const chosen = options.find((s) => s.start === start)
  const [busy, setBusy] = useState(false)

  const save = async () => {
    if (!chosen || busy) return
    setBusy(true)
    const end = chosen.start + SCHEDULE.serviceMin
    const slot = { ...o.slot, date, start: toHHMM(chosen.start), end: toHHMM(end), travelMin: chosen.travel ?? o.slot?.travelMin, time: `${timeLabel(chosen.start)} – ${timeLabel(end)}` }
    const r = await changeStatus(o, 'confirmed', { slot })
    if (!r.ok) return setBusy(false)
    const wa = whatsappLink(r.order, MESSAGES.confirmed(r.order))
    const [text, tone] = EMAIL_NOTE[r.order.emailStatus] || ['Confirmed.', 'success']
    toast(text, { tone, action: wa ? { label: 'WhatsApp', onClick: () => window.open(wa, '_blank', 'noopener') } : undefined })
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={claim ? 'Confirm the warranty visit' : o.type === 'accessory' ? 'Confirm the order and delivery time' : 'Confirm the visit'} text={claim ? 'Choose the day and time. The customer is emailed that the warranty claim is accepted and when the technician will come.' : 'Check the time, then confirm. The customer gets a confirmation email.'} width={560}>
      <div className="space-y-4">
        <DatePicker label="Day" min={todayISO()} max={lastBookableDay()} value={date} onChange={(v) => { setDate(v); setStart(null) }} isDisabled={(iso) => (!isWorkDay(iso) ? 'closed' : timeOffOn(iso) ? 'time off' : false)} />
        <div>
          <p className="text-[13px] font-semibold text-body">Arrival time</p>
          {!options.length ? <p className="mt-2 text-sm text-muted">No free times that day.</p> : (
            <div className="mt-2 flex flex-wrap gap-2">
              {options.map((s) => (
                <button key={s.start} type="button" aria-pressed={start === s.start} onClick={() => setStart(s.start)}
                  className={`h-10 rounded-xl border px-3.5 text-sm font-semibold transition-colors ${start === s.start ? 'border-accent bg-accent text-white' : 'border-field hover:border-accent'}`}>{s.label}</button>
              ))}
            </div>
          )}
        </div>
        {chosen && <p className="rounded-2xl bg-page p-3.5 text-sm text-body">Message: “{MESSAGES.confirmed({ ...o, slot: { date, time: `${timeLabel(chosen.start)} – ${timeLabel(chosen.start + SCHEDULE.serviceMin)}` } })}”</p>}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={!chosen || busy}><Check size={16} /> {o.type === 'accessory' ? 'Confirm order' : 'Confirm visit'}</Button>
        </div>
      </div>
    </Modal>
  )
}

/* -------------------------------- complete -------------------------------- */
function CompleteModal({ o, onClose }) {
  const delivery = o.type === 'accessory' // delivered, not repaired: no parts or warranty
  const [f, setF] = useState({ price: o.price ?? o.estimate?.max ?? '', discount: '', parts: '', partsCost: '', payment: 'cash', warrantyMonths: BUSINESS.warrantyMonths || 3, notes: '', thankYou: thankYouNote(o) })
  const [sendWa, setSendWa] = useState(Boolean(o.customer?.phone))
  const [error, setError] = useState('')
  const set = (patch) => setF((x) => ({ ...x, ...patch }))
  const [busy, setBusy] = useState(false)
  const price = Number(f.price) || 0
  const discount = Number(f.discount) || 0
  const pays = Math.round((price - discount) * 100) / 100
  const save = async () => {
    if (busy) return
    if (f.price === '' || price < 0) return setError('Enter the price.')
    if (discount < 0) return setError('The discount cannot be less than £0.')
    if (discount > price) return setError('The discount cannot be more than the price.')
    setBusy(true)
    // The WhatsApp tab is opened by the click itself, or the browser would block it
    const tab = sendWa ? window.open('', '_blank') : null
    // `price` sent on is what the customer pays, after the discount
    const r = await changeStatus(o, 'completed', { completion: { ...f, price: pays, discount, ...(delivery ? { parts: '', partsCost: '', warrantyMonths: 0 } : {}) } })
    if (!r.ok) { tab?.close(); setBusy(false); return setError(r.error) }
    const wa = whatsappLink(r.order, MESSAGES.completed(r.order))
    if (tab && wa) {
      tab.opener = null
      tab.location.href = wa
      updateOrder(r.order.id, { reviewRequestedAt: new Date().toISOString() })
    } else tab?.close()
    const [text, tone] = DONE_NOTE[r.order.emailStatus] || ['', 'success']
    toast(`${delivery ? 'Delivered' : 'Completed'}. Receipt ${r.order.receipt.number}. ${text}`, { tone, action: wa && !tab ? { label: 'WhatsApp', onClick: () => window.open(wa, '_blank', 'noopener') } : undefined })
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={delivery ? 'Mark as delivered' : 'Complete the repair'} text={delivery ? 'This creates a receipt and sends the customer a thank-you with the price.' : 'This creates a receipt and sends the customer a thank-you with the price, warranty and review link.'} width={560}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Price (£)" type="number" min="0" step="0.01" inputMode="decimal" value={f.price} onChange={(e) => { set({ price: e.target.value }); setError('') }} />
          <Field label="Discount (£, optional)" type="number" min="0" step="0.01" inputMode="decimal" value={f.discount} onChange={(e) => { set({ discount: e.target.value }); setError('') }} placeholder="0.00" />
          <Select label="Payment" value={f.payment} onChange={(v) => set({ payment: v })} options={PAYMENTS} />
          <p className="flex items-end pb-2 text-sm text-body" aria-live="polite">{discount > 0 && discount <= price ? <span>Customer pays <b className="text-ink">{pounds(pays)}</b> <span className="text-muted">({pounds(price)} less {pounds(discount)})</span></span> : <span className="text-muted">Customer pays <b className="text-ink">{pounds(price)}</b></span>}</p>
          {!delivery && <>
          <Field label="Parts used (optional)" value={f.parts} onChange={(e) => set({ parts: e.target.value })} placeholder="e.g. Screen, adhesive" />
          <Field label="Parts cost (£, optional)" type="number" min="0" step="0.01" value={f.partsCost} onChange={(e) => set({ partsCost: e.target.value })} />
          <Select label="Warranty" value={f.warrantyMonths} onChange={(v) => set({ warrantyMonths: v })} options={[1, 3, 6, 12].map((m) => ({ value: m, label: `${m} month${m > 1 ? 's' : ''}` }))} />
          </>}
          <Field label="Notes (optional)" value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Work done" />
        </div>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold text-body">Thank-you note</span>
          <textarea rows={3} maxLength={1000} value={f.thankYou} onChange={(e) => set({ thankYou: e.target.value })} className="w-full rounded-lg border border-field px-4 py-3 text-[15px] outline-none focus:border-accent focus:ring-2 focus:ring-accent" />
        </label>
        <div className="rounded-lg bg-page px-4 py-3 text-sm">
          <p className="text-body">{o.customer?.email ? <>Emailed to <b>{o.customer.email}</b></> : 'No email address for this customer.'}</p>
          {o.customer?.phone && (
            <label className="mt-2 flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={sendWa} onChange={(e) => setSendWa(e.target.checked)} className="size-4 accent-[var(--color-accent)]" />
              Open WhatsApp with the message ready (press Send there)
            </label>
          )}
        </div>
        {error && <p className="text-sm font-semibold text-danger">{error}</p>}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>Not yet</Button>
          <Button onClick={save} disabled={busy}><Check size={16} /> {delivery ? 'Delivered' : 'Complete'}</Button>
        </div>
      </div>
    </Modal>
  )
}

/* --------------------------------- cancel --------------------------------- */
function CancelModal({ o, onClose }) {
  const [reason, setReason] = useState('')
  const [other, setOther] = useState('')
  const final = reason === 'Other' ? other.trim() : reason
  const save = async () => {
    const r = await changeStatus(o, 'cancelled', { reason: final })
    if (!r.ok) return
    toast('Order cancelled. Please tell the customer by WhatsApp or phone.', { tone: 'info' })
    onClose()
  }
  return (
    <Modal open onClose={onClose} title="Cancel this order?" width={480}>
      <div className="space-y-4">
        <Select label="Reason" placeholder="Choose a reason" value={reason} onChange={setReason} options={CANCEL_REASONS.map((r) => ({ value: r, label: r }))} />
        {reason === 'Other' && <Field label="What happened?" value={other} onChange={(e) => setOther(e.target.value)} />}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>Keep the order</Button>
          <Button variant="destructive" onClick={save} disabled={!final}>Cancel order</Button>
        </div>
      </div>
    </Modal>
  )
}

/* ------------------------------- status flow ------------------------------- */
export default function StatusFlow({ o }) {
  const [modal, setModal] = useState(null) // 'confirm' | 'complete' | 'cancel'
  const next = nextStatus(o.status, o)
  const cancelled = o.status === 'cancelled'
  const flow = flowFor(o)
  const idx = flow.indexOf(o.status)
  const delivery = o.type === 'accessory'
  const steps = delivery ? DELIVERY_STEPS : STEPS
  const msg = MESSAGES[o.status] && o.status !== 'new' ? MESSAGES[o.status](o) : null
  const wa = msg ? whatsappLink(o, msg) : null

  const [busy, setBusy] = useState(false)

  const advance = async () => {
    // Accessory orders are not tied to the visit schedule: "Confirm" confirms straight away, any time
    if (next === 'confirmed' && !delivery) return setModal('confirm')
    if (next === 'completed') return setModal('complete')
    if (busy) return
    setBusy(true)
    const r = await changeStatus(o, next)
    setBusy(false)
    if (!r.ok) return
    if (next === 'confirmed') return toast('Order confirmed.')
    if (next === 'on-the-way' && delivery) {
      const [text, tone] = SENT_NOTE[r.order.emailStatus] || ['', 'success']
      return toast(`Out for delivery. The customer can see the time it left.${text ? ` ${text}` : ''}`, { tone })
    }
    toast(next === 'on-the-way' ? 'On the way.' : 'Repair started.')
  }

  return (
    <div>
      <ol className={`grid grid-cols-2 gap-2 ${delivery ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`} aria-label="Order progress">
        {steps.map(([id, todo, doneText], i) => {
          const done = !cancelled && flow.indexOf(id) <= idx
          const active = !cancelled && id === next
          return (
            <li key={id}>
              <button type="button" onClick={advance} disabled={!active || busy} aria-current={active ? 'step' : undefined}
                className={`flex h-14 w-full items-center justify-center gap-2 rounded-lg border text-[15px] font-bold transition-colors ${active ? 'border-accent bg-accent text-white hover:bg-accent-dark' : done ? 'border-success bg-success-tint text-success' : 'cursor-not-allowed border-line bg-page text-muted'}`}>
                {done ? <Check size={17} strokeWidth={3} aria-hidden="true" /> : <span className={`grid size-6 place-items-center rounded-full text-xs ${active ? 'bg-white text-accent' : 'bg-line'}`} aria-hidden="true">{i + 1}</span>}
                {done ? doneText : todo}
              </button>
            </li>
          )
        })}
      </ol>

      {cancelled && <p className="mt-4 rounded-lg bg-danger-tint px-4 py-3 text-sm text-danger"><b>Cancelled</b>{o.cancelReason ? ` · ${o.cancelReason}` : ''}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {canUndo(o) && <button type="button" onClick={async () => { if ((await undoStatus(o)).ok) toast('Last step undone', { tone: 'info' }) }} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-semibold hover:border-ink"><Undo2 size={13} /> Undo last step</button>}
        {canCancel(o.status) && <button type="button" onClick={() => setModal('cancel')} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-danger hover:bg-danger-tint"><X size={13} /> Cancel order</button>}
        {wa && <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-semibold hover:border-whatsapp hover:text-whatsapp"><MessageCircle size={13} /> Send update on WhatsApp</a>}
      </div>
      {canUndo(o) && <p className="mt-1 text-xs text-muted">You can undo for {UNDO_MIN} minutes after a change.</p>}

      {o.receipt && (
        <div className="mt-4 rounded-2xl bg-success-tint p-4 text-sm">
          <p className="font-bold text-success">Receipt {o.receipt.number}</p>
          {o.receipt.discount > 0 && <p className="mt-1 text-body">{pounds(o.price + o.receipt.discount)} less {pounds(o.receipt.discount)} discount = <b>{pounds(o.price)}</b></p>}
          <p className="mt-1 text-body">Paid by {PAYMENTS.find((p) => p.value === o.receipt.payment)?.label.toLowerCase()} · warranty {o.receipt.warrantyMonths} months (until {formatDate(new Date(new Date(o.receipt.issuedAt).setMonth(new Date(o.receipt.issuedAt).getMonth() + o.receipt.warrantyMonths)).toISOString(), { year: true })})</p>
          {o.receipt.parts && <p className="text-xs text-muted">Parts: {o.receipt.parts}{o.receipt.partsCost != null ? ` (£${o.receipt.partsCost})` : ''}</p>}
          {!o.review && o.customer?.phone && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <a href={whatsappLink(o, reviewRequestText(o))} target="_blank" rel="noreferrer"
                onClick={() => updateOrder(o.id, { reviewRequestedAt: new Date().toISOString() })} className="inline-flex h-8 items-center rounded-lg bg-white px-3 text-xs font-semibold text-ink hover:text-accent">Request review</a>
              {o.reviewRequestedAt && <span className="text-xs text-muted">Requested {formatDate(o.reviewRequestedAt)}</span>}
            </div>
          )}
        </div>
      )}

      {/* History */}
      {o.statusHistory?.length > 0 && (
        <ol className="mt-4 space-y-2 border-l-2 border-line pl-4">
          {[...o.statusHistory].reverse().map((h, i) => (
            <li key={i} className="relative text-xs">
              <span className="absolute -left-[21px] top-1 size-2.5 rounded-full bg-accent" aria-hidden="true" />
              <b className="text-ink">{label(h.to)}</b> <span className="text-muted">· {formatDateTime(h.at)}{h.note ? ` · ${h.note}` : ''}</span>
            </li>
          ))}
        </ol>
      )}

      {modal === 'confirm' && <ConfirmModal o={o} onClose={() => setModal(null)} />}
      {modal === 'complete' && <CompleteModal o={o} onClose={() => setModal(null)} />}
      {modal === 'cancel' && <CancelModal o={o} onClose={() => setModal(null)} />}
    </div>
  )
}
