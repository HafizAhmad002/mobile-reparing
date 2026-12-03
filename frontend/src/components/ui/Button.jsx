import { motion, useReducedMotion } from 'framer-motion'
import { Link } from 'react-router-dom'

const MotionLink = motion.create(Link)

const VARIANTS = {
  primary: 'bg-accent text-white hover:bg-accent-dark',
  dark: 'bg-accent text-white hover:bg-accent-dark',
  secondary: 'bg-white text-accent border-[1.5px] border-accent hover:bg-tint',
  whatsapp: 'bg-whatsapp text-white hover:brightness-110',
  white: 'bg-white text-accent hover:bg-tint',
  orange: 'bg-orange-dark text-white hover:brightness-95',
  outline: 'border-[1.5px] border-white/60 text-white hover:border-white hover:bg-white/10', // on dark backgrounds
}
const SIZES = { md: 'h-12 px-6 text-[15px]', lg: 'h-[52px] px-7 text-base' }
// Disabled buttons are grey (never the brand colour), so it is clear they can't be pressed yet
const DISABLED = 'disabled:cursor-not-allowed disabled:border-transparent disabled:bg-[#CFCABB] disabled:text-white disabled:hover:bg-[#CFCABB]'

// Renders <Link> with "to", <a> with "href", otherwise <button>.
export default function Button({
  variant = 'primary',
  size = 'md',
  to,
  href,
  className = '',
  children,
  ...rest
}) {
  const reduce = useReducedMotion()
  const cls = `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg font-bold whitespace-nowrap transition-colors duration-200 ${VARIANTS[variant]} ${SIZES[size]} ${DISABLED} ${className}`
  const motionProps = reduce || rest.disabled ? {} : { whileHover: { y: -1 }, whileTap: { scale: 0.98 }, transition: { duration: 0.2 } }

  if (to) {
    return <MotionLink to={to} className={cls} {...motionProps} {...rest}>{children}</MotionLink>
  }
  if (href) {
    return <motion.a href={href} className={cls} {...motionProps} {...rest}>{children}</motion.a>
  }
  return <motion.button type="button" className={cls} {...motionProps} {...rest}>{children}</motion.button>
}
