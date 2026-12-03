import { Calendar, CircleCheck, Wrench } from 'lucide-react'
import { H2 } from './HomeHeading'
import { steps } from '../../../data/content'

const ICONS = [Calendar, Wrench, CircleCheck]

export default function HowItWorks() {
  return (
    <section className="wrap pb-16 lg:pb-[100px]">
      <div className="text-center">
        <h2 className={H2}>How it works</h2>
        <p className="mt-2 text-base text-muted sm:text-[17px]">No shop, no queue. Three simple steps.</p>
      </div>
      <ol className="mt-9 grid gap-8 md:grid-cols-3">
        {steps.map((s, i) => {
          const Icon = ICONS[i]
          return (
            <li key={s.n} className="border-t-2 border-accent pt-6">
              <div className="flex items-center gap-3">
                <span className="text-sm font-extrabold text-orange-dark">{s.n}</span>
                <span className="grid size-12 place-items-center rounded-lg bg-tint text-accent"><Icon size={22} strokeWidth={2} aria-hidden="true" /></span>
              </div>
              <h3 className="mt-4 text-xl font-bold tracking-[-0.02em] sm:text-[22px]">{s.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-muted sm:text-base">{s.text}</p>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
