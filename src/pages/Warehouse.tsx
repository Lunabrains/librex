import { useEffect, useMemo, useState } from 'react';
import type React from 'react';
import { Ban, Bookmark, Boxes, ExternalLink, Eye, Grid3x3, List, MapPin, MoveRight, PackageOpen, Search, Shirt, Wind, X } from 'lucide-react';
import { IN_WORKSHOP, cx, daysSince, dur, equip, fmtShort, workshopMs } from '../lib';
import { getTech, occupantOf, useMe, useStore } from '../store';
import type { WLocation, WorkOrder } from '../types';
import { Btn, Card, Empty, Field, Modal, Seg, StatusBadge, notify, toast, useFilters, useOpeners } from '../ui';
import MoveDialog from '../components/MoveDialog';

const FILTERS = ['q', 'type', 'status', 'tech', 'age', 'view'] as const;
const TypeIcon = ({ type, size = 16 }: { type: string; size?: number }) => (type === 'Iron' ? <Shirt size={size} /> : <Wind size={size} />);

export default function Warehouse() {
  const { workOrders, locations, technicians, settings, setLocationState, moveEquipment } = useStore();
  const { values: f, set, patch } = useFilters(FILTERS);
  const { openWO } = useOpeners();
  const [locId, setLocId] = useState<string | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  const me = useMe();
  /** Technicians can look up where equipment is, but only a manager moves it or changes a shelf. */
  const viewOnly = me.role === 'Technician';
  // the racks lean a few degrees toward the pointer, for depth
  const onScene = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--sx', `${((e.clientX - r.left) / r.width - 0.5) * 5}deg`);
    e.currentTarget.style.setProperty('--sy', `${((e.clientY - r.top) / r.height - 0.5) * 4}deg`);
  };
  const view = (f.view || 'map') as 'map' | 'list';

  const onSite = useMemo(() => workOrders.filter((w) => IN_WORKSHOP.includes(w.status)), [workOrders]);
  const unassigned = onSite.filter((w) => !w.locationId);
  const filtering = !!(f.q || f.type || f.status || f.tech || f.age);
  const matches = (w: WorkOrder) => {
    const t = f.q.trim().toLowerCase();
    return (
      (!t || w.id.toLowerCase().includes(t) || w.id.replace(/\D/g, '').includes(t) || w.serial.toLowerCase().includes(t) || w.customerName.toLowerCase().includes(t)) &&
      (!f.type || w.type === f.type) &&
      (!f.status || w.status === f.status) &&
      (!f.tech || w.technicianId === f.tech) &&
      (!f.age || daysSince(w.receivedAt) > Number(f.age))
    );
  };
  const found = filtering ? onSite.filter(matches) : [];
  const racks = [...new Set(locations.map((l) => l.rack))];
  const stats = {
    total: locations.length,
    occupied: locations.filter((l) => occupantOf(workOrders, l.id)).length,
    reserved: locations.filter((l) => l.state === 'reserved' && !occupantOf(workOrders, l.id)).length,
    blocked: locations.filter((l) => l.state === 'blocked').length,
  };
  const empty = stats.total - stats.occupied - stats.reserved - stats.blocked;
  const statuses = [...new Set(onSite.map((w) => w.status))];

  // bring a single search hit into view
  useEffect(() => {
    if (found.length === 1 && found[0].locationId && view === 'map') document.getElementById(`slot-${found[0].locationId}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.q, found.length]);

  const loc = locations.find((l) => l.id === locId) ?? null;

  return (
    <div className="stack-lg">
      <Card pad={false}>
        <div className="filters">
          <div className="search inline wide">
            <Search size={16} />
            <input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Find equipment: Work Order, barcode, serial or customer" aria-label="Find equipment" />
            {f.q && (
              <button className="clear-x" aria-label="Clear search" onClick={() => set('q', '')}>
                <X size={14} />
              </button>
            )}
          </div>
          <select className="input input-sm" value={f.type} onChange={(e) => set('type', e.target.value)} aria-label="Equipment type">
            <option value="">Machines and Irons</option>
            <option value="Machine">Machines</option>
            <option value="Iron">Irons</option>
          </select>
          <select className="input input-sm" value={f.status} onChange={(e) => set('status', e.target.value)} aria-label="Repair status">
            <option value="">Any repair status</option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          {viewOnly ? (
            <button className={cx('chip', f.tech === me.id && 'on')} onClick={() => set('tech', f.tech === me.id ? '' : me.id)}>
              <Eye size={14} /> My equipment only
            </button>
          ) : (
            <select className="input input-sm" value={f.tech} onChange={(e) => set('tech', e.target.value)} aria-label="Technician">
              <option value="">All technicians</option>
              {technicians.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
          <select className="input input-sm" value={f.age} onChange={(e) => set('age', e.target.value)} aria-label="Time in workshop">
            <option value="">Any time in workshop</option>
            <option value="3">More than 3 days</option>
            <option value="5">More than 5 days</option>
            <option value={String(settings.waitingDays)}>More than {settings.waitingDays} days (too long)</option>
          </select>
          {filtering && (
            <Btn variant="ghost" size="sm" icon={<X size={14} />} onClick={() => patch({ q: '', type: '', status: '', tech: '', age: '' })}>
              Clear
            </Btn>
          )}
          <span className="grow" />
          <Seg
            label="View"
            value={view}
            onChange={(v) => set('view', v === 'map' ? '' : v)}
            options={[
              { id: 'map', label: <><Grid3x3 size={15} /> Map</> },
              { id: 'list', label: <><List size={15} /> List</> },
            ]}
          />
        </div>
        <div className="wh-legend">
          <span>
            <i className="lg-occupied" /> Occupied <b>{stats.occupied}</b>
          </span>
          <span>
            <i className="lg-empty" /> Empty <b>{empty}</b>
          </span>
          <span>
            <i className="lg-reserved" /> Reserved <b>{stats.reserved}</b>
          </span>
          <span>
            <i className="lg-blocked" /> Blocked <b>{stats.blocked}</b>
          </span>
          <span className="grow" />
          {filtering && (
            <span className="found">
              {found.length === 0 ? 'No equipment matches' : found.length === 1 ? (
                <>
                  <b className="mono">{found[0].id}</b> is in <b>{found[0].locationId ?? 'the Unassigned area'}</b>
                  <button className="link" onClick={() => openWO(found[0].id)}>
                    Open
                  </button>
                </>
              ) : (
                <>
                  <b>{found.length}</b> items highlighted
                </>
              )}
            </span>
          )}
        </div>
      </Card>

      <section className={cx('unassigned', unassigned.length > 0 && 'has')}>
        <div className="unassigned-head">
          <PackageOpen size={18} />
          <div>
            <b>Unassigned location</b>
            <small>{unassigned.length === 0 ? 'Every item on site has a Warehouse Location.' : `${unassigned.length} item${unassigned.length > 1 ? 's' : ''} on site without a shelf — assign a location so nothing gets lost.`}</small>
          </div>
        </div>
        {unassigned.length > 0 && (
          <div className="unassigned-list">
            {unassigned.map((w) => (
              <div key={w.id} className={cx('un-item', filtering && (matches(w) ? 'hit' : 'dim'))}>
                <TypeIcon type={w.type} />
                <button className="grow un-open" onClick={() => openWO(w.id)}>
                  <b className="mono">{w.id}</b>
                  <small>
                    {w.model} · {w.customerName}
                  </small>
                </button>
                {!viewOnly && (
                  <Btn size="sm" variant="light" icon={<MapPin size={14} />} onClick={() => setMoving(w.id)}>
                    Assign
                  </Btn>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {view === 'map' ? (
        <div className="racks" onPointerMove={onScene} onPointerLeave={(e) => (e.currentTarget.style.setProperty('--sx', '0deg'), e.currentTarget.style.setProperty('--sy', '0deg'))}>
          {racks.map((r) => (
            <section className="rack" key={r}>
              <header>
                <span className="rack-letter">{r}</span>
                <span>
                  <b>Rack {r}</b>
                  <small>
                    {locations.filter((l) => l.rack === r && occupantOf(workOrders, l.id)).length} of {locations.filter((l) => l.rack === r).length} occupied
                  </small>
                </span>
              </header>
              <div className="shelf">
                {locations
                  .filter((l) => l.rack === r)
                  .map((l) => {
                    const w = occupantOf(workOrders, l.id);
                    const state = w ? 'occupied' : l.state === 'available' ? 'empty' : l.state;
                    const hit = !!w && filtering && matches(w);
                    return (
                      <button
                        key={l.id}
                        id={`slot-${l.id}`}
                        className={cx('slot', `slot-${state}`, hit && 'hit', filtering && !hit && 'dim', w && `type-${w.type.toLowerCase()}`)}
                        onClick={() => setLocId(l.id)}
                        aria-label={`Warehouse Location ${l.id}: ${w ? `${w.id}, ${w.type} ${w.model}, ${w.status}` : state}`}
                      >
                        <span className="slot-code">{l.id}</span>
                        {w ? (
                          <span className="slot-box">
                            <span className="slot-id mono">
                              <TypeIcon type={w.type} size={14} />
                              {w.id.replace('LBX-', '')}
                            </span>
                            <small>{w.model.replace('Ritello ', '')}</small>
                            <em>{w.status}</em>
                          </span>
                        ) : (
                          <span className="slot-state">
                            {state === 'reserved' ? <Bookmark size={16} /> : state === 'blocked' ? <Ban size={16} /> : null}
                            {state === 'empty' ? 'Empty' : state === 'reserved' ? 'Reserved' : 'Blocked'}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
              <div className="shelf-floor" aria-hidden />
            </section>
          ))}
          {locations.length === 0 && (
            <Card>
              <Empty icon={<Boxes size={22} />} title="No Warehouse Locations yet" body="Add racks and shelves in Settings." />
            </Card>
          )}
        </div>
      ) : (
        <Card pad={false}>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Location</th>
                  <th>State</th>
                  <th>Work Order</th>
                  <th className="hide-sm">Equipment</th>
                  <th>Repair status</th>
                  <th className="hide-md">Technician</th>
                  <th className="hide-sm">In workshop</th>
                </tr>
              </thead>
              <tbody>
                {[...locations.map((l) => ({ l, w: occupantOf(workOrders, l.id) })), ...unassigned.map((w) => ({ l: null as WLocation | null, w }))]
                  .filter(({ w }) => !filtering || (w && matches(w)))
                  .map(({ l, w }) => (
                    <tr key={l?.id ?? w!.id} onClick={() => (l ? setLocId(l.id) : openWO(w!.id))} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && (l ? setLocId(l.id) : openWO(w!.id))}>
                      <td>
                        <span className={cx('loc-pill', !l && 'none')}>
                          <MapPin size={13} />
                          {l?.id ?? 'Unassigned'}
                        </span>
                      </td>
                      <td>{w ? 'Occupied' : l?.state === 'available' ? <span className="muted">Empty</span> : l?.state === 'reserved' ? 'Reserved' : 'Blocked'}</td>
                      <td>{w ? <b className="mono">{w.id}</b> : <span className="muted">—</span>}</td>
                      <td className="hide-sm">
                        {w ? (
                          <>
                            {w.type} · {w.model}
                            <small>{w.customerName}</small>
                          </>
                        ) : (
                          <span className="muted small">{l?.note || '—'}</span>
                        )}
                      </td>
                      <td>{w ? <StatusBadge status={w.status} /> : <span className="muted">—</span>}</td>
                      <td className="hide-md">{w ? getTech(technicians, w.technicianId)?.name : <span className="muted">—</span>}</td>
                      <td className="hide-sm">{w ? dur(workshopMs(w)) : <span className="muted">—</span>}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {filtering && found.length === 0 && <Empty icon={<Search size={22} />} title="No equipment matches" body="Try a Work Order number such as 1049, a serial number or a customer name." />}
        </Card>
      )}

      <LocationModal
        loc={loc}
        occupant={loc ? occupantOf(workOrders, loc.id) ?? null : null}
        candidates={onSite}
        viewOnly={viewOnly}
        onClose={() => setLocId(null)}
        onMove={(id) => {
          setLocId(null);
          setMoving(id);
        }}
        onOpen={(id) => {
          setLocId(null);
          openWO(id);
        }}
        onState={(state, note) => {
          if (loc) setLocationState(loc.id, state, note);
          toast(`${loc?.id} marked ${state === 'available' ? 'empty and available' : state}`);
        }}
        onPlace={(woId) => {
          if (loc && notify(moveEquipment(woId, loc.id), `${woId} placed in Warehouse Location ${loc.id}`)) setLocId(null);
        }}
      />
      <MoveDialog woId={moving} onClose={() => setMoving(null)} />
    </div>
  );
}

function LocationModal({
  loc,
  occupant,
  candidates,
  onClose,
  onMove,
  onOpen,
  onState,
  onPlace,
  viewOnly,
}: {
  viewOnly: boolean;
  loc: WLocation | null;
  occupant: WorkOrder | null;
  candidates: WorkOrder[];
  onClose: () => void;
  onMove: (woId: string) => void;
  onOpen: (woId: string) => void;
  onState: (state: WLocation['state'], note: string) => void;
  onPlace: (woId: string) => void;
}) {
  const technicians = useStore((s) => s.technicians);
  const [note, setNote] = useState('');
  const [pick, setPick] = useState('');
  useEffect(() => {
    setNote(loc?.note ?? '');
    setPick('');
  }, [loc?.id, loc?.note]);
  if (!loc) return null;
  const others = candidates.filter((w) => w.id !== occupant?.id).sort((a, b) => Number(!!a.locationId) - Number(!!b.locationId));
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      eyebrow={`Rack ${loc.rack}`}
      title={`Warehouse Location ${loc.id}`}
      footer={
        occupant ? (
          <>
            <Btn variant="ghost" icon={<ExternalLink size={16} />} onClick={() => onOpen(occupant.id)}>
              Open Work Order
            </Btn>
            <span className="grow" />
            {viewOnly ? (
              <span className="pill-mini tone-neutral">
                <Eye size={12} /> View only
              </span>
            ) : (
              <Btn variant="primary" icon={<MoveRight size={16} />} onClick={() => onMove(occupant.id)}>
                Move equipment
              </Btn>
            )}
          </>
        ) : undefined
      }
    >
      {occupant ? (
        <div className="stack">
          <div className="occ-card">
            <div className="occ-icon">
              <TypeIcon type={occupant.type} size={26} />
            </div>
            <div className="grow">
              <b className="mono">{occupant.id}</b>
              <span>
                {occupant.type} · {equip(occupant)}
              </span>
              <small>
                {occupant.customerName} · <span className="mono">{occupant.customerPhone}</span>
              </small>
            </div>
          </div>
          <dl className="mini-dl">
            <dt>Repair status</dt>
            <dd>
              <StatusBadge status={occupant.status} />
            </dd>
            <dt>Technician</dt>
            <dd>{getTech(technicians, occupant.technicianId)?.name}</dd>
            <dt>Serial</dt>
            <dd className="mono">{occupant.serial || '—'}</dd>
            <dt>Received</dt>
            <dd>
              {fmtShort(occupant.receivedAt)} · {dur(workshopMs(occupant))} in workshop
            </dd>
          </dl>
        </div>
      ) : (
        <div className="stack">
          <p className="muted">
            This slot is <b>{loc.state === 'available' ? 'empty' : loc.state}</b>
            {loc.note ? ` — ${loc.note}` : '.'}
          </p>
          {viewOnly && (
            <p className="info-line">
              <Eye size={15} /> View only. A manager places equipment and reserves or blocks shelves.
            </p>
          )}
          {loc.state !== 'blocked' && !viewOnly && (
            <Field label="Place equipment here">
              <div className="row gap-sm">
                <select className="input" value={pick} onChange={(e) => setPick(e.target.value)}>
                  <option value="">Choose a Work Order…</option>
                  {others.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.id} · {w.model} ({w.locationId ? `now in ${w.locationId}` : 'unassigned'})
                    </option>
                  ))}
                </select>
                <Btn variant="primary" disabled={!pick} onClick={() => onPlace(pick)}>
                  Place
                </Btn>
              </div>
            </Field>
          )}
          <Field label="Note for a reserved or blocked slot" className={viewOnly ? 'is-hidden' : undefined}>
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Reserved for an incoming Machine" />
          </Field>
          <div className="row gap-sm wrap" hidden={viewOnly}>
            <Btn variant={loc.state === 'available' ? 'light' : 'soft'} onClick={() => onState('available', '')}>
              Available
            </Btn>
            <Btn variant={loc.state === 'reserved' ? 'light' : 'soft'} icon={<Bookmark size={15} />} onClick={() => onState('reserved', note)}>
              Reserve
            </Btn>
            <Btn variant={loc.state === 'blocked' ? 'light' : 'soft'} icon={<Ban size={15} />} onClick={() => onState('blocked', note)}>
              Block
            </Btn>
          </div>
        </div>
      )}
    </Modal>
  );
}
