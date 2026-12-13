// Page title used on every page without a photo hero, so they all match
export const H1 = 'text-[clamp(32px,4.2vw,52px)] font-bold leading-[1.1] tracking-[-0.02em]'

// Section title used on the home page: heading and text, with an optional link or button on the right
export const H2 = 'text-[clamp(26px,2.8vw,34px)] font-bold leading-[1.2] tracking-[-0.02em]'

export default function HomeHeading({ title, text, action, dark = false }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="max-w-[580px]">
        <h2 className={H2}>{title}</h2>
        {text && <p className={`mt-2 text-base leading-relaxed ${dark ? 'text-tint' : 'text-muted'}`}>{text}</p>}
      </div>
      {action}
    </div>
  )
}
