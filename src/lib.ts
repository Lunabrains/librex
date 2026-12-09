import { useEffect, useState } from 'react';
import type { GiftStatus, RepairStatus, Settings, Stage, WorkOrder } from './types';

export const STAGES: Stage[] = ['New Lead', 'Contacted', 'Meeting', 'Deal Won', 'Deal Lost'];
export const GIFT_STATUSES: GiftStatus[] = ['Not qualified', 'Pending', 'Approved', 'Issued'];
export const REPAIR_STATUSES: RepairStatus[] = [
  'Received',
  'Waiting for Assessment',
  'Assessment Complete',
  'Awaiting Customer Approval',
  'Approved',
  'Rejected',
  'Queued',
  'In Progress',
  'Repair Complete',
  'Ready for Pickup',
  'Picked Up',
];
/** Statuses that mean the item is physically still in the workshop. */
export const IN_WORKSHOP: RepairStatus[] = REPAIR_STATUSES.filter((s) => s !== 'Picked Up');
/** Statuses that still need repair work or a decision. */
export const OPEN_REPAIR: RepairStatus[] = [
  'Received',
  'Waiting for Assessment',
  'Assessment Complete',
  'Awaiting Customer Approval',
  'Approved',
  'Queued',
  'In Progress',
];

export type Tone = 'neutral' | 'blue' | 'violet' | 'amber' | 'green' | 'red' | 'accent' | 'pink';

export const stageTone: Record<Stage, Tone> = {
  'New Lead': 'blue',
  Contacted: 'violet',
  Meeting: 'amber',
  'Deal Won': 'green',
  'Deal Lost': 'red',
};
export const giftTone: Record<GiftStatus, Tone> = {
  'Not qualified': 'neutral',
  Pending: 'amber',
  Approved: 'blue',
  Issued: 'green',
};
export const statusTone: Record<RepairStatus, Tone> = {
  Received: 'blue',
  'Waiting for Assessment': 'violet',
  'Assessment Complete': 'pink',
  'Awaiting Customer Approval': 'amber',
  Approved: 'green',
  Rejected: 'red',
  Queued: 'neutral',
  'In Progress': 'accent',
  'Repair Complete': 'green',
  'Ready for Pickup': 'pink',
  'Picked Up': 'neutral',
};
export const toneColor: Record<Tone, string> = {
  neutral: '#8b8d96',
  blue: '#7aa7ff',
  violet: '#b79cff',
  amber: '#f5c05a',
  green: '#5bd6a0',
  red: '#ff6b6b',
  accent: '#4fd8e8',
  pink: '#f48fb1',
};

export const DAY = 86_400_000;
export const HOUR = 3_600_000;
export const MIN = 60_000;

export const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
export const nowIso = () => new Date().toISOString();

export function fmtDate(iso?: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
export function fmtShort(iso?: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
export function fmtDateTime(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}
export function ago(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 0) {
    const f = -ms;
    if (f < HOUR) return `in ${Math.max(1, Math.round(f / MIN))}m`;
    if (f < DAY) return `in ${Math.round(f / HOUR)}h`;
    return `in ${Math.round(f / DAY)}d`;
  }
  if (ms < MIN) return 'just now';
  if (ms < HOUR) return `${Math.floor(ms / MIN)}m ago`;
  if (ms < DAY) return `${Math.floor(ms / HOUR)}h ago`;
  return `${Math.floor(ms / DAY)}d ago`;
}
export function dur(ms: number) {
  if (!isFinite(ms) || ms <= 0) return '0m';
  const d = Math.floor(ms / DAY);
  const h = Math.floor((ms % DAY) / HOUR);
  const m = Math.floor((ms % HOUR) / MIN);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m.toString().padStart(2, '0')}m`;
  return `${m}m`;
}
export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n: number) => n.toString().padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}
export const daysSince = (iso: string) => (Date.now() - new Date(iso).getTime()) / DAY;
export const dayKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`;
};
export const isToday = (iso?: string | null) => !!iso && dayKey(iso) === dayKey(nowIso());
/** yyyy-mm-dd for <input type="date"> */
export const dateInput = (iso: string) => dayKey(iso);
/** yyyy-mm-ddThh:mm for <input type="datetime-local"> */
export const dateTimeInput = (iso: string) => {
  const d = new Date(iso);
  return `${dayKey(iso)}T${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
};

/* ---------- phone numbers (Lebanon-friendly) ---------- */
export function phoneDigits(raw: string) {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('961')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return d;
}
export function isValidPhone(raw: string) {
  const t = raw.trim();
  if (!t) return false;
  const all = t.replace(/\D/g, '');
  const intl = t.startsWith('+') || all.startsWith('00');
  if (intl && !all.replace(/^00/, '').startsWith('961')) return all.length >= 8 && all.length <= 15;
  const d = phoneDigits(t);
  return d.length === 7 || d.length === 8;
}
export function formatPhone(raw: string) {
  const t = raw.trim();
  const all = t.replace(/\D/g, '');
  if ((t.startsWith('+') || all.startsWith('00')) && !all.replace(/^00/, '').startsWith('961')) return `+${all.replace(/^00/, '')}`;
  const d = phoneDigits(t);
  if (d.length === 7) return `+961 ${d[0]} ${d.slice(1, 4)} ${d.slice(4)}`;
  if (d.length === 8) return `+961 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`;
  return t;
}
export const samePhone = (a: string, b: string) => !!a && !!b && phoneDigits(a) === phoneDigits(b);

/* ---------- money ---------- */
export function money(usd: number | null | undefined, s: Settings) {
  if (usd == null) return '—';
  const v = usd * (s.rates[s.currency] ?? 1);
  if (s.currency === 'LBP') return `LBP ${Math.round(v).toLocaleString('en-US')}`;
  const sym = s.currency === 'EUR' ? '€' : '$';
  return `${sym}${v.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/* ---------- inventory ---------- */
export const PRODUCT_CATEGORIES = ['Machine', 'Iron', 'Accessory', 'Consumable', 'Spare part'] as const;
export const isLowStock = (p: { stock: number; reorderLevel: number; active: boolean }) => p.active && p.stock <= p.reorderLevel;
export const stockTone = (p: { stock: number; reorderLevel: number }): Tone => (p.stock <= 0 ? 'red' : p.stock <= p.reorderLevel ? 'amber' : 'green');
export const stockLabel = (p: { stock: number; reorderLevel: number }) => (p.stock <= 0 ? 'Out of stock' : p.stock <= p.reorderLevel ? 'Low stock' : 'In stock');

/* ---------- work orders ---------- */
/** "Ritello Pro S2" rather than "Ritello Ritello Pro S2" when the model already carries the brand. */
export const equip = (w: Pick<WorkOrder, 'brand' | 'model'>) => (w.model.toLowerCase().startsWith(w.brand.toLowerCase()) ? w.model : `${w.brand} ${w.model}`.trim());
export const estimateTotal = (wo: Pick<WorkOrder, 'estimate'>) => wo.estimate.reduce((a, l) => a + (Number(l.amount) || 0), 0);
export function workMs(wo: WorkOrder, now = Date.now()) {
  return wo.sessions.reduce((a, s) => a + ((s.end ? new Date(s.end).getTime() : now) - new Date(s.start).getTime()), 0);
}
export const isRunning = (wo: WorkOrder) => wo.status === 'In Progress' && wo.sessions.length > 0 && !wo.sessions[wo.sessions.length - 1].end;
export const isPaused = (wo: WorkOrder) => wo.status === 'In Progress' && !isRunning(wo);
export function workshopMs(wo: WorkOrder, now = Date.now()) {
  const end = wo.pickedUpAt ? new Date(wo.pickedUpAt).getTime() : now;
  return end - new Date(wo.receivedAt).getTime();
}
export const isOverdue = (wo: WorkOrder) => OPEN_REPAIR.includes(wo.status) && new Date(wo.dueDate).getTime() < Date.now();
export const isWaitingLong = (wo: WorkOrder, s: Settings) => wo.status !== 'Picked Up' && daysSince(wo.receivedAt) > s.waitingDays;

export function useNow(ms = 1000) {
  const [n, set] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => set(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return n;
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

/** Deterministic pseudo-random bits from a string, used for the demo barcode / QR visuals. */
export function seededBits(text: string, count: number) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    out.push((h >>> 0) % 4);
  }
  return out;
}

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
