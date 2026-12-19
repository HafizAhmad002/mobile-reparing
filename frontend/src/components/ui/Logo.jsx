import { Link } from 'react-router-dom'

// The FixZeno logo (phone, gear and wrench with the name). light: on the dark footer, the logo sits on a white plate
// because its black letters would disappear on dark green.
export default function Logo({ light = false }) {
  return (
    <Link to="/" className={`inline-flex items-center ${light ? 'rounded-xl bg-white px-3 py-2' : ''}`} aria-label="FixZeno home">
      <img
        src="/images/brand/logo.webp"
        alt="FixZeno logo"
        width="764"
        height="220"
        className={light ? 'h-10 w-auto' : 'h-11 w-auto sm:h-14'}
      />
    </Link>
  )
}
