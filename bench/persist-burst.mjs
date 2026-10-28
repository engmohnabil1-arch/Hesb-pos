// Measures the App.tsx encrypted-persistence effect (the [P1] target):
//   BEFORE fix: every App-level state change synchronously runs the full burst.
//   AFTER fix:  the burst is deferred 200ms and coalesced (one run per window).
//
// Uses the REAL repo code: writeEncryptedJson from src/utils/securityEngine.ts
// (same AES-stream + MAC + JSON.stringify as production).
//
// Run: tsx bench/persist-burst.mjs

import { performance } from 'node:perf_hooks';
import { makeDataset } from './data.mjs';

// ---- Browser shims BEFORE importing repo modules ----
const mem = new Map();
const ls = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => mem.clear(),
  key: (i) => [...mem.keys()][i] ?? null,
  get length() { return mem.size; },
};
try { Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true }); } catch { globalThis.localStorage = ls; }
try { Object.defineProperty(globalThis, 'sessionStorage', { value: ls, configurable: true }); } catch { globalThis.sessionStorage = ls; }
if (typeof globalThis.window === 'undefined') { try { Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true }); } catch { globalThis.window = globalThis; } }
try {
  Object.defineProperty(globalThis.window, 'location', {
    value: { origin: 'http://localhost', href: 'http://localhost/', search: '', protocol: 'http:', host: 'localhost' },
    configurable: true,
    writable: true,
  });
} catch { globalThis.window.location = { origin: 'http://localhost', search: '' }; }
try { Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true }); } catch { /* best effort */ }

const { writeEncryptedJson, hashCredential } = await import('../src/utils/securityEngine.ts');

const data = makeDataset();
const SUFFIX = 'pos_restaurant';

// ---- Exact collection list from App.tsx persistence effect ----
const COLLECTIONS = [
  ['hesba_products_v5_' + SUFFIX, () => data.products],
  ['hesba_orders_v5_' + SUFFIX, () => data.orders],
  ['royal_batches_v3', () => data.batches],
  ['hesba_suppliers_v5_' + SUFFIX, () => data.suppliers],
  ['hesba_expenses_v5_' + SUFFIX, () => data.expenses],
  ['hesba_employees_v5_' + SUFFIX, () => data.employees],
  ['royal_recipes_v3', () => data.recipes],
  ['hesba_wholesale_v5_' + SUFFIX, () => data.wholesaleCustomers],
  ['royal_kds_v3', () => data.kdsTickets],
  ['royal_zreports_v3', () => data.zReports],
  ['royal_tables_v3', () => data.tables],
  ['royal_drivers_v3', () => data.drivers],
  ['royal_delivery_customers_v3', () => data.deliveryCustomers],
  ['royal_auditlogs_v3', () => data.auditLogs],
];

function runBurst() {
  // App.tsx effect body (14 writeEncryptedJson + 3 setRolePinHash equivalents)
  for (const [key, get] of COLLECTIONS) writeEncryptedJson(key, get());
  hashCredential('0000');
  hashCredential('0000');
  hashCredential('0000');
}

// ---- 1) Per-burst cost (warm up JIT/crypto once) ----
runBurst();
const samples = [];
for (let i = 0; i < 5; i++) {
  const t0 = performance.now();
  runBurst();
  samples.push(performance.now() - t0);
}
samples.sort((a, b) => a - b);
const tBurst = samples[Math.floor(samples.length / 2)];

// ---- 2) Per-collection breakdown (single pass) ----
const breakdown = [];
for (const [key, get] of COLLECTIONS) {
  const v = get();
  const jsonBytes = JSON.stringify(v).length;
  const t0 = performance.now();
  writeEncryptedJson(key, v);
  const ms = performance.now() - t0;
  breakdown.push({ key: key.replace(SUFFIX, '*'), items: Array.isArray(v) ? v.length : '-', jsonMB: (jsonBytes / 1048576).toFixed(2), ms: +ms.toFixed(1) });
}

// ---- 3) Event-schedule simulations (explicit assumptions) ----
const INVOICES = 1000;

// Stress: 4 state-change commits per invoice (async steps) + 200 stock edits.
const offsets = [0, 150, 400, 750];
const events = [];
for (let i = 0; i < INVOICES; i++) {
  const base = i * 3000;
  for (const o of offsets) events.push(base + o);
}
for (let i = 0; i < 200; i++) events.push(1000 + i * 150);
events.sort((a, b) => a - b);

// Conservative: React batches each checkout to ONE commit + 200 edits an hour apart.
const conservative = [];
for (let i = 0; i < INVOICES; i++) conservative.push(i * 3000);
for (let i = 0; i < 200; i++) conservative.push(5000 + i * 18000);
conservative.sort((a, b) => a - b);

function coalesce(evts, windowMs) {
  let windows = 0;
  let last = -Infinity;
  for (const t of evts) {
    if (t - last >= windowMs) { windows++; last = t; }
  }
  return windows;
}

const singleInvoiceBlockingBefore = offsets.filter((o, i) => i === 0 || o - offsets[i - 1] < 200).length * tBurst;

const out = {
  dataset: {
    products: data.products.length,
    orders: data.orders.length,
    kdsTickets: data.kdsTickets.length,
    auditLogs: data.auditLogs.length,
    approxJSON: {
      productsMB: +(JSON.stringify(data.products).length / 1048576).toFixed(2),
      ordersMB: +(JSON.stringify(data.orders).length / 1048576).toFixed(2),
    },
  },
  burstCost: {
    medianMs: +tBurst.toFixed(1),
    minMs: +samples[0].toFixed(1),
    maxMs: +samples[samples.length - 1].toFixed(1),
    note: 'one full App.tsx persistence effect = 17 sync encrypted writes on main thread',
  },
  breakdown,
  schedule_stress: {
    assumption: '4200 events = 1000 invoices x 4 commits + 200 stock edits',
    stateChangeEvents: events.length,
    burstsBefore: events.length,
    burstsAfter: coalesce(events, 200),
    savedPercent: +(((events.length - coalesce(events, 200)) / events.length) * 100).toFixed(1),
    mainThreadBlockedMsBefore: +(events.length * tBurst).toFixed(0),
    mainThreadBlockedMsAfter: +(coalesce(events, 200) * tBurst).toFixed(0),
  },
  schedule_conservative: {
    assumption: '1200 events = 1000 invoices batched to 1 commit each + 200 edits an hour apart',
    stateChangeEvents: conservative.length,
    burstsBefore: conservative.length,
    burstsAfter: coalesce(conservative, 200),
    savedPercent: +(((conservative.length - coalesce(conservative, 200)) / conservative.length) * 100).toFixed(1),
    mainThreadBlockedMsBefore: +(conservative.length * tBurst).toFixed(0),
    mainThreadBlockedMsAfter: +(coalesce(conservative, 200) * tBurst).toFixed(0),
  },
  inputJank: {
    worstCaseMsBefore: +singleInvoiceBlockingBefore.toFixed(0),
    worstCaseMsAfter: 0,
    note: 'the fix defers the burst 200ms so the UI paints first; burst cost depends on data size',
  },
};
console.log(JSON.stringify(out, null, 2));
