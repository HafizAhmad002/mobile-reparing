import { Fragment, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft, ArrowRight, Check, CircleAlert, CircleDollarSign, MoreHorizontal, ScanSearch, Smartphone, Tablet, Tag, Zap,
} from 'lucide-react'
import Button from '../../ui/Button'
import Icon from '../../ui/Icon'
import Select from '../../ui/Select'
import { phoneBrands, tabletBrands } from '../../../data/catalog'
import { PHONE_TILES, TABLET_TILES } from '../../../data/deviceBrands'
import { services } from '../../../data/services'
import { estimate, estimateText } from '../../../lib/pricing'
import { useSettings } from '../../../lib/settings'

// "Get a repair quote": Device → Brand → Model → Problem → Price, then on to booking
const STEPS = [
  { name: 'Device', Icon: Smartphone },
  { name: 'Brand', Icon: Tag },
  { name: 'Model', Icon: ScanSearch },
  { name: 'Problem', Icon: CircleAlert },
  { name: 'Price', Icon: CircleDollarSign },
]
const NOT_LISTED = '__other__'
const PROBLEMS = [
  ...services.map((s) => ({ id: s.id, label: s.name, icon: s.icon })),
  { id: 'unsure', label: 'Not sure', icon: 'ClipboardList' },
]
const DEVICES = [
  { kind: 'phone', label: 'Phone', text: 'iPhone, Samsung and more', Icon: Smartphone },
  { kind: 'tablet', label: 'Tablet', text: 'iPad, Galaxy Tab and more', Icon: Tablet },
]
const TOP = 7 // brand tiles shown before "More brands"

const tile = (on) => `group flex flex-col items-center justify-center gap-1.5 rounded-xl border bg-white text-center transition duration-200 hover:-translate-y-0.5 hover:border-accent hover:shadow-[0_14px_26px_-18px_rgba(24,63,53,0.6)] ${on ? 'border-accent bg-tint/60 ring-1 ring-accent' : 'border-line'}`
const heading = 'mb-3.5 text-lg font-extrabold tracking-[-0.02em]'

// Numbered circles joined by a line that fills up as the customer goes
function Steps({ step }) {
  return (
    <ol className="flex items-start" aria-label="Quote progress">
      {STEPS.map(({ name, Icon: StepIcon }, i) => {
        const done = i < step
        const now = i === step
        return (
          <Fragment key={name}>
            {i > 0 && <li aria-hidden="true" className={`mt-[19px] h-0.5 flex-1 rounded-full transition-colors duration-300 ${i <= step ? 'bg-accent' : 'bg-line'}`} />}
            <li aria-current={now ? 'step' : undefined} className="flex w-11 shrink-0 flex-col items-center gap-1.5 sm:w-16">
              <span className={`grid size-10 place-items-center rounded-full transition-all duration-300 ${done ? 'bg-accent text-white' : now ? 'bg-accent text-white ring-4 ring-tint' : 'bg-band text-muted'}`}>
                {done ? <Check size={18} strokeWidth={3} aria-hidden="true" /> : <StepIcon size={18} strokeWidth={2.2} aria-hidden="true" />}
              </span>
              <span className={`text-[11px] font-bold sm:text-xs ${now ? 'text-accent' : done ? 'text-ink' : 'text-muted'}`}>{name}</span>
            </li>
          </Fragment>
        )
      })}
    </ol>
  )
}

export default function QuickQuote() {
  useSettings() // prices can be changed in Admin → Settings
  const reduce = useReducedMotion()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [kind, setKind] = useState('')
  const [brand, setBrand] = useState('') // brand name, or NOT_LISTED
  const [model, setModel] = useState('') // model name, or NOT_LISTED
  const [typedBrand, setTypedBrand] = useState('')
  const [typedModel, setTypedModel] = useState('')
  const [problem, setProblem] = useState('')
  const [allBrands, setAllBrands] = useState(false) // the full list under the logo tiles

  const list = kind === 'tablet' ? tabletBrands : phoneBrands
  const logos = (kind === 'tablet' ? TABLET_TILES : PHONE_TILES)
    .map((t) => ({ ...t, brand: list.find((b) => b.id === t.catalog)?.name }))
    .filter((t) => t.brand && t.logo)
    .slice(0, TOP)
  const found = list.find((b) => b.name === brand)
  const brandName = brand === NOT_LISTED ? typedBrand.trim() : brand
  const typing = brand === NOT_LISTED || model === NOT_LISTED
  const modelName = typing ? typedModel.trim() : model
  const problemName = PROBLEMS.find((p) => p.id === problem)?.label

  const price = step === 4 ? estimateText(estimate({ kind, brand: brandName, model: modelName, issues: [problem] })) : null

  const pickKind = (k) => {
    if (k !== kind) { setBrand(''); setModel(''); setTypedBrand(''); setTypedModel(''); setAllBrands(false) }
    setKind(k)
    setStep(1)
  }
  const pickBrand = (name) => {
    if (name !== brand) { setModel(''); setTypedModel('') }
    setBrand(name)
    if (name !== NOT_LISTED) setStep(2)
  }
  const pickModel = (name) => {
    setModel(name)
    if (name !== NOT_LISTED) setStep(3)
  }
  const next = (e) => {
    e.preventDefault()
    if (step === 1 && brandName) setStep(2)
    if (step === 2 && modelName) setStep(3)
  }
  const book = () => navigate(`/book?${new URLSearchParams({ kind, brand: brandName, model: modelName, issue: problem })}`)

  const input = 'h-12 w-full rounded-lg border border-field bg-white px-4 text-[15px] outline-none focus:border-accent focus:ring-2 focus:ring-accent'
  const brandListShown = allBrands || (brand && !logos.some((t) => t.brand === brand))

  return (
    <div id="quote" className="w-full overflow-hidden rounded-2xl bg-white text-left text-ink shadow-[0_30px_60px_-22px_rgba(10,30,24,0.55)] ring-1 ring-black/5">
      {/* Header */}
      <div className="relative overflow-hidden bg-gradient-to-r from-accent to-[#2a5e4e] px-5 py-4 text-white sm:px-7 sm:py-5">
        <span className="pointer-events-none absolute -right-10 -top-16 size-40 rounded-full bg-white/10" aria-hidden="true" />
        <span className="pointer-events-none absolute -bottom-20 right-24 size-32 rounded-full bg-white/[0.06]" aria-hidden="true" />
        <div className="relative flex items-center gap-3.5">
          <span className="hidden size-11 shrink-0 place-items-center rounded-xl bg-white text-accent min-[400px]:grid sm:size-12"><Zap size={22} strokeWidth={2.4} className="fill-orange text-orange" aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-extrabold leading-tight tracking-[-0.02em] sm:text-2xl">Get a repair quote</h2>
            <p className="text-[13px] text-white/80">Five quick steps to your price</p>
          </div>
          <p className="shrink-0 rounded-full bg-white/15 px-2.5 py-1.5 text-xs font-bold sm:px-3">Step {step + 1} of {STEPS.length}</p>
        </div>
      </div>
      <div className="h-1 bg-band" aria-hidden="true">
        <div className="h-full bg-orange transition-all duration-500" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>

      <div className="px-4 pb-5 pt-5 sm:px-7">
        <Steps step={step} />

        <motion.div key={step} className="mt-6" aria-live="polite"
          initial={reduce ? false : { opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
          {step === 0 && (
            <fieldset>
              <legend className={heading}>What needs fixing?</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {DEVICES.map(({ kind: k, label, text, Icon: DeviceIcon }) => (
                  <button key={k} type="button" onClick={() => pickKind(k)} className={`${tile(kind === k)} !flex-row !justify-start !gap-4 p-4 !text-left`}>
                    <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-tint text-accent transition-colors group-hover:bg-accent group-hover:text-white"><DeviceIcon size={28} strokeWidth={1.8} aria-hidden="true" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-lg font-extrabold">{label}</span>
                      <span className="block text-[13px] text-muted">{text}</span>
                    </span>
                    <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line text-accent transition-colors group-hover:border-accent group-hover:bg-accent group-hover:text-white" aria-hidden="true"><ArrowRight size={16} /></span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {step === 1 && (
            <form onSubmit={next}>
              <p className={heading}>Which brand?</p>
              <div className="grid grid-cols-4 gap-2 sm:gap-2.5" role="group" aria-label="Popular brands">
                {logos.map((t) => (
                  <button key={t.brand} type="button" aria-pressed={brand === t.brand} onClick={() => pickBrand(t.brand)} className={`${tile(brand === t.brand)} h-[78px] px-1`}>
                    <img src={t.logo} alt="" className="h-8 w-full object-contain sm:h-9" />
                    <span className="text-[11px] font-bold sm:text-xs">{t.name}</span>
                  </button>
                ))}
                <button type="button" aria-expanded={Boolean(brandListShown)} onClick={() => setAllBrands((v) => !v)} className={`${tile(false)} h-[78px] border-dashed px-1 text-accent`}>
                  <MoreHorizontal size={26} aria-hidden="true" />
                  <span className="text-[11px] font-bold sm:text-xs">More brands</span>
                </button>
              </div>
              {brandListShown && (
                <div className="mt-3 space-y-3">
                  <Select label="All brands" placeholder="Choose your brand" value={brand} onChange={pickBrand}
                    options={[...list.map((b) => ({ value: b.name, label: b.name })), { value: NOT_LISTED, label: 'My brand is not listed' }]} />
                  {brand === NOT_LISTED && (
                    <>
                      <input aria-label="Your brand" value={typedBrand} onChange={(e) => setTypedBrand(e.target.value)} placeholder="Type your brand" maxLength={40} className={input} />
                      <Button type="submit" disabled={!brandName} className="w-full">Continue <ArrowRight size={16} aria-hidden="true" /></Button>
                    </>
                  )}
                </div>
              )}
            </form>
          )}

          {step === 2 && (
            <form onSubmit={next} className="space-y-3">
              <p className={heading}>Which model?</p>
              {found && (
                <>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5" role="group" aria-label="Popular models">
                    {found.models.slice(0, 6).map((m) => (
                      <button key={m.id} type="button" aria-pressed={model === m.name} onClick={() => pickModel(m.name)} className={`${tile(model === m.name)} min-h-11 px-2 py-1.5 text-[13px] font-bold leading-tight`}>{m.name}</button>
                    ))}
                  </div>
                  <Select label="All models" placeholder="Choose your model" value={model} onChange={pickModel}
                    options={[...found.models.map((m) => ({ value: m.name, label: m.name })), { value: NOT_LISTED, label: 'My model is not listed' }]} />
                </>
              )}
              {typing && <input aria-label="Your model" value={typedModel} onChange={(e) => setTypedModel(e.target.value)} placeholder={`Type your ${brandName} model`} maxLength={60} className={input} />}
              {(typing || model) && <Button type="submit" disabled={!modelName} className="w-full">Continue <ArrowRight size={16} aria-hidden="true" /></Button>}
            </form>
          )}

          {step === 3 && (
            <fieldset>
              <legend className={heading}>What’s the problem?</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5">
                {PROBLEMS.map((p) => (
                  <button key={p.id} type="button" onClick={() => { setProblem(p.id); setStep(4) }} className={`${tile(problem === p.id)} !gap-2 p-2.5 last:col-span-2 sm:last:col-span-1 min-[420px]:!flex-row min-[420px]:!justify-start min-[420px]:!text-left`}>
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-tint text-accent transition-colors group-hover:bg-accent group-hover:text-white"><Icon name={p.icon} size={18} /></span>
                    <span className="text-[13px] font-bold leading-tight">{p.label}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {step === 4 && (
            <div>
              <div className="rounded-xl bg-gradient-to-br from-tint to-[#eef3ea] px-4 py-5 text-center">
                <p className="text-[13px] font-semibold text-body">{price ? 'Your estimate' : 'Your price'}</p>
                <p className="mt-1 text-[34px] font-extrabold leading-tight tracking-[-0.03em] text-accent sm:text-[40px]">{price || 'We’ll quote this one'}</p>
                <ul className="mt-3 flex flex-wrap justify-center gap-1.5">
                  {[`${brandName} ${modelName}`, problemName].map((t) => (
                    <li key={t} className="rounded-full bg-white px-3 py-1 text-xs font-bold">{t}</li>
                  ))}
                </ul>
                <p className="mt-3 text-[13px] leading-relaxed text-body">
                  {price ? 'From our price list. ' : ''}Your exact price is agreed before any work starts.
                </p>
              </div>
              <Button onClick={book} size="lg" className="mt-3.5 w-full">Continue to booking <ArrowRight size={17} aria-hidden="true" /></Button>
            </div>
          )}
        </motion.div>
      </div>

      {/* Footer */}
      <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line bg-page/70 px-4 py-2 sm:px-7">
        {step > 0 ? (
          <button type="button" onClick={() => setStep(step - 1)} className="inline-flex min-h-9 items-center gap-1.5 text-sm font-bold text-accent hover:underline">
            <ArrowLeft size={15} aria-hidden="true" /> Back
          </button>
        ) : <span className="text-xs font-semibold text-muted">No payment needed</span>}
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {['Free to check', 'Pay after the repair'].map((t) => (
            <li key={t} className="flex items-center gap-1.5 text-xs font-semibold text-body"><Check size={14} strokeWidth={3} className="text-accent" aria-hidden="true" />{t}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
