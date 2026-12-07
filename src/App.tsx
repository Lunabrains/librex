import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Boxes,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  Gift,
  HardHat,
  KanbanSquare,
  LayoutDashboard,
  MapPin,
  Menu,
  PackagePlus,
  PhoneCall,
  RotateCcw,
  Search,
  Settings as SettingsIcon,
  Tablet,
  UserPlus,
  Users,
  Wrench,
  AlarmClock,
  FileCheck2,
} from 'lucide-react';
import { cx, HOUR, isOverdue } from './lib';
import { MANAGER } from './seed';
import { useStore } from './store';
import type { Role } from './types';
import { Avatar, Btn, ConfirmHost, Modal, Toaster, confirmDialog, openReceive, openReferral, toast, useOpeners, useUI } from './ui';
import Overview from './pages/Overview';
import Referrals from './pages/Referrals';
import CRM from './pages/CRM';
import Workshop from './pages/Workshop';
import Warehouse from './pages/Warehouse';
import Technicians from './pages/Technicians';
import Reports from './pages/Reports';
import SettingsPage from './pages/Settings';
import ReferralForm, { KioskReferral } from './components/ReferralForm';
import LeadDrawer from './components/LeadDrawer';
import WorkOrderDrawer from './components/WorkOrderDrawer';
import ReceiveEquipment from './components/ReceiveEquipment';

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, sub: 'Referrals, sales and workshop at a glance' },
  { to: '/referrals', label: 'Referrals', icon: Users, sub: 'Dinner referrals and the referral gift' },
  { to: '/crm', label: 'Sales CRM', icon: KanbanSquare, sub: 'Pipeline from New Lead to Deal Won' },
  { to: '/workshop', label: 'Workshop', icon: Wrench, sub: 'Repair intake, assessment and approval' },
  { to: '/warehouse', label: 'Warehouse', icon: Boxes, sub: 'Where every Machine and Iron is stored' },
  { to: '/technicians', label: 'Technicians', icon: HardHat, sub: 'Sequential repair queues' },
  { to: '/reports', label: 'Reports', icon: BarChart3, sub: 'Performance across sales and repairs' },
  { to: '/settings', label: 'Settings', icon: SettingsIcon, sub: 'Team, warehouse and demo controls' },
];

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function GlobalSearch() {
  const leads = useStore((s) => s.leads);
  const workOrders = useStore((s) => s.workOrders);
  const [q, setQ] = useState('');
  const pop = usePopover();
  const { openLead, openWO } = useOpeners();
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return null;
    const digits = t.replace(/\D/g, '');
    const l = leads
      .filter((x) => x.name.toLowerCase().includes(t) || x.referrerName.toLowerCase().includes(t) || (digits.length > 2 && x.phone.replace(/\D/g, '').includes(digits)))
      .slice(0, 5);
    const w = workOrders
      .filter((x) => x.id.toLowerCase().includes(t) || x.customerName.toLowerCase().includes(t) || x.serial.toLowerCase().includes(t) || x.model.toLowerCase().includes(t))
      .slice(0, 5);
    return { l, w };
  }, [q, leads, workOrders]);
  return (
    <div className="search" ref={pop.ref}>
      <Search size={16} />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          pop.setOpen(true);
        }}
        onFocus={() => pop.setOpen(true)}
        placeholder="Search leads, Work Orders, serials…"
        aria-label="Search"
      />
      {pop.open && results && (
        <div className="popover search-pop">
          {results.l.length + results.w.length === 0 && <p className="muted small pad">No matches for “{q}”.</p>}
          {results.l.length > 0 && <div className="eyebrow pad-x">Leads</div>}
          {results.l.map((x) => (
            <button
              key={x.id}
              className="menu-item"
              onClick={() => {
                openLead(x.id);
                pop.setOpen(false);
                setQ('');
              }}
            >
              <PhoneCall size={15} />
              <span className="grow">
                {x.name}
                <small>
                  {x.phone} · {x.stage}
                </small>
              </span>
            </button>
          ))}
          {results.w.length > 0 && <div className="eyebrow pad-x">Work Orders</div>}
          {results.w.map((x) => (
            <button
              key={x.id}
              className="menu-item"
              onClick={() => {
                openWO(x.id);
                pop.setOpen(false);
                setQ('');
              }}
            >
              <Wrench size={15} />
              <span className="grow">
                {x.id} · {x.model}
                <small>
                  {x.customerName} · {x.status} · {x.locationId ?? 'no location'}
                </small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const s = useStore();
  const nav = useNavigate();
  const pop = usePopover();
  const items = useMemo(() => {
    const out: { icon: ReactNode; text: string; to: string; n: number }[] = [];
    const late = s.leads.filter((l) => l.stage === 'New Lead' && Date.now() - new Date(l.createdAt).getTime() > s.settings.firstCallHours * HOUR).length;
    if (late) out.push({ icon: <PhoneCall size={16} />, n: late, text: `lead${late > 1 ? 's' : ''} waiting more than ${s.settings.firstCallHours}h for a first call`, to: '/crm?stage=New+Lead' });
    const fu = s.leads.filter((l) => l.nextFollowUp && l.stage !== 'Deal Won' && l.stage !== 'Deal Lost' && new Date(l.nextFollowUp).getTime() < Date.now() + 12 * HOUR).length;
    if (fu) out.push({ icon: <AlarmClock size={16} />, n: fu, text: `follow-up${fu > 1 ? 's' : ''} due today or overdue`, to: '/crm?followup=due&view=table' });
    const gifts = s.leads.filter((l) => l.giftStatus === 'Pending').length;
    if (gifts) out.push({ icon: <Gift size={16} />, n: gifts, text: `referral gift${gifts > 1 ? 's' : ''} pending review`, to: '/referrals?gift=Pending' });
    const appr = s.workOrders.filter((w) => w.status === 'Awaiting Customer Approval').length;
    if (appr) out.push({ icon: <FileCheck2 size={16} />, n: appr, text: `estimate${appr > 1 ? 's' : ''} awaiting customer approval`, to: '/workshop?status=Awaiting+Customer+Approval' });
    const od = s.workOrders.filter(isOverdue).length;
    if (od) out.push({ icon: <ClipboardList size={16} />, n: od, text: `repair${od > 1 ? 's' : ''} past the due date`, to: '/workshop?flag=overdue' });
    const un = s.workOrders.filter((w) => w.status !== 'Picked Up' && !w.locationId).length;
    if (un) out.push({ icon: <MapPin size={16} />, n: un, text: `item${un > 1 ? 's' : ''} without a Warehouse Location`, to: '/warehouse' });
    return out;
  }, [s]);
  return (
    <div className="pop-wrap" ref={pop.ref}>
      <button className="icon-btn" aria-label={`Notifications (${items.length})`} aria-expanded={pop.open} onClick={() => pop.setOpen(!pop.open)}>
        <Bell size={18} />
        {items.length > 0 && <b className="dot-count">{items.length}</b>}
      </button>
      {pop.open && (
        <div className="popover right">
          <div className="eyebrow pad-x">Needs attention</div>
          {items.length === 0 && <p className="muted small pad">All clear — nothing needs attention.</p>}
          {items.map((it, i) => (
            <button
              key={i}
              className="menu-item"
              onClick={() => {
                nav(it.to);
                pop.setOpen(false);
              }}
            >
              {it.icon}
              <span className="grow">
                <b>{it.n}</b> {it.text}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ProfileMenu() {
  const settings = useStore((s) => s.settings);
  const reps = useStore((s) => s.reps);
  const update = useStore((s) => s.updateSettings);
  const restore = useStore((s) => s.restoreSample);
  const nav = useNavigate();
  const pop = usePopover();
  const who: Record<Role, { name: string; title: string }> = {
    Manager: { name: MANAGER, title: 'Operations Manager' },
    'Sales Representative': { name: reps[0]?.name ?? 'Sales Representative', title: 'Sales Representative' },
    Technician: { name: 'Workshop tablet', title: 'Technician view' },
  };
  const me = who[settings.role];
  return (
    <div className="pop-wrap" ref={pop.ref}>
      <button className="profile-btn" aria-expanded={pop.open} onClick={() => pop.setOpen(!pop.open)}>
        <Avatar name={me.name} color="#ff6a3d" size={34} />
        <span className="profile-text">
          <b>{me.name}</b>
          <small>{me.title}</small>
        </span>
      </button>
      {pop.open && (
        <div className="popover right">
          <div className="eyebrow pad-x">Demo user — view as</div>
          {(Object.keys(who) as Role[]).map((r) => (
            <button
              key={r}
              className={cx('menu-item', settings.role === r && 'on')}
              onClick={() => {
                update({ role: r });
                toast(`Now viewing the demo as ${r}`, 'info');
                pop.setOpen(false);
              }}
            >
              <span className={cx('radio', settings.role === r && 'on')} />
              <span className="grow">
                {r}
                <small>{r === 'Manager' ? 'Full access, queue reordering and overrides' : r === 'Technician' ? 'Queue order is strictly enforced' : 'Works leads through the pipeline'}</small>
              </span>
            </button>
          ))}
          <hr />
          <button className="menu-item" onClick={() => (nav('/refer'), pop.setOpen(false))}>
            <Tablet size={15} />
            <span className="grow">Open tablet referral form</span>
          </button>
          <button className="menu-item" onClick={() => (nav('/settings'), pop.setOpen(false))}>
            <SettingsIcon size={15} />
            <span className="grow">Settings</span>
          </button>
          <button
            className="menu-item"
            onClick={async () => {
              pop.setOpen(false);
              if (await confirmDialog({ title: 'Restore the sample data?', body: 'Everything you changed in this demo will be replaced with the original sample records.', confirmLabel: 'Restore sample data' })) {
                restore();
                toast('Sample data restored');
              }
            }}
          >
            <RotateCcw size={15} />
            <span className="grow">Restore sample data</span>
          </button>
        </div>
      )}
    </div>
  );
}

function Shell() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('librax-nav') === '1');
  const [mobileNav, setMobileNav] = useState(false);
  const loc = useLocation();
  const [params] = useSearchParams();
  const { close } = useOpeners();
  const ui = useUI();
  const current = NAV.find((n) => (n.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(n.to))) ?? NAV[0];

  useEffect(() => {
    setMobileNav(false);
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  useEffect(() => localStorage.setItem('librax-nav', collapsed ? '1' : '0'), [collapsed]);

  return (
    <div className={cx('app', collapsed && 'nav-collapsed', mobileNav && 'nav-open')}>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden>
            L
          </span>
          <span className="brand-text">
            <b>Librax</b>
            <small>Operations</small>
          </span>
        </div>
        <nav aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => cx('nav-item', isActive && 'on')} title={n.label}>
              <n.icon size={19} />
              <span>{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="demo-chip" title="Front-end demo: nothing leaves this browser">
            <i />
            <span>
              <b>Demo mode</b>
              <small>Sample data, saved in this browser</small>
            </span>
          </div>
          <button className="collapse-btn" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
            <span>Collapse</span>
          </button>
        </div>
      </aside>
      <div className="scrim" onClick={() => setMobileNav(false)} />

      <div className="main">
        <header className="topbar">
          <button className="icon-btn only-mobile" aria-label="Open navigation" onClick={() => setMobileNav(true)}>
            <Menu size={20} />
          </button>
          <div className="topbar-title">
            <h1>{current.label}</h1>
            <p>{current.sub}</p>
          </div>
          <GlobalSearch />
          <div className="topbar-actions">
            <Btn variant="light" icon={<UserPlus size={16} />} onClick={openReferral} className="hide-sm" title="Add referral" aria-label="Add referral">
              Add referral
            </Btn>
            <Btn variant="primary" icon={<PackagePlus size={16} />} onClick={openReceive} className="hide-sm" title="Receive equipment" aria-label="Receive equipment">
              Receive equipment
            </Btn>
            <Notifications />
            <ProfileMenu />
          </div>
        </header>
        <div className="quick-mobile">
          <Btn variant="light" block icon={<UserPlus size={16} />} onClick={openReferral}>
            Add referral
          </Btn>
          <Btn variant="primary" block icon={<PackagePlus size={16} />} onClick={openReceive}>
            Receive equipment
          </Btn>
        </div>
        <main className="page" key={loc.pathname}>
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/referrals" element={<Referrals />} />
            <Route path="/crm" element={<CRM />} />
            <Route path="/workshop" element={<Workshop />} />
            <Route path="/warehouse" element={<Warehouse />} />
            <Route path="/technicians" element={<Technicians />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      <LeadDrawer id={params.get('lead')} onClose={close} />
      <WorkOrderDrawer id={params.get('wo')} onClose={close} />
      <Modal open={ui.referralOpen} onClose={() => useUI.setState({ referralOpen: false })} title="Add referral" eyebrow="Referrals" size="lg">
        <ReferralForm onDone={() => useUI.setState({ referralOpen: false })} />
      </Modal>
      <ReceiveEquipment open={ui.receiveOpen} onClose={() => useUI.setState({ receiveOpen: false })} />
    </div>
  );
}

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/refer" element={<KioskReferral />} />
        <Route path="/*" element={<Shell />} />
      </Routes>
      <Toaster />
      <ConfirmHost />
    </>
  );
}
