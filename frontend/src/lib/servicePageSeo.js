// What search engines read for a single-service page (/services/screen-repair): title, description,
// address and the two JSON-LD blocks. The page itself and the build (which writes the page's own
// .html file) both use this, so the two always agree.
import { servicePath } from '../data/servicePages'
import { lowestPhonePrice, money } from '../data/prices'
import { BUSINESS } from '../data/business'

// Fills {from} and {warranty} in a piece of text
export function tokensFor(page) {
  const low = lowestPhonePrice(page.issue)
  const months = BUSINESS.warrantyMonths
  return { from: low != null ? money(low) : 'our price list', warranty: months ? `${months}-month` : 'clear' }
}
export const fill = (text, tokens) => text.replace(/\{(\w+)\}/g, (all, key) => tokens[key] ?? all)

// JSON for a <script type="application/ld+json">; "<" is escaped so the text can never end the tag
export const jsonLdText = (data) => JSON.stringify(data).replace(/</g, '\\u003c')

// site: the website's address with no slash at the end, e.g. https://www.fixzeno.co.uk
export function servicePageSeo(page, site) {
  const tokens = tokensFor(page)
  const url = `${site}${servicePath(page)}`
  return {
    title: page.metaTitle,
    description: fill(page.metaDescription, tokens),
    url,
    jsonLd: [
      {
        key: 'faq',
        data: {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: page.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: fill(f.a, tokens) } })),
        },
      },
      {
        key: 'breadcrumb',
        data: {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
            { '@type': 'ListItem', position: 2, name: 'Services', item: `${site}/services` },
            { '@type': 'ListItem', position: 3, name: page.name, item: url },
          ],
        },
      },
    ],
  }
}
