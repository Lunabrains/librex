import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Camera, Check, CheckCircle2, ClipboardCheck, Eye, HardHat, Info, MapPin, MessageSquarePlus, Minus, PackageCheck, Plus, Send, ThumbsDown, ThumbsUp, Trash2, X } from 'lucide-react';
import { REPAIR_STATUSES, cx, dateInput, dur, equip, estimateTotal, fmtDate, fmtDateTime, isOverdue, isRunning, money, uid, useNow, workMs, workshopMs, type Tone } from '../lib';
import { getTech, useMe, useStore } from '../store';
import type { LineItem, RepairStatus, WorkOrder } from '../types';
import { Barcode, Btn, Drawer, Field, Modal, PriorityBadge, QR, StatusBadge, Tabs, Timeline, confirmDialog, notify, toast } from '../ui';
import MoveDialog from './MoveDialog';

const STEPS = ['Received', 'Assessment', 'Estimate', 'Customer decision', 'Queue', 'Repair', 'Pickup'];
const progress: Record<RepairStatus, number> = {
  Received: 1,
  'Waiting for Assessment': 1,
  'Assessment Complete': 2,
  'Awaiting Customer Approval': 3,
  Approved: 4,
  Rejected: 4,
  Queued: 5,
  'In Progress': 5,
  'Repair Complete': 6,
  'Ready for Pickup': 6,
  'Picked Up': 7,
};

export function Tracker({ wo }: { wo: WorkOrder }) {
  const done = progress[wo.status];
  const rejected = wo.status === 'Rejected' || (wo.approvals.some((a) => a.decision === 'Rejected') && !wo.approvals.some((a) => a.decision === 'Approved'));
  return (
    <div className="tracker" aria-label={`Progress: ${wo.status}`}>
      <div className="tracker-bar">
        <span style={{ width: `${(Math.min(done, STEPS.length) / STEPS.length) * 100}%` }} />
      </div>
      <ol>
        {STEPS.map((s, i) => {
          const skipped = rejected && (i === 4 || i === 5);
          return (
            <li key={s} className={cx(i < done && !skipped && 'done', i === done && 'now', skipped && 'skipped', rejected && i === 3 && 'bad')}>
              <i>{i < done && !skipped ? <Check size={12} /> : i + 1}</i>
              <span>{rejected && i === 3 ? 'Rejected' : s}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ---------- customer decision ---------- */
function DecisionModal({ wo, decision, onClose }: { wo: WorkOrder; decision: 'Approved' | 'Rejected'; onClose: () => void }) {
  const { recordDecision, settings, technicians } = useStore();
  const [note, setNote] = useState('');
  const [enqueue, setEnqueue] = useState(true);
  const tech = getTech(technicians, wo.technicianId);
  const ok = decision === 'Approved';
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      eyebrow={`${wo.id} · estimate ${money(estimateTotal(wo), settings)}`}
      title={ok ? 'Record customer approval' : 'Record customer rejection'}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn
            variant={ok ? 'primary' : 'danger'}
            icon={ok ? <ThumbsUp size={16} /> : <ThumbsDown size={16} />}
            onClick={() => {
              recordDecision(wo.id, decision, note.trim(), enqueue);
              toast(ok ? (enqueue ? `Approved — ${wo.id} added to ${tech?.name}'s queue` : `${wo.id} approved`) : `${wo.id} rejected by the customer`);
              onClose();
            }}
          >
            Save {ok ? 'approval' : 'rejection'}
          </Btn>
        </>
      }
    >
      <Field label="Notes" hint={`Recorded with today’s date (${fmtDate(new Date().toISOString())}).`}>
        <textarea className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={ok ? 'e.g. Approved by phone, wants it by Friday' : 'e.g. Prefers to replace the unit'} autoFocus />
      </Field>
      {ok ? (
        <label className="check">
          <input type="checkbox" checked={enqueue} onChange={(e) => setEnqueue(e.target.checked)} />
          <span>Add to {tech?.name ?? 'the technician'}’s queue right away (by priority and due date)</span>
        </label>
      ) : (
        <p className="info-line">
          <Info size={15} /> After a rejection, a manager can mark the item for return / pickup.
        </p>
      )}
    </Modal>
  );
}

/* ---------- completion details (also used by the Technician portal) ---------- */
export function CompleteRepairModal({ woId, onClose }: { woId: string | null; onClose: () => void }) {
  const { workOrders, products, completeRepair, settings } = useStore();
  const wo = workOrders.find((w) => w.id === woId);
  const [outcome, setOutcome] = useState('');
  const [used, setUsed] = useState<Record<string, number>>({});
  const [extra, setExtra] = useState('');
  const [cost, setCost] = useState('');
  const spare = products.filter((p) => p.active && p.category === 'Spare part');
  useEffect(() => {
    if (!wo) return;
    setOutcome('Repaired and tested — working normally.');
    // pre-select the spare parts named in the estimate, when they are in stock
    const pre: Record<string, number> = {};
    const other: string[] = [];
    wo.estimate
      .filter((l) => l.kind === 'Parts')
      .forEach((l) => {
        const match = spare.find((p) => p.name.toLowerCase() === l.description.trim().toLowerCase());
        if (match && match.stock > 0) pre[match.id] = 1;
        else if (l.description.trim()) other.push(l.description.trim());
      });
    setUsed(pre);
    setExtra(other.join(', '));
    setCost(String(estimateTotal(wo)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [woId]);
  if (!wo) return null;
  const est = estimateTotal(wo);
  const actual = cost.trim() === '' ? null : Number(cost);
  const bad = actual != null && (isNaN(actual) || actual < 0);
  const taken = spare.filter((p) => (used[p.id] ?? 0) > 0).map((p) => ({ productId: p.id, qty: used[p.id], name: p.name }));
  const parts = [...taken.map((t) => `${t.qty} × ${t.name}`), extra.trim()].filter(Boolean).join(', ');
  const setQty = (id: string, qty: number) => setUsed((u) => ({ ...u, [id]: Math.max(0, qty) }));
  return (
    <Modal
      open
      onClose={onClose}
      eyebrow={`${wo.id} · ${wo.model}`}
      title="Complete repair"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            Not yet
          </Btn>
          <Btn
            variant="primary"
            size="lg"
            icon={<CheckCircle2 size={18} />}
            disabled={bad || !outcome.trim()}
            onClick={() => {
              if (notify(completeRepair(wo.id, { outcome: outcome.trim(), partsUsed: parts, actualCost: actual, parts: taken }), `${wo.id} completed — the next task is unlocked`)) onClose();
            }}
          >
            Complete Repair
          </Btn>
        </>
      }
    >
      <p className="muted">
        Hands-on time so far: <b>{dur(workMs(wo))}</b>. Completing stops the timer and records the timestamp.
      </p>
      <Field label="Repair outcome / notes">
        <textarea className="input" rows={3} value={outcome} onChange={(e) => setOutcome(e.target.value)} />
      </Field>
      {spare.length > 0 && (
        <div className="field">
          <span className="field-label">Spare parts taken from stock</span>
          <div className="parts-pick">
            {spare.map((p) => {
              const qty = used[p.id] ?? 0;
              return (
                <div key={p.id} className={cx('part-row', qty > 0 && 'on')}>
                  <span className="grow">
                    <b>{p.name}</b>
                    <small>{p.stock <= 0 ? 'Out of stock' : `${p.stock} in stock · shelf ${p.shelf}`}</small>
                  </span>
                  <span className="stepper">
                    <button type="button" onClick={() => setQty(p.id, qty - 1)} disabled={qty <= 0} aria-label={`One fewer ${p.name}`}>
                      <Minus size={14} />
                    </button>
                    <b>{qty}</b>
                    <button type="button" onClick={() => setQty(p.id, qty + 1)} disabled={qty >= p.stock} aria-label={`One more ${p.name}`}>
                      <Plus size={14} />
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
          <span className="field-hint">Parts picked here are deducted from the inventory when the repair is completed.</span>
        </div>
      )}
      <Field label="Other parts used (not in the inventory)">
        <input className="input" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="e.g. Power cord" />
      </Field>
      <Field label="Actual cost (USD)" error={bad ? 'Enter a valid amount.' : ''} hint={`Estimate was ${money(est, settings)}${actual != null && !bad && actual !== est ? ` · difference ${money(actual - est, settings)}` : ''}`}>
        <input className="input" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} />
      </Field>
    </Modal>
  );
}

const histTone: Record<string, Tone> = { status: 'accent', technician: 'violet', price: 'amber', location: 'pink', work: 'green', note: 'neutral', approval: 'blue', override: 'red' };

export default function WorkOrderDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const wo = useStore((s) => s.workOrders.find((w) => w.id === id));
  const { technicians, settings, setWOStatus, saveAssessment, sendEstimate, assignTechnician, setPriority, setDueDate, addTechNote } = useStore();
  const nav = useNavigate();
  const me = useMe();
  /** A technician can look at a Work Order but changes it only through their task list. */
  const readOnly = me.role === 'Technician';
  const now = useNow(wo && isRunning(wo) ? 1000 : 30_000);
  const [tab, setTab] = useState<'summary' | 'assessment' | 'repair' | 'history'>('summary');
  const [decision, setDecision] = useState<'Approved' | 'Rejected' | null>(null);
  const [moving, setMoving] = useState(false);
  const [histFilter, setHistFilter] = useState('all');
  const [note, setNote] = useState('');
  const [draft, setDraft] = useState({ diagnosis: '', recommendedRepair: '', techNotes: '', estimate: [] as LineItem[] });
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setTab('summary');
    setDecision(null);
    setMoving(false);
    setHistFilter('all');
    setNote('');
  }, [id]);
  const savedKey = wo ? JSON.stringify([wo.estimate, wo.diagnosis, wo.recommendedRepair, wo.techNotes]) : '';
  useEffect(() => {
    if (wo) setDraft({ diagnosis: wo.diagnosis, recommendedRepair: wo.recommendedRepair, techNotes: wo.techNotes, estimate: wo.estimate.map((l) => ({ ...l })) });
    setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, savedKey]);

  if (!id || !wo) return <Drawer open={false} onClose={onClose} title="" children={null} />;

  const tech = getTech(technicians, wo.technicianId);
  const isManager = settings.role === 'Manager';
  const total = estimateTotal(wo);
  const draftTotal = draft.estimate.reduce((a, l) => a + (Number(l.amount) || 0), 0);
  const patchDraft = (p: Partial<typeof draft>) => {
    setDraft((d) => ({ ...d, ...p }));
    setDirty(true);
  };
  const patchLine = (lid: string, p: Partial<LineItem>) => patchDraft({ estimate: draft.estimate.map((l) => (l.id === lid ? { ...l, ...p } : l)) });
  const status = (s: RepairStatus, msg?: string) => notify(setWOStatus(wo.id, s), msg ?? `${wo.id} set to ${s}`);

  const save = () => {
    saveAssessment(wo.id, { ...draft, estimate: draft.estimate.filter((l) => l.description.trim() || l.amount).map((l) => ({ ...l, amount: Number(l.amount) || 0 })) });
    toast('Assessment and estimate saved');
  };

  /* the single most useful next step for the current status */
  let next: ReactNode = null;
  switch (wo.status) {
    case 'Received':
      next = (
        <Btn variant="primary" icon={<ArrowRight size={16} />} onClick={() => status('Waiting for Assessment', `${wo.id} is waiting for assessment`)}>
          Send to assessment
        </Btn>
      );
      break;
    case 'Waiting for Assessment':
      next = (
        <Btn variant="primary" icon={<ClipboardCheck size={16} />} onClick={() => setTab('assessment')}>
          Record assessment
        </Btn>
      );
      break;
    case 'Assessment Complete':
      next = (
        <Btn
          variant="primary"
          icon={<Send size={16} />}
          disabled={total <= 0}
          onClick={() => {
            sendEstimate(wo.id, 'Estimate shared with the customer.');
            toast(`Estimate recorded as shared with ${wo.customerName} (demo — no message is sent)`);
          }}
        >
          Share estimate with customer
        </Btn>
      );
      break;
    case 'Awaiting Customer Approval':
      next = (
        <>
          <Btn variant="primary" icon={<ThumbsUp size={16} />} onClick={() => setDecision('Approved')}>
            Customer approved
          </Btn>
          <Btn variant="danger" icon={<ThumbsDown size={16} />} onClick={() => setDecision('Rejected')}>
            Customer rejected
          </Btn>
        </>
      );
      break;
    case 'Approved':
      next = (
        <Btn variant="primary" icon={<HardHat size={16} />} onClick={() => status('Queued', `${wo.id} added to ${tech?.name}'s queue`)}>
          Add to technician queue
        </Btn>
      );
      break;
    case 'Rejected':
      next = (
        <Btn variant="primary" icon={<PackageCheck size={16} />} onClick={() => status('Ready for Pickup', `${wo.id} marked for return / pickup`)}>
          Mark for return / pickup
        </Btn>
      );
      break;
    case 'Queued':
    case 'In Progress':
      next = (
        <Btn
          variant="primary"
          icon={<HardHat size={16} />}
          onClick={() => {
            onClose();
            nav(`/technicians?tech=${wo.technicianId}`);
          }}
        >
          Open in Technician portal
        </Btn>
      );
      break;
    case 'Repair Complete':
      next = (
        <Btn variant="primary" icon={<PackageCheck size={16} />} onClick={() => status('Ready for Pickup', `${wo.id} is ready for pickup`)}>
          Mark ready for pickup
        </Btn>
      );
      break;
    case 'Ready for Pickup':
      next = (
        <Btn
          variant="primary"
          icon={<PackageCheck size={16} />}
          onClick={async () => {
            if (await confirmDialog({ title: `Hand ${wo.id} back to the customer?`, body: `This marks the Work Order as Picked Up${wo.locationId ? ` and frees Warehouse Location ${wo.locationId}` : ''}.`, confirmLabel: 'Mark picked up' })) status('Picked Up', `${wo.id} picked up`);
          }}
        >
          Mark picked up
        </Btn>
      );
      break;
  }

  if (readOnly) {
    const mine = wo.technicianId === me.id && (wo.status === 'Queued' || wo.status === 'In Progress');
    next = mine ? (
      <Btn
        variant="primary"
        icon={<HardHat size={16} />}
        onClick={() => {
          onClose();
          nav('/technicians');
        }}
      >
        Open in my tasks
      </Btn>
    ) : (
      <span className="pill-mini tone-neutral">
        <Eye size={12} /> View only
      </span>
    );
  }

  const history = [...wo.history].reverse().filter((h) => histFilter === 'all' || h.kind === histFilter || (histFilter === 'status' && (h.kind === 'work' || h.kind === 'approval' || h.kind === 'override')));

  return (
    <Drawer
      open
      wide
      onClose={onClose}
      eyebrow={
        <>
          Work Order · {wo.type} · received {fmtDate(wo.receivedAt)}
        </>
      }
      title={
        <span className="mono">
          {wo.id} <span className="title-sub">{equip(wo)}</span>
        </span>
      }
      headExtra={<StatusBadge status={wo.status} />}
    >
      <Tracker wo={wo} />
      <div className="next-bar">
        <div>
          <span className="eyebrow">Next step</span>
          <b>{wo.status === 'Picked Up' ? 'Closed — returned to the customer' : wo.status === 'In Progress' ? 'Repair underway in the Technician portal' : wo.status === 'Queued' ? `Waiting in ${tech?.name}'s queue` : nextHint[wo.status]}</b>
        </div>
        <div className="row gap-sm wrap">{next}</div>
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'summary', label: 'Summary' },
          { id: 'assessment', label: 'Assessment & estimate' },
          { id: 'repair', label: 'Repair' },
          { id: 'history', label: 'History', count: wo.history.length },
        ]}
      />

      {tab === 'summary' && (
        <div className="stack">
          <div className="wo-top">
            <div className="label-card">
              <QR value={wo.id} size={84} />
              <div className="grow">
                <span className="eyebrow">Librex Work Order</span>
                <b className="label-id mono">{wo.id}</b>
                <Barcode value={wo.id} height={38} />
              </div>
            </div>
            <div className="detail-grid tight">
              <div className="detail">
                <span className="eyebrow">Customer</span>
                <b>{wo.customerName}</b>
                <small className="mono">{wo.customerPhone}</small>
              </div>
              <div className="detail">
                <span className="eyebrow">Equipment</span>
                <b>
                  {wo.type} · {equip(wo)}
                </b>
                <small className="mono">{wo.serial || 'No serial recorded'}</small>
              </div>
            </div>
          </div>

          <div className="detail-grid">
            <div className="detail">
              <span className="eyebrow">Warehouse Location</span>
              <div className="row gap-sm wrap">
                <b className={cx('loc-pill', !wo.locationId && 'none')}>
                  <MapPin size={14} />
                  {wo.locationId ?? (wo.status === 'Picked Up' ? 'Released' : 'Unassigned')}
                </b>
                {wo.status !== 'Picked Up' && (
                  <>
                    {!readOnly && (
                      <Btn size="sm" onClick={() => setMoving(true)}>
                        Move
                      </Btn>
                    )}
                    {wo.locationId && (
                      <Btn
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          onClose();
                          nav(`/warehouse?q=${wo.id}`);
                        }}
                      >
                        Find on map
                      </Btn>
                    )}
                  </>
                )}
              </div>
            </div>
            <div className="detail">
              <span className="eyebrow">Assigned Technician</span>
              <select className="input input-sm" value={wo.technicianId} disabled={!isManager} onChange={(e) => notify(assignTechnician(wo.id, e.target.value), 'Technician changed')} aria-label="Assigned Technician">
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.equipmentType})
                  </option>
                ))}
              </select>
              {!isManager && <small>Only a manager can change this.</small>}
            </div>
            <div className="detail">
              <span className="eyebrow">Priority</span>
              <div className="row gap-sm">
                <PriorityBadge id={wo.priority} />
                <select className="input input-sm" value={wo.priority} onChange={(e) => setPriority(wo.id, e.target.value)} aria-label="Priority" disabled={readOnly}>
                  {settings.priorities.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="detail">
              <span className="eyebrow">Due date</span>
              <input className="input input-sm" type="date" value={dateInput(wo.dueDate)} onChange={(e) => e.target.value && setDueDate(wo.id, new Date(`${e.target.value}T18:00:00`).toISOString())} aria-label="Due date" disabled={readOnly} />
              {isOverdue(wo) && <small className="text-red">Overdue</small>}
            </div>
            <div className="detail">
              <span className="eyebrow">{readOnly ? 'Repair status' : 'Repair status · editable for the demo'}</span>
              <select className="input input-sm" value={wo.status} onChange={(e) => status(e.target.value as RepairStatus)} aria-label="Repair status" disabled={readOnly}>
                {REPAIR_STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="detail">
              <span className="eyebrow">Time at the workshop</span>
              <b>{dur(workshopMs(wo, now))}</b>
              <small>Hands-on work: {dur(workMs(wo, now))}</small>
            </div>
          </div>

          <div className="detail-grid">
            <div className="detail span-2">
              <span className="eyebrow">Reported problem</span>
              <p>{wo.issue}</p>
            </div>
            <div className="detail span-2">
              <span className="eyebrow">Photos / attachments</span>
              <div className="photos">
                {wo.photos.length === 0 && <small>No photos attached at intake.</small>}
                {wo.photos.map((p) => (
                  <div className="photo" key={p}>
                    <Camera size={18} />
                    <small>{p}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="money-row">
            <div>
              <span className="eyebrow">Estimated repair cost</span>
              <b>{total ? money(total, settings) : 'Not estimated yet'}</b>
            </div>
            <div>
              <span className="eyebrow">Customer decision</span>
              <b>{wo.approvals.filter((a) => a.decision !== 'Sent to customer').slice(-1)[0]?.decision ?? (wo.approvals.length ? 'Awaiting reply' : '—')}</b>
            </div>
            <div>
              <span className="eyebrow">Actual repair cost</span>
              <b>{wo.actualCost != null ? money(wo.actualCost, settings) : '—'}</b>
            </div>
          </div>
        </div>
      )}

      {tab === 'assessment' && (
        <fieldset className="stack plain" disabled={readOnly}>
          {readOnly && (
            <p className="info-line">
              <Eye size={15} /> View only. The assessment, estimate and customer decision are recorded by the manager.
            </p>
          )}
          <div className="grid-2">
            <Field label="Diagnosis">
              <textarea className="input" rows={3} value={draft.diagnosis} onChange={(e) => patchDraft({ diagnosis: e.target.value })} placeholder="What did the technician find?" />
            </Field>
            <Field label="Recommended repair">
              <textarea className="input" rows={3} value={draft.recommendedRepair} onChange={(e) => patchDraft({ recommendedRepair: e.target.value })} placeholder="What needs to be done?" />
            </Field>
          </div>
          <Field label="Technician notes">
            <textarea className="input" rows={2} value={draft.techNotes} onChange={(e) => patchDraft({ techNotes: e.target.value })} placeholder="Internal notes" />
          </Field>

          <div className="estimate">
            <div className="row between">
              <h4 className="sub">Estimate line items</h4>
              <div className="row gap-sm wrap" hidden={readOnly}>
                {(['Parts', 'Labor', 'Other'] as const).map((k) => (
                  <Btn key={k} size="sm" icon={<Plus size={14} />} onClick={() => patchDraft({ estimate: [...draft.estimate, { id: uid('li'), kind: k, description: '', amount: 0 }] })}>
                    {k}
                  </Btn>
                ))}
              </div>
            </div>
            {draft.estimate.length === 0 && <p className="muted small">No line items yet. Add parts, labor or other costs to build the estimate.</p>}
            {draft.estimate.map((l) => (
              <div className="line" key={l.id}>
                <select className="input input-sm" value={l.kind} onChange={(e) => patchLine(l.id, { kind: e.target.value as LineItem['kind'] })} aria-label="Line type">
                  <option>Parts</option>
                  <option>Labor</option>
                  <option>Other</option>
                </select>
                <input className="input input-sm" value={l.description} onChange={(e) => patchLine(l.id, { description: e.target.value })} placeholder="Description" aria-label="Description" />
                <div className="amount">
                  <span>$</span>
                  <input className="input input-sm" inputMode="decimal" value={l.amount || ''} onChange={(e) => patchLine(l.id, { amount: Number(e.target.value.replace(/[^\d.]/g, '')) || 0 })} placeholder="0" aria-label="Amount in USD" />
                </div>
                <Btn variant="ghost" size="sm" icon={<Trash2 size={15} />} aria-label="Remove line" onClick={() => patchDraft({ estimate: draft.estimate.filter((x) => x.id !== l.id) })} />
              </div>
            ))}
            <div className="estimate-total">
              <span>
                Parts {money(draft.estimate.filter((l) => l.kind === 'Parts').reduce((a, l) => a + (Number(l.amount) || 0), 0), settings)} · Labor {money(draft.estimate.filter((l) => l.kind === 'Labor').reduce((a, l) => a + (Number(l.amount) || 0), 0), settings)} · Other{' '}
                {money(draft.estimate.filter((l) => l.kind === 'Other').reduce((a, l) => a + (Number(l.amount) || 0), 0), settings)}
              </span>
              <b>Estimated total {money(draftTotal, settings)}</b>
            </div>
            <div className="row right gap-sm" hidden={readOnly}>
              {dirty && <span className="small muted">Unsaved changes</span>}
              <Btn variant="primary" icon={<Check size={16} />} disabled={!dirty && !['Received', 'Waiting for Assessment'].includes(wo.status)} onClick={save}>
                {['Received', 'Waiting for Assessment'].includes(wo.status) ? 'Save and complete assessment' : 'Save assessment'}
              </Btn>
            </div>
          </div>

          <div>
            <h4 className="sub">Customer approval history</h4>
            {wo.approvals.length === 0 && <p className="muted small">The estimate has not been shared with the customer yet.</p>}
            {[...wo.approvals].reverse().map((a) => (
              <div className="list-row" key={a.id}>
                {a.decision === 'Approved' ? <ThumbsUp size={16} /> : a.decision === 'Rejected' ? <X size={16} /> : <Send size={16} />}
                <div className="grow">
                  <b>
                    {a.decision} · {money(a.total, settings)}
                  </b>
                  <small>
                    {fmtDateTime(a.at)}
                    {a.note ? ` — ${a.note}` : ''}
                  </small>
                </div>
              </div>
            ))}
            {wo.status === 'Awaiting Customer Approval' && !readOnly && (
              <div className="row gap-sm wrap" style={{ marginTop: 12 }}>
                <Btn variant="primary" icon={<ThumbsUp size={16} />} onClick={() => setDecision('Approved')}>
                  Customer approved
                </Btn>
                <Btn variant="danger" icon={<ThumbsDown size={16} />} onClick={() => setDecision('Rejected')}>
                  Customer rejected
                </Btn>
              </div>
            )}
          </div>
        </fieldset>
      )}

      {tab === 'repair' && (
        <div className="stack">
          <div className="money-row">
            <div>
              <span className="eyebrow">Hands-on work time</span>
              <b>{dur(workMs(wo, now))}</b>
            </div>
            <div>
              <span className="eyebrow">Total time at workshop</span>
              <b>{dur(workshopMs(wo, now))}</b>
            </div>
            <div>
              <span className="eyebrow">Actual cost</span>
              <b>{wo.actualCost != null ? money(wo.actualCost, settings) : '—'}</b>
              {wo.actualCost != null && wo.actualCost !== total && <small>Estimate {money(total, settings)}</small>}
            </div>
          </div>
          <div>
            <h4 className="sub">Work timestamps</h4>
            {wo.sessions.length === 0 && <p className="muted small">Repair has not started. The Technician starts it from the portal when it reaches the top of the queue.</p>}
            {wo.sessions.map((s, i) => (
              <div className="list-row" key={i}>
                <HardHat size={16} />
                <div className="grow">
                  <b>
                    {i === 0 ? 'Started' : 'Resumed'} {fmtDateTime(s.start)}
                  </b>
                  <small>{s.end ? `${i === wo.sessions.length - 1 && wo.completedAt ? 'Completed' : 'Paused'} ${fmtDateTime(s.end)} · ${dur(new Date(s.end).getTime() - new Date(s.start).getTime())}` : `Running · ${dur(now - new Date(s.start).getTime())}`}</small>
                </div>
              </div>
            ))}
          </div>
          <div className="detail-grid">
            <div className="detail span-2">
              <span className="eyebrow">Repair outcome</span>
              <p>{wo.repairOutcome || '—'}</p>
            </div>
            <div className="detail span-2">
              <span className="eyebrow">Parts used</span>
              <p>{wo.partsUsed || '—'}</p>
            </div>
            <div className="detail span-4">
              <span className="eyebrow">Technician notes</span>
              <p className="pre">{wo.techNotes || '—'}</p>
            </div>
          </div>
          <div className="note-add" hidden={readOnly && wo.technicianId !== me.id}>
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a technician note…" />
            <Btn icon={<MessageSquarePlus size={16} />} disabled={!note.trim()} onClick={() => (addTechNote(wo.id, note.trim()), setNote(''), toast('Note added'))}>
              Add note
            </Btn>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="stack">
          <div className="row gap-sm wrap">
            {[
              ['all', 'Everything'],
              ['status', 'Status & work'],
              ['technician', 'Technician'],
              ['price', 'Price'],
              ['location', 'Location'],
            ].map(([k, label]) => (
              <button key={k} type="button" className={cx('chip', histFilter === k && 'on')} onClick={() => setHistFilter(k)}>
                {label}
              </button>
            ))}
          </div>
          <Timeline items={history.map((h) => ({ id: h.id, at: h.at, text: h.text, meta: `${fmtDateTime(h.at)} · ${h.by}`, tone: histTone[h.kind] }))} />
        </div>
      )}

      {decision && <DecisionModal wo={wo} decision={decision} onClose={() => setDecision(null)} />}
      <MoveDialog woId={moving ? wo.id : null} onClose={() => setMoving(false)} />
    </Drawer>
  );
}

const nextHint: Partial<Record<RepairStatus, string>> = {
  Received: 'Hand the item to the technician for assessment',
  'Waiting for Assessment': 'Technician records the diagnosis and estimate',
  'Assessment Complete': 'Share the estimate with the customer',
  'Awaiting Customer Approval': 'Record the customer’s decision',
  Approved: 'Place the item in the technician queue',
  Rejected: 'Arrange the return to the customer',
  'Repair Complete': 'Move to the pickup shelf and notify the customer',
  'Ready for Pickup': 'Hand back to the customer',
};
