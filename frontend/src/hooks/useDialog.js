import { useEffect, useRef } from 'react'

const FOCUSABLE = 'button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])'

// The behaviour every dialog and slide-in panel needs for keyboard and screen reader users:
// focus moves in, Tab stays inside, Escape closes, the page behind does not scroll,
// and focus goes back to where it was. Put the returned ref on the panel.
export default function useDialog(open, onClose, first = 'textarea, input, button') {
  const panel = useRef(null)
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    if (!open) return
    const before = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      // A list opened inside the dialog uses Escape for itself first
      if (e.key === 'Escape' && !e.defaultPrevented) close.current()
      if (e.key !== 'Tab' || !panel.current) return
      const list = [...panel.current.querySelectorAll(FOCUSABLE)].filter((el) => !el.disabled && el.offsetParent !== null)
      if (!list.length) return
      const start = list[0]
      const end = list[list.length - 1]
      const outside = !panel.current.contains(document.activeElement)
      if (e.shiftKey && (outside || document.activeElement === start)) { e.preventDefault(); end.focus() }
      else if (!e.shiftKey && (outside || document.activeElement === end)) { e.preventDefault(); start.focus() }
    }
    document.addEventListener('keydown', onKey)
    const timer = setTimeout(() => (panel.current?.querySelector(first) || panel.current?.querySelector(FOCUSABLE))?.focus(), 60)
    return () => {
      clearTimeout(timer)
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', onKey)
      before?.focus?.()
    }
  }, [open, first])

  return panel
}
