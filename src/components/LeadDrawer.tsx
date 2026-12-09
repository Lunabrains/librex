import { useEffect, useState } from 'react';
import { CalendarPlus, Check, Gift, Info, MessageSquarePlus, Phone, PhoneCall, PhoneOff, ThumbsDown, Trophy } from 'lucide-react';
import { GIFT_STATUSES, STAGES, ago, clock, dateInput, dateTimeInput, fmtDate, fmtDateTime, money, stageTone, useNow, type Tone } from '../lib';
import { useMe, useStore } from '../store';
import type { GiftStatus, Lead, Stage } from '../types';
import { Avatar, Btn, Drawer, Field, GiftBadge, Modal, StageBadge, Tabs, Timeline, toast } from '../ui';

const CALL_OUTCOMES = ['Reached — interested', 'Reached — call back later', 'No answer', 'Wrong number', 'Not interested'];
const MEETING_KINDS = ['Dinner invitation', 'Home demonstration', 'Showroom visit'];

/* ---------- Deal Won / Deal Lost reason ---------- */
export function OutcomeModal({ lead, stage, onClose }: { lead: Lead | null; stage: 'Deal Won' | 'Deal Lost' | null; onClose: () => void }) {
  const { setLeadStage: setStage, products, settings, recordSale } = useStore();
  const [reason, setReason] = useState('');
  const [productId, setProductId] = useState('');
  const [payment, setPayment] = useState('Cash');
  const sellable = products.filter((p) => p.active && (p.category === 'Machine' || p.category === 'Iron'));
  useEffect(() => {
    setReason('');
    setPayment('Cash');
    setProductId(sellable.find((p) => p.category === 'Machine' && p.stock > 0)?.id ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead?.id, stage]);
  if (!lead || !stage) return null;
  const won = stage === 'Deal Won';
  const product = sellable.find((p) => p.id === productId);
  const confirm = () => {
    let note = reason.trim();
    if (won && product) {
      // a won deal is a real sale: it comes out of stock and lands in the sales history
      const r = recordSale({ customerName: lead.name, customerPhone: lead.phone, items: [{ productId: product.id, qty: 1 }], repId: lead.repId, leadId: lead.id, payment, note });
      if (!r.ok) return toast(r.error, 'error');
      note = `Purchased ${product.name} — sale ${r.sale.id}${note ? `. ${note}` : ''}`;
    }
    setStage(lead.id, stage, note);
    toast(won ? `${lead.name} marked Deal Won${product ? ` — ${product.name} sold` : ' — purchased Ritello'}` : `${lead.name} marked Deal Lost`);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      eyebrow={lead.name}
      title={won ? 'Mark as Deal Won' : 'Mark as Deal Lost'}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn
            variant={won ? 'primary' : 'danger'}
            icon={won ? <Trophy size={16} /> : <ThumbsDown size={16} />}
            onClick={confirm}
          >
            Confirm {stage}
          </Btn>
        </>
      }
    >
      <p className="muted">{won ? 'Deal Won means the referred person purchased Ritello. Choose what they bought to record the sale and take it out of stock.' : 'Record why this lead did not purchase, so the team can learn from it.'}</p>
      {won && (
        <div className="grid-2">
          <Field label="Product purchased" hint={product ? `${money(product.price, settings)} · ${product.stock} in stock` : 'No sale will be recorded.'}>
            <select className="input" value={productId} onChange={(e) => setProductId(e.target.value)}>
              <option value="">Not recorded — no stock change</option>
              {sellable.map((p) => (
                <option key={p.id} value={p.id} disabled={p.stock <= 0}>
                  {p.name}
                  {p.stock <= 0 ? ' (out of stock)' : ''}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Payment">
            <select className="input" value={payment} onChange={(e) => setPayment(e.target.value)} disabled={!product}>
              {['Cash', 'Card', 'Bank transfer', 'Installments'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
        </div>
      )}
      <Field label={won ? 'Note (optional)' : 'Reason'}>
        <textarea className="input" rows={won ? 2 : 3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={won ? 'e.g. Delivery on Saturday' : 'e.g. Budget, timing, chose another product'} autoFocus={!won} />
      </Field>
      {!won && (
        <div className="row gap-sm wrap">
          {['Budget', 'Not the right time', 'Could not be reached'].map((r) => (
            <button key={r} type="button" className="chip" onClick={() => setReason(r)}>
              {r}
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}

/* ---------- log a call ---------- */
function CallForm({ lead, onDone, prefill }: { lead: Lead; onDone: () => void; prefill?: string }) {
  const logCall = useStore((s) => s.logCall);
  const [outcome, setOutcome] = useState(prefill ?? CALL_OUTCOMES[0]);
  const [note, setNote] = useState('');
  return (
    <>
      <Field label="Call outcome">
        <select className="input" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
          {CALL_OUTCOMES.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </Field>
      <Field label="Notes">
        <textarea className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was discussed?" />
      </Field>
      {lead.stage === 'New Lead' && (
        <p className="info-line">
          <Info size={15} /> Logging the first call moves this lead from New Lead to Contacted.
        </p>
      )}
      <div className="row right gap-sm">
        <Btn
          variant="primary"
          icon={<Check size={16} />}
          onClick={() => {
            const first = lead.stage === 'New Lead';
            logCall(lead.id, outcome, note.trim());
            toast(first ? `First call logged — ${lead.name} moved to Contacted` : 'Call logged');
            onDone();
          }}
        >
          Save call
        </Btn>
      </div>
    </>
  );
}

/* ---------- simulated quick call ---------- */
function QuickCall({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const [phase, setPhase] = useState<'ringing' | 'connected' | 'ended'>('ringing');
  const [startedAt, setStartedAt] = useState(0);
  const now = useNow(500);
  useEffect(() => {
    const t = setTimeout(() => {
      setPhase((p) => (p === 'ringing' ? 'connected' : p));
      setStartedAt(Date.now());
    }, 1800);
    return () => clearTimeout(t);
  }, []);
  return (
    <Modal open onClose={onClose} size="sm" eyebrow="Quick call · simulated" title={lead.name}>
      {phase !== 'ended' ? (
        <div className="callsim">
          <div className={`callsim-ring ${phase}`}>
            <PhoneCall size={30} />
          </div>
          <b className="mono">{lead.phone}</b>
          <span className="muted">{phase === 'ringing' ? 'Ringing…' : `Connected · ${clock(now - startedAt)}`}</span>
          <p className="small muted center">This is a demonstration. No real phone call is being made.</p>
          <Btn variant="danger" icon={<PhoneOff size={16} />} onClick={() => setPhase('ended')}>
            End call
          </Btn>
        </div>
      ) : (
        <CallForm lead={lead} onDone={onClose} />
      )}
    </Modal>
  );
}

function MeetingModal({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const schedule = useStore((s) => s.scheduleMeeting);
  const [at, setAt] = useState(() => {
    const d = new Date(Date.now() + 2 * 86_400_000);
    d.setHours(19, 30, 0, 0);
    return dateTimeInput(d.toISOString());
  });
  const [kind, setKind] = useState(MEETING_KINDS[0]);
  const [note, setNote] = useState('');
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      eyebrow={lead.name}
      title="Schedule a meeting"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn
            variant="primary"
            icon={<CalendarPlus size={16} />}
            disabled={!at}
            onClick={() => {
              schedule(lead.id, new Date(at).toISOString(), kind, note.trim());
              toast(`${kind} scheduled — ${lead.name} is in Meeting`);
              onClose();
            }}
          >
            Schedule
          </Btn>
        </>
      }
    >
      <Field label="Type">
        <select className="input" value={kind} onChange={(e) => setKind(e.target.value)}>
          {MEETING_KINDS.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </Field>
      <Field label="Date and time">
        <input className="input" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
      </Field>
      <Field label="Notes (optional)">
        <textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Address, who will attend…" />
      </Field>
      {(lead.stage === 'New Lead' || lead.stage === 'Contacted') && (
        <p className="info-line">
          <Info size={15} /> Scheduling a meeting moves this lead to the Meeting stage.
        </p>
      )}
    </Modal>
  );
}

const tlTone: Record<string, Tone> = { stage: 'accent', call: 'violet', meeting: 'amber', note: 'neutral', gift: 'green', system: 'blue', assign: 'pink' };

export default function LeadDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const lead = useStore((s) => s.leads.find((l) => l.id === id));
  const { reps, events, settings, setLeadStage, assignLead, setGift, setFollowUp, addLeadNote, completeMeeting } = useStore();
  /** Only the manager reassigns leads and decides on referral gifts. */
  const isManager = useMe().role === 'Manager';
  const [tab, setTab] = useState<'activity' | 'calls' | 'gift'>('activity');
  const [dialog, setDialog] = useState<null | 'call' | 'quick' | 'meeting'>(null);
  const [outcome, setOutcome] = useState<'Deal Won' | 'Deal Lost' | null>(null);
  const [note, setNote] = useState('');
  const [giftNote, setGiftNote] = useState('');
  useEffect(() => {
    setTab('activity');
    setDialog(null);
    setOutcome(null);
    setNote('');
    setGiftNote(lead?.giftNote ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!id || !lead) return <Drawer open={false} onClose={onClose} title="" children={null} />;
  const rep = reps.find((r) => r.id === lead.repId);
  const ev = events.find((e) => e.id === lead.eventId);
  const closed = lead.stage === 'Deal Won' || lead.stage === 'Deal Lost';
  const stageIdx = STAGES.indexOf(lead.stage);
  const scheduled = lead.meetings.filter((m) => m.status === 'Scheduled');

  const pickStage = (s: Stage) => {
    if (s === lead.stage) return;
    if (s === 'Deal Won' || s === 'Deal Lost') setOutcome(s);
    else {
      setLeadStage(lead.id, s);
      toast(`${lead.name} moved to ${s}`);
    }
  };

  return (
    <Drawer
      open
      onClose={onClose}
      eyebrow={
        <>
          Lead · {lead.source} · created {ago(lead.createdAt)}
        </>
      }
      title={lead.name}
      headExtra={<StageBadge stage={lead.stage} />}
    >
      <div className="lead-hero">
        <div className="row gap wrap">
          <a className="phone-pill mono" href={`tel:${lead.phone.replace(/\s/g, '')}`} onClick={(e) => e.preventDefault()}>
            <Phone size={15} />
            {lead.phone}
          </a>
          <Btn variant="primary" icon={<PhoneCall size={16} />} onClick={() => setDialog('quick')}>
            Quick call
          </Btn>
          <Btn icon={<Phone size={16} />} onClick={() => setDialog('call')}>
            Log a call
          </Btn>
          <Btn icon={<CalendarPlus size={16} />} onClick={() => setDialog('meeting')}>
            Schedule meeting
          </Btn>
        </div>

        <div className="stage-track" role="group" aria-label="Pipeline stage">
          {STAGES.map((s, i) => (
            <button
              key={s}
              className={`stage-step tone-${stageTone[s]} ${s === lead.stage ? 'on' : ''} ${!closed && i < stageIdx ? 'done' : ''}`}
              onClick={() => pickStage(s)}
              aria-pressed={s === lead.stage}
              title={s === 'Deal Won' ? 'Deal Won — the referred person purchased Ritello' : `Move to ${s}`}
            >
              {s}
            </button>
          ))}
        </div>
        {closed && lead.outcomeReason && (
          <p className="info-line">
            {lead.stage === 'Deal Won' ? <Trophy size={15} /> : <ThumbsDown size={15} />} {lead.outcomeReason}
          </p>
        )}
        {!closed && (
          <div className="row gap-sm wrap">
            <Btn variant="light" size="sm" icon={<Trophy size={15} />} onClick={() => setOutcome('Deal Won')}>
              Deal Won — purchased Ritello
            </Btn>
            <Btn variant="ghost" size="sm" icon={<ThumbsDown size={15} />} onClick={() => setOutcome('Deal Lost')}>
              Deal Lost
            </Btn>
          </div>
        )}
      </div>

      <div className="detail-grid">
        <div className="detail">
          <span className="eyebrow">Referred by</span>
          <b>{lead.referrerName || '—'}</b>
          <small className="mono">{lead.referrerPhone}</small>
        </div>
        <div className="detail">
          <span className="eyebrow">Dinner / event</span>
          <b>{ev?.name ?? '—'}</b>
          <small>{ev ? `${fmtDate(ev.date)} · ${ev.location}` : ''}</small>
        </div>
        <div className="detail">
          <span className="eyebrow">Sales Representative</span>
          <div className="row gap-sm">
            {rep && <Avatar name={rep.name} color={rep.color} size={26} />}
            <select className="input input-sm" value={lead.repId} onChange={(e) => (assignLead(lead.id, e.target.value), toast('Lead reassigned'))} aria-label="Assigned Sales Representative" disabled={!isManager}>
              {reps.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="detail">
          <span className="eyebrow">Next follow-up</span>
          <input
            className="input input-sm"
            type="date"
            value={lead.nextFollowUp ? dateInput(lead.nextFollowUp) : ''}
            onChange={(e) => setFollowUp(lead.id, e.target.value ? new Date(`${e.target.value}T10:00:00`).toISOString() : null)}
            aria-label="Next follow-up date"
          />
          {lead.nextFollowUp && new Date(lead.nextFollowUp).getTime() < Date.now() && !closed && <small className="text-red">Overdue</small>}
        </div>
        <div className="detail">
          <span className="eyebrow">Referral gift</span>
          <div className="row gap-sm">
            <GiftBadge status={lead.giftStatus} />
            <small>{money(settings.giftValue, settings)}</small>
          </div>
        </div>
        <div className="detail">
          <span className="eyebrow">Lead notes</span>
          <small>{lead.notes || 'No notes from the referral form.'}</small>
        </div>
      </div>

      {scheduled.length > 0 && (
        <div className="callout">
          {scheduled.map((m) => (
            <div key={m.id} className="row gap between wrap">
              <span>
                <b>{m.kind}</b> · {fmtDateTime(m.at)}
                {m.note && <small className="muted"> — {m.note}</small>}
              </span>
              <Btn size="sm" variant="light" icon={<Check size={15} />} onClick={() => (completeMeeting(lead.id, m.id, ''), toast('Meeting recorded as completed'))}>
                Record as completed
              </Btn>
            </div>
          ))}
        </div>
      )}

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'activity', label: 'Activity timeline', count: lead.timeline.length },
          { id: 'calls', label: 'Calls & meetings', count: lead.calls.length + lead.meetings.length },
          { id: 'gift', label: 'Referral gift' },
        ]}
      />

      {tab === 'activity' && (
        <>
          <div className="note-add">
            <input
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add a note to the timeline…"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && note.trim()) {
                  addLeadNote(lead.id, note.trim());
                  setNote('');
                }
              }}
            />
            <Btn icon={<MessageSquarePlus size={16} />} disabled={!note.trim()} onClick={() => (addLeadNote(lead.id, note.trim()), setNote(''), toast('Note added'))}>
              Add note
            </Btn>
          </div>
          <Timeline items={[...lead.timeline].reverse().map((t) => ({ id: t.id, at: t.at, text: t.text, meta: fmtDateTime(t.at), tone: tlTone[t.kind] }))} />
        </>
      )}

      {tab === 'calls' && (
        <div className="stack">
          <h4 className="sub">Call history</h4>
          {lead.calls.length === 0 && <p className="muted small">No calls yet. Use Quick call or Log a call — the first call moves the lead to Contacted.</p>}
          {[...lead.calls].reverse().map((c) => (
            <div className="list-row" key={c.id}>
              <Phone size={16} />
              <div className="grow">
                <b>{c.outcome}</b>
                <small>
                  {fmtDateTime(c.at)} · {c.by}
                  {c.note ? ` — ${c.note}` : ''}
                </small>
              </div>
            </div>
          ))}
          <h4 className="sub">Meetings</h4>
          {lead.meetings.length === 0 && <p className="muted small">No meetings scheduled yet.</p>}
          {[...lead.meetings].reverse().map((m) => (
            <div className="list-row" key={m.id}>
              <CalendarPlus size={16} />
              <div className="grow">
                <b>
                  {m.kind} · {m.status}
                </b>
                <small>
                  {fmtDateTime(m.at)}
                  {m.note ? ` — ${m.note}` : ''}
                </small>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'gift' && (
        <div className="stack">
          <div className="callout">
            <Gift size={18} />
            <div>
              <b>
                {money(settings.giftValue, settings)} referral gift for {lead.referrerName}
              </b>
              <p className="small muted">{settings.giftRule}</p>
            </div>
          </div>
          <Field label="Gift status">
            <div className="row gap-sm wrap">
              {GIFT_STATUSES.map((g) => (
                <button key={g} type="button" disabled={!isManager} className={`chip ${lead.giftStatus === g ? 'on' : ''}`} onClick={() => (setGift(lead.id, g as GiftStatus, giftNote), toast(`Gift status set to ${g}`))}>
                  {g}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Why this status? (visible to the team)">
            <textarea className="input" rows={2} value={giftNote} disabled={!isManager} onChange={(e) => setGiftNote(e.target.value)} onBlur={() => giftNote !== lead.giftNote && setGift(lead.id, lead.giftStatus, giftNote)} placeholder="e.g. Purchase confirmed on 12 Dec, gift card handed over at the showroom" />
          </Field>
        </div>
      )}

      <Modal open={dialog === 'call'} onClose={() => setDialog(null)} size="sm" eyebrow={lead.name} title="Log a call">
        <CallForm lead={lead} onDone={() => setDialog(null)} />
      </Modal>
      {dialog === 'quick' && <QuickCall lead={lead} onClose={() => setDialog(null)} />}
      {dialog === 'meeting' && <MeetingModal lead={lead} onClose={() => setDialog(null)} />}
      <OutcomeModal lead={lead} stage={outcome} onClose={() => setOutcome(null)} />
    </Drawer>
  );
}
