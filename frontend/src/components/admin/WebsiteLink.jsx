import { Link } from 'react-router-dom'
import { PUBLIC_ORIGIN, isAdminSite } from '../../lib/adminSite'
import { markFromAdmin } from '../../lib/fromAdmin'

// A link from the admin panel to the public website. At the admin's own address (admin.<domain>) "/"
// is the admin panel itself, so the link must go to the public address (www.<domain>) instead.
// It is a full page load (not a router link), so nothing from the admin panel stays on the page.
export default function WebsiteLink({ children, ...props }) {
  if (isAdminSite) {
    const url = `${PUBLIC_ORIGIN}/?from=admin`
    return <a href={url} target="_self" onClick={(e) => { e.preventDefault(); window.location.assign(url) }} {...props}>{children}</a>
  }
  return <Link to="/" onClick={markFromAdmin} {...props}>{children}</Link>
}
