import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, MessageSquarePlus, Pencil, Phone, Plus, Smartphone, Tablet } from 'lucide-react'
import Button from '../components/ui/Button'
import Field from '../components/ui/Field'
import Select from '../components/ui/Select'
import Star from '../components/ui/Star'
import DatePicker, { todayISO } from '../components/ui/DatePicker'
import Icon from '../components/ui/Icon'
import { WhatsAppIcon } from '../components/ui/SocialIcons'
import { ProblemBox } from '../components/MediaUpload'
import AddressField from '../components/AddressField'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { brands } from '../data/catalog'
import { services } from '../data/services'
import { OTHER } from '../data/content'
import { rememberOrder } from '../lib/store'
import { api } from '../lib/api'
import { checkArea, listedDistrict, serviceStatus } from '../lib/areaCheck'
import { isVideo } from '../lib/attachments'
import { estimate as getEstimate, estimateText, priceFor } from '../lib/pricing'
import { extraRows, freeFirst, priceText } from '../data/prices'
import { serviceName, servicesFor } from '../lib/customPrices'
import { moreRepairs } from '../data/moreRepairs'
import { BUSINESS } from '../data/business'
import { findAddress, lookupPostcode, postcodeFor, reverseGeocode } from '../lib/geo'
import { PHONE_ERROR, POSTCODE_ERROR, formatDate, isUkPostcode, lastBookableDay, normalisePostcode, normaliseUkPhone } from '../lib/format'
import { SITE } from '../data/site'
import { isWorkDay, timeLabel, timeOffOn, toHHMM, toMin } from '../lib/schedule'
import { SCHEDULE } from '../data/schedule'
import { H1 } from '../components/sections/home/HomeHeading'
import { useSettings } from '../lib/settings'

// The map (Leaflet) is only downloaded when the "Your details" step opens
const LocationMap = lazy(() => import('../components/LocationMap'))

const STEPS = ['Your device', 'The problem', 'Your details', 'Review']
// A time from the server, with start / end as minutes after midnight
const toSlot = (s) => ({ date: s.date, start: toMin(s.start), end: toMin(s.end), travel: s.travelMin, label: s.label })
// A time someone else has: state is 'repairing' (technician working then) or 'occupied'
const toTaken = (t) => ({ start: toMin(t.start), label: t.label, state: t.state })
const NOT_LISTED = '__other__'
const UNSURE = 'unsure'

// Problem cards: the 8 services + "Not sure". Extra services and "Other problem" follow them.
const ISSUE_TILES = [
  ...services.map((s) => ({ id: s.id, label: s.name, icon: s.icon })),
  { id: UNSURE, label: 'Not sure', icon: 'ClipboardList' },
]
const shown = (price) => (price === 'FREE' ? 'Free' : price)
// Extra services (from the price list), the owner's own services offered on this device, and
// the repairs we quote after a check (read when drawn, so price changes show)
const extraTiles = (device) => [
  ...freeFirst(extraRows).filter((r) => !r.hidden).map((r) => ({ id: r.id, label: r.label, icon: r.icon || 'Wrench', price: shown(priceText(r)) })),
  ...servicesFor(device).map(({ service, row }) => ({ id: service.id, label: service.name, icon: 'Wrench', price: shown(priceText(row)) })),
  ...moreRepairs.map((r) => ({ ...r, price: 'Quote' })),
]
const allTiles = () => [...ISSUE_TILES, ...extraTiles(null)]
const issueLabel = (id) => (id === OTHER ? 'Other problem' : allTiles().find((t) => t.id === id)?.label || serviceName(id) || id)

// Turns the text sent by the hero form (e.g. "Cracked screen") into a tile id
const HERO_ISSUE_MAP = {
  'cracked screen': 'screen', 'battery drains fast': 'battery', 'not charging': 'charging-port',
  'camera issue': 'camera', 'back glass broken': 'back-glass', 'water damage': 'water-damage',
  'not sure – free check': UNSURE, other: OTHER,
}
const toTileId = (v) => (allTiles().some((t) => t.id === v) ? v : HERO_ISSUE_MAP[(v || '').toLowerCase()] || null)


export default function Booking() {
  useSettings() // prices and phone numbers from Admin → Settings
  const reduce = useReducedMotion()
  const [params] = useSearchParams()
  const location = useLocation()
  // Address already checked on the Areas page ("Book a repair here")
  const fromAreas = location.state?.place
  useDocumentTitle('Book a repair — FixZeno Manchester', 'Tell us your phone and the problem, pick a time and we come to you in Manchester.')

  // ---- start values from the URL (set by "Find your phone", the hero form and service cards)
  const start = useMemo(() => {
    const brandName = params.get('brand') || ''
    const model = params.get('model') || ''
    const issueTile = toTileId(params.get('issue'))
    const kind = params.get('kind') === 'tablet' ? 'tablet' : 'phone'
    const listed = !brandName || brands.some((b) => b.kind === kind && b.name === brandName)
    return {
      kind,
      brandName: listed ? brandName : NOT_LISTED,
      customBrand: listed || brandName === 'Other' ? '' : brandName,
      customModel: listed ? '' : model,
      model,
      issues: issueTile && issueTile !== OTHER ? [issueTile] : [],
      note: params.get('note') || '',
      hasDevice: Boolean(listed && brandName && model),
    }
  }, [params])

  // Answers survive a page refresh (sessionStorage), unless the link brings its own device / problem
  const [draft] = useState(() => {
    if (params.toString() || location.state) return null
    try { return JSON.parse(sessionStorage.getItem('fp_booking_draft') || 'null') } catch { return null }
  })
  const [step, setStep] = useState(draft?.step ?? (start.hasDevice ? 1 : 0))
  const [dir, setDir] = useState(1)
  const [kind, setKind] = useState(draft?.kind || start.kind)
  const [brandName, setBrandName] = useState(draft?.brandName ?? start.brandName)
  const [model, setModel] = useState(draft?.model ?? start.model)
  const [customBrand, setCustomBrand] = useState(draft?.customBrand || start.customBrand)
  const [customModel, setCustomModel] = useState(draft?.customModel || start.customModel)
  const [issues, setIssues] = useState(draft?.issues || start.issues)
  const [note, setNote] = useState(draft?.note ?? start.note)
  // Photos / videos (may come from the "Other problem" card on the Services page)
  const [files, setFiles] = useState(() => (Array.isArray(location.state?.files) ? location.state.files : []))
  const [sending, setSending] = useState(false)
  const [form, setForm] = useState(() => draft?.form ? { ...draft.form, start: null } : { name: '', phone: '', email: '', address: fromAreas?.address || '', postcode: fromAreas?.postcode || '', date: '', start: null, extra: '' })
  useEffect(() => {
    sessionStorage.setItem('fp_booking_draft', JSON.stringify({ step: Math.min(step, 2), kind, brandName, model, customBrand, customModel, issues, note, form }))
  }, [step, kind, brandName, model, customBrand, customModel, issues, note, form])
  const [spot, setSpot] = useState(fromAreas?.lat != null ? { lat: fromAreas.lat, lon: fromAreas.lon } : null) // { lat, lon } of the address, shown on the map
  const [pinBusy, setPinBusy] = useState(false)
  const [locSource, setLocSource] = useState(fromAreas?.lat != null ? 'address' : null) // gps | address | pin | postcode
  const pinJob = useRef(0)
  const [notFound, setNotFound] = useState(false) // the typed address could not be put on the map
  const autoPostcode = useRef(form.postcode) // the postcode we filled in (anything else was typed by the customer)
  const fillPostcode = (postcode, extra) => {
    autoPostcode.current = postcode
    setForm((f) => ({ ...f, ...extra, postcode }))
    setErrors((er) => ({ ...er, address: undefined, postcode: undefined }))
  }
  // An address with a map position was chosen: move the pin there and fill in its postcode
  const locate = async (place, source) => {
    setNotFound(false)
    setSpot({ lat: place.lat, lon: place.lon })
    setLocSource(source)
    const job = ++pinJob.current
    setPinBusy(true)
    const postcode = await postcodeFor(place)
    if (job !== pinJob.current) return
    setPinBusy(false)
    fillPostcode(postcode)
  }
  // The address was typed without choosing a suggestion: find it ourselves.
  // A pin the customer placed (or their GPS) and a postcode they typed or chose are left alone.
  const findTyped = async (text) => {
    if (locSource === 'pin' || locSource === 'gps' || locSource === 'postcode') return
    if (form.postcode && form.postcode !== autoPostcode.current) return
    const job = ++pinJob.current
    setNotFound(false)
    setPinBusy(true)
    const found = await findAddress(text)
    if (job !== pinJob.current) return
    setPinBusy(false)
    if (found) locate(found, 'address')
    else setNotFound(true)
  }
  // The pin was dragged: the address and postcode above follow the pin
  const movePin = async (p) => {
    setSpot(p)
    setLocSource('pin')
    const job = ++pinJob.current
    setPinBusy(true)
    const place = await reverseGeocode(p.lat, p.lon).catch(() => null)
    const postcode = await postcodeFor({ postcode: place?.postcode, ...p })
    if (job !== pinJob.current) return // the pin was moved again meanwhile
    setPinBusy(false)
    fillPostcode(postcode, place?.address ? { address: place.address } : undefined)
  }
  const [errors, setErrors] = useState({})
  const [done, setDone] = useState(null)

  const brandList = brands.filter((b) => b.kind === kind)
  const brandObj = brandList.find((b) => b.name === brandName)
  const finalBrand = brandName === NOT_LISTED ? customBrand.trim() : brandName
  const finalModel = model === NOT_LISTED || brandName === NOT_LISTED ? customModel.trim() : model
  const deviceReady = Boolean(finalBrand && finalModel)

  // The price of one repair on the chosen phone or tablet
  const priceOf = (id) => {
    const own = extraTiles({ kind, brand: finalBrand, model: finalModel }).find((t) => t.id === id)
    if (own) return own.price
    if (id === OTHER) return 'Quote'
    if (!deviceReady) return ''
    const p = priceFor({ kind, brand: finalBrand, model: finalModel }, id)
    return p.quote ? 'Quote' : p.free ? 'Free' : p.text
  }
  // One card: icon, name and price
  const card = ({ key, on, icon, label, price, onClick, expanded }) => (
    <button key={key} type="button" aria-pressed={expanded === undefined ? on : undefined} aria-expanded={expanded} onClick={onClick}
      className={`relative flex min-h-[138px] flex-col items-center justify-center gap-2 rounded-xl border-2 px-2 py-4 text-center transition-colors ${on ? 'border-accent bg-tint' : 'border-line bg-white hover:border-field'}`}>
      {on && <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-accent text-white"><Check size={12} strokeWidth={3} aria-hidden="true" /></span>}
      <span className={`grid size-11 place-items-center rounded-full ${on ? 'bg-accent text-white' : 'bg-tint text-accent'}`}>{icon}</span>
      <span className="text-sm font-bold leading-tight tracking-[-0.01em]">{label}</span>
      {price && <span className="text-base font-bold leading-tight text-[#1d6b49]">{price}</span>}
    </button>
  )
  const tile = (t) => card({ key: t.id, on: issues.includes(t.id), icon: <Icon name={t.icon} size={20} />, label: t.label, price: priceOf(t.id), onClick: () => toggleIssue(t.id) })
  const extraIds = extraTiles(null).map((t) => t.id)
  const extrasPicked = issues.filter((i) => extraIds.includes(i)).length
  const [showExtras, setShowExtras] = useState(() => issues.some((i) => extraIds.includes(i)))
  const otherOn = issues.includes(OTHER)
  const toggleOther = () => {
    toggleIssue(OTHER)
    if (!otherOn) requestAnimationFrame(() => document.getElementById('book-more')?.focus())
  }

  const go = (n) => { setDir(n > step ? 1 : -1); setStep(n) }
  // Typing in a field clears that field's error message
  const setF = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }))
    setErrors((er) => (er[k] ? { ...er, [k]: undefined } : er))
  }
  const toggleIssue = (id) => setIssues((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))

  // Pick at least one tile, or describe the problem in the box / add a photo or video
  const issueReady = issues.length > 0 || note.trim().length > 0 || files.length > 0
  // Saved with the order: when only the box was filled in, the problem is "Other"
  const orderIssues = issues.length ? issues : [OTHER]
  const postcodeHint = form.postcode ? checkArea(form.postcode) : null

  // ---- Arrival times (one technician: travel + 1 hour per visit, see data/schedule.js)
  // Postcode looked up on postcodes.io: { status, postcode, district, lat, lon, for }
  const [pcInfo, setPcInfo] = useState(null)
  useEffect(() => {
    const pc = form.postcode.trim()
    if (!isUkPostcode(pc)) { setPcInfo(null); return }
    const ctrl = new AbortController()
    lookupPostcode(pc, ctrl.signal).then((r) => setPcInfo({ ...r, for: normalisePostcode(pc) })).catch(() => {})
    return () => ctrl.abort()
  }, [form.postcode])
  const pcPoint = pcInfo?.status === 'ok' ? { lat: pcInfo.lat, lon: pcInfo.lon } : null
  const point = spot || pcPoint
  // We only repair inside our Manchester service area (map pin first, else the looked-up postcode)
  const area = serviceStatus({ point, postcode: form.postcode })
  // The server has the final say: when it answers "we don’t cover this area", show that too
  const [serverOut, setServerOut] = useState('') // the address (as sent to the server) it said no to
  const where = point && area !== 'out' ? `lat=${point.lat}&lon=${point.lon}&postcode=${encodeURIComponent(form.postcode.trim().slice(0, 10))}` : ''
  const outOfArea = area === 'out' || (Boolean(where) && serverOut === where)
  const dateLocked = !point || outOfArea
  // A wrong address (not found, or outside the area) also takes back the chosen day
  useEffect(() => {
    if ((outOfArea || (notFound && !point)) && form.date) setForm((f) => ({ ...f, date: '', start: null }))
  }, [outOfArea, notFound, point, form.date])
  // Free times come from the server: it knows the technician's other visits
  const [reload, setReload] = useState(0) // raised to ask again, e.g. after a time was taken
  const dayKey = where && form.date ? `${where}&date=${form.date}#${reload}` : ''
  const [dayTimes, setDayTimes] = useState({ key: '', slots: [], taken: [], error: '' })
  useEffect(() => {
    if (!dayKey) return
    const ctrl = new AbortController()
    // A short wait, so typing or dragging the map doesn't send a request each time
    const timer = setTimeout(() => {
      api(`/availability?${dayKey.split('#')[0]}`, { signal: ctrl.signal })
        .then((r) => {
          const out = /cover this area/i.test(r.closedReason || '')
          setServerOut(out ? dayKey.split('&date=')[0] : '')
          setDayTimes({ key: dayKey, slots: r.slots.map(toSlot), taken: (r.taken || []).map(toTaken), error: '' })
        })
        .catch((e) => { if (e.name !== 'AbortError') setDayTimes({ key: dayKey, slots: [], taken: [], error: e.message }) })
    }, 300)
    return () => { clearTimeout(timer); ctrl.abort() }
  }, [dayKey])
  const timesReady = Boolean(dayKey) && dayTimes.key === dayKey
  const slots = timesReady ? dayTimes.slots : []
  const slotsLoading = Boolean(dayKey) && !timesReady
  const chosen = slots.find((s) => s.start === form.start) || null
  // The earliest free time on each of the next days (one tap to choose)
  const earliestKey = where ? `${where}#${reload}` : ''
  const [soonest, setSoonest] = useState({ key: '', list: [] })
  useEffect(() => {
    if (!earliestKey) return
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      api(`/availability/earliest?${earliestKey.split('#')[0]}`, { signal: ctrl.signal })
        .then((list) => setSoonest({ key: earliestKey, list: list.map(toSlot) }))
        .catch(() => {})
    }, 300)
    return () => { clearTimeout(timer); ctrl.abort() }
  }, [earliestKey])
  const earliest = soonest.key === earliestKey ? soonest.list : []
  // Closed days and holidays are greyed out in the calendar
  const fullDay = (iso) => (!isWorkDay(iso) ? 'closed' : timeOffOn(iso) ? 'not available' : false)
  // Drop the chosen time if it is no longer free (other day, other address, or just booked)
  useEffect(() => {
    if (timesReady && form.start != null && !chosen) setForm((f) => ({ ...f, start: null }))
  }, [timesReady, form.start, chosen])
  // A time is chosen but that day's list is still on its way: "Review" waits for it
  const timeLoading = slotsLoading && form.start != null
  // Estimate from the client's price list (null when we have no listed price)
  const est = deviceReady && issues.length ? getEstimate({ kind, brand: finalBrand, model: finalModel, issues }) : null
  const estLabel = estimateText(est)
  const totalText = !issues.length ? '—' : !est ? 'Quote' : `${estLabel}${est.unknown.length ? ' + quote' : ''}`

  const [checking, setChecking] = useState(false)
  // Checks the details; looks the postcode up if needed. Resolves true when everything is fine.
  const validateDetails = async () => {
    const e = {}
    if (!form.name.trim()) e.name = 'Please enter your name.'
    if (!normaliseUkPhone(form.phone)) e.phone = PHONE_ERROR
    if (!form.email.trim()) e.email = 'Please enter your email.'
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = 'That email does not look right.'
    if (!form.address.trim()) e.address = 'Please enter the address we should visit.'
    // The postcode is optional, but then the address has to be on the map
    if (!form.postcode.trim()) {
      if (!point && !e.address) e.address = 'Choose your address from the list, or use your current location, so we can find you.'
    } else if (!isUkPostcode(form.postcode)) e.postcode = POSTCODE_ERROR
    else {
      // Make sure the postcode really exists (postcodes.io). If the service is down we still accept it.
      let info = pcInfo?.for === normalisePostcode(form.postcode) ? pcInfo : null
      if (!info) {
        setChecking(true)
        info = { ...(await lookupPostcode(form.postcode)), for: normalisePostcode(form.postcode) }
        setChecking(false)
        setPcInfo(info)
      }
      if (info.status === 'notfound') e.postcode = 'We can’t find that postcode. Please check it.'
    }
    if (outOfArea) e.postcode = 'Sorry, we don’t cover this area yet.'
    // Date: today up to 60 days ahead, on a working day (also catches typed dates like 6666-06-06)
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(form.date) && !Number.isNaN(new Date(`${form.date}T12:00:00`).getTime())
    if (!form.date) e.date = 'Choose the day you would like us to visit.'
    else if (!valid || form.date < todayISO()) e.date = 'Please choose a date from today onwards.'
    else if (form.date > lastBookableDay()) e.date = 'You can book up to 60 days ahead. Please choose an earlier date.'
    else if (!isWorkDay(form.date)) e.date = 'We are closed on that day. Please choose another day.'
    else if (timeOffOn(form.date)) e.date = 'We are not working on that day. Please choose another day.'
    else if (!chosen && !outOfArea) e.start = 'Choose an arrival time.'
    setErrors(e)
    if (Object.keys(e).length) {
      requestAnimationFrame(() => {
        const first = document.querySelector('[aria-invalid="true"]')
        first?.focus({ preventScroll: true })
        first?.scrollIntoView({ block: 'center' })
      })
    }
    return Object.keys(e).length === 0
  }

  const [submitError, setSubmitError] = useState('')
  const [uploadFailed, setUploadFailed] = useState(0)
  const submit = async () => {
    if (sending) return
    setSending(true)
    setSubmitError('')
    // The server sets the price estimate, the visit length and the status
    let result
    try {
      result = await api('/orders/repairs', {
        method: 'POST',
        auth: true,
        body: {
          customer: {
            name: form.name.trim(),
            phone: normaliseUkPhone(form.phone), // stored as +44… (E.164)
            email: form.email.trim(),
            address: form.address.trim(),
            postcode: !form.postcode.trim() ? '' : pcInfo?.status === 'ok' ? pcInfo.postcode : normalisePostcode(form.postcode),
          },
          location: point, // map pin (or postcode centre) { lat, lon }
          locationSource: spot ? locSource || 'pin' : 'postcode',
          device: { kind, brand: finalBrand, model: finalModel },
          issues: orderIssues,
          issueNote: note.trim(),
          notes: form.extra.trim(),
          slot: { date: form.date, start: toHHMM(form.start) },
        },
      })
    } catch (error) {
      setSending(false)
      if (error.status !== 409) return setSubmitError(error.message)
      // Someone took this time since the list was shown
      setForm((f) => ({ ...f, start: null }))
      setReload((n) => n + 1)
      setErrors({ start: error.message })
      return go(2)
    }
    const { order, uploadToken, emailing } = result
    // Photos and videos are sent after the booking. If one fails, the booking is still made.
    let failed = 0
    for (const file of files) {
      const data = new FormData()
      data.append('file', file)
      try {
        await api(`/orders/${order.id}/attachments`, { method: 'POST', form: data, headers: { 'X-Upload-Token': uploadToken } })
      } catch { failed += 1 }
    }
    rememberOrder(order.id, order.customer.phone)
    setUploadFailed(failed)
    setSending(false)
    sessionStorage.removeItem('fp_booking_draft')
    setDone({ ...order, emailing })
  }

  /* ------------------------------ success ------------------------------ */
  if (done) {
    return (
      <div className="mx-auto max-w-[640px] px-6 py-16 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-success-tint text-success"><Check size={30} strokeWidth={2.5} aria-hidden="true" /></span>
        <h1 className="mt-6 text-[clamp(32px,4vw,52px)] font-bold leading-[1.1] tracking-[-0.02em]">Thank you, {done.customer?.name?.split(' ')[0]}!</h1>
        <p className="mt-3 text-base text-muted">Your booking request is sent. We will confirm your time and price shortly.</p>
        <p className="mt-6 text-sm font-semibold text-body">Your tracking number</p>
        <p className="mx-auto mt-2 inline-block rounded-2xl border border-line bg-white px-6 py-3 text-2xl font-bold tracking-[0.04em]">{done.id}</p>
        {done.emailing && <p className="mt-3 text-sm text-muted">We are emailing these details to <b className="text-ink">{done.customer.email}</b>.</p>}
        {uploadFailed > 0 && <p role="alert" className="mt-4 rounded-2xl bg-warning-tint px-4 py-3 text-sm text-warning">Your booking is made, but {uploadFailed} photo or video file{uploadFailed > 1 ? 's' : ''} could not be sent. You can send photos in the messages on the tracking page, or on WhatsApp.</p>}
        {done.slot?.date && <p className="mt-4 text-[15px] font-semibold">{formatDate(done.slot.date, { year: true })}, {done.slot.time}</p>}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button to={`/track/${done.id}`} variant="dark">Track your repair</Button>
          <Button variant="secondary" href={`https://wa.me/?text=${encodeURIComponent(`My FixZeno repair is booked: ${done.id}${done.slot?.date ? `, ${formatDate(done.slot.date)} ${done.slot.time}` : ''}. Track it: ${window.location.origin}/track/${done.id}`)}`} target="_blank" rel="noreferrer">Share on WhatsApp</Button>
        </div>
        <Link to="/" className="mt-6 inline-block text-sm font-semibold text-accent">Back to home</Link>
      </div>
    )
  }

  const slide = {
    initial: reduce ? { opacity: 0 } : { opacity: 0, x: 24 * dir },
    animate: { opacity: 1, x: 0 },
    exit: reduce ? { opacity: 0 } : { opacity: 0, x: -24 * dir },
    transition: { duration: 0.25 },
  }
  const DeviceIcon = kind === 'tablet' ? Tablet : Smartphone

  return (
    <>
    <div className="on-dark vector deep text-white">
      <div className="mx-auto max-w-[1040px] px-5 py-8 lg:py-10">
        <h1 className={H1}>Book a repair</h1>
        <p className="mt-2 text-base text-tint">Choose your device, see the price, pick a time. We come to you in Manchester.</p>
      </div>
    </div>
    <div className="mx-auto w-full max-w-[1040px] px-5 pb-4">

      {/* Steps: each one sits over its own quarter of the progress bar, and turns green when reached */}
      <ol className="mt-8 grid grid-cols-4 gap-2 sm:gap-3" aria-label="Steps">
        {STEPS.map((s, i) => {
          const reached = i <= step
          return (
            <li key={s} className="min-w-0" aria-current={i === step ? 'step' : undefined}>
              <div className={`flex items-center gap-2 text-sm font-semibold transition-colors duration-300 ${reached ? 'text-accent' : 'text-muted'}`}>
                <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs transition-colors duration-300 ${reached ? 'bg-accent text-white' : 'bg-line text-muted'}`}>
                  {i < step ? <Check size={13} strokeWidth={3} aria-hidden="true" /> : i + 1}
                </span>
                {/* Phones: names are hidden here (too narrow) and the current one is shown under the bar */}
                <span className="sr-only sm:not-sr-only sm:truncate">{s}</span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
                <motion.div className="h-full rounded-full bg-accent" initial={false} animate={{ width: reached ? '100%' : '0%' }} transition={{ duration: reduce ? 0 : 0.4 }} />
              </div>
            </li>
          )
        })}
      </ol>
      <p className="mt-2.5 text-sm font-semibold text-accent sm:hidden" aria-hidden="true">Step {step + 1} of {STEPS.length} · {STEPS[step]}</p>

      <div className="mt-6">
        {/* Step content */}
        <div className="fx-moving-in min-w-0 overflow-hidden rounded-xl border border-line bg-white p-4 sm:p-5 md:p-6">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={step} {...slide}>
              {step === 0 && (
                <div>
                  <h2 className="text-xl font-bold tracking-[-0.02em] sm:text-2xl">Which device is it?</h2>
                  <div className="mt-5 inline-flex rounded-lg border border-line bg-page p-1" role="group" aria-label="Device type">
                    {[['phone', 'Phone', Smartphone], ['tablet', 'Tablet', Tablet]].map(([k, label, Ic]) => (
                      <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setBrandName(''); setModel('') }}
                        className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-5 text-sm font-semibold ${kind === k ? 'bg-accent text-white' : 'text-body'}`}>
                        <Ic size={16} strokeWidth={2} aria-hidden="true" /> {label}
                      </button>
                    ))}
                  </div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <Select label="Brand" placeholder="Select brand" value={brandName} onChange={(v) => { setBrandName(v); setModel('') }}
                      options={[...brandList.map((b) => ({ value: b.name, label: b.name })), { value: NOT_LISTED, label: 'My brand is not listed' }]} />
                    {brandName === NOT_LISTED ? (
                      <Field label="Your brand" value={customBrand} onChange={(e) => setCustomBrand(e.target.value)} placeholder="Type your brand" />
                    ) : (
                      <Select label="Model" placeholder={brandObj ? 'Select model' : 'Choose a brand first'} value={model} onChange={setModel} disabled={!brandObj}
                        options={brandObj ? [...brandObj.models.map((m) => ({ value: m.name, label: m.name })), { value: NOT_LISTED, label: 'My model is not listed' }] : []} />
                    )}
                    {(brandName === NOT_LISTED || model === NOT_LISTED) && (
                      <Field className="sm:col-span-2" label="Your model" value={customModel} onChange={(e) => setCustomModel(e.target.value)} placeholder="Type your model, e.g. Galaxy A07" />
                    )}
                  </div>
                  <div className="mt-8 flex justify-end">
                    <Button disabled={!deviceReady} onClick={() => go(1)}>Next <ArrowRight size={16} strokeWidth={2} /></Button>
                  </div>
                </div>
              )}

              {step === 1 && (
                <div>
                  <h2 className="text-xl font-bold tracking-[-0.02em] sm:text-2xl">What’s wrong with it?</h2>
                  <p className="mt-1 text-sm text-muted">Choose one or more. Prices are for your {finalModel || 'device'}.</p>
                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {ISSUE_TILES.map(tile)}
                    {card({ key: 'extras', on: extrasPicked > 0, expanded: showExtras, icon: <Plus size={20} aria-hidden="true" />, label: 'Extra services', price: extrasPicked ? `${extrasPicked} chosen` : '', onClick: () => setShowExtras((v) => !v) })}
                    {card({ key: 'other', on: otherOn, icon: <MessageSquarePlus size={20} aria-hidden="true" />, label: 'Other problem', price: '', onClick: toggleOther })}
                  </div>
                  {showExtras && (
                    <div role="group" aria-label="Extra services" className="mt-4 rounded-xl border border-line bg-page p-3 sm:p-4">
                      <h3 className="text-base font-bold">Extra services</h3>
                      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {extraTiles({ kind, brand: finalBrand, model: finalModel }).map(tile)}
                      </div>
                    </div>
                  )}
                  <ProblemBox
                    id="book-more"
                    className="mt-5"
                    label="Tell us more (optional)"
                    note={note}
                    onNote={setNote}
                    files={files}
                    onFiles={setFiles}
                  />

                  {/* What it costs, before any personal details are asked for */}
                  <section className="mt-6 rounded-xl border-2 border-accent bg-tint p-4 sm:p-5" aria-label="Your price">
                    <div className="flex flex-wrap items-center justify-between gap-x-4">
                      <p className="flex items-center gap-2 text-base font-bold"><DeviceIcon size={20} className="text-accent" aria-hidden="true" /> {finalBrand} {finalModel}</p>
                      <button type="button" onClick={() => go(0)} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent"><Pencil size={14} strokeWidth={2} aria-hidden="true" /> Change device</button>
                    </div>
                    {issues.length ? (
                      <ul className="mt-1 divide-y divide-line border-t border-line">
                        {issues.map((i) => (
                          <li key={i} className="flex justify-between gap-4 py-2.5 text-[15px]"><span>{issueLabel(i)}</span><span className="font-semibold">{priceOf(i)}</span></li>
                        ))}
                      </ul>
                    ) : <p className="mt-1 text-sm text-muted">Choose a problem to see the price.</p>}
                    <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-accent pt-3">
                      <span className="text-lg font-bold">Total</span>
                      <span className="text-2xl font-bold tracking-[-0.02em] text-accent">{totalText}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted">Final price agreed before we start. Pay after the repair.</p>
                  </section>

                  <div className="mt-6 flex justify-between gap-3">
                    <Button variant="secondary" onClick={() => go(0)}><ArrowLeft size={16} strokeWidth={2} /> Back</Button>
                    <Button disabled={!issueReady} onClick={() => go(2)}>Next <ArrowRight size={16} strokeWidth={2} /></Button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div>
                  <h2 className="text-xl font-bold tracking-[-0.02em] sm:text-2xl">Where and when?</h2>
                  <p className="mt-1 text-sm text-muted">Fields marked <span className="text-danger">*</span> are required.</p>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <Field required label="Full name" value={form.name} onChange={setF('name')} autoComplete="name" error={errors.name} />
                    <Field required label="Phone number" type="tel" value={form.phone} onChange={setF('phone')} autoComplete="tel" error={errors.phone} />
                    <Field required className="sm:col-span-2" label="Email" type="email" value={form.email} onChange={setF('email')} autoComplete="email" error={errors.email} />
                    <div className="sm:col-span-2">
                      <AddressField
                        required
                        label="Address we should visit"
                        value={form.address}
                        invalid={!!errors.address}
                        onChange={(v) => setForm((f) => ({ ...f, address: v }))}
                        onPick={(p) => {
                          setForm((f) => ({ ...f, address: p.address || f.address }))
                          if (p.lat != null) locate(p, p.source || 'address')
                        }}
                        onTyped={findTyped}
                      />
                      {errors.address && <p className="mt-1 text-xs font-semibold text-danger">{errors.address}</p>}
                      <Suspense fallback={<div className="mt-3 h-[220px] animate-pulse rounded-[10px] bg-band sm:h-[260px]" />}>
                        <LocationMap point={spot} outOfArea={outOfArea} className="mt-3 h-[220px] sm:h-[260px]" onMove={movePin} />
                      </Suspense>
                      {pinBusy && <p className="mt-1.5 text-xs font-semibold text-accent" role="status">Finding your address and postcode…</p>}
                      {outOfArea ? (
                        <p className="mt-1.5 text-sm font-semibold text-danger" role="alert">
                          Sorry, we don’t cover this area yet. <a href={SITE.whatsapp || '/contact'} target="_blank" rel="noreferrer" className="text-accent underline">Message us</a>
                        </p>
                      ) : !point && !pinBusy && (notFound || form.address.trim() || form.postcode.trim()) ? (
                        <div className="mt-1.5" role="alert">
                          <p className="text-sm font-semibold text-danger">Sorry, this is out of our service area.</p>
                          <p className="text-xs text-muted">We only cover Manchester. Live there? Add your postcode.</p>
                        </div>
                      ) : spot && <p className="mt-1.5 text-xs text-muted">Not quite right? Drag the pin to your door.</p>}
                    </div>
                    <div>
                      <Field label="Postcode (optional)" value={form.postcode} onChange={setF('postcode')} autoComplete="postal-code" error={errors.postcode} />
                      {/* With a map pin, the pin decides; without one, the postcode does */}
                      {!outOfArea && (spot ? area === 'in' : postcodeHint?.status === 'yes') && <p className="mt-1 text-xs font-semibold text-success">We visit this area.</p>}
                      {!outOfArea && !spot && postcodeHint?.status === 'maybe' && <p className="mt-1 text-xs font-semibold text-body">Just outside our main area — we will check.</p>}
                      {!outOfArea && listedDistrict(form.postcode)?.fee > 0 && <p className="mt-1 text-xs font-semibold text-body">A £{listedDistrict(form.postcode).fee} call-out fee applies to {listedDistrict(form.postcode).code}.</p>}
                    </div>
                    {earliest.length > 0 && (
                      <div className="sm:col-span-2">
                        <p className="text-[13px] font-semibold text-body">Earliest free times</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {earliest.map((e) => {
                            const on = form.date === e.date && form.start === e.start
                            return (
                              <button key={e.date} type="button" aria-pressed={on} onClick={() => setForm((f) => ({ ...f, date: e.date, start: e.start }))}
                                className={`h-10 rounded-lg border px-3.5 text-sm font-semibold transition-colors ${on ? 'border-accent bg-accent text-white' : 'border-field bg-white hover:border-accent hover:text-accent'}`}>
                                {formatDate(e.date)} · {e.label}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}
                    <div>
                      <DatePicker required label="Preferred day" min={todayISO()} max={lastBookableDay()} value={form.date} onChange={(v) => setForm((f) => ({ ...f, date: v }))} invalid={!!errors.date} isDisabled={fullDay} disabledText="fully booked" disabled={dateLocked} placeholder={dateLocked ? 'Enter your address first' : 'Choose a day'} />
                      {errors.date && <p className="mt-1 text-xs font-semibold text-danger">{errors.date}</p>}
                    </div>
                    <div className="sm:col-span-2">
                      <TimeSlots day={form.date} slots={slots} taken={timesReady ? dayTimes.taken : []} loading={slotsLoading} loadError={timesReady ? dayTimes.error : ''} value={form.start} onChange={(v) => setForm((f) => ({ ...f, start: v }))} hasPoint={!!point} hasDate={!!form.date} outOfArea={outOfArea} error={chosen ? '' : errors.start} />
                    </div>
                    <Field className="sm:col-span-2" label="Access notes (optional)" value={form.extra} onChange={setF('extra')} placeholder="e.g. Flat 4, buzzer 12, park at the back" />
                  </div>
                  <div className="mt-8 flex justify-between gap-3">
                    <Button variant="secondary" onClick={() => go(1)}><ArrowLeft size={16} strokeWidth={2} /> Back</Button>
                    {/* Stays grey while the address is outside our service area */}
                    <Button disabled={outOfArea} loading={checking || timeLoading} title={outOfArea ? 'This address is outside our service area' : undefined} onClick={async () => { if (await validateDetails()) go(3) }}>{checking || timeLoading ? 'Checking…' : <>Review <ArrowRight size={16} strokeWidth={2} /></>}</Button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div>
                  <h2 className="text-xl font-bold tracking-[-0.02em] sm:text-2xl">Check and send</h2>
                  <div className="on-dark vector deep mt-5 rounded-xl px-5 py-2 text-white sm:px-6">
                    <dl className="divide-y divide-white/15 text-[15px]">
                      {[
                        ['Device', `${finalBrand} ${finalModel}`],
                        ...(issues.length
                          ? issues.map((i) => [issueLabel(i), priceOf(i)])
                          : [['Problem', note.trim() ? 'Described in your own words' : 'Shown in your photos / video']]),
                        ...(note.trim() ? [['Your notes', `“${note.trim()}”`]] : []),
                        ...(files.length ? [['Photos / video', `${files.filter((f) => !isVideo(f)).length} photo(s), ${files.filter(isVideo).length} video(s)`]] : []),
                        ...(BUSINESS.warrantyMonths ? [['Warranty', `${BUSINESS.warrantyMonths} months`]] : []),
                        ['Visit', `${formatDate(form.date, { year: true })} · arrive ${chosen ? `${timeLabel(chosen.start)} (repair until ${timeLabel(chosen.end)})` : ''}`],
                      ].map(([k, v]) => (
                        <div key={k} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3">
                          <dt className="text-tint">{k}</dt>
                          <dd className="max-w-[420px] text-right font-semibold">{v}</dd>
                        </div>
                      ))}
                      <div className="flex items-baseline justify-between gap-4 py-4">
                        <dt className="text-base font-bold">Total price</dt>
                        <dd className="text-2xl font-bold text-[#9fe0bc] sm:text-3xl">{issues.length ? totalText : 'Quote'}</dd>
                      </div>
                    </dl>
                  </div>
                  <p className="mt-3 text-xs text-muted">Final price agreed before we start. Pay after the repair. <Link to="/prices#price-table" className="font-semibold text-accent underline">Price list</Link></p>

                  <div className={`mt-5 grid gap-3 ${SITE.phone ? 'sm:grid-cols-2' : ''}`}>
                    {SITE.whatsapp ? (
                      <Button variant="whatsapp" size="lg" target="_blank" rel="noreferrer"
                        href={`${SITE.whatsapp}?text=${encodeURIComponent(`Hello FixZeno, I have a question about my repair: ${finalBrand} ${finalModel} — ${issues.map(issueLabel).join(', ') || 'see description'}. Price shown: ${totalText}.`)}`}>
                        <WhatsAppIcon width={18} height={18} /> WhatsApp us
                      </Button>
                    ) : (
                      <Button variant="whatsapp" size="lg" to="/contact#message"><WhatsAppIcon width={18} height={18} /> Message us</Button>
                    )}
                    {SITE.phone && <Button size="lg" variant="secondary" href={SITE.phoneLink}><Phone size={18} aria-hidden="true" /> Call now</Button>}
                  </div>

                  {submitError && <p role="alert" className="mt-4 rounded-2xl bg-danger-tint px-4 py-3 text-sm font-semibold text-danger">{submitError}</p>}
                  <div className="mt-6 flex justify-between gap-3 border-t border-line pt-6">
                    <Button variant="secondary" onClick={() => go(2)}><ArrowLeft size={16} strokeWidth={2} /> Back</Button>
                    <Button onClick={submit} loading={sending}>{sending ? 'Sending…' : 'Send booking request'}</Button>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
    </>
  )
}


// Arrival times the technician can still make on the chosen day
function TimeSlots({ day, slots, taken, loading, loadError, value, onChange, hasPoint, hasDate, outOfArea, error }) {
  const travel = slots[0]?.travel
  const [tapped, setTapped] = useState(null) // a taken time the customer pressed: { day, start }
  const blocked = tapped?.day === day ? taken.find((t) => t.start === tapped.start) : null
  const times = [...slots, ...taken].sort((a, b) => a.start - b.start)
  const whatsapp = SITE.whatsapp // empty until the owner adds the number
  const contact = 'inline-flex h-10 items-center rounded-lg border border-field bg-white px-4 text-sm font-semibold text-ink hover:border-accent hover:text-accent'
  let msg = null
  if (outOfArea) msg = 'No times for this area.'
  else if (!hasPoint) msg = 'Enter your address first.'
  else if (!hasDate) msg = 'Pick a day to see the free arrival times.'
  else if (loading) msg = 'Checking the free times…'
  else if (loadError) msg = loadError
  else if (!times.length) msg = 'No free times on this day. Please choose another day.'
  return (
    <div role="group" aria-labelledby="slot-label">
      <p id="slot-label" className="text-[13px] font-semibold text-body">Arrival time<Star /></p>
      <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
        One technician, working {timeLabel(toMin(SCHEDULE.dayStart))} – {timeLabel(toMin(SCHEDULE.dayEnd))}. Each repair takes about {SCHEDULE.serviceMin} minutes{travel ? `, and it is about ${travel} min to reach you` : ''}.
      </p>
      {msg ? (
        <p className={`mt-2.5 rounded-lg border border-dashed px-4 py-3.5 text-sm ${error ? 'border-danger text-danger' : 'border-field text-muted'}`}>{error && !outOfArea ? error : msg}</p>
      ) : (
        <ul className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {times.map((s) => {
            const on = !s.state && s.start === value
            return (
              <li key={s.start}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => { if (s.state) setTapped({ day, start: s.start }); else { setTapped(null); onChange(s.start) } }}
                  className={`flex h-12 w-full flex-col items-center justify-center rounded-lg border text-[15px] font-semibold leading-tight transition-colors ${on ? 'border-accent bg-accent text-white' : s.state ? `border-line bg-band text-muted ${blocked?.start === s.start ? 'ring-2 ring-danger' : ''}` : 'border-field bg-white text-ink hover:border-accent hover:text-accent'}`}
                >
                  {s.label}
                  {s.state && <span className="text-xs font-semibold">{s.state === 'repairing' ? 'Busy' : 'Booked'}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {!msg && !slots.length && <p className="mt-2 text-sm font-semibold text-body">Every time on this day is taken. Please choose another day.</p>}
      {!msg && blocked && (
        <div role="alert" className="mt-2.5 rounded-lg border border-warning-line bg-warning-tint px-4 py-3">
          <p className="text-sm font-bold text-warning">{blocked.state === 'repairing' ? `Our technician is on another repair at ${blocked.label}` : `${blocked.label} is occupied`}</p>
          <p className="mt-0.5 text-[13px] text-body">Please select another time, or contact us and we will try to help.</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button type="button" onClick={() => setTapped(null)} className="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white">Select another time</button>
            {whatsapp
              ? <a href={whatsapp} target="_blank" rel="noreferrer" className={contact}>Contact us</a>
              : <Link to="/contact" className={contact}>Contact us</Link>}
          </div>
        </div>
      )}
      {error && !msg && <p className="mt-1.5 text-xs font-semibold text-danger">{error}</p>}
      {value != null && slots.some((s) => s.start === value) && (
        <p className="mt-2 text-xs font-semibold text-success">
          We arrive at {timeLabel(value)} and should be done by {timeLabel(value + SCHEDULE.serviceMin)}.
        </p>
      )}
    </div>
  )
}
