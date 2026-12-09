import { useEffect, useRef, useState } from 'react'
import Button from './ui/Button'
import Rating from './ui/Rating'
import { toast } from './ui/Toast'
import { addReview } from '../lib/orders'
import { BUSINESS } from '../data/business'

// The review box on a completed order. `jump` scrolls to it (the review link in our messages).
export default function OrderReview({ order: o, jump }) {
  const [rating, setRating] = useState(0)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef(null)
  useEffect(() => { if (jump) box.current?.scrollIntoView({ block: 'center' }) }, [jump])

  const send = async (e) => {
    e.preventDefault()
    if (busy) return
    if (!rating) return setError('Choose how many stars.')
    setBusy(true)
    const r = await addReview(o, rating, text)
    setBusy(false)
    if (r.ok) toast('Thank you for your review!')
  }
  const google = BUSINESS.reviewLink && <a href={BUSINESS.reviewLink} target="_blank" rel="noreferrer" className="text-sm font-semibold text-accent underline">Review us on Google too</a>

  return (
    <section ref={box} className="rounded-xl border border-line bg-white p-5">
      {o.review ? (
        <>
          <h2 className="text-lg font-bold">Thank you for your review</h2>
          <div className="mt-2"><Rating value={o.review.rating} /></div>
          {o.review.text && <p className="mt-2 text-sm text-body">“{o.review.text}”</p>}
          {google && <p className="mt-3">{google}</p>}
        </>
      ) : (
        <form onSubmit={send} noValidate>
          <h2 className="text-lg font-bold">How did we do?</h2>
          <p className="mt-1 text-sm text-muted">Your first name and review are shown on our website.</p>
          <div className="-ml-2 mt-2"><Rating value={rating} onChange={(n) => { setRating(n); setError('') }} /></div>
          <textarea aria-label="Your review (optional)" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Tell others about your repair (optional)" className="mt-2 w-full rounded-lg border border-field px-4 py-3 text-[15px] outline-none focus:border-accent focus:ring-2 focus:ring-accent" />
          {error && <p role="alert" className="mt-1 text-sm font-semibold text-danger">{error}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <Button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send review'}</Button>
            {google}
          </div>
        </form>
      )}
    </section>
  )
}
