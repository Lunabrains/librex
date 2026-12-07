import { useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, ExternalLink, HardHat, Lock, MapPin, MessageSquarePlus, Pause, Play, ShieldAlert, Timer, Zap } from 'lucide-react';
import { clock, cx, dur, equip, estimateTotal, fmtShort, isOverdue, isPaused, isRunning, isToday, money, useNow, workMs } from '../lib';
import { queueFor, useStore } from '../store';
import type { WorkOrder } from '../types';
import { Avatar, Btn, Card, Empty, PriorityBadge, confirmDialog, notify, toast, useFilters, useOpeners } from '../ui';
import { CompleteRepairModal } from '../components/WorkOrderDrawer';

export default function Technicians() {
  const { technicians, workOrders, settings, startRepair, pauseRepair, resumeRepair, reorderQueue, overrideStart, addTechNote, updateSettings } = useStore();
  const { values: f, set } = useFilters(['tech'] as const);
  const { openWO } = useOpeners();
  const now = useNow(1000);
  const [completing, setCompleting] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const tech = technicians.find((t) => t.id === f.tech) ?? technicians[0];
  const isManager = settings.role === 'Manager';
  if (!tech) return <Empty icon={<HardHat size={22} />} title="No technicians configured" body="Add a Technician in Settings." />;

  const queue = queueFor(workOrders, tech.id);
  const active = queue.find((w) => w.status === 'In Progress');
  const current = active ?? queue[0];
  const rest = queue.filter((w) => w.id !== current?.id);
  const doneToday = workOrders.filter((w) => w.technicianId === tech.id && isToday(w.completedAt));

  const override = async (w: WorkOrder) => {
    const okGo = await confirmDialog({
      title: `Override the queue for ${w.id}?`,
      body: active
        ? `${active.id} is in progress. It will be paused and returned to the queue, and ${w.id} will start now. The override is logged in both Work Orders.`
        : `${w.id} will jump ahead of ${current?.id} and start now. The override is logged in the activity history.`,
      confirmLabel: 'Override and start',
      danger: true,
    });
    if (okGo) notify(overrideStart(w.id), `Override logged — ${w.id} started`);
  };

  return (
    <div className="stack-lg">
      <div className="tech-switch">
        {technicians.map((t) => {
          const q = queueFor(workOrders, t.id);
          const a = q.find((w) => w.status === 'In Progress');
          return (
            <button key={t.id} className={cx('tech-tab', t.id === tech.id && 'on')} onClick={() => set('tech', t.id)} aria-pressed={t.id === tech.id}>
              <Avatar name={t.name} color={t.color} size={44} />
              <span className="grow">
                <b>{t.name}</b>
                <small>
                  {t.equipmentType} technician · {q.length} in queue
                </small>
              </span>
              <span className={cx('pill-mini', a ? 'tone-accent' : 'tone-neutral')}>{a ? 'Working' : 'Idle'}</span>
            </button>
          );
        })}
      </div>

      <div className={cx('role-banner', isManager && 'manager')}>
        {isManager ? <ShieldAlert size={18} /> : <Lock size={18} />}
        <span className="grow">
          {isManager ? (
            <>
              <b>Manager view.</b> You can reorder tasks that have not started and override the sequence. Overrides are logged.
            </>
          ) : (
            <>
              <b>Technician view.</b> Tasks are done strictly in order — the next one unlocks when the current repair is completed.
            </>
          )}
        </span>
        <Btn size="sm" onClick={() => (updateSettings({ role: isManager ? 'Technician' : 'Manager' }), toast(`Now viewing as ${isManager ? 'Technician' : 'Manager'}`, 'info'))}>
          View as {isManager ? 'Technician' : 'Manager'}
        </Btn>
      </div>

      <div className="tech-grid">
        <div className="stack-lg">
          {!current ? (
            <Card>
              <Empty icon={<CheckCircle2 size={24} />} title="The queue is clear" body={`No approved ${tech.equipmentType} repairs are waiting. Approved Work Orders appear here automatically.`} />
            </Card>
          ) : (
            <section className={cx('current', active && 'running', active && isPaused(active) && 'paused')}>
              <header className="row between wrap gap">
                <div>
                  <div className="eyebrow">{active ? (isPaused(active) ? 'Current task · paused' : 'Current task · in progress') : 'Up next · ready to start'}</div>
                  <h2 className="mono">{current.id}</h2>
                </div>
                <div className="row gap-sm wrap">
                  <PriorityBadge id={current.priority} />
                  {isOverdue(current) && <span className="pill-mini tone-red">Overdue</span>}
                  <Btn size="sm" variant="ghost" icon={<ExternalLink size={15} />} onClick={() => openWO(current.id)}>
                    Work Order
                  </Btn>
                </div>
              </header>

              <div className="current-body">
                <div className="current-info">
                  <h3>
                    {current.type} · {equip(current)}
                  </h3>
                  <p className="muted">
                    {current.customerName} · <span className="mono">{current.customerPhone}</span>
                  </p>
                  <dl className="current-dl">
                    <dt>Reported issue</dt>
                    <dd>{current.issue}</dd>
                    <dt>Estimated work</dt>
                    <dd>
                      {current.recommendedRepair || 'See assessment'} <span className="muted">· {money(estimateTotal(current), settings)}</span>
                    </dd>
                    <dt>Warehouse Location</dt>
                    <dd>
                      <span className={cx('loc-pill big', !current.locationId && 'none')}>
                        <MapPin size={15} />
                        {current.locationId ?? 'Unassigned'}
                      </span>
                    </dd>
                    <dt>Due</dt>
                    <dd>{fmtShort(current.dueDate)}</dd>
                  </dl>
                </div>
                <div className="current-timer">
                  <Timer size={18} />
                  <b className="mono">{clock(workMs(current, now))}</b>
                  <small>{active ? (isRunning(active) ? 'Hands-on time · running' : 'Hands-on time · paused') : 'Timer starts with the repair'}</small>
                </div>
              </div>

              <div className="current-actions">
                {!active ? (
                  <Btn variant="primary" size="xl" icon={<Play size={22} />} onClick={() => notify(startRepair(current.id), `${current.id} started — timer running`)}>
                    Start Repair
                  </Btn>
                ) : (
                  <>
                    <Btn variant="primary" size="xl" icon={<CheckCircle2 size={22} />} onClick={() => setCompleting(active.id)}>
                      Complete Repair
                    </Btn>
                    {isRunning(active) ? (
                      <Btn size="xl" icon={<Pause size={20} />} onClick={() => notify(pauseRepair(active.id), 'Repair paused')}>
                        Pause
                      </Btn>
                    ) : (
                      <Btn size="xl" variant="light" icon={<Play size={20} />} onClick={() => notify(resumeRepair(active.id), 'Repair resumed')}>
                        Resume
                      </Btn>
                    )}
                  </>
                )}
              </div>
              {active && (
                <div className="note-add">
                  <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a repair note…" aria-label="Repair note" />
                  <Btn icon={<MessageSquarePlus size={16} />} disabled={!note.trim()} onClick={() => (addTechNote(active.id, note.trim()), setNote(''), toast('Note saved to the Work Order'))}>
                    Save note
                  </Btn>
                </div>
              )}
            </section>
          )}

          <Card eyebrow="In order of manager priority and due date" title={`Next tasks (${rest.length})`}>
            {rest.length === 0 ? (
              <p className="muted small">Nothing else is queued for {tech.name}.</p>
            ) : (
              <ol className="queue">
                {rest.map((w, i) => {
                  const queued = queue.filter((x) => x.status === 'Queued');
                  const qi = queued.findIndex((x) => x.id === w.id);
                  return (
                    <li key={w.id} className="queue-item locked">
                      <span className="queue-pos">{i + 2}</span>
                      <button className="queue-main" onClick={() => openWO(w.id)}>
                        <span className="row gap-sm wrap">
                          <b className="mono">{w.id}</b>
                          <PriorityBadge id={w.priority} />
                          {isOverdue(w) && <span className="pill-mini tone-red">Overdue</span>}
                          {w.sessions.length > 0 && <span className="pill-mini tone-amber">Interrupted · {dur(workMs(w))} done</span>}
                        </span>
                        <span>
                          {w.type} · {w.model} — {w.issue}
                        </span>
                        <small>
                          {w.customerName} · due {fmtShort(w.dueDate)} · <MapPin size={12} /> {w.locationId ?? 'Unassigned'}
                        </small>
                      </button>
                      <div className="queue-actions">
                        {isManager && (
                          <>
                            <Btn size="sm" variant="ghost" icon={<ArrowUp size={16} />} aria-label={`Move ${w.id} up`} disabled={qi <= 0} onClick={() => notify(reorderQueue(w.id, -1), `${w.id} moved up`)} />
                            <Btn size="sm" variant="ghost" icon={<ArrowDown size={16} />} aria-label={`Move ${w.id} down`} disabled={qi < 0 || qi >= queued.length - 1} onClick={() => notify(reorderQueue(w.id, 1), `${w.id} moved down`)} />
                            <Btn size="sm" icon={<Zap size={15} />} onClick={() => override(w)}>
                              Override
                            </Btn>
                          </>
                        )}
                        <Btn size="sm" variant="ghost" icon={<Lock size={15} />} onClick={() => notify(startRepair(w.id))} title="Locked until the current task is completed">
                          Locked
                        </Btn>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
            {isManager && rest.length > 0 && <p className="small muted">Reorder Queue: use the arrows to change the order of tasks that have not started. The current task always stays first.</p>}
          </Card>
        </div>

        <Card eyebrow="Today" title={`Completed (${doneToday.length})`} className="done-card">
          {doneToday.length === 0 ? (
            <p className="muted small">No repairs completed yet today.</p>
          ) : (
            doneToday.map((w) => (
              <button key={w.id} className="list-row clickable" onClick={() => openWO(w.id)}>
                <CheckCircle2 size={16} className="text-green" />
                <span className="grow">
                  <b className="mono">{w.id}</b>
                  <small>
                    {w.model} · {dur(workMs(w))} hands-on
                  </small>
                </span>
                <span className="small">{w.actualCost != null ? money(w.actualCost, settings) : ''}</span>
              </button>
            ))
          )}
          <hr />
          <div className="mini-stats">
            <div>
              <b>{queue.length}</b>
              <small>In queue</small>
            </div>
            <div>
              <b>{dur(doneToday.reduce((a, w) => a + workMs(w), 0) + (active ? workMs(active, now) : 0))}</b>
              <small>Hands-on today</small>
            </div>
            <div>
              <b>{workOrders.filter((w) => w.technicianId === tech.id && (w.status === 'Received' || w.status === 'Waiting for Assessment')).length}</b>
              <small>To assess</small>
            </div>
          </div>
        </Card>
      </div>

      <CompleteRepairModal woId={completing} onClose={() => setCompleting(null)} />
    </div>
  );
}
