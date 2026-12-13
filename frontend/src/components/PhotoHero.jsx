import Backdrop from './Backdrop'

// The top of the Services and Accessories pages: heading, text and buttons on the left and
// a photo on the right (underneath on phones), or with "backdrop" a photo behind all of it.
export default function PhotoHero({ title, text, image, backdrop, alt = '', width, height, position = '', actions, features }) {
  const dim = backdrop ? 'text-tint' : 'text-muted'
  return (
    <section className={backdrop ? 'on-photo on-dark photo-strip' : 'border-b border-line bg-white'}>
      {backdrop && <Backdrop name={backdrop} eager />}
      <div className={backdrop
        ? 'wrap flex flex-col justify-center py-10 md:min-h-[420px] lg:min-h-[460px] lg:py-12'
        : 'wrap grid items-center gap-8 py-8 lg:grid-cols-[minmax(0,11fr)_minmax(0,10fr)] lg:gap-16 lg:py-12'}>
        <div className={backdrop ? 'max-w-[580px]' : 'min-w-0'}>
          <h1 className="text-[clamp(32px,4.2vw,54px)] font-bold leading-[1.1] tracking-[-0.02em]">{title}</h1>
          <p className={`mt-4 max-w-[540px] text-base leading-relaxed lg:text-lg ${dim}`}>{text}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">{actions}</div>
          {features && (
            <ul className={`mt-6 flex flex-col gap-x-6 gap-y-3 border-t pt-5 sm:flex-row sm:flex-wrap ${backdrop ? 'border-white/20' : 'border-line'}`}>
              {features.map(({ Icon, title: name, text: line }) => (
                <li key={name} className="flex items-start gap-2.5">
                  <Icon size={18} strokeWidth={2} className={`mt-0.5 shrink-0 ${backdrop ? 'text-[#9fe0bc]' : 'text-accent'}`} aria-hidden="true" />
                  <span className="leading-snug">
                    <span className="block text-sm font-semibold">{name}</span>
                    <span className={`text-[13px] ${dim}`}>{line}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {/* The photo's box has a fixed shape, so the page does not jump while it loads */}
        {!backdrop && (
          <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-photo lg:max-h-[440px]">
            <img src={image} alt={alt} width={width} height={height} fetchpriority="high" className={`size-full object-cover ${position}`} />
          </div>
        )}
      </div>
    </section>
  )
}
