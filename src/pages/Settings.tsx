import { useState } from 'react';
import { DatabaseBackup, Eraser, Plus, Trash2, X } from 'lucide-react';
import { cx, isValidPhone, money } from '../lib';
import { currentUser, occupantOf, personaPatch, personaValue, useStore } from '../store';
import type { Currency, EquipmentType } from '../types';
import { Avatar, Btn, Card, Field, confirmDialog, notify, toast } from '../ui';

export default function SettingsPage() {
  const s = useStore();
  const { settings, reps, technicians, locations, workOrders, leads } = s;
  const [repName, setRepName] = useState('');
  const [repPhone, setRepPhone] = useState('');
  const [loc, setLoc] = useState('');
  const racks = [...new Set(locations.map((l) => l.rack))];
  const sameType = technicians.length > 1 && new Set(technicians.map((t) => t.equipmentType)).size === 1;

  const addRep = () => {
    if (!repName.trim()) return toast('Enter the representative’s name.', 'error');
    if (!isValidPhone(repPhone)) return toast('Enter a valid phone number, e.g. 03 123 456.', 'error');
    s.addRep(repName.trim(), repPhone);
    setRepName('');
    setRepPhone('');
    toast('Sales Representative added');
  };
  const addRack = () => {
    const next = String.fromCharCode(Math.max(64, ...racks.filter((r) => r.length === 1).map((r) => r.charCodeAt(0))) + 1);
    if (next > 'Z') return toast('No more rack letters available.', 'error');
    for (let i = 1; i <= 5; i++) s.addLocation(`${next}${i}`);
    toast(`Rack ${next} added with 5 shelves`);
  };

  return (
    <div className="settings">
      <Card eyebrow="Sales" title="Sales Representatives">
        <div className="set-list">
          {reps.map((r) => (
            <div className="set-row" key={r.id}>
              <Avatar name={r.name} color={r.color} size={34} />
              <input className="input input-sm" value={r.name} onChange={(e) => s.updateRep(r.id, { name: e.target.value })} aria-label="Name" />
              <input className="input input-sm mono" value={r.phone} onChange={(e) => s.updateRep(r.id, { phone: e.target.value })} aria-label="Phone" />
              <label className="switch" title="Active representatives receive new referrals">
                <input type="checkbox" checked={r.active} onChange={(e) => s.updateRep(r.id, { active: e.target.checked })} />
                <i />
                <span>{r.active ? 'Active' : 'Inactive'}</span>
              </label>
              <span className="small muted hide-sm">{leads.filter((l) => l.repId === r.id).length} leads</span>
              <Btn
                variant="ghost"
                size="sm"
                icon={<Trash2 size={15} />}
                aria-label={`Remove ${r.name}`}
                onClick={async () => {
                  if (await confirmDialog({ title: `Remove ${r.name}?`, body: 'Representatives with assigned leads cannot be removed — mark them inactive instead.', confirmLabel: 'Remove', danger: true })) notify(s.removeRep(r.id), 'Sales Representative removed');
                }}
              />
            </div>
          ))}
        </div>
        <div className="set-add">
          <input className="input input-sm" value={repName} onChange={(e) => setRepName(e.target.value)} placeholder="New representative name" aria-label="New representative name" />
          <input className="input input-sm" value={repPhone} onChange={(e) => setRepPhone(e.target.value)} placeholder="03 123 456" aria-label="New representative phone" />
          <Btn icon={<Plus size={15} />} onClick={addRep}>
            Add representative
          </Btn>
        </div>
        <Field label="Default assignment for new referrals" hint="Used to pre-fill the referral form. It can still be changed on each submission.">
          <select className="input" value={settings.defaultRepId} onChange={(e) => s.updateSettings({ defaultRepId: e.target.value })}>
            <option value="">Ask every time</option>
            <option value="round-robin">Automatic — rotate between active representatives</option>
            {reps.map((r) => (
              <option key={r.id} value={r.id}>
                Always {r.name}
              </option>
            ))}
          </select>
        </Field>
      </Card>

      <Card eyebrow="Workshop" title="Technicians">
        <div className="set-list">
          {technicians.map((t) => (
            <div className="set-row" key={t.id}>
              <Avatar name={t.name} color={t.color} size={34} />
              <input className="input input-sm" value={t.name} onChange={(e) => s.updateTechnician(t.id, { name: e.target.value })} aria-label="Technician name" />
              <input className="input input-sm mono" value={t.phone} onChange={(e) => s.updateTechnician(t.id, { phone: e.target.value })} aria-label="Technician phone" />
              <select className="input input-sm" value={t.equipmentType} onChange={(e) => s.updateTechnician(t.id, { equipmentType: e.target.value as EquipmentType })} aria-label="Equipment type">
                <option value="Machine">Handles Machines</option>
                <option value="Iron">Handles Irons</option>
              </select>
            </div>
          ))}
        </div>
        {sameType && <p className="warn-line">Both technicians handle the same equipment type. New {technicians[0].equipmentType === 'Machine' ? 'Irons' : 'Machines'} will default to the first technician.</p>}
        <p className="small muted">New equipment is assigned by type at intake. A manager can change the Technician on any Work Order.</p>
      </Card>

      <Card
        eyebrow="Warehouse"
        title="Racks and shelf locations"
        actions={
          <Btn icon={<Plus size={15} />} onClick={addRack}>
            Add a rack
          </Btn>
        }
      >
        {racks.map((r) => (
          <div className="loc-rack" key={r}>
            <span className="rack-letter sm">{r}</span>
            <div className="loc-chips">
              {locations
                .filter((l) => l.rack === r)
                .map((l) => {
                  const occ = occupantOf(workOrders, l.id);
                  return (
                    <span key={l.id} className={cx('loc-chip', occ && 'occ', l.state !== 'available' && l.state)} title={occ ? `Holds ${occ.id}` : l.state}>
                      {l.id}
                      <button aria-label={`Remove ${l.id}`} onClick={() => notify(s.removeLocation(l.id), `${l.id} removed`)}>
                        <X size={12} />
                      </button>
                    </span>
                  );
                })}
            </div>
          </div>
        ))}
        <div className="set-add">
          <input className="input input-sm mono" value={loc} onChange={(e) => setLoc(e.target.value.toUpperCase())} placeholder="e.g. A6 or E1" aria-label="New location code" onKeyDown={(e) => e.key === 'Enter' && notify(s.addLocation(loc), `${loc} added`) && setLoc('')} />
          <Btn icon={<Plus size={15} />} onClick={() => notify(s.addLocation(loc), `${loc} added`) && setLoc('')}>
            Add location
          </Btn>
        </div>
        <p className="small muted">A location that holds equipment cannot be removed. Reserve or block individual slots from the Warehouse map.</p>
      </Card>

      <Card eyebrow="Referrals" title="Referral gift">
        <div className="grid-2">
          <Field label="Gift value (USD)" hint={`Shown as ${money(settings.giftValue, settings)}`}>
            <input className="input" type="number" min={0} value={settings.giftValue} onChange={(e) => s.updateSettings({ giftValue: Math.max(0, Number(e.target.value) || 0) })} />
          </Field>
          <Field label="When a deal is won">
            <label className="switch block">
              <input type="checkbox" checked={settings.autoGiftOnWon} onChange={(e) => s.updateSettings({ autoGiftOnWon: e.target.checked })} />
              <i />
              <span>Set the gift to “Pending” for review</span>
            </label>
          </Field>
        </div>
        <Field label="Eligibility explanation shown to the team" hint="Eligibility rules are not final. This text explains the current demo rule wherever a gift status appears.">
          <textarea className="input" rows={3} value={settings.giftRule} onChange={(e) => s.updateSettings({ giftRule: e.target.value })} />
        </Field>
      </Card>

      <Card eyebrow="Workshop" title="Repair priorities and thresholds">
        <div className="eyebrow">Priority labels, highest first</div>
        <div className="grid-4">
          {settings.priorities.map((p, i) => (
            <Field key={p.id} label={`Level ${i + 1}`}>
              <input className="input" value={p.label} onChange={(e) => s.updateSettings({ priorities: settings.priorities.map((x) => (x.id === p.id ? { ...x, label: e.target.value } : x)) })} />
            </Field>
          ))}
        </div>
        <div className="grid-3">
          <Field label="Target turnaround (days)" hint="Sets the due date at intake. Past it, a repair is overdue.">
            <input className="input" type="number" min={1} value={settings.targetDays} onChange={(e) => s.updateSettings({ targetDays: Math.max(1, Number(e.target.value) || 1) })} />
          </Field>
          <Field label="Waiting too long after (days)" hint="Equipment on site longer than this is flagged.">
            <input className="input" type="number" min={1} value={settings.waitingDays} onChange={(e) => s.updateSettings({ waitingDays: Math.max(1, Number(e.target.value) || 1) })} />
          </Field>
          <Field label="First call expected within (hours)" hint="New Leads older than this raise a notification.">
            <input className="input" type="number" min={1} value={settings.firstCallHours} onChange={(e) => s.updateSettings({ firstCallHours: Math.max(1, Number(e.target.value) || 1) })} />
          </Field>
        </div>
      </Card>

      <Card eyebrow="Display" title="Currency">
        <div className="grid-3">
          <Field label="Display currency" hint="Demo records are stored in USD.">
            <select className="input" value={settings.currency} onChange={(e) => s.updateSettings({ currency: e.target.value as Currency })}>
              <option value="USD">US Dollar (USD)</option>
              <option value="LBP">Lebanese Pound (LBP)</option>
              <option value="EUR">Euro (EUR)</option>
            </select>
          </Field>
          <Field label="1 USD in LBP">
            <input className="input" type="number" min={1} value={settings.rates.LBP} onChange={(e) => s.updateSettings({ rates: { ...settings.rates, LBP: Math.max(1, Number(e.target.value) || 1) } })} />
          </Field>
          <Field label="1 USD in EUR">
            <input className="input" type="number" min={0.01} step={0.01} value={settings.rates.EUR} onChange={(e) => s.updateSettings({ rates: { ...settings.rates, EUR: Math.max(0.01, Number(e.target.value) || 0.01) } })} />
          </Field>
        </div>
        <p className="small muted">
          Example: a {money(settings.giftValue, settings)} referral gift, a {money(105, settings)} repair estimate.
        </p>
      </Card>

      <Card eyebrow="Demo" title="Demo controls" className="demo-card">
        <Field label="View the demo as" hint="Each person sees only their own pages: a Technician gets their task list and the warehouse, a Sales Representative their own leads, referrals and sales.">
          <select className="input" value={personaValue(currentUser(s))} onChange={(e) => s.updateSettings(personaPatch(e.target.value))}>
            <option value="manager">Nadine Farah — Operations Manager (everything)</option>
            <optgroup label="Sales Representatives">
              {reps
                .filter((r) => r.active)
                .map((r) => (
                  <option key={r.id} value={`rep:${r.id}`}>
                    {r.name}
                  </option>
                ))}
            </optgroup>
            <optgroup label="Technicians">
              {technicians.map((t) => (
                <option key={t.id} value={`tech:${t.id}`}>
                  {t.name} — {t.equipmentType}
                </option>
              ))}
            </optgroup>
          </select>
        </Field>
        <div className="demo-actions">
          <div>
            <b>Restore the original demo state</b>
            <p className="small muted">Brings back all sample referrals, leads, Work Orders and settings.</p>
            <Btn
              variant="light"
              icon={<DatabaseBackup size={16} />}
              onClick={async () => {
                if (await confirmDialog({ title: 'Restore the sample data?', body: 'Everything changed in this demo will be replaced by the original sample records and settings.', confirmLabel: 'Restore sample data' })) {
                  s.restoreSample();
                  toast('Sample data restored');
                }
              }}
            >
              Add sample data / restore
            </Btn>
          </div>
          <div>
            <b>Reset demo data</b>
            <p className="small muted">Removes every referral, lead and Work Order so you can show the empty app. Team and settings are kept.</p>
            <Btn
              variant="danger"
              icon={<Eraser size={16} />}
              onClick={async () => {
                if (await confirmDialog({ title: 'Reset all demo data?', body: `This removes ${leads.length} leads and ${workOrders.length} Work Orders from this browser. You can bring the sample data back at any time.`, confirmLabel: 'Reset demo data', danger: true })) {
                  s.clearRecords();
                  toast('Demo data cleared — the app is now empty');
                }
              }}
            >
              Reset demo data
            </Btn>
          </div>
        </div>
        <p className="small muted">This is a front-end demo. Data is stored only in this browser’s localStorage. No calls, messages or scans are real.</p>
      </Card>
    </div>
  );
}
