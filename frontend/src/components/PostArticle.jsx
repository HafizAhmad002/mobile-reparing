import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Clock } from 'lucide-react'
import Reveal from './Reveal'
import Photo from './ui/Photo'
import Button from './ui/Button'
import BlogBody from './BlogBody'
import { H1 } from './sections/home/HomeHeading'
import { servicePages } from '../data/servicePages'

// One blog post, as visitors see it. The admin panel's Preview uses this too (preview: no links
// that would leave the page), so what the owner checks is exactly the real design.
// post: { title, category, minutes, image, imageAlt, relatedService, bodyHtml }. more: other posts.
export default function PostArticle({ post, more = [], preview = false }) {
  const service = servicePages.find((s) => s.slug === post.relatedService)
  const Related = preview ? 'div' : Link
  const Title = preview ? 'h3' : 'h1' // the admin page already has its own headings

  return (
    <article className={preview ? '' : 'mx-auto max-w-[760px] px-6 py-10 md:py-14'}>
      {!preview && <Link to="/blog" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent"><ArrowLeft size={16} strokeWidth={2} aria-hidden="true" /> All tips</Link>}
      <div className={`flex items-center gap-3 text-xs ${preview ? '' : 'mt-4'}`}>
        {post.category && <span className="rounded-lg bg-tint px-3 py-1 font-semibold text-accent">{post.category}</span>}
        {post.minutes && <span className="inline-flex items-center gap-1 text-muted"><Clock size={13} strokeWidth={2} aria-hidden="true" /> {post.minutes} min read</span>}
      </div>
      <Title className={`${H1} mt-4`}>{post.title || 'Untitled'}</Title>
      {post.image && <Photo src={post.image} alt={post.imageAlt || post.title} rounded="rounded-xl" className="mt-8 h-[260px] md:h-[360px]" />}
      <BlogBody html={post.bodyHtml} className="mt-8" />

      {service && (
        <Related {...(preview ? {} : { to: `/services/${service.slug}` })} className="mt-10 flex items-center justify-between gap-4 rounded-xl border border-line bg-white p-5 transition duration-200 hover:border-sky">
          <span>
            <span className="text-xs font-semibold text-accent">Related repair</span>
            <span className="mt-1 block text-base font-bold leading-snug tracking-[-0.02em]">{service.name}</span>
            <span className="mt-0.5 block text-sm text-muted">See the price and book a visit.</span>
          </span>
          <ArrowRight size={18} strokeWidth={2} className="shrink-0 text-accent" aria-hidden="true" />
        </Related>
      )}

      {!preview && (
        <>
          <Reveal className="mt-12">
            <div className="on-dark vector deep rounded-xl p-8 text-white">
              <h2 className="text-xl font-bold tracking-[-0.02em]">Need help with your phone?</h2>
              <p className="mt-1 text-[15px] text-tint">Tell us what’s wrong and we will come to you.</p>
              <Button to="/book" variant="white" className="mt-5">Book a repair</Button>
            </div>
          </Reveal>

          {more.length > 0 && (
            <>
              <h2 className="mt-12 text-xl font-bold tracking-[-0.02em]">More tips</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {more.map((p) => (
                  <Link key={p.slug} to={`/blog/${p.slug}`} className="rounded-xl border border-line bg-white p-5 transition duration-200 hover:border-sky">
                    {p.category && <span className="text-xs font-semibold text-accent">{p.category}</span>}
                    <p className="mt-1 text-base font-bold leading-snug tracking-[-0.02em]">{p.title}</p>
                  </Link>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </article>
  )
}
