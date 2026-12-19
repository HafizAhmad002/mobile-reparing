import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Clock } from 'lucide-react'
import Reveal, { Stagger, StaggerItem } from '../components/Reveal'
import Pill from '../components/ui/Pill'
import Photo from '../components/ui/Photo'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { posts, postCategories } from '../data/posts'
import { H1 } from '../components/sections/home/HomeHeading'

export default function Blog() {
  useDocumentTitle('Repair Tips — FixZeno Manchester', 'Simple, honest tips on screens, batteries, water damage and keeping your phone healthy.')
  const [cat, setCat] = useState('All')
  const list = posts.filter((p) => cat === 'All' || p.category === cat)
  const [featured, ...rest] = cat === 'All' ? list : []

  return (
    <div className="wrap">
      <section className="pt-10 text-center lg:pt-[60px]">
        <h1 className={`${H1} mx-auto max-w-[760px]`}>Keep your phone healthy</h1>
        <p className="mx-auto mt-5 max-w-[560px] text-[17px] leading-relaxed text-muted">Short, honest guides from the person who repairs phones every day.</p>
      </section>

      <div className="mt-8 flex flex-wrap justify-center gap-2" role="group" aria-label="Filter articles">
        {postCategories.map((c) => <Pill key={c} active={cat === c} onClick={() => setCat(c)}>{c}</Pill>)}
      </div>

      {featured && (
        <Reveal className="mt-10">
          <Link to={`/blog/${featured.slug}`} className="group grid overflow-hidden rounded-xl border border-line bg-white transition duration-200 hover:border-sky md:grid-cols-[1.2fr_1fr]">
            <Photo src={featured.image} alt={featured.imageAlt || featured.title} rounded="rounded-none" className="h-[240px] md:h-full md:min-h-[360px]" />
            <div className="flex flex-col justify-center p-7 md:p-10">
              <span className="w-fit rounded-lg bg-tint px-3 py-1 text-xs font-semibold text-accent">{featured.category}</span>
              <h2 className="mt-4 text-[clamp(28px,2.8vw,34px)] font-bold leading-[1.1] tracking-[-0.02em]">{featured.title}</h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">{featured.excerpt}</p>
              <p className="fx-more mt-5 inline-flex items-center gap-2 self-start px-3 py-2 text-sm font-semibold">Read article <ArrowRight size={16} strokeWidth={2} aria-hidden="true" /></p>
            </div>
          </Link>
        </Reveal>
      )}

      <Stagger key={cat} className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(cat === 'All' ? rest : list).map((p) => (
          <StaggerItem key={p.slug}>
            <Link to={`/blog/${p.slug}`} className="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white transition duration-200 hover:border-sky">
              <Photo src={p.image} alt={p.imageAlt || p.title} rounded="rounded-none" className="h-[200px]" />
              <div className="flex flex-1 flex-col p-6">
                <div className="flex items-center gap-3 text-xs">
                  <span className="rounded-lg bg-tint px-3 py-1 font-semibold text-accent">{p.category}</span>
                  <span className="inline-flex items-center gap-1 text-muted"><Clock size={13} strokeWidth={2} aria-hidden="true" /> {p.minutes} min read</span>
                </div>
                <h2 className="mt-3 text-lg font-bold leading-snug tracking-[-0.02em]">{p.title}</h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{p.excerpt}</p>
              </div>
            </Link>
          </StaggerItem>
        ))}
      </Stagger>
    </div>
  )
}
