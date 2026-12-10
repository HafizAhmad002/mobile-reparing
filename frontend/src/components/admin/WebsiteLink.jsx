import { Link } from 'react-router-dom'
import { PUBLIC_ORIGIN, isAdminSite } from '../../lib/adminSite'

// A link from the admin panel to the public website. At the admin's own address (admin.<domain>) "/"
// is the admin panel itself, so the link must go to the public address (www.<domain>) instead.
export default function WebsiteLink({ children, ...props }) {
  if (isAdminSite) return <a href={`${PUBLIC_ORIGIN}/`} {...props}>{children}</a>
  return <Link to="/" {...props}>{children}</Link>
}
