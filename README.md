# Librex Operations — front-end demo

A clickable demo of one platform for Librex: referrals and sales follow-up for Ritello, a product inventory with sales, and the repair workshop and warehouse.

It is front-end only. There is no backend, login or integration. All data is sample data kept in the browser's `localStorage`, and calls, messages, payments, barcodes and QR codes are simulated.

## Run it

```
npm install
npm run dev
```

Then open http://localhost:5180 (Vite picks the next free port if 5180 is taken and prints it).

`npm run build` type-checks and produces a static build in `dist/`.

## Three views

Use the person switcher at the top right (or press Ctrl/⌘ + K and type a name) to see the demo as someone else. Each role can only open its own pages, even with a typed address.

| Role | Sees | Can do |
| --- | --- | --- |
| Manager | Everything | Everything, including queue reordering, overrides, stock and settings |
| Sales Representative | Their own pipeline, referrals, the product catalogue and their own sales | Work their leads, add referrals, record sales. Cannot reassign leads, change gift statuses or manage stock |
| Technician | Their own task list and the warehouse map | Start and complete their repairs strictly in order, pick the spare parts used. The warehouse and Work Orders are view-only |

The rules live in `src/access.ts` (pages per role) and `src/store.ts` (what each action allows).

## What is in it

| Area | Where |
| --- | --- |
| Shell: floating navigation, command palette, person switcher | `src/App.tsx`, `src/components/CommandPalette.tsx` |
| Overview with the live sales and workshop tracks | `src/pages/Overview.tsx` |
| Referral form (also at `/#/refer` for a tablet), referral and gift tracking | `src/components/ReferralForm.tsx`, `src/pages/Referrals.tsx` |
| Sales pipeline: board, table, representative profiles, lead drawer | `src/pages/CRM.tsx`, `src/components/LeadDrawer.tsx` |
| Inventory: products, stock levels, stock movements, point of sale, receipts | `src/pages/Inventory.tsx`, `src/components/SaleDialog.tsx` |
| Repair intake, Work Order profile, assessment, estimate, customer decision | `src/components/ReceiveEquipment.tsx`, `src/components/WorkOrderDrawer.tsx`, `src/pages/Workshop.tsx` |
| Technician task player with strictly ordered queues | `src/pages/Technicians.tsx` |
| Warehouse map and location moves | `src/pages/Warehouse.tsx`, `src/components/MoveDialog.tsx` |
| Reports and settings | `src/pages/Reports.tsx`, `src/pages/Settings.tsx` |

Data models are in `src/types.ts`, sample data in `src/seed.ts`, and every workflow rule (stage changes, queue order, one item per shelf, stock checks) in `src/store.ts`.

Inventory is connected to the rest: marking a lead Deal Won can record the sale and take the product out of stock, and completing a repair deducts the spare parts used.

## Branding

The Librex name is drawn as a text wordmark with a water drop (`Wordmark` and `DropMark` in `src/ui.tsx`). To use the real logo file, add it under `public/` and swap it into those two components.

## Demo controls

- Person switcher (top right): view the demo as the manager, a Sales Representative or a Technician.
- Settings → Demo controls: restore the sample data, or reset to an empty app.
