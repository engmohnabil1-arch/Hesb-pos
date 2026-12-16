/**
 * Cloud-sync stock regressions (audit C-02).
 *
 * `stock` is one number, so a screen that "pushes its snapshot" must never overwrite another
 * screen's sales. A cashier device used to replace `stock`/`branchStocks` with the values it last
 * saw, and the branch balance went UP after a busy day because one device's sales disappeared.
 * `firebaseSync` now merges through the movement ledger; these tests pin the rules it relies on:
 *
 *   1. two devices that sold from the same shelf ADD both deductions;
 *   2. a restock that happened between the two sales is not erased;
 *   3. an untrustworthy ledger (divergent base) is refused instead of guessed;
 *   4. the merge is per branch and leaves every other field to the winner.
 *
 * Run with: bun run test
 */
import { createSuite } from './support';
import { mergeStockLedgerRecords } from '../src/shared/stockLedgerMerge';

const suite = createSuite('sync branch stock');
const { test, assertEqual, assertMoney } = suite;

const BRANCH = 'b-main';

/** A branch product at 10 units whose ledger records one sale of `sold` units. */
const deviceRecord = (sold: number, atMs: number, lastKnownStock?: number) => ({
  id: 'p-shelf',
  nameAr: 'كابتشينو',
  stock: lastKnownStock ?? 10 - sold,
  cost: 30,
  branchStocks: {
    [BRANCH]: { stock: lastKnownStock ?? 10 - sold, avgCost: 30 },
  },
  stockBases: { [BRANCH]: 10 },
  stockMovements: [{ txKey: `sale-${atMs}`, slot: BRANCH, delta: -sold, atMs }],
});

const branchStockOf = (record: { branchStocks?: Record<string, { stock: number }> }): number =>
  record.branchStocks?.[BRANCH]?.stock ?? Number.NaN;

test('C-02: two cashiers selling from the same shelf add both deductions', () => {
  const cashierA = deviceRecord(2, 1_000);
  const cashierB = deviceRecord(3, 2_000);

  const merged = mergeStockLedgerRecords(cashierA, cashierB);
  assertEqual(merged !== null, true, 'two ledgers on the same base are mergeable');

  assertMoney(branchStockOf(merged ?? {}), 5, '10 - 2 - 3 = 5: no sale is lost');
  assertEqual(
    (merged?.stockMovements ?? []).length,
    2,
    'movements from both devices survive the merge'
  );
});

test('C-02: after a restock the ledger is re-anchored, so the merge stays honest', () => {
  // A restock breaks base + sum(deltas) === stock. The client re-anchors the slot: the older
  // movements are dropped and the base becomes the restocked figure. Two devices therefore still
  // share one base and their subsequent sales both survive.
  const restocked = deviceRecord(2, 1_000, 28); // seeded as "28 on the shelf" below
  const deviceA = {
    ...restocked,
    stockBases: { [BRANCH]: 30 },
    stockMovements: [{ txKey: 'sale-1000', slot: BRANCH, delta: -2, atMs: 1_000 }],
  };
  const deviceB = {
    ...deviceRecord(5, 3_000, 25),
    stockBases: { [BRANCH]: 30 },
    stockMovements: [{ txKey: 'sale-3000', slot: BRANCH, delta: -5, atMs: 3_000 }],
  };

  const merged = mergeStockLedgerRecords(deviceA, deviceB);
  assertEqual(merged !== null, true, 'same base after the restock still merges');

  assertMoney(branchStockOf(merged ?? {}), 23, '30 - 2 - 5 = 23');
});

test('C-02: an unreliable ledger is refused instead of guessed', () => {
  const cashierA = deviceRecord(2, 1_000);
  // Same product, but this device still believes the shelf started at 12 — the bases disagree, so
  // adding the movements would fabricate stock. The caller must fall back, never invent a number.
  const divergent = { ...deviceRecord(3, 2_000), stockBases: { [BRANCH]: 12 } };
  assertEqual(
    mergeStockLedgerRecords(cashierA, divergent),
    null,
    'divergent bases are not merged'
  );

  const noLedger = {
    id: 'p-shelf',
    stock: 4,
    cost: 30,
    branchStocks: { [BRANCH]: { stock: 4, avgCost: 30 } },
  };
  assertEqual(
    mergeStockLedgerRecords(noLedger, cashierA),
    null,
    'a record without any movement is left to the newest-wins rule'
  );
});

test('C-02: branches are merged slot by slot without touching each other', () => {
  const winner = deviceRecord(2, 1_000);
  const other = {
    ...deviceRecord(1, 3_000),
    nameAr: 'اسم أقدم من الجهاز الآخر',
    price: 999,
  };

  const merged = mergeStockLedgerRecords(winner, other);
  assertEqual(merged !== null, true, 'the shared ledger reconciles');

  assertMoney(branchStockOf(merged ?? {}), 7, 'branch b-main: 10 - 2 - 1 = 7');
  assertEqual(
    (merged as { nameAr?: string }).nameAr,
    'كابتشينو',
    'the winner supplies the non-stock fields'
  );
});

test('C-02: a branch only one side tracks is left to the newest-wins rule', () => {
  // readSlotStock falls back to the product-level stock when a record has no entry for the slot,
  // so the two sides describe that branch differently and merging would invent stock. The helper
  // must refuse the whole merge — the caller then keeps its previous behaviour for the product.
  const winner = deviceRecord(2, 1_000);
  const other = {
    ...deviceRecord(1, 3_000),
    branchStocks: {
      [BRANCH]: { stock: 9, avgCost: 30 },
      'b-maadi': { stock: 2, avgCost: 30 },
    },
    stockBases: { [BRANCH]: 10, 'b-maadi': 6 },
    stockMovements: [
      { txKey: 'sale-3000', slot: BRANCH, delta: -1, atMs: 3_000 },
      { txKey: 'sale-maadi', slot: 'b-maadi', delta: -2, atMs: 3_000 },
    ],
  };

  assertEqual(
    mergeStockLedgerRecords(winner, other),
    null,
    'a slot that only one device knows about is never guessed'
  );
});

suite.run();
