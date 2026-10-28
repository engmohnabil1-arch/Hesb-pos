// [P3] measures the invoice idempotency fixes in PosView.tsx:
//   1) generateUniqueInvoiceNumber (new) vs raw random HSB-##### (old):
//      collision count over 1000 invoices + revenue lost to "reprint replacement".
//      handleOrderCompleted() treats an existing orderNumber as a reprint of the
//      old invoice and REPLACES it -> old sale + its stock movement vanish.
//   2) isFinalizingOrderRef 400ms lock vs unlocked double-click / F2-F4 auto-repeat.
//
// Logic copied VERBATIM from PosView.tsx (old lines from patch context).
//
// Run: node bench/invoice-idempotency.mjs

// ---- Data: 1000 completed sales ----
const N = 1000;
const orders = Array.from({ length: N }, (_, i) => ({
  id: `o${i}`,
  orderNumber: `HSB-${10000 + i}`,
  total: 100 + (i % 400),
}));

// ---- OLD generator (pre-fix) ----
const genOld = () => `HSB-${Math.floor(10000 + Math.random() * 90000)}`;

// ---- NEW generator (PosView.tsx after fix) ----
function generateUniqueInvoiceNumber(existingOrders) {
  const taken = new Set(existingOrders.map((o) => o.orderNumber));
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = `HSB-${Math.floor(10000 + Math.random() * 90000)}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `HSB-${Date.now().toString().slice(-8)}`;
}

// Simulate handleOrderCompleted(): a duplicate orderNumber REPLACES the old order
function commit(existing, orderNumber, total) {
  const idx = existing.findIndex((o) => o.orderNumber === orderNumber);
  if (idx >= 0) {
    const old = existing[idx];
    existing[idx] = { id: `new-${orderNumber}`, orderNumber, total };
    return { replaced: old, revenueDelta: total - old.total };
  }
  existing.push({ id: `new-${orderNumber}`, orderNumber, total });
  return { replaced: null, revenueDelta: total };
}

function run(gen, label) {
  const existing = orders.map((o) => ({ ...o }));
  let duplicates = 0;
  let lostSales = 0;
  for (let i = 0; i < N; i++) {
    const num = gen(existing);
    const res = commit(existing, num, 150);
    if (res.replaced) {
      duplicates++;
      lostSales += res.replaced.total; // old sale vanished from the list
    }
  }
  return { label, generated: N, duplicates, replacedOrders: duplicates, lostSales, finalCount: existing.length };
}

const oldRun = run(genOld, 'OLD (raw random)');
const newRun = run((existing) => generateUniqueInvoiceNumber(existing), 'NEW (unique + 50 retries)');

// ---- [P3] double-click / auto-repeat lock (verbatim) ----
function makeFinalize(onExec) {
  let isFinalizingOrderRef = false;
  return () => {
    if (isFinalizingOrderRef) return;
    isFinalizingOrderRef = true;
    setTimeout(() => { isFinalizingOrderRef = false; }, 400);
    onExec();
  };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let oldExec = 0;
const oldFinalize = () => { oldExec++; };
let newExec = 0;
const newFinalize = makeFinalize(() => { newExec++; });

// Scenario: double click (2 hits, 80ms apart) then F2 auto-repeat (5 hits, 50ms apart)
oldFinalize(); oldFinalize();
newFinalize(); newFinalize();
await sleep(80);
for (let i = 0; i < 5; i++) { oldFinalize(); newFinalize(); await sleep(50); }
await sleep(500);

console.log(JSON.stringify({
  invoiceNumbers: { oldRun, newRun },
  payClickStorm: {
    calls: 7,
    oldExecutions: oldExec,
    newExecutions: newExec,
    preventedDuplicates: oldExec - newExec,
  },
}, null, 2));
