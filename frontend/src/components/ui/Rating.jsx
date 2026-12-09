import { Star } from 'lucide-react'

const STARS = [1, 2, 3, 4, 5]
const look = (on) => (on ? 'fill-[#F2B01E] text-[#F2B01E]' : 'fill-transparent text-field')

// Stars. Give onChange to let someone choose them.
export default function Rating({ value = 0, onChange, size = 18 }) {
  if (!onChange) {
    return (
      <span className="inline-flex gap-0.5" role="img" aria-label={`${value} out of 5 stars`}>
        {STARS.map((n) => <Star key={n} size={size} className={look(n <= Math.round(value))} aria-hidden="true" />)}
      </span>
    )
  }
  return (
    <div className="inline-flex" role="radiogroup" aria-label="Your rating">
      {STARS.map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)} className="grid size-11 place-items-center rounded-lg hover:bg-page">
          <Star size={size + 10} className={look(n <= value)} aria-hidden="true" />
        </button>
      ))}
    </div>
  )
}
