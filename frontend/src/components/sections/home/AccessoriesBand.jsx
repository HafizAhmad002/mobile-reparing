import { Link } from 'react-router-dom'
import HomeHeading from './HomeHeading'
import Button from '../../ui/Button'
import { useCatalog } from '../../../lib/stock'
import { SITE } from '../../../data/site'
import { accessories } from '../../../data/accessories'

// One card per kind of accessory. `ids` are the products behind it (data/accessories.js).
const GROUPS = [
  { name: 'Phone cases', ids: ['case-clear', 'case-rugged', 'case-wallet'] },
  { name: 'Screen protectors', ids: ['glass'] },
  { name: 'Chargers', ids: ['charger-wall', 'charger-car', 'powerbank'] },
  { name: 'Charging cables', ids: ['cable-usbc', 'cable-lightning'] },
  { name: 'Earphones', ids: ['earphones'] },
  { name: 'Phone holders', ids: ['holder'] },
]
const imageOf = (id) => accessories.find((a) => a.id === id).image

export default function AccessoriesBand() {
  const catalog = useCatalog() // prices from the server (set in Admin → Settings)
  const priceOf = (ids) => {
    const prices = ids.map((id) => catalog?.[id]?.price).filter((p) => p != null)
    if (!prices.length) return SITE.price
    return `${ids.length > 1 ? 'From ' : ''}£${Math.min(...prices).toFixed(2)}`
  }
  return (
    <section className="bg-band py-16 lg:py-[96px]">
      <div className="wrap">
        <HomeHeading
          title="Accessories"
          text="Good-quality basics we can bring with your repair."
          action={<Button to="/shop" variant="secondary">View all accessories</Button>}
        />
        <ul className="mt-9 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-6">
          {GROUPS.map((g) => (
            <li key={g.name}>
              <Link to="/shop" className="group flex h-full flex-col">
                <span className="block aspect-square overflow-hidden rounded-[10px] bg-tint">
                  <img src={imageOf(g.ids[0])} alt="" loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-[1.04]" />
                </span>
                <h3 className="mt-3 text-base font-bold">{g.name}</h3>
                <span className="mt-2 block text-sm text-muted">{priceOf(g.ids)}</span>
                <span className="mt-2 block text-sm font-bold text-accent group-hover:underline">View product →</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
