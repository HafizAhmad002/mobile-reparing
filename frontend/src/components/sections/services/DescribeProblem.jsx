import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Check, PenLine, X } from 'lucide-react'
import Button from '../../ui/Button'
import { ProblemBox } from '../../MediaUpload'
import { OTHER } from '../../../data/content'

// Common faults that have no card of their own: one tap writes it into the box
const QUICK = ['Will not turn on', 'Gets very hot', 'No signal or SIM', 'Face ID or fingerprint', 'Buttons stuck', 'Wi-Fi or Bluetooth']
const PROMISES = ['Free diagnosis', 'Price agreed before we start', 'You pay after the repair']

// "Other problem": the customer describes it (and can add photos / a video), then books.
// note / files are kept by the page, so nothing is lost while looking at other repairs.
export default function DescribeProblem({ note, onNote, files, onFiles, onClose }) {
  const navigate = useNavigate()
  const [missing, setMissing] = useState(false)
  const ready = note.trim().length > 0 || files.length > 0

  const addQuick = (text) => {
    if (note.toLowerCase().includes(text.toLowerCase())) return
    onNote(note.trim() ? `${note.trim()}, ${text.toLowerCase()}` : text)
    setMissing(false)
  }
  const submit = (e) => {
    e.preventDefault()
    if (!ready) {
      setMissing(true)
      document.getElementById('svc-describe')?.focus()
      return
    }
    const q = new URLSearchParams({ issue: OTHER })
    if (note.trim()) q.set('note', note.trim())
    // Files cannot go in the URL, so they travel in the router state
    navigate(`/book?${q.toString()}`, { state: { files } })
  }

  return (
    <article className="grid overflow-hidden rounded-xl border border-line bg-white md:grid-cols-[280px_minmax(0,1fr)]" aria-labelledby="describe-title">
      <div className="on-dark vector deep p-6 text-white">
        <span className="grid size-11 place-items-center rounded-lg bg-white/15"><PenLine size={20} aria-hidden="true" /></span>
        <h3 id="describe-title" className="mt-4 text-[22px] font-bold leading-tight tracking-[-0.02em]">Describe your problem</h3>
        <p className="mt-2 text-sm leading-relaxed text-tint">Tell us what is happening and add a photo or video if you can.</p>
        <ul className="mt-5 space-y-2.5">
          {PROMISES.map((t) => (
            <li key={t} className="flex items-center gap-2 text-sm font-semibold"><Check size={16} strokeWidth={2.5} className="shrink-0 text-sky" aria-hidden="true" />{t}</li>
          ))}
        </ul>
      </div>

      <form onSubmit={submit} className="relative p-5 sm:p-6">
        <button type="button" onClick={onClose} aria-label="Close and show all repairs" title="Show all repairs"
          className="absolute right-2.5 top-2.5 grid size-10 place-items-center rounded-lg text-muted hover:bg-tint hover:text-ink">
          <X size={18} aria-hidden="true" />
        </button>
        <p className="pr-10 text-sm font-semibold">Common problems</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {QUICK.map((t) => (
            <button key={t} type="button" onClick={() => addQuick(t)}
              className="min-h-9 rounded-md border border-line bg-page px-3 text-[13px] font-semibold hover:border-accent hover:text-accent">
              {t}
            </button>
          ))}
        </div>
        <ProblemBox id="svc-describe" className="mt-4" label="What is happening?" note={note} onNote={(v) => { onNote(v); setMissing(false) }} files={files} onFiles={(f) => { onFiles(f); setMissing(false) }} placeholder="e.g. The phone turns off when I make a call" />
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p role="status" className={`text-[13px] ${missing ? 'font-semibold text-danger' : 'text-muted'}`}>
            {missing ? 'Please write a few words or add a photo first.' : 'You choose a time on the next step.'}
          </p>
          <Button type="submit" size="lg" className="w-full sm:w-auto">Book this repair <ArrowRight size={17} aria-hidden="true" /></Button>
        </div>
      </form>
    </article>
  )
}
