// H2 + optional paragraph. align: "left" | "center"
export default function SectionHeading({ title, text, align = 'left', className = '' }) {
  const center = align === 'center'
  return (
    <div className={`${center ? 'mx-auto text-center' : ''} max-w-[640px] ${className}`}>
      <h2 className="text-[clamp(26px,2.8vw,34px)] font-bold leading-[1.2] tracking-[-0.02em]">
        {title}
      </h2>
      {text && <p className="mt-2 text-base leading-relaxed text-muted">{text}</p>}
    </div>
  )
}
