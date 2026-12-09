import { useId } from 'react'
import Star from './Star'

// Label + input / select / textarea. as: "input" (default) | "select" | "textarea"
// error: the message shown under the field, and read out with it by screen readers.
export default function Field({ label, as = 'input', className = '', error = '', children, ...rest }) {
  const id = useId()
  const Tag = as
  const invalid = Boolean(error) || rest['aria-invalid'] === true
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-body">
        {label}{rest.required && <Star />}
      </label>
      <Tag
        id={id}
        className={`min-h-12 w-full rounded-lg border bg-white px-4 ${as === 'textarea' ? 'py-3' : 'py-2.5'} text-[15px] text-ink outline-none transition-colors focus:ring-2 ${invalid ? 'border-danger focus:ring-danger' : 'border-field focus:border-accent focus:ring-accent'}`}
        {...rest}
        aria-invalid={invalid || undefined}
        aria-describedby={error ? `${id}-error` : rest['aria-describedby']}
      >
        {children}
      </Tag>
      {error && <p id={`${id}-error`} className="mt-1.5 text-[13px] font-semibold text-danger">{error}</p>}
    </div>
  )
}
