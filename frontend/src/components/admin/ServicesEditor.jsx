import { useState } from 'react'
import { Pencil, Plus, Trash2, X } from 'lucide-react'
import Button from '../ui/Button'
import Field from '../ui/Field'
import Select from '../ui/Select'
import { phoneBrands, tabletBrands } from '../../data/catalog'
import { hasPrice, priceText } from '../../data/prices'
import { serviceRow } from '../../lib/customPrices'
import { Help, PriceInput, numCls } from './priceInputs'

const brandsOf = (kind) => (kind === 'tablet' ? tabletBrands : phoneBrands)
const newId = () => `svc-${Math.random().toString(36).slice(2, 10)}`
const BLANK = () => ({ id: newId(), name: '', description: '', active: true, price: { fixed: 0 }, discount: null, extra: null, onlyModels: false, models: [] })
const MAX_MODELS = 400
const sameModel = (a, b) => a.kind === b.kind && a.brand === b.brand && a.model === b.model

// The price a customer pays, written out: "£40 · Summer offer (was £50)"
export function serviceText(service) {
  const row = serviceRow({ ...service, active: true }, null)
  if (!row) return ''
  const text = row.free ? 'Free' : hasPrice(row) ? priceText(row) : 'We quote it'
  return row.offer ? `${text} · ${row.offer} (was ${row.was})` : text
}

// Which devices a service is for, and what it costs on each model
function Models({ draft, set }) {
  const [kind, setKind] = useState('phone')
  const brands = brandsOf(kind)
  const [brandName, setBrandName] = useState(brands[0].name)
  const brand = brands.find((b) => b.name === brandName) || brands[0]
  const [model, setModel] = useState(brand.models[0].name)
  const [fee, setFee] = useState('')
  const [warning, setWarning] = useState('')

  const pickKind = (k) => { const first = brandsOf(k)[0]; setKind(k); setBrandName(first.name); setModel(first.models[0].name) }
  const add = (names) => {
    const own = fee === '' ? {} : { fee: Number(fee) }
    const incoming = names.map((m) => ({ kind, brand: brand.name, model: m, ...own }))
    // A model that is already in the list only gets the new fee (if one was typed); new ones go on top
    const kept = draft.models.map((x) => (own.fee != null && incoming.some((m) => sameModel(m, x)) ? { ...x, fee: own.fee } : x))
    const next = [...incoming.filter((m) => !draft.models.some((x) => sameModel(x, m))), ...kept]
    if (next.length > MAX_MODELS) return setWarning(`A service can have up to ${MAX_MODELS} models.`)
    setWarning('')
    set({ models: next })
  }
  const change = (m, patch) => set({ models: draft.models.map((x) => (sameModel(x, m) ? { ...x, ...patch } : x)) })

  return (
    <div className="mt-3 rounded-xl bg-page p-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Phones or tablets">
        {[['phone', 'Phones'], ['tablet', 'Tablets']].map(([id, label]) => (
          <button key={id} type="button" aria-pressed={kind === id} onClick={() => pickKind(id)}
            className={`h-9 rounded-lg px-3 text-sm font-semibold ${kind === id ? 'bg-accent text-white' : 'bg-white text-body hover:bg-line'}`}>{label}</button>
        ))}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_130px]">
        <Select label="Brand" value={brand.name} onChange={(n) => { setBrandName(n); setModel(brands.find((b) => b.name === n).models[0].name) }} options={brands.map((b) => ({ value: b.name, label: b.name }))} />
        <Select label="Model" value={model} onChange={setModel} options={brand.models.map((m) => ({ value: m.name, label: m.name }))} />
        <Field label="Fee (£)" type="number" min="0" step="0.01" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="usual price" />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => add([model])} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-field bg-white px-4 text-sm font-semibold hover:border-accent hover:text-accent"><Plus size={14} aria-hidden="true" /> Add this model</button>
        <button type="button" onClick={() => add(brand.models.map((m) => m.name))} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-field bg-white px-4 text-sm font-semibold hover:border-accent hover:text-accent"><Plus size={14} aria-hidden="true" /> Add all {brand.name} models</button>
      </div>
      <Help>The fee is what this service costs on these models. Leave it empty to use the service’s usual price.</Help>
      {warning && <p role="alert" className="mt-2 text-xs font-semibold text-danger">{warning}</p>}
      {draft.models.length > 0 && (
        <ul className="mt-3 max-h-64 space-y-1.5 overflow-auto" aria-label="Models of this service">
          {draft.models.map((m) => (
            <li key={`${m.kind}|${m.brand}|${m.model}`} className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate font-semibold">{m.brand} {m.model}</span>
              <span className="text-muted">£</span>
              <input type="number" min="0" step="0.01" inputMode="decimal" aria-label={`Fee for ${m.brand} ${m.model}`} placeholder="usual" value={m.fee ?? ''}
                onChange={(e) => change(m, { fee: e.target.value === '' ? undefined : Number(e.target.value) })} className={`${numCls} !h-9 !w-24`} />
              <button type="button" aria-label={`Remove ${m.brand} ${m.model}`} onClick={() => set({ models: draft.models.filter((x) => !sameModel(x, m)) })} className="grid size-8 place-items-center rounded-lg text-muted hover:text-danger"><X size={15} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Editor({ start, onDone, onCancel }) {
  const [draft, setDraft] = useState(start)
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }))
  const discount = draft.discount
  const extra = draft.extra
  const problem = !draft.name.trim() ? 'Give the service a name.'
    : draft.price.min != null && draft.price.max != null && draft.price.max < draft.price.min ? 'The highest price is lower than the lowest price.'
      : discount?.type === 'percent' && discount.value > 100 ? 'A discount can’t be more than 100%.'
        : draft.onlyModels && !draft.models.length ? 'Add at least one model, or offer the service for every device.' : ''

  return (
    <div className="rounded-xl border-2 border-accent/30 bg-white p-5" data-testid="service-editor">
      <h3 className="text-base font-bold tracking-[-0.02em]">{start.name ? 'Change service' : 'New service'}</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Service name" value={draft.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Camera lens clean" />
        <Field label="Short description (optional)" value={draft.description} maxLength={300} onChange={(e) => set({ description: e.target.value })} placeholder="Shown on the Prices page" />
      </div>

      <p className="mt-5 text-[13px] font-semibold text-body">Price</p>
      <div className="mt-1.5"><PriceInput label="Service" value={draft.price} onChange={(price) => set({ price })} /></div>

      <label className="mt-5 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={Boolean(discount)} onChange={(e) => set({ discount: e.target.checked ? { type: 'percent', value: 10, label: '', until: null } : null })} className="size-4 accent-accent" /> Discount or offer</label>
      {discount && (
        <div className="mt-2 grid gap-3 rounded-xl bg-page p-4 sm:grid-cols-4">
          <Select label="Discount type" value={discount.type} onChange={(type) => set({ discount: { ...discount, type } })} options={[{ value: 'percent', label: 'Percent (%) off' }, { value: 'amount', label: 'Amount (£) off' }]} />
          <Field label={discount.type === 'percent' ? 'Percent off' : 'Pounds off'} type="number" min="0" step="0.01" inputMode="decimal" value={discount.value} onChange={(e) => set({ discount: { ...discount, value: Number(e.target.value) } })} />
          <Field label="Offer name (shown)" value={discount.label} maxLength={40} onChange={(e) => set({ discount: { ...discount, label: e.target.value } })} placeholder="e.g. Summer offer" />
          <Field label="Last day (optional)" type="date" value={discount.until || ''} onChange={(e) => set({ discount: { ...discount, until: e.target.value || null } })} />
        </div>
      )}

      <label className="mt-5 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={Boolean(extra)} onChange={(e) => set({ extra: e.target.checked ? { label: '', amount: 5 } : null })} className="size-4 accent-accent" /> Extra charge</label>
      {extra && (
        <div className="mt-2 grid gap-3 rounded-xl bg-page p-4 sm:grid-cols-2">
          <Field label="What is it for?" value={extra.label} maxLength={40} onChange={(e) => set({ extra: { ...extra, label: e.target.value } })} placeholder="e.g. Urgent same-day fee" />
          <Field label="Amount (£)" type="number" min="0" step="0.01" inputMode="decimal" value={extra.amount} onChange={(e) => set({ extra: { ...extra, amount: Number(e.target.value) } })} />
        </div>
      )}

      <p className="mt-5 text-[13px] font-semibold text-body">Which devices?</p>
      <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-label="Which devices">
        {[[false, 'Every phone and tablet'], [true, 'Only the models I choose']].map(([only, label]) => (
          <button key={label} type="button" aria-pressed={draft.onlyModels === only} onClick={() => set({ onlyModels: only })}
            className={`h-10 rounded-lg px-4 text-sm font-semibold ${draft.onlyModels === only ? 'bg-accent text-white' : 'bg-page text-body hover:bg-line'}`}>{label}</button>
        ))}
      </div>
      <Help>{draft.onlyModels ? 'Only the models below are offered this service.' : 'Everyone can book it. You can still give some models their own fee below.'}</Help>
      <Models draft={draft} set={set} />

      <label className="mt-5 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={draft.active} onChange={(e) => set({ active: e.target.checked })} className="size-4 accent-accent" /> Show this service on the website</label>

      <p className="mt-5 rounded-xl bg-tint/70 px-4 py-3 text-sm" data-testid="service-preview">Customers see: <strong>{draft.name.trim() || 'Your service'}</strong> · <strong>{serviceText(draft) || '—'}</strong>{extra?.amount ? ` (includes ${extra.label ? `${extra.label}: ` : ''}£${extra.amount})` : ''}</p>
      {problem && <p role="alert" className="mt-3 text-sm font-semibold text-danger">{problem}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={Boolean(problem)} onClick={() => onDone({ ...draft, name: draft.name.trim(), description: draft.description.trim() })}>Done</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
      <Help>Press “Save settings” at the bottom afterwards to put it on the website.</Help>
    </div>
  )
}

// Admin: services the owner makes up, with price, discount, extra charge and models
export default function ServicesEditor({ value, onChange }) {
  const [editing, setEditing] = useState(null) // a service being made or changed
  const done = (service) => {
    onChange(value.some((s) => s.id === service.id) ? value.map((s) => (s.id === service.id ? service : s)) : [...value, service])
    setEditing(null)
  }
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">Add any service you offer. Customers can pick it when they book, and it shows on the Prices and Services pages.</p>
        {!editing && <Button onClick={() => setEditing(BLANK())} className="!h-10 !px-4 !text-sm"><Plus size={14} aria-hidden="true" /> New service</Button>}
      </div>
      {editing && <div className="mt-4"><Editor key={editing.id} start={editing} onDone={done} onCancel={() => setEditing(null)} /></div>}
      {!value.length && !editing && <p className="mt-4 rounded-xl bg-page p-5 text-sm text-body">No services of your own yet.</p>}
      {value.length > 0 && (
        <ul className="mt-4 space-y-2" aria-label="Your services">
          {value.map((s) => (
            <li key={s.id} className={`flex flex-wrap items-center gap-3 rounded-xl border border-line px-4 py-3 ${s.active === false ? 'opacity-60' : ''}`}>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold">{s.name}{s.active === false && <span className="ml-2 rounded bg-band px-1.5 py-0.5 text-xs font-semibold text-muted">HIDDEN</span>}</p>
                <p className="text-xs text-muted">{serviceText(s)} · {s.onlyModels ? `${s.models.length} model${s.models.length === 1 ? '' : 's'}` : s.models.length ? `Every device, ${s.models.length} with their own fee` : 'Every device'}</p>
              </div>
              <button type="button" onClick={() => setEditing(s)} aria-label={`Change ${s.name}`} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-field px-3 text-sm font-semibold hover:border-accent hover:text-accent"><Pencil size={14} aria-hidden="true" /> Change</button>
              <button type="button" onClick={() => window.confirm(`Delete “${s.name}”?`) && onChange(value.filter((x) => x.id !== s.id))} aria-label={`Delete ${s.name}`} className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-muted hover:text-danger"><Trash2 size={14} aria-hidden="true" /> Delete</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
