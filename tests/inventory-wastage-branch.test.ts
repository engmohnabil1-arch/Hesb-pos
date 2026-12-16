/**
 * Inventory wastage branch-scope regressions (audit H-02).
 *
 * The InventoryView waste path used to compute the new stock from the company-level
 * `product.stock` figure and write it back branch-blind, and its audit entry was classified
 * as a stocktake adjustment with isWaste:false — so Reports never counted it as waste.
 * Waste must be measured/deducted on the same branch slot as a sale (deductProductStock),
 * and classified 'waste_item'/isWaste:true like the POS waste path.
 * Run with: bun tests/inventory-wastage-branch.test.ts
 */
import { readFileSync } from 'node:fs';
import { createSuite } from './support';
import {
  deductProductStock,
  getAvailableStockForBranch,
} from '../src/services/inventoryService';
import type { Product } from '../src/types';

const suite = createSuite('inventory wastage branch scope (audit H-02)');
const { test, assertEqual } = suite;

const branchedProduct = (): Product =>
  ({
    id: 'p1',
    nameAr: 'بن',
    nameEg: 'beans',
    price: 100,
    cost: 40,
    stock: 40, // last traded branch figure (b2) — must never be the b1 waste base
    unit: 'كجم',
    category: 'beans',
    branchStocks: {
      b1: { stock: 5, avgCost: 40, lowStockThreshold: 1, updatedAtIso: '2026-01-01T00:00:00.000Z' },
      b2: { stock: 40, avgCost: 40, lowStockThreshold: 1, updatedAtIso: '2026-01-01T00:00:00.000Z' },
    },
  } as unknown as Product);

test('waste in b1 is measured on b1 and leaves b2 untouched', () => {
  const products = [branchedProduct()];
  assertEqual(getAvailableStockForBranch(products[0], 'b1'), 5, 'b1 availability reads the b1 slot');
  const next = deductProductStock(products, 'p1', 2, 'b1');
  assertEqual(next[0].branchStocks?.b1.stock, 3, 'b1: 5 - 2 wasted');
  assertEqual(next[0].branchStocks?.b2.stock, 40, 'b2 untouched by a b1 waste deduction');
});

test('waste never goes negative and a missing branch entry reads zero', () => {
  const products = [branchedProduct()];
  const over = deductProductStock(products, 'p1', 99, 'b1');
  assertEqual(over[0].branchStocks?.b1.stock, 0, 'branch stock clamps at zero');
  assertEqual(getAvailableStockForBranch(products[0], 'b3'), 0, 'branch-tracked product with no b3 entry reads zero');
});

test('InventoryView waste path is branch-scoped and classified as waste (source guard)', () => {
  const hook = readFileSync(new URL('../src/components/inventory/useInventoryWastage.ts', import.meta.url), 'utf8');
  assertEqual(hook.includes('subtractMoney(targetProd.stock'), false, 'no company-level stock subtraction remains');
  assertEqual(hook.includes('getAvailableStockForBranch(targetProd, activeBranchId)'), true, 'availability read is branch-scoped');
  assertEqual(hook.includes('onRecordWasteStock(targetProd, wasteQty)'), true, 'waste deducts via the shared branch path');
  assertEqual(hook.includes("actionType: 'waste_item'"), true, 'audit entry classified as waste_item');
  assertEqual(hook.includes('isWaste: true'), true, 'audit entry flagged isWaste');
  assertEqual(hook.includes("actionType: 'stocktake_adjustment'"), false, 'no longer misclassified as stocktake');
});

test('InventoryView and App wire the shared waste handler (source guard)', () => {
  const view = readFileSync(new URL('../src/components/InventoryView.tsx', import.meta.url), 'utf8');
  assertEqual(view.includes('activeBranchId: currentBranch.id'), true, 'hook receives the active branch');
  assertEqual(view.includes('onRecordWasteStock'), true, 'view declares and forwards the waste handler');
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assertEqual(app.includes('onRecordWasteStock={handleRecordWasteStock}'), true, 'App passes the shared POS waste handler to InventoryView');
});

suite.run();
