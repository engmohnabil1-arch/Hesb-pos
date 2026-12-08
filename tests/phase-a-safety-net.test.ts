/**
 * Safety-net tests for the three CRITICAL stock/sale bugs (C1, C2, C3).
 *
 * Phase A wrote these as failing tests. Two of them (C1, C3) asserted the fix at the wrong layer:
 * a pure function that is handed a stale snapshot cannot know about a sale made elsewhere. The
 * fixes live where the information actually is — the merge of two devices' records (C1) and the
 * step that publishes a commit into the latest state (C3) — so the tests now target those.
 *
 * Run:  npx tsx tests/phase-a-safety-net.test.ts
 */

import { createSuite } from './support';
import {
  applyStockMovementsToLatest,
  commitOrderStockDeduction,
  extractOrderStockMovements,
  forgetCommittedTransaction,
  hasCommittedTransaction,
  mergeProductStockLedgers,
  resetCommittedTransactionLog,
  setAbsoluteProductStock,
  setCommittedTransactionStore,
  simulateMemoryOnlyReset,
} from '../src/services/inventoryService';
import type { CartItem } from '../src/types/Invoice';
import type { Product } from '../src/types/Product';

const suite = createSuite('Stock ledger & durable idempotency (C1 / C2 / C3)');
const { test, assertEqual } = suite;

/* ── Helpers ──────────────────────────────────────────────────────────── */

const makeProduct = (id: string, stock: number, extra: Partial<Product> = {}): Product =>
  ({
    id,
    nameAr: `صنف ${id}`,
    nameEg: `item ${id}`,
    price: 100,
    cost: 10,
    stock,
    unit: 'قطعة',
    category: 'retail',
    ...extra,
  } as unknown as Product);

const makeCartItem = (p: Product, quantity: number): CartItem =>
  ({ product: p, quantity } as unknown as CartItem);

const stockOf = (products: readonly Product[], id: string): number =>
  products.find((p) => p.id === id)?.stock ?? -1;

const sell = (products: readonly Product[], orderNumber: string, qty: number, branchId?: string) =>
  commitOrderStockDeduction({
    products,
    order: { orderNumber, items: [makeCartItem(products[0], qty)] },
    transactionKey: `sale:${orderNumber}`,
    branchId,
  });

/** Keeps the durable copy in a plain array so the suite behaves the same in Node and the browser. */
function useInMemoryDurableStore(): void {
  let saved: string[] = [];
  setCommittedTransactionStore({ read: () => [...saved], write: (keys) => { saved = [...keys]; } });
  resetCommittedTransactionLog();
}

/* ─────────────────────────────────────────────────────────────────────────
 * C1 · Two devices sold from the same snapshot: both sales must survive the merge
 * ───────────────────────────────────────────────────────────────────────── */

test('C1 · merging two devices that sold from the same stock adds both deductions', () => {
  useInMemoryDurableStore();
  const base = [makeProduct('p1', 10)];

  const deviceA = sell(base, 'ORD-A', 3);
  const deviceB = sell(base, 'ORD-B', 2);
  assertEqual(stockOf(deviceA.nextProducts, 'p1'), 7, 'device A alone: 10 - 3');
  assertEqual(stockOf(deviceB.nextProducts, 'p1'), 8, 'device B alone: 10 - 2');

  // The old merge kept the newer record (stock 8) and the other sale vanished.
  const merged = mergeProductStockLedgers(deviceB.nextProducts[0], deviceA.nextProducts[0]);
  assertEqual(merged !== null, true, 'ledgers reconcile');
  assertEqual(merged!.stock, 5, 'both sales survive: 10 - 3 - 2');

  // Order must not matter, and re-merging the same data must not deduct again.
  const swapped = mergeProductStockLedgers(deviceA.nextProducts[0], deviceB.nextProducts[0]);
  assertEqual(swapped!.stock, 5, 'same result when the other device is the winner');
  const again = mergeProductStockLedgers(merged!, deviceA.nextProducts[0]);
  assertEqual(again!.stock, 5, 'merging a sale that is already included is a no-op');
});

test('C1 · merge works per branch and leaves other fields to the winner', () => {
  useInMemoryDurableStore();
  const base = [makeProduct('p1', 10, { branchStocks: { b1: { stock: 10, avgCost: 10 } } })];
  const deviceA = sell(base, 'ORD-BA', 4, 'b1');
  const deviceB = sell(base, 'ORD-BB', 1, 'b1');
  const winner = { ...deviceB.nextProducts[0], price: 150 };
  const merged = mergeProductStockLedgers(winner, deviceA.nextProducts[0]);
  assertEqual(merged!.branchStocks!.b1.stock, 5, 'branch stock: 10 - 4 - 1');
  assertEqual(merged!.price, 150, 'winner keeps its own price');
});

test('C1 · an unreliable ledger is never merged (falls back to newest-wins)', () => {
  useInMemoryDurableStore();
  const base = [makeProduct('p1', 10)];
  const deviceA = sell(base, 'ORD-X1', 3).nextProducts[0];
  const deviceB = sell(base, 'ORD-X2', 2).nextProducts[0];

  const manuallyEdited = { ...deviceB, stock: 40 }; // purchase / stock count rewrote the number
  assertEqual(mergeProductStockLedgers(manuallyEdited, deviceA), null, 'edited stock is not trusted');

  const restockedOtherSide = makeProduct('p1', 30);
  assertEqual(mergeProductStockLedgers(deviceA, restockedOtherSide), null, 'different base is not merged');

  assertEqual(mergeProductStockLedgers(makeProduct('p1', 5), makeProduct('p1', 6)), null, 'no ledger, no merge');
});

/* ─────────────────────────────────────────────────────────────────────────
 * C2 · A retry after a reload must not deduct stock a second time
 * ───────────────────────────────────────────────────────────────────────── */

test('C2 · the sale key survives a reload, so a retry is recognised', () => {
  useInMemoryDurableStore();
  const snapshot = [makeProduct('p2', 20)];

  const first = sell(snapshot, 'ORD-IDEM-1', 4);
  assertEqual(first.alreadyCommitted, false, 'first commit is real');
  assertEqual(stockOf(first.nextProducts, 'p2'), 16, 'stock after first commit');

  simulateMemoryOnlyReset(); // page refresh / crash before the order was saved

  assertEqual(hasCommittedTransaction('sale:ORD-IDEM-1'), true, 'key is restored from durable storage');
  const retry = sell(snapshot, 'ORD-IDEM-1', 4);
  assertEqual(retry.alreadyCommitted, true, 'retry is recognised as a duplicate');
  assertEqual(stockOf(retry.nextProducts, 'p2'), 20, 'a duplicate never deducts again');
});

test('C2 · a released key can be used again (order number handed back)', () => {
  useInMemoryDurableStore();
  const snapshot = [makeProduct('p2', 20)];
  sell(snapshot, 'ORD-REUSE', 1);
  forgetCommittedTransaction('sale:ORD-REUSE');
  simulateMemoryOnlyReset();
  assertEqual(hasCommittedTransaction('sale:ORD-REUSE'), false, 'forgotten key stays forgotten after reload');
  assertEqual(sell(snapshot, 'ORD-REUSE', 1).alreadyCommitted, false, 'the number can be sold again');
});

/* ─────────────────────────────────────────────────────────────────────────
 * C3 · Publishing a sale must add to the latest stock, not replace it with a stale copy
 * ───────────────────────────────────────────────────────────────────────── */

test('C3 · two rapid sales computed from the same stale snapshot both land', () => {
  useInMemoryDurableStore();
  const stale = [makeProduct('p3', 10)];

  const sale1 = sell(stale, 'ORD-R1', 3);
  const sale2 = sell(stale, 'ORD-R2', 2); // handler still held the pre-sale-1 snapshot

  assertEqual(stockOf(sale2.nextProducts, 'p3'), 8, 'replacing state with sale 2 alone loses sale 1 (the old bug)');

  let state: Product[] = stale;
  state = applyStockMovementsToLatest(state, sale1.movements);
  state = applyStockMovementsToLatest(state, sale2.movements);
  assertEqual(stockOf(state, 'p3'), 5, 'applying each sale to the latest state: 10 - 3 - 2');

  state = applyStockMovementsToLatest(state, sale1.movements);
  assertEqual(stockOf(state, 'p3'), 5, 'applying the same commit twice cannot deduct twice');
});

test('C3 · a restock that happened between two sales is not erased', () => {
  useInMemoryDurableStore();
  const stale = [makeProduct('p3', 10)];
  const sale1 = sell(stale, 'ORD-S1', 3);
  const sale2 = sell(stale, 'ORD-S2', 2);

  let state = applyStockMovementsToLatest(stale, sale1.movements); // 7
  state = setAbsoluteProductStock(state, 'p3', 17); // goods received while sale 2 was in flight
  state = applyStockMovementsToLatest(state, sale2.movements);
  assertEqual(stockOf(state, 'p3'), 15, 'restocked 17 - 2 = 15 (replacing state would give 8)');
});

test('C3 · only the newest commit of an edited order is replayed', () => {
  useInMemoryDurableStore();
  const stale = [makeProduct('p4', 10)];
  const sale = sell(stale, 'ORD-E', 3); // 10 -> 7
  const edit = commitOrderStockDeduction({
    products: sale.nextProducts,
    order: { orderNumber: 'ORD-E', items: [makeCartItem(sale.nextProducts[0], 5)] },
    existingOrder: { orderNumber: 'ORD-E', items: [makeCartItem(sale.nextProducts[0], 3)] },
    transactionKey: 'edit:ORD-E:1',
  }); // 7 -> 5
  assertEqual(stockOf(edit.nextProducts, 'p4'), 5, 'edit deducts the extra 2');

  const replay = extractOrderStockMovements(edit.nextProducts, 'ORD-E');
  assertEqual(replay.length, 1, 'only the edit is returned, not the earlier sale');
  assertEqual(replay[0].delta, -2, 'edit delta is -2');

  // Meanwhile the shelf was recounted to 20 (the latest state no longer matches the edit's
  // snapshot): publishing the edit must subtract only its own 2, never the earlier sale's 3.
  const recounted = setAbsoluteProductStock(sale.nextProducts, 'p4', 20);
  const published = applyStockMovementsToLatest(recounted, replay);
  assertEqual(stockOf(published, 'p4'), 18, 'recounted 20 - 2 = 18 (replaying the sale too would give 15)');
});

suite.run();
