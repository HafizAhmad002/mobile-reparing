import { lowestPhonePrice, money } from './prices'

// The 8 repair services. `image` is a photo for the Services page (public/images/services). `icon` is a lucide-react icon name (see components/ui/Icon.jsx).
// `price` ("From £…") is the lowest phone price on the client's list, so it follows data/prices.js.
// Speaker & mic has no listed price: the check is free and the repair is quoted.
// Parts are replacement parts sourced locally (not original).

const from = (issue) => money(lowestPhonePrice(issue) ?? 0)

export const services = [
  {
    id: 'screen',
    name: 'Screen replacement',
    short: 'Cracked, dead pixels or unresponsive touch.',
    long: 'We replace cracked, flickering or unresponsive screens at your door and test the touch before we leave.',
    tags: ['Cracked screen', 'Touch issues', 'Display'],
    priceLabel: 'From',
    get price() { return from('screen') },
    icon: 'Smartphone',
    image: '/images/services/screen.webp',
  },
  {
    id: 'battery',
    name: 'Battery replacement',
    short: 'Fast draining, swelling or random shutdowns.',
    long: 'A fresh battery brings back a full day of use. Swollen or fast-draining batteries are swapped on the spot.',
    tags: ['Battery drain', 'Swelling', 'Shutdowns'],
    priceLabel: 'From',
    get price() { return from('battery') },
    icon: 'BatteryCharging',
    image: '/images/services/battery.webp',
  },
  {
    id: 'charging-port',
    name: 'Charging port',
    short: 'Not charging, loose cable or slow charging.',
    long: 'We clean or replace the charging port so your phone charges reliably again.',
    tags: ['Not charging', 'Loose cable', 'Slow charging'],
    priceLabel: 'From',
    get price() { return from('charging-port') },
    icon: 'PlugZap',
    image: '/images/services/charging-port.webp',
  },
  {
    id: 'camera',
    name: 'Camera repair',
    short: 'Blurry photos, cracked lens or black screen.',
    long: 'Front or rear camera faults fixed, including cracked lenses and focus problems.',
    tags: ['Blurry photos', 'Cracked lens', 'Black screen'],
    priceLabel: 'From',
    get price() { return from('camera') },
    icon: 'Camera',
    image: '/images/services/camera.webp',
  },
  {
    id: 'back-glass',
    name: 'Back glass',
    short: 'Shattered or chipped back panel.',
    long: 'Cracked back glass replaced so your phone looks tidy and the back is safe to hold again.',
    tags: ['Cracked back', 'Chipped glass'],
    priceLabel: 'From',
    get price() { return from('back-glass') },
    icon: 'Layers',
    image: '/images/services/back-glass.webp',
  },
  {
    id: 'water-damage',
    name: 'Water damage',
    short: 'Dropped in water? Act fast.',
    long: 'We open, clean and dry the phone, then test every part. Call us as soon as possible for the best result.',
    tags: ['Liquid damage', 'Not turning on'],
    priceLabel: 'Diagnosis',
    price: 'Free',
    icon: 'Droplets',
    image: '/images/services/water-damage.webp',
  },
  {
    id: 'speaker-mic',
    name: 'Speaker & mic',
    short: 'Muffled sound, no audio or callers cannot hear you.',
    long: 'Speaker, earpiece and microphone faults diagnosed and repaired.',
    tags: ['No sound', 'Muffled', 'Mic not working'],
    priceLabel: 'Diagnosis',
    price: 'Free',
    icon: 'Mic',
    image: '/images/services/speaker-mic.webp',
  },
  {
    id: 'software-data',
    name: 'Software & data',
    short: 'Slow phone, boot loops, data recovery.',
    long: 'Software fixes, updates and data backup or recovery, handled with care for your privacy.',
    tags: ['Boot loop', 'Data recovery', 'Slow phone'],
    priceLabel: 'Diagnosis',
    price: 'Free',
    icon: 'HardDrive',
    image: '/images/services/software-data.webp',
  },
]
