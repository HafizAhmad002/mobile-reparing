import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, MapPin, X } from 'lucide-react'
import AddressField from './AddressField'
import { SITE } from '../data/site'
import { serviceStatus } from '../lib/areaCheck'
import { findAddress } from '../lib/geo'

const ServiceMap = lazy(() => import('./ServiceMap')) // the map library is only loaded where a map shows

// The map with a box to check any address, and our own address underneath. Used on the Home and Areas pages.
export default function MapCard({ selected, onSelect, className = '' }) {
  const box = useRef(null)
  const [near, setNear] = useState(false) // the map is downloaded only when it is about to be seen
  const [text, setText] = useState('')
  const [found, setFound] = useState(null) // { place, inside } for the address that was checked
  const [missing, setMissing] = useState(false) // the typed address could not be found
  const [busy, setBusy] = useState(false)
  const job = useRef(0)

  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setNear(true)
      watcher.disconnect()
    }, { rootMargin: '300px' })
    watcher.observe(box.current)
    return () => watcher.disconnect()
  }, [])

  const show = (place) => {
    job.current += 1
    setBusy(false)
    setMissing(false)
    setFound({ place, inside: serviceStatus({ point: { lat: place.lat, lon: place.lon }, postcode: place.postcode }) === 'in' })
  }
  const typedOnly = async (t) => {
    const mine = ++job.current
    setBusy(true)
    const place = await findAddress(t)
    if (mine !== job.current) return
    setBusy(false)
    if (place) show(place)
    else setMissing(true)
  }

  const name = found && (found.place.address || found.place.title || found.place.postcode || 'this address')
  const waiting = <div className="absolute inset-0 bg-band" />
  return (
    <div className={`flex flex-col overflow-hidden rounded-xl border border-line bg-white ${className}`}>
      <div className="border-b border-line p-4 sm:p-5">
        <AddressField
          label="Check any address"
          placeholder="Type a street, area or postcode"
          value={text}
          onChange={(v) => { job.current += 1; setBusy(false); setText(v); setFound(null); setMissing(false) }}
          onPick={(p) => { if (p.address) setText(p.address); if (p.lat != null) show(p) }}
          onTyped={typedOnly}
        />
        <div aria-live="polite" className="text-sm font-semibold [&>p]:pt-3">
          {busy && <p className="text-muted">Looking for that address…</p>}
          {missing && <p className="text-danger">We could not find that address. Try adding the postcode.</p>}
          {found?.inside && (
            <p className="flex items-start gap-2 text-success">
              <Check size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>Yes, we come to {name}. <Link to="/book" state={{ place: found.place }} className="font-semibold text-accent underline">Book a visit</Link></span>
            </p>
          )}
          {found && !found.inside && (
            <p className="flex items-start gap-2 text-danger">
              <X size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>Sorry, we do not come to {name} yet. We only cover Manchester (inside the circle on the map).</span>
            </p>
          )}
        </div>
      </div>
      <div ref={box} className="relative min-h-[340px] flex-1 sm:min-h-[400px]">
        {near ? (
          <Suspense fallback={waiting}>
            <ServiceMap selected={selected} onSelect={onSelect} found={found ? { lat: found.place.lat, lon: found.place.lon, inside: found.inside } : null} className="!absolute inset-0" />
          </Suspense>
        ) : waiting}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-4 py-3.5 sm:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-tint text-accent"><MapPin size={19} aria-hidden="true" /></span>
        <p className="min-w-[180px] flex-1 text-sm font-semibold leading-snug">{SITE.address}</p>
        <a href={SITE.directions} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center text-sm font-semibold text-accent underline underline-offset-4">Get directions</a>
      </div>
    </div>
  )
}
