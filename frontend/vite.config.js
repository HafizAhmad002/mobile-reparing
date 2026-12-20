import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createServer, defineConfig, loadEnv } from 'vite'

// Public pages for the sitemap. Admin, receipts and a customer's own tracking page are left out.
const PAGES = ['/', '/services', '/prices', '/book', '/track', '/shop', '/areas', '/about', '/contact', '/faq', '/blog', '/privacy', '/terms']

// The pages in src/data/servicePages.js (e.g. /services/screen-repair), read the same way the
// website reads them, so the sitemap and each page's own .html file always match the page.
async function loadServicePages(root, siteFromEnv) {
  const loader = await createServer({ configFile: false, root, logLevel: 'silent', appType: 'custom', server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } })
  try {
    const { servicePages, servicePath } = await loader.ssrLoadModule('/src/data/servicePages.js')
    const { servicePageSeo, jsonLdText, DEFAULT_SITE } = await loader.ssrLoadModule('/src/lib/servicePageSeo.js')
    const site = siteFromEnv || DEFAULT_SITE // a build without VITE_SITE_URL (a preview) still gets the real address
    return servicePages.map((page) => {
      const seo = servicePageSeo(page, site)
      return { path: servicePath(page), ...seo, jsonLd: seo.jsonLd.map(({ key, data }) => ({ key, text: jsonLdText(data) })) }
    })
  } finally {
    await loader.close()
  }
}

// Read once per build (the sitemap and the page files both use it)
let servicePagesRead
const servicePagesFor = (root, site) => (servicePagesRead ??= loadServicePages(root, site))

// Page title, description, address and structured data for one page, written into a copy of the
// built index.html. The website changes the same tags again once it starts, so they always agree.
function pageHtml(html, page) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
  const swap = (pattern, text, what) => {
    if (!pattern.test(html)) throw new Error(`index.html has no ${what} to replace for ${page.path}`)
    html = html.replace(pattern, () => text)
  }
  swap(/<title>[\s\S]*?<\/title>/, `<title>${esc(page.title)}</title>`, '<title>')
  swap(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/, `<meta name="description" content="${esc(page.description)}" />`, 'description')
  const tags = [
    `<link rel="canonical" href="${esc(page.url)}" />`,
    `<meta property="og:title" content="${esc(page.title)}" />`,
    `<meta property="og:url" content="${esc(page.url)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    ...page.jsonLd.map(({ key, text }) => `<script type="application/ld+json" data-jsonld="${key}">${text}</script>`),
  ]
  return html.replace(/[ \t]*<\/head>/, () => `${tags.map((tag) => `    ${tag}\n`).join('')}  </head>`)
}

// Search engines and link previews need full addresses, so these are only written once the
// website's address is known (VITE_SITE_URL).
function seo(site) {
  let root = process.cwd()
  let servicePages = []
  return {
    name: 'fixzeno-seo',
    apply: 'build',
    configResolved(config) {
      root = config.root
    },
    async buildStart() {
      servicePages = await servicePagesFor(root, site)
    },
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
      const urls = [...PAGES.map((p) => `${site}${p}`), ...servicePages.map((p) => p.url)].map((loc) => `  <url><loc>${loc}</loc></url>`).join('\n')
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

// Each service page also gets its own file (services/<name>/index.html): the same website, but a
// search engine, a link preview or anyone reading the raw HTML sees that page's own title,
// description, address and structured data at once. Written on every build, even without
// VITE_SITE_URL (a preview), using the website's real address.
function servicePageFiles(site) {
  let root = process.cwd()
  let outDir = ''
  let pages = []
  return {
    name: 'fixzeno-service-pages',
    apply: 'build',
    configResolved(config) {
      root = config.root
      outDir = path.resolve(config.root, config.build.outDir)
    },
    async buildStart() {
      pages = await servicePagesFor(root, site)
      // Static hosts need a rule that sends /services/<name> to its own file, before the catch-all.
      for (const file of ['vercel.json', 'public/_redirects']) {
        const text = fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), 'utf8') : ''
        for (const page of pages) {
          if (!text.includes(`${page.path}/index.html`)) this.warn(`${file} has no rule for ${page.path}: on that host the page would open with the home page's title.`)
        }
      }
    },
    writeBundle() {
      const built = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8')
      for (const page of pages) {
        const folder = path.join(outDir, page.path)
        fs.mkdirSync(folder, { recursive: true })
        fs.writeFileSync(path.join(folder, 'index.html'), pageHtml(built, page))
      }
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
  return { plugins: [react(), tailwindcss(), servicePageFiles(site), ...(site ? [seo(site)] : [])] }
})
