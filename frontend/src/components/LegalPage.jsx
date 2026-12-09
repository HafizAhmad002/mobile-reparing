import useDocumentTitle from '../hooks/useDocumentTitle'
import { H1 } from './sections/home/HomeHeading'

// A plain text page: a title, the date it was written and a list of titled paragraphs.
export default function LegalPage({ title, intro, sections, description }) {
  useDocumentTitle(`${title} — FixZeno Manchester`, description)
  return (
    <div className="wrap">
      <section className="pt-10 text-center lg:pt-[60px]">
        <h1 className={H1}>{title}</h1>
        <p className="mx-auto mt-5 max-w-[620px] text-[17px] leading-relaxed text-muted">{intro}</p>
      </section>
      <div className="mx-auto mt-10 max-w-[760px] space-y-8 pb-6 sm:mt-12">
        {sections.map(([heading, ...paragraphs]) => (
          <section key={heading}>
            <h2 className="text-xl font-bold tracking-[-0.02em]">{heading}</h2>
            {paragraphs.map((text) => <p key={text} className="mt-2.5 text-[15.5px] leading-relaxed text-body">{text}</p>)}
          </section>
        ))}
        <p className="border-t border-line pt-5 text-sm text-muted">Last updated: December 2026.</p>
      </div>
    </div>
  )
}
