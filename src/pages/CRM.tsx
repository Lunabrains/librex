import { useMemo, useState } from 'react';
import { AlarmClock, CalendarDays, GripVertical, KanbanSquare, List, PhoneCall, Search, Trophy, UserRound, Users, X } from 'lucide-react';
import { STAGES, ago, cx, fmtDate, fmtShort, phoneDigits, stageTone, toneColor } from '../lib';
import { useMe, useStore } from '../store';
import type { Lead, Stage } from '../types';
import { Avatar, Btn, Card, Empty, GiftBadge, Seg, StageBadge, openReferral, toast, useFilters, useOpeners } from '../ui';
import { useSort } from '../table';
import { OutcomeModal } from '../components/LeadDrawer';

const FILTERS = ['q', 'rep', 'stage', 'event', 'source', 'from', 'to', 'followup', 'view'] as const;

export default function CRM() {
  const { leads, reps, events, setLeadStage } = useStore();
  const { values: f, set, clear, patch } = useFilters(FILTERS);
  const { openLead } = useOpeners();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<Stage | null>(null);
  const [outcome, setOutcome] = useState<{ lead: Lead; stage: 'Deal Won' | 'Deal Lost' } | null>(null);
  const me = useMe();
  /** A Sales Representative works only their own leads; the manager sees the whole team. */
  const mine = me.role === 'Sales Representative';
  const view = (mine && f.view === 'reps' ? 'board' : f.view || 'board') as 'board' | 'table' | 'reps';
  const allLeads = leads;
  const scoped = useMemo(() => (mine ? allLeads.filter((l) => l.repId === me.id) : allLeads), [allLeads, mine, me.id]);

  const repOf = (id: string) => reps.find((r) => r.id === id);
  const evOf = (id: string | null) => events.find((e) => e.id === id);
  const sources = [...new Set(scoped.map((l) => l.source))];
  const followDue = (l: Lead) => !!l.nextFollowUp && l.stage !== 'Deal Won' && l.stage !== 'Deal Lost' && new Date(l.nextFollowUp).getTime() < Date.now() + 12 * 3_600_000;

  const base = useMemo(() => {
    const t = f.q.trim().toLowerCase();
    const digits = phoneDigits(f.q);
    const from = f.from ? new Date(`${f.from}T00:00:00`).getTime() : 0;
    const to = f.to ? new Date(`${f.to}T23:59:59`).getTime() : Infinity;
    return scoped.filter((l) => {
      const c = new Date(l.createdAt).getTime();
      return (
        (!t || l.name.toLowerCase().includes(t) || l.referrerName.toLowerCase().includes(t) || (digits.length > 2 && phoneDigits(l.phone).includes(digits))) &&
        (mine || !f.rep || l.repId === f.rep) &&
        (!f.event || l.eventId === f.event) &&
        (!f.source || l.source === f.source) &&
        (!f.followup || followDue(l)) &&
        c >= from &&
        c <= to
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoped, mine, f.q, f.rep, f.event, f.source, f.from, f.to, f.followup]);
  const filtered = useMemo(() => base.filter((l) => !f.stage || l.stage === f.stage), [base, f.stage]);

  const table = useSort<Lead>(
    filtered,
    {
      name: (l) => l.name.toLowerCase(),
      stage: (l) => STAGES.indexOf(l.stage),
      rep: (l) => repOf(l.repId)?.name ?? '',
      referrer: (l) => l.referrerName.toLowerCase(),
      event: (l) => evOf(l.eventId)?.date ?? '',
      follow: (l) => l.nextFollowUp ?? '9999',
      created: (l) => l.createdAt,
    },
    { key: 'created', dir: -1 },
  );

  const move = (lead: Lead, stage: Stage) => {
    if (lead.stage === stage) return;
    if (stage === 'Deal Won' || stage === 'Deal Lost') setOutcome({ lead, stage });
    else {
      setLeadStage(lead.id, stage);
      toast(`${lead.name} moved to ${stage}`);
    }
  };
  const anyFilter = !!(f.q || f.rep || f.stage || f.event || f.source || f.from || f.to || f.followup);

  return (
    <div className="stack-lg">
      <Card pad={false}>
        <div className="filters">
          <div className="search inline">
            <Search size={16} />
            <input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Search lead, referrer or phone" aria-label="Search leads" />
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
          <select className="input input-sm" value={f.stage} onChange={(e) => set('stage', e.target.value)} aria-label="Stage">
            <option value="">All stages</option>
            {STAGES.map((s) => (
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
          <select className="input input-sm" value={f.source} onChange={(e) => set('source', e.target.value)} aria-label="Referral source">
            <option value="">All sources</option>
            {sources.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <label className="date-range">
            <CalendarDays size={15} />
            <input type="date" value={f.from} onChange={(e) => set('from', e.target.value)} aria-label="Created from" />
            <span>–</span>
            <input type="date" value={f.to} onChange={(e) => set('to', e.target.value)} aria-label="Created to" />
          </label>
          <button className={cx('chip', f.followup && 'on')} onClick={() => set('followup', f.followup ? '' : 'due')}>
            <AlarmClock size={14} /> Follow-up due
          </button>
          {anyFilter && (
            <Btn variant="ghost" size="sm" icon={<X size={14} />} onClick={() => patch({ q: '', rep: '', stage: '', event: '', source: '', from: '', to: '', followup: '' })}>
              Clear
            </Btn>
          )}
          <span className="grow" />
          <Seg
            label="View"
            value={view}
            onChange={(v) => set('view', v === 'board' ? '' : v)}
            options={[
              { id: 'board' as const, label: <><KanbanSquare size={15} /> Board</> },
              { id: 'table' as const, label: <><List size={15} /> Table</> },
              ...(mine ? [] : [{ id: 'reps' as const, label: <><UserRound size={15} /> Representatives</> }]),
            ]}
          />
        </div>
      </Card>

      {scoped.length === 0 ? (
        <Card>
          <Empty icon={<Users size={22} />} title={mine ? 'You have no leads yet' : 'No leads yet'} body="Leads are created automatically when a referral form is submitted." action={<Btn variant="primary" onClick={openReferral}>Add referral</Btn>} />
        </Card>
      ) : view === 'board' ? (
        <>
          <p className="small muted board-hint">
            <GripVertical size={14} /> Drag a card to another column, or use “Move to” on the card. <b>Deal Won</b> means the referred person purchased Ritello.
          </p>
          <div className="kanban">
            {STAGES.map((s) => {
              const cards = filtered.filter((l) => l.stage === s).sort((a, b) => b.stageChangedAt.localeCompare(a.stageChangedAt));
              return (
                <section
                  key={s}
                  className={cx('kcol', overStage === s && 'over')}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOverStage(s);
                  }}
                  onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOverStage(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    const lead = leads.find((l) => l.id === (e.dataTransfer.getData('text/plain') || dragId));
                    setOverStage(null);
                    setDragId(null);
                    if (lead) move(lead, s);
                  }}
                >
                  <header style={{ ['--c' as string]: toneColor[stageTone[s]] }}>
                    <i />
                    <b>{s}</b>
                    <em>{cards.length}</em>
                  </header>
                  <div className="kcol-body">
                    {cards.length === 0 && <div className="kcol-empty">{f.stage && f.stage !== s ? 'Hidden by the stage filter' : 'Drop a lead here'}</div>}
                    {cards.map((l) => {
                      const rep = repOf(l.repId);
                      const due = followDue(l);
                      return (
                        <article
                          key={l.id}
                          className={cx('kcard', dragId === l.id && 'dragging')}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', l.id);
                            e.dataTransfer.effectAllowed = 'move';
                            setDragId(l.id);
                          }}
                          onDragEnd={() => {
                            setDragId(null);
                            setOverStage(null);
                          }}
                          onClick={() => openLead(l.id)}
                          tabIndex={0}
                          onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && openLead(l.id)}
                        >
                          <div className="row between gap-sm">
                            <b>{l.name}</b>
                            {rep && <Avatar name={rep.name} color={rep.color} size={24} />}
                          </div>
                          <small className="mono">{l.phone}</small>
                          <small>
                            via {l.referrerName} · {fmtShort(evOf(l.eventId)?.date)}
                          </small>
                          <div className="kcard-foot" onClick={(e) => e.stopPropagation()}>
                            {s === 'New Lead' ? (
                              <span className="pill-mini tone-blue">
                                <PhoneCall size={12} /> Call pending · {ago(l.createdAt).replace(' ago', '')}
                              </span>
                            ) : l.nextFollowUp && s !== 'Deal Won' && s !== 'Deal Lost' ? (
                              <span className={cx('pill-mini', due ? 'tone-red' : 'tone-neutral')}>
                                <AlarmClock size={12} /> {fmtShort(l.nextFollowUp)}
                              </span>
                            ) : s === 'Deal Won' ? (
                              <span className="pill-mini tone-green">
                                <Trophy size={12} /> Purchased Ritello
                              </span>
                            ) : (
                              <span />
                            )}
                            <select className="move-select" value="" onChange={(e) => e.target.value && move(l, e.target.value as Stage)} aria-label={`Move ${l.name} to another stage`}>
                              <option value="">Move to…</option>
                              {STAGES.filter((x) => x !== s).map((x) => (
                                <option key={x}>{x}</option>
                              ))}
                            </select>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      ) : view === 'table' ? (
        <Card pad={false}>
          {table.sorted.length === 0 ? (
            <Empty icon={<Users size={22} />} title="No leads match these filters" body="Clear a filter to see more leads." action={<Btn onClick={clear}>Clear filters</Btn>} />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    {table.th('name', 'Lead')}
                    {table.th('stage', 'Stage')}
                    {table.th('rep', 'Sales Representative', 'hide-sm')}
                    {table.th('referrer', 'Referrer', 'hide-md')}
                    {table.th('event', 'Dinner / event', 'hide-md')}
                    {table.th('follow', 'Next follow-up')}
                    <th className="hide-md">Gift</th>
                    {table.th('created', 'Created', 'hide-sm')}
                  </tr>
                </thead>
                <tbody>
                  {table.sorted.map((l) => {
                    const rep = repOf(l.repId);
                    return (
                      <tr key={l.id} onClick={() => openLead(l.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && openLead(l.id)}>
                        <td>
                          <b>{l.name}</b>
                          <small className="mono">{l.phone}</small>
                        </td>
                        <td>
                          <StageBadge stage={l.stage} />
                        </td>
                        <td className="hide-sm">
                          <span className="row gap-sm">
                            {rep && <Avatar name={rep.name} color={rep.color} size={24} />}
                            {rep?.name ?? '—'}
                          </span>
                        </td>
                        <td className="hide-md">{l.referrerName}</td>
                        <td className="hide-md">
                          {evOf(l.eventId)?.name ?? '—'}
                          <small>{fmtDate(evOf(l.eventId)?.date)}</small>
                        </td>
                        <td>{l.nextFollowUp ? <span className={cx(followDue(l) && 'text-red')}>{fmtShort(l.nextFollowUp)}</span> : <span className="muted">—</span>}</td>
                        <td className="hide-md">
                          <GiftBadge status={l.giftStatus} />
                        </td>
                        <td className="hide-sm">{fmtShort(l.createdAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <div className="rep-grid">
          {reps.map((r) => {
            const mine = leads.filter((l) => l.repId === r.id);
            const won = mine.filter((l) => l.stage === 'Deal Won').length;
            const lost = mine.filter((l) => l.stage === 'Deal Lost').length;
            const upcoming = mine
              .filter((l) => l.nextFollowUp && l.stage !== 'Deal Won' && l.stage !== 'Deal Lost')
              .sort((a, b) => a.nextFollowUp!.localeCompare(b.nextFollowUp!))
              .slice(0, 4);
            return (
              <Card key={r.id} className="rep-card">
                <div className="row gap">
                  <Avatar name={r.name} color={r.color} size={48} />
                  <div className="grow">
                    <h3>{r.name}</h3>
                    <small className="mono muted">{r.phone}</small>
                  </div>
                  {!r.active && <span className="pill-mini tone-neutral">Inactive</span>}
                </div>
                <div className="rep-stats">
                  <div>
                    <b>{mine.length}</b>
                    <small>Assigned leads</small>
                  </div>
                  <div>
                    <b>{won}</b>
                    <small>Deal Won</small>
                  </div>
                  <div>
                    <b>{lost}</b>
                    <small>Deal Lost</small>
                  </div>
                  <div>
                    <b>{won + lost ? `${Math.round((won / (won + lost)) * 100)}%` : '—'}</b>
                    <small>Win rate</small>
                  </div>
                </div>
                <div className="rep-pipeline">
                  {STAGES.map((s) => {
                    const n = mine.filter((l) => l.stage === s).length;
                    return (
                      <button key={s} onClick={() => patch({ rep: r.id, stage: s, view: 'table' })} title={`${s}: ${n}`} style={{ ['--c' as string]: toneColor[stageTone[s]] }}>
                        <b>{n}</b>
                        <small>{s}</small>
                      </button>
                    );
                  })}
                </div>
                <div>
                  <div className="eyebrow">Upcoming follow-ups</div>
                  {upcoming.length === 0 && <p className="small muted">Nothing scheduled.</p>}
                  {upcoming.map((l) => (
                    <button key={l.id} className="list-row clickable" onClick={() => openLead(l.id)}>
                      <AlarmClock size={15} />
                      <span className="grow">
                        <b>{l.name}</b>
                        <small>{l.stage}</small>
                      </span>
                      <span className={cx('small', followDue(l) && 'text-red')}>{fmtShort(l.nextFollowUp)}</span>
                    </button>
                  ))}
                </div>
                <Btn block onClick={() => patch({ rep: r.id, stage: '', view: '' })}>
                  Open {r.name.split(' ')[0]}’s pipeline
                </Btn>
              </Card>
            );
          })}
        </div>
      )}

      <OutcomeModal lead={outcome?.lead ?? null} stage={outcome?.stage ?? null} onClose={() => setOutcome(null)} />
    </div>
  );
}
