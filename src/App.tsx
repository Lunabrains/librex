import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlarmClock, Bell, ChevronsLeft, ChevronsRight, ChevronsUpDown, ClipboardList, FileCheck2, Gift, LayoutGrid, ListOrdered, MapPin, PackagePlus, PackageX, PhoneCall, Plus, RotateCcw, Search, Settings as SettingsIcon, ShoppingBag, Tablet, UserPlus } from 'lucide-react';
import { CAN, NAV, canVisit, currentNav, homeFor } from './access';
import { HOUR, cx, isLowStock, isOverdue } from './lib';
import { MANAGER } from './seed';
import { personaPatch, queueFor, useMe, useStore } from './store';
import { Avatar, ConfirmHost, DropMark, Modal, Toaster, Wordmark, confirmDialog, openPalette, openReceive, openReferral, openSale, toast, useOpeners, usePointerEffects, useUI } from './ui';
import Overview from './pages/Overview';
import Referrals from './pages/Referrals';
import CRM from './pages/CRM';
import Workshop from './pages/Workshop';
import Warehouse from './pages/Warehouse';
import Technicians from './pages/Technicians';
import Inventory from './pages/Inventory';
import Reports from './pages/Reports';
import SettingsPage from './pages/Settings';
import ReferralForm, { KioskReferral } from './components/ReferralForm';
import LeadDrawer from './components/LeadDrawer';
import WorkOrderDrawer from './components/WorkOrderDrawer';
import ReceiveEquipment from './components/ReceiveEquipment';
import SaleDialog from './components/SaleDialog';
import CommandPalette from './components/CommandPalette';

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

/** One "New" button instead of a row of them; what it offers depends on the role. */
function NewMenu() {
  const me = useMe();
  const pop = usePopover();
  const items = [
    CAN.refer(me.role) && { label: 'Add referral', hint: 'A guest refers someone at a dinner', icon: <UserPlus size={17} />, run: openReferral },
    CAN.sell(me.role) && { label: 'New sale', hint: 'Sell products from stock', icon: <ShoppingBag size={17} />, run: openSale },
    CAN.receive(me.role) && { label: 'Receive equipment', hint: 'A Machine or Iron comes in for repair', icon: <PackagePlus size={17} />, run: openReceive },
  ].filter(Boolean) as { label: string; hint: string; icon: ReactNode; run: () => void }[];
  if (!items.length) return null;
  return (
    <div className="pop-wrap" ref={pop.ref}>
      <button className="btn btn-primary btn-md" aria-expanded={pop.open} onClick={() => pop.setOpen(!pop.open)}>
        <Plus size={17} />
        <span className="hide-sm">New</span>
      </button>
      {pop.open && (
        <div className="popover right">
          <div className="eyebrow pad-x">Start something</div>
          {items.map((it) => (
            <button
              key={it.label}
              className="menu-item"
              onClick={() => {
                pop.setOpen(false);
                it.run();
              }}
            >
              {it.icon}
              <span className="grow">
                {it.label}
                <small>{it.hint}</small>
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
  const me = useMe();
  const nav = useNavigate();
  const pop = usePopover();
  const items = useMemo(() => {
    const out: { icon: ReactNode; text: string; to: string; n: number }[] = [];
    if (me.role === 'Technician') {
      const q = queueFor(s.workOrders, me.id);
      if (q.length) out.push({ icon: <ListOrdered size={16} />, n: q.length, text: `task${q.length > 1 ? 's' : ''} in your queue`, to: '/technicians' });
      const od = q.filter(isOverdue).length;
      if (od) out.push({ icon: <AlarmClock size={16} />, n: od, text: `of your tasks ${od > 1 ? 'are' : 'is'} past the due date`, to: '/technicians' });
      return out;
    }
    const mine = me.role === 'Sales Representative';
    const leads = mine ? s.leads.filter((l) => l.repId === me.id) : s.leads;
    const late = leads.filter((l) => l.stage === 'New Lead' && Date.now() - new Date(l.createdAt).getTime() > s.settings.firstCallHours * HOUR).length;
    if (late) out.push({ icon: <PhoneCall size={16} />, n: late, text: `lead${late > 1 ? 's' : ''} waiting more than ${s.settings.firstCallHours}h for a first call`, to: '/crm?stage=New+Lead' });
    const fu = leads.filter((l) => l.nextFollowUp && l.stage !== 'Deal Won' && l.stage !== 'Deal Lost' && new Date(l.nextFollowUp).getTime() < Date.now() + 12 * HOUR).length;
    if (fu) out.push({ icon: <AlarmClock size={16} />, n: fu, text: `follow-up${fu > 1 ? 's' : ''} due today or overdue`, to: '/crm?followup=due&view=table' });
    const low = s.products.filter(isLowStock).length;
    if (low) out.push({ icon: <PackageX size={16} />, n: low, text: `product${low > 1 ? 's' : ''} low on stock or sold out`, to: '/inventory?stock=low' });
    if (mine) return out;
    const gifts = s.leads.filter((l) => l.giftStatus === 'Pending').length;
    if (gifts) out.push({ icon: <Gift size={16} />, n: gifts, text: `referral gift${gifts > 1 ? 's' : ''} pending review`, to: '/referrals?gift=Pending' });
    const appr = s.workOrders.filter((w) => w.status === 'Awaiting Customer Approval').length;
    if (appr) out.push({ icon: <FileCheck2 size={16} />, n: appr, text: `estimate${appr > 1 ? 's' : ''} awaiting customer approval`, to: '/workshop?status=Awaiting+Customer+Approval' });
    const od = s.workOrders.filter(isOverdue).length;
    if (od) out.push({ icon: <ClipboardList size={16} />, n: od, text: `repair${od > 1 ? 's' : ''} past the due date`, to: '/workshop?flag=overdue' });
    const un = s.workOrders.filter((w) => w.status !== 'Picked Up' && !w.locationId).length;
    if (un) out.push({ icon: <MapPin size={16} />, n: un, text: `item${un > 1 ? 's' : ''} without a Warehouse Location`, to: '/warehouse' });
    return out;
  }, [s, me]);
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

/** Switch who the demo is viewed as: the manager, one Sales Representative or one Technician. */
function PersonaMenu() {
  const me = useMe();
  const { reps, technicians, updateSettings, restoreSample } = useStore();
  const nav = useNavigate();
  const pop = usePopover();
  const pick = (value: string, name: string, role: 'Manager' | 'Sales Representative' | 'Technician') => {
    updateSettings(personaPatch(value));
    pop.setOpen(false);
    nav(homeFor(role));
    toast(`Now viewing as ${name}`, 'info');
  };
  const option = (value: string, name: string, title: string, color: string, role: 'Manager' | 'Sales Representative' | 'Technician', active: boolean) => (
    <button key={value} className={cx('menu-item', active && 'on')} onClick={() => pick(value, name, role)}>
      <Avatar name={name} color={color} size={30} />
      <span className="grow">
        {name}
        <small>{title}</small>
      </span>
      <span className={cx('radio', active && 'on')} />
    </button>
  );
  return (
    <div className="pop-wrap" ref={pop.ref}>
      <button className="persona-btn" aria-expanded={pop.open} aria-label={`Viewing as ${me.name}, ${me.title}. Change demo user`} onClick={() => pop.setOpen(!pop.open)}>
        <Avatar name={me.name} color={me.color} size={36} />
        <span className="profile-text">
          <b>{me.name}</b>
          <small>{me.title}</small>
        </span>
        <ChevronsUpDown size={15} />
      </button>
      {pop.open && (
        <div className="popover right">
          <div className="eyebrow pad-x">View the demo as · Manager</div>
          {option('manager', MANAGER, 'Sees and controls everything', '#4fd8e8', 'Manager', me.role === 'Manager')}
          <div className="eyebrow pad-x">Sales Representatives</div>
          {reps.filter((r) => r.active).map((r) => option(`rep:${r.id}`, r.name, 'Own leads, referrals and sales', r.color, 'Sales Representative', me.role === 'Sales Representative' && me.id === r.id))}
          <div className="eyebrow pad-x">Technicians</div>
          {technicians.map((t) => option(`tech:${t.id}`, t.name, `${t.equipmentType} tasks in order · warehouse`, t.color, 'Technician', me.role === 'Technician' && me.id === t.id))}
          <hr />
          {CAN.refer(me.role) && (
            <button className="menu-item" onClick={() => (nav('/refer'), pop.setOpen(false))}>
              <Tablet size={15} />
              <span className="grow">Open tablet referral form</span>
            </button>
          )}
          {me.role === 'Manager' && (
            <button className="menu-item" onClick={() => (nav('/settings'), pop.setOpen(false))}>
              <SettingsIcon size={15} />
              <span className="grow">Settings</span>
            </button>
          )}
          <button
            className="menu-item"
            onClick={async () => {
              pop.setOpen(false);
              if (await confirmDialog({ title: 'Restore the sample data?', body: 'Everything you changed in this demo will be replaced with the original sample records.', confirmLabel: 'Restore sample data' })) {
                restoreSample();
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
  const me = useMe();
  const [wide, setWide] = useState(() => localStorage.getItem('librex-nav') === 'wide');
  const [more, setMore] = useState(false);
  const loc = useLocation();
  const [params] = useSearchParams();
  const { close } = useOpeners();
  const ui = useUI();
  usePointerEffects();

  useEffect(() => {
    setMore(false);
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  useEffect(() => localStorage.setItem('librex-nav', wide ? 'wide' : 'compact'), [wide]);
  // flag the document once the page has scrolled, so the top bar can turn solid (see .topbar-shade)
  useEffect(() => {
    const root = document.documentElement;
    const onScroll = () => root.classList.toggle('scrolled', window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      root.classList.remove('scrolled');
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openPalette();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // a role can only open its own pages, even with a typed address
  if (!canVisit(me.role, loc.pathname)) return <Navigate to={homeFor(me.role)} replace />;

  const nav = NAV[me.role];
  const current = currentNav(me.role, loc.pathname);
  const tabs = nav.length <= 5 ? nav : nav.slice(0, 4);

  return (
    <div className={cx('app', wide && 'rail-wide')}>
      <div className="aurora" aria-hidden>
        <i />
        <i />
        <i />
      </div>

      <aside className="rail">
        <Link to={homeFor(me.role)} className="rail-brand" aria-label="Librex Operations home">
          <span className="brand-tile">
            <DropMark size={26} />
          </span>
          <Wordmark />
        </Link>
        <nav aria-label="Main">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => cx('rail-item', isActive && 'on')} title={n.label}>
              <span className="rail-ico">
                <n.icon size={20} />
              </span>
              <span>{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="rail-foot">
          <div className="demo-chip" title="Front-end demo: sample data, saved only in this browser">
            <i />
            <span>
              <b>Demo mode</b>
              <small>Sample data, in this browser</small>
            </span>
          </div>
          <button className="rail-pin" onClick={() => setWide(!wide)} aria-label={wide ? 'Collapse navigation' : 'Expand navigation'}>
            {wide ? <ChevronsLeft size={18} /> : <ChevronsRight size={18} />}
            <span>Collapse</span>
          </button>
        </div>
      </aside>

      <div className="main">
        <div className="topbar-shade" aria-hidden />
        <header className="topbar">
          <Link to={homeFor(me.role)} className="only-mobile" aria-label="Librex Operations home">
            <DropMark size={26} />
          </Link>
          <div className="topbar-title">
            <h1>{current.label}</h1>
            <p>{current.sub}</p>
          </div>
          <button className="cmdk-trigger" onClick={openPalette} aria-label="Search or jump to (Ctrl K)">
            <Search size={17} />
            <span>Search or jump to…</span>
            <kbd>Ctrl K</kbd>
          </button>
          <div className="topbar-actions">
            <NewMenu />
            <Notifications />
            <PersonaMenu />
          </div>
        </header>
        <main className="page" key={`${me.role}-${me.id}-${loc.pathname}`}>
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/referrals" element={<Referrals />} />
            <Route path="/crm" element={<CRM />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/workshop" element={<Workshop />} />
            <Route path="/warehouse" element={<Warehouse />} />
            <Route path="/technicians" element={<Technicians />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to={homeFor(me.role)} replace />} />
          </Routes>
        </main>
      </div>

      <nav className="tabbar glass" aria-label="Main">
        {tabs.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => cx('tab-item', isActive && 'on')}>
            <span className="tab-ico">
              <n.icon size={20} />
            </span>
            <span>{n.label}</span>
          </NavLink>
        ))}
        {nav.length > 5 && (
          <button className={cx('tab-item', !tabs.includes(current) && 'on')} onClick={() => setMore(true)}>
            <span className="tab-ico">
              <LayoutGrid size={20} />
            </span>
            <span>More</span>
          </button>
        )}
      </nav>
      {more && (
        <div className="overlay" style={{ placeItems: 'end stretch', padding: 0 }} onMouseDown={(e) => e.target === e.currentTarget && setMore(false)}>
          <div className="sheet" role="dialog" aria-label="All pages">
            <div className="row between" style={{ padding: '0 6px 10px' }}>
              <Wordmark />
              <div className="demo-chip">
                <i />
                <span>
                  <b>Demo mode</b>
                  <small>Sample data, in this browser</small>
                </span>
              </div>
            </div>
            <div className="sheet-grid">
              {nav.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => cx('sheet-item', isActive && 'on')}>
                  <n.icon size={22} />
                  {n.label}
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      )}

      {CAN.seeLeads(me.role) && <LeadDrawer id={params.get('lead')} onClose={close} />}
      {CAN.seeWorkOrders(me.role) && <WorkOrderDrawer id={params.get('wo')} onClose={close} />}
      {CAN.refer(me.role) && (
        <Modal open={ui.referralOpen} onClose={() => useUI.setState({ referralOpen: false })} title="Add referral" eyebrow="Referrals" size="lg">
          <ReferralForm onDone={() => useUI.setState({ referralOpen: false })} />
        </Modal>
      )}
      {CAN.receive(me.role) && <ReceiveEquipment open={ui.receiveOpen} onClose={() => useUI.setState({ receiveOpen: false })} />}
      {CAN.sell(me.role) && <SaleDialog open={ui.saleOpen} onClose={() => useUI.setState({ saleOpen: false })} />}
      <CommandPalette />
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
