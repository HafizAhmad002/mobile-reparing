import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { H2 } from './HomeHeading'
import PostcodeCheck from '../../PostcodeCheck'

const CHIPS = ['City Centre', 'Didsbury', 'Chorlton', 'Fallowfield', 'Salford Quays', 'Stockport', 'Sale']
const label = { fill: '#414941', fontSize: 15 }

// A simple drawing of the area we cover, with a photo of Manchester
function AreaMap() {
  return (
    <div className="relative overflow-hidden rounded-xl bg-[#E2EBDF]">
      <svg viewBox="0 0 600 480" className="block h-auto w-full" role="img" aria-label="Map showing Manchester city centre and the areas we cover">
        <path d="M0 330 C90 300 190 345 290 325 S480 235 600 255" fill="none" stroke="#B6C8B2" strokeWidth="18" />
        <g stroke="#fff" strokeWidth="7" fill="none">
          <path d="M0 158 L600 204" />
          <path d="M0 395 L600 338" />
          <path d="M76 0 L260 480" />
          <path d="M430 0 L326 480" />
        </g>
        <circle cx="314" cy="228" r="180" fill="#183F35" fillOpacity="0.07" stroke="#183F35" strokeWidth="2" strokeDasharray="8 7" />
        <circle cx="314" cy="228" r="9.5" fill="#183F35" />
        <text x="334" y="222" fill="#183F35" fontSize="18" fontWeight="800">City Centre</text>
        <text x="132" y="135" {...label}>Salford Quays</text>
        <text x="116" y="278" {...label}>Chorlton</text>
        <text x="236" y="382" {...label}>Didsbury</text>
        <text x="48" y="432" {...label}>Sale</text>
      </svg>
      <figure className="absolute bottom-3 right-3 w-[38%] max-w-[216px] rounded-lg bg-white p-1.5 shadow-[0_18px_36px_-18px_rgba(24,63,53,0.5)]">
        <img src="/images/home/manchester-town-hall.webp" alt="Manchester Town Hall" loading="lazy" className="aspect-[4/3] w-full rounded-md object-cover" />
        <figcaption className="px-1 pb-0.5 pt-1.5 text-xs font-semibold">Manchester, UK</figcaption>
      </figure>
    </div>
  )
}

export default function ServiceAreas() {
  return (
    <section className="wrap py-16 lg:py-[100px]">
      <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
        <div>
          <h2 className={`${H2} max-w-[460px]`}>Phone repairs across Manchester</h2>
          <p className="mt-4 max-w-[560px] text-base leading-relaxed text-muted sm:text-[17px]">
            We come to you across Manchester, Salford, Stockport, Sale and nearby. Enter your postcode to check.
          </p>
          <PostcodeCheck id="home-postcode" className="mt-5" />
          <ul className="mt-5 flex flex-wrap gap-2">
            {CHIPS.map((a) => (
              <li key={a} className="inline-flex items-center gap-1.5 rounded-md bg-tint px-3 py-2 text-sm font-semibold text-accent">
                <MapPin size={14} strokeWidth={2.25} aria-hidden="true" /> {a}
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm">
            Not sure if we cover you? <Link to="/contact" className="font-bold text-accent underline underline-offset-4">Contact us</Link> · <Link to="/areas" className="font-bold text-accent underline underline-offset-4">See all areas</Link>
          </p>
        </div>
        <AreaMap />
      </div>
    </section>
  )
}
