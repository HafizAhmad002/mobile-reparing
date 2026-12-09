import HomeHeading from './HomeHeading'
import { steps } from '../../../data/content'

export default function HowItWorks() {
  return (
    <section className="wrap section">
      <HomeHeading title="How it works" text="No shop, no queue. Three simple steps." />
      <ol className="mt-8 grid gap-6 md:grid-cols-3">
        {steps.map((s) => (
          <li key={s.n} className="border-t-2 border-accent pt-4">
            <p className="text-sm font-semibold text-accent">Step {Number(s.n)}</p>
            <h3 className="mt-2 text-xl font-semibold">{s.title}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
