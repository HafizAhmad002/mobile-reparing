import { useState } from 'react'
import { CircleCheck } from 'lucide-react'
import MapCard from '../components/MapCard'
import PostcodeCheck from '../components/PostcodeCheck'
import Button from '../components/ui/Button'
import { H1, H2 } from '../components/sections/home/HomeHeading'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { mapAreas } from '../data/areas'

const PLACES = [
  { title: 'At home', text: 'A table with good light and a plug socket is all we need.' },
  { title: 'At work', text: 'Reception or a meeting room — most repairs fit around your day.' },
  { title: 'At a café', text: 'Pick a spot you like and we’ll meet you there at the agreed time.' },
]
const chip = 'h-11 w-full rounded-md border px-1.5 text-[13px] font-bold transition-colors sm:text-sm lg:text-[13px] xl:text-sm'
const CHECKS = ['Screens, batteries, charging ports, cameras and more', 'Free check if we can’t fix it', 'Available times confirmed when you book']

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
            <h1 className={`${H1} max-w-[540px]`}>Phone repairs across Manchester</h1>
            <p className="mt-4 max-w-[500px] text-[17px] leading-relaxed text-muted sm:text-lg">
              We come to you. Doorstep repairs across Manchester, Failsworth, Salford, Stockport, Sale and nearby.
            </p>
          </div>
          <div className="rounded-xl border border-line bg-white p-5 sm:p-6">
            <p className="mb-2.5 text-base font-bold">Check your postcode</p>
            <PostcodeCheck id="areas-postcode" placeholder="e.g. M20 2RN" />
          </div>
        </div>

        <div className="mt-10 grid gap-8 lg:mt-12 lg:grid-cols-2">
          <div className="max-lg:order-2">
            <MapCard selected={area} onSelect={setArea} className="h-full" />
          </div>

          <div className="flex min-w-0 flex-col">
            <h2 className="text-[clamp(26px,2.6vw,32px)] font-extrabold leading-none tracking-[-0.03em]">Areas we cover</h2>
            <ul className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Areas">
              {mapAreas.map(({ name }) => (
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
            <p className="mt-2 max-w-[580px] text-base leading-relaxed text-tint">Message us your postcode — we may still be able to come to you or arrange collection.</p>
          </div>
          <Button to="/contact" variant="white" className="shrink-0">Contact Us</Button>
        </div>
      </section>
    </>
  )
}
