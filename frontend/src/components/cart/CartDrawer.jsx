import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, Minus, Plus, ShoppingCart, Trash2, X } from 'lucide-react'
import Button from '../ui/Button'
import Field from '../ui/Field'
import Select from '../ui/Select'
import { phoneBrands, tabletBrands } from '../../data/catalog'
import { SITE } from '../../data/site'
import { rememberOrder } from '../../lib/store'
import { api } from '../../lib/api'
import { refreshCatalog } from '../../lib/stock'
import { MAX_QTY, clearCart, closeCart, money, setQty, useCart, useCartOpen } from '../../lib/cart'
import { PHONE_ERROR, POSTCODE_ERROR, isUkPostcode, normalisePostcode, normaliseUkPhone } from '../../lib/format'

const NOT_LISTED = '__other__'
const allBrands = [...phoneBrands, ...tabletBrands]
const BRAND_OPTIONS = [
  ...phoneBrands.map((b) => ({ value: b.name, label: b.name, group: 'Phones' })),
  ...tabletBrands.map((b) => ({ value: b.name, label: b.name, group: 'Tablets' })),
  { value: NOT_LISTED, label: 'My brand is not listed', group: 'Other' },
]
const EMPTY_DEVICE = { brand: '', model: '', customBrand: '', customModel: '' }

// The cart panel, available on every page: the items, then who and where, then "Send order"
export default function CartDrawer() {
  const open = useCartOpen()
  const reduce = useReducedMotion()
  const { pathname } = useLocation()
  const { lines, gone, count, priced, total } = useCart()
  const [device, setDevice] = useState(EMPTY_DEVICE) // kept while the panel is closed
  const [form, setForm] = useState({ name: '', phone: '', address: '', postcode: '' })
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(null)

  useEffect(() => { closeCart() }, [pathname])
  useEffect(() => {
    if (!open) return
    document.body.style.overflow = 'hidden'
    const onKey = (e) => e.key === 'Escape' && closeCart()
    document.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = ''; document.removeEventListener('keydown', onKey) }
  }, [open])
  // After closing a sent order, the next visit starts with a fresh panel
  useEffect(() => { if (!open) setDone(null) }, [open])

  const brandObj = allBrands.find((b) => b.name === device.brand)
  const finalBrand = device.brand === NOT_LISTED ? device.customBrand.trim() : device.brand
  const finalModel = device.brand === NOT_LISTED || device.model === NOT_LISTED ? device.customModel.trim() : device.model
  const setF = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const setD = (k) => (e) => setDevice((d) => ({ ...d, [k]: e.target.value }))

  const checkout = async (e) => {
    e.preventDefault()
    if (sending) return
    if (!finalBrand || !finalModel) return setError('Please choose your phone brand and model so we bring the right accessories.')
    if (!form.name.trim() || !form.phone.trim() || !form.address.trim() || !form.postcode.trim()) {
      return setError('Please fill in your name, phone number, address and postcode.')
    }
    if (!normaliseUkPhone(form.phone)) return setError(PHONE_ERROR)
    if (!isUkPostcode(form.postcode)) return setError(POSTCODE_ERROR)
    setSending(true)
    try {
      const { order } = await api('/orders/accessories', {
        method: 'POST',
        body: {
          customer: { name: form.name.trim(), phone: normaliseUkPhone(form.phone), email: '', address: form.address.trim(), postcode: normalisePostcode(form.postcode) },
          device: { kind: brandObj?.kind || 'phone', brand: finalBrand, model: finalModel }, // the phone the accessories are for
          items: lines.map((l) => ({ id: l.id, qty: l.qty })), // the server sets the prices
        },
      })
      rememberOrder(order.id, order.customer.phone)
      setDone(order)
      clearCart()
      setError('')
    } catch (err) {
      refreshCatalog()
      setError(err.message)
    }
    setSending(false)
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div key="shade" className="fixed inset-0 z-[60] bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeCart} />
          <motion.aside key="panel" role="dialog" aria-modal="true" aria-label="Your cart"
            className="fixed inset-y-0 right-0 z-[60] flex w-full max-w-[440px] flex-col bg-white shadow-[0_16px_60px_-20px_rgba(14,15,19,0.45)]"
            initial={reduce ? { opacity: 0 } : { x: '100%' }} animate={reduce ? { opacity: 1 } : { x: 0 }} exit={reduce ? { opacity: 0 } : { x: '100%' }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-[-0.02em]">
                <ShoppingCart size={19} aria-hidden="true" /> Your cart
                {count > 0 && <span className="rounded-md bg-accent px-2 py-0.5 text-xs text-white">{count}</span>}
              </h2>
              <button type="button" aria-label="Close cart" onClick={closeCart} className="grid size-11 place-items-center rounded-lg border border-field hover:border-accent"><X size={18} /></button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {done ? (
                <div className="py-8 text-center" role="status">
                  <span className="mx-auto grid size-14 place-items-center rounded-full bg-success-tint text-success"><Check size={26} strokeWidth={2.5} aria-hidden="true" /></span>
                  <p className="mt-3 text-lg font-extrabold">Order sent</p>
                  <p className="mt-1 text-sm text-muted">Reference <b className="text-ink">{done.id}</b>. We will contact you to confirm the price and delivery.</p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    <Button to={`/track/${done.id}`}>Track order</Button>
                    <Button variant="secondary" onClick={closeCart}>Order more</Button>
                  </div>
                </div>
              ) : (
                <>
                  {gone.length > 0 && (
                    <p role="alert" className="mb-3 rounded-lg bg-[#FFF4DB] px-3 py-2 text-[13px] font-semibold text-[#7A5600]">
                      Sold out and removed from your order: {gone.map((g) => g.name).join(', ')}.
                    </p>
                  )}
                  {count === 0 ? (
                    <div className="py-10 text-center">
                      <span className="mx-auto grid size-14 place-items-center rounded-full bg-tint text-accent"><ShoppingCart size={24} aria-hidden="true" /></span>
                      <p className="mt-3 font-bold">Your cart is empty</p>
                      <p className="mt-1 text-sm text-muted">Add an accessory and it will appear here.</p>
                      <Button to="/shop" className="mt-5" onClick={closeCart}>Browse accessories</Button>
                    </div>
                  ) : (
                    <form onSubmit={checkout} noValidate>
                      <ul className="divide-y divide-line" aria-label="Items in your cart">
                        {lines.map((l) => (
                          <li key={l.id} className="flex gap-3 py-3">
                            <img src={l.image} alt="" className="size-16 shrink-0 rounded-lg object-cover" />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-bold leading-snug">{l.name}</p>
                              <p className="text-sm font-extrabold text-accent">{l.price != null ? money(l.price * l.qty) : SITE.price}</p>
                              <div className="mt-1.5 inline-flex items-center rounded-lg border border-field">
                                <button type="button" aria-label={`Remove one ${l.name}`} onClick={() => setQty(l.id, l.qty - 1)} className="grid size-9 place-items-center"><Minus size={15} /></button>
                                <span className="min-w-7 text-center text-sm font-bold">{l.qty}</span>
                                <button type="button" aria-label={`Add one more ${l.name}`} disabled={l.qty >= MAX_QTY} onClick={() => setQty(l.id, l.qty + 1)} className="grid size-9 place-items-center disabled:opacity-40"><Plus size={15} /></button>
                              </div>
                            </div>
                            <button type="button" aria-label={`Remove ${l.name}`} onClick={() => setQty(l.id, 0)} className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-page hover:text-danger"><Trash2 size={16} /></button>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-3 flex justify-between border-t border-line pt-3 text-base font-extrabold"><span>Total</span><span>{priced ? money(total) : 'To be confirmed'}</span></p>

                      <fieldset className="mt-5 rounded-xl bg-tint p-4">
                        <legend className="px-1 text-[13px] font-extrabold text-accent">Which phone is it for?</legend>
                        <div className="space-y-3">
                          <Select label="Brand" placeholder="Select brand" value={device.brand} onChange={(v) => setDevice({ ...EMPTY_DEVICE, brand: v })} options={BRAND_OPTIONS} />
                          {device.brand === NOT_LISTED ? (
                            <>
                              <Field label="Your brand" value={device.customBrand} onChange={setD('customBrand')} placeholder="Type your brand" />
                              <Field label="Your model" value={device.customModel} onChange={setD('customModel')} placeholder="Type your model" />
                            </>
                          ) : (
                            <>
                              <Select label="Model" placeholder={brandObj ? 'Select model' : 'Choose a brand first'} value={device.model} onChange={(v) => setDevice((d) => ({ ...d, model: v }))} disabled={!brandObj}
                                options={brandObj ? [...brandObj.models.map((m) => ({ value: m.name, label: m.name })), { value: NOT_LISTED, label: 'My model is not listed' }] : []} />
                              {device.model === NOT_LISTED && <Field label="Your model" value={device.customModel} onChange={setD('customModel')} placeholder="Type your model" />}
                            </>
                          )}
                        </div>
                      </fieldset>

                      <div className="mt-4 space-y-3">
                        <Field label="Name" value={form.name} onChange={setF('name')} autoComplete="name" />
                        <Field label="Phone number" type="tel" value={form.phone} onChange={setF('phone')} autoComplete="tel" />
                        <Field label="Address" value={form.address} onChange={setF('address')} autoComplete="street-address" />
                        <Field label="Postcode" value={form.postcode} onChange={setF('postcode')} autoComplete="postal-code" />
                      </div>
                      {error && <p role="alert" className="mt-3 text-[13px] font-semibold text-danger">{error}</p>}
                      <Button type="submit" size="lg" disabled={sending} className="mt-4 w-full">{sending ? 'Sending…' : 'Send order'}</Button>
                      <p className="mt-2 text-center text-xs text-muted">No payment now. We confirm the price first and you pay when we hand it over.</p>
                    </form>
                  )}
                </>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
