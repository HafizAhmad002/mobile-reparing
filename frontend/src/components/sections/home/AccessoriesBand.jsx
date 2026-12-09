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
    <section className="my-6 bg-band py-12 lg:my-10 lg:py-16">
      <div className="wrap">
        <HomeHeading
          title="Accessories"
          text="Good-quality basics we can bring with your repair."
          action={<Button to="/shop" variant="secondary">View all accessories</Button>}
        />
        <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-6">
          {GROUPS.map((g) => (
            <li key={g.name}>
              <Link to="/shop" className="group flex h-full flex-col">
                <span className="block aspect-square overflow-hidden rounded-xl bg-tint">
                  <img src={itemOf(g.ids[0], catalog).image} alt="" width="600" height="600" loading="lazy" className="size-full object-cover" />
                </span>
                <h3 className="mt-3 text-base font-semibold group-hover:underline">{g.name}</h3>
                <span className="mt-1 block text-sm text-muted">{priceOf(g.ids)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
