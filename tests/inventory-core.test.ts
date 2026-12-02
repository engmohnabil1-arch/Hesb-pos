/**
 * Regression tests for inventory/stock mutation logic: deduction, idempotent
 * re-commits, order edits, refunds, exchanges, purchase receipts and stocktakes.
 *
 * Run with: bun run test
 */
import { createSuite } from './support';
import {
  aggregateOrderQuantities,
  applyExchangeInventoryDelta,
  applyPurchaseReceiptStock,
  applyStocktakeAdjustments,
  commitOrderStockDeduction,
  deductProductStock,
  resetCommittedTransactionLog,
  restoreStockFromRefund,
  setAbsoluteProductStock,
  validateOrderStockAvailability,
} from '../src/services/inventoryService';
import type { BOMRecipe, CartItem, Product } from '../src/types';

const suite = createSuite('inventory core');
const { test, assertEqual, assertMoney } = suite;

const product = (id: string, stock: number, cost = 10, nameEg = `صنف ${id}`): Product =>
  ({
    id,
    nameAr: nameEg,
    nameEg,
    price: 100,
    cost,
    stock,
    unit: 'قطعة',
    category: 'retail',
  } as unknown as Product);

const item = (cartProduct: Product, quantity: number): CartItem =>
  ({ product: cartProduct, quantity } as unknown as CartItem);

const stockOf = (products: Product[], id: string) => products.find((p) => p.id === id)?.stock;

// ---------------------------------------------------------------------------
// Aggregation & availability
// ---------------------------------------------------------------------------

test('repeated lines are merged and negative quantities ignored', () => {
  const a = product('a', 10);
  const b = product('b', 10);
  const merged = aggregateOrderQuantities([item(a, 2), item(a, 0.5), item(b, -3)]);
  assertMoney(merged.get('a') ?? 0, 2.5, 'merged a');
  assertMoney(merged.get('b') ?? 0, 0, 'negative clamped to 0');
});

test('availability check blocks a sale above the available stock', () => {
  const a = product('a', 5);
  const blocked = validateOrderStockAvailability({ products: [a], items: [item(a, 6)] });
  assertEqual(blocked.ok, false, 'ok');
  assertEqual((blocked.errorMessage ?? '').includes('الرصيد المتاح'), true, 'message');

  const allowed = validateOrderStockAvailability({ products: [a], items: [item(a, 5)] });
  assertEqual(allowed.ok, true, 'exact stock allowed');
});

test('availability check only counts the net deduction when editing an order', () => {
  const a = product('a', 3);
  const edited = validateOrderStockAvailability({
    products: [a],
    items: [item(a, 2)],
    existingOrder: { items: [item(a, 5)] },
  });
  assertEqual(edited.ok, true, 'reducing an order is always allowed');
});

// ---------------------------------------------------------------------------
// Committing a sale
// ---------------------------------------------------------------------------

test('committing a sale deducts stock once and replays as already committed', () => {
  resetCommittedTransactionLog();
  const a = product('a', 10);

  const first = commitOrderStockDeduction({ products: [a], order: { orderNumber: 'INV-1', items: [item(a, 3)] } });
  assertEqual(first.ok, true, 'ok');
  assertEqual(first.alreadyCommitted, false, 'first commit');
  assertMoney(stockOf(first.nextProducts, 'a') ?? 0, 7, 'stock after sale');

  const replay = commitOrderStockDeduction({ products: [a], order: { orderNumber: 'INV-1', items: [item(a, 3)] } });
  assertEqual(replay.alreadyCommitted, true, 'replay flag');
  assertMoney(stockOf(replay.nextProducts, 'a') ?? 0, 10, 'replay must not deduct again');
});

test('a sale blocked by stock returns the untouched snapshot', () => {
  resetCommittedTransactionLog();
  const a = product('a', 2);
  const result = commitOrderStockDeduction({ products: [a], order: { orderNumber: 'INV-2', items: [item(a, 5)] } });
  assertEqual(result.ok, false, 'ok');
  assertEqual(result.nextProducts, [{ ...a }], 'rollback snapshot');
  assertEqual((result.errorMessage ?? '').length > 0, true, 'error message present');
});

test('editing an order deducts only the difference', () => {
  resetCommittedTransactionLog();
  const a = product('a', 7);
  const edited = commitOrderStockDeduction({
    products: [a],
    order: { orderNumber: 'INV-3', items: [item(a, 4)] },
    existingOrder: { orderNumber: 'INV-3', items: [item(a, 2)] },
  });
  assertEqual(edited.ok, true, 'ok');
  assertMoney(stockOf(edited.nextProducts, 'a') ?? 0, 5, 'only 2 units removed');
});

// ---------------------------------------------------------------------------
// Refunds & exchanges
// ---------------------------------------------------------------------------

test('refund restores stock only when the goods come back to inventory', () => {
  resetCommittedTransactionLog();
  const a = product('a', 5);

  const noRestock = restoreStockFromRefund({
    products: [a],
    items: [item(a, 2)],
    restockToInventory: false,
  });
  assertMoney(stockOf(noRestock.nextProducts, 'a') ?? 0, 5, 'untouched without restock');

  const restocked = restoreStockFromRefund({
    products: [a],
    items: [item(a, 2)],
    restockToInventory: true,
    refundTransactionKey: 'refund-INV-9',
  });
  assertMoney(stockOf(restocked.nextProducts, 'a') ?? 0, 7, 'restored');

  const replay = restoreStockFromRefund({
    products: [a],
    items: [item(a, 2)],
    restockToInventory: true,
    refundTransactionKey: 'refund-INV-9',
  });
  assertEqual(replay.alreadyCommitted, true, 'replay flag');
  assertMoney(stockOf(replay.nextProducts, 'a') ?? 0, 5, 'replay must not double-restock');
});

test('exchange restocks the returned item and deducts the replacement', () => {
  resetCommittedTransactionLog();
  const returned = product('ret', 4);
  const replacement = product('rep', 3);

  const swapped = applyExchangeInventoryDelta({
    products: [returned, replacement],
    returnedLines: [{ product: returned, quantity: 1 }],
    restockReturned: true,
    replacementProduct: replacement,
    replacementQty: 1,
  });
  assertEqual(swapped.ok, true, 'ok');
  assertMoney(stockOf(swapped.nextProducts, 'ret') ?? 0, 5, 'returned restocked');
  assertMoney(stockOf(swapped.nextProducts, 'rep') ?? 0, 2, 'replacement deducted');
});

test('exchange fails when the replacement is short, and skips restock when unticked', () => {
  const returned = product('ret', 4);
  const empty = product('rep', 0, 10, 'البديل');

  const short = applyExchangeInventoryDelta({
    products: [returned, empty],
    returnedLines: [{ product: returned, quantity: 1 }],
    restockReturned: true,
    replacementProduct: empty,
    replacementQty: 1,
  });
  assertEqual(short.ok, false, 'ok');
  assertEqual((short.errorMessage ?? '').includes('البديل'), true, 'names the product');
  assertMoney(stockOf(short.nextProducts, 'ret') ?? 0, 4, 'rollback');

  const noRestock = applyExchangeInventoryDelta({
    products: [returned],
    returnedLines: [{ product: returned, quantity: 1 }],
    restockReturned: false,
  });
  assertMoney(stockOf(noRestock.nextProducts, 'ret') ?? 0, 4, 'returned item discarded');
});

// ---------------------------------------------------------------------------
// Receipts, stocktakes & direct adjustments
// ---------------------------------------------------------------------------

test('purchase receipt adds quantity and blends the cost into a moving average', () => {
  const a = product('a', 5, 10);
  const b = product('b', 5, 10);

  const next = applyPurchaseReceiptStock(
    [a, b],
    [
      { productId: 'a', quantity: 7, unitCost: 12.5 },
      { productId: 'b', quantity: 0, unitCost: 99 },
    ]
  );
  assertMoney(stockOf(next, 'a') ?? 0, 12, 'quantity added');
  // 5 units @ 10 + 7 units @ 12.5 = 137.5 over 12 units
  assertMoney(next.find((p) => p.id === 'a')?.cost ?? 0, 11.46, 'weighted average cost');
  assertMoney(stockOf(next, 'b') ?? 0, 5, 'zero-quantity line ignored');
  assertMoney(next.find((p) => p.id === 'b')?.cost ?? 0, 10, 'cost untouched');
});

test('stocktake sets absolute counts, clamps negatives and skips unknown ids', () => {
  const a = product('a', 5);
  const b = product('b', 5);

  const next = applyStocktakeAdjustments([a, b], { a: -3, ghost: 20 });
  assertMoney(stockOf(next, 'a') ?? 0, 0, 'negative count clamped');
  assertMoney(stockOf(next, 'b') ?? 0, 5, 'unlisted product untouched');

  const exact = applyStocktakeAdjustments([a], { a: 8 });
  assertMoney(stockOf(exact, 'a') ?? 0, 8, 'absolute count applied');
});

test('direct deduction and absolute set never produce negative stock', () => {
  const a = product('a', 3);
  assertMoney(stockOf(deductProductStock([a], 'a', 10), 'a') ?? 0, 0, 'deduction clamps');
  assertMoney(stockOf(deductProductStock([a], 'a', 0), 'a') ?? 0, 3, 'non-positive deduction is a no-op');
  assertMoney(stockOf(setAbsoluteProductStock([a], 'a', -8), 'a') ?? 0, 0, 'absolute set clamps');
  assertMoney(stockOf(setAbsoluteProductStock([a], 'a', 6), 'a') ?? 0, 6, 'absolute set applies');
});

test('BOM inventory deductions convert gram<->kg and ml<->liter bidirectionally', () => {
  resetCommittedTransactionLog();
  const drink = product('menu-latte', 50, 20, 'لاتيه');
  const coffeeBeansKg = { ...product('raw-beans', 10, 400, 'بن مختص'), unit: 'كيلو' } as Product;
  const syrupGrams = { ...product('raw-syrup', 2000, 0.5, 'كراميل'), unit: 'جرام' } as Product;
  const milkLiters = { ...product('raw-milk', 20, 40, 'لبن'), unit: 'لتر' } as Product;
  const sauceMl = { ...product('raw-sauce', 1500, 0.2, 'صوص'), unit: 'مل' } as Product;

  const recipes: BOMRecipe[] = [
    {
      id: 'rec-latte',
      productId: 'menu-latte',
      productName: 'لاتيه',
      category: 'espresso_drinks',
      sellingPrice: 80,
      totalCost: 20,
      profitMargin: 75,
      ingredients: [
        { name: 'بن مختص', inventoryProductId: 'raw-beans', amount: 250, unit: 'جرام', cost: 10 },
        { name: 'كراميل', inventoryProductId: 'raw-syrup', amount: 0.5, unit: 'كيلو', cost: 4 },
        { name: 'لبن', inventoryProductId: 'raw-milk', amount: 250, unit: 'مل', cost: 4 },
        { name: 'صوص', inventoryProductId: 'raw-sauce', amount: 0.25, unit: 'لتر', cost: 2 },
      ],
    },
  ];

  const aggregated = aggregateOrderQuantities(
    [item(drink, 2)],
    [drink, coffeeBeansKg, syrupGrams, milkLiters, sauceMl],
    recipes
  );
  assertMoney(aggregated.get('menu-latte') ?? 0, 2, 'finished dish qty');
  assertMoney(aggregated.get('raw-beans') ?? 0, 0.5, '500g -> 0.5 kg');
  assertMoney(aggregated.get('raw-syrup') ?? 0, 1000, '1kg -> 1000 g');
  assertMoney(aggregated.get('raw-milk') ?? 0, 0.5, '500ml -> 0.5 liter');
  assertMoney(aggregated.get('raw-sauce') ?? 0, 500, '0.5L -> 500 ml');
});

suite.run();
