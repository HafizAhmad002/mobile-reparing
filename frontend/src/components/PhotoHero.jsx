// The top of the Home, Services and Accessories pages:
// heading, text and buttons on the left, a photo on the right (underneath on phones).
export default function PhotoHero({ title, text, image, alt = '', width, height, position = '', actions, features }) {
  return (
    <section className="border-b border-line bg-white">
      <div className="wrap grid items-center gap-8 py-8 lg:grid-cols-[minmax(0,11fr)_minmax(0,10fr)] lg:gap-16 lg:py-12">
        <div className="min-w-0">
          <h1 className="text-[clamp(32px,4.2vw,54px)] font-bold leading-[1.1] tracking-[-0.02em]">{title}</h1>
          <p className="mt-4 max-w-[540px] text-base leading-relaxed text-muted lg:text-lg">{text}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">{actions}</div>
          {features && (
            <ul className="mt-6 flex flex-col gap-x-6 gap-y-3 border-t border-line pt-5 sm:flex-row sm:flex-wrap">
              {features.map(({ Icon, title: name, text: line }) => (
                <li key={name} className="flex items-start gap-2.5">
                  <Icon size={18} strokeWidth={2} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                  <span className="leading-snug">
                    <span className="block text-sm font-semibold">{name}</span>
                    <span className="text-[13px] text-muted">{line}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {/* The photo's box has a fixed shape, so the page does not jump while it loads */}
        <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-photo lg:max-h-[440px]">
          <img src={image} alt={alt} width={width} height={height} fetchpriority="high" className={`size-full object-cover ${position}`} />
        </div>
      </div>
    </section>
  )
}
