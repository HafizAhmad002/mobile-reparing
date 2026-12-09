import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

// Public pages for the sitemap. Admin, receipts and a customer's own tracking page are left out.
const PAGES = ['/', '/services', '/prices', '/book', '/track', '/shop', '/areas', '/about', '/contact', '/faq', '/blog', '/privacy', '/terms']

// Search engines and link previews need full addresses, so these are only written once the
// website's address is known (VITE_SITE_URL).
function seo(site) {
  return {
    name: 'fixzeno-seo',
    apply: 'build',
    transformIndexHtml: (html) => ({
      html: html.replace('"url":"/"', `"url":"${site}/"`),
      tags: [
        { tag: 'meta', attrs: { property: 'og:type', content: 'website' } },
        { tag: 'meta', attrs: { property: 'og:site_name', content: 'FixZeno' } },
        { tag: 'meta', attrs: { property: 'og:image', content: `${site}/images/home/hero-repair.webp` } },
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
      ],
    }),
    generateBundle() {
      const urls = PAGES.map((path) => `  <url><loc>${site}${path}</loc></url>`).join('\n')
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      })
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nDisallow: /admin\nDisallow: /receipt/\n\nSitemap: ${site}/sitemap.xml\n`,
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd())
  const site = (env.VITE_SITE_URL || '').replace(/\/$/, '')
  if (command === 'build') {
    const missing = [
      !env.VITE_API_URL && 'VITE_API_URL is not set: this build expects the API on the same address as the website.',
      !site && 'VITE_SITE_URL is not set: no sitemap or link-preview picture is written.',
      !env.VITE_ADMIN_HOST && 'VITE_ADMIN_HOST is not set: /admin also opens at the public address.',
    ].filter(Boolean)
    if (missing.length) console.warn(['', ...missing.map((m) => `  ${m}`), '  See frontend/.env.example.', ''].join('\n'))
  }
  return { plugins: [react(), tailwindcss(), ...(site ? [seo(site)] : [])] }
})
