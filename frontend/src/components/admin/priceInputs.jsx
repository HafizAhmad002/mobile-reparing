// Small pieces shared by the price screens in Admin -> Settings.
import Select from '../ui/Select'

export const KINDS = [
  { value: 'range', label: 'Price range' },
  { value: 'fixed', label: 'Fixed price' },
  { value: 'from', label: 'From (starting price)' },
  { value: 'free', label: 'Free' },
  { value: 'quote', label: 'Quoted for the customer' },
]
export const kindOf = (p) => (p.free ? 'free' : p.from != null ? 'from' : p.fixed != null ? 'fixed' : p.min != null ? 'range' : 'quote')

export const Help = ({ children }) => <p className="mt-1.5 text-xs leading-relaxed text-muted">{children}</p>
export const numCls = 'h-11 w-full rounded-xl border border-field bg-white px-3 text-sm font-semibold outline-none focus:border-accent focus:ring-2 focus:ring-accent'

// A price: free, fixed, a range, "from", or none (we quote it). value is { free } | { fixed } | { min, max } | { from } | {}
export function PriceInput({ value, onChange, label }) {
  const kind = kindOf(value)
  const setKind = (k) => {
    const n = value.min ?? value.fixed ?? value.from ?? 0
    onChange(k === 'quote' ? {} : k === 'free' ? { free: true } : k === 'fixed' ? { fixed: n } : k === 'from' ? { from: n } : { min: n, max: value.max ?? n })
  }
  const num = (field) => (
    <input
      type="number" min="0" step="0.01" inputMode="decimal" aria-label={`${label}: ${field}`}
      value={value[field] ?? ''}
      onChange={(e) => onChange({ ...value, [field]: e.target.value === '' ? 0 : Number(e.target.value) })}
      className={`${numCls} sm:max-w-[170px]`}
    />
  )
  return (
    <div className="grid gap-2 sm:grid-cols-[180px_1fr] sm:items-center sm:gap-3">
      <Select variant="compact" ariaLabel={`${label}: price type`} value={kind} onChange={setKind} options={KINDS} />
      <div className="flex items-center gap-2">
        {kind === 'free' && <span className="text-sm font-bold text-success">FREE</span>}
        {kind === 'quote' && <span className="text-sm text-muted">No price shown: we quote it</span>}
        {kind === 'fixed' && <><span className="text-sm text-muted">£</span>{num('fixed')}</>}
        {kind === 'from' && <><span className="whitespace-nowrap text-sm text-muted">From £</span>{num('from')}</>}
        {kind === 'range' && <><span className="text-sm text-muted">£</span>{num('min')}<span className="text-sm text-muted">to</span>{num('max')}</>}
      </div>
    </div>
  )
}
