/**
 * Branch-scope regressions (audit H-07/H-08).
 *
 * A product that already has per-branch entries is branch-tracked: availability must be read from
 * the branch being traded, a missing entry means zero there, and a deduction must never write one
 * branch's figure into another branch's slot. Invoices built by the table/QR/B2B flows must carry
 * the branch id so reports, refunds and cloud attribution do not fall back to "the active branch".
 *
 * Run with: bun run test
 */
import { readFileSync } from 'node:fs';
import { createSuite } from './support';
import {
  deductProductStock,
  getAvailableStockForBranch,
  validateOrderStockAvailability,
} from '../src/services/inventoryService';
import { buildCompletedInvoice } from '../src/services/invoiceService';
import type { CartItem, Product } from '../src/types';

const suite = createSuite('branch scope');
const { test, assertEqual, assertMoney } = suite;

const branchProduct = (): Product =>
  ({
    id: 'p1',
    nameAr: 'سلك',
    nameEg: 'wire',
    price: 1650,
    cost: 1420,
    // Mirrors updateProductBranchEntry with a branchId: the field reflects the last traded branch.
    stock: 40,
    unit: 'لفة',
    category: 'electrical',
    branchStocks: {
      b1: { stock: 5, avgCost: 1420, lowStockThreshold: 1, updatedAtIso: '2026-01-01T00:00:00.000Z' },
      b2: {
        stock: 40,
        avgCost: 1420,
        lowStockThreshold: 1,
        updatedAtIso: '2026-01-01T00:00:00.000Z',
      },
    },
  } as unknown as Product);

const cartItem = (product: Product, quantity: number): CartItem =>
  ({ product, quantity } as unknown as CartItem);

test('availability reads the traded branch, not product.stock', () => {
  const p = branchProduct();
  const blocked = validateOrderStockAvailability({
    products: [p],
    items: [cartItem(p, 10)],
    branchId: 'b1',
  });
  assertEqual(blocked.ok, false, 'b1 has 5 only');

  const allowed = validateOrderStockAvailability({
    products: [p],
    items: [cartItem(p, 10)],
    branchId: 'b2',
  });
  assertEqual(allowed.ok, true, 'b2 has 40');

  const company = validateOrderStockAvailability({ products: [p], items: [cartItem(p, 10)] });
  assertEqual(company.ok, true, 'no branch keeps the legacy company-level read');
});

test('a branch-tracked product with no entry for this branch reads zero', () => {
  const p = branchProduct();
  assertMoney(getAvailableStockForBranch(p, 'b3'), 0, 'missing entry is zero');
  assertMoney(getAvailableStockForBranch(p, 'b1'), 5, 'entry stock');
});

test('legacy products without branch maps keep company stock', () => {
  const legacy = {
    id: 'legacy',
    nameAr: 'قديم',
    nameEg: 'legacy',
    price: 10,
    cost: 5,
    stock: 7,
    unit: 'قطعة',
    category: 'retail',
  } as unknown as Product;
  assertMoney(getAvailableStockForBranch(legacy, 'b1'), 7, 'fallback to company stock');
});

test('deducting in branch b1 never overwrites it with the b2 figure', () => {
  const p = branchProduct();
  const next = deductProductStock([p], 'p1', 2, 'b1');
  const updated = next[0];
  assertMoney(updated.branchStocks?.b1.stock ?? -1, 3, 'b1 = 5 - 2');
  assertMoney(updated.branchStocks?.b2.stock ?? -1, 40, 'b2 untouched');
  assertMoney(updated.stock, 3, 'product.stock follows the written branch');
});

test('invoice carries the branch id supplied by the finalize flow', () => {
  const p = branchProduct();
  const invoice = buildCompletedInvoice({
    existingInvoices: [],
    items: [cartItem(p, 1)],
    branchName: 'فرع ب2',
    branchId: 'b2',
    taxNumber: '123',
    cashierName: 'كاشير',
    orderType: 'takeaway',
    paymentMethod: 'cash',
    taxRatePercent: 0,
  });
  assertEqual(invoice.branchId, 'b2', 'branchId persisted on the invoice');
});

test('App finalize call sites pass branchId (source guard)', () => {
  const source = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const callSites = source.split('validateOrderStockAvailability({').slice(1);
  assertEqual(callSites.length, 2, 'expected exactly two stock prechecks in App.tsx');
  for (const site of callSites) {
    const block = site.slice(0, 160);
    assertEqual(block.includes('branchId'), true, 'every precheck must be branch-scoped');
  }

  const invoiceSites = source.split('buildCompletedInvoice({').slice(1);
  assertEqual(invoiceSites.length, 3, 'expected three finalize invoices in App.tsx');
  for (const site of invoiceSites) {
    assertEqual(
      site.slice(0, 420).includes('branchId'),
      true,
      'every finalize invoice must carry branchId'
    );
  }
});

test('split-bill and QR paths check and deduct on the same branch (audit H-01)', () => {
  // The split-bill check and its deduction must name the branch; a check without one compares
  // against company-wide stock and then deducts from a branch that never had the goods.
  const posSource = readFileSync(new URL('../src/services/posService.ts', import.meta.url), 'utf8');
  const splitFn = posSource.split('function commitSplitItemsSaleLocked')[1] || '';
  const splitPrechecks = splitFn.split('validateOrderStockAvailability({').slice(1);
  assertEqual(splitPrechecks.length, 1, 'the split path has exactly one stock precheck');
  assertEqual(
    splitPrechecks[0].slice(0, 200).includes('branchId'),
    true,
    'the split-bill stock precheck must be branch-scoped'
  );
  const splitDeductions = splitFn.split('commitOrderStockDeduction({').slice(1);
  assertEqual(splitDeductions.length, 1, 'the split path has exactly one deduction');
  assertEqual(
    splitDeductions[0].slice(0, 300).includes('branchId'),
    true,
    'the split-bill deduction must stay branch-scoped'
  );

  // AppModals settles customer QR orders through a second path that used to skip the branch.
  const modalsSource = readFileSync(
    new URL('../src/components/AppModals.tsx', import.meta.url),
    'utf8'
  );
  const qrPrechecks = modalsSource.split('validateOrderStockAvailability({').slice(1);
  assertEqual(qrPrechecks.length, 1, 'AppModals has exactly one QR stock precheck');
  assertEqual(
    qrPrechecks[0].slice(0, 160).includes('branchId'),
    true,
    'the AppModals QR precheck must be branch-scoped'
  );
  const qrInvoices = modalsSource.split('buildCompletedInvoice({').slice(1);
  assertEqual(qrInvoices.length, 1, 'AppModals has exactly one QR invoice');
  assertEqual(
    qrInvoices[0].slice(0, 420).includes('branchId'),
    true,
    'the AppModals QR invoice must carry branchId'
  );
});

suite.run();
