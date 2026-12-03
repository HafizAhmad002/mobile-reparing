import { lazy, Suspense } from 'react'
import { MapPin } from 'lucide-react'
import { SITE } from '../data/site'

const ServiceMap = lazy(() => import('./ServiceMap')) // the map library is only loaded where a map shows

// The map with our address underneath, used on the Home and Areas pages
export default function MapCard({ selected, onSelect, className = '' }) {
  return (
    <div className={`flex flex-col overflow-hidden rounded-xl border border-line bg-white ${className}`}>
      <div className="relative min-h-[340px] flex-1 sm:min-h-[400px]">
        <Suspense fallback={<div className="absolute inset-0 bg-band" />}>
          <ServiceMap selected={selected} onSelect={onSelect} className="!absolute inset-0" />
        </Suspense>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-4 py-3.5 sm:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-tint text-accent"><MapPin size={19} aria-hidden="true" /></span>
        <p className="min-w-[180px] flex-1 text-sm font-semibold leading-snug">{SITE.address}</p>
        <a href={SITE.directions} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center text-sm font-bold text-accent underline underline-offset-4">Get directions</a>
      </div>
    </div>
  )
}
