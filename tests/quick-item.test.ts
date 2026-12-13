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
import { setCartLineExactQuantity, updateCartLineQuantity } from '../src/services/posService';
import {
  commitOrderStockDeduction,
  resetCommittedTransactionLog,
  restoreStockFromRefund,
} from '../src/services/inventoryService';
import { buildCompletedInvoice } from '../src/services/invoiceService';
import { getOrderCOGS, hasUnknownOrderCost } from '../src/utils/accountingEngine';
import { getCartItemLineKey, type Product, type QuickItemInput } from '../src/types';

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

test('weighed patisserie item and perfume oil source deduct catalog stock and compute COGS', () => {
  resetCommittedTransactionLog();
  const kunafa: Product = {
    ...wire({ id: 'swt-1', sku: 'SWT-KNAFA', nameAr: 'كنافة', nameEg: 'كنافة', unit: 'كيلو', price: 320, cost: 180, stock: 10 }),
  };
  const oil: Product = {
    ...wire({ id: 'prf-1', sku: 'PRF-OIL-GRAM', nameAr: 'زيت خام', nameEg: 'زيت خام', unit: 'جرام', price: 15, cost: 7, stock: 500 }),
  };

  const weighed = addQuickItemToCart({
    cart: emptyCart,
    products: [kunafa, oil],
    input: {
      nameAr: 'كنافة (500 جم صافي)',
      price: 160,
      unit: 'وزن 0.500 كجم',
      source: { productId: 'swt-1', quantity: 0.5, unitPrice: 320 },
    },
    branchId: 'b1',
  });
  assertEqual(weighed.ok, true, 'weighed patisserie ok');
  if (!weighed.ok) return;

  const blend = addQuickItemToCart({
    cart: weighed.cart,
    products: [kunafa, oil],
    input: {
      nameAr: 'تركيب عطر 50 مل (15 جم زيت)',
      price: 250,
      unit: 'زجاجة تركيب',
      source: { productId: 'prf-1', quantity: 15, unitPrice: 250 / 15 },
    },
    branchId: 'b1',
  });
  assertEqual(blend.ok, true, 'perfume blend ok');
  if (!blend.ok) return;

  const invoice = buildCompletedInvoice({
    existingInvoices: [],
    items: blend.cart,
    branchName: 'فرع',
    branchId: 'b1',
    taxNumber: '1',
    cashierName: 'كاشير',
    orderType: 'takeaway',
    paymentMethod: 'cash',
    taxRatePercent: 0,
  });
  // COGS = 0.5 * 180 + 15 * 7 = 90 + 105 = 195
  assertMoney(getOrderCOGS(invoice), 195, 'real combined COGS');

  const commit = commitOrderStockDeduction({
    products: [kunafa, oil],
    order: invoice,
    branchId: 'b1',
    transactionKey: 'quick-a2-1',
  });
  assertEqual(commit.ok, true, 'commit ok');
  assertMoney(commit.nextProducts.find((p) => p.id === 'swt-1')?.stock ?? -1, 9.5, 'kunafa 10 - 0.5');
  assertMoney(commit.nextProducts.find((p) => p.id === 'prf-1')?.stock ?? -1, 485, 'oil 500 - 15');
});

test('distinct serialNumber lines stay separate in cart via quick item', () => {
  const heater = wire({
    id: 'elec-sn',
    unit: 'قطعة',
    price: 1200,
    cost: 900,
    stock: 3,
    serialNumbers: ['SN-101', 'SN-102', 'SN-103'],
  });
  const first = addQuickItemToCart({
    cart: emptyCart,
    products: [heater],
    input: {
      nameAr: 'دفاية [SN: SN-101]',
      price: 1200,
      unit: 'قطعة',
      source: { productId: 'elec-sn', quantity: 1, unitPrice: 1200, serialNumber: 'SN-101' },
    },
  });
  assertEqual(first.ok, true, 'first serial');
  if (!first.ok) return;
  assertEqual(first.line.serialNumber, 'SN-101', 'serialNumber preserved');

  const second = addQuickItemToCart({
    cart: first.cart,
    products: [heater],
    input: {
      nameAr: 'دفاية [SN: SN-102]',
      price: 1200,
      unit: 'قطعة',
      source: { productId: 'elec-sn', quantity: 1, unitPrice: 1200, serialNumber: 'SN-102' },
    },
  });
  assertEqual(second.ok, true, 'second serial');
  if (!second.ok) return;
  assertEqual(second.cart.length, 2, 'different serials do not merge');
});

test('multi-component mixed box checks per-component branch stock, scales in cart, computes COGS and deducts/restores atomically', () => {
  resetCommittedTransactionLog();
  const baklawa: Product = wire({
    id: 'swt-3',
    sku: 'SWT-BAKLAWA-TURK',
    nameAr: 'بقلاوة تركي فستق',
    nameEg: 'بقلاوة تركي فستق',
    unit: 'كيلو صافي',
    price: 680,
    cost: 440,
    stock: 0,
    branchStocks: {
      b1: { stock: 0.6, avgCost: 440, lowStockThreshold: 1, updatedAtIso: '2026-01-01' },
      b2: { stock: 10, avgCost: 440, lowStockThreshold: 1, updatedAtIso: '2026-01-01' },
    },
  });
  const basbousa: Product = wire({
    id: 'swt-1',
    sku: 'SWT-BASBOUSA-NUTS',
    nameAr: 'بسبوسة سمن بلدي بالبندق',
    nameEg: 'بسبوسة سمن بلدي بالبندق',
    unit: 'كيلو صافي',
    price: 260,
    cost: 155,
    stock: 0,
    branchStocks: {
      b1: { stock: 10, avgCost: 155, lowStockThreshold: 1, updatedAtIso: '2026-01-01' },
      b2: { stock: 12, avgCost: 155, lowStockThreshold: 1, updatedAtIso: '2026-01-01' },
    },
  });

  // 0.3kg direct baklawa already in cart -> b1 only has 0.6 - 0.3 = 0.3 left, so 0.5kg box must be rejected.
  const direct = addQuickItemToCart({
    cart: emptyCart,
    products: [baklawa, basbousa],
    input: {
      nameAr: 'بقلاوة (300 جم)',
      price: 204,
      unit: '0.3 كجم',
      source: { productId: 'swt-3', quantity: 0.3, unitPrice: 680 },
    },
    branchId: 'b1',
  });
  assertEqual(direct.ok, true, 'direct 0.3kg added');
  if (!direct.ok) return;

  const boxInput: QuickItemInput = {
    nameAr: 'علبة شرقي مشكل مخصصة بالميزان (1.000 كجم صافي)',
    price: 460,
    unit: 'علبة 1 كيلو مضلعة',
    components: [
      { productId: 'swt-3', quantity: 0.5, label: '500جم بقلاوة فستق' },
      { productId: 'swt-1', quantity: 0.5, label: '500جم بسبوسة' },
    ],
  };

  const blocked = addQuickItemToCart({
    cart: direct.cart,
    products: [baklawa, basbousa],
    input: boxInput,
    branchId: 'b1',
  });
  assertEqual(blocked.ok, false, 'b1 blocked by combined baklawa qty');
  if (!blocked.ok) {
    assertEqual(blocked.reason, 'insufficient_stock', 'insufficient_stock reason');
    assertEqual(blocked.errorMessage.includes('بقلاوة'), true, 'names deficient component');
  }

  // On branch b2, add box and scale quantity to 2 (must not be clamped to product.stock === 0)
  const added = addQuickItemToCart({
    cart: emptyCart,
    products: [baklawa, basbousa],
    input: boxInput,
    branchId: 'b2',
  });
  assertEqual(added.ok, true, 'added composite box on b2');
  if (!added.ok) return;
  assertEqual(added.service, false, 'composite is stocked BOM, not service');
  assertMoney(added.line.product.cost, 297.5, 'composite COGS = 0.5*440 + 0.5*155');
  assertEqual(added.line.bomComponents?.length ?? 0, 2, '2 BOM components saved');

  const key = getCartItemLineKey(added.line);
  const plusOne = updateCartLineQuantity(added.cart, key, 1);
  assertMoney(plusOne[0]?.quantity ?? 0, 2, 'composite line scales via +1');
  const backToOne = setCartLineExactQuantity(plusOne, key, 1);
  assertMoney(backToOne[0]?.quantity ?? 0, 1, 'composite line sets exact qty');
  const scaledTwo = setCartLineExactQuantity(backToOne, key, 2);
  assertMoney(scaledTwo[0]?.quantity ?? 0, 2, 'composite line scaled to 2');

  const invoice = buildCompletedInvoice({
    existingInvoices: [],
    items: scaledTwo,
    branchName: 'فرع 2',
    branchId: 'b2',
    taxNumber: '1',
    cashierName: 'كاشير',
    orderType: 'takeaway',
    paymentMethod: 'cash',
    taxRatePercent: 0,
  });
  assertEqual(hasUnknownOrderCost(invoice), false, 'all BOM components have real cost');
  assertMoney(getOrderCOGS(invoice), 595, '2× 297.5 COGS');

  const commit = commitOrderStockDeduction({
    products: [baklawa, basbousa],
    order: invoice,
    branchId: 'b2',
    transactionKey: 'bom-box-b2-1',
  });
  assertEqual(commit.ok, true, 'commit composite order ok');
  const b2Baklawa = commit.nextProducts.find((p) => p.id === 'swt-3');
  const b2Basbousa = commit.nextProducts.find((p) => p.id === 'swt-1');
  assertMoney(b2Baklawa?.branchStocks?.b2.stock ?? -1, 9, 'b2 baklawa 10 - 1.0');
  assertMoney(b2Basbousa?.branchStocks?.b2.stock ?? -1, 11, 'b2 basbousa 12 - 1.0');

  const refund = restoreStockFromRefund({
    products: commit.nextProducts,
    items: invoice.items,
    branchId: 'b2',
    restockToInventory: true,
    refundTransactionKey: 'bom-box-b2-refund-1',
  });
  assertEqual(refund.ok, true, 'refund composite order ok');
  assertMoney(
    refund.nextProducts.find((p) => p.id === 'swt-3')?.branchStocks?.b2.stock ?? -1,
    10,
    'b2 baklawa restored to 10'
  );
  assertMoney(
    refund.nextProducts.find((p) => p.id === 'swt-1')?.branchStocks?.b2.stock ?? -1,
    12,
    'b2 basbousa restored to 12'
  );
});

test('partialCostEstimated deducts party candle kit while keeping unknown-cost warning true on custom cake delivery', () => {
  resetCommittedTransactionLog();
  const candles: Product = wire({
    id: 'swt-13',
    sku: 'SWT-PARTY-CANDLES',
    nameAr: 'باكدج احتفال التورتة',
    nameEg: 'باكدج احتفال التورتة',
    unit: 'باكدج حفلة كامل',
    price: 45,
    cost: 16,
    stock: 20,
  });
  const added = addQuickItemToCart({
    cart: emptyCart,
    products: [candles],
    input: {
      nameAr: 'تحصيل متبقي تسليم تورتة (CAKE-901)',
      price: 995,
      unit: 'تسليم نهائي للعميل',
      partialCostEstimated: true,
      components: [{ productId: 'swt-13', quantity: 1, label: 'شموع شرار ذهبية' }],
    },
    branchId: 'b1',
  });
  assertEqual(added.ok, true, 'cake delivery with candle kit added');
  if (!added.ok) return;

  const invoice = buildCompletedInvoice({
    existingInvoices: [],
    items: added.cart,
    branchName: 'فرع 1',
    branchId: 'b1',
    taxNumber: '1',
    cashierName: 'كاشير',
    orderType: 'takeaway',
    paymentMethod: 'cash',
    taxRatePercent: 0,
  });
  assertEqual(hasUnknownOrderCost(invoice), true, 'custom cake still marked estimated cost');
  assertMoney(getOrderCOGS(invoice), 16, 'candle kit COGS tracked');

  const commit = commitOrderStockDeduction({
    products: [candles],
    order: invoice,
    branchId: 'b1',
    transactionKey: 'cake-candle-1',
  });
  assertEqual(commit.ok, true, 'commit cake delivery ok');
  assertMoney(commit.nextProducts[0].stock, 19, 'candle kit 20 - 1');
});

suite.run();
