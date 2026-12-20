import { Link, useParams } from 'react-router-dom'
import { ArrowRight, Hand, MapPin, MonitorOff, Rows3, Smartphone } from 'lucide-react'
import Button from '../components/ui/Button'
import Accordion from '../components/ui/Accordion'
import PhotoHero from '../components/PhotoHero'
import Backdrop from '../components/Backdrop'
import CtaBand from '../components/sections/home/CtaBand'
import { H2 } from '../components/sections/home/HomeHeading'
import NotFound from './NotFound'
import useDocumentTitle from '../hooks/useDocumentTitle'
import useJsonLd from '../hooks/useJsonLd'
import { servicePages } from '../data/servicePages'
import { DEFAULT_SITE, fill, servicePageSeo, tokensFor } from '../lib/servicePageSeo'
import { iphoneRows, samsungRows, pixelRows, oneplusRows, oppoRows, motorolaRows, xiaomiRows, honorRows, androidRows, tabletRows, priceText } from '../data/prices'
import { mapAreas } from '../data/areas'
import { useSettings } from '../lib/settings'

const SIGN_ICONS = { cracked: Smartphone, black: MonitorOff, lines: Rows3, touch: Hand }

// Where each group's prices are read from (the same lists the Prices page uses)
const ROWS = { iphone: iphoneRows, samsung: samsungRows, pixel: pixelRows, oneplus: oneplusRows, oppo: oppoRows, motorola: motorolaRows, xiaomi: xiaomiRows, honor: honorRows, budget: androidRows.filter((r) => r.brands), tablet: tabletRows }

// "£55 – £280" for all of a group's prices for this repair, from the price list. null when it has none.
function rangeFor(group, issue) {
  const rows = (ROWS[group.rows] || []).filter((r) => r.issue === issue && !r.hidden && !r.free)
  const lows = rows.map((r) => r.fixed ?? r.min ?? r.from).filter((n) => n != null)
  if (!lows.length) return null
  const highs = rows.map((r) => r.fixed ?? r.max ?? r.min ?? r.from).filter((n) => n != null)
  return priceText({ min: Math.min(...lows), max: Math.max(...highs), plus: rows.some((r) => r.plus) })
}

const bookingLink = (page, group) => `/book?${new URLSearchParams({ issue: page.issue, kind: group?.kind || 'phone', ...(group?.brand && { brand: group.brand }) })}`

const chip = 'inline-flex min-h-11 items-center rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-accent hover:bg-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
const link = 'font-semibold text-accent underline underline-offset-4 hover:text-accent-dark'

function Breadcrumb({ page }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <li><Link to="/" className="hover:text-accent hover:underline">Home</Link></li>
        <li aria-hidden="true">/</li>
        <li><Link to="/services" className="hover:text-accent hover:underline">Services</Link></li>
        <li aria-hidden="true">/</li>
        <li aria-current="page" className="font-semibold text-ink">{page.name}</li>
      </ol>
    </nav>
  )
}

function Content({ page }) {
  useSettings() // prices and warranty are set in Admin → Settings
  const tokens = tokensFor(page)
  const text = (s) => fill(s, tokens)
  const site = (import.meta.env.VITE_SITE_URL || DEFAULT_SITE).replace(/\/$/, '')
  const seo = servicePageSeo(page, site)
  useDocumentTitle(seo.title, seo.description, { address: seo.url })
  useJsonLd(seo.jsonLd)

  const priced = page.groups.map((g) => ({ ...g, range: rangeFor(g, page.issue) })).filter((g) => g.range)

  return (
    <>
      <PhotoHero
        title={page.h1}
        text={page.lead}
        backdrop={page.backdrop}
        actions={(
          <>
            <Button to={bookingLink(page)} size="lg" variant="white">{page.cta} <ArrowRight size={17} aria-hidden="true" /></Button>
            <Button to="/prices" size="lg" variant="outline">View repair prices</Button>
          </>
        )}
      />

      <section className="band-y">
        <div className="wrap">
          <Breadcrumb page={page} />
          <h2 className={`${H2} mt-6 max-w-[620px]`}>{page.introTitle}</h2>
          <div className="mt-4 max-w-[760px] space-y-4 text-base leading-relaxed text-body">
            {page.intro.map((p) => <p key={p}>{p}</p>)}
          </div>
        </div>
      </section>

      <section className="band-y bg-[#FAFBFA]">
        <div className="wrap">
          <h2 className={H2}>{page.signsTitle}</h2>
          <p className="mt-2 text-base leading-relaxed text-muted">{page.signsLead}</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {page.signs.map((s) => {
              const Icon = SIGN_ICONS[s.icon]
              return (
                <li key={s.title} className="rounded-xl border border-line bg-white p-5 shadow-[0_1px_3px_rgba(32,37,34,0.06)]">
                  {Icon && <Icon size={28} strokeWidth={1.5} className="text-accent" aria-hidden="true" />}
                  <h3 className="mt-3 text-base font-semibold text-ink">{s.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{s.text}</p>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <section className="band-y">
        <div className="wrap">
          <h2 className={H2}>{page.phonesTitle}</h2>
          <p className="mt-2 text-base leading-relaxed text-muted">{page.phonesLead}</p>
          <ul className="mt-6 flex flex-wrap gap-3">
            {page.groups.map((g) => (
              <li key={g.label}><Link to={bookingLink(page, g)} className={chip}>{g.label}</Link></li>
            ))}
          </ul>
          <p className="mt-5 text-[15px] text-muted">{page.phonesNote}</p>
        </div>
      </section>

      <section className="band-y bg-[#FAFBFA]">
        <div className="wrap">
          <h2 className={H2}>{page.pricesTitle}</h2>
          <p className="mt-2 text-base leading-relaxed text-muted">{text(page.pricesLead)}</p>
          <div className="mt-6 max-w-[760px] overflow-hidden rounded-xl border border-line bg-white">
            <table className="w-full text-left text-[15px]">
              <caption className="sr-only">{page.pricesTitle} by brand</caption>
              <thead className="bg-tint text-sm text-ink">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Phone</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Price</th>
                </tr>
              </thead>
              <tbody>
                {priced.map((g) => (
                  <tr key={g.label} className="border-t border-line">
                    <th scope="row" className="px-4 py-3 font-medium text-ink">{g.label}</th>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-accent">{g.range}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-[760px] text-[15px] leading-relaxed text-muted">
            {page.pricesNote} See every model on the <Link to="/prices" className={link}>prices page</Link>.
          </p>
        </div>
      </section>

      <section className="band-y on-photo on-dark photo-even">
        <Backdrop name="workbench" />
        <div className="wrap">
          <h2 className={H2}>{page.howTitle}</h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {page.how.map((s, i) => (
              <li key={s.title} className="rounded-xl border border-line bg-white p-6 text-ink shadow-[0_1px_3px_rgba(32,37,34,0.06)]">
                <span className="grid size-10 place-items-center rounded-full bg-accent text-base font-bold text-white" aria-hidden="true">{i + 1}</span>
                <h3 className="mt-4 text-lg font-semibold text-ink"><span className="sr-only">Step {i + 1}: </span>{s.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-base font-semibold text-white">{text(page.howNote)}</p>
        </div>
      </section>

      <section className="band-y">
        <div className="wrap">
          <h2 className={H2}>{page.areasTitle}</h2>
          <p className="mt-2 max-w-[640px] text-base leading-relaxed text-muted">{page.areasLead}</p>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
            {mapAreas.map((a) => (
              <li key={a.name} className="inline-flex items-center gap-1.5 text-sm font-medium text-body">
                <MapPin size={14} strokeWidth={2} className="text-accent" aria-hidden="true" /> {a.name}
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm">
            <Link to="/areas" className={link}>See all areas we cover</Link> · <Link to="/contact" className={link}>Ask if we cover you</Link>
          </p>
        </div>
      </section>

      <section className="band-y on-photo on-dark photo-even">
        <Backdrop name="tools" />
        <div className="wrap grid items-start gap-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
          <div>
            <h2 className={H2}>{page.faqTitle}</h2>
            <p className="mt-3 text-base leading-relaxed text-tint">More questions? <Link to="/faq" className="font-semibold text-white underline underline-offset-4">See all FAQs</Link>.</p>
          </div>
          <div className="rounded-xl bg-white px-5 py-1 text-ink sm:px-7">
            <Accordion items={page.faqs.map((f) => ({ q: f.q, a: text(f.a) }))} idPrefix="service-faq" />
          </div>
        </div>
      </section>

      <CtaBand title={page.closing.title} text={page.closing.text} to={bookingLink(page)} label={page.cta} className="section py-12 lg:py-20" />
    </>
  )
}

// /services/<slug>. An address that is not in the list shows the normal "Page not found".
export default function ServicePage() {
  const { slug } = useParams()
  const page = servicePages.find((p) => p.slug === slug)
  return page ? <Content page={page} /> : <NotFound />
}
