// Pages for single repair services, e.g. /services/screen-repair. To add one, copy an entry below
// and change the words; the page, the sitemap, the search-engine tags and the page's own
// .html file all come from this list.
//
// Keep this file plain data (no imports): the build reads it too.
//
// Tokens are filled in with real values when the page is shown:
//   {from}      the lowest price on our price list for this repair (e.g. £25)
//   {warranty}  the warranty length set in Admin (e.g. 3-month)
// Only write what the website already states elsewhere: no ratings, no review counts, no invented prices.
// Prices in the table are read from the price list (data/priceList.json), never typed here.

export const servicePages = [
  {
    slug: 'screen-repair',
    name: 'Screen Repair',
    repairKey: 'screen', // the card on /services and the home page that opens this page
    issue: 'screen', // the repair the price list and the booking page know it by
    metaTitle: 'Phone Screen Repair Manchester | We Come to You | FixZeno',
    metaDescription: 'Cracked phone screen? Doorstep iPhone, Samsung & Android screen repair across Manchester. From {from}, no fix no fee, {warranty} warranty.',
    h1: 'Phone Screen Repair in Manchester',
    lead: 'Cracked, black or not responding? We replace your phone screen at your door and test it with you before we leave.',
    cta: 'Book a screen repair',
    backdrop: 'cracked',

    introTitle: 'Screen repair that comes to you',
    intro: [
      'A cracked screen is one of the most common phone problems, and one of the easiest to put right. FixZeno comes to your home, office or café across Manchester and replaces the screen in front of you. There is no shop to visit, no queue and no posting your phone away.',
      'We repair iPhone, Samsung, Google Pixel and many other Android phones, and tablets too. Your price is agreed with you before any work starts, and you pay after the repair, once you have checked that everything works.',
      'Most screen repairs are finished in one visit, so you are not without your phone for long. We bring the tools and the replacement parts with us. Most repairs do not touch your data, and you can watch every step.',
    ],

    signsTitle: 'Signs your screen needs repair',
    signsLead: 'Not sure? A free check will tell us what is wrong. Look out for:',
    signs: [
      { icon: 'cracked', title: 'Cracked or shattered glass', text: 'Cracks, chips or a spider web across the glass. A small crack can spread with everyday use.' },
      { icon: 'black', title: 'Black or flickering display', text: 'The screen stays dark or flickers, even though the phone still rings or vibrates.' },
      { icon: 'lines', title: 'Lines or dead pixels', text: 'Coloured lines, patches or spots that do not light up.' },
      { icon: 'touch', title: 'Touch not responding', text: 'The screen ignores your taps, or reacts in the wrong place.' },
    ],

    phonesTitle: 'Phones we repair',
    phonesLead: 'We replace screens on all the main phone brands. Pick yours to start a booking.',
    // label: shown to the customer. rows: where its prices are read from in priceList.json.
    // brand: the name the booking page knows it by (blank: no brand is chosen for the customer).
    groups: [
      { label: 'iPhone', brand: 'Apple', rows: 'iphone' },
      { label: 'Samsung', brand: 'Samsung', rows: 'samsung' },
      { label: 'Google Pixel', brand: 'Google Pixel', rows: 'pixel' },
      { label: 'OnePlus', brand: 'OnePlus', rows: 'oneplus' },
      { label: 'OPPO', brand: 'Oppo', rows: 'oppo' },
      { label: 'Motorola', brand: 'Motorola', rows: 'motorola' },
      { label: 'Xiaomi, Redmi and POCO', brand: 'Xiaomi', rows: 'xiaomi' },
      { label: 'HONOR and Huawei', brand: 'Honor', rows: 'honor' },
      { label: 'realme, TECNO, Infinix, itel and Nokia', brand: '', rows: 'budget' },
      { label: 'Tablets', brand: '', rows: 'tablet', kind: 'tablet' },
    ],
    phonesNote: 'Another brand? We repair those too. Choose it on the booking page or message us.',

    pricesTitle: 'Screen repair prices',
    pricesLead: 'Screen repairs start from {from}. The price depends on your phone model.',
    pricesNote: 'Your exact price is agreed with you before we start. Diagnosis is free.',

    howTitle: 'How a screen repair works',
    how: [
      { title: 'Book online', text: 'Choose your phone and Screen replacement, see the price and pick a time that suits you.' },
      { title: 'We come to you', text: 'A technician arrives at your home, office or café.' },
      { title: 'We replace and test', text: 'The new screen is fitted in front of you, and we check the picture and touch with you before we leave.' },
      { title: 'You pay after', text: 'Pay once you are happy. If we cannot fix it, you do not pay for the repair.' },
    ],
    howNote: 'No fix, no fee. Every repair comes with a {warranty} warranty on the part and the work.',

    areasTitle: 'Areas we cover',
    areasLead: 'We visit Manchester and nearby areas such as Salford, Stockport, Sale and Altrincham. See the full list on our Areas page.',

    faqTitle: 'Screen repair questions',
    faqs: [
      { q: 'How long does a screen repair take?', a: 'Most screen repairs are finished in one visit. If a job needs more time, we tell you before we start.' },
      { q: 'Do I pay before or after the repair?', a: 'After. You pay once the repair is done and you have checked that your phone works. Your price is agreed with you before any work begins.' },
      { q: 'Do you use original parts?', a: 'No. We use quality replacement parts sourced locally, and we test each one before fitting. That keeps repairs affordable. We will always tell you what part is going in.' },
      { q: 'What if you cannot fix my phone?', a: 'If we cannot fix it, you do not pay for the repair. Diagnosis is free.' },
      { q: 'Is there a warranty on a screen repair?', a: 'Yes. Every repair comes with a {warranty} warranty covering the replacement part and the work.' },
    ],

    closing: { title: 'Ready to get your screen fixed?', text: 'Choose your phone, see the price and book a visit.' },
  },
]

export const servicePageFor = (repairKey) => servicePages.find((p) => p.repairKey === repairKey)
export const servicePath = (page) => `/services/${page.slug}`
