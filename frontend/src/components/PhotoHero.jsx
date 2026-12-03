// The top of the Home, Services and Accessories pages: a panel with a blurred, darkened photo
// behind the heading, text, two buttons and three points. (The Prices hero is the same shape.)
export default function PhotoHero({ title, highlight, text, image, position = '', actions, features, overlap = false, children }) {
  return (
    <section className={`wrap pt-6 lg:pt-10 ${overlap ? 'pb-14 lg:pb-20' : ''}`}>
      <div className={`relative isolate overflow-hidden rounded-xl bg-accent-dark px-5 py-10 text-center text-white sm:px-8 lg:py-14 ${overlap ? '!pb-24 lg:!pb-28' : ''}`}>
        {/* Slightly larger than the panel, so the blur leaves no pale edges */}
        <img src={image} alt="" fetchpriority="high" className={`absolute inset-0 -z-20 size-full scale-110 object-cover blur-[2px] ${position}`} />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/55 via-black/45 to-black/60" aria-hidden="true" />
        <h1 className="mx-auto max-w-[900px] text-balance text-[clamp(34px,5vw,62px)] font-extrabold leading-[1.12] tracking-[-0.035em]">
          {title}{' '}
          <span className="relative inline-block text-[#bfe0b6]">
            {highlight}
            <svg viewBox="0 0 300 14" preserveAspectRatio="none" className="absolute -bottom-1.5 left-0 h-2.5 w-full" aria-hidden="true">
              <path d="M3 11 C 70 3, 210 1, 297 8" fill="none" stroke="var(--color-orange)" strokeWidth="3.5" strokeLinecap="round" />
            </svg>
          </span>
        </h1>
        <p className="mx-auto mt-5 max-w-[680px] text-balance text-[17px] leading-relaxed text-white/95 sm:text-lg">{text}</p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">{actions}</div>
        <ul className="mx-auto mt-9 grid max-w-[860px] gap-3 sm:grid-cols-3">
          {features.map(({ Icon, title: name, text: line }) => (
            <li key={name} className="flex items-center gap-3 rounded-lg border border-white/25 bg-white/10 px-4 py-3 text-left backdrop-blur-md">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white text-accent"><Icon size={19} strokeWidth={2} aria-hidden="true" /></span>
              <span className="leading-tight">
                <span className="block text-sm font-bold">{name}</span>
                <span className="text-[13px] text-white/85">{line}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      {/* Something laid over the bottom edge of the panel (the quote tool on the home page) */}
      {children && <div className="relative z-10 mx-auto -mt-14 max-w-[760px] px-3 sm:px-0 lg:-mt-16">{children}</div>}
    </section>
  )
}
