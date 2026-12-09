import { useEffect, useState } from 'react';
import { Camera, CheckCircle2, ImagePlus, Loader2, PackagePlus, Printer, X } from 'lucide-react';
import { cx, fmtDateTime, formatPhone, isValidPhone, nowIso } from '../lib';
import { occupantOf, useStore } from '../store';
import type { EquipmentType, WorkOrder } from '../types';
import { Barcode, Btn, Field, Modal, QR, toast, useOpeners } from '../ui';

const MODELS: Record<EquipmentType, string[]> = {
  Machine: ['Ritello Pro S2', 'Ritello Pro S1', 'Ritello Home'],
  Iron: ['Ritello Steam X2', 'Ritello Steam X1', 'Ritello Press 300'],
};

export default function ReceiveEquipment({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { technicians, locations, workOrders, settings, woCounter, receiveEquipment } = useStore();
  const { openWO } = useOpeners();
  const isManager = settings.role === 'Manager';
  const techFor = (t: EquipmentType) => technicians.find((x) => x.equipmentType === t)?.id ?? technicians[0]?.id ?? '';
  const init = () => ({
    customerName: '',
    customerPhone: '',
    type: 'Machine' as EquipmentType,
    brand: 'Ritello',
    model: MODELS.Machine[0],
    serial: '',
    issue: '',
    locationId: '',
    technicianId: techFor('Machine'),
    priority: settings.priorities[2]?.id ?? settings.priorities[0]?.id ?? 'normal',
  });
  const [f, setF] = useState(init);
  const [photos, setPhotos] = useState<{ name: string; loading: boolean }[]>([]);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<WorkOrder | null>(null);
  const [intakeAt, setIntakeAt] = useState(nowIso());

  useEffect(() => {
    if (open) {
      setF(init());
      setPhotos([]);
      setTouched(false);
      setDone(null);
      setIntakeAt(nowIso());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const setType = (t: EquipmentType) => setF((p) => ({ ...p, type: t, model: MODELS[t][0], technicianId: techFor(t) }));

  const errors = {
    customerName: !f.customerName.trim() ? 'Enter the customer’s name.' : '',
    customerPhone: !f.customerPhone.trim() ? 'Enter a phone number.' : !isValidPhone(f.customerPhone) ? 'Enter a valid number, e.g. 03 123 456.' : '',
    model: !f.model.trim() ? 'Enter the model.' : '',
    issue: !f.issue.trim() ? 'Describe the reported issue.' : '',
  };
  const valid = Object.values(errors).every((e) => !e);
  const nextId = `LBX-${woCounter + 1}`;
  const freeLocations = locations.filter((l) => l.state !== 'blocked' && !occupantOf(workOrders, l.id));

  const addPhoto = () => {
    const name = `intake-photo-${photos.length + 1}.jpg`;
    setPhotos((p) => [...p, { name, loading: true }]);
    setTimeout(() => setPhotos((p) => p.map((x) => (x.name === name ? { ...x, loading: false } : x))), 900);
  };

  const submit = () => {
    setTouched(true);
    if (!valid) return toast('Please complete the highlighted fields.', 'error');
    setBusy(true);
    setTimeout(() => {
      const wo = receiveEquipment({ ...f, locationId: f.locationId || null, photos: photos.map((p) => p.name) });
      setDone(wo);
      setBusy(false);
      toast(`${wo.id} received`);
    }, 600);
  };

  const tech = technicians.find((t) => t.id === f.technicianId);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow="Workshop intake"
      title={done ? `${done.id} created` : 'Receive equipment'}
      footer={
        done ? (
          <>
            <Btn variant="ghost" icon={<Printer size={16} />} onClick={() => toast('Demo: the label would be sent to the workshop printer.', 'info')}>
              Print label
            </Btn>
            <span className="grow" />
            <Btn
              onClick={() => {
                setDone(null);
                setF(init());
                setPhotos([]);
                setTouched(false);
                setIntakeAt(nowIso());
              }}
            >
              Receive another
            </Btn>
            <Btn
              variant="primary"
              onClick={() => {
                onClose();
                openWO(done.id);
              }}
            >
              Open Work Order
            </Btn>
          </>
        ) : (
          <>
            <Btn variant="ghost" onClick={onClose}>
              Cancel
            </Btn>
            <Btn variant="primary" icon={<PackagePlus size={16} />} loading={busy} onClick={submit}>
              Create Work Order
            </Btn>
          </>
        )
      }
    >
      {done ? (
        <div className="success">
          <div className="success-mark">
            <CheckCircle2 size={34} />
          </div>
          <h3>
            {done.type} received from {done.customerName}
          </h3>
          <p className="muted">
            Assigned to {technicians.find((t) => t.id === done.technicianId)?.name} · {done.locationId ? `stored in Warehouse Location ${done.locationId}` : 'no Warehouse Location yet — it appears in the Unassigned area'}
          </p>
          <div className="label-card">
            <QR value={done.id} size={92} />
            <div className="grow">
              <span className="eyebrow">Librex Work Order</span>
              <b className="label-id mono">{done.id}</b>
              <Barcode value={done.id} height={44} />
            </div>
          </div>
          <p className="small muted">Barcode and QR are demo visuals — no real scanning is connected.</p>
        </div>
      ) : (
        <div className="receive">
          <div className="receive-main">
            <div className="form-section">
              <div className="eyebrow">Customer</div>
              <div className="grid-2">
                <Field label="Customer name" error={touched ? errors.customerName : ''}>
                  <input className="input" value={f.customerName} onChange={(e) => set('customerName', e.target.value)} placeholder="e.g. Antoine Sarkis" autoComplete="off" />
                </Field>
                <Field label="Phone number" error={touched ? errors.customerPhone : ''} hint={isValidPhone(f.customerPhone) ? formatPhone(f.customerPhone) : undefined}>
                  <input className="input" inputMode="tel" value={f.customerPhone} onChange={(e) => set('customerPhone', e.target.value)} placeholder="03 123 456" autoComplete="off" />
                </Field>
              </div>
            </div>
            <div className="form-section">
              <div className="eyebrow">Equipment</div>
              <div className="type-pick">
                {(['Machine', 'Iron'] as EquipmentType[]).map((t) => (
                  <button key={t} type="button" className={cx('type-card', f.type === t && 'on')} onClick={() => setType(t)} aria-pressed={f.type === t}>
                    <b>{t}</b>
                    <small>{technicians.find((x) => x.equipmentType === t)?.name ?? 'No technician'}</small>
                  </button>
                ))}
              </div>
              <div className="grid-3">
                <Field label="Brand">
                  <input className="input" value={f.brand} onChange={(e) => set('brand', e.target.value)} />
                </Field>
                <Field label="Model" error={touched ? errors.model : ''}>
                  <input className="input" list="models" value={f.model} onChange={(e) => set('model', e.target.value)} />
                  <datalist id="models">
                    {MODELS[f.type].map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </Field>
                <Field label="Serial number (if available)">
                  <input className="input mono" value={f.serial} onChange={(e) => set('serial', e.target.value)} placeholder="RTM-000000" />
                </Field>
              </div>
              <Field label="Reported issue" error={touched ? errors.issue : ''}>
                <textarea className="input" rows={3} value={f.issue} onChange={(e) => set('issue', e.target.value)} placeholder="What did the customer report?" />
              </Field>
              <Field label="Photos / attachments">
                <div className="photos">
                  {photos.map((p) => (
                    <div className="photo" key={p.name}>
                      {p.loading ? <Loader2 size={18} className="spin" /> : <Camera size={18} />}
                      <small>{p.loading ? 'Uploading…' : p.name}</small>
                      {!p.loading && (
                        <button type="button" aria-label={`Remove ${p.name}`} onClick={() => setPhotos((l) => l.filter((x) => x.name !== p.name))}>
                          <X size={12} />
                        </button>
                      )}
                    </div>
                  ))}
                  <button type="button" className="photo photo-add" onClick={addPhoto}>
                    <ImagePlus size={18} />
                    <small>Add photo</small>
                  </button>
                </div>
              </Field>
            </div>
            <div className="form-section">
              <div className="eyebrow">Workshop</div>
              <div className="grid-3">
                <Field label="Initial Warehouse Location" hint={`${freeLocations.length} empty slots`}>
                  <select className="input" value={f.locationId} onChange={(e) => set('locationId', e.target.value)}>
                    <option value="">Assign later (Unassigned area)</option>
                    {freeLocations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.id}
                        {l.state === 'reserved' ? ' — reserved' : ''}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Assigned Technician" hint={isManager ? `Default for a ${f.type}` : 'Only a manager can change this'}>
                  <select className="input" value={f.technicianId} onChange={(e) => set('technicianId', e.target.value)} disabled={!isManager}>
                    {technicians.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.equipmentType})
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Priority">
                  <select className="input" value={f.priority} onChange={(e) => set('priority', e.target.value)}>
                    {settings.priorities.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </div>
          </div>
          <aside className="receive-side">
            <div className="label-card vertical">
              <span className="eyebrow">Work Order ID · auto-generated</span>
              <b className="label-id mono">{nextId}</b>
              <QR value={nextId} size={120} />
              <Barcode value={nextId} height={40} />
              <dl className="mini-dl">
                <dt>Intake</dt>
                <dd>{fmtDateTime(intakeAt)}</dd>
                <dt>Type</dt>
                <dd>{f.type}</dd>
                <dt>Technician</dt>
                <dd>{tech?.name ?? '—'}</dd>
                <dt>Location</dt>
                <dd>{f.locationId || 'Unassigned'}</dd>
              </dl>
            </div>
            <p className="small muted">Demo visuals only. In production this label would be printed and scanned.</p>
          </aside>
        </div>
      )}
    </Modal>
  );
}
