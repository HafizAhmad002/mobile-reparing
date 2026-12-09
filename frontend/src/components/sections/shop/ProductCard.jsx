import { Heart, Minus, Plus, ShoppingCart } from 'lucide-react'
import AccessoryImage from '../../ui/AccessoryImage'
import { SITE } from '../../../data/site'
import { MAX_QTY, money, setQty, toggleSaved } from '../../../lib/cart'

export default function ProductCard({ item, quantity, saved }) {
  return (
    <article className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-white transition hover:border-accent">
      <button type="button" aria-pressed={saved} aria-label={saved ? `Remove ${item.name} from favourites` : `Add ${item.name} to favourites`} onClick={() => toggleSaved(item.id)}
        className="absolute right-2.5 top-2.5 z-10 grid size-10 place-items-center rounded-full bg-white shadow-[0_8px_18px_-10px_rgba(24,63,53,0.6)]">
        <Heart size={18} strokeWidth={2.2} aria-hidden="true" className={saved ? 'fill-danger text-danger' : 'text-ink'} />
      </button>
      <AccessoryImage item={item} className="aspect-square w-full" />
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <h3 className="text-sm font-semibold leading-snug sm:text-base">{item.name}</h3>
        <p className="mt-1.5 text-base font-bold text-accent sm:text-lg">{item.price != null ? money(item.price) : <span className="text-sm">{SITE.price}</span>}</p>
        <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-muted">{item.text}</p>
        {quantity === 0 ? (
          <button type="button" onClick={() => setQty(item.id, 1)}
            className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent text-sm font-semibold text-white transition-colors hover:bg-accent-dark">
            <ShoppingCart size={16} strokeWidth={2.2} aria-hidden="true" /> Add to cart
          </button>
        ) : (
          <div className="mt-3 flex h-11 items-center justify-between rounded-lg border-[1.5px] border-accent bg-tint">
            <button type="button" aria-label={`Remove one ${item.name}`} onClick={() => setQty(item.id, quantity - 1)} className="grid h-full w-12 place-items-center text-accent"><Minus size={17} /></button>
            <span className="text-sm font-semibold text-accent" aria-live="polite">{quantity} in cart</span>
            <button type="button" aria-label={`Add one more ${item.name}`} disabled={quantity >= MAX_QTY} onClick={() => setQty(item.id, quantity + 1)} className="grid h-full w-12 place-items-center text-accent disabled:opacity-40"><Plus size={17} /></button>
          </div>
        )}
      </div>
    </article>
  )
}
