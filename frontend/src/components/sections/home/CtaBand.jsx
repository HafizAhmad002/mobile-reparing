import Button from '../../ui/Button'
import Backdrop from '../../Backdrop'

// title, text and the main button can be changed for a page about one repair; the defaults are the home page's
export default function CtaBand({ className = 'section pb-12 lg:pb-20', title = 'Ready to get your device fixed?', text = 'Find your device, choose your repair and get started.', to = '/book', label = 'Book a repair' }) {
  return (
    <section className={`wrap ${className}`}>
      <div className="on-photo on-dark fx-moving-in flex flex-col items-start justify-between gap-6 rounded-xl px-6 py-8 lg:flex-row lg:items-center lg:px-10 lg:py-10">
        <Backdrop name="glove" />
        <div>
          <h2 className="text-[clamp(26px,2.8vw,34px)] font-bold leading-tight tracking-[-0.02em]">{title}</h2>
          <p className="mt-2 text-base text-tint">{text}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button to={to} variant="white" size="lg">{label}</Button>
          <Button to="/contact" variant="outline" size="lg">Contact us</Button>
        </div>
      </div>
    </section>
  )
}
