import { useEffect, useState } from 'react'
import { H2 } from './HomeHeading'
import Button from '../../ui/Button'
import Rating from '../../ui/Rating'
import { api } from '../../../lib/api'
import { formatDate } from '../../../lib/format'
import { BUSINESS } from '../../../data/business'
import { useSettings } from '../../../lib/settings'

// Only real reviews: customers leave them from their own completed order (nothing invented)
export default function Reviews() {
  useSettings() // the Google review link is set in Admin → Settings
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    setFailed(false)
    api('/reviews').then(setData, () => setFailed(true))
  }, [attempt])
  const list = data?.reviews?.slice(0, 6) || []
  const google = BUSINESS.reviewLink && (
    <Button href={BUSINESS.reviewLink} target="_blank" rel="noreferrer" variant="secondary" className="shrink-0">Read our Google reviews</Button>
  )

  return (
    <section className="band-y bg-[#F7F4F0]">
     <div className="wrap">
      <h2 className={H2}>What customers say</h2>
      {failed ? (
        <div role="alert" className="mt-5 flex flex-col items-start gap-4 rounded-xl border border-line bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[15px] text-body">We couldn’t load the reviews just now.</p>
          <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
        </div>
      ) : !data ? (
        <p className="mt-5 text-[15px] text-muted" role="status">Loading reviews…</p>
      ) : list.length === 0 ? (
        <div className="mt-5 flex flex-col items-start justify-between gap-4 rounded-xl border border-line bg-white p-6 sm:flex-row sm:items-center">
          <p className="text-[15px] leading-relaxed text-body"><strong className="font-semibold text-ink">No reviews yet.</strong> Be the first to book a repair and share your experience with us.</p>
          {google}
        </div>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[15px] font-semibold">
              <Rating value={data.average} /> {data.average} out of 5 · {data.count} review{data.count > 1 ? 's' : ''}
            </p>
            {google}
          </div>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {list.map((r, i) => (
              <li key={i} className="flex flex-col rounded-xl border border-line bg-white p-6">
                <Rating value={r.rating} />
                {r.text && <p className="mt-3 break-words text-[15px] leading-relaxed text-body">“{r.text}”</p>}
                <p className="mt-auto pt-4 text-sm font-semibold">{r.name}</p>
                <p className="text-xs text-muted">{[r.device, formatDate(r.at, { year: true })].filter(Boolean).join(' · ')}</p>
              </li>
            ))}
          </ul>
        </>
      )}
     </div>
    </section>
  )
}
