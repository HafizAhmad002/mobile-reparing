import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Printer } from 'lucide-react'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { currentUser, isAdmin } from '../lib/auth'
import { useMyOrders } from '../lib/store'
import { api } from '../lib/api'
import { warrantyUntil } from '../lib/orders'
import { deviceLabel, formatDate, formatUkPhone } from '../lib/format'
import { issueName } from '../components/admin/shared'
import { SITE } from '../data/site'

const PAY = { cash: 'Cash', card: 'Card', bank: 'Bank transfer', unpaid: 'Not paid yet' }
const gbp = (n) => `£${Number(n).toFixed(2)}`

/*
  Printable receipt (/receipt/FP-XXXX). "Print or save as PDF" uses the browser's print window.
  Shown to the order's customer (logged in, or with ?p=<last 4 digits>) and to the admin.
*/
export default function Receipt() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const mine = useMyOrders()
  // Customers need the phone digits (from the link, or remembered here). The admin is logged in.
  const linked = params.get('p')?.length === 4 ? params.get('p') : ''
  const phone = linked || mine.find((x) => x.id === id)?.phone || ''
  const [state, setState] = useState({ loading: true, order: null, error: '' })
  useEffect(() => {
    let live = true
    const asCustomer = async () => (phone ? (await api(`/orders/${id}`, { phone })).order : null)
    const load = async () => {
      if (!isAdmin(currentUser())) return asCustomer()
      try {
        return await api(`/admin/orders/${id}`, { admin: true })
      } catch (error) {
        if (!phone) throw error
        return asCustomer()
      }
    }
    load()
      .then((order) => live && setState({ loading: false, order, error: '' }))
      .catch((error) => live && setState({ loading: false, order: null, error: error.status === 404 ? '' : error.message }))
    return () => { live = false }
  }, [id, phone])
  const o = state.order
  useDocumentTitle(`Receipt ${o?.receipt?.number || ''} — FixZeno`, 'Repair receipt', { hidden: true })

  if (!o?.receipt) {
    const text = state.loading ? 'Loading…' : state.error || 'This receipt is not available. Open it from the Track page with your booking reference and phone digits.'
    return <div className="grid min-h-screen place-items-center bg-page p-6 text-center"><p className="max-w-[360px] text-muted">{text}</p></div>
  }
  const r = o.receipt
  const until = warrantyUntil(o)
  return (
    <div className="min-h-screen bg-page px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-[720px] justify-end print:hidden">
        <button type="button" onClick={() => window.print()} className="inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-white"><Printer size={16} /> Print or save as PDF</button>
      </div>
      <article className="mx-auto max-w-[720px] rounded-xl border border-line bg-white p-8 print:rounded-none print:border-0">
        <header className="flex items-start justify-between gap-4 border-b border-line pb-6">
          <div className="flex items-center gap-3">
            <img src="/images/brand/logo.webp" alt="FixZeno" width="764" height="220" className="h-14 w-auto" />
            <div><p className="text-xs text-muted">Doorstep phone repair · Manchester</p><p className="text-xs text-muted">{SITE.address}</p></div>
          </div>
          <div className="text-right text-sm"><p className="text-lg font-bold">Receipt</p><p className="font-semibold">{r.number}</p><p className="text-muted">{formatDate(r.issuedAt, { year: true })}</p></div>
        </header>
        <section className="grid gap-6 py-6 sm:grid-cols-2 text-sm">
          <div><p className="text-sm font-semibold text-muted">Customer</p><p className="mt-1 font-semibold">{o.customer?.name}</p><p>{[o.customer?.address, o.customer?.postcode].filter(Boolean).join(', ')}</p><p>{formatUkPhone(o.customer?.phone)}</p></div>
          <div><p className="text-sm font-semibold text-muted">Booking</p><p className="mt-1 font-semibold">{o.id}</p><p>{deviceLabel(o.device?.brand, o.device?.model)}</p>{o.slot?.date && <p>Visit {formatDate(o.slot.date, { year: true })}</p>}</div>
        </section>
        <table className="w-full text-left text-sm">
          <thead><tr className="border-y border-line text-sm font-semibold text-muted"><th className="py-2.5">Work done</th><th className="py-2.5 text-right">Amount</th></tr></thead>
          <tbody>
            <tr className="border-b border-line"><td className="py-3"><p className="font-semibold">{(o.issues || []).map(issueName).join(', ') || 'Repair'}</p>{r.parts && <p className="text-xs text-muted">Parts: {r.parts}</p>}{r.notes && <p className="text-xs text-muted">{r.notes}</p>}</td><td className="py-3 text-right font-semibold">{gbp(o.price + (r.discount || 0))}</td></tr>
            {r.discount > 0 && <tr className="border-b border-line"><td className="py-3 font-semibold">Discount</td><td className="py-3 text-right font-semibold text-success">-{gbp(r.discount)}</td></tr>}
          </tbody>
          <tfoot><tr><td className="pt-4 text-base font-bold">Total</td><td className="pt-4 text-right text-base font-bold">{gbp(o.price)}</td></tr></tfoot>
        </table>
        <section className="mt-6 grid gap-2 rounded-2xl bg-page p-4 text-sm sm:grid-cols-2">
          <p><span className="text-muted">Payment:</span> <b>{PAY[r.payment] || r.payment}</b></p>
          <p><span className="text-muted">Warranty:</span> <b>{r.warrantyMonths} months{until ? `, until ${formatDate(until, { year: true })}` : ''}</b></p>
        </section>
        <p className="mt-6 text-xs text-muted">Thank you for choosing FixZeno. Questions about this repair? {SITE.phone ? `Call or message us on ${SITE.phone}.` : 'Contact us through our website.'} The warranty covers the part fitted and the work, not new damage.</p>
      </article>
    </div>
  )
}
