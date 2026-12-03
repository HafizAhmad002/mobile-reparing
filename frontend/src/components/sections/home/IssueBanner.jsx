import Button from '../../ui/Button'
import { OTHER } from '../../../data/content'

// For customers who can't name the fault: booking opens with the description + photo box
export default function IssueBanner() {
  return (
    <section className="wrap">
      <div className="flex flex-col items-start justify-between gap-5 rounded-xl bg-accent px-6 py-7 text-white sm:flex-row sm:items-center sm:px-8">
        <div>
          <h2 className="text-xl font-extrabold tracking-[-0.02em] sm:text-[22px]">Not sure what's wrong?</h2>
          <p className="mt-1.5 text-[15px] text-[#D8E5D8]">Tell us what's happening — add a photo if you can — and we'll suggest the right fix.</p>
        </div>
        <Button to={`/book?issue=${OTHER}`} variant="orange" className="shrink-0">Describe your issue</Button>
      </div>
    </section>
  )
}
