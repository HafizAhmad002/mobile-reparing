import { Link } from 'react-router-dom'
import HomeHeading from './HomeHeading'
import RepairImage from '../../RepairImage'
import Button from '../../ui/Button'
import { OTHER } from '../../../data/content'
import { repairs } from '../../../data/repairs'
import { servicePageFor, servicePath } from '../../../data/servicePages'

// A repair with its own page opens that page; the others open their card on /services
const pathFor = (c) => {
  const guide = servicePageFor(c.key)
  return guide ? servicePath(guide) : `/services#${c.key}`
}

export default function ServicesGrid() {
  return (
    <section className="band-y bg-[#FAFBFA]">
      <div className="wrap">
        <HomeHeading
          title="Popular repair services"
          text="From cracked screens to battery problems. Starting prices shown; your exact price is confirmed first."
          action={<Link to="/services" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-accent underline underline-offset-4 hover:text-accent-dark">View all services</Link>}
        />
        <ul className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {repairs.map((c) => (
            <li key={c.key}>
              <Link
                to={pathFor(c)}
                className="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white shadow-[0_1px_3px_rgba(32,37,34,0.06)] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-[0_8px_20px_rgba(32,37,34,0.1)] focus-visible:-translate-y-0.5 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <RepairImage repair={c} className="aspect-[4/3]" />
                <span className="flex flex-1 flex-col p-4">
                  <span className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                    <h3 className="min-w-0 text-base font-semibold leading-snug text-ink sm:text-[17px]">{c.name}</h3>
                    <span className="whitespace-nowrap text-sm font-semibold text-accent">{c.price}</span>
                  </span>
                  <span className="mt-1.5 block text-sm leading-relaxed text-muted">{c.home}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {/* For customers who can't name the fault: booking opens with the description + photo box */}
        <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-line pt-6 sm:flex-row sm:items-center">
          <p className="text-[15px] leading-relaxed text-body"><strong className="font-semibold text-ink">Not sure what’s wrong?</strong> Tell us what’s happening, add a photo if you can, and we’ll suggest the right fix.</p>
          <Button to={`/book?issue=${OTHER}`} variant="secondary" className="shrink-0">Describe your issue</Button>
        </div>
      </div>
    </section>
  )
}
