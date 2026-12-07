# Librax Operations — front-end demo

A clickable demo of one platform for Librax: referrals and sales follow-up for Retalo, plus the repair workshop and warehouse.

It is front-end only. There is no backend, login or integration. All data is sample data kept in the browser's `localStorage`, and calls, messages, barcodes and QR codes are simulated.

## Run it

```
npm install
npm run dev
```

Then open http://localhost:5180 (Vite picks the next free port if 5180 is taken and prints it).

`npm run build` type-checks and produces a static build in `dist/`.

## What is in it

| Area | Where |
| --- | --- |
| Overview dashboard, KPIs that link to filtered lists | `src/pages/Overview.tsx` |
| Referral form (also at `/#/refer` for a tablet), referral and gift tracking | `src/components/ReferralForm.tsx`, `src/pages/Referrals.tsx` |
| Sales pipeline: board, table, representative profiles, lead drawer | `src/pages/CRM.tsx`, `src/components/LeadDrawer.tsx` |
| Repair intake, Work Order profile, assessment, estimate, customer decision | `src/components/ReceiveEquipment.tsx`, `src/components/WorkOrderDrawer.tsx`, `src/pages/Workshop.tsx` |
| Technician portal with strictly ordered queues | `src/pages/Technicians.tsx` |
| Warehouse map and location moves | `src/pages/Warehouse.tsx`, `src/components/MoveDialog.tsx` |
| Reports and settings | `src/pages/Reports.tsx`, `src/pages/Settings.tsx` |

Data models are in `src/types.ts`, sample data in `src/seed.ts`, and every workflow rule (stage changes, queue order, one item per shelf) in `src/store.ts`.

## Demo controls

- Profile menu (top right): view the demo as Manager, Sales Representative or Technician.
- Settings → Demo controls: restore the sample data, or reset to an empty app.
