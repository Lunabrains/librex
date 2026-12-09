import { DAY, HOUR, MIN } from './lib';
import type {
  Activity,
  Data,
  DinnerEvent,
  EquipmentType,
  HistoryEntry,
  Lead,
  LineItem,
  Product,
  ProductCategory,
  RepairStatus,
  Sale,
  SalesRep,
  Settings,
  Stage,
  StockMove,
  Submission,
  Technician,
  WLocation,
  WorkOrder,
} from './types';

export const MANAGER = 'Nadine Farah';

export function defaultSettings(): Settings {
  return {
    currency: 'USD',
    rates: { USD: 1, LBP: 89500, EUR: 0.92 },
    giftValue: 150,
    defaultRepId: 'round-robin',
    autoGiftOnWon: true,
    giftRule:
      'Demo rule: a referral gift becomes "Pending" for review when the referred person reaches Deal Won (purchased Ritello). A manager then approves and issues it. Eligibility rules are not final — every status can be edited by hand.',
    priorities: [
      { id: 'urgent', label: 'Urgent' },
      { id: 'high', label: 'High' },
      { id: 'normal', label: 'Normal' },
      { id: 'low', label: 'Low' },
    ],
    targetDays: 7,
    waitingDays: 8,
    firstCallHours: 24,
    role: 'Manager',
    actingRepId: 'rep_maya',
    actingTechId: 'tech_machine',
  };
}

export function defaultReps(): SalesRep[] {
  return [
    { id: 'rep_maya', name: 'Maya Khoury', phone: '+961 3 418 220', color: '#ff6a3d', active: true },
    { id: 'rep_karim', name: 'Karim Haddad', phone: '+961 70 562 913', color: '#7aa7ff', active: true },
    { id: 'rep_rana', name: 'Rana Saad', phone: '+961 71 230 884', color: '#5bd6a0', active: true },
    { id: 'rep_elie', name: 'Elie Nassar', phone: '+961 76 905 147', color: '#b79cff', active: true },
  ];
}

export function defaultTechnicians(): Technician[] {
  return [
    { id: 'tech_machine', name: 'Georges Abi Nader', phone: '+961 3 771 604', equipmentType: 'Machine', color: '#f5c05a' },
    { id: 'tech_iron', name: 'Hassan Mansour', phone: '+961 70 118 352', equipmentType: 'Iron', color: '#f48fb1' },
  ];
}

/** Products Librex sells, plus the spare parts the workshop uses. Stock figures are the current ones. */
export function defaultProducts(): Product[] {
  const p = (id: string, sku: string, name: string, category: ProductCategory, price: number, cost: number, stock: number, reorderLevel: number, shelf: string, description: string): Product => ({
    id,
    sku,
    name,
    category,
    price,
    cost,
    stock,
    reorderLevel,
    shelf,
    description,
    active: true,
  });
  return [
    p('p_pro_s2', 'RT-M-PS2', 'Ritello Pro S2', 'Machine', 2400, 1450, 6, 3, 'S1', 'Flagship Ritello cleaning system with the full attachment set.'),
    p('p_pro_s1', 'RT-M-PS1', 'Ritello Pro S1', 'Machine', 1900, 1150, 4, 2, 'S1', 'Previous-generation Pro system, same motor platform.'),
    p('p_home', 'RT-M-HOM', 'Ritello Home', 'Machine', 1350, 820, 2, 3, 'S2', 'Compact system for apartments.'),
    p('p_x2', 'RT-I-SX2', 'Ritello Steam X2', 'Iron', 420, 240, 9, 4, 'S3', 'Steam iron with pressurised boiler.'),
    p('p_x1', 'RT-I-SX1', 'Ritello Steam X1', 'Iron', 320, 180, 12, 4, 'S3', 'Everyday steam iron.'),
    p('p_press', 'RT-I-P300', 'Ritello Press 300', 'Iron', 540, 310, 0, 2, 'S4', 'Ironing press for linens.'),
    p('p_hepa', 'RT-A-HEPA', 'HEPA filter cartridge', 'Accessory', 45, 18, 34, 12, 'S5', 'Replacement filter, fits every Ritello machine.'),
    p('p_brush', 'RT-A-BRSH', 'Upholstery brush set', 'Accessory', 60, 24, 15, 6, 'S5', 'Three brushes for sofas, mattresses and curtains.'),
    p('p_hose', 'RT-A-HOSE', 'Flexible hose 2 m', 'Accessory', 85, 38, 5, 5, 'S6', 'Replacement hose with swivel handle.'),
    p('p_aroma', 'RT-C-AROM', 'Aroma pack (4 scents)', 'Consumable', 18, 6, 48, 20, 'S7', 'Fragrance drops for the water basin.'),
    p('p_descale', 'RT-C-DESC', 'Descaler 500 ml', 'Consumable', 12, 4, 7, 15, 'S7', 'Descaling liquid for irons and boilers.'),
    p('p_sp_brush', 'SP-M-CBR', 'Motor carbon brush set', 'Spare part', 38, 14, 11, 6, 'P1', 'Workshop spare part for Ritello machines.'),
    p('p_sp_belt', 'SP-M-BLT', 'Drive belt and gasket', 'Spare part', 22, 8, 3, 5, 'P1', 'Workshop spare part for Ritello machines.'),
    p('p_sp_thermo', 'SP-I-THR', 'Thermostat assembly', 'Spare part', 18, 7, 9, 4, 'P2', 'Workshop spare part for Ritello irons.'),
    p('p_sp_seal', 'SP-I-SEL', 'Steam valve seal kit', 'Spare part', 9, 3, 22, 8, 'P2', 'Workshop spare part for Ritello irons.'),
  ];
}

export function defaultLocations(): WLocation[] {
  const out: WLocation[] = [];
  for (const rack of ['A', 'B', 'C', 'D']) {
    for (let i = 1; i <= 5; i++) out.push({ id: `${rack}${i}`, rack, state: 'available', note: '' });
  }
  const set = (id: string, state: WLocation['state'], note: string) => {
    const l = out.find((x) => x.id === id)!;
    l.state = state;
    l.note = note;
  };
  set('D2', 'reserved', 'Reserved for an incoming Ritello Pro S2 (expected tomorrow)');
  set('D5', 'blocked', 'Shelf bracket being replaced');
  return out;
}

export function emptyData(): Data {
  return {
    reps: defaultReps(),
    technicians: defaultTechnicians(),
    events: [],
    submissions: [],
    leads: [],
    workOrders: [],
    locations: defaultLocations().map((l) => ({ ...l, state: 'available', note: '' })),
    activity: [],
    products: [],
    stockMoves: [],
    sales: [],
    settings: defaultSettings(),
    woCounter: 1000,
    saleCounter: 2000,
    rrIndex: 0,
  };
}

export function seed(): Data {
  const now = Date.now();
  let c = 0;
  const id = (p: string) => `${p}_s${(++c).toString(36)}`;
  const iso = (ms: number) => new Date(ms).toISOString();
  const activity: Activity[] = [];
  const reps = defaultReps();
  const technicians = defaultTechnicians();

  /* ---------------- events ---------------- */
  const evAt = (daysAgo: number) => {
    const d = new Date(now - daysAgo * DAY);
    d.setHours(20, 0, 0, 0);
    return d.toISOString();
  };
  const events: DinnerEvent[] = [
    { id: 'ev_1', name: 'Ritello dinner — Jounieh', date: evAt(21), location: 'Jounieh', host: 'Rita Abou Jaoude' },
    { id: 'ev_2', name: 'Ritello showcase dinner — Achrafieh', date: evAt(12), location: 'Achrafieh, Beirut', host: 'Samar Tannous' },
    { id: 'ev_3', name: 'Family dinner — Zahle', date: evAt(6), location: 'Zahle', host: 'Lina Chahine' },
    { id: 'ev_4', name: 'Hosted dinner — Byblos', date: evAt(2), location: 'Byblos', host: 'Nour El Hage' },
    { id: 'ev_5', name: 'Showroom evening — Dbayeh', date: evAt(-4), location: 'Librex showroom, Dbayeh', host: 'Librex team' },
  ];

  /* ---------------- leads ---------------- */
  const referrers: [string, string][] = [
    ['Rita Abou Jaoude', '+961 3 214 778'],
    ['Fadi Gemayel', '+961 70 455 120'],
    ['Samar Tannous', '+961 71 889 034'],
    ['Joseph Bou Malhab', '+961 3 667 902'],
    ['Lina Chahine', '+961 76 310 245'],
    ['Walid Azar', '+961 81 204 566'],
    ['Nour El Hage', '+961 78 932 410'],
  ];
  // name, referrer, event, rep, stage, days ago
  const L: [string, number, number, number, Stage, number][] = [
    ['Tony Rahme', 0, 0, 0, 'Deal Won', 20],
    ['Carla Sfeir', 0, 0, 0, 'Deal Lost', 20],
    ['Michel Daher', 1, 0, 1, 'Deal Won', 19],
    ['Hala Younes', 1, 0, 1, 'Meeting', 19],
    ['Ziad Karam', 1, 0, 1, 'Contacted', 19],
    ['Dina Maalouf', 2, 1, 2, 'Deal Won', 11],
    ['Georges Atallah', 2, 1, 2, 'Meeting', 11],
    ['Mira Saliba', 2, 1, 2, 'Contacted', 11],
    ['Roy Hajj', 3, 1, 3, 'Deal Lost', 11],
    ['Yara Bitar', 3, 1, 3, 'Meeting', 10],
    ['Sami Khalil', 3, 1, 3, 'Contacted', 10],
    ['Layal Moussa', 4, 2, 0, 'Meeting', 5],
    ['Charbel Eid', 4, 2, 0, 'Contacted', 5],
    ['Jana Rizk', 4, 2, 0, 'Contacted', 5],
    ['Omar Hamdan', 5, 2, 1, 'New Lead', 5],
    ['Pascale Nader', 5, 2, 1, 'Contacted', 4],
    ['Ralph Zgheib', 5, 2, 1, 'New Lead', 4],
    ['Maya Fakhoury', 6, 3, 2, 'New Lead', 1],
    ['Elias Tabet', 6, 3, 2, 'New Lead', 1],
    ['Rima Jaber', 6, 3, 2, 'New Lead', 1],
    ['Hadi Sleiman', 0, 3, 3, 'New Lead', 1],
    ['Nicole Abi Rached', 0, 3, 3, 'Contacted', 1],
    ['Bassam Darwish', 2, 3, 0, 'New Lead', 0],
    ['Christelle Matar', 2, 3, 0, 'New Lead', 0],
  ];
  const prefixes = ['3', '70', '71', '76', '78', '81'];
  const lostReasons = ['Chose to wait until next year — budget', 'Already owns a similar product'];
  const gifts: Record<number, Lead['giftStatus']> = { 0: 'Issued', 2: 'Approved', 5: 'Pending' };
  const submissions: Submission[] = [];
  const leads: Lead[] = L.map(([name, r, e, rp, stage, d], i) => {
    const created = now - d * DAY - ((i % 5) + 1) * HOUR - 20 * MIN;
    const rep = reps[rp];
    const ev = events[e];
    const [refName, refPhone] = referrers[r];
    const lead: Lead = {
      id: id('lead'),
      name,
      phone: `+961 ${prefixes[i % prefixes.length]} ${100 + ((i * 137) % 900)} ${100 + ((i * 291) % 900)}`,
      notes: i % 4 === 0 ? 'Prefers to be called after 6 pm.' : '',
      source: 'Referral',
      submissionId: null,
      eventId: ev.id,
      referrerName: refName,
      referrerPhone: refPhone,
      repId: rep.id,
      stage,
      createdAt: iso(created),
      stageChangedAt: iso(created),
      calls: [],
      meetings: [],
      nextFollowUp: null,
      giftStatus: gifts[i] ?? 'Not qualified',
      giftNote: gifts[i] ? 'Referred person purchased Ritello.' : '',
      outcomeReason: '',
      timeline: [{ id: id('tl'), at: iso(created), text: `Lead created from referral by ${refName} at ${ev.name}`, kind: 'system' }],
    };
    activity.push({ id: id('act'), at: iso(created), area: 'referral', text: `${refName} referred ${name} — assigned to ${rep.name}`, ref: { kind: 'lead', id: lead.id } });
    const order = ['New Lead', 'Contacted', 'Meeting', 'Deal Won'];
    const reached = stage === 'Deal Lost' ? 2 : order.indexOf(stage);
    let cursor = created;
    if (reached >= 1) {
      cursor = Math.min(created + 20 * HOUR, now - 3 * HOUR);
      lead.calls.push({ id: id('call'), at: iso(cursor), outcome: 'Reached — interested', note: 'Introduced Ritello and confirmed interest in a demonstration.', by: rep.name });
      lead.timeline.push({ id: id('tl'), at: iso(cursor), text: `First call logged by ${rep.name} — moved to Contacted`, kind: 'call' });
      lead.stageChangedAt = iso(cursor);
      activity.push({ id: id('act'), at: iso(cursor), area: 'crm', text: `${rep.name} logged the first call with ${name}`, ref: { kind: 'lead', id: lead.id } });
      if (stage === 'Contacted') {
        const f = new Date(now + ((i % 4) - 1) * DAY);
        f.setHours(11, 0, 0, 0);
        lead.nextFollowUp = f.toISOString();
      }
    }
    if (reached >= 2) {
      const closed = stage === 'Deal Won' || stage === 'Deal Lost';
      const setAt = Math.min(cursor + DAY, now - 2 * HOUR);
      const m = new Date(closed ? Math.min(cursor + 3 * DAY, now - DAY) : now + ((i % 4) + 1) * DAY);
      m.setHours(19, 30, 0, 0);
      const kind = i % 2 === 0 ? 'Dinner invitation' : 'Home demonstration';
      lead.meetings.push({ id: id('mt'), at: m.toISOString(), kind, status: closed ? 'Completed' : 'Scheduled', note: closed ? 'Full Ritello demonstration completed.' : '' });
      lead.timeline.push({ id: id('tl'), at: iso(setAt), text: `${kind} scheduled for ${m.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} — moved to Meeting`, kind: 'meeting' });
      lead.stageChangedAt = iso(setAt);
      cursor = closed ? m.getTime() : setAt;
      if (!closed) lead.nextFollowUp = m.toISOString();
    }
    if (stage === 'Deal Won' || stage === 'Deal Lost') {
      cursor = Math.min(cursor + 20 * HOUR, now - HOUR * (i + 2));
      lead.outcomeReason = stage === 'Deal Won' ? 'Purchased Ritello Pro S2 after the demonstration.' : lostReasons[i % 2];
      lead.timeline.push({ id: id('tl'), at: iso(cursor), text: `Marked ${stage} — ${lead.outcomeReason}`, kind: 'stage' });
      lead.stageChangedAt = iso(cursor);
      activity.push({ id: id('act'), at: iso(cursor), area: 'crm', text: `${name} marked ${stage} by ${rep.name}`, ref: { kind: 'lead', id: lead.id } });
      if (gifts[i]) lead.timeline.push({ id: id('tl'), at: iso(cursor + HOUR), text: `Referral gift status set to ${gifts[i]}`, kind: 'gift' });
    }
    // group into submissions by referrer + event
    let sub = submissions.find((s) => s.referrerName === refName && s.eventId === ev.id && s.repId === rep.id);
    if (!sub) {
      sub = { id: id('sub'), referrerName: refName, referrerPhone: refPhone, eventId: ev.id, repId: rep.id, consent: true, createdAt: iso(created), leadIds: [] };
      submissions.push(sub);
    }
    sub.leadIds.push(lead.id);
    lead.submissionId = sub.id;
    return lead;
  });

  /* ---------------- work orders ---------------- */
  const MAIN: RepairStatus[] = [
    'Received',
    'Waiting for Assessment',
    'Assessment Complete',
    'Awaiting Customer Approval',
    'Approved',
    'Queued',
    'In Progress',
    'Repair Complete',
    'Ready for Pickup',
    'Picked Up',
  ];
  interface Spec {
    n: number;
    cust: string;
    type: EquipmentType;
    model: string;
    issue: string;
    status: RepairStatus;
    d: number;
    pr: string;
    loc: string | null;
    doneH?: number;
    workMin?: number;
    q?: number;
  }
  const machineIssues = [
    'Loss of suction after a few minutes of use',
    'Motor makes a grinding noise on start-up',
    'Water leaking from the base tank',
    'Does not power on',
    'Overheats and shuts down',
  ];
  const ironIssues = ['No steam output', 'Leaking water from the soleplate', 'Does not heat up', 'Thermostat stuck on maximum'];
  const S: Spec[] = [
    { n: 1058, cust: 'Antoine Sarkis', type: 'Machine', model: 'Ritello Pro S2', issue: machineIssues[3], status: 'Received', d: 0.1, pr: 'normal', loc: 'A1' },
    { n: 1057, cust: 'Nada Khattar', type: 'Machine', model: 'Ritello Home', issue: machineIssues[0], status: 'Waiting for Assessment', d: 1.2, pr: 'normal', loc: 'A2' },
    { n: 1054, cust: 'Imad Ghanem', type: 'Machine', model: 'Ritello Pro S2', issue: machineIssues[2], status: 'Assessment Complete', d: 2.3, pr: 'high', loc: 'A4' },
    { n: 1051, cust: 'Souad Barakat', type: 'Machine', model: 'Ritello Pro S1', issue: machineIssues[1], status: 'Awaiting Customer Approval', d: 4.1, pr: 'normal', loc: 'B1' },
    { n: 1046, cust: 'Fouad Chidiac', type: 'Machine', model: 'Ritello Home', issue: machineIssues[4], status: 'Awaiting Customer Approval', d: 9.4, pr: 'low', loc: 'B2' },
    { n: 1049, cust: 'Mona Salameh', type: 'Machine', model: 'Ritello Pro S2', issue: machineIssues[0], status: 'Queued', d: 5.2, pr: 'high', loc: 'B3', q: 1 },
    { n: 1047, cust: 'Pierre Awad', type: 'Machine', model: 'Ritello Pro S2', issue: machineIssues[1], status: 'In Progress', d: 6.3, pr: 'urgent', loc: 'B4', q: 0 },
    { n: 1052, cust: 'Rania Hobeika', type: 'Machine', model: 'Ritello Home', issue: machineIssues[2], status: 'Queued', d: 3.2, pr: 'normal', loc: 'A5', q: 2 },
    { n: 1044, cust: 'Kamal Yazbek', type: 'Machine', model: 'Ritello Pro S1', issue: machineIssues[4], status: 'Repair Complete', d: 7.1, pr: 'normal', loc: 'C1', doneH: 2, workMin: 95 },
    { n: 1041, cust: 'Joumana Lahoud', type: 'Machine', model: 'Ritello Pro S2', issue: machineIssues[0], status: 'Ready for Pickup', d: 10.2, pr: 'normal', loc: 'C2', doneH: 27, workMin: 140 },
    { n: 1059, cust: 'Sabine Corm', type: 'Iron', model: 'Ritello Steam X1', issue: ironIssues[0], status: 'Received', d: 0.05, pr: 'normal', loc: null },
    { n: 1056, cust: 'Ghada Nakhle', type: 'Iron', model: 'Ritello Press 300', issue: ironIssues[2], status: 'Waiting for Assessment', d: 2.1, pr: 'normal', loc: 'C3' },
    { n: 1053, cust: 'Wissam Abboud', type: 'Iron', model: 'Ritello Steam X1', issue: ironIssues[1], status: 'Awaiting Customer Approval', d: 3.3, pr: 'normal', loc: 'C4' },
    { n: 1055, cust: 'Hiba Fares', type: 'Iron', model: 'Ritello Steam X2', issue: ironIssues[3], status: 'Queued', d: 2.2, pr: 'urgent', loc: 'C5', q: 0 },
    { n: 1050, cust: 'Marwan Tohme', type: 'Iron', model: 'Ritello Press 300', issue: ironIssues[0], status: 'Queued', d: 4.3, pr: 'normal', loc: 'B5', q: 1 },
    { n: 1048, cust: 'Lara Mikhael', type: 'Iron', model: 'Ritello Steam X1', issue: ironIssues[2], status: 'Rejected', d: 5.4, pr: 'low', loc: 'A3' },
    { n: 1045, cust: 'Nabil Ghosn', type: 'Iron', model: 'Ritello Steam X2', issue: ironIssues[1], status: 'Repair Complete', d: 6.2, pr: 'high', loc: 'D1', doneH: 4, workMin: 55 },
  ];
  const pastCustomers = ['Aline Hayek', 'Samir Fayad', 'Josiane Kanaan', 'Tarek Zein', 'Roula Asmar', 'Fares Bou Saab', 'Noha Karam', 'Jad Sawaya', 'Mireille Akl', 'Habib Rached', 'Zeina Ammar', 'Camille Estephan'];
  pastCustomers.forEach((cust, i) => {
    const turn = 2 + (i % 4);
    const doneDays = 1 + i * 1.05;
    const type: EquipmentType = i % 3 === 1 ? 'Iron' : 'Machine';
    S.push({
      n: 1020 + i,
      cust,
      type,
      model: type === 'Iron' ? (i % 2 ? 'Ritello Steam X1' : 'Ritello Press 300') : i % 2 ? 'Ritello Home' : 'Ritello Pro S2',
      issue: type === 'Iron' ? ironIssues[i % ironIssues.length] : machineIssues[i % machineIssues.length],
      status: 'Picked Up',
      d: doneDays + turn,
      pr: i % 5 === 0 ? 'high' : 'normal',
      loc: null,
      doneH: doneDays * 24,
      workMin: type === 'Iron' ? 35 + ((i * 17) % 50) : 70 + ((i * 29) % 110),
    });
  });

  const workOrders: WorkOrder[] = S.map((s, i) => {
    const tech = technicians.find((t) => t.equipmentType === s.type)!;
    const rec = now - s.d * DAY;
    const woId = `LBX-${s.n}`;
    const path: RepairStatus[] = s.status === 'Rejected' ? [...MAIN.slice(0, 4), 'Rejected'] : MAIN.slice(0, MAIN.indexOf(s.status) + 1);
    const completedMs = s.doneH != null ? now - s.doneH * HOUR : null;
    const workMin = s.workMin ?? 0;
    const startedMs = completedMs != null ? completedMs - workMin * MIN - 25 * MIN : s.status === 'In Progress' ? now - 42 * MIN : null;
    const post = ['In Progress', 'Repair Complete', 'Ready for Pickup', 'Picked Up'];
    const pre = path.filter((p) => !post.includes(p));
    const preEnd = startedMs ?? now - 30 * MIN;
    const times: Partial<Record<RepairStatus, number>> = {};
    pre.forEach((p, k) => (times[p] = rec + (preEnd - rec) * (k / pre.length)));
    if (startedMs != null) times['In Progress'] = startedMs;
    if (completedMs != null) {
      times['Repair Complete'] = completedMs;
      times['Ready for Pickup'] = Math.min(completedMs + 2 * HOUR, now - 20 * MIN);
      times['Picked Up'] = Math.min(completedMs + 20 * HOUR, now - 10 * MIN);
    }
    const isIron = s.type === 'Iron';
    const estimate: LineItem[] =
      path.length >= 3
        ? isIron
          ? [
              { id: id('li'), kind: 'Parts', description: 'Thermostat assembly', amount: 18 + (i % 3) * 4 },
              { id: id('li'), kind: 'Parts', description: 'Steam valve seal kit', amount: 9 },
              { id: id('li'), kind: 'Labor', description: 'Descaling, reassembly and calibration', amount: 25 },
            ]
          : [
              { id: id('li'), kind: 'Parts', description: 'Motor carbon brush set', amount: 38 + (i % 4) * 6 },
              { id: id('li'), kind: 'Parts', description: 'Drive belt and gasket', amount: 22 },
              { id: id('li'), kind: 'Labor', description: 'Disassembly, motor service and testing', amount: 45 },
            ]
        : [];
    const total = estimate.reduce((a, l) => a + l.amount, 0);
    const history: HistoryEntry[] = [];
    path.forEach((p) => {
      const t = times[p]!;
      const by = ['Waiting for Assessment', 'Assessment Complete', 'In Progress', 'Repair Complete'].includes(p) ? tech.name : MANAGER;
      history.push({ id: id('h'), at: iso(t), kind: 'status', text: `Status set to ${p}`, by });
      if (p === 'Received') {
        history.push({ id: id('h'), at: iso(t + MIN), kind: 'technician', text: `Assigned to ${tech.name} (${s.type} technician)`, by: MANAGER });
        if (s.loc || s.status === 'Picked Up') history.push({ id: id('h'), at: iso(t + 2 * MIN), kind: 'location', text: `Placed in Warehouse Location ${s.loc ?? ['A3', 'B2', 'C4', 'D1'][i % 4]}`, by: MANAGER });
      }
      if (p === 'Assessment Complete') history.push({ id: id('h'), at: iso(t + MIN), kind: 'price', text: `Estimate set to $${total}`, by: tech.name });
      if (p === 'In Progress') history.push({ id: id('h'), at: iso(t), kind: 'work', text: 'Repair started', by: tech.name });
      if (p === 'Picked Up') history.push({ id: id('h'), at: iso(t), kind: 'location', text: 'Released from warehouse — picked up by customer', by: MANAGER });
    });
    const approvals: WorkOrder['approvals'] = [];
    if (times['Awaiting Customer Approval']) approvals.push({ id: id('ap'), at: iso(times['Awaiting Customer Approval']!), decision: 'Sent to customer', note: 'Estimate shared with the customer by phone.', total });
    if (times['Approved']) approvals.push({ id: id('ap'), at: iso(times['Approved']!), decision: 'Approved', note: 'Customer approved by phone.', total });
    if (times['Rejected']) approvals.push({ id: id('ap'), at: iso(times['Rejected']!), decision: 'Rejected', note: 'Customer prefers to replace the iron.', total });
    const due = new Date(rec + 7 * DAY);
    due.setHours(18, 0, 0, 0);
    const done = completedMs != null;
    const wo: WorkOrder = {
      id: woId,
      customerName: s.cust,
      customerPhone: `+961 ${prefixes[(i + 2) % prefixes.length]} ${100 + ((i * 211) % 900)} ${100 + ((i * 97) % 900)}`,
      type: s.type,
      brand: 'Ritello',
      model: s.model,
      serial: `RT${isIron ? 'I' : 'M'}-${(48200 + s.n * 7).toString()}`,
      receivedAt: iso(rec),
      dueDate: due.toISOString(),
      issue: s.issue,
      photos: i % 3 === 0 ? ['intake-front.jpg', 'intake-label.jpg'] : ['intake-front.jpg'],
      locationId: s.loc,
      technicianId: tech.id,
      priority: s.pr,
      status: s.status,
      techNotes: path.length >= 3 ? 'Unit opened and inspected on the bench.' : '',
      diagnosis: path.length >= 3 ? (isIron ? 'Scale build-up has blocked the steam chamber; thermostat reads out of range.' : 'Worn carbon brushes and a cracked drive belt; motor otherwise healthy.') : '',
      recommendedRepair: path.length >= 3 ? (isIron ? 'Replace thermostat and seals, descale and recalibrate.' : 'Replace brushes, belt and gasket, then run a full load test.') : '',
      estimate,
      approvals,
      actualCost: done ? total + (i % 4 === 0 ? 8 : 0) : null,
      partsUsed: done ? estimate.filter((l) => l.kind === 'Parts').map((l) => l.description).join(', ') : '',
      repairOutcome: done ? 'Repaired and tested — working normally.' : '',
      sessions: startedMs != null ? [{ start: iso(startedMs), ...(done ? { end: iso(startedMs + workMin * MIN) } : {}) }] : [],
      startedAt: startedMs != null ? iso(startedMs) : null,
      completedAt: done ? iso(completedMs!) : null,
      pickedUpAt: s.status === 'Picked Up' ? iso(times['Picked Up']!) : null,
      queueOrder: s.q ?? 0,
      history,
    };
    if (done) history.push({ id: id('h'), at: iso(completedMs!), kind: 'work', text: `Repair completed — ${workMin} min of hands-on work`, by: tech.name });
    history.sort((a, b) => a.at.localeCompare(b.at));
    const last = path[path.length - 1];
    activity.push({ id: id('act'), at: iso(times[last]!), area: 'workshop', text: `${woId} · ${s.model} — ${last}`, ref: { kind: 'wo', id: woId } });
    if (s.loc && s.d < 8) activity.push({ id: id('act'), at: iso(rec + 2 * MIN), area: 'warehouse', text: `${woId} placed in Warehouse Location ${s.loc}`, ref: { kind: 'wo', id: woId } });
    return wo;
  });

  /* ---------------- inventory and sales ---------------- */
  const products = defaultProducts();
  const prod = (pid: string) => products.find((x) => x.id === pid)!;
  const sales: Sale[] = [];
  const stockMoves: StockMove[] = [];
  const outgoing: Record<string, number> = {};
  let saleNo = 2030;
  const sell = (atMs: number, customerName: string, customerPhone: string, items: [string, number][], repIdx: number, leadId: string | null, payment: string) => {
    const rep = reps[repIdx];
    const sale: Sale = {
      id: `S-${++saleNo}`,
      at: iso(atMs),
      customerName,
      customerPhone,
      items: items.map(([pid, qty]) => ({ productId: pid, name: prod(pid).name, qty, unitPrice: prod(pid).price })),
      total: items.reduce((a, [pid, qty]) => a + prod(pid).price * qty, 0),
      repId: rep.id,
      leadId,
      payment,
      note: '',
    };
    sales.push(sale);
    items.forEach(([pid, qty]) => {
      outgoing[pid] = (outgoing[pid] ?? 0) + qty;
      stockMoves.push({ id: id('mv'), at: sale.at, productId: pid, type: 'Sold', qty: -qty, note: `Sale ${sale.id} to ${customerName}`, by: rep.name, ref: { kind: 'sale', id: sale.id } });
    });
    activity.push({ id: id('act'), at: sale.at, area: 'inventory', text: `Sale ${sale.id} — ${sale.items.map((i) => `${i.qty} × ${i.name}`).join(', ')} to ${customerName}`, ref: { kind: 'sale', id: sale.id } });
    return sale;
  };
  // every Deal Won lead bought a Ritello machine
  const wonProducts = ['p_pro_s2', 'p_pro_s2', 'p_home'];
  leads
    .filter((l) => l.stage === 'Deal Won')
    .forEach((l, k) => {
      const pid = wonProducts[k % wonProducts.length];
      const s = sell(new Date(l.stageChangedAt).getTime(), l.name, l.phone, k === 1 ? [[pid, 1], ['p_aroma', 2]] : [[pid, 1]], reps.findIndex((r) => r.id === l.repId), l.id, k === 0 ? 'Installments' : 'Bank transfer');
      l.outcomeReason = `Purchased ${prod(pid).name} — sale ${s.id}.`;
      l.timeline.push({ id: id('tl'), at: s.at, text: `Sale ${s.id} recorded — ${prod(pid).name}`, kind: 'system' });
    });
  // showroom and accessory sales
  const walkIns: [number, string, [string, number][], number, string][] = [
    [0.15, 'Maroun Khairallah', [['p_x2', 1], ['p_descale', 1]], 0, 'Card'],
    [1.1, 'Sylvie Geha', [['p_hepa', 2], ['p_aroma', 1]], 1, 'Cash'],
    [1.3, 'Rami Boutros', [['p_x1', 1]], 2, 'Card'],
    [2.5, 'Tania Mrad', [['p_brush', 1], ['p_hepa', 1]], 3, 'Cash'],
    [3.2, 'Ghassan Saab', [['p_pro_s1', 1]], 0, 'Bank transfer'],
    [4.4, 'Hoda Najjar', [['p_aroma', 3]], 1, 'Cash'],
    [6.1, 'Wadih Sfeir', [['p_x1', 2]], 2, 'Card'],
    [8.3, 'Nayla Hanna', [['p_hose', 1], ['p_hepa', 1]], 3, 'Cash'],
    [10.5, 'Carlos Yammine', [['p_press', 1]], 0, 'Card'],
  ];
  walkIns.forEach(([d, cust, items, repIdx, payment], k) => sell(now - d * DAY, cust, `+961 ${prefixes[k % prefixes.length]} ${200 + ((k * 173) % 700)} ${100 + ((k * 311) % 900)}`, items, repIdx, null, payment));
  // spare parts taken for the two repairs completed today
  const used: [string, string, string][] = [
    ['LBX-1044', 'p_sp_brush', technicians[0].name],
    ['LBX-1044', 'p_sp_belt', technicians[0].name],
    ['LBX-1045', 'p_sp_thermo', technicians[1].name],
    ['LBX-1045', 'p_sp_seal', technicians[1].name],
  ];
  used.forEach(([woId, pid, by]) => {
    const wo = workOrders.find((w) => w.id === woId);
    outgoing[pid] = (outgoing[pid] ?? 0) + 1;
    stockMoves.push({ id: id('mv'), at: wo?.completedAt ?? iso(now - 3 * HOUR), productId: pid, type: 'Used in repair', qty: -1, note: `Used on ${woId}`, by, ref: { kind: 'wo', id: woId } });
  });
  // opening stock, so the movement history adds up to the current figures
  products.forEach((p) => {
    const opening = p.stock + (outgoing[p.id] ?? 0);
    if (opening > 0) stockMoves.push({ id: id('mv'), at: iso(now - 30 * DAY), productId: p.id, type: 'Received', qty: opening, note: 'Opening stock', by: MANAGER });
  });
  sales.sort((a, b) => b.at.localeCompare(a.at));
  stockMoves.sort((a, b) => b.at.localeCompare(a.at));

  activity.sort((a, b) => b.at.localeCompare(a.at));

  return {
    reps,
    technicians,
    events,
    submissions,
    leads,
    workOrders,
    locations: defaultLocations(),
    activity: activity.slice(0, 90),
    products,
    stockMoves,
    sales,
    settings: defaultSettings(),
    woCounter: 1059,
    saleCounter: saleNo,
    rrIndex: 0,
  };
}
