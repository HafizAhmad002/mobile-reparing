import { useEffect } from 'react'
import { jsonLdText } from '../lib/servicePageSeo'

// Puts structured data (JSON-LD) for the current page in <head> and removes it when the visitor
// leaves. entries = [{ key, data }]. A block with the same key already in the page (written by the
// build) is updated, never duplicated.
export default function useJsonLd(entries) {
  const text = JSON.stringify(entries)
  useEffect(() => {
    const made = []
    JSON.parse(text).forEach(({ key, data }) => {
      let el = document.head.querySelector(`script[type="application/ld+json"][data-jsonld="${key}"]`)
      if (!el) {
        el = document.createElement('script')
        el.type = 'application/ld+json'
        el.dataset.jsonld = key
        document.head.appendChild(el)
      }
      el.textContent = jsonLdText(data)
      made.push(el)
    })
    return () => made.forEach((el) => el.remove())
  }, [text])
}
