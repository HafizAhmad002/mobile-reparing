// Address search, reverse lookup and current location.
// Suggestions while typing come from Photon (free address search on OpenStreetMap data,
// https://photon.komoot.io): no API key needed. It is a free public service and is sometimes down.
// Then postcodes are still suggested (postcodes.io), and whole addresses are looked up with
// OpenStreetMap's own search (Nominatim). Nominatim does not allow suggestions while typing, so it is
// only used for a search the customer asks for, or once after they finish typing.
// Addresses anywhere in the world are found (results nearest Manchester come first); whether we visit
// them is decided elsewhere (lib/areaCheck.js). Outside the UK the country is added to the address.
// To switch to Google Places later, only this file has to change.
import { isUkPostcode, normalisePostcode } from './format'

const PHOTON = 'https://photon.komoot.io'
const NOMINATIM = 'https://nominatim.openstreetmap.org'
const POSTCODES = 'https://api.postcodes.io'
export const MANCHESTER = { lat: 53.4808, lon: -2.2426 }

// A request that gives up after a few seconds, so a slow service never leaves the customer waiting
async function getJson(url, { signal, ms = 4000 } = {}) {
  const ctrl = new AbortController()
  const stop = () => ctrl.abort()
  signal?.addEventListener('abort', stop)
  const timer = setTimeout(stop, ms)
  try {
    const res = await fetch(url, { signal: ctrl.signal })
    if (!res.ok) throw new Error('lookup failed')
    return await res.json()
  } catch (e) {
    // "AbortError" is kept for searches the caller cancelled; running out of time is a failure
    if (e.name === 'AbortError' && !signal?.aborted) throw new Error('lookup timed out')
    throw e
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', stop)
  }
}

// Nominatim result -> the same shape as a Photon one
function fromNominatim(r) {
  const a = r.address || {}
  const street = [a.house_number, a.road].filter(Boolean).join(' ')
  const area = a.suburb || a.neighbourhood || ''
  const town = a.city || a.town || a.village || a.county || ''
  const country = a.country_code === 'gb' ? '' : a.country || ''
  const line1 = street || r.name || area || town
  return {
    id: `${r.osm_type}${r.osm_id}`,
    title: line1,
    subtitle: [area, town, a.postcode, country].filter((x) => x && x !== line1).join(', '),
    address: [...new Set([line1, area, town, country].filter(Boolean))].join(', '),
    postcode: a.postcode || '',
    lat: Number(r.lat),
    lon: Number(r.lon),
  }
}

// Photon result -> { id, title, subtitle, address, postcode, lat, lon }
// withName: false drops a shop / building name (used for "my location": people want their street, not the cafe next door)
function toPlace(f, withName = true) {
  const p = f.properties || {}
  const street = [p.housenumber, p.street].filter(Boolean).join(' ')
  const name = withName && p.name && p.name !== p.street ? p.name : ''
  const area = p.district || p.locality || p.suburb || ''
  const town = p.city || p.town || p.village || p.county || ''
  const country = p.countrycode === 'GB' ? '' : p.country || ''
  const line1 = [name, street].filter(Boolean).join(', ') || area || town || country
  const parts = [line1, area !== line1 ? area : '', town !== line1 ? town : '', country !== line1 ? country : ''].filter(Boolean)
  const [lon, lat] = f.geometry?.coordinates || []
  return {
    id: `${p.osm_type}${p.osm_id}`,
    title: line1,
    subtitle: [area, town, p.postcode, country].filter((x) => x && x !== line1).join(', '),
    address: [...new Set(parts)].join(', '),
    postcode: p.postcode || '',
    lat,
    lon,
  }
}

// After Photon fails it is left alone for a few minutes, so nobody waits for it again on every key
let photonDownUntil = 0
async function askPhoton(path, signal) {
  if (Date.now() < photonDownUntil) throw new Error('lookup unavailable')
  try {
    return await getJson(`${PHOTON}${path}`, { signal, ms: 3000 })
  } catch (e) {
    if (e.name !== 'AbortError') photonDownUntil = Date.now() + 180_000
    throw e
  }
}

const unique = (places) => {
  const seen = new Set()
  return places.filter((p) => p.title && !seen.has(p.address) && seen.add(p.address))
}

async function photonSearch(text, signal) {
  const q = new URLSearchParams({ q: text, limit: '6', lang: 'en', lat: MANCHESTER.lat, lon: MANCHESTER.lon })
  const data = await askPhoton(`/api/?${q}`, signal)
  return unique((data.features || []).map((f) => toPlace(f))) // (map's index must not be read as withName)
}

// Postcodes that start with what was typed, once the second half has begun ("M20 6", "M35 0BX").
// The address box keeps the house and street the customer typed when one is chosen.
async function postcodeSuggestions(text, signal) {
  const part = text.trim().match(/\b[a-z]{1,2}\d[a-z\d]?\s*\d[a-z]{0,2}$/i)?.[0]
  if (!part) return []
  try {
    const data = await getJson(`${POSTCODES}/postcodes?${new URLSearchParams({ q: part, limit: '6' })}`, { signal })
    return (Array.isArray(data.result) ? data.result : []).map((r) => ({
      id: r.postcode,
      kind: 'postcode',
      title: r.postcode,
      subtitle: [r.admin_ward, r.admin_district].filter(Boolean).join(', '),
      address: '',
      postcode: r.postcode,
      lat: r.latitude,
      lon: r.longitude,
    }))
  } catch (e) {
    if (e.name === 'AbortError') throw e
    return []
  }
}

// Suggestions while typing (nearest to Manchester first). Pass an AbortSignal to cancel old searches.
// Resolves { places, down }; `down` means street suggestions are not available at the moment.
export async function suggestAddresses(text, signal) {
  let places = []
  let down = false
  try {
    places = await photonSearch(text, signal)
  } catch (e) {
    if (e.name === 'AbortError') throw e
    down = true
  }
  if (!places.length) places = await postcodeSuggestions(text, signal)
  return { places, down }
}

// One OpenStreetMap search for text the customer has finished typing (never one per key: Nominatim
// forbids that). Answers are remembered. Throws when the service cannot be reached.
const lookups = new Map()
export async function lookupAddress(text, signal) {
  const key = text.trim().toLowerCase()
  if (lookups.has(key)) return lookups.get(key)
  const q = new URLSearchParams({ q: text, format: 'jsonv2', addressdetails: '1', limit: '5', viewbox: '-2.6,53.7,-1.9,53.3' })
  const data = await getJson(`${NOMINATIM}/search?${q}`, { ms: 8000, signal })
  const places = unique(data.map(fromNominatim))
  lookups.set(key, places)
  return places
}

// One address that was typed out in full -> a place, or null when it can't be found
export async function findAddress(text) {
  // A postcode written inside the address is the surest way to put it on the map
  const postcode = text.match(/\b[a-z]{1,2}\d[a-z\d]?\s*\d[a-z]{2}\b/i)?.[0]
  if (postcode) {
    const r = await lookupPostcode(postcode)
    if (r.status === 'ok') return { address: text, postcode: r.postcode, lat: r.lat, lon: r.lon }
  }
  const first = await photonSearch(text).then((r) => r[0], () => null)
  return first || lookupAddress(text).then((r) => r[0] || null, () => null)
}

// The address at a point on the map. Photon returns the nearest things first (which can be a bare
// postcode, a park or a statue), so pick the nearest house number, else the nearest street.
export async function reverseGeocode(lat, lon) {
  const q = new URLSearchParams({ lat, lon, lang: 'en', limit: '10', radius: '0.25' })
  const all = await askPhoton(`/reverse?${q}`).then((d) => d.features || [], () => [])
  if (!all.length) {
    const point = new URLSearchParams({ lat, lon, format: 'jsonv2', addressdetails: '1' })
    const found = await getJson(`${NOMINATIM}/reverse?${point}`, { ms: 8000 })
    return found?.address ? { ...fromNominatim(found), lat, lon } : null
  }
  const kind = (f) => f.properties || {}
  const isPostcode = (f) => kind(f).osm_value === 'postcode'
  const best =
    all.find((f) => kind(f).housenumber && kind(f).street) ||
    all.find((f) => kind(f).type === 'street') ||
    all.find((f) => !isPostcode(f)) ||
    all[0]
  // A street result has the street in `name`; a house result has it in `street`
  const place = toPlace(best, kind(best).type === 'street')
  // Postcode: from the chosen place, else from the nearest result that has one
  const pc = place.postcode || all.map((f) => kind(f).postcode || (isPostcode(f) ? kind(f).name : '')).find(Boolean) || ''
  return { ...place, postcode: pc, lat, lon }
}

// The full postcode of a place: its own one, else the nearest postcode to its point (postcodes.io).
// Resolves '' when there is none.
export async function postcodeFor({ postcode, lat, lon }) {
  if (isUkPostcode(postcode)) return normalisePostcode(postcode)
  if (lat == null || lon == null) return ''
  try {
    const res = await fetch(`https://api.postcodes.io/postcodes?${new URLSearchParams({ lat, lon, limit: '1' })}`)
    return res.ok ? (await res.json()).result?.[0]?.postcode || '' : ''
  } catch {
    return ''
  }
}

// The phone's / computer's location (asks the user for permission). Resolves { lat, lon }.
export function currentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Your browser cannot share your location. Please type your address.'))
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      (e) => reject(new Error(e.code === 1
        ? 'Location access is blocked. Allow it in your browser settings, or type your address.'
        : 'We could not find your location. Please type your address.')),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    )
  })
}

// Centre of a UK postcode (for customers who type their address instead of picking one).
// Uses postcodes.io (free, no key). Resolves { lat, lon } or null.
export async function postcodePoint(postcode, signal) {
  const r = await lookupPostcode(postcode, signal)
  return r.status === 'ok' ? { lat: r.lat, lon: r.lon } : null
}

// Full lookup: { status: 'ok', postcode, district, lat, lon } | { status: 'notfound' } | { status: 'error' }
// 'error' means postcodes.io could not be reached: accept the booking and flag it for a manual check.
export async function lookupPostcode(postcode, signal) {
  const pc = String(postcode || '').replace(/\s+/g, '')
  try {
    const res = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(pc)}`, { signal })
    if (res.status === 404) return { status: 'notfound' }
    if (!res.ok) return { status: 'error' }
    const r = (await res.json()).result
    return r ? { status: 'ok', postcode: r.postcode, district: r.admin_district || '', lat: r.latitude, lon: r.longitude } : { status: 'notfound' }
  } catch (e) {
    if (e.name === 'AbortError') throw e
    return { status: 'error' }
  }
}

export const mapsLink = ({ lat, lon }) => `https://www.google.com/maps?q=${lat},${lon}`
