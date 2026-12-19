// The 8 popular repairs shown on the Home and Services pages.
// `key` is the address on the Services page (/services#camera). `issue` is the repair the booking
// page knows (data/services.js) — speaker and microphone are one repair there.
import { BatteryCharging, Camera, Droplet, Layers, Mic, Plug, Smartphone, Volume2 } from 'lucide-react'
import { services } from './services'

const repair = (key, issue, Icon, name, more) => {
  const service = services.find((s) => s.id === issue)
  return {
    key,
    issue,
    Icon,
    name,
    get price() { return service.priceLabel === 'From' ? `From ${service.price}` : 'Free check' },
    image: key === 'microphone' ? null : service.image,
    alt: key === 'microphone' ? null : service.alt,
    ...more,
  }
}

export const repairs = [
  repair('screen', 'screen', Smartphone, 'Screen replacement', {
    home: 'Cracked glass, dead pixels or touch not responding.',
    text: 'Cracked glass, lines or touch not responding — replaced and tested.',
    long: 'We replace cracked, flickering or unresponsive screens at your door, then test the picture and touch with you before we leave.',
    signs: ['Cracked or smashed glass', 'Lines or black patches', 'Touch not responding', 'Flickering display'],
  }),
  repair('battery', 'battery', BatteryCharging, 'Battery replacement', {
    home: 'Fast draining, swelling or random shutdowns.',
    text: 'Fast drain, swelling or random shutdowns — a full day of charge again.',
    long: 'A fresh battery brings back a full day of use. Swollen or fast-draining batteries are swapped on the spot.',
    signs: ['Drains very fast', 'Switches off at random', 'Back or screen lifting', 'Gets hot while charging'],
  }),
  repair('charging-port', 'charging-port', Plug, 'Charging port repair', {
    home: 'Not charging, loose cable or slow charging.',
    text: 'Loose cable, slow or no charging — port cleaned or replaced.',
    long: 'We clean or replace the charging port so your phone charges reliably again.',
    signs: ['Not charging', 'Cable falls out', 'Charges only at an angle', 'Very slow charging'],
  }),
  repair('camera', 'camera', Camera, 'Camera repair', {
    home: 'Blurry photos, cracked lens or black camera screen.',
    text: 'Blurry photos, cracked lens or a black camera screen.',
    long: 'Front or rear camera faults fixed, including cracked lenses and focus problems.',
    signs: ['Blurry photos', 'Cracked lens', 'Black camera screen', 'Will not focus'],
  }),
  repair('water-damage', 'water-damage', Droplet, 'Water damage repair', {
    home: 'Dropped it in water? Switch it off and call us.',
    text: 'Board opened, cleaned and dried, then every part tested.',
    long: 'We open, clean and dry the phone, then test every part. Switch it off, do not charge it, and contact us as soon as possible.',
    signs: ['Will not turn on', 'Moisture under the screen', 'Strange sounds', 'Charging warning'],
  }),
  repair('speaker', 'speaker-mic', Volume2, 'Speaker repair', {
    home: 'Muffled sound, crackling or no audio.',
    text: 'Muffled, crackling or silent earpiece and loudspeaker.',
    long: 'Loudspeaker and earpiece faults are checked for free, then cleaned or replaced.',
    signs: ['No sound', 'Muffled calls', 'Crackling at high volume', 'Ringtone very quiet'],
  }),
  repair('microphone', 'speaker-mic', Mic, 'Microphone repair', {
    home: 'Callers can’t hear you or voice notes are silent.',
    text: 'Callers can’t hear you or voice notes are silent.',
    long: 'Microphone faults are checked for free, then cleaned or replaced.',
    signs: ['Callers cannot hear you', 'Silent voice notes', 'Videos have no sound', 'Works only on speaker'],
  }),
  repair('back-glass', 'back-glass', Layers, 'Back glass replacement', {
    home: 'Shattered or chipped back panel.',
    text: 'Shattered or chipped back panel replaced safely.',
    long: 'Cracked back glass is replaced so your phone looks tidy and is safe to hold again.',
    signs: ['Shattered back', 'Chipped corners', 'Sharp edges', 'Camera surround cracked'],
  }),
]
