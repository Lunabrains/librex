import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { create } from 'zustand';
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import { cx, giftTone, initials, seededBits, stageTone, statusTone, toneColor, uid, type Tone } from './lib';
import { priorityLabel, useSettings, type Result } from './store';
import type { GiftStatus, RepairStatus, Stage } from './types';

/* ------------------------------------------------------------------ */
/* UI store: toasts, confirm dialog, global modals                     */
/* ------------------------------------------------------------------ */
interface ToastItem {
  id: string;
  text: string;
  tone: 'ok' | 'error' | 'info';
}
interface ConfirmOpts {
  title: string;
  body?: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
}
interface UIState {
  toasts: ToastItem[];
  confirm: (ConfirmOpts & { resolve: (v: boolean) => void }) | null;
  receiveOpen: boolean;
  referralOpen: boolean;
  saleOpen: boolean;
  /** Product to put in the cart when the sale dialog opens. */
  saleProductId: string | null;
  paletteOpen: boolean;
}
export const useUI = create<UIState>(() => ({ toasts: [], confirm: null, receiveOpen: false, referralOpen: false, saleOpen: false, saleProductId: null, paletteOpen: false }));

export function toast(text: string, tone: ToastItem['tone'] = 'ok') {
  const id = uid('t');
  useUI.setState((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, tone }] }));
  setTimeout(() => useUI.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), tone === 'error' ? 5200 : 3400);
}
export const confirmDialog = (opts: ConfirmOpts) => new Promise<boolean>((resolve) => useUI.setState({ confirm: { ...opts, resolve } }));
/** Show the outcome of a store action. Returns true when it succeeded. */
export function notify(r: Result, success?: string) {
  if (r.ok) {
    if (success) toast(success);
    return true;
  }
  toast(r.error, 'error');
  return false;
}
export const openReceive = () => useUI.setState({ receiveOpen: true });
export const openReferral = () => useUI.setState({ referralOpen: true });
export const openSale = (productId?: unknown) => useUI.setState({ saleOpen: true, saleProductId: typeof productId === 'string' ? productId : null });
export const openPalette = () => useUI.setState({ paletteOpen: true });

/* ------------------------------------------------------------------ */
/* Brand: text wordmark with the water drop from the Librex logo       */
/* ------------------------------------------------------------------ */
export function DropMark({ size = 22 }: { size?: number }) {
  // each mark carries its own gradient: a shared id breaks when the first copy sits in a hidden element
  const gid = `lbx-drop-${useId().replace(/:/g, '')}`;
  return (
    <svg className="dropmark" width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <defs>
        <linearGradient id={gid} x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8ef3e4" />
          <stop offset=".55" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#8b8cff" />
        </linearGradient>
      </defs>
      <path d="M12 2.2c3.6 4.6 6.4 8 6.4 11.6A6.4 6.4 0 0 1 12 20.2a6.4 6.4 0 0 1-6.4-6.4C5.6 10.2 8.4 6.8 12 2.2Z" fill={`url(#${gid})`} />
      <path d="M9 13.6a3.2 3.2 0 0 0 2.6 3.1" stroke="rgba(255,255,255,.75)" strokeWidth="1.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}
export function Wordmark({ sub = 'Operations' }: { sub?: string }) {
  return (
    <span className="wordmark" aria-label={`Librex ${sub}`}>
      <span className="wordmark-name" aria-hidden>
        L
        <span className="wordmark-i">
          ı<DropMark size={11} />
        </span>
        brex
      </span>
      <small aria-hidden>{sub}</small>
    </span>
  );
}

/** Animates a number up to its value; used on KPI tiles. */
export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = from.current;
    const t0 = Date.now();
    const dur = 650;
    if (start === value) return;
    const timer = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      const v = Math.round(start + (value - start) * eased);
      setShown(v);
      from.current = v;
      if (k >= 1) clearInterval(timer);
    }, 24);
    return () => clearInterval(timer);
  }, [value]);
  return <>{shown.toLocaleString('en-US')}</>;
}

/**
 * Pointer effects for the whole app: a soft light that follows the cursor on
 * cards, and a slight 3D tilt on elements marked `.tilt`. One listener, no re-renders.
 */
export function usePointerEffects() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const onMove = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.('.card, .kpi, .tilt, .glow') as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
      if (el.classList.contains('tilt')) {
        el.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 9}deg`);
        el.style.setProperty('--rx', `${-((e.clientY - r.top) / r.height - 0.5) * 9}deg`);
      }
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => document.removeEventListener('pointermove', onMove);
  }, []);
}

/** Open the lead / work-order drawers from anywhere, via the URL. */
export function useOpeners() {
  const [params, setParams] = useSearchParams();
  const open = (key: 'lead' | 'wo', id: string) => {
    const p = new URLSearchParams(params);
    p.delete('lead');
    p.delete('wo');
    p.set(key, id);
    setParams(p);
  };
  return {
    openLead: (id: string) => open('lead', id),
    openWO: (id: string) => open('wo', id),
    close: () => {
      const p = new URLSearchParams(params);
      p.delete('lead');
      p.delete('wo');
      setParams(p);
    },
  };
}

/** Filters kept in the URL so KPIs and charts can deep-link into filtered lists. */
export function useFilters<K extends string>(keys: readonly K[]) {
  const [params, setParams] = useSearchParams();
  const values = Object.fromEntries(keys.map((k) => [k, params.get(k) ?? ''])) as Record<K, string>;
  const set = (key: K, value: string) => {
    const p = new URLSearchParams(params);
    if (value) p.set(key, value);
    else p.delete(key);
    setParams(p, { replace: true });
  };
  const clear = () => {
    const p = new URLSearchParams(params);
    keys.forEach((k) => p.delete(k));
    setParams(p, { replace: true });
  };
  /** Change several filters in one navigation. */
  const patch = (changes: Partial<Record<K, string>>) => {
    const p = new URLSearchParams(params);
    (Object.keys(changes) as K[]).forEach((k) => (changes[k] ? p.set(k, changes[k]!) : p.delete(k)));
    setParams(p, { replace: true });
  };
  const active = keys.filter((k) => values[k]).length;
  return { values, set, clear, patch, active };
}

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */
interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'light' | 'soft' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  icon?: ReactNode;
  loading?: boolean;
  block?: boolean;
}
export function Btn({ variant = 'soft', size = 'md', icon, loading, block, className, children, disabled, ...rest }: BtnProps) {
  return (
    <button type="button" className={cx('btn', `btn-${variant}`, `btn-${size}`, block && 'btn-block', !children && 'btn-icon', className)} disabled={disabled || loading} {...rest}>
      {loading ? <Loader2 size={16} className="spin" /> : icon}
      {children && <span>{children}</span>}
    </button>
  );
}

export function Badge({ tone = 'neutral', children, dot = true }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={cx('badge', `tone-${tone}`)}>
      {dot && <i />}
      {children}
    </span>
  );
}
export const StageBadge = ({ stage }: { stage: Stage }) => <Badge tone={stageTone[stage]}>{stage}</Badge>;
export const StatusBadge = ({ status }: { status: RepairStatus }) => <Badge tone={statusTone[status]}>{status}</Badge>;
export const GiftBadge = ({ status }: { status: GiftStatus }) => <Badge tone={giftTone[status]}>{status}</Badge>;
export function PriorityBadge({ id }: { id: string }) {
  const s = useSettings();
  const i = s.priorities.findIndex((p) => p.id === id);
  const tone: Tone = i === 0 ? 'red' : i === 1 ? 'amber' : i === 2 ? 'neutral' : 'blue';
  return (
    <Badge tone={tone} dot={false}>
      {priorityLabel(s, id)}
    </Badge>
  );
}

export function Avatar({ name, color = '#8b8d96', size = 32 }: { name: string; color?: string; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: `${color}26`, color, borderColor: `${color}55` }} aria-hidden>
      {initials(name)}
    </span>
  );
}

export function Field({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx('field', error && 'has-error', className)}>
      <span className="field-label">{label}</span>
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} className={cx('tab', value === t.id && 'on')} onClick={() => onChange(t.id)}>
          {t.label}
          {t.count != null && <em>{t.count}</em>}
        </button>
      ))}
    </div>
  );
}

export function Seg<T extends string>({ options, value, onChange, label }: { options: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label?: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} className={cx(value === o.id && 'on')} aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      {icon && <div className="empty-icon">{icon}</div>}
      <h4>{title}</h4>
      {body && <p>{body}</p>}
      {action}
    </div>
  );
}

export function Card({ title, eyebrow, actions, children, className, pad = true }: { title?: ReactNode; eyebrow?: string; actions?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={cx('card', !pad && 'card-flush', className)}>
      {(title || actions || eyebrow) && (
        <header className="card-head">
          <div>
            {eyebrow && <div className="eyebrow">{eyebrow}</div>}
            {title && <h3>{title}</h3>}
          </div>
          {actions && <div className="row gap-sm wrap">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Kpi({ label, value, hint, icon, tone = 'neutral', onClick }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: Tone; onClick?: () => void }) {
  return (
    <button className={cx('kpi tilt', `tone-${tone}`)} onClick={onClick} disabled={!onClick}>
      <span className="kpi-top">
        <span className="kpi-label">{label}</span>
        {icon && <span className="kpi-icon">{icon}</span>}
      </span>
      <span className="kpi-value">{typeof value === 'number' ? <CountUp value={value} /> : value}</span>
      {hint && <span className="kpi-hint">{hint}</span>}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Overlays                                                            */
/* ------------------------------------------------------------------ */
const overlayStack: symbol[] = [];
export function useOverlay(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const me = Symbol('overlay');
    overlayStack.push(me);
    // Only the top-most overlay reacts to Escape, so nested dialogs close one at a time.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && overlayStack[overlayStack.length - 1] === me) {
        e.stopImmediatePropagation();
        closeRef.current();
      }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      overlayStack.splice(overlayStack.indexOf(me), 1);
      prev?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return ref;
}

export function Modal({ open, onClose, title, eyebrow, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title: ReactNode; eyebrow?: string; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' }) {
  const ref = useOverlay(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={cx('modal', `modal-${size}`)} role="dialog" aria-modal="true" tabIndex={-1} ref={ref}>
        <header className="modal-head">
          <div>
            {eyebrow && <div className="eyebrow">{eyebrow}</div>}
            <h3>{title}</h3>
          </div>
          <Btn variant="ghost" size="sm" icon={<X size={18} />} aria-label="Close" onClick={onClose} />
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

export function Drawer({ open, onClose, title, eyebrow, children, wide, headExtra }: { open: boolean; onClose: () => void; title: ReactNode; eyebrow?: ReactNode; children: ReactNode; wide?: boolean; headExtra?: ReactNode }) {
  const ref = useOverlay(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="overlay overlay-drawer" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className={cx('drawer', wide && 'drawer-wide')} role="dialog" aria-modal="true" tabIndex={-1} ref={ref}>
        <header className="drawer-head">
          <div className="grow">
            {eyebrow && <div className="eyebrow">{eyebrow}</div>}
            <h3>{title}</h3>
          </div>
          {headExtra}
          <Btn variant="ghost" size="sm" icon={<X size={18} />} aria-label="Close" onClick={onClose} />
        </header>
        <div className="drawer-body">{children}</div>
      </aside>
    </div>,
    document.body,
  );
}

export function Toaster() {
  const toasts = useUI((s) => s.toasts);
  return createPortal(
    <div className="toaster" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={cx('toast', `toast-${t.tone}`)}>
          {t.tone === 'ok' ? <CheckCircle2 size={18} /> : t.tone === 'error' ? <AlertTriangle size={18} /> : <Info size={18} />}
          <span>{t.text}</span>
        </div>
      ))}
    </div>,
    document.body,
  );
}

export function ConfirmHost() {
  const c = useUI((s) => s.confirm);
  const done = (v: boolean) => {
    c?.resolve(v);
    useUI.setState({ confirm: null });
  };
  return (
    <Modal
      open={!!c}
      onClose={() => done(false)}
      title={c?.title ?? ''}
      size="sm"
      footer={
        <>
          <Btn variant="ghost" onClick={() => done(false)}>
            Cancel
          </Btn>
          <Btn variant={c?.danger ? 'danger' : 'primary'} onClick={() => done(true)} autoFocus>
            {c?.confirmLabel ?? 'Confirm'}
          </Btn>
        </>
      }
    >
      <div className="muted">{c?.body}</div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Charts (hand-rolled so every segment is clickable)                  */
/* ------------------------------------------------------------------ */
export interface BarItem {
  label: ReactNode;
  value: number;
  tone?: Tone;
  color?: string;
  display?: ReactNode;
  onClick?: () => void;
}
export function BarList({ items, max }: { items: BarItem[]; max?: number }) {
  const m = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="barlist">
      {items.map((it, i) => (
        <button key={i} className="barrow" onClick={it.onClick} disabled={!it.onClick}>
          <span className="barrow-label">{it.label}</span>
          <span className="barrow-track">
            <span className="barrow-fill" style={{ width: `${Math.max(it.value > 0 ? 3 : 0, (it.value / m) * 100)}%`, background: it.color ?? toneColor[it.tone ?? 'accent'] }} />
          </span>
          <span className="barrow-value">{it.display ?? it.value}</span>
        </button>
      ))}
    </div>
  );
}

export interface ColumnDatum {
  label: string;
  segments: { key: string; value: number; color: string }[];
}
export function Columns({ data, onClick, height = 170, legend }: { data: ColumnDatum[]; onClick?: (label: string, key: string, index: number) => void; height?: number; legend?: { label: string; color: string }[] }) {
  const max = Math.max(1, ...data.map((d) => d.segments.reduce((a, s) => a + s.value, 0)));
  return (
    <div className="columns-wrap">
      {legend && (
        <div className="legend">
          {legend.map((l) => (
            <span key={l.label}>
              <i style={{ background: l.color }} />
              {l.label}
            </span>
          ))}
        </div>
      )}
      <div className="columns" style={{ height }}>
        {data.map((d, i) => {
          const total = d.segments.reduce((a, s) => a + s.value, 0);
          return (
            <div className="column" key={i}>
              <span className="column-total">{total || ''}</span>
              <div className="column-stack" style={{ height: `${(total / max) * 100}%` }}>
                {d.segments
                  .filter((s) => s.value > 0)
                  .map((s) => (
                    <button
                      key={s.key}
                      className="column-seg"
                      style={{ flex: s.value, background: s.color }}
                      title={`${d.label} · ${s.key}: ${s.value}`}
                      aria-label={`${d.label} ${s.key}: ${s.value}`}
                      onClick={() => onClick?.(d.label, s.key, i)}
                      disabled={!onClick}
                    />
                  ))}
              </div>
              <span className="column-label">{d.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface DonutSeg {
  label: string;
  value: number;
  color: string;
  onClick?: () => void;
}
export function Donut({ segments, centerLabel, centerValue }: { segments: DonutSeg[]; centerLabel: string; centerValue: ReactNode }) {
  const total = segments.reduce((a, s) => a + s.value, 0);
  const R = 54;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 140 140" role="img" aria-label={centerLabel}>
        <circle cx="70" cy="70" r={R} fill="none" stroke="rgba(255,255,255,.06)" strokeWidth="14" />
        {total > 0 &&
          segments
            .filter((s) => s.value > 0)
            .map((s) => {
              const len = (s.value / total) * C;
              const el = (
                <circle
                  key={s.label}
                  className="donut-seg"
                  cx="70"
                  cy="70"
                  r={R}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="14"
                  strokeDasharray={`${Math.max(0, len - 2)} ${C - Math.max(0, len - 2)}`}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 70 70)"
                  onClick={s.onClick}
                  style={{ cursor: s.onClick ? 'pointer' : 'default' }}
                >
                  <title>{`${s.label}: ${s.value}`}</title>
                </circle>
              );
              offset += len;
              return el;
            })}
        <text x="70" y="68" textAnchor="middle" className="donut-value">
          {centerValue}
        </text>
        <text x="70" y="86" textAnchor="middle" className="donut-label">
          {centerLabel}
        </text>
      </svg>
      <div className="donut-legend">
        {segments.map((s) => (
          <button key={s.label} onClick={s.onClick} disabled={!s.onClick}>
            <i style={{ background: s.color }} />
            <span>{s.label}</span>
            <b>{s.value}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Demo code visuals — look scannable, but are decorative only         */
/* ------------------------------------------------------------------ */
export function Barcode({ value, height = 54 }: { value: string; height?: number }) {
  const bits = seededBits(value, 46);
  let x = 6;
  const bars: { x: number; w: number }[] = [];
  bits.forEach((b, i) => {
    const w = b + 1;
    if (i % 2 === 0) bars.push({ x, w });
    x += w + (i % 2 === 0 ? 0 : 0.6);
  });
  return (
    <div className="codevis">
      <svg viewBox={`0 0 ${x + 6} ${height}`} preserveAspectRatio="none" style={{ height }} role="img" aria-label={`Demo barcode for ${value}`}>
        <rect width="100%" height="100%" fill="#f4f1ea" rx="3" />
        {bars.map((b, i) => (
          <rect key={i} x={b.x} y={5} width={b.w} height={height - 10} fill="#0a0b0d" />
        ))}
      </svg>
      <span className="mono">{value}</span>
    </div>
  );
}

export function QR({ value, size = 96 }: { value: string; size?: number }) {
  const N = 21;
  const bits = seededBits(value, N * N);
  const finder = (r: number, c: number) => {
    const inBox = (r0: number, c0: number) => r >= r0 && r < r0 + 7 && c >= c0 && c < c0 + 7;
    const box = inBox(0, 0) ? [0, 0] : inBox(0, N - 7) ? [0, N - 7] : inBox(N - 7, 0) ? [N - 7, 0] : null;
    if (!box) return null;
    const rr = r - box[0];
    const cc = c - box[1];
    return rr === 0 || rr === 6 || cc === 0 || cc === 6 || (rr >= 2 && rr <= 4 && cc >= 2 && cc <= 4);
  };
  const cells: ReactNode[] = [];
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      const f = finder(r, c);
      const on = f ?? bits[r * N + c] < 2;
      if (on) cells.push(<rect key={`${r}-${c}`} x={c + 2} y={r + 2} width="1.02" height="1.02" fill="#0a0b0d" />);
    }
  return (
    <svg className="qr" viewBox={`0 0 ${N + 4} ${N + 4}`} width={size} height={size} role="img" aria-label={`Demo QR visual for ${value}`}>
      <rect width="100%" height="100%" fill="#f4f1ea" rx="1.4" />
      {cells}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Timeline                                                            */
/* ------------------------------------------------------------------ */
export function Timeline({ items }: { items: { id: string; at: string; text: string; meta?: string; tone?: Tone }[] }) {
  if (!items.length) return <p className="muted small">Nothing recorded yet.</p>;
  return (
    <ol className="timeline">
      {items.map((it) => (
        <li key={it.id}>
          <i style={{ background: toneColor[it.tone ?? 'neutral'] }} />
          <div>
            <p>{it.text}</p>
            <span className="small muted">{it.meta}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
