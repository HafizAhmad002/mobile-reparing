// Site-wide settings. Phone, WhatsApp, email and hours are filled in by the owner in
// Admin → Settings (see lib/settings.js). Until then the [placeholders] show.
export const SITE = {
  name: 'FixPoint',
  city: 'Manchester',
  country: 'UK',
  currency: '£',
  // The business address, shown in the footer, on the maps, the Contact page and receipts
  address: '181 Oldham Road, Failsworth, Manchester M35 0BX',
  location: { lat: 53.50635, lon: -2.16925 }, // where that postcode is, for the maps
  directions: 'https://www.google.com/maps/search/?api=1&query=181+Oldham+Road%2C+Failsworth%2C+Manchester+M35+0BX',
  price: 'Price on request', // shown wherever a price is not set yet
  whatsapp: 'https://wa.me/[number]',
  phone: '[Phone number]',
  email: '[Email address]',
  phoneLink: 'tel:',
  emailLink: 'mailto:',
  hours: '[Opening hours]',
}

