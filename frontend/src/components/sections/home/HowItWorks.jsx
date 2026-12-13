import { Fragment } from 'react'
import { ArrowDown, ArrowRight, CalendarDays, CircleCheckBig, Truck } from 'lucide-react'
import HomeHeading from './HomeHeading'
import Backdrop from '../../Backdrop'
import { steps } from '../../../data/content'

const ICONS = [CalendarDays, Truck, CircleCheckBig]

export default function HowItWorks() {
  return (
    <section className="band-y on-photo on-dark photo-even">
      <Backdrop name="workbench" />
      <div className="wrap">
        <HomeHeading dark title="How it works" text="No shop, no queue. Three simple steps." />
        <ol className="mt-8 flex flex-col items-stretch gap-4 md:flex-row md:items-start md:gap-6">
          {steps.map((s, i) => {
            const StepIcon = ICONS[i]
            return (
              <Fragment key={s.n}>
                <li className="flex-1 rounded-xl border border-line bg-white p-6 text-ink shadow-[0_1px_3px_rgba(32,37,34,0.06)]">
                  <div className="flex items-center justify-between">
                    <span className="grid size-10 place-items-center rounded-full bg-accent text-base font-bold text-white" aria-hidden="true">{Number(s.n)}</span>
                    {StepIcon && <StepIcon size={32} strokeWidth={1.5} className="text-accent" aria-hidden="true" />}
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-ink"><span className="sr-only">Step {Number(s.n)}: </span>{s.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">{s.text}</p>
                </li>
                {i < steps.length - 1 && (
                  <li aria-hidden="true" className="flex items-center justify-center self-center text-white md:mt-16 md:self-start">
                    <ArrowRight size={24} strokeWidth={1.75} className="hidden md:block" />
                    <ArrowDown size={24} strokeWidth={1.75} className="md:hidden" />
                  </li>
                )}
              </Fragment>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
