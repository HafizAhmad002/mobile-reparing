import { Link } from 'react-router-dom'
import HomeHeading from './HomeHeading'
import RepairImage from '../../RepairImage'
import { repairs } from '../../../data/repairs'

export default function ServicesGrid() {
  return (
    <section className="wrap py-16 lg:py-[100px]">
      <HomeHeading
        title="Popular repair services"
        text="From cracked screens to battery problems. Starting prices shown; your exact price is confirmed first."
        action={<Link to="/services" className="text-base font-bold text-accent underline underline-offset-4">View all services →</Link>}
      />
      <ul className="mt-9 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
        {repairs.map((c) => (
          <li key={c.key}>
            <Link to={`/services#${c.key}`} className="group flex h-full flex-col">
              <RepairImage repair={c} className="aspect-[4/3] rounded-[10px]" />
              <span className="mt-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                <h3 className="min-w-0 text-base font-bold leading-snug tracking-[-0.01em] sm:text-lg xl:text-xl">{c.name}</h3>
                <span className="whitespace-nowrap text-sm font-bold text-accent">{c.price}</span>
              </span>
              <span className="mt-2 block text-sm leading-relaxed text-muted sm:text-[15px]">{c.home}</span>
              <span className="mt-2.5 block text-sm font-bold text-accent group-hover:underline">View details →</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
