import { Link, useParams } from 'react-router-dom'
import { Aperture, ArrowRight, BatteryLow, Camera, Droplet, Expand, Focus, Gauge, Hand, ImageOff, Layers, MapPin, MonitorOff, Plug, Power, Rows3, Smartphone, Thermometer, TriangleAlert, Unplug, VolumeX, ZapOff } from 'lucide-react'
import Button from '../components/ui/Button'
import Accordion from '../components/ui/Accordion'
import PhotoHero from '../components/PhotoHero'
import Backdrop from '../components/Backdrop'
import CtaBand from '../components/sections/home/CtaBand'
import { H2 } from '../components/sections/home/HomeHeading'
import NotFound from './NotFound'
import useDocumentTitle from '../hooks/useDocumentTitle'
import useJsonLd from '../hooks/useJsonLd'
import { servicePages, servicePath } from '../data/servicePages'
import { repairs } from '../data/repairs'
import RepairImage from '../components/RepairImage'
import { DEFAULT_SITE, fill, servicePageSeo, tokensFor } from '../lib/servicePageSeo'
import { iphoneRows, samsungRows, pixelRows, oneplusRows, oppoRows, motorolaRows, xiaomiRows, honorRows, androidRows, tabletRows, priceText } from '../data/prices'
import { mapAreas } from '../data/areas'
import { useSettings } from '../lib/settings'

// The small picture on each "sign" card (the `icon` word in servicePages.js)
const SIGN_ICONS = {
  cracked: Smartphone, black: MonitorOff, lines: Rows3, touch: Hand,
  battery: BatteryLow, power: Power, hot: Thermometer, swell: Expand,
  plug: Plug, unplug: Unplug, noplug: ZapOff, gauge: Gauge,
  droplet: Droplet, sound: VolumeX, alert: TriangleAlert,
  layers: Layers, lens: Aperture, camera: Camera, photo: ImageOff, focus: Focus,
}

// Where each group's prices are read from (the same lists the Prices page uses)
const ROWS = { iphone: iphoneRows, samsung: samsungRows, pixel: pixelRows, oneplus: oneplusRows, oppo: oppoRows, motorola: motorolaRows, xiaomi: xiaomiRows, honor: honorRows, budget: androidRows.filter((r) => r.brands), android: androidRows.filter((r) => !r.brands), tablet: tabletRows }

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

  // the other service pages this one links to, each with its repair (photo, price) from data/repairs.js
  const related = (page.related || []).map((slug) => servicePages.find((p) => p.slug === slug)).filter(Boolean)
    .map((other) => ({ other, repair: repairs.find((r) => r.key === other.repairKey) })).filter((x) => x.repair)
  const priced = (page.priceRows ?? page.groups).map((g) => ({ ...g, range: rangeFor(g, page.issue) })).filter((g) => g.range)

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
          <div className="mt-6 grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:gap-14">
            <div>
              <h2 className={`${H2} max-w-[620px]`}>{page.introTitle}</h2>
              <div className="mt-4 max-w-[760px] space-y-4 text-base leading-relaxed text-body">
                {page.intro.map((p) => <p key={p}>{p}</p>)}
              </div>
            </div>
            {page.image && (
              <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-photo">
                <img src={page.image} alt={page.imageAlt} width="800" height="600" loading="lazy" className="size-full object-cover" />
              </div>
            )}
          </div>
        </div>
      </section>

      {page.firstSteps && (
        <section className="band-y">
          <div className="wrap">
            <h2 className={H2}>{page.firstSteps.title}</h2>
            <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
              {page.firstSteps.items.map((s, i) => (
                <li key={s.title} className="rounded-xl border border-line bg-white p-6 shadow-[0_1px_3px_rgba(32,37,34,0.06)]">
                  <span className="grid size-10 place-items-center rounded-full bg-accent text-base font-bold text-white" aria-hidden="true">{i + 1}</span>
                  <h3 className="mt-4 text-lg font-semibold text-ink"><span className="sr-only">Step {i + 1}: </span>{s.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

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
          {priced.length === 0 ? (
            <div className="mt-6 max-w-[760px] rounded-xl border border-line bg-white p-6">
              <p className="text-[clamp(26px,2.8vw,34px)] font-bold leading-tight tracking-[-0.02em] text-accent">{page.pricesHighlight}</p>
            </div>
          ) : (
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
          )}
          <p className="mt-4 max-w-[760px] text-[15px] leading-relaxed text-muted">
            {page.pricesNote} See every price on the <Link to="/prices" className={link}>prices page</Link>.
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

      {related.length > 0 && (
        <section className="band-y">
          <div className="wrap">
            <h2 className={H2}>Related repairs</h2>
            <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
              {related.map(({ other, repair }) => (
                <li key={other.slug}>
                  <Link
                    to={servicePath(other)}
                    className="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white shadow-[0_1px_3px_rgba(32,37,34,0.06)] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-[0_8px_20px_rgba(32,37,34,0.1)] focus-visible:-translate-y-0.5 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                  >
                    <RepairImage repair={repair} className="aspect-[4/3]" />
                    <span className="flex flex-1 flex-col p-4">
                      <span className="flex items-baseline justify-between gap-3">
                        <h3 className="text-base font-semibold leading-snug text-ink">{other.name}</h3>
                        <span className="whitespace-nowrap text-sm font-semibold text-accent">{repair.price}</span>
                      </span>
                      <span className="mt-1.5 block text-sm leading-relaxed text-muted">{repair.home}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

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
