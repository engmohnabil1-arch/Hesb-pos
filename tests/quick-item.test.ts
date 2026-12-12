/**
 * Quick-sale regressions (audit H-09).
 *
 * A quick sale with `source` must behave exactly like a normal product line: branch-aware
 * availability, real stock deduction and real COGS. A quick sale without `source` is an explicit
 * service line (no invented 999 stock, no fake inventory movement) that cannot masquerade as goods.
 *
 * Run with: bun run test
 */
import { createSuite } from './support';
import { addQuickItemToCart } from '../src/services/quickItemService';
import {
  commitOrderStockDeduction,
  resetCommittedTransactionLog,
} from '../src/services/inventoryService';
import { buildCompletedInvoice } from '../src/services/invoiceService';
import { getOrderCOGS } from '../src/utils/accountingEngine';
import type { Product, QuickItemInput } from '../src/types';

const suite = createSuite('quick item');
const { test, assertEqual, assertMoney } = suite;

const wire = (overrides: Partial<Product> = {}): Product =>
  ({
    id: 'elec-1',
    nameAr: 'لفة سلك السويدي 2 ملم — 100 متر',
    nameEg: 'السويدي 2 ملم',
    nameEn: 'Wire 2mm',
    sku: 'E1',
    barcode: '',
    price: 1650,
    cost: 1420,
    stock: 45,
    unit: 'لفة 100 متر',
    category: 'electrical',
    imageUrl: '',
    lowStockThreshold: 5,
    ...overrides,
  } as Product);

const cut = (meters: number, unitPricePerMeter = 16.5, notes = 'سعر المتر: 16.5'): QuickItemInput => ({
  nameAr: `سلك — قص ${meters} متر`,
  price: Math.round(meters * unitPricePerMeter * 100) / 100,
  unit: `قص ${meters} متر`,
  notes,
  source: {
    productId: 'elec-1',
    quantity: meters / 100,
    unitPrice: Math.round(unitPricePerMeter * 100 * 100) / 100,
  },
});

const emptyCart = [] as never[];

test('a cut is sold in the product stock unit and deducts real stock', () => {
  resetCommittedTransactionLog();
  const product = wire();
  const added = addQuickItemToCart({
    cart: emptyCart,
    products: [product],
    input: cut(10),
    branchId: 'b1',
  });
  assertEqual(added.ok, true, 'added');
  if (!added.ok) return;
  assertMoney(added.line.quantity, 0.1, '10 m = 0.1 roll');
  assertMoney(added.line.appliedUnitPrice ?? 0, 1650, 'price per roll');
  assertEqual(added.line.product.id, 'elec-1', 'real product id');
  assertEqual(added.line.isService, undefined, 'not a service line');
  assertMoney(added.line.product.cost, 1420, 'real cost kept');

  const invoice = buildCompletedInvoice({
    existingInvoices: [],
    items: added.cart,
    branchName: 'فرع',
    branchId: 'b1',
    taxNumber: '1',
    cashierName: 'كاشير',
    orderType: 'takeaway',
    paymentMethod: 'cash',
    taxRatePercent: 0,
  });
  assertMoney(getOrderCOGS(invoice), 142, 'COGS = 0.1 × 1420');

  const commit = commitOrderStockDeduction({
    products: [product],
    order: invoice,
    branchId: 'b1',
    transactionKey: 'quick-1',
  });
  assertEqual(commit.ok, true, 'commit ok');
  const after = commit.nextProducts.find((p) => p.id === 'elec-1');
  assertMoney(after?.stock ?? -1, 44.9, 'stock 45 - 0.1');
});

test('availability is measured on the selling branch', () => {
  const product = wire({
    stock: 45,
    branchStocks: {
      b1: { stock: 0.05, avgCost: 1420, lowStockThreshold: 5, updatedAtIso: '2026-01-01' },
      b2: { stock: 45, avgCost: 1420, lowStockThreshold: 5, updatedAtIso: '2026-01-01' },
    },
  });
  const blocked = addQuickItemToCart({
    cart: emptyCart,
    products: [product],
    input: cut(10),
    branchId: 'b1',
  });
  assertEqual(blocked.ok, false, 'b1 has 0.05 rolls only');
  if (!blocked.ok) {
    assertEqual(blocked.reason, 'insufficient_stock', 'reason');
    assertEqual(blocked.errorMessage.includes('هذا الفرع'), true, 'branch-aware message');
  }

  const allowed = addQuickItemToCart({
    cart: emptyCart,
    products: [product],
    input: cut(10),
    branchId: 'b2',
  });
  assertEqual(allowed.ok, true, 'b2 can sell');
});

test('an unknown source product is rejected, not silently turned into a service', () => {
  const added = addQuickItemToCart({
    cart: emptyCart,
    products: [wire()],
    input: { ...cut(10), source: { productId: 'missing', quantity: 0.1, unitPrice: 1650 } },
  });
  assertEqual(added.ok, false, 'rejected');
  if (!added.ok) assertEqual(added.reason, 'unknown_product', 'reason');
});

test('over-stock quick sales are rejected with a message', () => {
  const added = addQuickItemToCart({
    cart: emptyCart,
    products: [wire()],
    input: cut(5000),
  });
  assertEqual(added.ok, false, 'cannot sell 50 rolls out of 45');
  if (!added.ok) assertEqual(added.reason, 'insufficient_stock', 'reason');
});

test('a service line is flagged and moves no inventory', () => {
  resetCommittedTransactionLog();
  const product = wire();
  const added = addQuickItemToCart({
    cart: emptyCart,
    products: [product],
    input: { nameAr: 'جلسة صالون', price: 250, unit: 'جلسة' },
    branchId: 'b1',
  });
  assertEqual(added.ok, true, 'added');
  if (!added.ok) return;
  assertEqual(added.service, true, 'service flag');
  assertEqual(added.line.isService, true, 'line isService');
  assertEqual(added.line.product.trackStock, false, 'does not track stock');
  assertMoney(added.line.product.stock, 0, 'no phantom 999');
  assertMoney(added.line.product.cost, 0, 'no invented cost');
  assertEqual(added.line.product.costEstimated, true, 'cost is flagged unknown');
  assertEqual(added.line.appliedUnitPrice, 250, 'price kept');

  const invoice = buildCompletedInvoice({
    existingInvoices: [],
    items: added.cart,
    branchName: 'فرع',
    taxNumber: '1',
    cashierName: 'كاشير',
    orderType: 'takeaway',
    paymentMethod: 'cash',
    taxRatePercent: 0,
  });
  const commit = commitOrderStockDeduction({ products: [product], order: invoice, branchId: 'b1' });
  assertEqual(commit.ok, true, 'commit ok');
  assertMoney(commit.nextProducts[0].stock, 45, 'inventory untouched');
  assertMoney(getOrderCOGS(invoice), 0, 'no COGS invented');
});

test('a branch with enough stock is not blocked by another branch’s product.stock', () => {
  resetCommittedTransactionLog();
  const product = wire({
    stock: 0,
    branchStocks: {
      b1: { stock: 5, avgCost: 1420, lowStockThreshold: 5, updatedAtIso: '2026-01-01' },
      b2: { stock: 40, avgCost: 1420, lowStockThreshold: 5, updatedAtIso: '2026-01-01' },
    },
  });
  const added = addQuickItemToCart({
    cart: emptyCart,
    products: [product],
    input: cut(1000),
    branchId: 'b2',
  });
  assertEqual(added.ok, true, 'b2 can sell 10 rolls');
  if (!added.ok) return;
  assertMoney(added.line.quantity, 10, '10 rolls');

  const invoice = buildCompletedInvoice({
    existingInvoices: [],
    items: added.cart,
    branchName: 'ب2',
    branchId: 'b2',
    taxNumber: '1',
    cashierName: 'كاشير',
    orderType: 'takeaway',
    paymentMethod: 'cash',
    taxRatePercent: 0,
  });
  const commit = commitOrderStockDeduction({ products: [product], order: invoice, branchId: 'b2' });
  assertEqual(commit.ok, true, 'commit ok');
  const after = commit.nextProducts[0];
  assertMoney(after.branchStocks?.b2.stock ?? -1, 30, 'b2 = 40 - 10');
  assertMoney(after.branchStocks?.b1.stock ?? -1, 5, 'b1 untouched');
});

test('identical cuts merge, different notes stay separate', () => {
  const product = wire();
  const first = addQuickItemToCart({ cart: emptyCart, products: [product], input: cut(10) });
  assertEqual(first.ok, true, 'first');
  if (!first.ok) return;
  const second = addQuickItemToCart({
    cart: first.cart,
    products: [product],
    input: cut(5, 16.5, 'سعر المتر: 16.5 | خصم فني'),
  });
  assertEqual(second.ok, true, 'second');
  if (!second.ok) return;
  assertEqual(second.cart.length, 2, 'different notes stay separate lines');

  const same = addQuickItemToCart({ cart: first.cart, products: [product], input: cut(10) });
  assertEqual(same.ok, true, 'same');
  if (!same.ok) return;
  assertMoney(same.cart[0].quantity, 0.2, 'identical cut merges');
});

suite.run();
