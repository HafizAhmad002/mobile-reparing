import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Camera, Check, Mail, MapPin, MessageCircle, Phone, X } from 'lucide-react'
import Button from '../components/ui/Button'
import Field from '../components/ui/Field'
import Select from '../components/ui/Select'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { contactTopics, OTHER } from '../data/content'
import { BUSINESS } from '../data/business'
import { SCHEDULE } from '../data/schedule'
import { SITE } from '../data/site'
import { api } from '../lib/api'
import { addFiles, sizeText } from '../lib/attachments'
import { addMessage } from '../lib/store'
import { useSettings } from '../lib/settings'
import { normaliseUkPhone } from '../lib/format'
import { H1 } from '../components/sections/home/HomeHeading'

const EMPTY = { name: '', contact: '', topic: contactTopics[0], otherTopic: '', phoneModel: '', message: '' }

// Monday–Friday, Saturday and Sunday, from the working days and times in Admin → Settings
function weekRows() {
  const works = (day) => SCHEDULE.workDays.includes(day)
  const time = (open) => (open ? `${SCHEDULE.dayStart} – ${SCHEDULE.dayEnd}` : 'Closed')
  const weekdays = [[1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday']]
  const groups = []
  weekdays.forEach(([day, name]) => {
    const last = groups.at(-1)
    if (last && last.open === works(day)) last.to = name
    else groups.push({ from: name, to: name, open: works(day) })
  })
  return [
    ...groups.map((g) => ({ days: g.from === g.to ? g.from : `${g.from} – ${g.to}`, time: time(g.open) })),
    { days: 'Saturday', time: time(works(6)) },
    { days: 'Sunday', time: time(works(0)) },
  ]
}

function Way({ Icon, title, text, tone = 'text-ink', children }) {
  return (
    <li className="flex items-center gap-4 border-b border-line py-4">
      <Icon size={23} strokeWidth={1.9} className={`shrink-0 ${tone}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-base font-semibold">{title}</p>
        <p className="break-words text-sm text-muted">{text}</p>
      </div>
      {children}
    </li>
  )
}

function TrackBox() {
  const navigate = useNavigate()
  const [ref, setRef] = useState('')
  const submit = (e) => {
    e.preventDefault()
    const clean = ref.replace(/\s+/g, '').toUpperCase()
    navigate(clean ? `/track/${encodeURIComponent(clean)}` : '/track')
  }
  return (
    <form onSubmit={submit} className="mt-auto rounded-xl border border-line bg-white p-6">
      <h2 className="text-[22px] font-bold tracking-[-0.02em]">Track my repair</h2>
      <label htmlFor="contact-ref" className="mt-4 block text-sm text-muted">Booking reference (shown after you book)</label>
      <div className="mt-2 flex gap-2">
        <input id="contact-ref" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="FP-XXXXXX" maxLength={12}
          className="h-12 min-w-0 flex-1 rounded-lg border border-field bg-white px-4 text-[15px] uppercase outline-none focus:border-accent focus:ring-2 focus:ring-accent" />
        <Button type="submit">Track</Button>
      </div>
    </form>
  )
}

// "Add a photo or short video": chosen files are sent after the message
function Attach({ files, onChange }) {
  const input = useRef(null)
  const [problem, setProblem] = useState('')
  const pick = (e) => {
    const result = addFiles(files, Array.from(e.target.files || []))
    setProblem(result.error)
    onChange(result.files)
    e.target.value = ''
  }
  return (
    <div>
      <button type="button" onClick={() => input.current.click()}
        className="flex min-h-14 w-full items-center gap-3 rounded-lg border-2 border-dashed border-field px-4 py-3 text-left text-sm hover:border-accent">
        <Camera size={20} strokeWidth={1.9} className="shrink-0" aria-hidden="true" />
        <span><b>Add a photo or short video</b> <span className="text-muted">— helps us bring the right part</span></span>
      </button>
      <input ref={input} id="contact-files" type="file" accept="image/*,video/*" multiple className="hidden" onChange={pick} tabIndex={-1} aria-hidden="true" />
      {files.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-2" aria-label="Files added">
          {files.map((f, i) => (
            <li key={`${f.name}-${f.size}`} className="flex max-w-full items-center gap-2 rounded-lg bg-tint py-1.5 pl-3 pr-1.5 text-[13px] font-semibold">
              <span className="truncate">{f.name}</span>
              <span className="shrink-0 text-muted">{sizeText(f.size)}</span>
              <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onChange(files.filter((_, j) => j !== i))} className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-white"><X size={14} /></button>
            </li>
          ))}
        </ul>
      )}
      {problem && <p role="alert" className="mt-2 text-xs font-semibold text-danger">{problem}</p>}
    </div>
  )
}

export default function Contact() {
  useDocumentTitle('Contact — FixZeno Manchester', 'Message FixZeno on WhatsApp, call, email or use the form. We repair phones at your door in Manchester.')
  useSettings() // phone, email and hours come from Admin → Settings
  // The chat buttons lead here when there is no WhatsApp number: go straight to the form
  const { hash } = useLocation()
  useEffect(() => {
    if (hash === '#message') document.getElementById('message')?.scrollIntoView({ block: 'start' })
  }, [hash])
  const [form, setForm] = useState(EMPTY)
  const [files, setFiles] = useState([])
  const [errors, setErrors] = useState({})
  const [sent, setSent] = useState(null) // { missed: number of files that did not upload }
  const [sending, setSending] = useState(false)
  const setF = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const onSubmit = async (e) => {
    e.preventDefault()
    if (sending) return
    const err = {}
    if (!form.name.trim()) err.name = 'Please enter your name.'
    if (!form.contact.trim()) err.contact = 'Please enter an email or phone number.'
    else if (!/@/.test(form.contact) && !normaliseUkPhone(form.contact)) err.contact = 'Please enter an email address or a phone number.'
    if (form.topic === OTHER && !form.otherTopic.trim()) err.otherTopic = 'Please type your topic.'
    if (!form.message.trim()) err.message = 'Please write your message.'
    setErrors(err)
    if (Object.keys(err).length) return
    setSending(true)
    try {
      const result = await addMessage({
        name: form.name.trim(),
        contact: form.contact.trim(),
        topic: form.topic === OTHER ? form.otherTopic.trim() : form.topic,
        phoneModel: form.phoneModel.trim(),
        message: form.message.trim(),
      })
      let missed = 0
      for (const file of files) {
        const data = new FormData()
        data.append('file', file)
        try {
          await api(`/contact/${result.id}/attachments`, { method: 'POST', form: data, headers: { 'X-Upload-Token': result.uploadToken } })
        } catch {
          missed += 1
        }
      }
      setSent({ missed })
    } catch (error) {
      setErrors({ send: error.message })
    }
    setSending(false)
  }
  const again = () => { setSent(null); setForm(EMPTY); setFiles([]) }
  const problem = (k) => errors[k] && <p className="mt-1 text-xs font-semibold text-danger">{errors[k]}</p>

  return (
    <div className="wrap pt-10 lg:pt-[60px]">
      <h1 className={H1}>Talk to a real person</h1>
      <p className="mt-4 max-w-[620px] text-[17px] leading-relaxed text-muted sm:text-lg">
        {SITE.whatsapp ? 'We come to you. WhatsApp is fastest; we reply during opening hours.' : 'We come to you. Send us a message and we will reply during opening hours.'}
      </p>

      <div className="mt-10 grid gap-8 lg:mt-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10">
        <div className="flex min-w-0 flex-col max-lg:order-2">
          <ul className="border-t border-line">
            {SITE.whatsapp && (
              <Way Icon={MessageCircle} tone="text-whatsapp" title="WhatsApp" text="Fastest — send a photo of the damage">
                <Button href={SITE.whatsapp} target="_blank" rel="noreferrer" variant="secondary" className="shrink-0 !px-4">Open chat</Button>
              </Way>
            )}
            {SITE.phone && (
              <Way Icon={Phone} title="Call" text={SITE.phone}>
                <a href={SITE.phoneLink} className="inline-flex min-h-11 shrink-0 items-center font-semibold text-accent underline underline-offset-4">Call now</a>
              </Way>
            )}
            {SITE.email && <Way Icon={Mail} title="Email" text={<a href={SITE.emailLink} className="break-all hover:text-accent">{SITE.email}</a>} />}
            <Way Icon={MapPin} title="Address" text={SITE.address}>
              <a href={SITE.directions} target="_blank" rel="noreferrer" className="inline-flex min-h-11 shrink-0 items-center font-semibold text-accent underline underline-offset-4">Directions</a>
            </Way>
          </ul>

          <h2 className="mt-8 text-[22px] font-bold tracking-[-0.02em]">Opening hours</h2>
          {BUSINESS.hours ? (
            <p className="mt-3 text-[15px]">{BUSINESS.hours}</p>
          ) : (
            <dl className="mt-3 space-y-2">
              {weekRows().map((r) => (
                <div key={r.days} className="flex justify-between gap-4 text-[15px]">
                  <dt>{r.days}</dt>
                  <dd className="whitespace-nowrap tabular-nums">{r.time}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-8 flex flex-1 flex-col"><TrackBox /></div>
        </div>

        <form id="message" onSubmit={onSubmit} noValidate className="min-w-0 scroll-mt-24 rounded-xl border border-line bg-white p-5 sm:p-8" aria-labelledby="message-title">
          <h2 id="message-title" className="text-[28px] font-bold tracking-[-0.02em]">Send a message</h2>
          {sent ? (
            <div role="status" className="mt-6 rounded-xl bg-success-tint p-8 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-full bg-white text-success"><Check size={22} strokeWidth={2.5} aria-hidden="true" /></span>
              <p className="mt-3 text-lg font-bold text-success">Message sent</p>
              <p className="mt-1 text-sm text-body">Thank you. We will get back to you soon.</p>
              {sent.missed > 0 && <p className="mt-2 text-sm font-semibold text-danger">{sent.missed} {sent.missed === 1 ? 'file did' : 'files did'} not upload. Please send {sent.missed === 1 ? 'it' : 'them'} on WhatsApp.</p>}
              <Button variant="secondary" className="mt-4" onClick={again}>Send another</Button>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              <div>
                <Field label="Your name" value={form.name} onChange={setF('name')} autoComplete="name" maxLength={80} />
                {problem('name')}
              </div>
              <div>
                <Field label="Phone or email" value={form.contact} onChange={setF('contact')} maxLength={254} />
                {problem('contact')}
              </div>
              <Select label="What’s it about?" value={form.topic} onChange={(v) => setForm((f) => ({ ...f, topic: v }))} options={contactTopics.map((t) => ({ value: t, label: t }))} />
              <Field label="Phone model (optional)" value={form.phoneModel} onChange={setF('phoneModel')} placeholder="e.g. Galaxy S23" maxLength={80} />
              {form.topic === OTHER && (
                <div className="md:col-span-2">
                  <Field label="Your topic" value={form.otherTopic} onChange={setF('otherTopic')} placeholder="What is your message about?" maxLength={120} />
                  {problem('otherTopic')}
                </div>
              )}
              <div className="md:col-span-3">
                <Field label="Message" as="textarea" rows={5} value={form.message} onChange={setF('message')} placeholder="Tell us what happened — e.g. dropped it last week, screen flickers" maxLength={4000} />
                {problem('message')}
              </div>
              <div className="md:col-span-3">
                <Attach files={files} onChange={setFiles} />
              </div>
              <div className="md:col-span-3">
                {errors.send && <p role="alert" className="mb-3 text-sm font-semibold text-danger">{errors.send}</p>}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Button type="submit" size="lg" disabled={sending}>{sending ? 'Sending…' : 'Send message'}</Button>
                  <p className="text-sm text-muted">We reply during opening hours.</p>
                </div>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  )
}
