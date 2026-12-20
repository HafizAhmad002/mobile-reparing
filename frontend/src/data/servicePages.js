// Pages for single repair services, e.g. /services/screen-repair. To add one, copy an entry below
// and change the words; the page, the sitemap, the search-engine tags and the page's own
// .html file all come from this list. (Also add the page's address to vercel.json and
// public/_redirects: the build warns if you forget.)
//
// Keep this file plain data (no imports): the build reads it too.
//
// Tokens are filled in with real values when the page is shown:
//   {from}      the lowest price on our price list for this repair (e.g. £25)
//   {warranty}  the warranty length set in Admin (e.g. 3-month)
// Only write what the website already states elsewhere: no ratings, no review counts, no invented prices.
// Prices in the table are read from the price list (data/priceList.json), never typed here.
//
// Optional fields:
//   priceRows        the rows of the price table when they differ from `groups` (the brand buttons).
//                    rows: where the prices are read from (see ROWS in pages/ServicePage.jsx)
//   pricesHighlight  shown instead of a table when the repair has no per-brand price (e.g. "Free check")
//   firstSteps       a short "what to do right now" list
//   related          slugs of other service pages to link to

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
    image: '/images/services/screen.webp',
    imageAlt: 'Cracked phone screen being replaced by a FixZeno technician',
    related: ['battery-replacement', 'charging-port-repair', 'back-glass-replacement'],

    introTitle: 'Screen repair that comes to you',
    intro: [
      'A cracked screen is one of the most common phone problems, and one of the easiest to put right. FixZeno comes to your home, office or café across Manchester and replaces the screen in front of you. There is no shop to visit, no queue and no posting your phone away.',
      'We repair iPhone, Samsung, Google Pixel and many other Android phones, and tablets too. Your price is agreed with you before any work starts, and you pay after the repair, once you have checked that everything works.',
      'Most screen repairs are finished in one visit, so you are not without your phone for long. Most repairs do not touch your data, and you can watch every step.',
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
    areasLead: 'We come to you across Manchester, Salford, Stockport, Sale and nearby. See the full list on our Areas page.',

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

  {
    slug: 'battery-replacement',
    name: 'Battery Replacement',
    repairKey: 'battery',
    issue: 'battery',
    metaTitle: 'Phone Battery Replacement Manchester | We Come to You | FixZeno',
    metaDescription: 'Phone battery draining fast, swelling or shutting down? Doorstep battery replacement across Manchester. From {from}, no fix no fee, {warranty} warranty.',
    h1: 'Phone Battery Replacement in Manchester',
    lead: 'Battery gone by lunchtime or switching off on its own? We fit a fresh battery at your door.',
    cta: 'Book a battery replacement',
    backdrop: 'soldering',
    image: '/images/services/battery.webp',
    imageAlt: 'Phone battery being replaced during a doorstep repair in Manchester',
    related: ['screen-repair', 'charging-port-repair', 'water-damage-repair'],

    introTitle: 'A fresh battery, fitted at your door',
    intro: [
      'Batteries wear out with every charge. After a couple of years most phones hold noticeably less than when they were new, and a new battery is the cheapest way to make an older phone feel new again.',
      'FixZeno comes to your home, office or café across Manchester and swaps the battery in front of you. Most battery repairs are finished in one visit, and your price is agreed with you before any work begins.',
    ],

    signsTitle: 'Signs your battery needs replacing',
    signsLead: 'These are the usual signs of a worn-out battery:',
    signs: [
      { icon: 'battery', title: 'Draining much faster', text: 'You are charging more often than before, and the percentage drops quickly.' },
      { icon: 'power', title: 'Switching off at random', text: 'The phone shuts down at 20 to 30%, or the percentage jumps suddenly.' },
      { icon: 'hot', title: 'Hot while charging', text: 'The phone gets noticeably warm on the charger.' },
      { icon: 'swell', title: 'Screen or back lifting', text: 'A swollen battery pushes the back or screen up. Stop charging and get in touch the same day.' },
    ],

    phonesTitle: 'Phones we repair',
    phonesLead: 'We replace batteries in the main phone brands and in tablets. Pick yours to start a booking.',
    groups: [
      { label: 'iPhone', brand: 'Apple', rows: 'iphone' },
      { label: 'Samsung', brand: 'Samsung', rows: 'samsung' },
      { label: 'Google Pixel', brand: 'Google Pixel', rows: 'pixel' },
      { label: 'OnePlus', brand: 'OnePlus', rows: 'oneplus' },
      { label: 'OPPO', brand: 'Oppo', rows: 'oppo' },
      { label: 'Motorola', brand: 'Motorola', rows: 'motorola' },
      { label: 'Xiaomi, Redmi and POCO', brand: 'Xiaomi', rows: 'xiaomi' },
      { label: 'HONOR and Huawei', brand: 'Honor', rows: 'honor' },
      { label: 'Other Android phones', brand: '', rows: 'android' },
      { label: 'Tablets', brand: '', rows: 'tablet', kind: 'tablet' },
    ],
    phonesNote: 'Another brand? We repair those too. Choose it on the booking page or message us.',

    pricesTitle: 'Battery replacement prices',
    pricesLead: 'Battery replacements start from {from}. The price depends on your phone model.',
    pricesNote: 'Your exact price is agreed with you before we start. Diagnosis is free.',

    howTitle: 'How a battery replacement works',
    how: [
      { title: 'Book online', text: 'Choose your phone and Battery replacement, see the price and pick a time that suits you.' },
      { title: 'We come to you', text: 'A technician arrives at your home, office or café.' },
      { title: 'We fit the new battery', text: 'The worn battery comes out and a quality replacement goes in, while you watch.' },
      { title: 'You pay after', text: 'Check your phone, then pay once you are happy. If we cannot fix it, you do not pay for the repair.' },
    ],
    howNote: 'No fix, no fee. Every repair comes with a {warranty} warranty on the part and the work.',

    areasTitle: 'Areas we cover',
    areasLead: 'We come to you across Manchester, Salford, Stockport, Sale and nearby. See the full list on our Areas page.',

    faqTitle: 'Battery replacement questions',
    faqs: [
      { q: 'How long does a battery replacement take?', a: 'Most battery repairs are finished in one visit. If a job needs more time, we tell you before we start.' },
      { q: 'Is a swollen battery dangerous?', a: 'A swollen battery is a safety risk. If the screen or back is lifting, stop charging the phone and get in touch the same day.' },
      { q: 'Do you fit original batteries?', a: 'No. We use quality replacement parts sourced locally, and we test each one before fitting. That keeps repairs affordable. We will always tell you what part is going in.' },
      { q: 'How can I make my battery last longer?', a: 'Keep your phone away from heat, such as a car dashboard or under a pillow while charging, and use a good-quality cable and plug.' },
      { q: 'Is there a warranty on a new battery?', a: 'Yes. Every repair comes with a {warranty} warranty covering the replacement part and the work.' },
    ],

    closing: { title: 'Ready for a fresh battery?', text: 'Choose your phone, see the price and book a visit.' },
  },

  {
    slug: 'charging-port-repair',
    name: 'Charging Port Repair',
    repairKey: 'charging-port',
    issue: 'charging-port',
    metaTitle: 'Charging Port Repair Manchester | We Come to You | FixZeno',
    metaDescription: 'Phone not charging, loose cable or slow charging? Doorstep charging port repair across Manchester. From {from}, no fix no fee, {warranty} warranty.',
    h1: 'Phone Charging Port Repair in Manchester',
    lead: 'Phone not charging, or only at the right angle? We clean or replace the charging port at your door.',
    cta: 'Book a charging port repair',
    backdrop: 'board',
    image: '/images/services/charging-port.webp',
    imageAlt: 'Charging port of an opened phone being repaired with fine tweezers',
    related: ['battery-replacement', 'screen-repair', 'water-damage-repair'],

    introTitle: 'Charging problems fixed at your door',
    intro: [
      'A phone that will not charge is not always a battery problem. Sometimes the cause is the charging port itself. We clean or replace the port so your phone charges reliably again.',
      'FixZeno comes to your home, office or café across Manchester and does the repair in front of you. Your price is agreed with you before any work starts, and you pay after the repair, once you have checked that your phone works.',
    ],

    signsTitle: 'Signs your charging port needs repair',
    signsLead: 'If you have to fight with the cable, look out for:',
    signs: [
      { icon: 'noplug', title: 'Not charging', text: 'You plug in and nothing happens, or it only charges now and then.' },
      { icon: 'unplug', title: 'Cable falls out', text: 'The cable feels loose and will not stay in.' },
      { icon: 'plug', title: 'Charges only at an angle', text: 'You have to hold or twist the cable to get it to charge.' },
      { icon: 'gauge', title: 'Very slow charging', text: 'It takes far longer than it used to.' },
    ],

    phonesTitle: 'Phones we repair',
    phonesLead: 'We repair charging ports on the main phone brands and on tablets. Pick yours to start a booking.',
    groups: [
      { label: 'iPhone', brand: 'Apple', rows: 'iphone' },
      { label: 'Samsung', brand: 'Samsung', rows: 'samsung' },
      { label: 'Google Pixel', brand: 'Google Pixel', rows: 'pixel' },
      { label: 'OnePlus', brand: 'OnePlus', rows: 'oneplus' },
      { label: 'OPPO', brand: 'Oppo', rows: 'oppo' },
      { label: 'Motorola', brand: 'Motorola', rows: 'motorola' },
      { label: 'Xiaomi, Redmi and POCO', brand: 'Xiaomi', rows: 'xiaomi' },
      { label: 'HONOR and Huawei', brand: 'Honor', rows: 'honor' },
      { label: 'Other Android phones', brand: '', rows: 'android' },
      { label: 'Tablets', brand: '', rows: 'tablet', kind: 'tablet' },
    ],
    phonesNote: 'Another brand? We repair those too. Choose it on the booking page or message us.',

    pricesTitle: 'Charging port repair prices',
    pricesLead: 'Charging port repairs start from {from}. The price depends on your phone model.',
    pricesNote: 'Your exact price is agreed with you before we start. Diagnosis is free.',

    howTitle: 'How a charging port repair works',
    how: [
      { title: 'Book online', text: 'Choose your phone and Charging port, see the price and pick a time.' },
      { title: 'We come to you', text: 'A technician arrives at your home, office or café.' },
      { title: 'We clean or replace the port', text: 'We look at the port and clean it or replace it, then test charging with you.' },
      { title: 'You pay after', text: 'Pay once your phone charges properly. If we cannot fix it, you do not pay for the repair.' },
    ],
    howNote: 'No fix, no fee. Every repair comes with a {warranty} warranty on the part and the work.',

    areasTitle: 'Areas we cover',
    areasLead: 'We come to you across Manchester, Salford, Stockport, Sale and nearby. See the full list on our Areas page.',

    faqTitle: 'Charging port questions',
    faqs: [
      { q: 'Do you clean the port or replace it?', a: 'We clean or replace the charging port, whichever your phone needs. Your price is agreed with you before any work begins.' },
      { q: 'How do I know if it is the port and not the cable?', a: 'A free check will tell us. Diagnosis is free, and if we cannot fix the problem you do not pay for the repair.' },
      { q: 'Do you use original parts?', a: 'No. We use quality replacement parts sourced locally, and we test each one before fitting. That keeps repairs affordable. We will always tell you what part is going in.' },
      { q: 'Do I pay before or after the repair?', a: 'After. You pay once the repair is done and you have checked that your phone charges. Your price is agreed with you before any work begins.' },
      { q: 'Is there a warranty on a charging port repair?', a: 'Yes. Every repair comes with a {warranty} warranty covering the replacement part and the work.' },
    ],

    closing: { title: 'Ready to charge again?', text: 'Choose your phone, see the price and book a visit.' },
  },

  {
    slug: 'water-damage-repair',
    name: 'Water Damage Repair',
    repairKey: 'water-damage',
    issue: 'water-damage',
    metaTitle: 'Water Damage Phone Repair Manchester | FixZeno',
    metaDescription: 'Phone dropped in water? Switch it off and book a free check. Doorstep water damage repair across Manchester. No fix, no fee, {warranty} warranty.',
    h1: 'Water Damaged Phone Repair in Manchester',
    lead: 'Dropped your phone in water? Switch it off, do not charge it and get in touch. The check is free.',
    cta: 'Book a water damage repair',
    backdrop: 'waves',
    image: '/images/services/water-damage.webp',
    imageAlt: 'Water-damaged phone circuit board being cleaned with a brush',
    related: ['screen-repair', 'battery-replacement', 'charging-port-repair'],

    introTitle: 'Act fast if your phone got wet',
    intro: [
      'A phone that has been in water needs attention quickly. The best thing you can do is get it opened, cleaned and dried properly as soon as possible.',
      'FixZeno comes to your home, office or café across Manchester. We open, clean and dry the phone, then test every part. We cannot promise a result before we have looked at it, and if we cannot fix it, you do not pay for the repair.',
    ],

    firstSteps: {
      title: 'What to do right now',
      items: [
        { title: 'Switch it off', text: 'Take the phone out of the water and switch it off straight away. Remove the case, the SIM tray and any memory card, then pat the outside dry with a cloth.' },
        { title: 'Do not charge it', text: 'Do not plug it in, and do not press buttons to see if it still works.' },
        { title: 'Skip the rice', text: 'A bag of rice does very little and can push dust into the ports.' },
        { title: 'Get in touch', text: 'Message us as soon as you can and we will come to you.' },
      ],
    },

    signsTitle: 'Signs of water damage',
    signsLead: 'Even if the phone seems to work, look out for:',
    signs: [
      { icon: 'power', title: 'Will not turn on', text: 'The phone is dead or will not switch on after getting wet.' },
      { icon: 'droplet', title: 'Moisture under the screen', text: 'Fog, droplets or marks show up behind the glass.' },
      { icon: 'sound', title: 'Strange sounds', text: 'The phone makes sounds it did not make before.' },
      { icon: 'alert', title: 'Charging warning', text: 'The phone shows a warning when you plug in the charger.' },
    ],

    phonesTitle: 'Phones we repair',
    phonesLead: 'We check water damaged phones of all the main brands. Pick yours to start a booking.',
    groups: [
      { label: 'iPhone', brand: 'Apple' },
      { label: 'Samsung', brand: 'Samsung' },
      { label: 'Google Pixel', brand: 'Google Pixel' },
      { label: 'OnePlus', brand: 'OnePlus' },
      { label: 'OPPO', brand: 'Oppo' },
      { label: 'Motorola', brand: 'Motorola' },
      { label: 'Xiaomi, Redmi and POCO', brand: 'Xiaomi' },
      { label: 'HONOR and Huawei', brand: 'Honor' },
      { label: 'Tablets', brand: '', kind: 'tablet' },
    ],
    phonesNote: 'Another brand? We check those too. Choose it on the booking page or message us.',

    pricesTitle: 'Water damage check and price',
    pricesLead: 'The check is free, so you know what is wrong before you decide.',
    priceRows: [],
    pricesHighlight: 'Free check',
    pricesNote: 'If a repair is needed, your price is agreed with you before any work starts. If we cannot fix your phone, you do not pay for the repair.',

    howTitle: 'How a water damage repair works',
    how: [
      { title: 'Book or message us', text: 'Tell us what happened. Choose your phone and Water damage and pick a time.' },
      { title: 'We come to you', text: 'A technician arrives at your home, office or café.' },
      { title: 'We open, clean and dry', text: 'We open the phone, clean and dry it, then test every part.' },
      { title: 'You pay after', text: 'If we can repair it, you pay once you are happy. If not, you do not pay for the repair.' },
    ],
    howNote: 'The check is free. No fix, no fee. Every repair comes with a {warranty} warranty on the part and the work.',

    areasTitle: 'Areas we cover',
    areasLead: 'We come to you across Manchester, Salford, Stockport, Sale and nearby. See the full list on our Areas page.',

    faqTitle: 'Water damage questions',
    faqs: [
      { q: 'Should I put my wet phone in rice?', a: 'No. A bag of rice does very little and can push dust into the ports. Switch the phone off, do not charge it and get in touch.' },
      { q: 'Should I charge it to see if it still works?', a: 'No. Do not try to charge it and do not press buttons to see if it still works. Power running through a wet board is what causes most permanent damage.' },
      { q: 'Is the water damage check really free?', a: 'Yes. Diagnosis is free. Any repair is agreed with you before work begins.' },
      { q: 'Can you repair every water damaged phone?', a: 'We cannot promise a result before we have looked at your phone. If we cannot fix it, you do not pay for the repair.' },
      { q: 'Is there a warranty on a water damage repair?', a: 'Yes. Every repair comes with a {warranty} warranty covering the replacement part and the work.' },
    ],

    closing: { title: 'Phone got wet? Get in touch', text: 'Book a free check and we will come to you.' },
  },

  {
    slug: 'back-glass-replacement',
    name: 'Back Glass Replacement',
    repairKey: 'back-glass',
    issue: 'back-glass',
    metaTitle: 'Back Glass Replacement Manchester | We Come to You | FixZeno',
    metaDescription: 'Shattered or chipped phone back glass? Doorstep back glass replacement across Manchester, tidy and safe to hold again. From {from}, no fix no fee, {warranty} warranty.',
    h1: 'Phone Back Glass Replacement in Manchester',
    lead: 'Shattered or chipped back panel? We replace it at your door so the back is tidy and safe to hold again.',
    cta: 'Book a back glass replacement',
    backdrop: 'cracked',
    image: '/images/services/back-glass.webp',
    imageAlt: 'Shattered phone back glass being removed with repair tools',
    related: ['screen-repair', 'camera-repair', 'battery-replacement'],

    introTitle: 'A tidy back, fitted at your door',
    intro: [
      'A cracked back does not always stop a phone working, but it looks untidy and the edges can be sharp. We replace the back glass so your phone looks tidy and the back is safe to hold again.',
      'FixZeno comes to your home, office or café across Manchester and does the repair in front of you. Your price is agreed with you before any work starts, and you pay after the repair, once you are happy with the result.',
    ],

    signsTitle: 'Signs your back glass needs replacing',
    signsLead: 'Take a look at the back of your phone for:',
    signs: [
      { icon: 'layers', title: 'Shattered back', text: 'The glass is cracked in several places or coming apart.' },
      { icon: 'cracked', title: 'Chipped corners', text: 'Pieces have broken off at the corners or edges.' },
      { icon: 'alert', title: 'Sharp edges', text: 'You can feel rough or sharp glass when you hold the phone.' },
      { icon: 'lens', title: 'Camera surround cracked', text: 'The glass around the camera is cracked.' },
    ],

    phonesTitle: 'Phones we repair',
    phonesLead: 'We replace back glass on the main phone brands. Pick yours to start a booking.',
    groups: [
      { label: 'iPhone', brand: 'Apple' },
      { label: 'Samsung', brand: 'Samsung' },
      { label: 'Google Pixel', brand: 'Google Pixel' },
      { label: 'OnePlus', brand: 'OnePlus' },
      { label: 'OPPO', brand: 'Oppo' },
      { label: 'Motorola', brand: 'Motorola' },
      { label: 'Xiaomi, Redmi and POCO', brand: 'Xiaomi' },
      { label: 'HONOR and Huawei', brand: 'Honor' },
    ],
    phonesNote: 'Another brand? We repair those too. Choose it on the booking page or message us.',

    pricesTitle: 'Back glass replacement prices',
    pricesLead: 'Back glass replacements start from {from}. The price depends on your phone.',
    priceRows: [
      { label: 'iPhone', rows: 'iphone' },
      { label: 'Android phones', rows: 'android' },
    ],
    pricesNote: 'Your exact price is agreed with you before we start. Diagnosis is free.',

    howTitle: 'How a back glass replacement works',
    how: [
      { title: 'Book online', text: 'Choose your phone and Back glass, see the price and pick a time that suits you.' },
      { title: 'We come to you', text: 'A technician arrives at your home, office or café.' },
      { title: 'We replace the glass', text: 'The broken back comes off and a new one goes on, and you can watch the repair.' },
      { title: 'You pay after', text: 'Look it over, then pay once you are happy. If we cannot fix it, you do not pay for the repair.' },
    ],
    howNote: 'No fix, no fee. Every repair comes with a {warranty} warranty on the part and the work.',

    areasTitle: 'Areas we cover',
    areasLead: 'We come to you across Manchester, Salford, Stockport, Sale and nearby. See the full list on our Areas page.',

    faqTitle: 'Back glass questions',
    faqs: [
      { q: 'Is it worth replacing a cracked back?', a: 'Cracked back glass is replaced so your phone looks tidy and the back is safe to hold again. Sharp edges are one of the signs it is time.' },
      { q: 'Does the price include the camera glass?', a: 'Our Android price covers the back cover and camera glass. If the camera itself has a fault, see our camera repair page.' },
      { q: 'Do you replace tablet back glass?', a: 'We repair tablets too. Back glass and housing repairs on tablets are quoted: we check the fault and give you a price before any work starts.' },
      { q: 'Do you use original parts?', a: 'No. We use quality replacement parts sourced locally, and we test each one before fitting. That keeps repairs affordable. We will always tell you what part is going in.' },
      { q: 'Is there a warranty on a back glass repair?', a: 'Yes. Every repair comes with a {warranty} warranty covering the replacement part and the work.' },
    ],

    closing: { title: 'Ready to fix that cracked back?', text: 'Choose your phone, see the price and book a visit.' },
  },

  {
    slug: 'camera-repair',
    name: 'Camera Repair',
    repairKey: 'camera',
    issue: 'camera',
    metaTitle: 'Phone Camera Repair Manchester | We Come to You | FixZeno',
    metaDescription: 'Blurry photos, cracked lens or black camera screen? Doorstep phone camera repair across Manchester. From {from}, no fix no fee, {warranty} warranty.',
    h1: 'Phone Camera Repair in Manchester',
    lead: 'Blurry photos, a cracked lens or a black camera screen? We repair front and rear cameras at your door.',
    cta: 'Book a camera repair',
    backdrop: 'camera',
    image: '/images/services/camera.webp',
    imageAlt: 'Phone camera module taken out of a phone for repair',
    related: ['screen-repair', 'back-glass-replacement', 'battery-replacement'],

    introTitle: 'Camera faults fixed at your door',
    intro: [
      'You use your phone camera every day, so a blurry photo, a cracked lens or a black camera screen soon gets in the way. We repair faults on the front and rear camera, including cracked lenses and focus problems.',
      'FixZeno comes to your home, office or café across Manchester and does the repair in front of you. Your price is agreed with you before any work starts, and you pay after the repair, once you have checked that the camera works.',
    ],

    signsTitle: 'Signs your camera needs repair',
    signsLead: 'Open the camera and look out for:',
    signs: [
      { icon: 'photo', title: 'Blurry photos', text: 'Pictures come out soft, even after you wipe the lens.' },
      { icon: 'lens', title: 'Cracked lens', text: 'The glass over the camera is chipped or cracked.' },
      { icon: 'black', title: 'Black camera screen', text: 'The camera opens to a black screen, or will not open at all.' },
      { icon: 'focus', title: 'Will not focus', text: 'The picture keeps searching and never becomes sharp.' },
    ],

    phonesTitle: 'Phones we repair',
    phonesLead: 'We repair cameras on the main phone brands and on tablets. Pick yours to start a booking.',
    groups: [
      { label: 'iPhone', brand: 'Apple' },
      { label: 'Samsung', brand: 'Samsung' },
      { label: 'Google Pixel', brand: 'Google Pixel' },
      { label: 'OnePlus', brand: 'OnePlus' },
      { label: 'OPPO', brand: 'Oppo' },
      { label: 'Motorola', brand: 'Motorola' },
      { label: 'Xiaomi, Redmi and POCO', brand: 'Xiaomi' },
      { label: 'HONOR and Huawei', brand: 'Honor' },
      { label: 'Tablets', brand: '', kind: 'tablet' },
    ],
    phonesNote: 'Another brand? We repair those too. Choose it on the booking page or message us.',

    pricesTitle: 'Camera repair prices',
    pricesLead: 'Camera repairs start from {from}. The price depends on your device.',
    priceRows: [
      { label: 'iPhone (camera lens or rear camera)', rows: 'iphone' },
      { label: 'Tablets', rows: 'tablet' },
    ],
    pricesNote: 'For other phones, we check the fault and give you a price before any work starts. Diagnosis is free.',

    howTitle: 'How a camera repair works',
    how: [
      { title: 'Book online', text: 'Choose your phone and Camera repair, add a note about the fault and pick a time.' },
      { title: 'We come to you', text: 'A technician arrives at your home, office or café.' },
      { title: 'We repair the camera', text: 'We check the camera fault and repair it in front of you, then test it with you.' },
      { title: 'You pay after', text: 'Take a photo to check, then pay once you are happy. If we cannot fix it, you do not pay for the repair.' },
    ],
    howNote: 'No fix, no fee. Every repair comes with a {warranty} warranty on the part and the work.',

    areasTitle: 'Areas we cover',
    areasLead: 'We come to you across Manchester, Salford, Stockport, Sale and nearby. See the full list on our Areas page.',

    faqTitle: 'Camera repair questions',
    faqs: [
      { q: 'Can you fix a cracked camera lens?', a: 'Yes. Front or rear camera faults are fixed, including cracked lenses and focus problems.' },
      { q: 'How much does a camera repair cost?', a: 'iPhone camera repairs are priced in the table above. For other phones, we check the fault and give you a price before any work starts. Diagnosis is free.' },
      { q: 'What if the camera cannot be fixed?', a: 'If we cannot fix it, you do not pay for the repair. Diagnosis is free.' },
      { q: 'Do you use original parts?', a: 'No. We use quality replacement parts sourced locally, and we test each one before fitting. That keeps repairs affordable. We will always tell you what part is going in.' },
      { q: 'Is there a warranty on a camera repair?', a: 'Yes. Every repair comes with a {warranty} warranty covering the replacement part and the work.' },
    ],

    closing: { title: 'Ready to fix your camera?', text: 'Choose your phone, see the price and book a visit.' },
  },
]

export const servicePageFor = (repairKey) => servicePages.find((p) => p.repairKey === repairKey)
export const servicePath = (page) => `/services/${page.slug}`
