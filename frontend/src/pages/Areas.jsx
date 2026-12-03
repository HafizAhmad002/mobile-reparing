import { useState } from 'react'
import { CircleCheck } from 'lucide-react'
import PostcodeCheck from '../components/PostcodeCheck'
import Button from '../components/ui/Button'
import { H2 } from '../components/sections/home/HomeHeading'
import useDocumentTitle from '../hooks/useDocumentTitle'

// Areas shown as buttons and on the drawn map ({ x, y } = its dot)
const AREAS = [
  { name: 'City Centre', x: 316, y: 231 },
  { name: 'Salford Quays', x: 162, y: 162 },
  { name: 'Chorlton', x: 228, y: 323 },
  { name: 'Fallowfield', x: 356, y: 323 },
  { name: 'Didsbury', x: 292, y: 415 },
  { name: 'Stockport', x: 486, y: 410 },
  { name: 'Sale', x: 238, y: 472 },
]

const PLACES = [
  { title: 'At home', text: 'A table with good light and a plug socket is all we need.' },
  { title: 'At work', text: 'Reception or a meeting room — most repairs fit around your day.' },
  { title: 'At a café', text: 'Pick a spot you like and we’ll meet you there at the agreed time.' },
]
const chip = 'h-11 w-full rounded-md border px-1.5 text-[13px] font-bold transition-colors sm:text-sm lg:text-[13px] xl:text-sm'
const CHECKS = ['Screens, batteries, charging ports, cameras and more', 'Free check if we can’t fix it', 'Available times confirmed when you book']

// A simple drawing of the area we cover, with a photo of Manchester
function AreaMap({ selected, onSelect }) {
  return (
    <div className="relative h-full overflow-hidden rounded-xl bg-[#E2EBDF] lg:min-h-[517px]">
      <svg viewBox="0 0 604 517" className="block h-auto w-full overflow-visible lg:absolute lg:inset-0 lg:h-full" role="group" aria-label="Schematic map of the areas we cover">
        <path d="M-140 330 C-90 350 -45 360 0 350 C90 318 190 362 292 343 S482 252 604 264 S700 292 744 298" fill="none" stroke="#B6C8B2" strokeWidth="18" />
        <g stroke="#fff" strokeWidth="7" fill="none" aria-hidden="true">
          <path d="M-200 145 L804 231" />
          <path d="M-200 442 L804 322" />
          <path d="M10 -200 L336 717" />
          <path d="M484 -200 L282 717" />
        </g>
        <circle cx="313" cy="232" r="200" fill="#183F35" fillOpacity="0.07" stroke="#183F35" strokeWidth="2" strokeDasharray="8 7" />
        {AREAS.map(({ name, x, y }) => {
          const on = name === selected
          return (
            <g key={name} role="button" tabIndex={0} aria-label={name} aria-pressed={on} className="cursor-pointer outline-accent"
              onClick={() => onSelect(name)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(name))}>
              <circle cx={x} cy={y} r={on ? 10 : 8} fill={on ? '#183F35' : '#565e56'} stroke="#fff" strokeWidth={on ? 3.5 : 4} />
              <text className={on ? 'max-sm:[font-size:23px]' : 'max-sm:[font-size:20px]'} x={x + (on ? 19 : 15)} y={y + 5} fill={on ? '#183F35' : '#414941'} fontSize={on ? 15 : 13} fontWeight={on ? 800 : 600} stroke="#E2EBDF" strokeWidth="4" paintOrder="stroke">{name}</text>
            </g>
          )
        })}
      </svg>
      <figure className="absolute bottom-[3%] left-[2.7%] w-[31.5%] rounded-lg bg-white p-1.5 shadow-[0_18px_36px_-18px_rgba(24,63,53,0.5)]">
        <img src="/images/home/manchester-town-hall.webp" alt="Manchester Town Hall" className="aspect-[4/3] w-full rounded-[4px] object-cover" />
        <figcaption className="px-1 pb-0.5 pt-1.5 text-[10px] font-semibold leading-snug text-body sm:text-xs">Schematic map — not to scale</figcaption>
      </figure>
    </div>
  )
}

export default function Areas() {
  useDocumentTitle('Areas We Cover — FixPoint Manchester', 'Check your postcode: doorstep phone repair across Manchester, Salford, Stockport, Sale and nearby.')
  const [area, setArea] = useState('City Centre')
  // Not one of the buttons: check the postcode instead
  const checkOther = () => {
    const box = document.getElementById('areas-postcode')
    box.scrollIntoView({ behavior: 'smooth', block: 'center' })
    box.focus({ preventScroll: true })
  }

  return (
    <>
      <div className="wrap pt-10 lg:pt-[60px]">
        <div className="grid items-end gap-8 lg:grid-cols-2">
          <div>
            <h1 className="max-w-[540px] text-[clamp(36px,4.4vw,52px)] font-extrabold leading-[1.08] tracking-[-0.035em]">Phone repairs across Manchester</h1>
            <p className="mt-4 max-w-[500px] text-[17px] leading-relaxed text-muted sm:text-lg">
              We don’t have a shop — we come to you. Doorstep repairs across Manchester, Salford, Stockport, Sale and nearby.
            </p>
          </div>
          <div className="rounded-xl border border-line bg-white p-5 sm:p-6">
            <p className="mb-2.5 text-base font-bold">Check your postcode</p>
            <PostcodeCheck id="areas-postcode" placeholder="e.g. M20 2RN" />
          </div>
        </div>

        <div className="mt-10 grid gap-8 lg:mt-12 lg:grid-cols-2">
          <div className="max-lg:order-2">
            <AreaMap selected={area} onSelect={setArea} />
          </div>

          <div className="flex min-w-0 flex-col">
            <h2 className="text-[clamp(26px,2.6vw,32px)] font-extrabold leading-none tracking-[-0.03em]">Areas we cover</h2>
            <ul className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Areas">
              {AREAS.map(({ name }) => (
                <li key={name}>
                  <button type="button" aria-pressed={name === area} onClick={() => setArea(name)}
                    className={`${chip} ${name === area ? 'border-accent bg-accent text-white' : 'border-line bg-white text-ink hover:border-accent'}`}>
                    {name}
                  </button>
                </li>
              ))}
              <li>
                <button type="button" onClick={checkOther} className={`${chip} border-dashed border-field bg-white text-accent hover:border-accent`}>Other area</button>
              </li>
            </ul>

            <div className="mt-4 flex flex-1 flex-col rounded-xl border border-line bg-white p-5 sm:p-7">
              <h3 className="text-[26px] font-extrabold leading-tight tracking-[-0.02em]">Phone repair in {area}</h3>
              <p className="mt-4 text-base leading-relaxed text-muted">
                We come to your home, workplace or a café in {area} and repair your phone or tablet in front of you. The price is agreed first and you pay once it works.
              </p>
              <ul className="mt-4 space-y-2.5">
                {CHECKS.map((c) => <li key={c} className="flex items-start gap-2.5 text-[15px]"><CircleCheck size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />{c}</li>)}
              </ul>
              <div className="mt-auto flex flex-wrap gap-3 pt-6">
                <Button to="/book">Book in {area}</Button>
                <Button to="/prices" variant="secondary">See prices</Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="mt-14 border-y border-line bg-white py-14 lg:mt-[80px] lg:py-[84px]">
        <div className="wrap">
          <h2 className={H2}>Where we meet you</h2>
          <ul className="mt-8 grid gap-7 md:grid-cols-3 md:gap-8">
            {PLACES.map(({ title, text }) => (
              <li key={title} className="border-t-2 border-accent pt-6">
                <h3 className="text-[22px] font-bold tracking-[-0.02em]">{title}</h3>
                <p className="mt-2.5 text-base leading-relaxed text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="wrap pt-14 lg:pt-[80px]">
        <div className="flex flex-col items-start justify-between gap-5 rounded-xl bg-accent px-6 py-9 text-white sm:flex-row sm:items-center sm:px-12 sm:py-12">
          <div>
            <h2 className="text-[clamp(26px,2.8vw,32px)] font-extrabold tracking-[-0.03em]">Area not listed?</h2>
            <p className="mt-2 max-w-[580px] text-base leading-relaxed text-[#D8E5D8]">Message us your postcode — we may still be able to come to you or arrange collection.</p>
          </div>
          <Button to="/contact" variant="white" className="shrink-0">Contact Us</Button>
        </div>
      </section>
    </>
  )
}
