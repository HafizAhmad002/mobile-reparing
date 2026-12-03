import { Link } from 'react-router-dom'

// Phone with a wrench, in a rounded square. light: for the dark footer.
export default function Logo({ light = false }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="FixPoint home">
      <span className={`grid size-9 place-items-center rounded-lg ${light ? 'bg-page text-accent' : 'bg-accent text-white'}`} aria-hidden="true">
        <svg viewBox="0 0 40 48" className="h-[22px] w-[19px]" fill="none">
          <rect x="3" y="2" width="34" height="44" rx="7" stroke="currentColor" strokeWidth="4" />
          <path d="M24.6 12.2a5.6 5.6 0 0 0-6.9 7.3l-6.1 6.1a2 2 0 0 0 2.8 2.8l6.1-6.1a5.6 5.6 0 0 0 7.3-6.9l-3 3-2.6-.6-.6-2.6z" fill="currentColor" />
        </svg>
      </span>
      <span className={`text-xl font-extrabold tracking-[-0.02em] ${light ? 'text-white' : 'text-accent'}`}>FixPoint</span>
    </Link>
  )
}
