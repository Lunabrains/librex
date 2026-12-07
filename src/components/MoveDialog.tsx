import { useEffect, useState } from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import { cx } from '../lib';
import { occupantOf, useStore } from '../store';
import { Btn, Modal, notify } from '../ui';

/** Move one Work Order to another Warehouse Location. Occupied and blocked slots cannot be chosen. */
export default function MoveDialog({ woId, onClose, presetTarget }: { woId: string | null; onClose: () => void; presetTarget?: string | null }) {
  const { workOrders, locations, moveEquipment } = useStore();
  const wo = workOrders.find((w) => w.id === woId);
  const [target, setTarget] = useState<string | null>(null);
  useEffect(() => setTarget(presetTarget ?? null), [woId, presetTarget]);
  if (!wo) return null;
  const racks = [...new Set(locations.map((l) => l.rack))];
  return (
    <Modal
      open
      onClose={onClose}
      eyebrow={`${wo.id} · ${wo.type} · ${wo.model}`}
      title="Move equipment"
      footer={
        <>
          {wo.locationId && (
            <Btn
              variant="ghost"
              onClick={() => {
                if (notify(moveEquipment(wo.id, null), `${wo.id} is now in the Unassigned area`)) onClose();
              }}
            >
              Remove from shelf
            </Btn>
          )}
          <span className="grow" />
          <Btn variant="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn
            variant="primary"
            icon={<MapPin size={16} />}
            disabled={!target}
            onClick={() => {
              if (target && notify(moveEquipment(wo.id, target), `${wo.id} moved to Warehouse Location ${target}`)) onClose();
            }}
          >
            Move here
          </Btn>
        </>
      }
    >
      <div className="move-summary">
        <div>
          <span className="eyebrow">From</span>
          <b>{wo.locationId ?? 'Unassigned'}</b>
        </div>
        <ArrowRight size={20} />
        <div>
          <span className="eyebrow">To</span>
          <b className={cx(!target && 'muted')}>{target ?? 'Choose a slot'}</b>
        </div>
      </div>
      <p className="small muted">Only empty slots can be selected. A slot can hold one item at a time.</p>
      {racks.map((r) => (
        <div className="move-rack" key={r}>
          <span className="eyebrow">Rack {r}</span>
          <div className="move-slots">
            {locations
              .filter((l) => l.rack === r)
              .map((l) => {
                const occ = occupantOf(workOrders, l.id);
                const isSelf = occ?.id === wo.id;
                const disabled = !!occ || l.state === 'blocked';
                return (
                  <button
                    key={l.id}
                    type="button"
                    className={cx('move-slot', target === l.id && 'on', isSelf && 'self', l.state === 'reserved' && !occ && 'reserved')}
                    disabled={disabled}
                    onClick={() => setTarget(l.id)}
                    title={occ ? `Occupied by ${occ.id}` : l.state === 'blocked' ? 'Blocked' : l.state === 'reserved' ? `Reserved — ${l.note || 'no note'}` : 'Empty'}
                  >
                    <b>{l.id}</b>
                    <small>{isSelf ? 'Current' : occ ? occ.id.replace('LBX-', '#') : l.state === 'blocked' ? 'Blocked' : l.state === 'reserved' ? 'Reserved' : 'Empty'}</small>
                  </button>
                );
              })}
          </div>
        </div>
      ))}
      {target && locations.find((l) => l.id === target)?.state === 'reserved' && <p className="info-line">This slot is reserved. Moving equipment here will clear the reservation.</p>}
    </Modal>
  );
}
