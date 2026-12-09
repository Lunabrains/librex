import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlarmClock, CalendarHeart, CheckCircle2, Gift, HardHat, Hourglass, PackagePlus, PackageX, ShoppingBag, Timer, TrendingUp, UserPlus, Users, Wrench } from 'lucide-react';
import { CatIcon, CAT } from '../catalog';
import { DAY, IN_WORKSHOP, REPAIR_STATUSES, STAGES, ago, cx, dayKey, dur, isLowStock, isOverdue, isToday, isWaitingLong, money, stageTone, statusTone, stockTone, toneColor, workMs, type Tone } from '../lib';
import { useMe, useStore } from '../store';
import type { Area } from '../types';
import { Badge, BarList, Btn, Card, Columns, Donut, Empty, Kpi, Seg, openReceive, openReferral, openSale, useOpeners } from '../ui';

type Range = '1' | '7' | '30' | 'all';
const areaMeta: Record<Area, { label: string; tone: Tone }> = {
  referral: { label: 'Referral', tone: 'accent' },
  crm: { label: 'CRM', tone: 'violet' },
  workshop: { label: 'Workshop', tone: 'amber' },
  warehouse: { label: 'Warehouse', tone: 'pink' },
  inventory: { label: 'Inventory', tone: 'green' },
};

interface Node {
  label: string;
  value: number;
  hint?: string;
  to: string;
}
/** A live track: each orb is a stage, the count is what sits there right now, and a click opens that list. */
function Track({ title, sub, tone, nodes }: { title: string; sub: string; tone: Tone; nodes: Node[] }) {
  const nav = useNavigate();
  return (
    <div className={cx('fv-track', `tone-${tone}`)}>
      <div className="fv-head">
        <b>{title}</b>
        <span className="eyebrow">{sub}</span>
      </div>
      <ol className="fv-nodes">
        {nodes.map((n) => (
          <li key={n.label}>
            <button className={cx('fv-node', n.value === 0 && 'zero')} onClick={() => nav(n.to)} title={`Open ${n.label}`}>
              <span className="fv-orb">{n.value}</span>
              <span className="fv-name">{n.label}</span>
              {n.hint && <small>{n.hint}</small>}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function Overview() {
  const { leads, workOrders, activity, settings, submissions, products, sales } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const { openLead, openWO } = useOpeners();
  const [range, setRange] = useState<Range>('7');
  const [feed, setFeed] = useState<'all' | Area>('all');

  const since = range === 'all' ? 0 : range === '1' ? new Date(new Date().setHours(0, 0, 0, 0)).getTime() : Date.now() - Number(range) * DAY;
  const inRange = (iso?: string | null) => !!iso && new Date(iso).getTime() >= since;
  const rangeLabel = range === 'all' ? 'all time' : range === '1' ? 'today' : `last ${range} days`;
  const count = (s: string) => workOrders.filter((w) => w.status === s).length;
  const stage = (s: string) => leads.filter((l) => l.stage === s).length;

  const m = useMemo(() => {
    const done = workOrders.filter((w) => w.completedAt && inRange(w.completedAt));
    const sold = sales.filter((s) => inRange(s.at));
    return {
      newReferrals: leads.filter((l) => inRange(l.createdAt)).length,
      submissions: submissions.filter((s) => inRange(s.createdAt)).length,
      dinners: leads.reduce((a, l) => a + l.meetings.filter((x) => x.status === 'Scheduled' && x.kind === 'Dinner invitation').length, 0),
      meetings: leads.reduce((a, l) => a + l.meetings.filter((x) => x.status === 'Scheduled').length, 0),
      giftsPending: leads.filter((l) => l.giftStatus === 'Pending' || l.giftStatus === 'Approved').length,
      giftsIssued: leads.filter((l) => l.giftStatus === 'Issued').length,
      inShop: workOrders.filter((w) => IN_WORKSHOP.includes(w.status)).length,
      overdue: workOrders.filter(isOverdue).length,
      waitingLong: workOrders.filter((w) => isWaitingLong(w, settings)).length,
      avg: done.length ? done.reduce((a, w) => a + workMs(w), 0) / done.length : 0,
      doneCount: done.length,
      doneToday: workOrders.filter((w) => isToday(w.completedAt)).length,
      revenue: sold.reduce((a, s) => a + s.total, 0),
      salesCount: sold.length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads, workOrders, submissions, settings, sales, since]);

  const days = range === 'all' ? 14 : range === '1' ? 7 : Math.min(Number(range), 14);
  const perDay = useMemo(
    () =>
      Array.from({ length: days }, (_, i) => {
        const d = new Date(Date.now() - (days - 1 - i) * DAY);
        const key = dayKey(d.toISOString());
        return {
          label: d.toLocaleDateString('en-GB', { day: 'numeric', month: days > 8 ? 'numeric' : 'short' }),
          segments: [
            { key: 'Referrals', value: leads.filter((l) => dayKey(l.createdAt) === key).length, color: toneColor.accent },
            { key: 'Sales', value: sales.filter((s) => dayKey(s.at) === key).length, color: toneColor.green },
            { key: 'Repairs completed', value: workOrders.filter((w) => w.completedAt && dayKey(w.completedAt) === key).length, color: toneColor.amber },
          ],
        };
      }),
    [leads, workOrders, sales, days],
  );

  const low = products.filter(isLowStock).sort((a, b) => a.stock - b.stock);
  const items = activity.filter((a) => feed === 'all' || a.area === feed).slice(0, 8);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="stack-lg">
      <section className="hero">
        <div>
          <div className="eyebrow">
            {greeting}, {me.name.split(' ')[0]} · Librex · Ritello
          </div>
          <h2>
            From the dinner table <em>to the repair bench.</em>
          </h2>
          <p>Every referral, sale, product and repair in one live view. Tap any stage on the right to open it.</p>
          <div className="hero-actions">
            <Btn variant="primary" size="lg" icon={<UserPlus size={18} />} onClick={openReferral}>
              Add referral
            </Btn>
            <Btn variant="light" size="lg" icon={<ShoppingBag size={18} />} onClick={openSale}>
              New sale
            </Btn>
            <Btn size="lg" icon={<PackagePlus size={18} />} onClick={openReceive}>
              Receive equipment
            </Btn>
          </div>
        </div>
        <div className="flowviz">
          <Track
            title="Sales"
            sub="Live pipeline"
            tone="accent"
            nodes={[
              { label: 'New Lead', value: stage('New Lead'), hint: 'awaiting call', to: '/crm?stage=New+Lead' },
              { label: 'Contacted', value: stage('Contacted'), to: '/crm?stage=Contacted' },
              { label: 'Meeting', value: stage('Meeting'), hint: `${m.dinners} dinner${m.dinners === 1 ? '' : 's'}`, to: '/crm?stage=Meeting' },
              { label: 'Deal Won', value: stage('Deal Won'), hint: 'bought Ritello', to: '/crm?stage=Deal+Won&view=table' },
              { label: 'Gifts due', value: m.giftsPending, hint: money(m.giftsPending * settings.giftValue, settings), to: '/referrals?gift=open' },
            ]}
          />
          <Track
            title="Workshop"
            sub="Live repairs"
            tone="amber"
            nodes={[
              { label: 'To assess', value: count('Received') + count('Waiting for Assessment'), to: '/workshop?flag=assessment' },
              { label: 'Estimate', value: count('Assessment Complete'), to: '/workshop?status=Assessment+Complete' },
              { label: 'Approval', value: count('Awaiting Customer Approval'), hint: 'customer', to: '/workshop?status=Awaiting+Customer+Approval' },
              { label: 'Queued', value: count('Queued') + count('Approved'), to: '/technicians' },
              { label: 'In repair', value: count('In Progress'), to: '/technicians' },
              { label: 'Pickup', value: count('Repair Complete') + count('Ready for Pickup'), to: '/workshop?status=Ready+for+Pickup' },
            ]}
          />
        </div>
      </section>

      <div className="row between wrap gap">
        <h3 className="section-title">Today at Librex</h3>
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
        <Kpi label="Awaiting a first call" value={stage('New Lead')} hint="Leads still in New Lead" icon={<Users size={18} />} tone="blue" onClick={() => nav('/crm?stage=New+Lead')} />
        <Kpi label="Dinner invitations scheduled" value={m.dinners} hint={`${m.meetings} meetings scheduled in total`} icon={<CalendarHeart size={18} />} tone="amber" onClick={() => nav('/crm?stage=Meeting')} />
        <Kpi label="Product sales" value={money(m.revenue, settings)} hint={`${m.salesCount} sale${m.salesCount === 1 ? '' : 's'} · ${rangeLabel}`} icon={<TrendingUp size={18} />} tone="green" onClick={() => nav('/inventory?tab=sales')} />
        <Kpi label="Referral gifts pending" value={m.giftsPending} hint={`${money(m.giftsPending * settings.giftValue, settings)} to review or issue`} icon={<Gift size={18} />} tone="violet" onClick={() => nav('/referrals?gift=open')} />
        <Kpi label="Referral gifts issued" value={m.giftsIssued} hint={`${money(m.giftsIssued * settings.giftValue, settings)} given so far`} icon={<Gift size={18} />} tone="green" onClick={() => nav('/referrals?gift=Issued')} />
        <Kpi label="Equipment in the workshop" value={m.inShop} hint={`${count('Received') + count('Waiting for Assessment')} waiting for assessment`} icon={<Wrench size={18} />} tone="pink" onClick={() => nav('/workshop?flag=active')} />
        <Kpi label="Awaiting customer approval" value={count('Awaiting Customer Approval')} hint="Estimate shared, no answer yet" icon={<Hourglass size={18} />} tone="amber" onClick={() => nav('/workshop?status=Awaiting+Customer+Approval')} />
        <Kpi label="Repairs in progress" value={count('In Progress')} hint={`${count('Queued')} more queued`} icon={<HardHat size={18} />} tone="accent" onClick={() => nav('/technicians')} />
        <Kpi label="Overdue repairs" value={m.overdue} hint={`${m.waitingLong} on site over ${settings.waitingDays} days`} icon={<AlarmClock size={18} />} tone="red" onClick={() => nav('/workshop?flag=overdue')} />
        <Kpi label="Average repair time" value={m.avg ? dur(m.avg) : '—'} hint={`Hands-on · ${m.doneCount} repairs, ${rangeLabel}`} icon={<Timer size={18} />} tone="blue" onClick={() => nav('/reports')} />
        <Kpi label="Repairs completed today" value={m.doneToday} hint="Across both technicians" icon={<CheckCircle2 size={18} />} tone="green" onClick={() => nav('/workshop?flag=donetoday')} />
      </div>

      <div className="bento">
        <Card eyebrow="Sales pipeline" title="Leads by stage" className="b4">
          <BarList items={STAGES.map((s) => ({ label: s, value: stage(s), tone: stageTone[s], onClick: () => nav(`/crm?stage=${encodeURIComponent(s)}&view=table`) }))} />
          <p className="small muted">Deal Won means the referred person purchased Ritello.</p>
        </Card>

        <Card eyebrow="Workshop" title="Work Orders by status" className="b4">
          {m.inShop === 0 ? (
            <Empty icon={<Wrench size={22} />} title="The workshop is empty" body="Receive a Machine or an Iron to start a Work Order." />
          ) : (
            <Donut
              centerValue={m.inShop}
              centerLabel="on site"
              segments={REPAIR_STATUSES.filter((s) => s !== 'Picked Up')
                .map((s) => ({ label: s, value: count(s), color: toneColor[statusTone[s]], onClick: () => nav(`/workshop?status=${encodeURIComponent(s)}`) }))
                .filter((s) => s.value > 0)}
            />
          )}
        </Card>

        <Card
          eyebrow="Inventory"
          title={low.length ? `${low.length} product${low.length > 1 ? 's' : ''} need restocking` : 'Stock levels are healthy'}
          className="b4"
          actions={
            <Btn size="sm" onClick={() => nav('/inventory')}>
              Open inventory
            </Btn>
          }
        >
          {low.length === 0 ? (
            <Empty icon={<PackageX size={22} />} title="Nothing is running low" body="Products at or below their reorder level appear here." />
          ) : (
            <div>
              {low.slice(0, 5).map((p) => (
                <button key={p.id} className="stock-alert" onClick={() => nav(`/inventory?product=${p.id}`)} style={{ color: CAT[p.category].color }}>
                  <CatIcon category={p.category} size={20} />
                  <span className="grow" style={{ color: 'var(--text)' }}>
                    <b>{p.name}</b>
                    <small>Reorder at {p.reorderLevel}</small>
                  </span>
                  <Badge tone={stockTone(p)}>{p.stock <= 0 ? 'Sold out' : `${p.stock} left`}</Badge>
                </button>
              ))}
            </div>
          )}
        </Card>

        {/* Activity comes before the chart so that on narrower screens it pairs with the inventory card instead of sitting alone */}
        <Card
          eyebrow="Live"
          title="Activity"
          className="b4"
          actions={
            <div className="row gap-sm wrap">
              {(['all', 'referral', 'crm', 'inventory', 'workshop', 'warehouse'] as const).map((a) => (
                <button key={a} className={cx('chip chip-sm', feed === a && 'on')} onClick={() => setFeed(a)}>
                  {a === 'all' ? 'All' : areaMeta[a].label}
                </button>
              ))}
            </div>
          }
        >
          {items.length === 0 ? (
            <Empty icon={<Users size={22} />} title="No activity yet" body="Submit a referral, record a sale or receive equipment and it appears here." />
          ) : (
            <ul className="feed">
              {items.map((a) => (
                <li key={a.id}>
                  <button
                    onClick={() => {
                      if (!a.ref) nav(a.area === 'inventory' ? '/inventory' : '/warehouse');
                      else if (a.ref.kind === 'lead') openLead(a.ref.id);
                      else if (a.ref.kind === 'wo') openWO(a.ref.id);
                      else if (a.ref.kind === 'product') nav(`/inventory?product=${a.ref.id}`);
                      else nav('/inventory?tab=sales');
                    }}
                  >
                    <i style={{ background: toneColor[areaMeta[a.area].tone], color: toneColor[areaMeta[a.area].tone] }} />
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
        </Card>

        <Card eyebrow={`Last ${days} days`} title="Referrals, sales and repairs per day" className="b8">
          <Columns
            data={perDay}
            height={260}
            legend={[
              { label: 'Referrals', color: toneColor.accent },
              { label: 'Sales', color: toneColor.green },
              { label: 'Repairs completed', color: toneColor.amber },
            ]}
            onClick={(_, key) => nav(key === 'Referrals' ? '/referrals' : key === 'Sales' ? '/inventory?tab=sales' : '/reports')}
          />
        </Card>
      </div>
    </div>
  );
}
