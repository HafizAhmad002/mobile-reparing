// Filter chip. Inactive: white + border. Active: forest background.
export default function Pill({ active = false, className = '', children, ...rest }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`min-h-11 rounded-lg px-5 text-sm font-semibold transition-colors duration-200 ${
        active
          ? 'bg-accent text-white'
          : 'border border-line bg-white text-body hover:border-accent'
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}
