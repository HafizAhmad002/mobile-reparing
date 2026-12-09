import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'

// FAQ accordion: rows divided by lines, one item open at a time. items = [{ q, a }]
export default function Accordion({ items, defaultOpen = 0, idPrefix = 'acc' }) {
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className="border-t border-line">
      {items.map((f, i) => {
        const isOpen = open === i
        return (
          <div key={f.q} className="border-b border-line">
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`${idPrefix}-${i}`}
                onClick={() => setOpen(isOpen ? -1 : i)}
                className="flex min-h-16 w-full items-center justify-between gap-4 py-4 text-left text-base font-semibold tracking-[-0.01em] sm:text-[17px]"
              >
                {f.q}
                <ChevronDown size={20} strokeWidth={2.25} aria-hidden="true" className={`shrink-0 text-accent transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  id={`${idPrefix}-${i}`}
                  initial={reduce ? false : { height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={reduce ? undefined : { height: 0, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  {/* Padding (not negative margin) so the first line is never clipped by overflow-hidden */}
                  <p className="max-w-[900px] pb-5 pr-8 text-[15px] leading-relaxed text-muted">{f.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )
      })}
    </div>
  )
}
