import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, X } from 'lucide-react'
import { lookupPostcode } from '../lib/geo'
import { districtOf, serviceStatus } from '../lib/areaCheck'
import { isUkPostcode, normalisePostcode } from '../lib/format'

// "Do we come to you?" Postcode first: answers yes / no before the customer fills anything else.
export default function PostcodeCheck({ id = 'postcode-check', placeholder = 'Your postcode', className = '' }) {
  const [pc, setPc] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null) // { ok, postcode, district, place? } | { error }

  const check = async (e) => {
    e.preventDefault()
    if (!isUkPostcode(pc)) return setResult({ error: 'Please enter a full UK postcode, e.g. M14 5RX.' })
    setBusy(true)
    const r = await lookupPostcode(pc)
    setBusy(false)
    if (r.status === 'notfound') return setResult({ error: 'We could not find that postcode. Please check it.' })
    const postcode = r.postcode || normalisePostcode(pc)
    const point = r.status === 'ok' ? { lat: r.lat, lon: r.lon } : null
    const ok = serviceStatus({ point, postcode }) === 'in'
    setResult({ ok, postcode, district: districtOf(postcode), place: point ? { address: '', postcode, ...point } : { address: '', postcode } })
  }

  return (
    <div className={className}>
      <form onSubmit={check} noValidate className="flex flex-col gap-2.5 sm:flex-row">
        <label htmlFor={id} className="sr-only">Your postcode</label>
        <input
          id={id} value={pc} onChange={(e) => { setPc(e.target.value.toUpperCase()); setResult(null) }}
          placeholder={placeholder} autoComplete="postal-code"
          className="h-[52px] min-w-0 shrink-0 rounded-lg border border-field bg-white px-4 sm:flex-1 text-[15px] outline-none placeholder:normal-case placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent"
        />
        <button type="submit" disabled={busy} className="h-[52px] shrink-0 rounded-lg bg-accent px-6 text-[15px] font-semibold text-white hover:bg-accent-dark disabled:bg-field">{busy ? 'Checking…' : 'Find your area'}</button>
      </form>
      <div aria-live="polite" className="text-sm font-semibold [&>p]:pt-3">
        {result?.error && <p className="text-danger">{result.error}</p>}
        {result && !result.error && (result.ok ? (
          <p className="inline-flex flex-wrap items-center gap-x-2 text-success">
            <Check size={16} aria-hidden="true" /> Yes, we come to {result.district}.
            <Link to="/book" state={{ place: result.place }} className="font-semibold text-accent underline">Book a visit</Link>
          </p>
        ) : (
          <p className="inline-flex flex-wrap items-center gap-x-2 text-danger">
            <X size={16} aria-hidden="true" /> Sorry, not yet. We only cover Manchester for now.
          </p>
        ))}
      </div>
    </div>
  )
}
