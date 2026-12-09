import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { ArrowDownToLine, Boxes, CircleDollarSign, LayoutGrid, List, Package, PackagePlus, PackageX, Receipt as ReceiptIcon, Search, ShoppingBag, SlidersHorizontal, TrendingUp, X } from 'lucide-react';
import { CAN } from '../access';
import { CAT, CatIcon, stockFill } from '../catalog';
import { DAY, PRODUCT_CATEGORIES, cx, fmtDateTime, fmtShort, isLowStock, money, stockLabel, stockTone, type Tone } from '../lib';
import { useMe, useStore, type ProductInput } from '../store';
import type { Product, ProductCategory, Sale } from '../types';
import { Avatar, Badge, Btn, Card, Drawer, Empty, Field, Kpi, Modal, Seg, Tabs, Timeline, openSale, toast, useFilters } from '../ui';
import { useSort } from '../table';
import { Receipt } from '../components/SaleDialog';

const FILTERS = ['q', 'cat', 'stock', 'tab', 'view', 'product'] as const;
const moveTone: Record<string, Tone> = { Received: 'green', Sold: 'accent', Adjusted: 'amber', 'Used in repair': 'violet' };

export default function Inventory() {
  const { products, sales, stockMoves, reps, settings } = useStore();
  const me = useMe();
  const canManage = CAN.manageStock(me.role);
  const { values: f, set, patch } = useFilters(FILTERS);
  const [adding, setAdding] = useState(false);
  const [receipt, setReceipt] = useState<Sale | null>(null);
  const tab = (f.tab || 'products') as 'products' | 'sales' | 'moves';
  const view = (f.view || 'cards') as 'cards' | 'table';

  const mySales = useMemo(() => (me.role === 'Sales Representative' ? sales.filter((s) => s.repId === me.id) : sales), [sales, me]);
  const filtered = useMemo(() => {
    const t = f.q.trim().toLowerCase();
    return products.filter(
      (p) => (canManage || p.active) && (!t || p.name.toLowerCase().includes(t) || p.sku.toLowerCase().includes(t)) && (!f.cat || p.category === f.cat) && (!f.stock || (f.stock === 'out' ? p.stock <= 0 : isLowStock(p))),
    );
  }, [products, f.q, f.cat, f.stock, canManage]);
  const table = useSort<Product>(
    filtered,
    { name: (p) => p.name.toLowerCase(), cat: (p) => p.category, price: (p) => p.price, stock: (p) => p.stock, value: (p) => p.stock * p.cost, shelf: (p) => p.shelf },
    { key: 'name', dir: 1 },
  );

  const since = Date.now() - 30 * DAY;
  const recent = mySales.filter((s) => new Date(s.at).getTime() >= since);
  const low = products.filter(isLowStock);
  const anyFilter = !!(f.q || f.cat || f.stock);
  const repOf = (id: string) => reps.find((r) => r.id === id);
  const prodOf = (id: string) => products.find((p) => p.id === id);

  return (
    <div className="stack-lg">
      <div className="kpi-grid">
        {canManage ? (
          <Kpi label="Stock value at cost" value={money(products.reduce((a, p) => a + p.stock * p.cost, 0), settings)} hint={`${money(products.reduce((a, p) => a + p.stock * p.price, 0), settings)} at selling price`} icon={<CircleDollarSign size={18} />} tone="accent" onClick={() => patch({ tab: '', stock: '', cat: '' })} />
        ) : (
          <Kpi label="Products available" value={products.filter((p) => p.active && p.stock > 0 && p.category !== 'Spare part').length} hint="Ready to sell today" icon={<Package size={18} />} tone="accent" onClick={() => patch({ tab: '', stock: '', cat: '' })} />
        )}
        <Kpi label="Units in stock" value={products.reduce((a, p) => a + p.stock, 0)} hint={`${products.filter((p) => p.active).length} products`} icon={<Boxes size={18} />} tone="blue" onClick={() => patch({ tab: '', stock: '', cat: '' })} />
        <Kpi label="Low or out of stock" value={low.length} hint={`${low.filter((p) => p.stock <= 0).length} sold out`} icon={<PackageX size={18} />} tone={low.length ? 'red' : 'green'} onClick={() => patch({ tab: '', stock: 'low' })} />
        <Kpi label={me.role === 'Sales Representative' ? 'My sales · 30 days' : 'Sales · 30 days'} value={money(recent.reduce((a, s) => a + s.total, 0), settings)} hint={`${recent.length} sale${recent.length === 1 ? '' : 's'}`} icon={<TrendingUp size={18} />} tone="green" onClick={() => set('tab', 'sales')} />
      </div>

      <Card
        pad={false}
        eyebrow="Products Librex sells, plus workshop spare parts"
        title={tab === 'products' ? 'Products' : tab === 'sales' ? 'Sales' : 'Stock movements'}
        actions={
          <>
            {canManage && (
              <Btn icon={<PackagePlus size={16} />} onClick={() => setAdding(true)}>
                Add product
              </Btn>
            )}
            <Btn variant="primary" icon={<ShoppingBag size={16} />} onClick={openSale}>
              New sale
            </Btn>
          </>
        }
      >
        <div className="card-tabs">
          <Tabs
            value={tab}
            onChange={(v) => set('tab', v === 'products' ? '' : v)}
            tabs={[
              { id: 'products' as const, label: 'Products', count: products.filter((p) => canManage || p.active).length },
              { id: 'sales' as const, label: me.role === 'Sales Representative' ? 'My sales' : 'Sales', count: mySales.length },
              ...(canManage ? [{ id: 'moves' as const, label: 'Stock movements', count: stockMoves.length }] : []),
            ]}
          />
        </div>

        {tab === 'products' && (
          <>
            <div className="filters">
              <div className="search inline">
                <Search size={16} />
                <input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Search product or SKU" aria-label="Search products" />
              </div>
              <button className={cx('chip', !f.cat && 'on')} onClick={() => set('cat', '')}>
                All
              </button>
              {PRODUCT_CATEGORIES.map((c) => (
                <button key={c} className={cx('chip', f.cat === c && 'on')} onClick={() => set('cat', f.cat === c ? '' : c)}>
                  <CatIcon category={c} size={14} /> {CAT[c].plural}
                </button>
              ))}
              <button className={cx('chip', f.stock === 'low' && 'on')} onClick={() => set('stock', f.stock === 'low' ? '' : 'low')}>
                <PackageX size={14} /> Low stock
              </button>
              {anyFilter && (
                <Btn variant="ghost" size="sm" icon={<X size={14} />} onClick={() => patch({ q: '', cat: '', stock: '' })}>
                  Clear
                </Btn>
              )}
              <span className="grow" />
              <Seg
                label="View"
                value={view}
                onChange={(v) => set('view', v === 'cards' ? '' : v)}
                options={[
                  { id: 'cards', label: <><LayoutGrid size={15} /> Cards</> },
                  { id: 'table', label: <><List size={15} /> Table</> },
                ]}
              />
            </div>
            {filtered.length === 0 ? (
              <Empty
                icon={<Package size={22} />}
                title={products.length === 0 ? 'No products yet' : 'No products match these filters'}
                body={products.length === 0 ? 'Add the products Librex sells to start tracking stock and sales.' : 'Clear a filter to see more products.'}
                action={products.length === 0 && canManage ? <Btn variant="primary" onClick={() => setAdding(true)}>Add product</Btn> : anyFilter ? <Btn onClick={() => patch({ q: '', cat: '', stock: '' })}>Clear filters</Btn> : undefined}
              />
            ) : view === 'cards' ? (
              <div className="prod-grid" style={{ padding: 18 }}>
                {filtered.map((p) => (
                  <article key={p.id} className={cx('prod-card tilt glow', `tone-${stockTone(p)}`)} style={{ ['--cat' as string]: CAT[p.category].color, opacity: p.active ? 1 : 0.55 }}>
                    <button className="prod-art" onClick={() => set('product', p.id)} aria-label={`Open ${p.name}`}>
                      <span className="prod-flag">
                        <Badge tone={stockTone(p)}>{p.active ? stockLabel(p) : 'Inactive'}</Badge>
                      </span>
                      <CatIcon category={p.category} size={46} />
                    </button>
                    <button onClick={() => set('product', p.id)} style={{ textAlign: 'left' }}>
                      <h4>{p.name}</h4>
                      <small className="mono">
                        {p.sku} · shelf {p.shelf}
                      </small>
                    </button>
                    <div className="row between">
                      <span className="prod-price">{money(p.price, settings)}</span>
                      <span className="small muted">
                        <b style={{ color: 'var(--text)' }}>{p.stock}</b> in stock
                      </span>
                    </div>
                    <div className="stock-bar" title={`Reorder at ${p.reorderLevel}`}>
                      <span style={{ width: `${stockFill(p)}%` }} />
                    </div>
                    <div className="prod-foot">
                      <Btn size="sm" variant="light" icon={<ShoppingBag size={14} />} disabled={p.stock <= 0 || !p.active} onClick={() => openSale(p.id)}>
                        Sell
                      </Btn>
                      <Btn size="sm" onClick={() => set('product', p.id)}>
                        {canManage ? 'Manage' : 'Details'}
                      </Btn>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      {table.th('name', 'Product')}
                      {table.th('cat', 'Category', 'hide-sm')}
                      {table.th('price', 'Price')}
                      {table.th('stock', 'In stock')}
                      <th>Status</th>
                      {table.th('shelf', 'Shelf', 'hide-md')}
                      {canManage && table.th('value', 'Value at cost', 'hide-md')}
                    </tr>
                  </thead>
                  <tbody>
                    {table.sorted.map((p) => (
                      <tr key={p.id} onClick={() => set('product', p.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && set('product', p.id)}>
                        <td>
                          <span className="row gap-sm" style={{ color: CAT[p.category].color }}>
                            <CatIcon category={p.category} />
                            <span style={{ color: 'var(--text)' }}>
                              <b>{p.name}</b>
                              <small className="mono">{p.sku}</small>
                            </span>
                          </span>
                        </td>
                        <td className="hide-sm">{p.category}</td>
                        <td>{money(p.price, settings)}</td>
                        <td>
                          <b>{p.stock}</b>
                          <small>Reorder at {p.reorderLevel}</small>
                        </td>
                        <td>
                          <Badge tone={stockTone(p)}>{p.active ? stockLabel(p) : 'Inactive'}</Badge>
                        </td>
                        <td className="hide-md mono">{p.shelf}</td>
                        {canManage && <td className="hide-md">{money(p.stock * p.cost, settings)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {tab === 'sales' &&
          (mySales.length === 0 ? (
            <Empty icon={<ReceiptIcon size={22} />} title="No sales yet" body="Record a sale and it appears here with its receipt." action={<Btn variant="primary" onClick={openSale}>New sale</Btn>} />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Sale</th>
                    <th>Customer</th>
                    <th className="hide-sm">Items</th>
                    <th className="hide-md">Sold by</th>
                    <th className="hide-md">Payment</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {mySales.map((s) => {
                    const rep = repOf(s.repId);
                    return (
                      <tr key={s.id} onClick={() => setReceipt(s)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setReceipt(s)}>
                        <td>
                          <b className="mono">{s.id}</b>
                          <small>{fmtDateTime(s.at)}</small>
                        </td>
                        <td>
                          {s.customerName}
                          <small>{s.leadId ? 'Referral — Deal Won' : s.customerPhone || 'Walk-in'}</small>
                        </td>
                        <td className="hide-sm">{s.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}</td>
                        <td className="hide-md">
                          <span className="row gap-sm">
                            {rep && <Avatar name={rep.name} color={rep.color} size={24} />}
                            {rep?.name ?? '—'}
                          </span>
                        </td>
                        <td className="hide-md">{s.payment}</td>
                        <td>
                          <b>{money(s.total, settings)}</b>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}

        {tab === 'moves' &&
          canManage &&
          (stockMoves.length === 0 ? (
            <Empty icon={<SlidersHorizontal size={22} />} title="No stock movements yet" body="Every receipt, sale, adjustment and part used in a repair is logged here." />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Product</th>
                    <th>Type</th>
                    <th>Change</th>
                    <th className="hide-sm">Note</th>
                    <th className="hide-md">By</th>
                  </tr>
                </thead>
                <tbody>
                  {stockMoves.slice(0, 80).map((m) => (
                    <tr key={m.id} onClick={() => set('product', m.productId)} tabIndex={0}>
                      <td>{fmtDateTime(m.at)}</td>
                      <td>
                        <b>{prodOf(m.productId)?.name ?? 'Removed product'}</b>
                      </td>
                      <td>
                        <Badge tone={moveTone[m.type]}>{m.type}</Badge>
                      </td>
                      <td>
                        <b className={m.qty > 0 ? 'text-green' : 'text-red'}>
                          {m.qty > 0 ? '+' : ''}
                          {m.qty}
                        </b>
                      </td>
                      <td className="hide-sm">{m.note}</td>
                      <td className="hide-md">{m.by}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </Card>

      <ProductDrawer id={f.product || null} onClose={() => set('product', '')} canManage={canManage} />
      <AddProduct open={adding} onClose={() => setAdding(false)} />
      <Modal open={!!receipt} onClose={() => setReceipt(null)} title={receipt ? `Sale ${receipt.id}` : ''} eyebrow={receipt ? fmtShort(receipt.at) : ''} size="sm">
        {receipt && <Receipt sale={receipt} />}
      </Modal>
    </div>
  );
}

function ProductDrawer({ id, onClose, canManage }: { id: string | null; onClose: () => void; canManage: boolean }) {
  const product = useStore((s) => s.products.find((p) => p.id === id));
  const { stockMoves, settings, updateProduct, receiveStock, adjustStock } = useStore();
  const [mode, setMode] = useState<null | 'receive' | 'adjust'>(null);
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => {
    setMode(null);
    setQty('');
    setNote('');
  }, [id]);
  if (!id || !product) return <Drawer open={false} onClose={onClose} title="" children={null} />;
  const p = product;
  const moves = stockMoves.filter((m) => m.productId === p.id);
  const sold = moves.filter((m) => m.type === 'Sold').reduce((a, m) => a - m.qty, 0);
  const n = Number(qty);
  const valid = qty.trim() !== '' && Number.isFinite(n) && n >= 0 && (mode === 'adjust' || n > 0);
  const apply = () => {
    if (mode === 'receive') {
      receiveStock(p.id, Math.round(n), note.trim());
      toast(`${Math.round(n)} × ${p.name} received`);
    } else {
      adjustStock(p.id, Math.round(n), note.trim());
      toast(`${p.name} stock set to ${Math.round(n)}`);
    }
    setMode(null);
    setQty('');
    setNote('');
  };
  const num = (key: 'price' | 'cost' | 'reorderLevel') => (e: ChangeEvent<HTMLInputElement>) => updateProduct(p.id, { [key]: Math.max(0, Number(e.target.value) || 0) });

  return (
    <Drawer open onClose={onClose} eyebrow={`${p.category} · ${p.sku}`} title={p.name} headExtra={<Badge tone={stockTone(p)}>{p.active ? stockLabel(p) : 'Inactive'}</Badge>}>
      <div className="money-row">
        <div>
          <span className="eyebrow">In stock</span>
          <b>{p.stock}</b>
          <small>Reorder at {p.reorderLevel}</small>
        </div>
        <div>
          <span className="eyebrow">Price</span>
          <b>{money(p.price, settings)}</b>
          {canManage && <small>Margin {p.price ? Math.round(((p.price - p.cost) / p.price) * 100) : 0}%</small>}
        </div>
        <div>
          <span className="eyebrow">Units sold</span>
          <b>{sold}</b>
          <small>Shelf {p.shelf}</small>
        </div>
      </div>
      <div className={`stock-bar tone-${stockTone(p)}`}>
        <span style={{ width: `${stockFill(p)}%` }} />
      </div>

      <div className="row gap-sm wrap">
        <Btn variant="primary" icon={<ShoppingBag size={16} />} disabled={p.stock <= 0 || !p.active} onClick={() => openSale(p.id)}>
          Sell
        </Btn>
        {canManage && (
          <>
            <Btn icon={<ArrowDownToLine size={16} />} onClick={() => setMode(mode === 'receive' ? null : 'receive')}>
              Receive stock
            </Btn>
            <Btn icon={<SlidersHorizontal size={16} />} onClick={() => (setMode(mode === 'adjust' ? null : 'adjust'), setQty(String(p.stock)))}>
              Adjust count
            </Btn>
          </>
        )}
      </div>
      {mode && (
        <div className="callout">
          <b>{mode === 'receive' ? 'Receive stock from a supplier' : 'Correct the counted stock'}</b>
          <div className="grid-2">
            <Field label={mode === 'receive' ? 'Units received' : 'Counted units on the shelf'}>
              <input className="input" type="number" min={0} value={qty} onChange={(e) => setQty(e.target.value)} autoFocus />
            </Field>
            <Field label={mode === 'receive' ? 'Note (supplier, delivery)' : 'Reason'}>
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={mode === 'receive' ? 'e.g. Supplier delivery' : 'e.g. Stock count, damaged unit'} />
            </Field>
          </div>
          <div className="row right gap-sm">
            <Btn variant="ghost" onClick={() => setMode(null)}>
              Cancel
            </Btn>
            <Btn variant="primary" disabled={!valid} onClick={apply}>
              {mode === 'receive' ? 'Add to stock' : 'Save count'}
            </Btn>
          </div>
        </div>
      )}

      <p className="muted">{p.description || 'No description.'}</p>

      {canManage && (
        <div className="stack">
          <h4 className="sub">Product details</h4>
          <div className="grid-2">
            <Field label="Name">
              <input className="input" value={p.name} onChange={(e) => updateProduct(p.id, { name: e.target.value })} />
            </Field>
            <Field label="Category">
              <select className="input" value={p.category} onChange={(e) => updateProduct(p.id, { category: e.target.value as ProductCategory })}>
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Selling price (USD)">
              <input className="input" type="number" min={0} value={p.price} onChange={num('price')} />
            </Field>
            <Field label="Unit cost (USD)">
              <input className="input" type="number" min={0} value={p.cost} onChange={num('cost')} />
            </Field>
            <Field label="Reorder level" hint="Flagged as low stock at or below this number.">
              <input className="input" type="number" min={0} value={p.reorderLevel} onChange={num('reorderLevel')} />
            </Field>
            <Field label="Stockroom shelf">
              <input className="input mono" value={p.shelf} onChange={(e) => updateProduct(p.id, { shelf: e.target.value })} />
            </Field>
          </div>
          <label className="switch">
            <input type="checkbox" checked={p.active} onChange={(e) => updateProduct(p.id, { active: e.target.checked })} />
            <i />
            <span>{p.active ? 'Active — can be sold' : 'Inactive — hidden from sales'}</span>
          </label>
        </div>
      )}

      <div>
        <h4 className="sub">Stock history</h4>
        <Timeline
          items={moves.slice(0, 30).map((m) => ({
            id: m.id,
            at: m.at,
            text: `${m.type} ${m.qty > 0 ? '+' : ''}${m.qty} — ${m.note}`,
            meta: `${fmtDateTime(m.at)} · ${m.by}`,
            tone: moveTone[m.type],
          }))}
        />
      </div>
    </Drawer>
  );
}

function AddProduct({ open, onClose }: { open: boolean; onClose: () => void }) {
  const addProduct = useStore((s) => s.addProduct);
  const blank: ProductInput = { sku: '', name: '', category: 'Accessory', price: 0, cost: 0, stock: 0, reorderLevel: 5, shelf: '', description: '' };
  const [p, setP] = useState<ProductInput>(blank);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (open) {
      setP(blank);
      setTouched(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const set = <K extends keyof ProductInput>(k: K, v: ProductInput[K]) => setP((x) => ({ ...x, [k]: v }));
  const num = (k: 'price' | 'cost' | 'stock' | 'reorderLevel') => (e: ChangeEvent<HTMLInputElement>) => set(k, Math.max(0, Number(e.target.value) || 0));
  const err = { name: !p.name.trim() ? 'Enter a product name.' : '', price: p.price <= 0 ? 'Enter a selling price.' : '' };
  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Inventory"
      title="Add product"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn
            variant="primary"
            icon={<PackagePlus size={16} />}
            onClick={() => {
              setTouched(true);
              if (err.name || err.price) return toast('Please complete the highlighted fields.', 'error');
              const created = addProduct({ ...p, name: p.name.trim(), sku: p.sku.trim() || `SKU-${Date.now().toString().slice(-5)}`, shelf: p.shelf.trim() || '—' });
              if (created) toast(`${created.name} added to the inventory`);
              onClose();
            }}
          >
            Add product
          </Btn>
        </>
      }
    >
      <div className="grid-2">
        <Field label="Product name" error={touched ? err.name : ''}>
          <input className="input" value={p.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Ritello Steam X3" autoFocus />
        </Field>
        <Field label="SKU" hint="Generated if left empty">
          <input className="input mono" value={p.sku} onChange={(e) => set('sku', e.target.value.toUpperCase())} placeholder="RT-I-SX3" />
        </Field>
        <Field label="Category">
          <select className="input" value={p.category} onChange={(e) => set('category', e.target.value as ProductCategory)}>
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Stockroom shelf">
          <input className="input mono" value={p.shelf} onChange={(e) => set('shelf', e.target.value)} placeholder="S3" />
        </Field>
        <Field label="Selling price (USD)" error={touched ? err.price : ''}>
          <input className="input" type="number" min={0} value={p.price || ''} onChange={num('price')} />
        </Field>
        <Field label="Unit cost (USD)">
          <input className="input" type="number" min={0} value={p.cost || ''} onChange={num('cost')} />
        </Field>
        <Field label="Opening stock">
          <input className="input" type="number" min={0} value={p.stock || ''} onChange={num('stock')} />
        </Field>
        <Field label="Reorder level">
          <input className="input" type="number" min={0} value={p.reorderLevel} onChange={num('reorderLevel')} />
        </Field>
      </div>
      <Field label="Description">
        <textarea className="input" rows={2} value={p.description} onChange={(e) => set('description', e.target.value)} />
      </Field>
    </Modal>
  );
}
