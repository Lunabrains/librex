import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Minus, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { CAT, CatIcon } from '../catalog';
import { PRODUCT_CATEGORIES, cx, fmtDateTime, isValidPhone, money } from '../lib';
import { useMe, useStore } from '../store';
import type { ProductCategory, Sale } from '../types';
import { Btn, Empty, Field, Modal, toast, useUI } from '../ui';

const PAYMENTS = ['Cash', 'Card', 'Bank transfer', 'Installments'];

export function Receipt({ sale }: { sale: Sale }) {
  const { settings, reps } = useStore();
  return (
    <div className="receipt">
      <h4>Librex</h4>
      <div className="center">
        <small>
          Sale {sale.id} · {fmtDateTime(sale.at)}
        </small>
      </div>
      <hr />
      {sale.items.map((i) => (
        <div className="row" key={i.productId}>
          <span>
            {i.qty} × {i.name}
          </span>
          <b>{money(i.qty * i.unitPrice, settings)}</b>
        </div>
      ))}
      <hr />
      <div className="row">
        <b>Total</b>
        <b>{money(sale.total, settings)}</b>
      </div>
      <div className="row">
        <small>Payment</small>
        <small>{sale.payment}</small>
      </div>
      <div className="row">
        <small>Customer</small>
        <small>
          {sale.customerName}
          {sale.customerPhone ? ` · ${sale.customerPhone}` : ''}
        </small>
      </div>
      <div className="row">
        <small>Sold by</small>
        <small>{reps.find((r) => r.id === sale.repId)?.name ?? '—'}</small>
      </div>
      <hr />
      <div className="center">
        <small>Demo receipt — no payment was taken.</small>
      </div>
    </div>
  );
}

/** Point-of-sale style dialog: pick products, set quantities, complete the sale. Stock is checked in the store. */
export default function SaleDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { products, reps, settings, recordSale } = useStore();
  const me = useMe();
  const presetId = useUI((s) => s.saleProductId);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<ProductCategory | ''>('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [repId, setRepId] = useState('');
  const [payment, setPayment] = useState(PAYMENTS[0]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Sale | null>(null);

  const reset = () => {
    setQ('');
    setCat('');
    setCart({});
    setCustomerName('');
    setCustomerPhone('');
    setPayment(PAYMENTS[0]);
    setDone(null);
  };
  useEffect(() => {
    if (!open) return;
    reset();
    setRepId(me.role === 'Sales Representative' ? me.id : (reps.find((r) => r.active)?.id ?? reps[0]?.id ?? ''));
    const preset = products.find((p) => p.id === presetId && p.stock > 0);
    if (preset) setCart({ [preset.id]: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return products.filter((p) => p.active && (cat ? p.category === cat : p.category !== 'Spare part') && (!t || p.name.toLowerCase().includes(t) || p.sku.toLowerCase().includes(t)));
  }, [products, q, cat]);
  const lines = Object.entries(cart)
    .map(([id, qty]) => ({ p: products.find((x) => x.id === id)!, qty }))
    .filter((l) => l.p && l.qty > 0);
  const total = lines.reduce((a, l) => a + l.p.price * l.qty, 0);
  const setQty = (id: string, qty: number) => setCart((c) => ({ ...c, [id]: Math.max(0, qty) }));
  const phoneBad = !!customerPhone.trim() && !isValidPhone(customerPhone);

  const submit = () => {
    setBusy(true);
    setTimeout(() => {
      const r = recordSale({ customerName, customerPhone, items: lines.map((l) => ({ productId: l.p.id, qty: l.qty })), repId, leadId: null, payment, note: '' });
      setBusy(false);
      if (!r.ok) return toast(r.error, 'error');
      setDone(r.sale);
      toast(`Sale ${r.sale.id} recorded — stock updated`);
    }, 500);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow="Inventory · point of sale"
      title={done ? `Sale ${done.id} completed` : 'New sale'}
      footer={
        done ? (
          <>
            <Btn onClick={reset}>New sale</Btn>
            <Btn variant="primary" onClick={onClose}>
              Done
            </Btn>
          </>
        ) : (
          <>
            <Btn variant="ghost" onClick={onClose}>
              Cancel
            </Btn>
            <Btn variant="primary" size="lg" icon={<ShoppingBag size={18} />} loading={busy} disabled={!lines.length || phoneBad || !repId} onClick={submit}>
              Complete sale · {money(total, settings)}
            </Btn>
          </>
        )
      }
    >
      {done ? (
        <div className="success">
          <div className="success-mark">
            <CheckCircle2 size={34} />
          </div>
          <h3>{money(done.total, settings)} sold</h3>
          <p className="muted">The items were taken out of stock and the sale is in the sales history.</p>
          <Receipt sale={done} />
        </div>
      ) : (
        <div className="pos">
          <div className="stack">
            <div className="row gap-sm wrap">
              <div className="search inline wide">
                <Search size={16} />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a product or SKU" aria-label="Find a product" autoFocus />
              </div>
            </div>
            <div className="row gap-sm wrap">
              <button className={cx('chip chip-sm', !cat && 'on')} onClick={() => setCat('')}>
                For sale
              </button>
              {PRODUCT_CATEGORIES.map((c) => (
                <button key={c} className={cx('chip chip-sm', cat === c && 'on')} onClick={() => setCat(c)}>
                  {CAT[c].plural}
                </button>
              ))}
            </div>
            <div className="pos-list">
              {list.length === 0 && <p className="muted small pad">No products match.</p>}
              {list.map((p) => {
                const inCart = cart[p.id] ?? 0;
                const left = p.stock - inCart;
                return (
                  <button key={p.id} className="pos-item" disabled={left <= 0} onClick={() => setCart((c) => ({ ...c, [p.id]: Math.min(p.stock, (c[p.id] ?? 0) + 1) }))} style={{ color: CAT[p.category].color }}>
                    <CatIcon category={p.category} size={20} />
                    <span className="grow" style={{ color: 'var(--text)' }}>
                      <b>{p.name}</b>
                      <small>
                        {p.stock <= 0 ? 'Out of stock' : `${left} available`} · {p.sku}
                      </small>
                    </span>
                    <b style={{ color: 'var(--text)' }}>{money(p.price, settings)}</b>
                    <Plus size={16} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="cart">
            <div className="eyebrow">Cart · {lines.reduce((a, l) => a + l.qty, 0)} items</div>
            {lines.length === 0 ? (
              <Empty icon={<ShoppingBag size={22} />} title="The cart is empty" body="Tap a product on the left to add it." />
            ) : (
              lines.map(({ p, qty }) => (
                <div className="cart-row" key={p.id}>
                  <span className="grow">
                    <b>{p.name}</b>
                    <small>
                      {money(p.price, settings)} each · {money(p.price * qty, settings)}
                    </small>
                  </span>
                  <span className="stepper">
                    <button onClick={() => setQty(p.id, qty - 1)} aria-label={`One fewer ${p.name}`}>
                      {qty === 1 ? <Trash2 size={14} /> : <Minus size={14} />}
                    </button>
                    <b>{qty}</b>
                    <button onClick={() => setQty(p.id, qty + 1)} disabled={qty >= p.stock} aria-label={`One more ${p.name}`}>
                      <Plus size={14} />
                    </button>
                  </span>
                </div>
              ))
            )}
            <div className="grid-2">
              <Field label="Customer (optional)">
                <input className="input input-sm" style={{ width: '100%' }} value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Walk-in customer" />
              </Field>
              <Field label="Phone (optional)" error={phoneBad ? 'Not a valid number' : ''}>
                <input className="input input-sm" style={{ width: '100%' }} inputMode="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="03 123 456" />
              </Field>
              <Field label="Sold by">
                <select className="input input-sm" style={{ width: '100%' }} value={repId} onChange={(e) => setRepId(e.target.value)} disabled={me.role === 'Sales Representative'}>
                  {reps.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Payment">
                <select className="input input-sm" style={{ width: '100%' }} value={payment} onChange={(e) => setPayment(e.target.value)}>
                  {PAYMENTS.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="cart-total">
              <span className="muted">Total</span>
              <b>{money(total, settings)}</b>
            </div>
            <p className="small muted">Demo: no payment is processed. Completing the sale reduces stock.</p>
          </div>
        </div>
      )}
    </Modal>
  );
}
