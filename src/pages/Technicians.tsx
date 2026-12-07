import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Check, CheckCircle2, ExternalLink, HardHat, Lock, MapPin, MessageSquarePlus, Pause, Play, ShieldAlert, Shirt, Wind, Zap } from 'lucide-react';
import { clock, cx, dur, equip, estimateTotal, fmtShort, isOverdue, isPaused, isRunning, isToday, money, useNow, workMs } from '../lib';
import { personaPatch, queueFor, useMe, useStore } from '../store';
import type { WorkOrder } from '../types';
import { Avatar, Btn, Card, Empty, PriorityBadge, confirmDialog, notify, toast, useFilters, useOpeners } from '../ui';
import { CompleteRepairModal } from '../components/WorkOrderDrawer';

export default function Technicians() {
  const { technicians, workOrders, settings, startRepair, pauseRepair, resumeRepair, reorderQueue, overrideStart, addTechNote, updateSettings } = useStore();
  const { values: f, set } = useFilters(['tech'] as const);
  const { openWO } = useOpeners();
  const nav = useNavigate();
  const me = useMe();
  const now = useNow(1000);
  const [completing, setCompleting] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const isTech = me.role === 'Technician';
  const isManager = me.role === 'Manager';
  // a technician only ever sees their own queue; a manager can look at either
  const tech = (isTech ? technicians.find((t) => t.id === me.id) : technicians.find((t) => t.id === f.tech)) ?? technicians[0];
  if (!tech) return <Empty icon={<HardHat size={22} />} title="No technicians configured" body="Add a Technician in Settings." />;

  const queue = queueFor(workOrders, tech.id);
  const active = queue.find((w) => w.status === 'In Progress');
  const current = active ?? queue[0];
  const rest = queue.filter((w) => w.id !== current?.id);
  const queued = queue.filter((w) => w.status === 'Queued');
  const doneToday = workOrders.filter((w) => w.technicianId === tech.id && isToday(w.completedAt));
  const TypeIcon = current?.type === 'Iron' ? Shirt : Wind;

  const override = async (w: WorkOrder) => {
    const go = await confirmDialog({
      title: `Override the queue for ${w.id}?`,
      body: active
        ? `${active.id} is in progress. It will be paused and returned to the queue, and ${w.id} will start now. The override is logged in both Work Orders.`
        : `${w.id} will jump ahead of ${current?.id} and start now. The override is logged in the activity history.`,
      confirmLabel: 'Override and start',
      danger: true,
    });
    if (go) notify(overrideStart(w.id), `Override logged — ${w.id} started`);
  };

  return (
    <div className="stack-lg">
      {isTech ? (
        <section className="tech-me">
          <Avatar name={tech.name} color={tech.color} size={60} />
          <div className="grow">
            <div className="eyebrow">{tech.equipmentType} technician</div>
            <h2>{tech.name}</h2>
            <p className="muted">Work through your repairs from the top. The next task unlocks when you complete the current one.</p>
          </div>
          <div className="tech-me-stats">
            <div>
              <b>{queue.length}</b>
              <small>In your queue</small>
            </div>
            <div>
              <b>{doneToday.length}</b>
              <small>Done today</small>
            </div>
          </div>
        </section>
      ) : (
        <>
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
          <div className="role-banner">
            <ShieldAlert size={18} />
            <span className="grow">
              <b>Manager view.</b> You can reorder tasks that have not started and override the sequence. Overrides are logged. Technicians see only their own queue and cannot skip ahead.
            </span>
            <Btn
              size="sm"
              onClick={() => {
                updateSettings(personaPatch(`tech:${tech.id}`));
                toast(`Now viewing as ${tech.name}`, 'info');
              }}
            >
              See it as {tech.name.split(' ')[0]}
            </Btn>
          </div>
        </>
      )}

      <div className="tech-grid">
        <div className="stack-lg">
          {!current ? (
            <Card>
              <Empty icon={<CheckCircle2 size={24} />} title="The queue is clear" body={`No approved ${tech.equipmentType} repairs are waiting. Approved Work Orders appear here automatically.`} />
            </Card>
          ) : (
            <section className={cx('player', active && (isPaused(active) ? 'paused' : 'running'))}>
              <div className="player-art">
                <span className="player-ring" />
                <div className="player-disc">
                  <TypeIcon size={22} />
                  <b>{clock(workMs(current, now))}</b>
                  <small>{active ? (isRunning(active) ? 'Running' : 'Paused') : 'Ready'}</small>
                </div>
              </div>
              <div className="player-info">
                <div className="eyebrow">{active ? (isPaused(active) ? 'Paused — resume when ready' : 'Now repairing') : 'Up next — ready to start'}</div>
                <h2>{current.id}</h2>
                <h3>
                  {current.type} · {equip(current)}
                </h3>
                <p className="player-issue">{current.issue}</p>
                {current.recommendedRepair && (
                  <p className="muted small">
                    Planned work: {current.recommendedRepair} · {money(estimateTotal(current), settings)}
                  </p>
                )}
                <div className="player-meta">
                  <button className={cx('loc-pill big', !current.locationId && 'none')} onClick={() => current.locationId && nav(`/warehouse?q=${current.id}`)} title="Find it on the warehouse map">
                    <MapPin size={15} />
                    {current.locationId ?? 'No shelf yet'}
                  </button>
                  <PriorityBadge id={current.priority} />
                  <span className={cx('pill-mini', isOverdue(current) ? 'tone-red' : 'tone-neutral')}>
                    {isOverdue(current) ? 'Overdue · ' : 'Due '}
                    {fmtShort(current.dueDate)}
                  </span>
                  <span className="small muted">
                    {current.customerName} · <span className="mono">{current.customerPhone}</span>
                  </span>
                </div>
              </div>

              <div className="player-controls">
                {!active ? (
                  <button className="play-btn" onClick={() => notify(startRepair(current.id), `${current.id} started — timer running`)}>
                    <i>
                      <Play size={26} fill="currentColor" />
                    </i>
                    Start Repair
                  </button>
                ) : (
                  <>
                    <button className="play-btn done" onClick={() => setCompleting(active.id)}>
                      <i>
                        <Check size={28} strokeWidth={3} />
                      </i>
                      Complete Repair
                    </button>
                    {isRunning(active) ? (
                      <button className="round-btn" aria-label="Pause repair" title="Pause" onClick={() => notify(pauseRepair(active.id), 'Repair paused')}>
                        <Pause size={22} fill="currentColor" />
                      </button>
                    ) : (
                      <button className="round-btn" aria-label="Resume repair" title="Resume" onClick={() => notify(resumeRepair(active.id), 'Repair resumed')}>
                        <Play size={22} fill="currentColor" />
                      </button>
                    )}
                  </>
                )}
                <Btn variant="ghost" icon={<ExternalLink size={15} />} onClick={() => openWO(current.id)}>
                  Work Order
                </Btn>
                <div className="player-steps" aria-label={`Task ${doneToday.length + 1} of ${doneToday.length + queue.length} today`}>
                  {doneToday.map((w) => (
                    <i key={w.id} className="done" />
                  ))}
                  <i className="now" />
                  {rest.map((w) => (
                    <i key={w.id} />
                  ))}
                  <span>
                    Task {doneToday.length + 1} of {doneToday.length + queue.length}
                  </span>
                </div>
              </div>
              {active && (
                <div className="note-add" style={{ gridColumn: '1 / -1', width: '100%' }}>
                  <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a repair note…" aria-label="Repair note" />
                  <Btn icon={<MessageSquarePlus size={16} />} disabled={!note.trim()} onClick={() => (addTechNote(active.id, note.trim()), setNote(''), toast('Note saved to the Work Order'))}>
                    Save note
                  </Btn>
                </div>
              )}
            </section>
          )}

          <Card eyebrow={isTech ? 'Locked until the task above is completed' : 'In order of manager priority and due date'} title={`Up next (${rest.length})`}>
            {rest.length === 0 ? (
              <p className="muted small">Nothing else is queued{isTech ? '' : ` for ${tech.name}`}.</p>
            ) : (
              <ol className="playlist">
                {rest.map((w, i) => {
                  const qi = queued.findIndex((x) => x.id === w.id);
                  return (
                    <li key={w.id} className="track locked">
                      <span className="track-num">{i + 2}</span>
                      <button className="track-main" onClick={() => openWO(w.id)}>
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
                      <div className="track-actions">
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

        <Card eyebrow="Today" title={`Completed (${doneToday.length})`}>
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
                {isManager && <span className="small">{w.actualCost != null ? money(w.actualCost, settings) : ''}</span>}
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
              <small>Being assessed</small>
            </div>
          </div>
        </Card>
      </div>

      <CompleteRepairModal woId={completing} onClose={() => setCompleting(null)} />
    </div>
  );
}
