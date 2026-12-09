import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CAT } from '../catalog';
import { BarChart3, Wrench } from 'lucide-react';
import { DAY, GIFT_STATUSES, IN_WORKSHOP, PRODUCT_CATEGORIES, REPAIR_STATUSES, isLowStock, STAGES, dayKey, daysSince, dur, estimateTotal, fmtShort, giftTone, money, stageTone, statusTone, toneColor, workMs } from '../lib';
import { getTech, useStore } from '../store';
import type { Lead, WorkOrder } from '../types';
import { BarList, Card, Columns, Donut, Empty, GiftBadge, Modal, Seg, StageBadge, StatusBadge, useOpeners } from '../ui';

interface Records {
  title: string;
  leads?: Lead[];
  wos?: WorkOrder[];
}

export default function Reports() {
  const { workOrders, leads, events, reps, technicians, settings, submissions, sales, products } = useStore();
  const nav = useNavigate();
  const { openLead, openWO } = useOpeners();
  const [range, setRange] = useState<'7' | '14' | '30' | 'all'>('14');
  const [bucket, setBucket] = useState<'day' | 'week'>('day');
  const [tech, setTech] = useState('');
  const [type, setType] = useState('');
  const [rep, setRep] = useState('');
  const [waitDays, setWaitDays] = useState(settings.waitingDays);
  const [records, setRecords] = useState<Records | null>(null);

  const since = range === 'all' ? 0 : Date.now() - Number(range) * DAY;
  const wos = useMemo(() => workOrders.filter((w) => (!tech || w.technicianId === tech) && (!type || w.type === type)), [workOrders, tech, type]);
  const done = useMemo(() => wos.filter((w) => w.completedAt && new Date(w.completedAt).getTime() >= since), [wos, since]);
  const ls = useMemo(() => leads.filter((l) => (!rep || l.repId === rep) && new Date(l.createdAt).getTime() >= since), [leads, rep, since]);
  const onSite = wos.filter((w) => IN_WORKSHOP.includes(w.status));

  /* inventory and product sales */
  const sold = useMemo(() => sales.filter((s) => (!rep || s.repId === rep) && new Date(s.at).getTime() >= since), [sales, rep, since]);
  const topProducts = useMemo(() => {
    const by: Record<string, { units: number; revenue: number }> = {};
    sold.forEach((s) =>
      s.items.forEach((i) => {
        by[i.productId] = by[i.productId] ?? { units: 0, revenue: 0 };
        by[i.productId].units += i.qty;
        by[i.productId].revenue += i.qty * i.unitPrice;
      }),
    );
    return Object.entries(by)
      .map(([pid, v]) => ({ id: pid, name: products.find((p) => p.id === pid)?.name ?? 'Removed product', category: products.find((p) => p.id === pid)?.category ?? ('Accessory' as const), ...v }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 7);
  }, [sold, products]);
  const lowStock = products.filter(isLowStock).sort((a, b) => a.stock - b.stock);

  /* repairs completed per technician per day / week */
  const completedSeries = useMemo(() => {
    const spanDays = range === 'all' ? 28 : Number(range);
    const n = bucket === 'day' ? Math.min(spanDays, 14) : Math.max(1, Math.ceil(spanDays / 7));
    const size = bucket === 'day' ? DAY : 7 * DAY;
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    return Array.from({ length: n }, (_, i) => {
      const hi = end.getTime() - (n - 1 - i) * size;
      const lo = hi - size;
      const inB = done.filter((w) => {
        const t = new Date(w.completedAt!).getTime();
        return t > lo && t <= hi;
      });
      const label = bucket === 'day' ? new Date(hi).toLocaleDateString('en-GB', { day: 'numeric', month: 'numeric' }) : `${fmtShort(new Date(lo + DAY).toISOString())}`;
      return { label, items: inB, segments: technicians.map((t) => ({ key: t.name, value: inB.filter((w) => w.technicianId === t.id).length, color: t.color })) };
    });
  }, [done, bucket, range, technicians]);

  const avg = (list: WorkOrder[], fn: (w: WorkOrder) => number) => (list.length ? list.reduce((a, w) => a + fn(w), 0) / list.length : 0);
  const turnaround = (w: WorkOrder) => new Date(w.completedAt!).getTime() - new Date(w.receivedAt).getTime();
  const byType = (['Machine', 'Iron'] as const).map((t) => ({ t, list: done.filter((w) => w.type === t) }));

  const awaiting = wos.filter((w) => w.status === 'Awaiting Customer Approval').sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
  const waiting = onSite.filter((w) => daysSince(w.receivedAt) > waitDays).sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));

  /* pipeline conversion */
  const total = ls.length;
  const contacted = ls.filter((l) => l.stage !== 'New Lead').length;
  const meeting = ls.filter((l) => l.stage === 'Meeting' || l.stage === 'Deal Won' || l.meetings.length > 0).length;
  const won = ls.filter((l) => l.stage === 'Deal Won').length;
  const lost = ls.filter((l) => l.stage === 'Deal Lost').length;
  const pct = (n: number) => (total ? `${n} · ${Math.round((n / total) * 100)}%` : '0');

  const rangeLabel = range === 'all' ? 'All time' : `Last ${range} days`;

  return (
    <div className="stack-lg">
      <Card pad={false}>
        <div className="filters">
          <Seg
            label="Date range"
            value={range}
            onChange={setRange}
            options={[
              { id: '7', label: '7 days' },
              { id: '14', label: '14 days' },
              { id: '30', label: '30 days' },
              { id: 'all', label: 'All time' },
            ]}
          />
          <select className="input input-sm" value={tech} onChange={(e) => setTech(e.target.value)} aria-label="Technician">
            <option value="">All technicians</option>
            {technicians.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select className="input input-sm" value={type} onChange={(e) => setType(e.target.value)} aria-label="Equipment type">
            <option value="">Machines and Irons</option>
            <option value="Machine">Machines</option>
            <option value="Iron">Irons</option>
          </select>
          <select className="input input-sm" value={rep} onChange={(e) => setRep(e.target.value)} aria-label="Sales Representative">
            <option value="">All Sales Representatives</option>
            {reps.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <span className="grow" />
          <span className="small muted">Click any bar, segment or row to see the records behind it.</span>
        </div>
      </Card>

      <h3 className="section-title">Workshop</h3>
      <div className="grid-2">
        <Card
          eyebrow={rangeLabel}
          title="Repairs completed per Technician"
          actions={
            <Seg
              label="Group by"
              value={bucket}
              onChange={setBucket}
              options={[
                { id: 'day', label: 'Per day' },
                { id: 'week', label: 'Per week' },
              ]}
            />
          }
        >
          {done.length === 0 ? (
            <Empty icon={<Wrench size={22} />} title="No completed repairs in this period" />
          ) : (
            <Columns
              data={completedSeries}
              legend={technicians.map((t) => ({ label: t.name, color: t.color }))}
              onClick={(label, key, i) => setRecords({ title: `${key} — completed ${bucket === 'day' ? 'on' : 'in the week of'} ${label}`, wos: completedSeries[i].items.filter((w) => getTech(technicians, w.technicianId)?.name === key) })}
            />
          )}
        </Card>

        <Card eyebrow={rangeLabel} title="Repair time and turnaround">
          <div className="money-row">
            <div>
              <span className="eyebrow">Avg hands-on repair</span>
              <b>{done.length ? dur(avg(done, (w) => workMs(w))) : '—'}</b>
            </div>
            <div>
              <span className="eyebrow">Avg workshop turnaround</span>
              <b>{done.length ? dur(avg(done, turnaround)) : '—'}</b>
            </div>
            <div>
              <span className="eyebrow">Repairs completed</span>
              <b>{done.length}</b>
            </div>
          </div>
          <div className="eyebrow" style={{ marginTop: 18 }}>
            Average active repair time by equipment type
          </div>
          <BarList
            items={byType.map(({ t, list }) => ({
              label: t,
              value: avg(list, (w) => workMs(w)),
              display: list.length ? dur(avg(list, (w) => workMs(w))) : '—',
              tone: t === 'Machine' ? 'amber' : 'pink',
              onClick: () => setRecords({ title: `${t} repairs completed · ${rangeLabel.toLowerCase()}`, wos: list }),
            }))}
          />
          <div className="eyebrow" style={{ marginTop: 18 }}>
            Total turnaround (received → repair complete)
          </div>
          <BarList
            items={byType.map(({ t, list }) => ({
              label: t,
              value: avg(list, turnaround),
              display: list.length ? dur(avg(list, turnaround)) : '—',
              tone: 'violet',
              onClick: () => setRecords({ title: `${t} turnaround · ${rangeLabel.toLowerCase()}`, wos: list }),
            }))}
          />
        </Card>

        <Card eyebrow="Right now" title="Work in progress by status">
          {onSite.length === 0 ? (
            <Empty icon={<Wrench size={22} />} title="Nothing in the workshop" />
          ) : (
            <BarList
              items={REPAIR_STATUSES.filter((s) => s !== 'Picked Up').map((s) => {
                const list = wos.filter((w) => w.status === s);
                return { label: s, value: list.length, tone: statusTone[s], onClick: list.length ? () => setRecords({ title: `Work Orders — ${s}`, wos: list }) : undefined };
              })}
            />
          )}
        </Card>

        <div className="stack-lg">
          <Card eyebrow="Right now" title={`Awaiting customer approval (${awaiting.length})`}>
            {awaiting.length === 0 && <p className="muted small">No estimates are waiting for a customer decision.</p>}
            {awaiting.map((w) => (
              <button key={w.id} className="list-row clickable" onClick={() => openWO(w.id)}>
                <span className="grow">
                  <b className="mono">{w.id}</b>
                  <small>
                    {w.customerName} · {w.model}
                  </small>
                </span>
                <span className="small">{money(estimateTotal(w), settings)}</span>
                <span className="small muted">{Math.floor(daysSince(w.approvals.slice(-1)[0]?.at ?? w.receivedAt))}d waiting</span>
              </button>
            ))}
          </Card>
          <Card
            eyebrow="Right now"
            title={`In the warehouse more than ${waitDays} days (${waiting.length})`}
            actions={
              <label className="row gap-sm small muted">
                Days
                <input className="input input-sm num" type="number" min={1} max={60} value={waitDays} onChange={(e) => setWaitDays(Math.max(1, Number(e.target.value) || 1))} aria-label="Days threshold" />
              </label>
            }
          >
            {waiting.length === 0 && <p className="muted small">Nothing has been on site longer than {waitDays} days.</p>}
            {waiting.map((w) => (
              <button key={w.id} className="list-row clickable" onClick={() => openWO(w.id)}>
                <span className="grow">
                  <b className="mono">{w.id}</b>
                  <small>
                    {w.model} · {w.locationId ?? 'Unassigned'}
                  </small>
                </span>
                <StatusBadge status={w.status} />
                <span className="small text-red">{Math.floor(daysSince(w.receivedAt))}d</span>
              </button>
            ))}
          </Card>
        </div>
      </div>

      <h3 className="section-title">Inventory &amp; product sales</h3>
      <div className="grid-2">
        <Card eyebrow={rangeLabel} title="Product sales">
          <div className="money-row">
            <div>
              <span className="eyebrow">Revenue</span>
              <b>{money(sold.reduce((a, s) => a + s.total, 0), settings)}</b>
            </div>
            <div>
              <span className="eyebrow">Sales</span>
              <b>{sold.length}</b>
            </div>
            <div>
              <span className="eyebrow">Average sale</span>
              <b>{sold.length ? money(Math.round(sold.reduce((a, s) => a + s.total, 0) / sold.length), settings) : '—'}</b>
            </div>
          </div>
          <div className="eyebrow" style={{ marginTop: 18 }}>
            Revenue by Sales Representative
          </div>
          <BarList
            items={reps.map((r) => {
              const v = sold.filter((s) => s.repId === r.id).reduce((a, s) => a + s.total, 0);
              return { label: r.name, value: v, color: r.color, display: money(v, settings), onClick: () => nav('/inventory?tab=sales') };
            })}
          />
        </Card>

        <Card eyebrow={rangeLabel} title="Best-selling products">
          {topProducts.length === 0 ? (
            <Empty icon={<BarChart3 size={22} />} title="No product sales in this period" />
          ) : (
            <BarList
              items={topProducts.map((t) => ({
                label: t.name,
                value: t.revenue,
                color: CAT[t.category].color,
                display: `${t.units} sold · ${money(t.revenue, settings)}`,
                onClick: () => nav(`/inventory?product=${t.id}`),
              }))}
            />
          )}
        </Card>

        <Card eyebrow="Right now" title={`Low or out of stock (${lowStock.length})`}>
          {lowStock.length === 0 && <p className="muted small">Every product is above its reorder level.</p>}
          {lowStock.map((p) => (
            <button key={p.id} className="list-row clickable" onClick={() => nav(`/inventory?product=${p.id}`)}>
              <span className="grow">
                <b>{p.name}</b>
                <small>
                  {p.category} · reorder at {p.reorderLevel}
                </small>
              </span>
              <span className={`small ${p.stock <= 0 ? 'text-red' : ''}`}>{p.stock <= 0 ? 'Sold out' : `${p.stock} left`}</span>
            </button>
          ))}
        </Card>

        <Card eyebrow="Right now" title="Stock value by category">
          <BarList
            items={PRODUCT_CATEGORIES.map((c) => {
              const v = products.filter((p) => p.category === c).reduce((a, p) => a + p.stock * p.cost, 0);
              return { label: CAT[c].plural, value: v, color: CAT[c].color, display: money(v, settings), onClick: () => nav(`/inventory?cat=${encodeURIComponent(c)}`) };
            })}
          />
          <p className="small muted" style={{ marginTop: 12 }}>
            At unit cost. Selling value: <b>{money(products.reduce((a, p) => a + p.stock * p.price, 0), settings)}</b>
          </p>
        </Card>
      </div>

      <h3 className="section-title">Referrals &amp; sales</h3>
      <div className="grid-2">
        <Card eyebrow={rangeLabel} title="Sales pipeline conversion">
          {total === 0 ? (
            <Empty icon={<BarChart3 size={22} />} title="No leads in this period" />
          ) : (
            <>
              <BarList
                max={total}
                items={[
                  { label: 'New Lead (all leads)', value: total, display: pct(total), tone: stageTone['New Lead'], onClick: () => setRecords({ title: 'All leads in the period', leads: ls }) },
                  { label: 'Reached Contacted', value: contacted, display: pct(contacted), tone: stageTone.Contacted, onClick: () => setRecords({ title: 'Leads that were contacted', leads: ls.filter((l) => l.stage !== 'New Lead') }) },
                  { label: 'Reached Meeting', value: meeting, display: pct(meeting), tone: stageTone.Meeting, onClick: () => setRecords({ title: 'Leads that reached a meeting', leads: ls.filter((l) => l.stage === 'Meeting' || l.stage === 'Deal Won' || l.meetings.length > 0) }) },
                  { label: 'Deal Won', value: won, display: pct(won), tone: stageTone['Deal Won'], onClick: () => setRecords({ title: 'Deal Won — purchased Ritello', leads: ls.filter((l) => l.stage === 'Deal Won') }) },
                  { label: 'Deal Lost', value: lost, display: pct(lost), tone: stageTone['Deal Lost'], onClick: () => setRecords({ title: 'Deal Lost', leads: ls.filter((l) => l.stage === 'Deal Lost') }) },
                ]}
              />
              <p className="small muted" style={{ marginTop: 12 }}>
                Win rate on closed deals: <b>{won + lost ? `${Math.round((won / (won + lost)) * 100)}%` : '—'}</b>
              </p>
            </>
          )}
        </Card>

        <Card eyebrow={rangeLabel} title="Referral submissions and leads by event">
          {events.length === 0 ? (
            <Empty icon={<BarChart3 size={22} />} title="No events yet" />
          ) : (
            <Columns
              data={[...events]
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((e) => {
                  const list = ls.filter((l) => l.eventId === e.id);
                  return {
                    label: fmtShort(e.date),
                    segments: [
                      { key: 'Deal Won', value: list.filter((l) => l.stage === 'Deal Won').length, color: toneColor.green },
                      { key: 'In pipeline', value: list.filter((l) => l.stage !== 'Deal Won' && l.stage !== 'Deal Lost').length, color: toneColor.accent },
                      { key: 'Deal Lost', value: list.filter((l) => l.stage === 'Deal Lost').length, color: toneColor.red },
                    ],
                  };
                })}
              legend={[
                { label: 'Deal Won', color: toneColor.green },
                { label: 'In pipeline', color: toneColor.accent },
                { label: 'Deal Lost', color: toneColor.red },
              ]}
              onClick={(label, key, i) => {
                const e = [...events].sort((a, b) => a.date.localeCompare(b.date))[i];
                const list = ls.filter((l) => l.eventId === e.id && (key === 'In pipeline' ? l.stage !== 'Deal Won' && l.stage !== 'Deal Lost' : l.stage === key));
                setRecords({ title: `${e.name} — ${key}`, leads: list });
              }}
            />
          )}
          <table className="table compact" style={{ marginTop: 14 }}>
            <thead>
              <tr>
                <th>Event</th>
                <th>Submissions</th>
                <th>Leads</th>
                <th>Won</th>
              </tr>
            </thead>
            <tbody>
              {[...events]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((e) => {
                  const list = ls.filter((l) => l.eventId === e.id);
                  return (
                    <tr key={e.id} onClick={() => setRecords({ title: e.name, leads: list })} tabIndex={0}>
                      <td>
                        {e.name}
                        <small>{fmtShort(e.date)}</small>
                      </td>
                      <td>{submissions.filter((s) => s.eventId === e.id && (!rep || s.repId === rep)).length}</td>
                      <td>{list.length}</td>
                      <td>{list.filter((l) => l.stage === 'Deal Won').length}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </Card>

        <Card eyebrow={`${money(settings.giftValue, settings)} per qualifying referral`} title="Referral gifts">
          <Donut
            centerValue={ls.filter((l) => l.giftStatus !== 'Not qualified').length}
            centerLabel="in progress"
            segments={GIFT_STATUSES.filter((g) => g !== 'Not qualified').map((g) => {
              const list = ls.filter((l) => l.giftStatus === g);
              return { label: `${g} · ${money(list.length * settings.giftValue, settings)}`, value: list.length, color: toneColor[giftTone[g]], onClick: () => setRecords({ title: `Referral gifts — ${g}`, leads: list }) };
            })}
          />
        </Card>

        <Card eyebrow={rangeLabel} title="Leads by Sales Representative">
          <BarList
            items={reps.map((r) => {
              const list = ls.filter((l) => l.repId === r.id);
              return { label: r.name, value: list.length, color: r.color, display: `${list.length} · ${list.filter((l) => l.stage === 'Deal Won').length} won`, onClick: () => setRecords({ title: `${r.name} — leads`, leads: list }) };
            })}
          />
        </Card>
      </div>

      <Modal open={!!records} onClose={() => setRecords(null)} title={records?.title ?? ''} eyebrow="Underlying records" size="md">
        {records && (records.leads?.length ?? 0) + (records.wos?.length ?? 0) === 0 && <p className="muted">No records.</p>}
        {records?.wos?.map((w) => (
          <button
            key={w.id}
            className="list-row clickable"
            onClick={() => {
              setRecords(null);
              openWO(w.id);
            }}
          >
            <span className="grow">
              <b className="mono">{w.id}</b>
              <small>
                {w.type} · {w.model} · {w.customerName}
              </small>
            </span>
            {w.completedAt && <span className="small muted">{dur(workMs(w))} hands-on</span>}
            <StatusBadge status={w.status} />
          </button>
        ))}
        {records?.leads?.map((l) => (
          <button
            key={l.id}
            className="list-row clickable"
            onClick={() => {
              setRecords(null);
              openLead(l.id);
            }}
          >
            <span className="grow">
              <b>{l.name}</b>
              <small>
                via {l.referrerName} · {reps.find((r) => r.id === l.repId)?.name}
              </small>
            </span>
            <StageBadge stage={l.stage} />
            {l.giftStatus !== 'Not qualified' && <GiftBadge status={l.giftStatus} />}
          </button>
        ))}
      </Modal>
    </div>
  );
}
