import { useEffect, useState } from 'react'
import Modal from './ui/Modal'
import Button from './ui/Button'
import Select from './ui/Select'
import Field from './ui/Field'
import DatePicker, { todayISO } from './ui/DatePicker'
import { toast } from './ui/Toast'
import { rememberOrder } from '../lib/store'
import { api } from '../lib/api'
import { claimWarranty, customerCancel, customerReschedule } from '../lib/orders'
import { isWorkDay, timeOffOn } from '../lib/schedule'
import { lastBookableDay } from '../lib/format'

// Customer moves their visit to another free time (same rules as booking)
export function RescheduleModal({ order: o, onClose }) {
  const [date, setDate] = useState('')
  const [start, setStart] = useState(null)
  // Free times from the server (the visit's own time counts as free)
  const [times, setTimes] = useState({ date: '', slots: [], error: '' })
  useEffect(() => {
    if (!date) return
    let live = true
    api(`/orders/${o.id}/availability?date=${date}`, { phone: o.customer.phone })
      .then((r) => live && setTimes({ date, slots: r.slots, error: '' }))
      .catch((e) => live && setTimes({ date, slots: [], error: e.message }))
    return () => { live = false }
  }, [date, o.id, o.customer.phone])
  const loading = date !== times.date
  const slots = loading ? [] : times.slots
  const chosen = slots.find((s) => s.start === start)
  const [busy, setBusy] = useState(false)
  const save = async () => {
    if (!chosen || busy) return
    setBusy(true)
    const r = await customerReschedule(o, { date, start: chosen.start })
    setBusy(false)
    if (!r.ok) return
    toast('Your visit has been moved. We have been told.')
    onClose()
  }
  return (
    <Modal open onClose={onClose} title="Change the time" text="Pick a new day and time. You can change it until 2 hours before the visit." width={540}>
      <div className="space-y-4">
        <DatePicker label="New day" min={todayISO()} max={lastBookableDay()} value={date} onChange={(v) => { setDate(v); setStart(null) }}
          isDisabled={(iso) => (!isWorkDay(iso) ? 'closed' : timeOffOn(iso) ? 'not available' : false)} />
        {date && (
          <div>
            <p className="text-[13px] font-bold text-body">Arrival time</p>
            {!slots.length ? <p className="mt-2 text-sm text-muted">{loading ? 'Checking the free times…' : times.error || 'No free times that day. Try another day.'}</p> : (
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {slots.map((s) => (
                  <button key={s.start} type="button" aria-pressed={start === s.start} onClick={() => setStart(s.start)}
                    className={`h-11 rounded-xl border text-sm font-bold transition-colors ${start === s.start ? 'border-accent bg-accent text-white' : 'border-field hover:border-accent'}`}>{s.label}</button>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>Keep my time</Button>
          <Button onClick={save} disabled={!chosen || busy}>Move my visit</Button>
        </div>
      </div>
    </Modal>
  )
}

const REASONS = ['I no longer need the repair', 'The time doesn’t suit me', 'I found another repairer', 'Other']

// Customer cancels (a reason is required)
export function CancelOrderModal({ order: o, onClose }) {
  const [reason, setReason] = useState('')
  const [other, setOther] = useState('')
  const final = reason === 'Other' ? other.trim() : reason
  const save = async () => {
    const r = await customerCancel(o, final)
    if (!r.ok) return
    toast('Your booking has been cancelled.', { tone: 'info' })
    onClose()
  }
  return (
    <Modal open onClose={onClose} title="Cancel your booking?" width={480}>
      <div className="space-y-4">
        <Select label="Why are you cancelling?" placeholder="Choose a reason" value={reason} onChange={setReason} options={REASONS.map((r) => ({ value: r, label: r }))} />
        {reason === 'Other' && <Field label="Tell us more" value={other} onChange={(e) => setOther(e.target.value)} />}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>Keep my booking</Button>
          <Button onClick={save} disabled={!final} className="!bg-danger hover:!bg-[#8f1c13]">Cancel booking</Button>
        </div>
      </div>
    </Modal>
  )
}

// Free follow-up visit for a repair still under warranty
export function WarrantyModal({ order: o, onClose }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async () => {
    if (busy) return
    setBusy(true)
    const r = await claimWarranty(o, text)
    setBusy(false)
    if (!r.ok) return
    const claim = r.order
    rememberOrder(claim.id, claim.customer.phone)
    toast(`Warranty claim sent (${claim.id}). We will call you to arrange a visit.`)
    onClose()
  }
  return (
    <Modal open onClose={onClose} title="Claim warranty" width={480}>
      <div className="space-y-4">
        <p className="text-sm text-muted">Repair {o.id}. Tell us what is wrong. If the fault is covered, there is no charge.</p>
        <Field as="textarea" rows={4} label="What is happening?" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. The new screen has stopped responding at the top" />
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button onClick={send} disabled={busy || text.trim().length < 5}>Send claim</Button>
        </div>
      </div>
    </Modal>
  )
}
