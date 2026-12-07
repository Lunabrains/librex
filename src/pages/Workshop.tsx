import { useMemo } from 'react';
import { AlarmClock, Hourglass, MapPin, PackagePlus, Search, Wrench, X } from 'lucide-react';
import { IN_WORKSHOP, REPAIR_STATUSES, cx, dur, equip, estimateTotal, fmtShort, isOverdue, isToday, isWaitingLong, money, phoneDigits, statusTone, toneColor, workshopMs } from '../lib';
import { getTech, useStore } from '../store';
import type { WorkOrder } from '../types';
import { Avatar, Btn, Card, Empty, PriorityBadge, StatusBadge, openReceive, useFilters, useOpeners } from '../ui';
import { useSort } from '../table';

const FILTERS = ['q', 'type', 'tech', 'status', 'flag', 'pr'] as const;
const FLAG_LABEL: Record<string, string> = {
  active: 'In the workshop',
  assessment: 'Waiting for assessment',
  overdue: 'Overdue repairs',
  waiting: 'Waiting too long',
  donetoday: 'Completed today',
  all: 'All Work Orders',
};

export default function Workshop() {
  const { workOrders, technicians, settings } = useStore();
  const { values: f, set, patch } = useFilters(FILTERS);
  const { openWO } = useOpeners();

  const filtered = useMemo(() => {
    const t = f.q.trim().toLowerCase();
    const digits = phoneDigits(f.q);
    return workOrders.filter((w) => {
      const scope = f.status
        ? w.status === f.status
        : f.flag === 'all'
          ? true
          : f.flag === 'assessment'
            ? w.status === 'Received' || w.status === 'Waiting for Assessment'
            : f.flag === 'overdue'
              ? isOverdue(w)
              : f.flag === 'waiting'
                ? isWaitingLong(w, settings)
                : f.flag === 'donetoday'
                  ? isToday(w.completedAt)
                  : IN_WORKSHOP.includes(w.status);
      return (
        scope &&
        (!t || w.id.toLowerCase().includes(t) || w.customerName.toLowerCase().includes(t) || w.serial.toLowerCase().includes(t) || w.model.toLowerCase().includes(t) || (digits.length > 3 && phoneDigits(w.customerPhone).includes(digits))) &&
        (!f.type || w.type === f.type) &&
        (!f.tech || w.technicianId === f.tech) &&
        (!f.pr || w.priority === f.pr)
      );
    });
  }, [workOrders, settings, f.q, f.type, f.tech, f.status, f.flag, f.pr]);

  const rank = (p: string) => settings.priorities.findIndex((x) => x.id === p);
  const table = useSort<WorkOrder>(
    filtered,
    {
      id: (w) => w.id,
      customer: (w) => w.customerName.toLowerCase(),
      equipment: (w) => `${w.type} ${w.model}`,
      status: (w) => REPAIR_STATUSES.indexOf(w.status),
      priority: (w) => rank(w.priority),
      location: (w) => w.locationId ?? 'ZZ',
      time: (w) => -workshopMs(w),
      estimate: (w) => estimateTotal(w),
    },
    { key: 'id', dir: -1 },
  );

  const inShop = workOrders.filter((w) => IN_WORKSHOP.includes(w.status));
  const scopeLabel = f.status || FLAG_LABEL[f.flag] || FLAG_LABEL.active;
  const anyFilter = !!(f.q || f.type || f.tech || f.status || f.flag || f.pr);

  return (
    <div className="stack-lg">
      <div className="flow" role="group" aria-label="Filter by repair status">
        <button className={cx('flow-step', !f.status && (!f.flag || f.flag === 'active') && 'on')} onClick={() => patch({ status: '', flag: '' })}>
          <b>{inShop.length}</b>
          <span>In the workshop</span>
        </button>
        {REPAIR_STATUSES.map((s) => {
          const n = workOrders.filter((w) => w.status === s).length;
          return (
            <button key={s} className={cx('flow-step', f.status === s && 'on')} onClick={() => patch({ status: f.status === s ? '' : s, flag: '' })} style={{ ['--c' as string]: toneColor[statusTone[s]] }}>
              <b>{n}</b>
              <span>{s}</span>
            </button>
          );
        })}
      </div>

      <Card
        pad={false}
        eyebrow={`${filtered.length} Work Order${filtered.length === 1 ? '' : 's'}`}
        title={scopeLabel}
        actions={
          <Btn variant="primary" icon={<PackagePlus size={16} />} onClick={openReceive}>
            Receive equipment
          </Btn>
        }
      >
        <div className="filters">
          <div className="search inline">
            <Search size={16} />
            <input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Search Work Order, customer, serial" aria-label="Search Work Orders" />
          </div>
          <select className="input input-sm" value={f.type} onChange={(e) => set('type', e.target.value)} aria-label="Equipment type">
            <option value="">Machines and Irons</option>
            <option value="Machine">Machines</option>
            <option value="Iron">Irons</option>
          </select>
          <select className="input input-sm" value={f.tech} onChange={(e) => set('tech', e.target.value)} aria-label="Technician">
            <option value="">All technicians</option>
            {technicians.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select className="input input-sm" value={f.pr} onChange={(e) => set('pr', e.target.value)} aria-label="Priority">
            <option value="">Any priority</option>
            {settings.priorities.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <button className={cx('chip', f.flag === 'overdue' && 'on')} onClick={() => patch({ flag: f.flag === 'overdue' ? '' : 'overdue', status: '' })}>
            <AlarmClock size={14} /> Overdue
          </button>
          <button className={cx('chip', f.flag === 'waiting' && 'on')} onClick={() => patch({ flag: f.flag === 'waiting' ? '' : 'waiting', status: '' })}>
            <Hourglass size={14} /> Over {settings.waitingDays} days
          </button>
          <button className={cx('chip', f.flag === 'all' && 'on')} onClick={() => patch({ flag: f.flag === 'all' ? '' : 'all', status: '' })}>
            Include picked up
          </button>
          {anyFilter && (
            <Btn variant="ghost" size="sm" icon={<X size={14} />} onClick={() => patch({ q: '', type: '', tech: '', status: '', flag: '', pr: '' })}>
              Clear
            </Btn>
          )}
        </div>

        {table.sorted.length === 0 ? (
          <Empty
            icon={<Wrench size={22} />}
            title={workOrders.length === 0 ? 'No equipment has been received yet' : 'No Work Orders match these filters'}
            body={workOrders.length === 0 ? 'Receive a Machine or an Iron to create the first Work Order.' : 'Clear a filter, or pick another status above.'}
            action={
              workOrders.length === 0 ? (
                <Btn variant="primary" onClick={openReceive}>
                  Receive equipment
                </Btn>
              ) : (
                <Btn onClick={() => patch({ q: '', type: '', tech: '', status: '', flag: '', pr: '' })}>Clear filters</Btn>
              )
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {table.th('id', 'Work Order')}
                  {table.th('customer', 'Customer', 'hide-sm')}
                  {table.th('equipment', 'Equipment')}
                  {table.th('status', 'Status')}
                  {table.th('priority', 'Priority', 'hide-md')}
                  {table.th('location', 'Location')}
                  <th className="hide-md">Technician</th>
                  {table.th('time', 'In workshop', 'hide-sm')}
                  {table.th('estimate', 'Estimate', 'hide-lg')}
                </tr>
              </thead>
              <tbody>
                {table.sorted.map((w) => {
                  const tech = getTech(technicians, w.technicianId);
                  const est = estimateTotal(w);
                  return (
                    <tr key={w.id} onClick={() => openWO(w.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && openWO(w.id)}>
                      <td>
                        <b className="mono">{w.id}</b>
                        <small>Received {fmtShort(w.receivedAt)}</small>
                      </td>
                      <td className="hide-sm">
                        {w.customerName}
                        <small className="mono">{w.customerPhone}</small>
                      </td>
                      <td>
                        <b>{w.type}</b>
                        <small>
                          {equip(w)}
                        </small>
                      </td>
                      <td>
                        <StatusBadge status={w.status} />
                        {isOverdue(w) && <small className="text-red">Overdue · due {fmtShort(w.dueDate)}</small>}
                      </td>
                      <td className="hide-md">
                        <PriorityBadge id={w.priority} />
                      </td>
                      <td>
                        <span className={cx('loc-pill', !w.locationId && 'none')}>
                          <MapPin size={13} />
                          {w.locationId ?? (w.status === 'Picked Up' ? 'Released' : 'Unassigned')}
                        </span>
                      </td>
                      <td className="hide-md">
                        <span className="row gap-sm">
                          {tech && <Avatar name={tech.name} color={tech.color} size={24} />}
                          {tech?.name.split(' ')[0] ?? '—'}
                        </span>
                      </td>
                      <td className="hide-sm">
                        <span className={cx(isWaitingLong(w, settings) && 'text-red')}>{dur(workshopMs(w))}</span>
                      </td>
                      <td className="hide-lg">{est ? money(est, settings) : <span className="muted">—</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
