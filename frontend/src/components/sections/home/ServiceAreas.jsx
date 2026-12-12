import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { H2 } from './HomeHeading'
import PostcodeCheck from '../../PostcodeCheck'
import MapCard from '../../MapCard'

const CHIPS = ['City Centre', 'Didsbury', 'Chorlton', 'Fallowfield', 'Salford Quays', 'Stockport', 'Sale']
export default function ServiceAreas() {
  return (
    <section className="band-y bg-[#F8FAF9]">
      <div className="wrap grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
        <div>
          <h2 className={`${H2} max-w-[460px]`}>Phone repairs across Manchester</h2>
          <p className="mt-3 max-w-[560px] text-base leading-relaxed text-muted">
            We come to you across Manchester, Salford, Stockport, Sale and nearby. Enter your postcode to check.
          </p>
          <PostcodeCheck id="home-postcode" className="mt-5" />
          <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2">
            {CHIPS.map((a) => (
              <li key={a} className="inline-flex items-center gap-1.5 text-sm font-medium text-body">
                <MapPin size={14} strokeWidth={2} className="text-accent" aria-hidden="true" /> {a}
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm">
            Not sure if we cover you? <Link to="/contact" className="font-semibold text-accent underline underline-offset-4">Contact us</Link> · <Link to="/areas" className="font-semibold text-accent underline underline-offset-4">See all areas</Link>
          </p>
        </div>
        <MapCard />
      </div>
    </section>
  )
}
