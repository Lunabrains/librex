import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, Plus, Send, Trash2, UserPlus } from 'lucide-react';
import { dateInput, fmtDate, formatPhone, isValidPhone, money, nowIso, samePhone, uid } from '../lib';
import { useMe, useStore } from '../store';
import type { Lead } from '../types';
import { Avatar, Btn, DropMark, Field, QR, StageBadge, Wordmark, toast } from '../ui';

interface Person {
  key: string;
  name: string;
  phone: string;
  notes: string;
}
const blank = (): Person => ({ key: uid('p'), name: '', phone: '', notes: '' });

export default function ReferralForm({ kiosk, onDone }: { kiosk?: boolean; onDone?: () => void }) {
  const { reps, events, leads, settings, submitReferral } = useStore();
  const nav = useNavigate();
  const sortedEvents = useMemo(() => [...events].sort((a, b) => b.date.localeCompare(a.date)), [events]);
  const defaultEvent = sortedEvents.find((e) => new Date(e.date).getTime() <= Date.now() + 86_400_000)?.id ?? 'new';
  const activeReps = reps.filter((r) => r.active);

  const [referrerName, setReferrerName] = useState('');
  const [referrerPhone, setReferrerPhone] = useState('');
  const [eventId, setEventId] = useState(defaultEvent);
  const [newDate, setNewDate] = useState(dateInput(nowIso()));
  const me = useMe();
  const [repId, setRepId] = useState(me.role === 'Sales Representative' ? me.id : settings.defaultRepId || '');
  const [consent, setConsent] = useState(true);
  const [people, setPeople] = useState<Person[]>([blank()]);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<string | null>(null);
  const [result, setResult] = useState<{ leads: Lead[]; repName: string; repId: string } | null>(null);

  const patch = (key: string, p: Partial<Person>) => setPeople((list) => list.map((x) => (x.key === key ? { ...x, ...p } : x)));

  const errors = {
    referrerName: !referrerName.trim() ? 'Enter the guest’s full name.' : '',
    referrerPhone: !referrerPhone.trim() ? 'Enter a phone number.' : !isValidPhone(referrerPhone) ? 'Enter a valid number, e.g. 03 123 456 or +961 70 123 456.' : '',
    event: eventId === 'new' && !newDate ? 'Choose the dinner date.' : '',
    rep: !repId ? 'Choose who will follow up.' : '',
    people: people.map((p) => ({
      name: !p.name.trim() ? 'Enter a full name.' : '',
      phone: !p.phone.trim() ? 'Enter a phone number.' : !isValidPhone(p.phone) ? 'Enter a valid number, e.g. 03 123 456.' : '',
    })),
  };
  const valid = !errors.referrerName && !errors.referrerPhone && !errors.event && !errors.rep && errors.people.every((e) => !e.name && !e.phone);

  const duplicateOf = (p: Person) => (isValidPhone(p.phone) ? leads.find((l) => samePhone(l.phone, p.phone)) : undefined);
  const repeatedInForm = (p: Person) => isValidPhone(p.phone) && people.some((o) => o.key !== p.key && samePhone(o.phone, p.phone));

  const submit = () => {
    setTouched(true);
    if (!valid) {
      toast('Please complete the highlighted fields.', 'error');
      return;
    }
    setBusy(true);
    setTimeout(() => {
      const r = submitReferral({ referrerName, referrerPhone, eventId: eventId === 'new' ? null : eventId, newEventDate: newDate, repId, consent, people });
      setResult({ leads: r.leads, repName: r.repName, repId: r.submission.repId });
      setBusy(false);
      if (!kiosk) toast(`${r.leads.length} lead${r.leads.length > 1 ? 's' : ''} created for ${r.repName}`);
    }, 650);
  };
  const reset = () => {
    setReferrerName('');
    setReferrerPhone('');
    setPeople([blank()]);
    setTouched(false);
    setResult(null);
  };

  if (result) {
    const rep = reps.find((r) => r.id === result.repId);
    return (
      <div className="success">
        <div className="success-mark">
          <CheckCircle2 size={34} />
        </div>
        <h3>Thank you — {result.leads.length === 1 ? 'your referral was' : `${result.leads.length} referrals were`} received</h3>
        <p className="muted">
          {result.leads.length === 1 ? 'A new lead was' : 'New leads were'} created in the Sales CRM in the <b>New Lead</b> stage and assigned to:
        </p>
        <div className="rep-chip">
          <Avatar name={result.repName} color={rep?.color} size={40} />
          <span>
            <b>{result.repName}</b>
            <small>Sales Representative{rep ? ` · ${rep.phone}` : ''}</small>
          </span>
        </div>
        <ul className="created-list">
          {result.leads.map((l) => (
            <li key={l.id}>
              <span className="grow">
                <b>{l.name}</b>
                <small className="mono">{l.phone}</small>
              </span>
              <StageBadge stage="New Lead" />
            </li>
          ))}
        </ul>
        <div className="row gap-sm wrap center">
          <Btn variant="light" icon={<UserPlus size={16} />} onClick={reset}>
            Submit another referral
          </Btn>
          {!kiosk && (
            <Btn
              variant="primary"
              onClick={() => {
                onDone?.();
                nav(`/crm?rep=${result.repId}&stage=New+Lead`);
              }}
            >
              View leads in Sales CRM
            </Btn>
          )}
        </div>
      </div>
    );
  }

  const show = touched;
  return (
    <form
      className="ref-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="form-section">
        <div className="eyebrow">1 · Your details</div>
        <div className="grid-2">
          <Field label="Your full name" error={show ? errors.referrerName : ''}>
            <input className="input" value={referrerName} onChange={(e) => setReferrerName(e.target.value)} placeholder="e.g. Rita Abou Jaoude" autoComplete="off" />
          </Field>
          <Field label="Your phone number" error={show ? errors.referrerPhone : ''} hint={isValidPhone(referrerPhone) ? `Will be saved as ${formatPhone(referrerPhone)}` : 'Lebanese mobile or landline, with or without +961'}>
            <input className="input" inputMode="tel" value={referrerPhone} onChange={(e) => setReferrerPhone(e.target.value)} placeholder="03 123 456" autoComplete="off" />
          </Field>
          <Field label="Dinner or event" error={show ? errors.event : ''}>
            <select className="input" value={eventId} onChange={(e) => setEventId(e.target.value)}>
              {sortedEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {fmtDate(ev.date)} — {ev.name}
                </option>
              ))}
              <option value="new">Another dinner date…</option>
            </select>
          </Field>
          {eventId === 'new' ? (
            <Field label="Dinner date">
              <input className="input" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
            </Field>
          ) : (
            <Field label="Assigned Sales Representative" error={show ? errors.rep : ''} hint={repId === 'round-robin' ? 'The next representative in rotation gets these leads.' : undefined}>
              <RepSelect value={repId} onChange={setRepId} reps={activeReps} />
            </Field>
          )}
          {eventId === 'new' && (
            <Field label="Assigned Sales Representative" error={show ? errors.rep : ''}>
              <RepSelect value={repId} onChange={setRepId} reps={activeReps} />
            </Field>
          )}
        </div>
      </div>

      <div className="form-section">
        <div className="row between">
          <div className="eyebrow">2 · People you would like to refer</div>
          <span className="small muted">{people.length} added</span>
        </div>
        {people.map((p, i) => {
          const dup = duplicateOf(p);
          const rep = dup && reps.find((r) => r.id === dup.repId);
          return (
            <div className="person-card" key={p.key}>
              <div className="person-num">{i + 1}</div>
              <div className="grow">
                <div className="grid-2">
                  <Field label="Full name" error={show ? errors.people[i].name : ''}>
                    <input className="input" value={p.name} onChange={(e) => patch(p.key, { name: e.target.value })} placeholder="Referred person’s name" autoComplete="off" />
                  </Field>
                  <Field label="Phone number" error={show ? errors.people[i].phone : ''}>
                    <input className="input" inputMode="tel" value={p.phone} onChange={(e) => patch(p.key, { phone: e.target.value })} placeholder="70 123 456" autoComplete="off" />
                  </Field>
                </div>
                <Field label="Notes (optional)">
                  <input className="input" value={p.notes} onChange={(e) => patch(p.key, { notes: e.target.value })} placeholder="Best time to call, relationship, interests…" autoComplete="off" />
                </Field>
                {dup && (
                  <div className="warn-box" role="alert">
                    <AlertTriangle size={18} />
                    <div className="grow">
                      <b>This phone number is already in the CRM</b>
                      <p>
                        {dup.name} · {dup.stage} · assigned to {rep?.name ?? 'no one'}. You can still submit — a separate lead will be created.
                      </p>
                      {review === p.key && (
                        <dl className="mini-dl">
                          <dt>Phone</dt>
                          <dd className="mono">{dup.phone}</dd>
                          <dt>Referred by</dt>
                          <dd>{dup.referrerName}</dd>
                          <dt>Created</dt>
                          <dd>{fmtDate(dup.createdAt)}</dd>
                          <dt>Gift status</dt>
                          <dd>{dup.giftStatus}</dd>
                        </dl>
                      )}
                      <div className="row gap-sm wrap">
                        <Btn size="sm" onClick={() => setReview(review === p.key ? null : p.key)}>
                          {review === p.key ? 'Hide match' : 'Review match'}
                        </Btn>
                        {people.length > 1 && (
                          <Btn size="sm" variant="ghost" onClick={() => setPeople((l) => l.filter((x) => x.key !== p.key))}>
                            Remove this person
                          </Btn>
                        )}
                      </div>
                    </div>
                  </div>
                )}
                {!dup && repeatedInForm(p) && (
                  <div className="warn-box" role="alert">
                    <AlertTriangle size={18} />
                    <div className="grow">
                      <b>This number appears twice in this form</b>
                      <p>Check that each referred person has their own phone number.</p>
                    </div>
                  </div>
                )}
              </div>
              {people.length > 1 && <Btn variant="ghost" size="sm" icon={<Trash2 size={16} />} aria-label={`Remove person ${i + 1}`} onClick={() => setPeople((l) => l.filter((x) => x.key !== p.key))} />}
            </div>
          );
        })}
        <Btn variant="soft" icon={<Plus size={16} />} onClick={() => setPeople((l) => [...l, blank()])}>
          Add another person
        </Btn>
      </div>

      <label className="check">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>The people I am referring are happy to be contacted by Librex about Ritello. (optional)</span>
      </label>

      <div className="form-foot">
        <p className="small muted">
          A qualifying referral may earn a {money(settings.giftValue, settings)} gift. Eligibility is reviewed by Librex.
        </p>
        <Btn variant="primary" size="lg" type="submit" loading={busy} icon={<Send size={17} />}>
          Submit referral{people.length > 1 ? 's' : ''}
        </Btn>
      </div>
    </form>
  );
}

function RepSelect({ value, onChange, reps }: { value: string; onChange: (v: string) => void; reps: { id: string; name: string }[] }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose a representative…</option>
      <option value="round-robin">Automatic — next in rotation</option>
      {reps.map((r) => (
        <option key={r.id} value={r.id}>
          {r.name}
        </option>
      ))}
    </select>
  );
}

/** Stand-alone page for a tablet at the dinner, or a QR-code landing page. */
export function KioskReferral() {
  return (
    <div className="kiosk">
      <div className="aurora" aria-hidden>
        <i />
        <i />
        <i />
      </div>
      <header className="kiosk-head">
        <div className="kiosk-brand">
          <span className="brand-tile">
            <DropMark size={26} />
          </span>
          <Wordmark sub="Ritello referrals" />
        </div>
        <Link to="/" className="btn btn-ghost btn-sm">
          <ArrowLeft size={16} />
          <span>Back to dashboard</span>
        </Link>
      </header>
      <div className="kiosk-grid">
        <section className="kiosk-intro">
          <div className="eyebrow">Tonight’s dinner</div>
          <h1>
            Know someone who would love <em>Ritello</em>?
          </h1>
          <p>Share their name and number. A Librex Sales Representative will reach out personally — and a qualifying referral can earn you a thank-you gift.</p>
          <div className="kiosk-qr glass">
            <QR value="librex-referral-form" size={104} />
            <div>
              <b>Open on your own phone</b>
              <small>Demo visual only — in production this QR code would open this same form.</small>
            </div>
          </div>
        </section>
        <section className="kiosk-card glass">
          <ReferralForm kiosk />
        </section>
      </div>
    </div>
  );
}
