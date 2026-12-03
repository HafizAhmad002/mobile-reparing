// Page title used on every page without a photo hero, so they all match
export const H1 = 'text-[clamp(36px,4.4vw,54px)] font-extrabold leading-[1.1] tracking-[-0.035em]'

// Section title used on the home page: heading and text, with an optional link or button on the right
export const H2 = 'text-[clamp(28px,3.4vw,40px)] font-extrabold leading-[1.15] tracking-[-0.03em]'

export default function HomeHeading({ title, text, action }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="max-w-[580px]">
        <h2 className={H2}>{title}</h2>
        {text && <p className="mt-2 text-base leading-relaxed text-muted sm:text-[17px]">{text}</p>}
      </div>
      {action}
    </div>
  )
}
