import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft, ArrowRight, Check, MoreHorizontal, Smartphone, Tablet,
} from 'lucide-react'
import Button from '../../ui/Button'
import Icon from '../../ui/Icon'
import Select from '../../ui/Select'
import { H2 } from './HomeHeading'
import { phoneBrands, tabletBrands } from '../../../data/catalog'
import { PHONE_TILES, TABLET_TILES } from '../../../data/deviceBrands'
import { services } from '../../../data/services'
import { estimate, estimateText } from '../../../lib/pricing'
import { useSettings } from '../../../lib/settings'

// "Get a repair quote": Device → Brand → Model → Problem → Price, then on to booking
const STEPS = ['Device', 'Brand', 'Model', 'Problem', 'Price']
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

const tile = (on) => `group flex flex-col items-center justify-center gap-1.5 rounded-lg border bg-white text-center transition-colors hover:border-accent ${on ? 'border-accent bg-tint/60 ring-1 ring-accent' : 'border-line'}`
const heading = 'mb-4 text-lg font-semibold'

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
    <section id="quote" className="band-y tex-a scroll-mt-[72px] bg-[#EDF2F6]" aria-labelledby="quote-title">
      <div className="wrap grid items-center gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
        <div className="lg:border-r lg:border-line lg:pr-12">
          <h2 id="quote-title" className={H2}>Get a repair quote</h2>
          <p className="mt-3 text-base leading-relaxed text-muted">Choose your device and the problem. See the price from our list, then book if it suits you.</p>
          <ul className="mt-5 space-y-2">
            {['Free to check', 'No payment now', 'Pay after the repair'].map((t) => (
              <li key={t} className="flex items-center gap-2 text-[15px] font-medium text-body"><Check size={17} strokeWidth={2.5} className="text-accent" aria-hidden="true" />{t}</li>
            ))}
          </ul>
        </div>

        <div className="fx-moving-in min-w-0 overflow-hidden rounded-xl border border-line bg-white shadow-[0_4px_16px_rgba(32,37,34,0.06)]">
          <div className="flex min-h-14 items-center justify-between gap-3 px-4 sm:px-6">
            <p className="text-sm font-semibold">Step {step + 1} of {STEPS.length}: {STEPS[step]}</p>
            {step > 0 && (
              <button type="button" onClick={() => setStep(step - 1)} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent hover:underline">
                <ArrowLeft size={15} aria-hidden="true" /> Back
              </button>
            )}
          </div>
          <div className="h-1 bg-band" role="progressbar" aria-label="Quote progress" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1}>
            <div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
          </div>

          <div className="p-4 sm:p-6">
        <motion.div key={step} aria-live="polite" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
          {step === 0 && (
            <fieldset>
              <legend className={heading}>What needs fixing?</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {DEVICES.map(({ kind: k, label, text, Icon: DeviceIcon }) => (
                  <button key={k} type="button" onClick={() => pickKind(k)} className={`${tile(kind === k)} !flex-row !justify-start !gap-4 p-4 !text-left`}>
                    <DeviceIcon size={28} strokeWidth={1.8} className="shrink-0 text-accent" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold">{label}</span>
                      <span className="block text-[13px] text-muted">{text}</span>
                    </span>
                    <ArrowRight size={18} className="shrink-0 text-accent" aria-hidden="true" />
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
                    <img src={t.logo} alt={t.name} className="h-8 w-full object-contain sm:h-9" />
                    <span className="text-xs font-semibold sm:text-xs">{t.name}</span>
                  </button>
                ))}
                <button type="button" aria-expanded={Boolean(brandListShown)} onClick={() => setAllBrands((v) => !v)} className={`${tile(false)} h-[78px] border-dashed px-1 text-accent`}>
                  <MoreHorizontal size={26} aria-hidden="true" />
                  <span className="text-xs font-semibold sm:text-xs">More brands</span>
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
                      <button key={m.id} type="button" aria-pressed={model === m.name} onClick={() => pickModel(m.name)} className={`${tile(model === m.name)} min-h-11 px-2 py-1.5 text-[13px] font-semibold leading-tight`}>{m.name}</button>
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
                    <span className="shrink-0 text-accent"><Icon name={p.icon} size={18} /></span>
                    <span className="text-[13px] font-semibold leading-tight">{p.label}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {step === 4 && (
            <div>
              <div className="rounded-lg bg-tint px-4 py-5 text-center">
                <p className="text-[13px] font-semibold text-body">{price ? 'Your estimate' : 'Your price'}</p>
                <p className="mt-1 text-[34px] font-bold leading-tight tracking-[-0.02em] text-accent sm:text-[40px]">{price || 'We’ll quote this one'}</p>
                <ul className="mt-3 flex flex-wrap justify-center gap-1.5">
                  {[`${brandName} ${modelName}`, problemName].map((t) => (
                    <li key={t} className="rounded-md bg-white px-3 py-1 text-[13px] font-semibold">{t}</li>
                  ))}
                </ul>
                <p className="mt-3 text-[13px] leading-relaxed text-body">
                  {price ? 'From our price list. ' : ''}Your exact price is agreed before any work starts.
                </p>
              </div>
              <Button onClick={book} size="lg" className="fx-moving mt-3.5 w-full">Continue to booking <ArrowRight size={17} aria-hidden="true" /></Button>
            </div>
          )}
        </motion.div>
          </div>
        </div>
      </div>
    </section>
  )
}
