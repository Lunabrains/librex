import { BarChart3, Boxes, HardHat, KanbanSquare, LayoutDashboard, ListOrdered, Package, Settings, Users, Wrench, type LucideIcon } from 'lucide-react';
import type { Role } from './types';

export interface NavItem {
  to: string;
  label: string;
  sub: string;
  icon: LucideIcon;
}

/**
 * What each role can reach. A page that is not listed here cannot be opened by
 * that role, even by typing the address — the shell redirects to the role's home.
 */
export const NAV: Record<Role, NavItem[]> = {
  Manager: [
    { to: '/', label: 'Overview', icon: LayoutDashboard, sub: 'Referrals, sales, workshop and stock at a glance' },
    { to: '/referrals', label: 'Referrals', icon: Users, sub: 'Dinner referrals and the referral gift' },
    { to: '/crm', label: 'Sales CRM', icon: KanbanSquare, sub: 'Pipeline from New Lead to Deal Won' },
    { to: '/inventory', label: 'Inventory', icon: Package, sub: 'Products for sale, stock levels and sales' },
    { to: '/workshop', label: 'Workshop', icon: Wrench, sub: 'Repair intake, assessment and approval' },
    { to: '/warehouse', label: 'Warehouse', icon: Boxes, sub: 'Where every Machine and Iron under repair is stored' },
    { to: '/technicians', label: 'Technicians', icon: HardHat, sub: 'Sequential repair queues' },
    { to: '/reports', label: 'Reports', icon: BarChart3, sub: 'Performance across sales, stock and repairs' },
    { to: '/settings', label: 'Settings', icon: Settings, sub: 'Team, warehouse and demo controls' },
  ],
  'Sales Representative': [
    { to: '/crm', label: 'My pipeline', icon: KanbanSquare, sub: 'Your leads, from New Lead to Deal Won' },
    { to: '/referrals', label: 'My referrals', icon: Users, sub: 'Referrals assigned to you' },
    { to: '/inventory', label: 'Products', icon: Package, sub: 'What is in stock, and your sales' },
  ],
  Technician: [
    { to: '/technicians', label: 'My tasks', icon: ListOrdered, sub: 'Your repairs, one at a time and in order' },
    { to: '/warehouse', label: 'Warehouse', icon: Boxes, sub: 'Find where equipment is stored' },
  ],
};

const matches = (to: string, pathname: string) => (to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`));
export const homeFor = (role: Role) => NAV[role][0].to;
export const canVisit = (role: Role, pathname: string) => NAV[role].some((n) => matches(n.to, pathname));
export const currentNav = (role: Role, pathname: string) => NAV[role].find((n) => matches(n.to, pathname)) ?? NAV[role][0];

/** Global "New…" actions each role may start. */
export const CAN = {
  refer: (role: Role) => role !== 'Technician',
  receive: (role: Role) => role === 'Manager',
  sell: (role: Role) => role !== 'Technician',
  manageStock: (role: Role) => role === 'Manager',
  seeLeads: (role: Role) => role !== 'Technician',
  seeWorkOrders: (role: Role) => role !== 'Sales Representative',
};
