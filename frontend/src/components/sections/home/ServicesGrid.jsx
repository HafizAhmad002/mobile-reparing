import { Link } from 'react-router-dom'
import HomeHeading from './HomeHeading'
import RepairImage from '../../RepairImage'
import Button from '../../ui/Button'
import { OTHER } from '../../../data/content'
import { repairs } from '../../../data/repairs'

export default function ServicesGrid() {
  return (
    <section className="wrap section">
      <HomeHeading
        title="Popular repair services"
        text="From cracked screens to battery problems. Starting prices shown; your exact price is confirmed first."
        action={<Link to="/services" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-accent underline underline-offset-4">View all services</Link>}
      />
      <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
        {repairs.map((c) => (
          <li key={c.key}>
            <Link to={`/services#${c.key}`} className="group flex h-full flex-col">
              <RepairImage repair={c} className="aspect-[4/3] rounded-xl" />
              <span className="mt-3 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                <h3 className="min-w-0 text-base font-semibold leading-snug group-hover:underline sm:text-lg">{c.name}</h3>
                <span className="whitespace-nowrap text-sm font-semibold text-accent">{c.price}</span>
              </span>
              <span className="mt-1.5 block text-sm leading-relaxed text-muted">{c.home}</span>
            </Link>
          </li>
        ))}
      </ul>
      {/* For customers who can't name the fault: booking opens with the description + photo box */}
      <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-line pt-6 sm:flex-row sm:items-center">
        <p className="text-[15px] leading-relaxed text-body"><strong className="font-semibold text-ink">Not sure what’s wrong?</strong> Tell us what’s happening, add a photo if you can, and we’ll suggest the right fix.</p>
        <Button to={`/book?issue=${OTHER}`} variant="secondary" className="shrink-0">Describe your issue</Button>
      </div>
    </section>
  )
}
