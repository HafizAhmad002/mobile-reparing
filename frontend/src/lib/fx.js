// The moving parts of fx.css: where the mouse is, and revealing blocks as they are scrolled to.
// Started once for the whole site (main.jsx).

// Everything fx.css lights up under the mouse
const GLOW = [
  '.fx-aurora',
  'main#main > section:not(.wrap)',
  'footer.on-dark',
  ':is(.rounded-xl, .rounded-2xl).border.bg-white',
  ':is(a, button):is(.rounded-lg, .rounded-md).border.bg-white',
  ':is(a, button):is(.bg-accent, .bg-whatsapp, .bg-danger)',
  '.on-dark :is(a, button).bg-white',
].join(',')

// What fades up into place on the public pages
const REVEAL = [
  'main#main section h2',
  'main#main ul.grid > li',
  'main#main ol > li',
  'main#main :is(.rounded-xl, .rounded-2xl).border.bg-white',
].join(',')

function followPointer() {
  let last = null
  let frame = 0
  const paint = () => {
    frame = 0
    // A card inside a lit band: both get the light
    for (let el = last.target.closest?.(GLOW); el; el = el.parentElement?.closest(GLOW)) {
      const box = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${last.clientX - box.left}px`)
      el.style.setProperty('--my', `${last.clientY - box.top}px`)
    }
  }
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return
    last = e
    frame ||= requestAnimationFrame(paint)
  }, { passive: true })
}

function revealOnScroll() {
  if (!window.IntersectionObserver || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const seen = new WeakSet()
  const show = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue
      show.unobserve(target)
      // Neighbours follow one another
      const place = [...target.parentElement.children].indexOf(target)
      target.animate(
        [{ opacity: 0, translate: '0 28px' }, { opacity: 1, translate: '0 0' }],
        { duration: 600, delay: (place % 6) * 80, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' },
      )
      delete target.dataset.reveal
    }
  }, { rootMargin: '0px 0px -40px 0px' })

  let frame = 0
  const scan = () => {
    frame = 0
    for (const el of document.querySelectorAll(REVEAL)) {
      if (seen.has(el)) continue
      seen.add(el)
      // What is already on screen stays as it is, so nothing blinks. Blocks that animate
      // themselves, or sit inside one that is waiting, are left alone.
      if (el.getBoundingClientRect().top < window.innerHeight || el.parentElement.closest('[data-reveal], [style*="opacity"]')) continue
      el.dataset.reveal = 'wait'
      show.observe(el)
    }
  }
  // Pages, lists and reviews arrive after the first draw
  new MutationObserver(() => { frame ||= requestAnimationFrame(scan) }).observe(document.body, { childList: true, subtree: true })
  scan()
}

export function startFx() {
  followPointer()
  revealOnScroll()
}
