import { Star } from 'lucide-react'
import { H2 } from './HomeHeading'
import Button from '../../ui/Button'
import { BUSINESS } from '../../../data/business'
import { useSettings } from '../../../lib/settings'

// Only real reviews: until the Google profile is connected this says so (nothing invented)
export default function Reviews() {
  useSettings() // the review link is set in Admin → Settings
  return (
    <section className="wrap">
      <h2 className={H2}>What customers say</h2>
      <div className="mt-7 flex flex-col items-start gap-5 rounded-xl border border-dashed border-field bg-white/50 p-6 sm:flex-row sm:items-center sm:p-10">
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-tint text-accent"><Star size={24} strokeWidth={2} aria-hidden="true" /></span>
        <div className="flex-1">
          <p className="text-lg font-bold">Verified Google reviews will appear here</p>
          <p className="mt-1 text-[15px] leading-relaxed text-muted">We only show real reviews from real customers.</p>
        </div>
        {BUSINESS.reviewLink && (
          <Button href={BUSINESS.reviewLink} target="_blank" rel="noreferrer" variant="secondary" className="shrink-0">Read our Google reviews</Button>
        )}
      </div>
    </section>
  )
}
