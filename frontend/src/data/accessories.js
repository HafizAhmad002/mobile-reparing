// Accessories are locally sourced, generic items. NO branded products.
// Prices are set in Admin → Settings and come from the backend.
// Pictures: `image` is a photo in public/images/accessories. If an item has no `image`,
// a drawn illustration is shown instead (components/ui/AccessoryImage.jsx).

// `group` is the tile on the shop page; `rank` is the order under "Recommended".
export const accessories = [
  { id: 'glass', group: 'protectors', rank: 6, image: '/images/accessories/glass.webp', alt: 'Tempered glass screen protector for a phone', category: 'protection', name: 'Tempered glass screen protector', text: 'Clear, scratch-resistant glass. Fitted for you if you like.', icon: 'ShieldCheck', price: null },
  { id: 'case-clear', group: 'cases', rank: 1, image: '/images/accessories/case-clear.webp', alt: 'Clear protective phone case', category: 'protection', name: 'Clear phone case', text: 'Slim see-through case that keeps your phone’s own colour.', icon: 'Smartphone', price: null },
  { id: 'case-rugged', group: 'cases', rank: 7, image: '/images/accessories/case-rugged.webp', alt: 'Shock-proof rugged phone case with raised corners', category: 'protection', name: 'Shock-proof phone case', text: 'Thick corners and a raised edge for drops.', icon: 'ShieldCheck', price: null },
  { id: 'case-wallet', group: 'cases', rank: 9, image: '/images/accessories/case-wallet.webp', alt: 'Flip wallet phone case with card slots', category: 'protection', name: 'Flip wallet case', text: 'Holds a couple of cards and folds into a stand.', icon: 'Layers', price: null },
  { id: 'cable-usbc', group: 'cables', rank: 3, image: '/images/accessories/cable-usbc.webp', alt: 'Braided USB-C charging cable', category: 'charging', name: 'USB-C charging cable', text: 'Strong braided cable for fast charging and data.', icon: 'PlugZap', price: null },
  { id: 'cable-lightning', group: 'cables', rank: 11, image: '/images/accessories/cable-lightning.webp', alt: 'Braided Lightning charging cable for iPhone', category: 'charging', name: 'Lightning charging cable', text: 'Braided cable for older iPhones and iPads.', icon: 'PlugZap', price: null },
  { id: 'charger-wall', group: 'chargers', rank: 2, image: '/images/accessories/charger-wall.webp', alt: 'UK 3-pin wall charger plug with USB output', category: 'charging', name: 'Wall charger plug (UK)', text: 'UK 3-pin plug with USB output. Safety-marked.', icon: 'Zap', price: null },
  { id: 'charger-car', group: 'chargers', rank: 8, image: '/images/accessories/charger-car.webp', alt: 'Dual-port car charger', category: 'charging', name: 'Car charger', text: 'Dual-port charger for the cigarette socket.', icon: 'BatteryCharging', price: null },
  { id: 'powerbank', group: 'powerbanks', rank: 5, image: '/images/accessories/powerbank.webp', alt: 'Portable power bank for charging a phone', category: 'charging', name: 'Power bank', text: 'Portable battery for a couple of full charges.', icon: 'BatteryCharging', price: null },
  { id: 'earphones', group: 'earphones', rank: 4, image: '/images/accessories/earphones.webp', alt: 'Wired earphones with an in-line microphone', category: 'audio', name: 'Wired earphones', text: 'Simple earphones with an in-line mic.', icon: 'Headphones', price: null },
  { id: 'holder', group: 'other', rank: 10, image: '/images/accessories/holder.webp', alt: 'Foldable phone stand for a desk', category: 'extras', name: 'Phone stand / holder', text: 'Foldable stand for your desk or bedside.', icon: 'Smartphone', price: null },
  { id: 'cleaning', group: 'other', rank: 12, image: '/images/accessories/cleaning.webp', alt: 'Phone screen cleaning kit', category: 'extras', name: 'Screen cleaning kit', text: 'Microfibre cloth and cleaning spray.', icon: 'Sparkles', price: null },
]
