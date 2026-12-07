import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlarmClock, ArrowRight, Boxes, CalendarHeart, CheckCircle2, ClipboardList, FileCheck2, Gift, HardHat, Hourglass, PhoneCall, Timer, UserPlus, Users, Wrench } from 'lucide-react';
import { DAY, IN_WORKSHOP, REPAIR_STATUSES, STAGES, ago, cx, dayKey, dur, isOverdue, isToday, isWaitingLong, money, stageTone, statusTone, toneColor, workMs, type Tone } from '../lib';
import { useStore } from '../store';
import type { Area } from '../types';
import { BarList, Card, Columns, Donut, Empty, Kpi, Seg, openReceive, openReferral, useOpeners } from '../ui';

type Range = '1' | '7' | '30' | 'all';
const areaMeta: Record<Area, { label: string; tone: Tone }> = {
  referral: { label: 'Referral', tone: 'accent' },
  crm: { label: 'CRM', tone: 'violet' },
  workshop: { label: 'Workshop', tone: 'amber' },
  warehouse: { label: 'Warehouse', tone: 'teal' },
};

export default function Overview() {
  const { leads, workOrders, activity, settings, submissions } = useStore();
  const nav = useNavigate();
  const { openLead, openWO } = useOpeners();
  const [range, setRange] = useState<Range>('7');
  const [feed, setFeed] = useState<'all' | Area>('all');

  const since = range === 'all' ? 0 : range === '1' ? new Date(new Date().setHours(0, 0, 0, 0)).getTime() : Date.now() - Number(range) * DAY;
  const inRange = (iso?: string | null) => !!iso && new Date(iso).getTime() >= since;
  const rangeLabel = range === 'all' ? 'all time' : range === '1' ? 'today' : `last ${range} days`;

  const m = useMemo(() => {
    const inShop = workOrders.filter((w) => IN_WORKSHOP.includes(w.status));
    const done = workOrders.filter((w) => w.completedAt && inRange(w.completedAt));
    const avg = done.length ? done.reduce((a, w) => a + workMs(w), 0) / done.length : 0;
    return {
      newReferrals: leads.filter((l) => inRange(l.createdAt)).length,
      submissions: submissions.filter((s) => inRange(s.createdAt)).length,
      awaitingCall: leads.filter((l) => l.stage === 'New Lead').length,
      dinners: leads.reduce((a, l) => a + l.meetings.filter((x) => x.status === 'Scheduled' && x.kind === 'Dinner invitation').length, 0),
      meetings: leads.reduce((a, l) => a + l.meetings.filter((x) => x.status === 'Scheduled').length, 0),
      giftsPending: leads.filter((l) => l.giftStatus === 'Pending' || l.giftStatus === 'Approved').length,
      giftsIssued: leads.filter((l) => l.giftStatus === 'Issued').length,
      inShop: inShop.length,
      assessment: workOrders.filter((w) => w.status === 'Received' || w.status === 'Waiting for Assessment').length,
      approval: workOrders.filter((w) => w.status === 'Awaiting Customer Approval').length,
      inProgress: workOrders.filter((w) => w.status === 'In Progress').length,
      queued: workOrders.filter((w) => w.status === 'Queued').length,
      overdue: workOrders.filter(isOverdue).length,
      waitingLong: workOrders.filter((w) => isWaitingLong(w, settings)).length,
      avg,
      doneCount: done.length,
      doneToday: workOrders.filter((w) => isToday(w.completedAt)).length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads, workOrders, submissions, settings, since]);

  const days = range === 'all' ? 14 : range === '1' ? 7 : Math.min(Number(range), 14);
  const perDay = useMemo(() => {
    return Array.from({ length: days }, (_, i) => {
      const d = new Date(Date.now() - (days - 1 - i) * DAY);
      const key = dayKey(d.toISOString());
      return {
        label: d.toLocaleDateString('en-GB', { day: 'numeric', month: days > 8 ? 'numeric' : 'short' }),
        segments: [
          { key: 'Referrals', value: leads.filter((l) => dayKey(l.createdAt) === key).length, color: toneColor.accent },
          { key: 'Repairs completed', value: workOrders.filter((w) => w.completedAt && dayKey(w.completedAt) === key).length, color: toneColor.teal },
        ],
      };
    });
  }, [leads, workOrders, days]);

  const items = activity.filter((a) => feed === 'all' || a.area === feed).slice(0, 14);
  const journey = [
    { n: 1, label: 'Submit a referral', hint: 'Tablet form at the dinner', go: () => openReferral() },
    { n: 2, label: 'Work the lead', hint: 'New Lead → Deal Won', go: () => nav('/crm?stage=New+Lead') },
    { n: 3, label: 'Receive equipment', hint: 'Work Order + label', go: () => openReceive() },
    { n: 4, label: 'Assess & approve', hint: 'Estimate, customer decision', go: () => nav('/workshop?status=Awaiting+Customer+Approval') },
    { n: 5, label: 'Find it on the shelf', hint: 'Warehouse map', go: () => nav('/warehouse') },
    { n: 6, label: 'Repair in sequence', hint: 'Technician queue', go: () => nav('/technicians') },
  ];

  return (
    <div className="stack-lg">
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">Librax Operations · Retalo</div>
          <h2>
            From the dinner table <em>to the repair bench.</em>
          </h2>
          <p>One place to follow every referral, every sales conversation and every Machine or Iron in the workshop.</p>
        </div>
        <ol className="journey">
          {journey.map((j) => (
            <li key={j.n}>
              <button onClick={j.go}>
                <i>{j.n}</i>
                <span>
                  <b>{j.label}</b>
                  <small>{j.hint}</small>
                </span>
                <ArrowRight size={15} />
              </button>
            </li>
          ))}
        </ol>
      </section>

      <div className="row between wrap gap">
        <h3 className="section-title">Referrals &amp; sales</h3>
        <Seg
          label="Date range"
          value={range}
          onChange={setRange}
          options={[
            { id: '1', label: 'Today' },
            { id: '7', label: '7 days' },
            { id: '30', label: '30 days' },
            { id: 'all', label: 'All time' },
          ]}
        />
      </div>
      <div className="kpi-grid">
        <Kpi label="New referrals received" value={m.newReferrals} hint={`${m.submissions} submission${m.submissions === 1 ? '' : 's'} · ${rangeLabel}`} icon={<UserPlus size={18} />} tone="accent" onClick={() => nav(`/referrals${range === 'all' ? '' : `?range=${range}`}`)} />
        <Kpi label="Awaiting a first call" value={m.awaitingCall} hint="Leads still in New Lead" icon={<PhoneCall size={18} />} tone="blue" onClick={() => nav('/crm?stage=New+Lead')} />
        <Kpi label="Dinner invitations scheduled" value={m.dinners} hint={`${m.meetings} meetings scheduled in total`} icon={<CalendarHeart size={18} />} tone="amber" onClick={() => nav('/crm?stage=Meeting')} />
        <Kpi label="Referral gifts pending" value={m.giftsPending} hint={`${money(m.giftsPending * settings.giftValue, settings)} to review or issue`} icon={<Gift size={18} />} tone="violet" onClick={() => nav('/referrals?gift=open')} />
        <Kpi label="Referral gifts issued" value={m.giftsIssued} hint={`${money(m.giftsIssued * settings.giftValue, settings)} given so far`} icon={<Gift size={18} />} tone="green" onClick={() => nav('/referrals?gift=Issued')} />
      </div>

      <h3 className="section-title">Workshop &amp; warehouse</h3>
      <div className="kpi-grid">
        <Kpi label="Equipment in the workshop" value={m.inShop} hint="Machines and Irons on site" icon={<Boxes size={18} />} tone="teal" onClick={() => nav('/workshop?flag=active')} />
        <Kpi label="Waiting for assessment" value={m.assessment} hint="Received, not yet diagnosed" icon={<ClipboardList size={18} />} tone="violet" onClick={() => nav('/workshop?flag=assessment')} />
        <Kpi label="Awaiting customer approval" value={m.approval} hint="Estimate shared, no answer yet" icon={<FileCheck2 size={18} />} tone="amber" onClick={() => nav('/workshop?status=Awaiting+Customer+Approval')} />
        <Kpi label="Repairs in progress" value={m.inProgress} hint={`${m.queued} more queued`} icon={<Wrench size={18} />} tone="accent" onClick={() => nav('/technicians')} />
        <Kpi label="Overdue repairs" value={m.overdue} hint="Past the due date" icon={<AlarmClock size={18} />} tone="red" onClick={() => nav('/workshop?flag=overdue')} />
        <Kpi label="Waiting too long" value={m.waitingLong} hint={`More than ${settings.waitingDays} days on site`} icon={<Hourglass size={18} />} tone="red" onClick={() => nav('/workshop?flag=waiting')} />
        <Kpi label="Average repair time" value={m.avg ? dur(m.avg) : '—'} hint={`Hands-on · ${m.doneCount} repairs, ${rangeLabel}`} icon={<Timer size={18} />} tone="blue" onClick={() => nav('/reports')} />
        <Kpi label="Repairs completed today" value={m.doneToday} hint="Across both technicians" icon={<CheckCircle2 size={18} />} tone="green" onClick={() => nav('/workshop?flag=donetoday')} />
      </div>

      <div className="grid-main">
        <div className="stack-lg">
          <div className="grid-2">
            <Card eyebrow="Sales pipeline" title="Leads by stage">
              <BarList
                items={STAGES.map((s) => ({
                  label: s,
                  value: leads.filter((l) => l.stage === s).length,
                  tone: stageTone[s],
                  onClick: () => nav(`/crm?stage=${encodeURIComponent(s)}&view=table`),
                }))}
              />
              <p className="small muted" style={{ marginTop: 12 }}>
                Click a stage to open the filtered lead list. Deal Won means the referred person purchased Retalo.
              </p>
            </Card>
            <Card eyebrow="Workshop" title="Work Orders by status">
              {m.inShop === 0 ? (
                <Empty icon={<Wrench size={22} />} title="The workshop is empty" body="Receive a Machine or an Iron to start a Work Order." />
              ) : (
                <Donut
                  centerValue={m.inShop}
                  centerLabel="on site"
                  segments={REPAIR_STATUSES.filter((s) => s !== 'Picked Up')
                    .map((s) => ({ label: s, value: workOrders.filter((w) => w.status === s).length, color: toneColor[statusTone[s]], onClick: () => nav(`/workshop?status=${encodeURIComponent(s)}`) }))
                    .filter((s) => s.value > 0)}
                />
              )}
            </Card>
          </div>
          <Card eyebrow={`Last ${days} days`} title="Referrals received and repairs completed">
            <Columns
              data={perDay}
              legend={[
                { label: 'Referrals', color: toneColor.accent },
                { label: 'Repairs completed', color: toneColor.teal },
              ]}
              onClick={(_, key) => nav(key === 'Referrals' ? '/referrals' : '/reports')}
            />
          </Card>
        </div>

        <Card
          eyebrow="Live"
          title="Activity"
          className="feed-card"
          actions={
            <div className="row gap-sm wrap">
              {(['all', 'referral', 'crm', 'workshop', 'warehouse'] as const).map((a) => (
                <button key={a} className={cx('chip chip-sm', feed === a && 'on')} onClick={() => setFeed(a)}>
                  {a === 'all' ? 'All' : areaMeta[a].label}
                </button>
              ))}
            </div>
          }
        >
          {items.length === 0 ? (
            <Empty icon={<Users size={22} />} title="No activity yet" body="Submit a referral or receive equipment and it will appear here." />
          ) : (
            <ul className="feed">
              {items.map((a) => (
                <li key={a.id}>
                  <button onClick={() => (a.ref ? (a.ref.kind === 'lead' ? openLead(a.ref.id) : openWO(a.ref.id)) : nav('/warehouse'))}>
                    <i style={{ background: toneColor[areaMeta[a.area].tone] }} />
                    <span className="grow">
                      <span className="feed-text">{a.text}</span>
                      <small>
                        {areaMeta[a.area].label} · {ago(a.at)}
                      </small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="row gap-sm" style={{ marginTop: 14 }}>
            <HardHat size={15} className="muted" />
            <span className="small muted">Every action in the demo is logged here.</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
