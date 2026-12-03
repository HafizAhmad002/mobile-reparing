import Button from '../../ui/Button'

export default function CtaBand({ className = 'pb-16 lg:pb-[80px]' }) {
  return (
    <section className={`wrap ${className}`}>
      <div className="flex flex-col items-start justify-between gap-6 rounded-xl bg-accent px-6 py-9 text-white lg:flex-row lg:items-center lg:px-10 lg:py-11">
        <div>
          <h2 className="text-[clamp(26px,3vw,36px)] font-extrabold leading-tight tracking-[-0.03em]">Ready to get your device fixed?</h2>
          <p className="mt-2 text-base text-[#D8E5D8]">Find your device, choose your repair and get started.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button to="/book" variant="white" size="lg">Book a Repair</Button>
          <Button to="/contact" variant="outline" size="lg">Contact Us</Button>
        </div>
      </div>
    </section>
  )
}
