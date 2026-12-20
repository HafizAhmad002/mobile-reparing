import { ArrowRight, Check, X } from 'lucide-react'
import Button from '../../ui/Button'
import Select from '../../ui/Select'
import RepairImage from '../../RepairImage'
import { brands, phoneBrands, tabletBrands } from '../../../data/catalog'
import { BUSINESS } from '../../../data/business'
import { Link } from 'react-router-dom'
import { servicePageFor, servicePath } from '../../../data/servicePages'
import { deviceLabel } from '../../../lib/format'
import { priceFor } from '../../../lib/pricing'
import { useSettings } from '../../../lib/settings'

const BRAND_OPTIONS = [
  ...phoneBrands.map((b) => ({ value: b.id, label: b.name, group: 'Phones' })),
  ...tabletBrands.map((b) => ({ value: b.id, label: b.name, group: 'Tablets' })),
]

// "View details": one compact card with the photo, what the repair covers, and a price check
export default function RepairDetail({ repair, device, onDevice, onBack }) {
  useSettings() // prices and warranty are set in Admin → Settings
  const { model } = device
  const brand = brands.find((b) => b.id === device.brand)
  const chosen = brand && model
  // The price under the title follows what is picked: all phones, then the brand, then the model
  const price = brand ? priceFor({ kind: brand.kind, brand: brand.name, model }, repair.issue) : null
  const name = brand ? (chosen ? deviceLabel(brand.name, model) : brand.name) : ''
  const months = BUSINESS.warrantyMonths
  const note = !price ? '' : price.quote ? 'We check the fault and give you a price before any work starts.'
    : price.free ? 'No charge for the check. Any repair is agreed with you first.'
      : `${price.estimate ? 'Estimate from' : 'From'} our price list. Agreed with you before work starts.`

  const guide = servicePageFor(repair.key) // a longer page about this repair, when there is one
  const booking = new URLSearchParams({ issue: repair.issue, ...(brand && { kind: brand.kind, brand: brand.name }), ...(chosen && { model }) })

  return (
    <article className="relative grid gap-5 rounded-xl border border-line bg-white p-4 md:grid-cols-[220px_minmax(0,1fr)] lg:grid-cols-[250px_minmax(0,1fr)_340px]" aria-labelledby="repair-title">
      <button type="button" onClick={onBack} aria-label="Close and show all repairs" title="Show all repairs"
        className="absolute right-2.5 top-2.5 z-10 grid size-10 place-items-center rounded-lg bg-white/90 text-muted hover:bg-tint hover:text-ink md:bg-transparent">
        <X size={18} aria-hidden="true" />
      </button>

      {/* The photo fills the card's height; it never makes the card taller */}
      <div className="relative h-[180px] md:h-auto md:min-h-[220px]">
        <RepairImage repair={repair} zoom={false} className="absolute inset-0 rounded-lg" />
      </div>

      <div className="min-w-0 py-1 md:pr-8 lg:pr-0">
        <h3 id="repair-title" className="text-[22px] font-bold leading-tight tracking-[-0.02em]">{repair.name}</h3>
        <p className="mt-1 text-base font-semibold text-accent" data-testid="repair-price">
          {price ? price.text : repair.price}
          {name && <span className="font-semibold text-muted"> · {name}</span>}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-muted">{repair.long}</p>
        <ul className="mt-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-2" aria-label="Common signs">
          {repair.signs.map((s) => (
            <li key={s} className="flex items-start gap-1.5 text-[13px] font-medium"><Check size={15} strokeWidth={2.5} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />{s}</li>
          ))}
        </ul>
        {guide && (
          <Link to={servicePath(guide)} className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent underline underline-offset-4 hover:text-accent-dark">
            Full {guide.name.toLowerCase()} guide <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-lg bg-page p-4 md:col-span-2 lg:col-span-1 lg:mt-9">
        <p className="text-sm font-semibold">Check the price for your device</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Brand" placeholder="Brand" value={device.brand} options={BRAND_OPTIONS}
            onChange={(id) => onDevice({ brand: id, model: '' })} />
          <Select label="Model" placeholder={brand ? 'Model' : 'Brand first'} value={model} disabled={!brand}
            options={brand ? brand.models.map((m) => ({ value: m.name, label: m.name })) : []}
            onChange={(m) => onDevice({ brand: device.brand, model: m })} />
        </div>
        <div aria-live="polite" className="flex-1">
          {chosen ? (
            <>
              <p className="text-xl font-bold tracking-[-0.02em] text-accent">{price.text}</p>
              <p className="text-xs text-muted">{note}</p>
            </>
          ) : (
            <p className="text-xs leading-relaxed text-muted">{brand ? 'Choose your model to see its exact price.' : `Price agreed before we start${months ? ` · ${months}-month warranty` : ''}`}</p>
          )}
        </div>
        <Button to={`/book?${booking}`} className="w-full">Book this repair <ArrowRight size={16} aria-hidden="true" /></Button>
      </div>
    </article>
  )
}
