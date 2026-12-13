import Button from '../../ui/Button'

export default function CtaBand({ className = 'section pb-12 lg:pb-20' }) {
  return (
    <section className={`wrap ${className}`}>
      <div className="on-dark fx-aurora fx-moving-in flex flex-col items-start justify-between gap-6 rounded-xl bg-accent px-6 py-8 text-white lg:flex-row lg:items-center lg:px-10">
        <div>
          <h2 className="text-[clamp(26px,2.8vw,34px)] font-bold leading-tight tracking-[-0.02em]">Ready to get your device fixed?</h2>
          <p className="mt-2 text-base text-tint">Find your device, choose your repair and get started.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button to="/book" variant="white" size="lg">Book a repair</Button>
          <Button to="/contact" variant="outline" size="lg">Contact us</Button>
        </div>
      </div>
    </section>
  )
}
