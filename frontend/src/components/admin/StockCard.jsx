import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import Button from '../ui/Button'
import Field from '../ui/Field'
import Select from '../ui/Select'
import AccessoryImage from '../ui/AccessoryImage'
import { photoPreview } from '../../lib/attachments'
import { GROUP_OPTIONS, addAccessory, deleteAccessory, editAccessory, itemsFrom, setStock, useStock } from '../../lib/stock'
import { Card } from './shared'
import { numCls } from './priceInputs'

const groupName = (group) => GROUP_OPTIONS.find((g) => g.value === group)?.label || 'Other'
const number = (text) => (text === '' ? null : Number(text))

// Add a new accessory, or change the name, type, description and picture of one
function ItemForm({ item, onDone }) {
  const adding = !item
  const [draft, setDraft] = useState({ name: item?.name || '', group: item?.group || 'other', text: item?.text || '', price: '', stock: '', low: '2', photo: undefined })
  const [busy, setBusy] = useState(false)
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }))
  const picture = draft.photo === undefined ? item?.image : draft.photo
  const problem = !draft.name.trim() ? 'Give the item a name.' : draft.price !== '' && Number(draft.price) < 0 ? 'The price can’t be below £0.' : ''

  async function save() {
    setBusy(true)
    const body = { name: draft.name.trim(), group: draft.group, text: draft.text.trim() }
    if (draft.photo !== undefined) body.photo = draft.photo
    if (adding) Object.assign(body, { price: number(draft.price), stock: number(draft.stock), low: Number(draft.low) || 0 })
    const result = await (adding ? addAccessory(body) : editAccessory(item.id, body))
    setBusy(false)
    if (result.ok) onDone()
  }

  return (
    <div className="mb-5 rounded-xl border-2 border-accent/30 bg-white p-5" data-testid="item-form">
      <h3 className="text-base font-bold tracking-[-0.02em]">{adding ? 'New accessory' : `Change ${item.name}`}</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Name" value={draft.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Phone ring holder" />
        <Select label="Type" value={draft.group} onChange={(group) => set({ group })} options={GROUP_OPTIONS} />
        <div className="sm:col-span-2">
          <Field label="Short description (optional)" value={draft.text} maxLength={200} onChange={(e) => set({ text: e.target.value })} placeholder="Shown under the name in the shop" />
        </div>
        {adding && (
          <>
            <Field label="Price (£)" type="number" min="0" step="0.01" inputMode="decimal" value={draft.price} onChange={(e) => set({ price: e.target.value })} placeholder="empty = price to confirm" />
            <Field label="In stock" type="number" min="0" inputMode="numeric" value={draft.stock} onChange={(e) => set({ stock: e.target.value })} placeholder="empty = not counted" />
          </>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <AccessoryImage item={{ id: item?.id, name: draft.name, image: picture }} className="size-16 rounded-lg" />
        <label className="cursor-pointer text-sm font-semibold text-accent hover:underline">
          {picture ? 'Change picture' : 'Add a picture'}
          <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { const img = await photoPreview(f, 640, 0.8); if (img) set({ photo: img }) } }} />
        </label>
        {picture && <button type="button" onClick={() => set({ photo: '' })} className="text-sm font-semibold text-muted hover:text-danger">Remove picture</button>}
      </div>
      {problem && <p className="mt-3 text-sm font-semibold text-danger">{problem}</p>}
      <div className="mt-5 flex flex-wrap gap-3">
        <Button disabled={Boolean(problem) || busy} onClick={save}>{adding ? 'Add accessory' : 'Save'}</Button>
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
      </div>
    </div>
  )
}

// Settings > Accessories. Leave "In stock" empty to not count an item. Every change is saved at once.
export default function StockCard() {
  const stock = useStock()
  const [form, setForm] = useState(null) // null | 'new' | an item
  const items = itemsFrom(stock, false)
  const num = `${numCls} !h-10 !w-20 !px-3`

  async function remove(item) {
    if (window.confirm(`Delete “${item.name}” from the shop? This can’t be undone.`)) await deleteAccessory(item.id)
  }

  return (
    <Card title="Accessories" action={!form && <Button onClick={() => setForm('new')} className="!h-10 !px-4 !text-sm"><Plus size={14} aria-hidden="true" /> New accessory</Button>}>
      <p className="-mt-2 mb-4 text-xs text-muted">Change prices and stock, edit any item, or add your own. At 0 in stock an item is hidden on the website.</p>
      {form && <ItemForm key={form === 'new' ? 'new' : form.id} item={form === 'new' ? null : form} onDone={() => setForm(null)} />}
      <ul className="divide-y divide-line" data-testid="accessory-list">
        {items.map((a) => {
          const row = stock[a.id] || {}
          const out = row.stock === 0
          const low = row.stock != null && row.stock > 0 && row.stock <= (row.low ?? 2)
          return (
            <li key={a.id} data-accessory={a.id} className="flex flex-wrap items-center gap-3 py-3">
              <AccessoryImage item={a} className="size-12 shrink-0 rounded-lg" />
              <div className="min-w-[160px] flex-1">
                <p className="text-sm font-semibold">{a.name}
                  {a.custom && <span className="ml-2 rounded-lg bg-tint px-2 py-0.5 text-xs font-semibold text-accent">YOURS</span>}
                  {out && <span className="ml-2 rounded-lg bg-danger-tint px-2 py-0.5 text-xs font-semibold text-danger">OUT · HIDDEN</span>}
                  {low && <span className="ml-2 rounded-lg bg-warning-tint px-2 py-0.5 text-xs font-semibold text-warning">LOW</span>}
                </p>
                <p className="text-xs text-muted">{groupName(a.group)}</p>
              </div>
              <label className="flex items-center gap-2 text-xs text-muted">Price £
                {/* Saved when you leave the box, so typing "8.50" is not interrupted */}
                <input type="number" min="0" step="0.01" inputMode="decimal" className={num} placeholder="—" key={row.price ?? 'none'} defaultValue={row.price ?? ''}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                  onBlur={(e) => { const price = number(e.target.value); if (price !== (row.price ?? null) && !(price < 0)) setStock(a.id, { price }) }} />
              </label>
              <label className="flex items-center gap-2 text-xs text-muted">In stock
                <input type="number" min="0" inputMode="numeric" className={num} placeholder="—" value={row.stock ?? ''} onChange={(e) => setStock(a.id, { stock: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) })} />
              </label>
              <label className="flex items-center gap-2 text-xs text-muted">Warn at
                <input type="number" min="0" inputMode="numeric" className={num} value={row.low ?? 2} onChange={(e) => setStock(a.id, { low: Math.max(0, Number(e.target.value)) })} />
              </label>
              <div className="flex gap-1">
                <button type="button" aria-label={`Change ${a.name}`} onClick={() => setForm(a)} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-tint hover:text-accent"><Pencil size={16} aria-hidden="true" /></button>
                {a.custom && <button type="button" aria-label={`Delete ${a.name}`} onClick={() => remove(a)} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-danger-tint hover:text-danger"><Trash2 size={16} aria-hidden="true" /></button>}
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
