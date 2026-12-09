import useDocumentTitle from '../hooks/useDocumentTitle'
import Button from '../components/ui/Button'
import { H1 } from '../components/sections/home/HomeHeading'

// 404 page shown for any unknown route
export default function NotFound() {
  useDocumentTitle('Page not found — FixZeno', 'This page does not exist.', { hidden: true })
  return (
    <div className="wrap py-16 text-center lg:py-24">
      <h1 className={H1}>Page not found</h1>
      <p className="mt-4 text-[17px] text-muted">The page you are looking for does not exist.</p>
      <Button to="/" className="mt-7">Back to home</Button>
    </div>
  )
}
