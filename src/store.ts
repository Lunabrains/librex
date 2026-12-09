import { useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DAY, dur, estimateTotal, formatPhone, money, nowIso, uid, workMs } from './lib';
import { MANAGER, emptyData, seed } from './seed';
import type {
  Area,
  Data,
  EquipmentType,
  GiftStatus,
  HistoryEntry,
  Lead,
  LineItem,
  Product,
  RepairStatus,
  Role,
  Sale,
  SalesRep,
  Settings,
  Stage,
  Submission,
  Technician,
  TimelineEntry,
  WLocation,
  WorkOrder,
} from './types';

export type Result = { ok: true } | { ok: false; error: string };
const ok: Result = { ok: true };
const fail = (error: string): Result => ({ ok: false, error });

export interface ReferralInput {
  referrerName: string;
  referrerPhone: string;
  eventId: string | null;
  newEventDate?: string;
  repId: string;
  consent: boolean;
  people: { name: string; phone: string; notes: string }[];
}
export interface ReceiveInput {
  customerName: string;
  customerPhone: string;
  type: EquipmentType;
  brand: string;
  model: string;
  serial: string;
  issue: string;
  photos: string[];
  locationId: string | null;
  technicianId: string;
  priority: string;
}

export interface SaleInput {
  customerName: string;
  customerPhone: string;
  items: { productId: string; qty: number }[];
  repId: string;
  leadId: string | null;
  payment: string;
  note: string;
}
export type SaleResult = { ok: true; sale: Sale } | { ok: false; error: string };
export type ProductInput = Omit<Product, 'id' | 'active'>;

interface Actions {
  addProduct(input: ProductInput): Product | null;
  updateProduct(id: string, patch: Partial<Product>): void;
  receiveStock(id: string, qty: number, note: string): void;
  adjustStock(id: string, newQty: number, reason: string): void;
  recordSale(input: SaleInput): SaleResult;
  restoreSample(): void;
  clearRecords(): void;
  updateSettings(p: Partial<Settings>): void;
  submitReferral(input: ReferralInput): { submission: Submission; leads: Lead[]; repName: string };
  setLeadStage(id: string, stage: Stage, reason?: string): void;
  logCall(id: string, outcome: string, note: string): void;
  scheduleMeeting(id: string, at: string, kind: string, note: string): void;
  completeMeeting(id: string, meetingId: string, note: string): void;
  addLeadNote(id: string, text: string): void;
  setFollowUp(id: string, at: string | null): void;
  setGift(id: string, status: GiftStatus, note: string): void;
  assignLead(id: string, repId: string): void;
  addRep(name: string, phone: string): void;
  updateRep(id: string, patch: Partial<SalesRep>): void;
  removeRep(id: string): Result;
  updateTechnician(id: string, patch: Partial<Technician>): void;
  receiveEquipment(input: ReceiveInput): WorkOrder;
  setWOStatus(id: string, status: RepairStatus, note?: string): Result;
  saveAssessment(id: string, a: { diagnosis: string; recommendedRepair: string; techNotes: string; estimate: LineItem[] }): void;
  sendEstimate(id: string, note: string): void;
  recordDecision(id: string, decision: 'Approved' | 'Rejected', note: string, enqueue: boolean): void;
  startRepair(id: string): Result;
  pauseRepair(id: string): Result;
  resumeRepair(id: string): Result;
  completeRepair(id: string, r: { outcome: string; partsUsed: string; actualCost: number | null; parts?: { productId: string; qty: number }[] }): Result;
  addTechNote(id: string, text: string): void;
  reorderQueue(id: string, dir: -1 | 1): Result;
  overrideStart(id: string): Result;
  assignTechnician(id: string, techId: string): Result;
  setPriority(id: string, priority: string): void;
  setDueDate(id: string, iso: string): void;
  moveEquipment(id: string, locationId: string | null): Result;
  setLocationState(id: string, state: WLocation['state'], note: string): void;
  addLocation(code: string): Result;
  removeLocation(code: string): Result;
}

export type Store = Data & Actions;

const DATA_KEYS: (keyof Data)[] = ['reps', 'technicians', 'events', 'submissions', 'leads', 'workOrders', 'locations', 'activity', 'products', 'stockMoves', 'sales', 'settings', 'woCounter', 'saleCounter', 'rrIndex'];

/** Ordered queue for one technician: the active task first, then queued tasks in manager order. */
export function queueFor(workOrders: WorkOrder[], techId: string) {
  return workOrders
    .filter((w) => w.technicianId === techId && (w.status === 'Queued' || w.status === 'In Progress'))
    .sort((a, b) => {
      const ap = a.status === 'In Progress' ? 0 : 1;
      const bp = b.status === 'In Progress' ? 0 : 1;
      return ap - bp || a.queueOrder - b.queueOrder || a.dueDate.localeCompare(b.dueDate);
    });
}

export const occupantOf = (workOrders: WorkOrder[], locationId: string) => workOrders.find((w) => w.locationId === locationId && w.status !== 'Picked Up');

/* ---------- who is using the demo right now ---------- */
export interface Me {
  role: Role;
  /** Sales Representative id, Technician id, or "manager". */
  id: string;
  name: string;
  title: string;
  color: string;
}
export function currentUser(s: Pick<Data, 'settings' | 'reps' | 'technicians'>): Me {
  const { role } = s.settings;
  if (role === 'Technician') {
    const t = s.technicians.find((x) => x.id === s.settings.actingTechId) ?? s.technicians[0];
    return { role, id: t?.id ?? '', name: t?.name ?? 'Technician', title: t ? `${t.equipmentType} Technician` : 'Technician', color: t?.color ?? '#f5c05a' };
  }
  if (role === 'Sales Representative') {
    const r = s.reps.find((x) => x.id === s.settings.actingRepId) ?? s.reps.find((x) => x.active) ?? s.reps[0];
    return { role, id: r?.id ?? '', name: r?.name ?? 'Sales Representative', title: 'Sales Representative', color: r?.color ?? '#7aa7ff' };
  }
  return { role: 'Manager', id: 'manager', name: MANAGER, title: 'Operations Manager', color: '#ff6a3d' };
}
/** Persona values are "manager", "rep:<id>" or "tech:<id>". */
export const personaValue = (me: Me) => (me.role === 'Manager' ? 'manager' : me.role === 'Technician' ? `tech:${me.id}` : `rep:${me.id}`);
export function personaPatch(value: string): Partial<Settings> {
  if (value.startsWith('rep:')) return { role: 'Sales Representative', actingRepId: value.slice(4) };
  if (value.startsWith('tech:')) return { role: 'Technician', actingTechId: value.slice(5) };
  return { role: 'Manager' };
}

/**
 * The product name was first spelled "Retalo" in this demo. Rewrites that old
 * spelling wherever it sits in data already saved in a visitor's browser
 * (product names, models, event names, notes, activity text), so nobody keeps
 * seeing it after the correction and no saved demo data has to be thrown away.
 */
const OLD_BRAND = /Retalo/g;
function renameBrand<T>(value: T): T {
  if (typeof value === 'string') return value.replace(OLD_BRAND, 'Ritello') as T;
  if (Array.isArray(value)) return value.map(renameBrand) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, renameBrand(v)])) as T;
  return value;
}

export const useStore = create<Store>()(
  persist(
    (set, get) => {
      const snapshot = (): Data => {
        const s = get();
        return structuredClone(Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) as unknown as Data);
      };
      const mutate = <T,>(fn: (d: Data) => T): T => {
        const d = snapshot();
        const r = fn(d);
        set(d);
        return r;
      };
      const log = (d: Data, area: Area, text: string, ref?: { kind: 'lead' | 'wo' | 'product' | 'sale'; id: string }) => {
        d.activity.unshift({ id: uid('act'), at: nowIso(), area, text, ref });
        if (d.activity.length > 250) d.activity.length = 250;
      };
      const tl = (lead: Lead, kind: TimelineEntry['kind'], text: string) => lead.timeline.push({ id: uid('tl'), at: nowIso(), text, kind });
      const hist = (wo: WorkOrder, kind: HistoryEntry['kind'], text: string, by: string) => wo.history.push({ id: uid('h'), at: nowIso(), kind, text, by });
      const repName = (d: Data, id: string) => d.reps.find((r) => r.id === id)?.name ?? 'Unassigned';
      const techName = (d: Data, id: string) => d.technicians.find((t) => t.id === id)?.name ?? 'Unassigned';
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const actor = (d: Data, _wo?: WorkOrder) => currentUser(d).name;
      const isTech = (d: Data) => d.settings.role === 'Technician';
      /** A technician may only act on Work Orders in their own queue. */
      const notMine = (d: Data, wo: WorkOrder): Result | null => (isTech(d) && wo.technicianId !== currentUser(d).id ? fail(`${wo.id} is in another Technician’s queue.`) : null);
      const rank = (d: Data, p: string) => {
        const i = d.settings.priorities.findIndex((x) => x.id === p);
        return i < 0 ? 99 : i;
      };
      const closeSession = (wo: WorkOrder) => {
        const last = wo.sessions[wo.sessions.length - 1];
        if (last && !last.end) last.end = nowIso();
      };
      /** Insert a work order into its technician queue by priority, then due date. */
      const enqueue = (d: Data, wo: WorkOrder, front = false) => {
        const q = d.workOrders.filter((w) => w.id !== wo.id && w.technicianId === wo.technicianId && w.status === 'Queued').sort((a, b) => a.queueOrder - b.queueOrder);
        let pos = front ? 0 : q.findIndex((w) => rank(d, w.priority) > rank(d, wo.priority) || (rank(d, w.priority) === rank(d, wo.priority) && w.dueDate > wo.dueDate));
        if (pos < 0) pos = q.length;
        q.splice(pos, 0, wo);
        q.forEach((w, i) => (w.queueOrder = i + 1));
      };
      const applyStatus = (d: Data, wo: WorkOrder, status: RepairStatus, by: string, note = '') => {
        if (wo.status === status) return;
        if (wo.status === 'In Progress') closeSession(wo);
        if (wo.status === 'Picked Up') wo.pickedUpAt = null;
        wo.status = status;
        hist(wo, 'status', `Status set to ${status}${note ? ` — ${note}` : ''}`, by);
        if (status === 'Queued') enqueue(d, wo);
        if (status === 'Repair Complete' && !wo.completedAt) wo.completedAt = nowIso();
        if (status === 'Picked Up') {
          wo.pickedUpAt = nowIso();
          if (wo.locationId) {
            hist(wo, 'location', `Released from Warehouse Location ${wo.locationId} — picked up`, by);
            log(d, 'warehouse', `${wo.id} released from Warehouse Location ${wo.locationId}`, { kind: 'wo', id: wo.id });
            wo.locationId = null;
          }
        }
        log(d, 'workshop', `${wo.id} · ${wo.model} — ${status}`, { kind: 'wo', id: wo.id });
      };
      const startGuard = (d: Data, wo: WorkOrder): Result => {
        const q = queueFor(d.workOrders, wo.technicianId);
        const active = q.find((w) => w.status === 'In Progress');
        if (active && active.id !== wo.id) return fail(`${active.id} is still in progress. Complete it before starting another task.`);
        if (wo.status !== 'Queued') return fail('Only a queued Work Order can be started.');
        if (q[0]?.id !== wo.id) return fail(`${q[0]?.id} is next in the queue. Tasks must be done in order.`);
        return ok;
      };
      const begin = (d: Data, wo: WorkOrder, by: string) => {
        wo.status = 'In Progress';
        wo.queueOrder = 0;
        wo.sessions.push({ start: nowIso() });
        if (!wo.startedAt) wo.startedAt = nowIso();
        hist(wo, 'status', 'Status set to In Progress', by);
        hist(wo, 'work', wo.sessions.length > 1 ? 'Repair resumed' : 'Repair started', by);
        log(d, 'workshop', `${by} started repair on ${wo.id} · ${wo.model}`, { kind: 'wo', id: wo.id });
      };
      const findWO = (d: Data, id: string) => d.workOrders.find((w) => w.id === id);
      const findLead = (d: Data, id: string) => d.leads.find((l) => l.id === id);

      return {
        ...seed(),

        restoreSample: () => set((s) => ({ ...seed(), settings: { ...seed().settings, role: s.settings.role, actingRepId: s.settings.actingRepId, actingTechId: s.settings.actingTechId } })),
        // the product catalogue is configuration, like the team and the shelves, so it survives a reset
        clearRecords: () =>
          set((s) => ({ ...emptyData(), reps: s.reps, technicians: s.technicians, locations: s.locations.map((l) => ({ ...l })), products: s.products.map((p) => ({ ...p })), settings: s.settings })),

        /* ---------------- inventory ---------------- */
        addProduct: (input) =>
          mutate((d) => {
            if (d.settings.role !== 'Manager') return null;
            const p: Product = { ...input, id: uid('p'), active: true };
            d.products.unshift(p);
            if (p.stock > 0) d.stockMoves.unshift({ id: uid('mv'), at: nowIso(), productId: p.id, type: 'Received', qty: p.stock, note: 'Opening stock', by: actor(d) });
            log(d, 'inventory', `${p.name} added to the inventory`, { kind: 'product', id: p.id });
            return p;
          }),
        updateProduct: (id, patch) =>
          mutate((d) => {
            const p = d.products.find((x) => x.id === id);
            if (p && d.settings.role === 'Manager') Object.assign(p, patch);
          }),
        receiveStock: (id, qty, note) =>
          mutate((d) => {
            const p = d.products.find((x) => x.id === id);
            if (!p || qty <= 0 || d.settings.role !== 'Manager') return;
            p.stock += qty;
            d.stockMoves.unshift({ id: uid('mv'), at: nowIso(), productId: id, type: 'Received', qty, note: note || 'Stock received', by: actor(d) });
            log(d, 'inventory', `${qty} × ${p.name} received into stock (now ${p.stock})`, { kind: 'product', id });
          }),
        adjustStock: (id, newQty, reason) =>
          mutate((d) => {
            const p = d.products.find((x) => x.id === id);
            if (!p || d.settings.role !== 'Manager') return;
            const diff = Math.max(0, Math.round(newQty)) - p.stock;
            if (!diff) return;
            p.stock += diff;
            d.stockMoves.unshift({ id: uid('mv'), at: nowIso(), productId: id, type: 'Adjusted', qty: diff, note: reason || 'Stock count correction', by: actor(d) });
            log(d, 'inventory', `${p.name} stock adjusted to ${p.stock}`, { kind: 'product', id });
          }),
        recordSale: (input) =>
          mutate((d): SaleResult => {
            if (d.settings.role === 'Technician') return { ok: false, error: 'Technicians cannot record sales.' };
            const lines = input.items.filter((i) => i.qty > 0);
            if (!lines.length) return { ok: false, error: 'Add at least one product to the sale.' };
            for (const line of lines) {
              const p = d.products.find((x) => x.id === line.productId);
              if (!p) return { ok: false, error: 'One of the products no longer exists.' };
              if (p.stock < line.qty) return { ok: false, error: p.stock ? `Only ${p.stock} × ${p.name} left in stock.` : `${p.name} is out of stock.` };
            }
            d.saleCounter += 1;
            const at = nowIso();
            const seller = repName(d, input.repId);
            const sale: Sale = {
              id: `S-${d.saleCounter}`,
              at,
              customerName: input.customerName.trim() || 'Walk-in customer',
              customerPhone: input.customerPhone.trim() ? formatPhone(input.customerPhone) : '',
              items: lines.map((l) => {
                const p = d.products.find((x) => x.id === l.productId)!;
                return { productId: p.id, name: p.name, qty: l.qty, unitPrice: p.price };
              }),
              total: 0,
              repId: input.repId,
              leadId: input.leadId,
              payment: input.payment,
              note: input.note.trim(),
            };
            sale.total = sale.items.reduce((a, i) => a + i.qty * i.unitPrice, 0);
            sale.items.forEach((i) => {
              const p = d.products.find((x) => x.id === i.productId)!;
              p.stock -= i.qty;
              d.stockMoves.unshift({ id: uid('mv'), at, productId: p.id, type: 'Sold', qty: -i.qty, note: `Sale ${sale.id} to ${sale.customerName}`, by: seller, ref: { kind: 'sale', id: sale.id } });
              if (p.stock <= p.reorderLevel) log(d, 'inventory', `${p.name} is ${p.stock <= 0 ? 'out of stock' : `low on stock (${p.stock} left)`}`, { kind: 'product', id: p.id });
            });
            d.sales.unshift(sale);
            const lead = input.leadId ? findLead(d, input.leadId) : undefined;
            if (lead) tl(lead, 'system', `Sale ${sale.id} recorded — ${sale.items.map((i) => `${i.qty} × ${i.name}`).join(', ')} (${money(sale.total, d.settings)})`);
            log(d, 'inventory', `Sale ${sale.id} — ${sale.items.map((i) => `${i.qty} × ${i.name}`).join(', ')} to ${sale.customerName} (${money(sale.total, d.settings)})`, { kind: 'sale', id: sale.id });
            return { ok: true, sale };
          }),
        updateSettings: (p) => mutate((d) => void Object.assign(d.settings, p)),

        /* ---------------- referrals ---------------- */
        submitReferral: (input) =>
          mutate((d) => {
            let repId = input.repId;
            if (repId === 'round-robin' || !d.reps.some((r) => r.id === repId)) {
              const active = d.reps.filter((r) => r.active);
              const pool = active.length ? active : d.reps;
              repId = pool[d.rrIndex % pool.length].id;
              d.rrIndex += 1;
            }
            let eventId = input.eventId;
            if (!eventId) {
              const date = new Date(`${input.newEventDate}T20:00:00`);
              const ev = {
                id: uid('ev'),
                name: `Ritello dinner — ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`,
                date: date.toISOString(),
                location: 'To be confirmed',
                host: input.referrerName,
              };
              d.events.push(ev);
              eventId = ev.id;
            }
            const ev = d.events.find((e) => e.id === eventId)!;
            const rep = repName(d, repId);
            const at = nowIso();
            const submission: Submission = {
              id: uid('sub'),
              referrerName: input.referrerName.trim(),
              referrerPhone: formatPhone(input.referrerPhone),
              eventId,
              repId,
              consent: input.consent,
              createdAt: at,
              leadIds: [],
            };
            const leads = input.people.map((p) => {
              const lead: Lead = {
                id: uid('lead'),
                name: p.name.trim(),
                phone: formatPhone(p.phone),
                notes: p.notes.trim(),
                source: 'Referral',
                submissionId: submission.id,
                eventId,
                referrerName: submission.referrerName,
                referrerPhone: submission.referrerPhone,
                repId,
                stage: 'New Lead',
                createdAt: at,
                stageChangedAt: at,
                calls: [],
                meetings: [],
                nextFollowUp: null,
                giftStatus: 'Not qualified',
                giftNote: '',
                outcomeReason: '',
                timeline: [{ id: uid('tl'), at, text: `Lead created from referral by ${submission.referrerName} at ${ev.name} — assigned to ${rep}`, kind: 'system' }],
              };
              submission.leadIds.push(lead.id);
              return lead;
            });
            d.submissions.unshift(submission);
            d.leads.unshift(...leads);
            [...leads].reverse().forEach((l) => log(d, 'crm', `New Lead ${l.name} created and assigned to ${rep}`, { kind: 'lead', id: l.id }));
            log(d, 'referral', `${submission.referrerName} submitted ${leads.length} referral${leads.length > 1 ? 's' : ''} at ${ev.name}`, { kind: 'lead', id: leads[0].id });
            return { submission, leads, repName: rep };
          }),

        /* ---------------- leads ---------------- */
        setLeadStage: (id, stage, reason = '') =>
          mutate((d) => {
            const l = findLead(d, id);
            if (!l || l.stage === stage) return;
            const from = l.stage;
            l.stage = stage;
            l.stageChangedAt = nowIso();
            if (stage === 'Deal Won' || stage === 'Deal Lost') {
              l.outcomeReason = reason;
              l.nextFollowUp = null;
            }
            tl(l, 'stage', `Moved from ${from} to ${stage}${reason ? ` — ${reason}` : ''}`);
            log(d, 'crm', `${l.name} moved to ${stage}${stage === 'Deal Won' ? ' (purchased Ritello)' : ''}`, { kind: 'lead', id });
            if (stage === 'Deal Won' && d.settings.autoGiftOnWon && l.giftStatus === 'Not qualified') {
              l.giftStatus = 'Pending';
              l.giftNote = 'Set automatically by the demo rule when the deal was won. Review before approving.';
              tl(l, 'gift', `Referral gift for ${l.referrerName} set to Pending (demo rule: Deal Won)`);
              log(d, 'referral', `Referral gift for ${l.referrerName} is pending review (${l.name} purchased Ritello)`, { kind: 'lead', id });
            }
          }),
        logCall: (id, outcome, note) =>
          mutate((d) => {
            const l = findLead(d, id);
            if (!l) return;
            const rep = repName(d, l.repId);
            const first = l.calls.length === 0;
            l.calls.push({ id: uid('call'), at: nowIso(), outcome, note, by: rep });
            if (l.stage === 'New Lead') {
              l.stage = 'Contacted';
              l.stageChangedAt = nowIso();
              tl(l, 'call', `First call logged by ${rep} (${outcome}) — moved to Contacted`);
              log(d, 'crm', `${rep} logged the first call with ${l.name} — moved to Contacted`, { kind: 'lead', id });
            } else {
              tl(l, 'call', `${first ? 'First call' : 'Call'} logged by ${rep} — ${outcome}`);
              log(d, 'crm', `${rep} logged a call with ${l.name}`, { kind: 'lead', id });
            }
          }),
        scheduleMeeting: (id, at, kind, note) =>
          mutate((d) => {
            const l = findLead(d, id);
            if (!l) return;
            l.meetings.push({ id: uid('mt'), at, kind, status: 'Scheduled', note });
            l.nextFollowUp = at;
            const when = new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
            const moved = l.stage === 'New Lead' || l.stage === 'Contacted';
            if (moved) {
              l.stage = 'Meeting';
              l.stageChangedAt = nowIso();
            }
            tl(l, 'meeting', `${kind} scheduled for ${when}${moved ? ' — moved to Meeting' : ''}`);
            log(d, 'crm', `${kind} scheduled with ${l.name} for ${when}`, { kind: 'lead', id });
          }),
        completeMeeting: (id, meetingId, note) =>
          mutate((d) => {
            const l = findLead(d, id);
            const m = l?.meetings.find((x) => x.id === meetingId);
            if (!l || !m) return;
            m.status = 'Completed';
            if (note) m.note = note;
            if (l.nextFollowUp === m.at) l.nextFollowUp = null;
            tl(l, 'meeting', `${m.kind} recorded as completed${note ? ` — ${note}` : ''}`);
            log(d, 'crm', `${m.kind} with ${l.name} recorded`, { kind: 'lead', id });
          }),
        addLeadNote: (id, text) =>
          mutate((d) => {
            const l = findLead(d, id);
            if (l) tl(l, 'note', text);
          }),
        setFollowUp: (id, at) =>
          mutate((d) => {
            const l = findLead(d, id);
            if (!l) return;
            l.nextFollowUp = at;
            tl(l, 'system', at ? `Next follow-up set for ${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'Next follow-up cleared');
          }),
        setGift: (id, status, note) =>
          mutate((d) => {
            const l = findLead(d, id);
            if (!l) return;
            const changed = l.giftStatus !== status;
            l.giftStatus = status;
            l.giftNote = note;
            if (changed) {
              tl(l, 'gift', `Referral gift status set to ${status}${note ? ` — ${note}` : ''}`);
              log(d, 'referral', `Referral gift for ${l.referrerName} (${l.name}) set to ${status}`, { kind: 'lead', id });
            }
          }),
        assignLead: (id, repId) =>
          mutate((d) => {
            const l = findLead(d, id);
            if (!l || l.repId === repId) return;
            l.repId = repId;
            tl(l, 'assign', `Reassigned to ${repName(d, repId)}`);
            log(d, 'crm', `${l.name} reassigned to ${repName(d, repId)}`, { kind: 'lead', id });
          }),

        /* ---------------- people ---------------- */
        addRep: (name, phone) =>
          mutate((d) => {
            const colors = ['#ff6a3d', '#7aa7ff', '#5bd6a0', '#b79cff', '#f5c05a', '#54d1d6'];
            d.reps.push({ id: uid('rep'), name, phone: formatPhone(phone), color: colors[d.reps.length % colors.length], active: true });
          }),
        updateRep: (id, patch) =>
          mutate((d) => {
            const r = d.reps.find((x) => x.id === id);
            if (r) Object.assign(r, patch);
          }),
        removeRep: (id) =>
          mutate((d) => {
            if (d.leads.some((l) => l.repId === id)) return fail('This Sales Representative still has assigned leads. Reassign them or mark the profile inactive.');
            if (d.reps.length <= 1) return fail('Keep at least one Sales Representative.');
            d.reps = d.reps.filter((r) => r.id !== id);
            if (d.settings.defaultRepId === id) d.settings.defaultRepId = 'round-robin';
            return ok;
          }),
        updateTechnician: (id, patch) =>
          mutate((d) => {
            const t = d.technicians.find((x) => x.id === id);
            if (t) Object.assign(t, patch);
          }),

        /* ---------------- workshop ---------------- */
        receiveEquipment: (input) =>
          mutate((d) => {
            d.woCounter += 1;
            const at = nowIso();
            const due = new Date(Date.now() + d.settings.targetDays * DAY);
            due.setHours(18, 0, 0, 0);
            const by = actor(d);
            const free = input.locationId && !occupantOf(d.workOrders, input.locationId) ? input.locationId : null;
            const wo: WorkOrder = {
              id: `LBX-${d.woCounter}`,
              customerName: input.customerName.trim(),
              customerPhone: formatPhone(input.customerPhone),
              type: input.type,
              brand: input.brand.trim() || 'Ritello',
              model: input.model.trim(),
              serial: input.serial.trim(),
              receivedAt: at,
              dueDate: due.toISOString(),
              issue: input.issue.trim(),
              photos: input.photos,
              locationId: free,
              technicianId: input.technicianId,
              priority: input.priority,
              status: 'Received',
              techNotes: '',
              diagnosis: '',
              recommendedRepair: '',
              estimate: [],
              approvals: [],
              actualCost: null,
              partsUsed: '',
              repairOutcome: '',
              sessions: [],
              startedAt: null,
              completedAt: null,
              pickedUpAt: null,
              queueOrder: 0,
              history: [],
            };
            hist(wo, 'status', 'Status set to Received', by);
            hist(wo, 'technician', `Assigned to ${techName(d, wo.technicianId)} (${wo.type} technician)`, by);
            hist(wo, 'location', free ? `Placed in Warehouse Location ${free}` : 'No Warehouse Location assigned yet', by);
            d.workOrders.unshift(wo);
            if (free) log(d, 'warehouse', `${wo.id} placed in Warehouse Location ${free}`, { kind: 'wo', id: wo.id });
            log(d, 'workshop', `${wo.id} received — ${wo.type} · ${wo.model} from ${wo.customerName}`, { kind: 'wo', id: wo.id });
            return wo;
          }),
        setWOStatus: (id, status, note) =>
          mutate((d) => {
            const wo = findWO(d, id);
            if (!wo) return fail('Work Order not found.');
            if (isTech(d)) return fail('Technicians change a status by starting and completing their tasks in order.');
            if (status === 'In Progress') {
              const g = startGuard(d, wo);
              if (!g.ok) return g;
              begin(d, wo, actor(d, wo));
              return ok;
            }
            applyStatus(d, wo, status, actor(d, wo), note);
            return ok;
          }),
        saveAssessment: (id, a) =>
          mutate((d) => {
            const wo = findWO(d, id);
            if (!wo || isTech(d)) return;
            const by = actor(d, wo);
            const before = estimateTotal(wo);
            wo.diagnosis = a.diagnosis;
            wo.recommendedRepair = a.recommendedRepair;
            wo.techNotes = a.techNotes;
            wo.estimate = a.estimate;
            const total = estimateTotal(wo);
            if (total !== before) hist(wo, 'price', `Estimate ${before ? `changed from ${money(before, d.settings)} to` : 'set to'} ${money(total, d.settings)}`, by);
            if (wo.status === 'Received' || wo.status === 'Waiting for Assessment') applyStatus(d, wo, 'Assessment Complete', by);
            else hist(wo, 'note', 'Assessment updated', by);
          }),
        sendEstimate: (id, note) =>
          mutate((d) => {
            const wo = findWO(d, id);
            if (!wo || isTech(d)) return;
            wo.approvals.push({ id: uid('ap'), at: nowIso(), decision: 'Sent to customer', note, total: estimateTotal(wo) });
            hist(wo, 'approval', `Estimate of ${money(estimateTotal(wo), d.settings)} shared with the customer`, actor(d, wo));
            applyStatus(d, wo, 'Awaiting Customer Approval', actor(d, wo));
          }),
        recordDecision: (id, decision, note, enq) =>
          mutate((d) => {
            const wo = findWO(d, id);
            if (!wo || isTech(d)) return;
            const by = actor(d, wo);
            wo.approvals.push({ id: uid('ap'), at: nowIso(), decision, note, total: estimateTotal(wo) });
            hist(wo, 'approval', `Customer ${decision.toLowerCase()} the estimate of ${money(estimateTotal(wo), d.settings)}${note ? ` — ${note}` : ''}`, by);
            applyStatus(d, wo, decision, by);
            if (decision === 'Approved' && enq) applyStatus(d, wo, 'Queued', by, `added to ${techName(d, wo.technicianId)}'s queue`);
          }),
        startRepair: (id) =>
          mutate((d) => {
            const wo = findWO(d, id);
            if (!wo) return fail('Work Order not found.');
            const other = notMine(d, wo);
            if (other) return other;
            const g = startGuard(d, wo);
            if (!g.ok) return g;
            begin(d, wo, techName(d, wo.technicianId));
            return ok;
          }),
        pauseRepair: (id) =>
          mutate((d) => {
            const wo = findWO(d, id);
            if (!wo || wo.status !== 'In Progress') return fail('This Work Order is not in progress.');
            const other = notMine(d, wo);
            if (other) return other;
            const last = wo.sessions[wo.sessions.length - 1];
            if (!last || last.end) return fail('This repair is already paused.');
            closeSession(wo);
            hist(wo, 'work', 'Repair paused', techName(d, wo.technicianId));
            return ok;
          }),
        resumeRepair: (id) =>
          mutate((d) => {
            const wo = findWO(d, id);
            if (!wo || wo.status !== 'In Progress') return fail('This Work Order is not in progress.');
            const other = notMine(d, wo);
            if (other) return other;
            const last = wo.sessions[wo.sessions.length - 1];
            if (last && !last.end) return fail('This repair is already running.');
            wo.sessions.push({ start: nowIso() });
            hist(wo, 'work', 'Repair resumed', techName(d, wo.technicianId));
            return ok;
          }),
        completeRepair: (id, r) =>
          mutate((d) => {
            const wo = findWO(d, id);
            if (!wo || wo.status !== 'In Progress') return fail('Only a repair that is in progress can be completed.');
            const other = notMine(d, wo);
            if (other) return other;
            const by = techName(d, wo.technicianId);
            const parts = (r.parts ?? []).filter((x) => x.qty > 0);
            for (const part of parts) {
              const p = d.products.find((x) => x.id === part.productId);
              if (p && p.stock < part.qty) return fail(p.stock ? `Only ${p.stock} × ${p.name} left in stock.` : `${p.name} is out of stock.`);
            }
            parts.forEach((part) => {
              const p = d.products.find((x) => x.id === part.productId);
              if (!p) return;
              p.stock -= part.qty;
              d.stockMoves.unshift({ id: uid('mv'), at: nowIso(), productId: p.id, type: 'Used in repair', qty: -part.qty, note: `Used on ${wo.id}`, by, ref: { kind: 'wo', id: wo.id } });
              if (p.stock <= p.reorderLevel) log(d, 'inventory', `${p.name} is ${p.stock <= 0 ? 'out of stock' : `low on stock (${p.stock} left)`}`, { kind: 'product', id: p.id });
            });
            closeSession(wo);
            wo.repairOutcome = r.outcome;
            wo.partsUsed = r.partsUsed;
            wo.actualCost = r.actualCost;
            wo.completedAt = nowIso();
            hist(wo, 'work', `Repair completed — ${dur(workMs(wo))} of hands-on work`, by);
            const est = estimateTotal(wo);
            if (r.actualCost != null && r.actualCost !== est) hist(wo, 'price', `Actual cost recorded as ${money(r.actualCost, d.settings)} (estimate ${money(est, d.settings)})`, by);
            applyStatus(d, wo, 'Repair Complete', by);
            return ok;
          }),
        addTechNote: (id, text) =>
          mutate((d) => {
            const wo = findWO(d, id);
            if (!wo) return;
            wo.techNotes = wo.techNotes ? `${wo.techNotes}\n${text}` : text;
            hist(wo, 'note', `Note: ${text}`, actor(d, wo));
          }),
        reorderQueue: (id, dir) =>
          mutate((d) => {
            if (d.settings.role !== 'Manager') return fail('Only a manager can reorder the queue.');
            const wo = findWO(d, id);
            if (!wo || wo.status !== 'Queued') return fail('Only tasks that have not started can be reordered.');
            const q = d.workOrders.filter((w) => w.technicianId === wo.technicianId && w.status === 'Queued').sort((a, b) => a.queueOrder - b.queueOrder);
            const i = q.findIndex((w) => w.id === id);
            const j = i + dir;
            if (j < 0 || j >= q.length) return fail('This task is already at the edge of the queue.');
            [q[i], q[j]] = [q[j], q[i]];
            q.forEach((w, k) => (w.queueOrder = k + 1));
            hist(wo, 'override', `Queue position changed from ${i + 1} to ${j + 1} by manager`, MANAGER);
            log(d, 'workshop', `Manager reordered ${techName(d, wo.technicianId)}'s queue — ${wo.id} moved ${dir < 0 ? 'up' : 'down'}`, { kind: 'wo', id });
            return ok;
          }),
        overrideStart: (id) =>
          mutate((d) => {
            if (d.settings.role !== 'Manager') return fail('Only a manager can override the queue order.');
            const wo = findWO(d, id);
            if (!wo || wo.status !== 'Queued') return fail('Only a queued Work Order can be started by override.');
            const active = d.workOrders.find((w) => w.technicianId === wo.technicianId && w.status === 'In Progress');
            if (active) {
              closeSession(active);
              active.status = 'Queued';
              hist(active, 'override', `Paused and returned to the queue — manager override in favour of ${wo.id}`, MANAGER);
            }
            enqueue(d, wo, true);
            if (active) {
              // the interrupted task goes straight back behind the override task
              const q = d.workOrders.filter((w) => w.technicianId === wo.technicianId && w.status === 'Queued' && w.id !== active.id).sort((a, b) => a.queueOrder - b.queueOrder);
              q.splice(1, 0, active);
              q.forEach((w, k) => (w.queueOrder = k + 1));
            }
            hist(wo, 'override', 'Manager override — started ahead of the queue order', MANAGER);
            log(d, 'workshop', `Manager override: ${wo.id} started ahead of ${techName(d, wo.technicianId)}'s queue order`, { kind: 'wo', id });
            begin(d, wo, techName(d, wo.technicianId));
            return ok;
          }),
        assignTechnician: (id, techId) =>
          mutate((d) => {
            const wo = findWO(d, id);
            if (!wo || wo.technicianId === techId) return ok;
            if (d.settings.role !== 'Manager') return fail('Only a manager can change the assigned Technician.');
            if (wo.status === 'In Progress') return fail('Complete or return the active repair before changing the Technician.');
            wo.technicianId = techId;
            hist(wo, 'technician', `Reassigned to ${techName(d, techId)}`, MANAGER);
            if (wo.status === 'Queued') enqueue(d, wo);
            log(d, 'workshop', `${wo.id} reassigned to ${techName(d, techId)}`, { kind: 'wo', id });
            return ok;
          }),
        setPriority: (id, priority) =>
          mutate((d) => {
            const wo = findWO(d, id);
            if (!wo || wo.priority === priority) return;
            wo.priority = priority;
            const label = d.settings.priorities.find((p) => p.id === priority)?.label ?? priority;
            hist(wo, 'note', `Priority set to ${label}`, actor(d));
            if (wo.status === 'Queued') enqueue(d, wo);
          }),
        setDueDate: (id, iso) =>
          mutate((d) => {
            const wo = findWO(d, id);
            if (!wo) return;
            wo.dueDate = iso;
            hist(wo, 'note', `Due date set to ${new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`, actor(d));
          }),

        /* ---------------- warehouse ---------------- */
        moveEquipment: (id, locationId) =>
          mutate((d) => {
            const wo = findWO(d, id);
            if (!wo) return fail('Work Order not found.');
            if (isTech(d)) return fail('Technicians can view the warehouse. Ask a manager to move equipment.');
            if (wo.locationId === locationId) return fail('The equipment is already in that Warehouse Location.');
            if (locationId) {
              const loc = d.locations.find((l) => l.id === locationId);
              if (!loc) return fail('That Warehouse Location does not exist.');
              if (loc.state === 'blocked') return fail(`${locationId} is blocked and cannot hold equipment.`);
              const occ = occupantOf(d.workOrders, locationId);
              if (occ) return fail(`${locationId} is already occupied by ${occ.id}.`);
              if (loc.state === 'reserved') {
                loc.state = 'available';
                loc.note = '';
              }
            }
            const from = wo.locationId;
            wo.locationId = locationId;
            const text = locationId ? (from ? `Moved from Warehouse Location ${from} to ${locationId}` : `Placed in Warehouse Location ${locationId}`) : `Removed from Warehouse Location ${from} — now unassigned`;
            hist(wo, 'location', text, actor(d));
            log(d, 'warehouse', `${wo.id} — ${text.charAt(0).toLowerCase()}${text.slice(1)}`, { kind: 'wo', id });
            return ok;
          }),
        setLocationState: (id, state, note) =>
          mutate((d) => {
            const loc = d.locations.find((l) => l.id === id);
            if (!loc) return;
            loc.state = state;
            loc.note = note;
            log(d, 'warehouse', `Warehouse Location ${id} marked ${state}`);
          }),
        addLocation: (code) =>
          mutate((d) => {
            const c = code.trim().toUpperCase();
            if (!/^[A-Z]{1,2}\d{1,2}$/.test(c)) return fail('Use a code like A6 or D1 — a rack letter followed by a shelf number.');
            if (d.locations.some((l) => l.id === c)) return fail(`${c} already exists.`);
            d.locations.push({ id: c, rack: c.replace(/\d+/g, ''), state: 'available', note: '' });
            d.locations.sort((a, b) => a.rack.localeCompare(b.rack) || parseInt(a.id.replace(/\D/g, '')) - parseInt(b.id.replace(/\D/g, '')));
            return ok;
          }),
        removeLocation: (code) =>
          mutate((d) => {
            const occ = occupantOf(d.workOrders, code);
            if (occ) return fail(`${code} holds ${occ.id}. Move the equipment first.`);
            d.locations = d.locations.filter((l) => l.id !== code);
            return ok;
          }),
      };
    },
    {
      name: 'librex-operations-demo-v2',
      // Version 1 corrects the product spelling in saved data (see renameBrand above).
      version: 1,
      migrate: (persisted) => renameBrand(persisted) as Store,
      partialize: (s) => Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) as unknown as Store,
    },
  ),
);

/* ---------- small selectors used across pages ---------- */
export const useSettings = () => useStore((s) => s.settings);
export function useMe(): Me {
  const settings = useStore((s) => s.settings);
  const reps = useStore((s) => s.reps);
  const technicians = useStore((s) => s.technicians);
  return useMemo(() => currentUser({ settings, reps, technicians }), [settings, reps, technicians]);
}
export const getRep = (reps: SalesRep[], id: string) => reps.find((r) => r.id === id);
export const getTech = (techs: Technician[], id: string) => techs.find((t) => t.id === id);
export const priorityLabel = (s: Settings, id: string) => s.priorities.find((p) => p.id === id)?.label ?? id;
