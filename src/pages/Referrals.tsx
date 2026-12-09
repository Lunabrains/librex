import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Gift, HelpCircle, MapPin, Search, Tablet, UserPlus, Users, X } from 'lucide-react';
import { DAY, GIFT_STATUSES, STAGES, fmtDate, fmtShort, money, phoneDigits } from '../lib';
import { useMe, useStore } from '../store';
import type { DinnerEvent, GiftStatus, Lead, Submission } from '../types';
import { Avatar, Btn, Card, Empty, GiftBadge, Kpi, Modal, StageBadge, Tabs, openReferral, toast, useFilters, useOpeners } from '../ui';
import { useSort } from '../table';

const FILTERS = ['q', 'rep', 'stage', 'gift', 'event', 'range', 'tab'] as const;

export default function Referrals() {
  const { leads, submissions, events, reps, settings, setGift } = useStore();
  const { values: f, set, clear, patch } = useFilters(FILTERS);
  const { openLead } = useOpeners();
  const [rules, setRules] = useState(false);
  const [eventId, setEventId] = useState<string | null>(null);
  const [subId, setSubId] = useState<string | null>(null);
  const tab = (f.tab || 'people') as 'people' | 'submissions' | 'events';

  const me = useMe();
  /** A Sales Representative sees only the referrals assigned to them, and cannot change a gift status. */
  const mine = me.role === 'Sales Representative';
  const referred = useMemo(() => leads.filter((l) => l.source === 'Referral' && (!mine || l.repId === me.id)), [leads, mine, me.id]);
  const mySubs = useMemo(() => (mine ? submissions.filter((s) => s.repId === me.id) : submissions), [submissions, mine, me.id]);
  const filtered = useMemo(() => {
    const t = f.q.trim().toLowerCase();
    const digits = phoneDigits(f.q);
    const since = f.range ? (f.range === '1' ? new Date(new Date().setHours(0, 0, 0, 0)).getTime() : Date.now() - Number(f.range) * DAY) : 0;
    return referred.filter(
      (l) =>
        (!t || l.name.toLowerCase().includes(t) || l.referrerName.toLowerCase().includes(t) || (digits.length > 2 && (phoneDigits(l.phone).includes(digits) || phoneDigits(l.referrerPhone).includes(digits)))) &&
        (mine || !f.rep || l.repId === f.rep) &&
        (!f.stage || l.stage === f.stage) &&
        (!f.gift || (f.gift === 'open' ? l.giftStatus === 'Pending' || l.giftStatus === 'Approved' : l.giftStatus === f.gift)) &&
        (!f.event || l.eventId === f.event) &&
        new Date(l.createdAt).getTime() >= since,
    );
  }, [referred, f.q, f.rep, f.stage, f.gift, f.event, f.range]);

  const evName = (id: string | null) => events.find((e) => e.id === id)?.name ?? '—';
  const evDate = (id: string | null) => events.find((e) => e.id === id)?.date ?? '';
  const repOf = (id: string) => reps.find((r) => r.id === id);

  const people = useSort<Lead>(
    filtered,
    {
      name: (l) => l.name.toLowerCase(),
      referrer: (l) => l.referrerName.toLowerCase(),
      event: (l) => evDate(l.eventId),
      rep: (l) => repOf(l.repId)?.name ?? '',
      stage: (l) => STAGES.indexOf(l.stage),
      gift: (l) => GIFT_STATUSES.indexOf(l.giftStatus),
      created: (l) => l.createdAt,
    },
    { key: 'created', dir: -1 },
  );
  const subs = useSort<Submission>(
    mySubs,
    { referrer: (s) => s.referrerName.toLowerCase(), event: (s) => evDate(s.eventId), count: (s) => s.leadIds.length, created: (s) => s.createdAt },
    { key: 'created', dir: -1 },
  );

  const count = (g: GiftStatus) => referred.filter((l) => l.giftStatus === g).length;
  const anyFilter = !!(f.q || f.rep || f.stage || f.gift || f.event || f.range);

  return (
    <div className="stack-lg">
      <div className="kpi-grid">
        <Kpi label="People referred" value={referred.length} hint={`${mySubs.length} submissions from ${events.length} events`} icon={<Users size={18} />} tone="accent" onClick={() => clear()} />
        <Kpi label="Gifts pending review" value={count('Pending')} hint={money(count('Pending') * settings.giftValue, settings)} icon={<Gift size={18} />} tone="amber" onClick={() => patch({ tab: '', gift: 'Pending' })} />
        <Kpi label="Gifts approved" value={count('Approved')} hint="Approved, not yet handed over" icon={<Gift size={18} />} tone="blue" onClick={() => patch({ tab: '', gift: 'Approved' })} />
        <Kpi label="Gifts issued" value={count('Issued')} hint={money(count('Issued') * settings.giftValue, settings)} icon={<Gift size={18} />} tone="green" onClick={() => patch({ tab: '', gift: 'Issued' })} />
      </div>

      <Card
        pad={false}
        title="Referrals"
        eyebrow={`${money(settings.giftValue, settings)} gift for a qualifying referral`}
        actions={
          <>
            <Btn variant="ghost" icon={<HelpCircle size={16} />} onClick={() => setRules(true)}>
              How gifts work
            </Btn>
            <Link to="/refer" className="btn btn-soft btn-md">
              <Tablet size={16} />
              <span>Open tablet form</span>
            </Link>
            <Btn variant="primary" icon={<UserPlus size={16} />} onClick={openReferral}>
              Add referral
            </Btn>
          </>
        }
      >
        <div className="card-tabs">
          <Tabs
            value={tab}
            onChange={(v) => set('tab', v === 'people' ? '' : v)}
            tabs={[
              { id: 'people', label: 'Referred people', count: referred.length },
              { id: 'submissions', label: 'Submissions', count: mySubs.length },
              { id: 'events', label: 'Dinners & events', count: events.length },
            ]}
          />
        </div>

        {tab === 'people' && (
          <>
            <div className="filters">
              <div className="search inline">
                <Search size={16} />
                <input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Search name, referrer or phone" aria-label="Search referrals" />
              </div>
              {!mine && (
                <select className="input input-sm" value={f.rep} onChange={(e) => set('rep', e.target.value)} aria-label="Sales Representative">
                  <option value="">All representatives</option>
                  {reps.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              )}
              <select className="input input-sm" value={f.stage} onChange={(e) => set('stage', e.target.value)} aria-label="CRM stage">
                <option value="">All stages</option>
                {STAGES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <select className="input input-sm" value={f.gift} onChange={(e) => set('gift', e.target.value)} aria-label="Gift status">
                <option value="">All gift statuses</option>
                <option value="open">Pending or approved</option>
                {GIFT_STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <select className="input input-sm" value={f.event} onChange={(e) => set('event', e.target.value)} aria-label="Event">
                <option value="">All events</option>
                {events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {fmtShort(e.date)} · {e.name}
                  </option>
                ))}
              </select>
              <select className="input input-sm" value={f.range} onChange={(e) => set('range', e.target.value)} aria-label="Received">
                <option value="">Any date</option>
                <option value="1">Today</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
              </select>
              {anyFilter && (
                <Btn variant="ghost" size="sm" icon={<X size={14} />} onClick={() => clear()}>
                  Clear
                </Btn>
              )}
            </div>
            {people.sorted.length === 0 ? (
              <Empty
                icon={<Users size={22} />}
                title={anyFilter ? 'No referrals match these filters' : 'No referrals yet'}
                body={anyFilter ? 'Try clearing a filter or searching for something else.' : 'Open the referral form at your next dinner and the leads will appear here.'}
                action={anyFilter ? <Btn onClick={() => clear()}>Clear filters</Btn> : <Btn variant="primary" onClick={openReferral}>Add referral</Btn>}
              />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      {people.th('name', 'Referred person')}
                      {people.th('referrer', 'Referrer', 'hide-md')}
                      {people.th('event', 'Dinner / event', 'hide-sm')}
                      {people.th('rep', 'Sales Representative', 'hide-md')}
                      {people.th('stage', 'CRM stage')}
                      {people.th('gift', 'Gift status')}
                      {people.th('created', 'Received', 'hide-sm')}
                    </tr>
                  </thead>
                  <tbody>
                    {people.sorted.map((l) => {
                      const rep = repOf(l.repId);
                      return (
                        <tr key={l.id} onClick={() => openLead(l.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && openLead(l.id)}>
                          <td>
                            <b>{l.name}</b>
                            <small className="mono">{l.phone}</small>
                          </td>
                          <td className="hide-md">
                            {l.referrerName}
                            <small className="mono">{l.referrerPhone}</small>
                          </td>
                          <td className="hide-sm">
                            <button
                              className="link"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEventId(l.eventId);
                              }}
                            >
                              {evName(l.eventId)}
                            </button>
                            <small>{fmtDate(evDate(l.eventId))}</small>
                          </td>
                          <td className="hide-md">
                            <span className="row gap-sm">
                              {rep && <Avatar name={rep.name} color={rep.color} size={24} />}
                              {rep?.name ?? '—'}
                            </span>
                          </td>
                          <td>
                            <StageBadge stage={l.stage} />
                          </td>
                          <td onClick={(e) => !mine && e.stopPropagation()}>
                            {mine && <GiftBadge status={l.giftStatus} />}
                            <select
                              hidden={mine}
                              className={`input input-sm gift-select gift-${l.giftStatus.replace(/\s/g, '')}`}
                              value={l.giftStatus}
                              onChange={(e) => (setGift(l.id, e.target.value as GiftStatus, l.giftNote), toast(`Gift for ${l.referrerName} set to ${e.target.value}`))}
                              aria-label={`Gift status for ${l.name}`}
                            >
                              {GIFT_STATUSES.map((g) => (
                                <option key={g}>{g}</option>
                              ))}
                            </select>
                          </td>
                          <td className="hide-sm">{fmtShort(l.createdAt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {tab === 'submissions' &&
          (subs.sorted.length === 0 ? (
            <Empty icon={<Users size={22} />} title="No submissions yet" body="Each submitted referral form appears here with the people it referred." action={<Btn variant="primary" onClick={openReferral}>Add referral</Btn>} />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    {subs.th('referrer', 'Referrer / guest')}
                    {subs.th('event', 'Dinner / event', 'hide-sm')}
                    <th className="hide-md">Assigned Sales Representative</th>
                    {subs.th('count', 'People referred')}
                    {subs.th('created', 'Submitted')}
                  </tr>
                </thead>
                <tbody>
                  {subs.sorted.map((s) => {
                    const rep = repOf(s.repId);
                    return (
                      <tr key={s.id} onClick={() => setSubId(s.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setSubId(s.id)}>
                        <td>
                          <b>{s.referrerName}</b>
                          <small className="mono">{s.referrerPhone}</small>
                        </td>
                        <td className="hide-sm">
                          {evName(s.eventId)}
                          <small>{fmtDate(evDate(s.eventId))}</small>
                        </td>
                        <td className="hide-md">
                          <span className="row gap-sm">
                            {rep && <Avatar name={rep.name} color={rep.color} size={24} />}
                            {rep?.name ?? '—'}
                          </span>
                        </td>
                        <td>
                          <b>{s.leadIds.length}</b>
                          <small>{s.consent ? 'Consent given' : 'No consent recorded'}</small>
                        </td>
                        <td>{fmtShort(s.createdAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}

        {tab === 'events' &&
          (events.length === 0 ? (
            <Empty icon={<CalendarDays size={22} />} title="No dinners yet" body="A dinner is created automatically when a referral is submitted for a new date." />
          ) : (
            <div className="event-grid">
              {[...events]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((ev) => {
                  const list = referred.filter((l) => l.eventId === ev.id);
                  const won = list.filter((l) => l.stage === 'Deal Won').length;
                  const upcoming = new Date(ev.date).getTime() > Date.now();
                  return (
                    <button className="event-card" key={ev.id} onClick={() => setEventId(ev.id)}>
                      <span className="event-date">
                        <b>{new Date(ev.date).getDate()}</b>
                        <small>{new Date(ev.date).toLocaleDateString('en-GB', { month: 'short' })}</small>
                      </span>
                      <span className="grow">
                        <b>{ev.name}</b>
                        <small>
                          <MapPin size={12} /> {ev.location} · hosted by {ev.host}
                        </small>
                        <span className="event-stats">
                          <span>
                            <b>{list.length}</b> referrals
                          </span>
                          <span>
                            <b>{won}</b> won
                          </span>
                          <span>{upcoming ? 'Upcoming' : `${list.length ? Math.round((won / list.length) * 100) : 0}% conversion`}</span>
                        </span>
                      </span>
                    </button>
                  );
                })}
            </div>
          ))}
      </Card>

      <EventModal repId={mine ? me.id : null} event={events.find((e) => e.id === eventId) ?? null} onClose={() => setEventId(null)} />
      <SubmissionModal sub={submissions.find((s) => s.id === subId) ?? null} onClose={() => setSubId(null)} />

      <Modal open={rules} onClose={() => setRules(false)} title="How the referral gift works" eyebrow="Demo explanation" size="sm" footer={<Link to="/settings" className="btn btn-soft btn-md"><span>Edit in Settings</span></Link>}>
        <p>
          Guests at a Ritello dinner can refer people they know. Librex may thank them with a <b>{money(settings.giftValue, settings)}</b> gift for a qualifying referral.
        </p>
        <ul className="plain-list">
          <li>
            <GiftBadge status="Not qualified" /> The default for every new referral.
          </li>
          <li>
            <GiftBadge status="Pending" /> Waiting for a manager to review.
          </li>
          <li>
            <GiftBadge status="Approved" /> Confirmed, not yet handed over.
          </li>
          <li>
            <GiftBadge status="Issued" /> The gift has been given to the referrer.
          </li>
        </ul>
        <p className="small muted">{settings.giftRule}</p>
      </Modal>
    </div>
  );
}

function LeadMiniRow({ lead }: { lead: Lead }) {
  const { openLead } = useOpeners();
  const reps = useStore((s) => s.reps);
  const rep = reps.find((r) => r.id === lead.repId);
  return (
    <button className="list-row clickable" onClick={() => openLead(lead.id)}>
      {rep ? <Avatar name={rep.name} color={rep.color} size={28} /> : <Users size={16} />}
      <span className="grow">
        <b>{lead.name}</b>
        <small>
          <span className="mono">{lead.phone}</span> · {rep?.name ?? 'Unassigned'}
        </small>
      </span>
      <StageBadge stage={lead.stage} />
      <GiftBadge status={lead.giftStatus} />
    </button>
  );
}

function EventModal({ event, onClose, repId }: { event: DinnerEvent | null; onClose: () => void; repId: string | null }) {
  const leads = useStore((s) => s.leads);
  if (!event) return null;
  const list = leads.filter((l) => l.eventId === event.id && (!repId || l.repId === repId));
  const byReferrer = [...new Set(list.map((l) => l.referrerName))];
  const won = list.filter((l) => l.stage === 'Deal Won').length;
  return (
    <Modal open onClose={onClose} size="lg" eyebrow={`${fmtDate(event.date)} · ${event.location}`} title={event.name}>
      <div className="money-row">
        <div>
          <span className="eyebrow">Referrals</span>
          <b>{list.length}</b>
        </div>
        <div>
          <span className="eyebrow">Guests who referred</span>
          <b>{byReferrer.length}</b>
        </div>
        <div>
          <span className="eyebrow">Deal Won</span>
          <b>{won}</b>
        </div>
        <div>
          <span className="eyebrow">Host</span>
          <b>{event.host}</b>
        </div>
      </div>
      {list.length === 0 && <Empty icon={<CalendarDays size={22} />} title="No referrals from this dinner yet" body="Open the tablet form at the dinner to collect referrals." />}
      {byReferrer.map((r) => (
        <div key={r} className="group">
          <div className="eyebrow">Referred by {r}</div>
          {list
            .filter((l) => l.referrerName === r)
            .map((l) => (
              <LeadMiniRow key={l.id} lead={l} />
            ))}
        </div>
      ))}
    </Modal>
  );
}

function SubmissionModal({ sub, onClose }: { sub: Submission | null; onClose: () => void }) {
  const { leads, events, reps } = useStore();
  if (!sub) return null;
  const ev = events.find((e) => e.id === sub.eventId);
  const rep = reps.find((r) => r.id === sub.repId);
  return (
    <Modal open onClose={onClose} eyebrow={`Submitted ${fmtDate(sub.createdAt)} · ${ev?.name ?? ''}`} title={`Referral from ${sub.referrerName}`}>
      <div className="money-row">
        <div>
          <span className="eyebrow">Referrer phone</span>
          <b className="mono">{sub.referrerPhone}</b>
        </div>
        <div>
          <span className="eyebrow">Assigned to</span>
          <b>{rep?.name ?? '—'}</b>
        </div>
        <div>
          <span className="eyebrow">Consent to contact</span>
          <b>{sub.consent ? 'Yes' : 'Not recorded'}</b>
        </div>
      </div>
      <div className="group">
        <div className="eyebrow">Leads created from this submission</div>
        {leads
          .filter((l) => sub.leadIds.includes(l.id))
          .map((l) => (
            <LeadMiniRow key={l.id} lead={l} />
          ))}
      </div>
    </Modal>
  );
}
