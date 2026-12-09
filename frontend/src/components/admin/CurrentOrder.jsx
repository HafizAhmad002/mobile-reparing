import OrderPage from './OrderPage'
import { formatDate } from '../../lib/format'

const FIRST = { repairing: 0, 'on-the-way': 1 }
const when = (o) => (o.slot?.date ? `${o.slot.date} ${o.slot.start || ''}` : '9999')

// Open repairs in the order they should be done: the one being worked on, then by visit time
export const openJobs = (orders) => orders
  .filter((o) => o.type === 'repair' && !['completed', 'cancelled'].includes(o.status))
  .sort((a, b) => (FIRST[a.status] ?? 2) - (FIRST[b.status] ?? 2) || when(a).localeCompare(when(b)))

// The job to do now. When it is completed (or cancelled) the next one takes its place.
export default function CurrentOrder({ orders, onOpen, onViewDay }) {
  const [current, ...next] = openJobs(orders)
  if (!current) return <p className="rounded-xl border border-line bg-white p-10 text-center text-muted">No open orders. New bookings will appear here.</p>

  return (
    <div className="space-y-4">
      {next.length > 0 && (
        <section className="rounded-xl border border-line bg-white p-3" aria-label="Next orders">
          <p className="px-1 text-sm font-semibold text-muted">Next ({next.length})</p>
          <ul className="mt-2 flex gap-2 overflow-x-auto [scrollbar-width:thin]">
            {next.slice(0, 8).map((o) => (
              <li key={o.id} className="shrink-0">
                <button type="button" onClick={() => onOpen(o.id)} className="rounded-lg border border-line px-3.5 py-2 text-left transition-colors hover:border-accent">
                  <span className="block text-sm font-semibold">{o.customer?.name}</span>
                  <span className="block text-xs text-muted">{o.slot?.date ? `${formatDate(o.slot.date)} · ${o.slot.time || ''}` : 'No time yet'}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <OrderPage key={current.id} order={current} onViewDay={onViewDay} />
    </div>
  )
}
