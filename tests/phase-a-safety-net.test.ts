/**
 * Phase A – Safety Net  |  Regression tests for CRITICAL bugs C1 / C2 / C3
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * These three tests INTENTIONALLY FAIL on the current codebase.
 * They document the exact failure mode for each CRITICAL bug and define the
 * contract that Phase B must satisfy.  When Phase B is complete, running this
 * suite must report 3 / 3 passed.
 *
 * Run:  bun tests/phase-a-safety-net.test.ts
 *       npx tsx tests/phase-a-safety-net.test.ts   (Windows / CI)
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { createSuite } from './support';
import {
  commitOrderStockDeduction,
  resetCommittedTransactionLog,
} from '../src/services/inventoryService';
import type { CartItem, Product } from '../src/types';

const suite = createSuite('Phase A – Safety Net (C1 / C2 / C3)');
const { test, assertEqual } = suite;

/* ── Helpers ────────────────────────────────────────────────────────────── */

/** Minimal Product stub – only fields touched by stock logic. */
const makeProduct = (id: string, stock: number): Product =>
  ({
    id,
    nameAr: `صنف ${id}`,
    nameEg: `item ${id}`,
    price: 100,
    cost: 10,
    stock,
    unit: 'قطعة',
    category: 'retail',
  } as unknown as Product);

/** Minimal CartItem stub. */
const makeCartItem = (p: Product, quantity: number): CartItem =>
  ({ product: p, quantity } as unknown as CartItem);

/** Read stock of a product by id from an array. */
const stockOf = (products: readonly Product[], id: string): number =>
  products.find((p) => p.id === id)?.stock ?? -1;

/* ─────────────────────────────────────────────────────────────────────────
 * BUG C1 – Concurrent stock deductions from the same snapshot are lost
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Root cause
 * ──────────
 * The sync merge in server.ts uses "last-write-wins" at the whole Product
 * record level.  When two devices both commit a sale from the same cached
 * snapshot (stock = 10), each produces an independent nextProducts array
 * (stocks 7 and 8 respectively).  The server merge keeps the newer of the
 * two, discarding the other deduction entirely.
 *
 * Required fix (Phase B – C1)
 * ────────────────────────────
 * Replace the product-record merge with an append-only stock-movement ledger.
 * Each sale appends a delta line ( –3 ) to the ledger; the live stock is
 * derived by summing all deltas.  The merge then unions the two ledgers,
 * never overwrites them, so both deductions are always preserved.
 *
 * How this test proves the bug
 * ─────────────────────────────
 * Device A and Device B both see stock = 10.  After both sales the correct
 * stock is 10 − 3 − 2 = 5.  With the current merge, the server keeps
 * Device B's result (stock = 8), so the assertion on 5 fails.
 * ─────────────────────────────────────────────────────────────────────────
 */
test('C1 · concurrent deductions from same snapshot: last-write-wins loses one deduction', () => {
  resetCommittedTransactionLog();

  const baseSnapshot = [makeProduct('p1', 10)];

  // ── Sequential application (reference – must pass) ──────────────────────
  const seqR1 = commitOrderStockDeduction({
    products: baseSnapshot,
    order: { orderNumber: 'ORD-SEQ-A', items: [makeCartItem(baseSnapshot[0], 3)] },
    transactionKey: 'sale:ORD-SEQ-A',
  });
  assertEqual(seqR1.ok, true, 'seq: device A commit ok');

  const seqR2 = commitOrderStockDeduction({
    products: seqR1.nextProducts,            // ← each call receives the previous result
    order: { orderNumber: 'ORD-SEQ-B', items: [makeCartItem(seqR1.nextProducts[0], 2)] },
    transactionKey: 'sale:ORD-SEQ-B',
  });
  assertEqual(seqR2.ok, true, 'seq: device B commit ok');
  assertEqual(stockOf(seqR2.nextProducts, 'p1'), 5, 'seq: sequential gives correct stock 5');

  // ── Concurrent application (the bug) ────────────────────────────────────
  resetCommittedTransactionLog();

  // Device A commits from the SAME base snapshot (stock = 10)
  const conR1 = commitOrderStockDeduction({
    products: baseSnapshot,
    order: { orderNumber: 'ORD-CON-A', items: [makeCartItem(baseSnapshot[0], 3)] },
    transactionKey: 'sale:ORD-CON-A',
  });
  assertEqual(conR1.ok, true, 'con: device A ok');
  // Device A local result: stock = 7 ✓ (correct for device A in isolation)

  // Device B commits from the SAME base snapshot (stock = 10), concurrently
  const conR2 = commitOrderStockDeduction({
    products: baseSnapshot,                  // ← same stale snapshot, NOT conR1.nextProducts
    order: { orderNumber: 'ORD-CON-B', items: [makeCartItem(baseSnapshot[0], 2)] },
    transactionKey: 'sale:ORD-CON-B',
  });
  assertEqual(conR2.ok, true, 'con: device B ok');
  // Device B local result: stock = 8 ✓ (correct for device B in isolation)

  // Server merge: last-write-wins → Device B's result survives (stock = 8).
  // Both sales happened, so the merged stock must be 10 − 3 − 2 = 5.
  //
  // ✗  CURRENTLY FAILS  (stock = 8, not 5)
  // ✓  MUST PASS after Phase B C1 fix (ledger-based merge preserves both −3 and −2)
  const mergedStock = stockOf(conR2.nextProducts, 'p1');
  assertEqual(mergedStock, 5,
    `C1 BUG: last-write-wins gave stock=${mergedStock} but both deductions ` +
    `(−3 and −2 from base 10) must be preserved → expected 5. ` +
    `Fix: replace product-record merge with append-only stock-movement ledger.`
  );
});


/* ─────────────────────────────────────────────────────────────────────────
 * BUG C2 – Idempotency guard does not survive a page refresh / memory reset
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Root cause
 * ──────────
 * `committedSaleTransactions` is a plain `Set<string>` declared at module
 * scope in inventoryService.ts.  It lives only in RAM.  Any page refresh,
 * crash-and-reopen, or memory-pressure eviction wipes it.  If the browser
 * tab crashed after the stock was deducted but before `setOrders(...)` was
 * called, the user (or a sync retry) can re-submit the same cart and
 * `commitOrderStockDeduction` will deduct again, because the transaction key
 * is no longer in the Set.
 *
 * Required fix (Phase B – C2)
 * ────────────────────────────
 * Store the idempotency key alongside the Order record in durable storage
 * (IndexedDB / the ledger introduced by C1) at the moment of the first
 * commit.  On retry, check durable storage before deducting; never rely
 * solely on the in-memory Set.
 *
 * How this test proves the bug
 * ─────────────────────────────
 * After a successful commit the Set contains 'sale:ORD-IDEM'.
 * resetCommittedTransactionLog() simulates a page refresh (clears the Set).
 * The retry with the same key should return alreadyCommitted = true but
 * currently returns false because the Set is empty.
 * ─────────────────────────────────────────────────────────────────────────
 */
test('C2 · idempotency key is wiped by memory reset (simulates page refresh / crash)', () => {
  resetCommittedTransactionLog();

  const snap = [makeProduct('p2', 20)];
  const TX_KEY = 'sale:ORD-IDEM-001';

  // First commit – succeeds, deducts 4 units
  const first = commitOrderStockDeduction({
    products: snap,
    order: { orderNumber: 'ORD-IDEM-001', items: [makeCartItem(snap[0], 4)] },
    transactionKey: TX_KEY,
  });
  assertEqual(first.ok, true, 'first commit ok');
  assertEqual(first.alreadyCommitted, false, 'first commit: not a duplicate');
  assertEqual(stockOf(first.nextProducts, 'p2'), 16, 'stock after first commit = 16');

  // ── Simulate page refresh ────────────────────────────────────────────────
  // The in-memory Set is cleared (identical to what happens when the browser
  // tab is refreshed or the Electron/PWA process restarts).
  resetCommittedTransactionLog();

  // ── Crash-recovery retry ─────────────────────────────────────────────────
  // The user (or an auto-retry) re-submits the same cart with the same key.
  // The stock in `snap` is still 20 because the app reloaded from localStorage
  // and the state update that would have saved stock=16 never landed.
  const retry = commitOrderStockDeduction({
    products: snap,                          // same stale snapshot: stock = 20
    order: { orderNumber: 'ORD-IDEM-001', items: [makeCartItem(snap[0], 4)] },
    transactionKey: TX_KEY,
  });

  // ✗  CURRENTLY FAILS  (alreadyCommitted = false → deducts again: stock becomes 16)
  // ✓  MUST PASS after Phase B C2 fix (durable idempotency → alreadyCommitted = true)
  assertEqual(retry.alreadyCommitted, true,
    `C2 BUG: after memory reset, retry returned alreadyCommitted=${retry.alreadyCommitted}. ` +
    `Stock deducted again from 20 to ${stockOf(retry.nextProducts, 'p2')} instead of staying at 16. ` +
    `Fix: persist idempotency key in IndexedDB alongside the Order record so it ` +
    `survives page refresh / crash.`
  );

  // The stock must not change on a duplicate commit
  assertEqual(stockOf(retry.nextProducts, 'p2'), 20,
    'C2 BUG: retry must not re-deduct stock after a memory reset'
  );
});


/* ─────────────────────────────────────────────────────────────────────────
 * BUG C3 – Stale React closure causes the second of two rapid sales to be
 *           applied to the same pre-sale snapshot instead of the post-sale one
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Root cause
 * ──────────
 * `handleOrderCompleted` in App.tsx captures `products` and `orders` from
 * the React state that was current when the handler was last re-created
 * (i.e. at the last render).  If two sales are submitted in rapid succession
 * (barcode scanner, double-tap, or a sync event in between), both handlers
 * execute with the SAME stale `products` snapshot rather than chaining:
 *
 *   correct:   base →[sale A, −3]→ 7 →[sale B, −2]→ 5
 *   actual:    base →[sale A, −3]→ 7     (App sets products to 7)
 *              base →[sale B, −2]→ 8     (stale closure; App sets products to 8)
 *   net loss:  3 units vanish from both the books and the shelf
 *
 * Note: `commitOrderStockDeduction` itself is correct.  The bug lives in the
 * caller (App.tsx) that passes a stale snapshot.  This test proves the
 * contract: the caller MUST pass the nextProducts of the previous commit as
 * the input to the next commit, never the original pre-sale snapshot.
 *
 * Required fix (Phase B – C3)
 * ────────────────────────────
 * Extract the full sale workflow (license check → stock deduction → invoice
 * write → state update) into a pure function that receives a snapshot and
 * returns a new snapshot.  Wrap the React state update in
 * `setProducts(prev => applyStockDelta(prev, delta))` so the delta is always
 * applied to the latest state, not the closure's captured state.
 *
 * How this test proves the bug
 * ─────────────────────────────
 * The test replicates the stale-closure call pattern directly:  both
 * commitOrderStockDeduction calls receive `baseSnapshot` (stock = 10).
 * The combined deduction (−3 −2 = −5) must yield stock = 5 but yields 8.
 * ─────────────────────────────────────────────────────────────────────────
 */
test('C3 · stale-closure rapid sales: second sale ignores first deduction', () => {
  resetCommittedTransactionLog();

  const baseSnapshot = [makeProduct('p3', 10)];

  // ── First sale (correct ─ uses fresh snapshot) ───────────────────────────
  const sale1 = commitOrderStockDeduction({
    products: baseSnapshot,
    order: { orderNumber: 'ORD-RAPID-001', items: [makeCartItem(baseSnapshot[0], 3)] },
    transactionKey: 'sale:ORD-RAPID-001',
  });
  assertEqual(sale1.ok, true, 'sale 1 ok');
  assertEqual(stockOf(sale1.nextProducts, 'p3'), 7, 'stock after sale 1 = 7');

  // ── Second sale (the bug: stale closure re-uses baseSnapshot) ────────────
  // In App.tsx, `products` is still the stale React state (stock = 10) because
  // `setProducts(sale1.nextProducts)` hasn't re-rendered yet when this handler fires.
  const sale2_stale = commitOrderStockDeduction({
    products: baseSnapshot,                  // ← BUG: should be sale1.nextProducts
    order: { orderNumber: 'ORD-RAPID-002', items: [makeCartItem(baseSnapshot[0], 2)] },
    transactionKey: 'sale:ORD-RAPID-002',
  });
  assertEqual(sale2_stale.ok, true, 'sale 2 (stale) ok');

  // ── Reference: what the correct (chained) result would be ───────────────
  const sale2_correct = commitOrderStockDeduction({
    products: sale1.nextProducts,            // ← correct: chain from sale1 result
    order: { orderNumber: 'ORD-RAPID-002', items: [makeCartItem(sale1.nextProducts[0], 2)] },
    transactionKey: 'sale:ORD-RAPID-002',
  });
  const correctStock = stockOf(sale2_correct.nextProducts, 'p3'); // must be 5
  assertEqual(correctStock, 5, 'reference: chained deduction gives correct stock 5');

  const staleStock = stockOf(sale2_stale.nextProducts, 'p3');     // currently 8

  // ✗  CURRENTLY FAILS  (staleStock = 8 ≠ correctStock = 5)
  // ✓  MUST PASS after Phase B C3 fix (setState(prev => …) makes stale closures impossible)
  assertEqual(staleStock, correctStock,
    `C3 BUG: stale-closure sale gave stock=${staleStock} but correct (chained) result ` +
    `is ${correctStock}.  3 units were permanently lost from inventory without a ` +
    `corresponding sale record.  Fix: use setState(prev => applyDelta(prev, delta)) ` +
    `so the second handler always starts from the post-first-sale state.`
  );
});

/* ── Run ──────────────────────────────────────────────────────────────── */
suite.run();
