import { useId, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import Star from './Star'

// Label + input / select / textarea. as: "input" (default) | "select" | "textarea"
// error: the message shown under the field, and read out with it by screen readers.
// Password inputs get an eye button to show or hide what is typed.
export default function Field({ label, as = 'input', className = '', error = '', children, ...rest }) {
  const id = useId()
  const Tag = as
  const invalid = Boolean(error) || rest['aria-invalid'] === true
  const secret = as === 'input' && rest.type === 'password'
  const [shown, setShown] = useState(false)
  const input = (
    <Tag
      id={id}
      className={`min-h-12 w-full rounded-lg border bg-white px-4 ${secret ? 'pr-12' : ''} ${as === 'textarea' ? 'py-3' : 'py-2.5'} text-[15px] text-ink outline-none transition-colors focus:ring-2 ${invalid ? 'border-danger focus:ring-danger' : 'border-field focus:border-accent focus:ring-accent'}`}
      {...rest}
      type={secret && shown ? 'text' : rest.type}
      aria-invalid={invalid || undefined}
      aria-describedby={error ? `${id}-error` : rest['aria-describedby']}
    >
      {children}
    </Tag>
  )
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-body">
        {label}{rest.required && <Star />}
      </label>
      {secret ? (
        <div className="relative">
          {input}
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={shown ? 'Hide password' : 'Show password'}
            aria-pressed={shown}
            aria-controls={id}
            title={shown ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-lg text-muted hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {shown ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        </div>
      ) : input}
      {error && <p id={`${id}-error`} className="mt-1.5 text-[13px] font-semibold text-danger">{error}</p>}
    </div>
  )
}
