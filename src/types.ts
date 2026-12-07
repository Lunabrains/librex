export type Stage = 'New Lead' | 'Contacted' | 'Meeting' | 'Deal Won' | 'Deal Lost';
export type GiftStatus = 'Not qualified' | 'Pending' | 'Approved' | 'Issued';
export type EquipmentType = 'Machine' | 'Iron';
export type RepairStatus =
  | 'Received'
  | 'Waiting for Assessment'
  | 'Assessment Complete'
  | 'Awaiting Customer Approval'
  | 'Approved'
  | 'Rejected'
  | 'Queued'
  | 'In Progress'
  | 'Repair Complete'
  | 'Ready for Pickup'
  | 'Picked Up';
export type Role = 'Manager' | 'Sales Representative' | 'Technician';
export type Area = 'referral' | 'crm' | 'workshop' | 'warehouse' | 'inventory';
export type ProductCategory = 'Machine' | 'Iron' | 'Accessory' | 'Consumable' | 'Spare part';
export type Currency = 'USD' | 'LBP' | 'EUR';

export interface SalesRep {
  id: string;
  name: string;
  phone: string;
  color: string;
  active: boolean;
}

export interface Technician {
  id: string;
  name: string;
  phone: string;
  equipmentType: EquipmentType;
  color: string;
}

export interface DinnerEvent {
  id: string;
  name: string;
  date: string;
  location: string;
  host: string;
}

export interface Submission {
  id: string;
  referrerName: string;
  referrerPhone: string;
  eventId: string;
  repId: string;
  consent: boolean;
  createdAt: string;
  leadIds: string[];
}

export interface TimelineEntry {
  id: string;
  at: string;
  text: string;
  kind: 'stage' | 'call' | 'meeting' | 'note' | 'gift' | 'system' | 'assign';
}

export interface Call {
  id: string;
  at: string;
  outcome: string;
  note: string;
  by: string;
}

export interface Meeting {
  id: string;
  at: string;
  kind: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled';
  note: string;
}

export interface Lead {
  id: string;
  name: string;
  phone: string;
  notes: string;
  source: string;
  submissionId: string | null;
  eventId: string | null;
  referrerName: string;
  referrerPhone: string;
  repId: string;
  stage: Stage;
  createdAt: string;
  stageChangedAt: string;
  calls: Call[];
  meetings: Meeting[];
  nextFollowUp: string | null;
  giftStatus: GiftStatus;
  giftNote: string;
  outcomeReason: string;
  timeline: TimelineEntry[];
}

export interface LineItem {
  id: string;
  kind: 'Parts' | 'Labor' | 'Other';
  description: string;
  amount: number;
}

export interface HistoryEntry {
  id: string;
  at: string;
  kind: 'status' | 'technician' | 'price' | 'location' | 'work' | 'note' | 'approval' | 'override';
  text: string;
  by: string;
}

export interface WorkSession {
  start: string;
  end?: string;
}

export interface ApprovalRecord {
  id: string;
  at: string;
  decision: 'Sent to customer' | 'Approved' | 'Rejected';
  note: string;
  total: number;
}

export interface WorkOrder {
  id: string;
  customerName: string;
  customerPhone: string;
  type: EquipmentType;
  brand: string;
  model: string;
  serial: string;
  receivedAt: string;
  dueDate: string;
  issue: string;
  photos: string[];
  locationId: string | null;
  technicianId: string;
  priority: string;
  status: RepairStatus;
  techNotes: string;
  diagnosis: string;
  recommendedRepair: string;
  estimate: LineItem[];
  approvals: ApprovalRecord[];
  actualCost: number | null;
  partsUsed: string;
  repairOutcome: string;
  sessions: WorkSession[];
  startedAt: string | null;
  completedAt: string | null;
  pickedUpAt: string | null;
  queueOrder: number;
  history: HistoryEntry[];
}

export interface WLocation {
  id: string;
  rack: string;
  state: 'available' | 'reserved' | 'blocked';
  note: string;
}

export interface Activity {
  id: string;
  at: string;
  area: Area;
  text: string;
  ref?: { kind: 'lead' | 'wo' | 'product' | 'sale'; id: string };
}

/* ---------- inventory: products the business sells, plus spare parts ---------- */
export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  /** Selling price and unit cost, in USD. */
  price: number;
  cost: number;
  stock: number;
  /** At or below this level the product is flagged as low stock. */
  reorderLevel: number;
  /** Stockroom shelf, separate from the repair warehouse locations. */
  shelf: string;
  description: string;
  active: boolean;
}

export interface StockMove {
  id: string;
  at: string;
  productId: string;
  type: 'Received' | 'Sold' | 'Adjusted' | 'Used in repair';
  /** Signed change in units. */
  qty: number;
  note: string;
  by: string;
  ref?: { kind: 'sale' | 'wo'; id: string };
}

export interface SaleItem {
  productId: string;
  name: string;
  qty: number;
  unitPrice: number;
}

export interface Sale {
  id: string;
  at: string;
  customerName: string;
  customerPhone: string;
  items: SaleItem[];
  total: number;
  repId: string;
  /** Set when the sale closes a referral lead (Deal Won). */
  leadId: string | null;
  payment: string;
  note: string;
}

export interface Priority {
  id: string;
  label: string;
}

export interface Settings {
  currency: Currency;
  rates: Record<Currency, number>;
  giftValue: number;
  /** '' = choose each time, 'round-robin', or a sales representative id */
  defaultRepId: string;
  autoGiftOnWon: boolean;
  giftRule: string;
  priorities: Priority[];
  targetDays: number;
  waitingDays: number;
  firstCallHours: number;
  role: Role;
  /** Which Sales Representative / Technician the demo is viewed as when the role is not Manager. */
  actingRepId: string;
  actingTechId: string;
}

export interface Data {
  reps: SalesRep[];
  technicians: Technician[];
  events: DinnerEvent[];
  submissions: Submission[];
  leads: Lead[];
  workOrders: WorkOrder[];
  locations: WLocation[];
  activity: Activity[];
  products: Product[];
  stockMoves: StockMove[];
  sales: Sale[];
  settings: Settings;
  woCounter: number;
  saleCounter: number;
  rrIndex: number;
}
