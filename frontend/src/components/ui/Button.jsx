import { useContext } from 'react'
import { LoaderCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ButtonSize } from './buttonSize'

const VARIANTS = {
  primary: 'bg-accent text-white hover:bg-accent-dark active:bg-accent-dark',
  secondary: 'border border-accent bg-white text-accent hover:bg-tint active:bg-tint',
  tertiary: 'text-accent underline-offset-4 hover:underline active:bg-tint',
  destructive: 'bg-danger text-white hover:brightness-90 active:brightness-90',
  whatsapp: 'bg-whatsapp text-white hover:brightness-110 active:brightness-95',
  // On the dark green bands
  white: 'bg-white text-accent hover:bg-tint active:bg-tint',
  outline: 'border border-white/70 text-white hover:border-white hover:bg-white/10 active:bg-white/15',
}
VARIANTS.dark = VARIANTS.primary

// sm: admin tools (40px). md and lg: the public website (48px).
const SIZES = { sm: 'h-10 px-4 text-sm', md: 'h-12 px-5 text-[15px]', lg: 'h-12 px-7 text-base' }
// Disabled buttons are grey (never the brand colour), so it is clear they can't be pressed yet
const DISABLED = 'disabled:cursor-not-allowed disabled:border-transparent disabled:bg-field disabled:text-white disabled:no-underline disabled:hover:bg-field disabled:hover:brightness-100'

// Renders <Link> with "to", <a> with "href", otherwise <button>.
export default function Button({
  variant = 'primary',
  size,
  to,
  href,
  loading = false,
  disabled = false,
  className = '',
  children,
  ...rest
}) {
  const usual = useContext(ButtonSize)
  const off = disabled || loading
  const cls = `inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap transition-colors duration-150 ${VARIANTS[variant]} ${SIZES[size || usual]} ${DISABLED} ${className}`
  const inside = loading
    ? <><LoaderCircle size={17} className="animate-spin" aria-hidden="true" />{children}</>
    : children

  // A link that cannot be used yet must not be a link: no address, nothing to click or tab to
  if ((to || href) && off) {
    return <span aria-disabled="true" className={`${cls} cursor-not-allowed !border-transparent !bg-field !text-white`}>{inside}</span>
  }
  if (to) return <Link to={to} className={cls} {...rest}>{inside}</Link>
  if (href) return <a href={href} className={cls} {...rest}>{inside}</a>
  return <button type="button" className={cls} disabled={off} aria-busy={loading || undefined} {...rest}>{inside}</button>
}
