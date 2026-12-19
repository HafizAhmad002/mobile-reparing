import { Link } from 'react-router-dom'
import HomeHeading from './HomeHeading'
import Button from '../../ui/Button'
import { itemOf, useCatalog } from '../../../lib/stock'
import { SITE } from '../../../data/site'

// One card per kind of accessory. `ids` are the products behind it (data/accessories.js).
const GROUPS = [
  { name: 'Phone cases', ids: ['case-clear', 'case-rugged', 'case-wallet'] },
  { name: 'Screen protectors', ids: ['glass'] },
  { name: 'Chargers', ids: ['charger-wall', 'charger-car', 'powerbank'] },
  { name: 'Charging cables', ids: ['cable-usbc', 'cable-lightning'] },
  { name: 'Earphones', ids: ['earphones'] },
  { name: 'Phone holders', ids: ['holder'] },
]

export default function AccessoriesBand() {
  const catalog = useCatalog() // prices from the server (set in Admin → Settings)
  const priceOf = (ids) => {
    const prices = ids.map((id) => catalog?.[id]?.price).filter((p) => p != null)
    if (!prices.length) return SITE.price
    return `${ids.length > 1 ? 'From ' : ''}£${Math.min(...prices).toFixed(2)}`
  }
  return (
    <section className="band-y bg-[#F5F6F7]">
      <div className="wrap">
        <HomeHeading
          title="Accessories"
          text="Good-quality basics we can bring with your repair."
          action={<Button to="/shop" variant="secondary">View all accessories</Button>}
        />
        <ul className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-6">
          {GROUPS.map((g) => (
            <li key={g.name}>
              <Link
                to="/shop"
                className="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white shadow-[0_1px_3px_rgba(32,37,34,0.06)] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-[0_8px_20px_rgba(32,37,34,0.1)] focus-visible:-translate-y-0.5 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <span className="block aspect-[4/3] overflow-hidden bg-tint">
                  <img src={itemOf(g.ids[0], catalog).image} alt={itemOf(g.ids[0], catalog).alt || ''} width="600" height="600" loading="lazy" className="size-full object-cover" />
                </span>
                <span className="flex flex-1 flex-col p-3 sm:p-4">
                  <h3 className="text-base font-semibold leading-snug text-ink">{g.name}</h3>
                  <span className="mt-1 block text-sm text-muted">{priceOf(g.ids)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
