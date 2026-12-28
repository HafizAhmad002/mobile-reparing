import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Bell, Check, Clock, Lock, MapPin, MessageSquareText, Package, RotateCcw, Store, Tag } from 'lucide-react'
import AddressField from '../AddressField'
import Select from '../ui/Select'
import Field from '../ui/Field'
import { photoPreview } from '../../lib/attachments'
import Button from '../ui/Button'
import { DEFAULTS, PRICE_GROUPS, currentSettings, resetSettings, saveSettings } from '../../lib/settings'
import { reverseGeocode } from '../../lib/geo'
import { isAllDay, timeLabel, toHHMM, toMin } from '../../lib/schedule'
import { Card } from './shared'
import TemplatesCard from './TemplatesCard'
import StockCard from './StockCard'
import PasswordCard from './PasswordCard'
import PriceByModel from './PriceByModel'
import ServicesEditor from './ServicesEditor'
import { Help, KINDS, kindOf, numCls } from './priceInputs'
import { NotificationSettings } from './Notifications'
import { setAdminPrefs, useAdminPrefs } from '../../lib/store'

const LocationMap = lazy(() => import('../LocationMap'))

// Any half hour of the day. The day may end at midnight (24:00), so "open 24 hours" is 12:00am – 12:00am.
const halfHours = (from, to) => Array.from({ length: (to - from) / 30 + 1 }, (_, i) => from + i * 30).map((m) => ({ value: toHHMM(m), label: m === 1440 ? '12:00am (midnight)' : timeLabel(m) }))
const START_TIMES = halfHours(0, 23 * 60 + 30)
const END_TIMES = halfHours(30, 1440)
const LENGTHS = [30, 45, 60, 75, 90, 120].map((m) => ({ value: m, label: m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? 's' : ''}`.replace('1.25 hours', '1 h 15 min').replace('1.5 hours', '1 h 30 min') }))
const STEPS = [15, 30, 60].map((m) => ({ value: m, label: `Every ${m} minutes` }))
const LEADS = [15, 30, 45, 60, 90, 120, 180].map((m) => ({ value: m, label: m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? 's' : ''}` }))
const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']]
// The opening hours text shown on the website (top bar, footer, Contact page), made from the working days and times
function hoursText(sched) {
  const runs = [] // Mon-Fri, Sun ...
  DAYS.forEach(([n, name], i) => {
    if (!sched.workDays.includes(n)) return
    if (i > 0 && sched.workDays.includes(DAYS[i - 1][0])) runs.at(-1).to = name
    else runs.push({ from: name, to: name })
  })
  const days = runs.map((r) => (r.from === r.to ? r.from : `${r.from}-${r.to}`)).join(', ')
  const times = isAllDay(sched.dayStart, sched.dayEnd) ? 'open 24 hours' : `${timeLabel(toMin(sched.dayStart))}-${timeLabel(toMin(sched.dayEnd))}`.replace(/:00/g, '')
  return days ? `${days}, ${times}` : ''
}
const ALL_DAY_TEXT = /open 24 hours/i
// The settings pages: the admin picks one at the top instead of scrolling past the others
const SECTIONS = [
  { id: 'hours', label: 'Hours', icon: Clock },
  { id: 'area', label: 'Area', icon: MapPin },
  { id: 'business', label: 'Business', icon: Store },
  { id: 'prices', label: 'Prices', icon: Tag },
  { id: 'templates', label: 'Templates', icon: MessageSquareText },
  { id: 'stock', label: 'Accessories', icon: Package },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'password', label: 'Login & password', icon: Lock },
]
const PRICE_VIEWS = [['models', 'By phone or tablet model'], ['services', 'My services'], ['groups', 'Whole groups (bulk)']]

// One editable price row
function PriceRow({ row, value, onChange }) {
  const kind = kindOf(value)
  const setKind = (k) => {
    const n = value.min ?? value.fixed ?? value.from ?? 0
    const keep = value.hidden ? { hidden: true } : {}
    onChange(k === 'quote' ? keep : k === 'free' ? { free: true, ...keep } : k === 'fixed' ? { fixed: n, ...keep } : k === 'from' ? { from: n, ...keep } : { min: n, max: value.max ?? n, ...keep })
  }
  const num = (field) => (
    <input
      type="number" min="0" step="0.01" inputMode="decimal" aria-label={`${row.label}: ${field}`}
      value={value[field] ?? ''}
      onChange={(e) => onChange({ ...value, [field]: e.target.value === '' ? 0 : Number(e.target.value) })}
      className={numCls}
    />
  )
  const changed = JSON.stringify(value) !== JSON.stringify(DEFAULTS.prices[row.id])
  return (
    <li className={`grid gap-2 border-b border-line py-3 last:border-0 sm:grid-cols-[1fr_170px_200px_70px] sm:items-center sm:gap-3 ${value.hidden ? 'opacity-50' : ''}`}>
      <p className="text-sm font-semibold">{row.label}{changed && <span className="ml-1.5 rounded bg-tint px-1.5 py-0.5 text-xs font-semibold text-accent">CHANGED</span>}</p>
      <Select variant="compact" ariaLabel={`${row.label}: price type`} value={kind} onChange={setKind} options={KINDS} />
      <div className="flex items-center gap-2">
        {kind === 'free' && <span className="text-sm font-bold text-success">FREE</span>}
        {kind === 'quote' && <span className="text-sm text-muted">No price shown</span>}
        {kind === 'fixed' && <><span className="text-sm text-muted">£</span>{num('fixed')}</>}
        {kind === 'from' && <><span className="whitespace-nowrap text-sm text-muted">From £</span>{num('from')}</>}
        {kind === 'range' && <><span className="text-sm text-muted">£</span>{num('min')}<span className="text-sm text-muted">to</span>{num('max')}</>}
      </div>
      <label className="flex items-center gap-1.5 text-xs font-semibold text-muted"><input type="checkbox" checked={Boolean(value.hidden)} onChange={(e) => { const { hidden: _h, ...rest } = value; onChange(e.target.checked ? { ...rest, hidden: true } : rest) }} className="size-4 accent-accent" />Hide</label>
    </li>
  )
}

export default function Settings() {
  const [params, setParams] = useSearchParams()
  const section = SECTIONS.some((x) => x.id === params.get('section')) ? params.get('section') : 'hours'
  const goTo = (id) => setParams({ tab: 'settings', section: id }, { replace: true })
  const [form, setForm] = useState(currentSettings)
  const [saved, setSaved] = useState(false)
  const [baseText, setBaseText] = useState(form.schedule.BASE.label || '')
  const [priceTab, setPriceTab] = useState('iphone')
  const [priceView, setPriceView] = useState('models')
  const job = useRef(0)
  const [baseline, setBaseline] = useState(() => JSON.stringify(currentSettings())) // last saved values

  const dirty = JSON.stringify(form) !== baseline
  const s = form.schedule
  const allDay = isAllDay(s.dayStart, s.dayEnd)
  const typedHours = useRef(null) // the opening hours text the owner had before "Open 24 hours"
  const setSchedule = (patch) => { setSaved(false); setForm((f) => ({ ...f, schedule: { ...f.schedule, ...patch } })) }
  // "Open 24 hours" also updates the opening hours text the website shows
  const toggleAllDay = () => {
    setSaved(false)
    setForm((f) => {
      const turnOn = !isAllDay(f.schedule.dayStart, f.schedule.dayEnd)
      const schedule = { ...f.schedule, ...(turnOn ? { dayStart: '00:00', dayEnd: '24:00' } : { dayStart: DEFAULTS.schedule.dayStart, dayEnd: DEFAULTS.schedule.dayEnd }) }
      const shown = f.business.hours || ''
      if (turnOn && !ALL_DAY_TEXT.test(shown)) typedHours.current = shown
      const hours = turnOn ? hoursText(schedule) : ALL_DAY_TEXT.test(shown) ? (typedHours.current ?? hoursText(schedule)) : shown
      return { ...f, schedule, business: { ...f.business, hours } }
    })
  }
  const setArea = (patch) => { setSaved(false); setForm((f) => ({ ...f, area: { ...f.area, ...patch } })) }
  const setBusiness = (patch) => { setSaved(false); setForm((f) => ({ ...f, business: { ...f.business, ...patch } })) }
  const setModelPrices = (modelPrices) => { setSaved(false); setForm((f) => ({ ...f, modelPrices })) }
  const setServices = (services) => { setSaved(false); setForm((f) => ({ ...f, services })) }
  const setPrice = (id, v) => { setSaved(false); setForm((f) => ({ ...f, prices: { ...f.prices, [id]: v } })) }

  // Problems that block saving
  const errors = useMemo(() => {
    const e = []
    if (toMin(s.dayEnd) - toMin(s.dayStart) < s.serviceMin) e.push('The working day is shorter than one repair. Make the end time later.')
    if (!s.workDays.length) e.push('Choose at least one working day.')
    Object.entries(form.prices).forEach(([id, p]) => {
      if (p.min != null && p.max != null && p.max < p.min) {
        const row = PRICE_GROUPS.flatMap((g) => g.rows).find((r) => r.id === id)
        e.push(`“${row?.label}”: the highest price is lower than the lowest price.`)
      }
    })
    Object.entries(form.modelPrices).forEach(([key, p]) => {
      if (p.min != null && p.max != null && p.max < p.min) e.push(`A price you set for ${key.split('|').slice(1, 3).join(' ')} has the highest price lower than the lowest.`)
    })
    form.services.forEach((svc) => {
      if (!svc.name.trim()) e.push('A service has no name.')
      if (svc.price.min != null && svc.price.max != null && svc.price.max < svc.price.min) e.push(`“${svc.name}”: the highest price is lower than the lowest price.`)
    })
    return e
  }, [form, s])

  const [busy, setBusy] = useState(false)
  // Show what the server saved (e.g. an uploaded photo is now a link)
  const showSaved = () => {
    const fresh = currentSettings()
    setForm(fresh)
    setBaseText(fresh.schedule.BASE.label || '')
    setBaseline(JSON.stringify(fresh))
    setSaved(true)
  }
  const save = async () => {
    if (errors.length || busy) return
    setBusy(true)
    const districts = (form.area.districts || []).filter((d) => d.code.length >= 2)
    const result = await saveSettings({ ...form, area: { ...form.area, districts } })
    setBusy(false)
    if (result.ok) showSaved()
  }
  const reset = async () => {
    if (!window.confirm('Put every setting and price back to the original values?')) return
    if ((await resetSettings()).ok) showSaved()
  }
  const undo = () => { const back = JSON.parse(baseline); setForm(back); setBaseText(back.schedule.BASE.label || ''); setSaved(false) }

  const pickBase = (p) => {
    if (p.lat == null) return
    setBaseText(p.address || baseText)
    setSchedule({ BASE: { lat: p.lat, lon: p.lon, label: p.address || baseText } })
  }
  const dragBase = async (p) => {
    setSchedule({ BASE: { ...s.BASE, lat: p.lat, lon: p.lon } })
    const n = ++job.current
    const place = await reverseGeocode(p.lat, p.lon).catch(() => null)
    if (n !== job.current || !place) return
    setBaseText(place.address)
    setForm((f) => ({ ...f, schedule: { ...f.schedule, BASE: { lat: p.lat, lon: p.lon, label: place.address } } }))
  }
  const same = (a, b) => Math.abs(a.lat - b.lat) < 1e-6 && Math.abs(a.lon - b.lon) < 1e-6
  // "My start location" only when the circle follows a start location that is not the city centre
  const centreOnBase = same(form.area, s.BASE) && !same(form.area, DEFAULTS.area)

  const group = PRICE_GROUPS.find((g) => g.id === priceTab)

  return (
    <div className="space-y-5 pb-28">
      {/* One button for each part of the settings */}
      <nav aria-label="Settings sections" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 [scrollbar-width:none]">
        {SECTIONS.map(({ id, label, icon: Icon }) => {
          const on = section === id
          return (
            <button key={id} type="button" onClick={() => goTo(id)} aria-current={on ? 'page' : undefined}
              className={`inline-flex h-11 flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-[13px] font-semibold transition-colors ${on ? 'border-accent bg-accent text-white' : 'border-line bg-white text-body hover:border-accent hover:text-accent'}`}>
              <Icon size={15} strokeWidth={2} aria-hidden="true" />{label}
            </button>
          )
        })}
      </nav>

      {/* Working hours */}
      {section === 'hours' && <Card title="Working hours">
        <div className="mb-5">
          <button type="button" aria-pressed={allDay}
            onClick={toggleAllDay}
            className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border px-4 text-sm font-semibold transition-colors ${allDay ? 'border-accent bg-accent text-white' : 'border-field bg-white text-muted hover:border-accent'}`}>
            {allDay && <Check size={14} strokeWidth={3} aria-hidden="true" />}Open 24 hours
          </button>
          <Help>{allDay ? 'Customers can book any time of the day, up to midnight. The opening hours on the website (top bar, footer, Contact page) say “open 24 hours”. Press again to choose your own hours.' : 'Or choose your own start and end times below.'}</Help>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div><Select label="Start of the day" value={s.dayStart} onChange={(v) => setSchedule({ dayStart: v })} options={START_TIMES} /><Help>You leave your start location at this time.</Help></div>
          <div><Select label="End of the day" value={s.dayEnd} onChange={(v) => setSchedule({ dayEnd: v })} options={END_TIMES} /><Help>The last repair must be finished by this time.</Help></div>
          <div><Select label="Time for one repair" value={s.serviceMin} onChange={(v) => setSchedule({ serviceMin: v })} options={LENGTHS} /><Help>Each booking blocks this much time, plus the drive.</Help></div>
          <div><Select label="Times shown to customers" value={s.stepMin} onChange={(v) => setSchedule({ stepMin: v })} options={STEPS} /><Help>After the first free time, e.g. 9:00, 9:30, 10:00.</Help></div>
          <div><Select label="Same-day notice" value={s.leadMin} onChange={(v) => setSchedule({ leadMin: v })} options={LEADS} /><Help>For bookings today, the earliest time is at least this far from now.</Help></div>
        </div>
        <fieldset className="mt-6">
          <legend className="text-[13px] font-semibold text-body">Working days</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {DAYS.map(([n, label]) => {
              const on = s.workDays.includes(n)
              return (
                <button key={n} type="button" aria-pressed={on}
                  onClick={() => setSchedule({ workDays: on ? s.workDays.filter((d) => d !== n) : [...s.workDays, n].sort() })}
                  className={`inline-flex h-11 min-w-[64px] items-center justify-center gap-1.5 rounded-lg border px-4 text-sm font-semibold transition-colors ${on ? 'border-accent bg-accent text-white' : 'border-field bg-white text-muted hover:border-accent'}`}>
                  {on && <Check size={14} strokeWidth={3} aria-hidden="true" />}{label}
                </button>
              )
            })}
          </div>
          <Help>Customers can’t book days that are switched off.</Help>
        </fieldset>
      </Card>}

      {/* Start location + service area */}
      {section === 'area' && <Card title="Start location and service area">
        <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
          <div className="min-w-0 space-y-5">
            <div>
              <AddressField label="Where you start the day" value={baseText} onChange={setBaseText} onPick={pickBase} />
              <Help>Usually your home or shop. The drive to the first customer is counted from here. You can also drag the pin.</Help>
            </div>
            <div>
              <label htmlFor="radius" className="flex items-center justify-between text-[13px] font-semibold text-body">
                Service area size <span className="text-base font-bold text-accent">{form.area.radiusKm} km</span>
              </label>
              <input id="radius" type="range" min="3" max="40" step="1" value={form.area.radiusKm} onChange={(e) => setArea({ radiusKm: Number(e.target.value) })} className="mt-3 w-full accent-accent" />
              <div className="flex justify-between text-xs text-muted"><span>3 km</span><span>40 km</span></div>
              <Help>Customers outside the blue circle see “Service out of area” and can’t book.</Help>
            </div>
            <div>
              <Select
                label="Centre of the circle"
                value={centreOnBase ? 'base' : 'default'}
                onChange={(v) => setArea(v === 'base' ? { lat: s.BASE.lat, lon: s.BASE.lon } : { lat: DEFAULTS.area.lat, lon: DEFAULTS.area.lon })}
                options={[{ value: 'default', label: 'Manchester city centre' }, { value: 'base', label: 'My start location' }]}
              />
            </div>
          </div>
          <Suspense fallback={<div className="h-[340px] animate-pulse rounded-[10px] bg-band" />}>
            <LocationMap point={{ lat: s.BASE.lat, lon: s.BASE.lon }} area={form.area} fitArea onMove={dragBase} label="Map of your start location and service area" className="h-[340px] lg:h-full lg:min-h-[340px]" />
          </Suspense>
        </div>
        {/* Extra postcode districts with a call-out fee */}
        <div className="mt-6 border-t border-line pt-5">
          <p className="text-[13px] font-semibold text-body">Extra postcode districts</p>
          <Help>Districts you also cover, even outside the circle, with an optional call-out fee. Example: WA14 (Altrincham) with £10.</Help>
          <ul className="mt-3 space-y-2">
            {(form.area.districts || []).map((d, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2">
                <input aria-label="Postcode district" value={d.code} onChange={(e) => setArea({ districts: form.area.districts.map((x, j) => (j === i ? { ...x, code: e.target.value.toUpperCase().replace(/\s/g, '') } : x)) })} placeholder="e.g. WA14" className={`${numCls} !w-28`} />
                <span className="text-sm text-muted">Call-out fee £</span>
                <input aria-label="Call-out fee" type="number" min="0" value={d.fee ?? 0} onChange={(e) => setArea({ districts: form.area.districts.map((x, j) => (j === i ? { ...x, fee: Math.max(0, Number(e.target.value)) } : x)) })} className={`${numCls} !w-24`} />
                <button type="button" onClick={() => setArea({ districts: form.area.districts.filter((_, j) => j !== i) })} className="h-10 rounded-lg px-3 text-sm font-semibold text-muted hover:text-danger">Remove</button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setArea({ districts: [...(form.area.districts || []), { code: '', fee: 0 }] })} className="mt-2 h-10 rounded-lg border border-field px-4 text-sm font-semibold hover:border-accent hover:text-accent">+ Add district</button>
        </div>
      </Card>}

      {/* Business: shown to customers and on receipts */}
      {section === 'business' && <Card title="Business details">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Field label="Technician first name" value={form.business.techName} onChange={(e) => setBusiness({ techName: e.target.value })} /><Help>Shown to customers on their tracking page.</Help></div>
          <div><Select label="Default warranty" value={form.business.warrantyMonths} onChange={(v) => setBusiness({ warrantyMonths: v })} options={[1, 3, 6, 12].map((m) => ({ value: m, label: `${m} month${m > 1 ? 's' : ''}` }))} /><Help>Filled in when you complete a repair.</Help></div>
          <div className="sm:col-span-2"><Field label="Review link" value={form.business.reviewLink} onChange={(e) => setBusiness({ reviewLink: e.target.value })} placeholder="e.g. https://g.page/r/…/review" /><Help>Sent to customers when a repair is completed.</Help></div>
          <div><Field label="Phone number" type="tel" value={form.business.phone} onChange={(e) => setBusiness({ phone: e.target.value })} placeholder="07700 900123" /><Help>Shown on the Contact page, tracking page and receipts.</Help></div>
          <div><Field label="WhatsApp number" type="tel" value={form.business.whatsapp} onChange={(e) => setBusiness({ whatsapp: e.target.value })} placeholder="+44 7700 900123" /><Help>The WhatsApp buttons on the website open a chat with this number. Left empty, they open the contact form.</Help></div>
          <div><Field label="Email address" type="email" value={form.business.email} onChange={(e) => setBusiness({ email: e.target.value })} placeholder="hello@example.com" /><Help>Shown on the Contact page.</Help></div>
          <div><Field label="Opening hours" value={form.business.hours} onChange={(e) => setBusiness({ hours: e.target.value })} placeholder="Mon – Sat, 9am – 6pm" /><Help>Shown on the Contact page and at the bottom of the website.</Help></div>
          <div><Field label="Instagram link" type="url" value={form.business.instagram || ''} onChange={(e) => setBusiness({ instagram: e.target.value })} placeholder="https://instagram.com/yourpage" /><Help>Optional. The icon at the bottom of the website only shows when there is a link.</Help></div>
          <div><Field label="Facebook link" type="url" value={form.business.facebook || ''} onChange={(e) => setBusiness({ facebook: e.target.value })} placeholder="https://facebook.com/yourpage" /><Help>Optional. Same as Instagram.</Help></div>
          <div className="flex items-center gap-4 sm:col-span-2">
            {form.business.techPhoto ? <img src={form.business.techPhoto} alt="" className="size-14 rounded-full object-cover" /> : <span className="grid size-14 place-items-center rounded-full bg-band text-xs text-muted">Photo</span>}
            <label className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-field px-4 text-sm font-semibold hover:border-accent hover:text-accent">
              Upload technician photo
              <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { const img = await photoPreview(f, 240, 0.82); if (img) setBusiness({ techPhoto: img }) } }} />
            </label>
            {form.business.techPhoto && <button type="button" onClick={() => setBusiness({ techPhoto: '' })} className="text-sm font-semibold text-muted hover:text-danger">Remove</button>}
          </div>
        </div>
      </Card>}

      {/* Prices */}
      {section === 'prices' && <Card title="Prices" action={<span className="hidden text-xs text-muted sm:inline">Shown on the Prices page and used for booking estimates</span>}>
        {/* Three ways to change prices */}
        <div className="mb-5 flex flex-wrap gap-2 border-b border-line pb-5" role="group" aria-label="How to change prices">
          {PRICE_VIEWS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={priceView === id} onClick={() => setPriceView(id)}
              className={`h-11 rounded-lg border px-4 text-sm font-semibold transition-colors ${priceView === id ? 'border-accent bg-accent text-white' : 'border-line bg-white text-body hover:border-accent hover:text-accent'}`}>{label}</button>
          ))}
        </div>
        {priceView === 'models' && <PriceByModel value={form.modelPrices} onChange={setModelPrices} />}
        {priceView === 'services' && <ServicesEditor value={form.services} onChange={setServices} />}
        {priceView === 'groups' && <>
        <Help>Change a price for a whole group of models at once. Prices you set for one model (in “By phone or tablet model”) win over these.</Help>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Price list">
          {PRICE_GROUPS.map((g) => (
            <button key={g.id} type="button" aria-pressed={priceTab === g.id} onClick={() => setPriceTab(g.id)}
              className={`h-10 rounded-lg px-4 text-sm font-semibold transition-colors ${priceTab === g.id ? 'bg-accent text-white' : 'bg-page text-body hover:bg-line'}`}>{g.label}</button>
          ))}
        </div>
        {/* Bulk change for this list */}
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-page px-4 py-3 text-sm">
          <span className="font-semibold text-body">Change all {group.label} prices:</span>
          {[-10, -5, 5, 10].map((p) => (
            <button key={p} type="button" onClick={() => group.rows.forEach((row) => {
              const v = form.prices[row.id]
              const k = (n) => (n == null ? n : Math.max(0, Math.round(n * (1 + p / 100))))
              setPrice(row.id, { ...v, ...(v.min != null ? { min: k(v.min) } : {}), ...(v.max != null ? { max: k(v.max) } : {}), ...(v.fixed != null ? { fixed: k(v.fixed) } : {}), ...(v.from != null ? { from: k(v.from) } : {}) })
            })} className="h-9 rounded-lg border border-line bg-white px-3 font-semibold hover:border-accent hover:text-accent">{p > 0 ? `+${p}` : p}%</button>
          ))}
          <span className="text-xs text-muted">Then press Save settings.</span>
        </div>
        <ul className="mt-2">
          {group.rows.map((row) => <PriceRow key={row.id} row={row} value={form.prices[row.id]} onChange={(v) => setPrice(row.id, v)} />)}
        </ul>
        </>}
      </Card>}

      {section === 'templates' && <TemplatesCard />}

      {section === 'stock' && <StockCard />}

      {section === 'notifications' && <NotificationsCard />}

      {section === 'password' && <PasswordCard />}

      <div className="flex justify-end">
        <button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-muted hover:bg-white hover:text-danger">
          <RotateCcw size={15} aria-hidden="true" /> Reset everything to the original values
        </button>
      </div>

      {/* Save bar */}
      <div className="fixed inset-x-0 bottom-0 z-[90] border-t border-line bg-white/95 backdrop-blur lg:left-[260px]">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <div className="min-w-0 text-sm" role="status">
            {errors.length ? <span className="font-semibold text-danger">{errors[0]}</span>
              : dirty ? <span className="font-semibold text-body">You have unsaved changes.</span>
                : saved ? <span className="inline-flex items-center gap-1.5 font-semibold text-success"><Check size={16} strokeWidth={2.5} aria-hidden="true" /> Saved. The website now uses these settings.</span>
                  : <span className="text-muted">Changes apply to the website as soon as you save.</span>}
          </div>
          <div className="flex gap-2">
            {dirty && <Button variant="secondary" onClick={undo}>Undo changes</Button>}
            <Button onClick={save} disabled={!dirty || busy || errors.length > 0}>Save settings</Button>
          </div>
        </div>
      </div>
    </div>
  )
}

// Settings > Notifications (saved straight away, separate from the Save button)
function NotificationsCard() {
  const prefs = useAdminPrefs()
  return <Card title="Notifications"><NotificationSettings prefs={prefs} onChange={setAdminPrefs} /></Card>
}
