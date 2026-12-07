import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, HardHat, Package, PackagePlus, PhoneCall, RotateCcw, Search, ShoppingBag, Tablet, UserPlus, UserRound, Wrench, type LucideIcon } from 'lucide-react';
import { CAN, NAV, homeFor } from '../access';
import { cx, phoneDigits } from '../lib';
import { personaPatch, useMe, useStore } from '../store';
import { confirmDialog, openReceive, openReferral, openSale, toast, useOpeners, useOverlay, useUI } from '../ui';

interface Item {
  key: string;
  group: string;
  label: string;
  hint?: string;
  icon: LucideIcon;
  run: () => void;
}

/** Ctrl/⌘ + K — search records, jump to a page, start an action or switch the demo user. */
export default function CommandPalette() {
  const open = useUI((s) => s.paletteOpen);
  const close = () => useUI.setState({ paletteOpen: false });
  const ref = useOverlay(open, close);
  const me = useMe();
  const { leads, workOrders, products, reps, technicians, updateSettings, restoreSample } = useStore();
  const nav = useNavigate();
  const { openLead, openWO } = useOpeners();
  const [q, setQ] = useState('');
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQ('');
      setIndex(0);
    }
  }, [open]);

  const items = useMemo(() => {
    const out: Item[] = [];
    const t = q.trim().toLowerCase();
    const has = (s: string) => s.toLowerCase().includes(t);
    const role = me.role;

    NAV[role].filter((n) => !t || has(n.label)).forEach((n) => out.push({ key: `go${n.to}`, group: 'Go to', label: n.label, hint: n.sub, icon: n.icon, run: () => nav(n.to) }));

    const actions: Item[] = [];
    if (CAN.refer(role)) actions.push({ key: 'a-ref', group: 'Actions', label: 'Add referral', hint: 'Open the referral form', icon: UserPlus, run: openReferral });
    if (CAN.receive(role)) actions.push({ key: 'a-rec', group: 'Actions', label: 'Receive equipment', hint: 'Create a Work Order', icon: PackagePlus, run: openReceive });
    if (CAN.sell(role)) actions.push({ key: 'a-sale', group: 'Actions', label: 'New sale', hint: 'Sell products from stock', icon: ShoppingBag, run: openSale });
    if (CAN.refer(role)) actions.push({ key: 'a-kiosk', group: 'Actions', label: 'Open tablet referral form', hint: 'Full-screen form for dinners', icon: Tablet, run: () => nav('/refer') });
    actions.push({
      key: 'a-restore',
      group: 'Actions',
      label: 'Restore sample data',
      hint: 'Demo control',
      icon: RotateCcw,
      run: async () => {
        if (await confirmDialog({ title: 'Restore the sample data?', body: 'Everything changed in this demo will be replaced with the original sample records.', confirmLabel: 'Restore sample data' })) {
          restoreSample();
          toast('Sample data restored');
        }
      },
    });
    actions.filter((a) => !t || has(a.label)).forEach((a) => out.push(a));

    if (t) {
      const digits = phoneDigits(t);
      if (CAN.seeLeads(role))
        leads
          .filter((l) => (role !== 'Sales Representative' || l.repId === me.id) && (has(l.name) || has(l.referrerName) || (digits.length > 2 && phoneDigits(l.phone).includes(digits))))
          .slice(0, 5)
          .forEach((l) => out.push({ key: l.id, group: 'Leads', label: l.name, hint: `${l.stage} · ${l.phone}`, icon: PhoneCall, run: () => openLead(l.id) }));
      if (CAN.seeWorkOrders(role))
        workOrders
          .filter((w) => has(w.id) || has(w.customerName) || has(w.serial) || has(w.model))
          .slice(0, 5)
          .forEach((w) => out.push({ key: w.id, group: 'Work Orders', label: `${w.id} · ${w.model}`, hint: `${w.status} · ${w.locationId ?? 'no location'}`, icon: Wrench, run: () => openWO(w.id) }));
      if (CAN.sell(role))
        products
          .filter((p) => has(p.name) || has(p.sku))
          .slice(0, 5)
          .forEach((p) => out.push({ key: p.id, group: 'Products', label: p.name, hint: `${p.stock} in stock · ${p.sku}`, icon: Package, run: () => nav(`/inventory?product=${p.id}`) }));
    }

    const switchTo = (value: string, name: string, role2: 'Manager' | 'Sales Representative' | 'Technician') => () => {
      updateSettings(personaPatch(value));
      nav(homeFor(role2));
      toast(`Now viewing as ${name}`, 'info');
    };
    const personas: Item[] = [
      { key: 'v-manager', group: 'View as', label: 'Nadine Farah', hint: 'Operations Manager', icon: UserRound, run: switchTo('manager', 'Nadine Farah', 'Manager') },
      ...reps.filter((r) => r.active).map((r) => ({ key: `v-${r.id}`, group: 'View as', label: r.name, hint: 'Sales Representative', icon: UserRound, run: switchTo(`rep:${r.id}`, r.name, 'Sales Representative') })),
      ...technicians.map((x) => ({ key: `v-${x.id}`, group: 'View as', label: x.name, hint: `${x.equipmentType} Technician`, icon: HardHat, run: switchTo(`tech:${x.id}`, x.name, 'Technician') })),
    ];
    personas.filter((p) => !t || has(p.label) || has(p.hint ?? '') || has('view as')).forEach((p) => out.push(p));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, me, leads, workOrders, products, reps, technicians]);

  useEffect(() => setIndex(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector('.cmdk-item.on')?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  if (!open) return null;
  const run = (it?: Item) => {
    if (!it) return;
    close();
    it.run();
  };
  let lastGroup = '';
  return createPortal(
    <div className="overlay cmdk-overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="cmdk" role="dialog" aria-modal="true" aria-label="Command palette" tabIndex={-1} ref={ref}>
        <div className="cmdk-input">
          <Search size={20} />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={me.role === 'Technician' ? 'Search Work Orders or jump to…' : 'Search leads, Work Orders, products — or jump to…'}
            aria-label="Search or jump to"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setIndex((i) => Math.min(items.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                run(items[index]);
              }
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="cmdk-list" ref={listRef}>
          {items.length === 0 && <p className="muted small pad">Nothing matches “{q}”.</p>}
          {items.map((it, i) => {
            const head = it.group !== lastGroup;
            lastGroup = it.group;
            return (
              <div key={it.key}>
                {head && <div className="eyebrow cmdk-group">{it.group}</div>}
                <button className={cx('cmdk-item', i === index && 'on')} onMouseEnter={() => setIndex(i)} onClick={() => run(it)}>
                  <it.icon size={17} />
                  <span>{it.label}</span>
                  {it.hint && <small>{it.hint}</small>}
                </button>
              </div>
            );
          })}
        </div>
        <div className="cmdk-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> to move
          </span>
          <span>
            <CornerDownLeft size={13} /> to open
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
