import { CartItem } from '../types/Invoice';
import {
  BOMRecipe,
  BranchStockSnapshot,
  InventoryBatchLot,
  Product,
  StockMovement,
} from '../types/Product';
import { roundQuantity } from '../utils/money';
import {
  DEFAULT_STOCK_SLOT,
  isSlotLedgerConsistent,
  mergeStockLedgerRecords,
  readSlotStock,
  trimStockMovements,
} from '../shared/stockLedgerMerge';

/** A stock change a commit actually applied, replayable onto a newer product list. */
export interface CommittedStockMovement {
  productId: string;
  slot: string;
  delta: number;
  txKey: string;
  atMs: number;
}

export interface StockCommitResult {
  ok: boolean;
  alreadyCommitted: boolean;
  nextProducts: Product[];
  previousSnapshot: Product[];
  errorMessage?: string;
  /**
   * What this commit changed, per product. Callers that hold React state should apply these to the
   * LATEST products with `applyStockMovementsToLatest` instead of replacing state with
   * `nextProducts`, which was computed from whatever snapshot the handler captured.
   */
  movements?: CommittedStockMovement[];
}

export interface StockDeltaLine {
  productId: string;
  quantityDelta: number;
}

const committedSaleTransactions = new Set<string>();

// ── Durable idempotency ─────────────────────────────────────────────────────────────────────────
// The key set used to live only in memory, so a refresh or crash between "stock deducted" and
// "order saved" let a retry deduct a second time. Keys are now mirrored into a store that survives
// reloads (localStorage in the browser) and re-read lazily after every reload.
const COMMITTED_TX_STORAGE_KEY = 'hesba_committed_tx_v1';
const COMMITTED_TX_MAX_KEYS = 2000;

export interface CommittedTxStore {
  read(): string[];
  write(keys: string[]): void;
}

function createDefaultCommittedTxStore(): CommittedTxStore {
  let processFallback: string[] = [];
  return {
    read() {
      try {
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem(COMMITTED_TX_STORAGE_KEY);
          if (!raw) return [];
          const parsed: unknown = JSON.parse(raw);
          return Array.isArray(parsed)
            ? parsed.filter((key): key is string => typeof key === 'string')
            : [];
        }
      } catch {
        /* unreadable storage: fall through to the process copy */
      }
      return [...processFallback];
    },
    write(keys) {
      processFallback = [...keys];
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(COMMITTED_TX_STORAGE_KEY, JSON.stringify(keys));
        }
      } catch {
        /* quota/private mode: the in-memory set still guards this session */
      }
    },
  };
}

let committedTxStore: CommittedTxStore = createDefaultCommittedTxStore();
let committedKeysHydrated = false;

/** Lets a host (or a test) back the idempotency keys with its own durable storage. */
export function setCommittedTransactionStore(store: CommittedTxStore): void {
  committedTxStore = store;
  committedKeysHydrated = false;
}

function ensureCommittedKeysHydrated(): void {
  if (committedKeysHydrated) return;
  committedKeysHydrated = true;
  for (const key of committedTxStore.read()) committedSaleTransactions.add(key);
}

function rememberCommittedTransaction(transactionKey: string): void {
  ensureCommittedKeysHydrated();
  if (committedSaleTransactions.has(transactionKey)) return;
  committedSaleTransactions.add(transactionKey);
  committedTxStore.write([...committedSaleTransactions].slice(-COMMITTED_TX_MAX_KEYS));
}

/**
 * Releases a key whose sale never reached the ledger (an order number handed back for reuse must
 * not be mistaken for an already-processed sale).
 */
export function forgetCommittedTransaction(transactionKey: string): void {
  ensureCommittedKeysHydrated();
  if (!committedSaleTransactions.delete(transactionKey)) return;
  committedTxStore.write([...committedSaleTransactions].slice(-COMMITTED_TX_MAX_KEYS));
}

function cloneBranchStocks(
  branchStocks?: Record<string, BranchStockSnapshot>
): Record<string, BranchStockSnapshot> | undefined {
  if (!branchStocks) return undefined;
  const copy: Record<string, BranchStockSnapshot> = {};
  for (const [k, v] of Object.entries(branchStocks)) {
    if (v) copy[k] = { ...v };
  }
  return copy;
}

function cloneBatches(batches?: InventoryBatchLot[]): InventoryBatchLot[] | undefined {
  if (!batches) return undefined;
  return batches.map((b) => ({ ...b }));
}

export function cloneInventorySnapshot(products: readonly Product[]): Product[] {
  return products.map((product) => {
    const clonedBranchStocks = cloneBranchStocks(product.branchStocks);
    const clonedBatches = cloneBatches(product.batches);
    const copy: Product = { ...product };
    if (clonedBranchStocks) {
      copy.branchStocks = clonedBranchStocks;
    }
    if (clonedBatches) {
      copy.batches = clonedBatches;
    }
    return copy;
  });
}

export function rollbackStockSnapshot(previousSnapshot: readonly Product[]): Product[] {
  return cloneInventorySnapshot(previousSnapshot);
}

/** Full reset: memory AND the durable copy (test isolation). */
export function resetCommittedTransactionLog(): void {
  committedSaleTransactions.clear();
  committedTxStore.write([]);
  committedKeysHydrated = true;
}

/** Simulates a page reload: memory is lost, the durable copy is kept and re-read on next use. */
export function simulateMemoryOnlyReset(): void {
  committedSaleTransactions.clear();
  committedKeysHydrated = false;
}

export function hasCommittedTransaction(transactionKey: string): boolean {
  ensureCommittedKeysHydrated();
  return committedSaleTransactions.has(transactionKey);
}

/**
 * Resolves a product's stock & cost for a specific branch while staying backward-compatible
 * with single-branch products that don't yet have `branchStocks` populated.
 */
export function getProductBranchStock(
  product: Product,
  branchId?: string
): BranchStockSnapshot {
  if (branchId && product.branchStocks && product.branchStocks[branchId]) {
    return { ...product.branchStocks[branchId] };
  }
  // If branchStocks already exists for other branches, this uninitialized branch starts at 0
  if (branchId && product.branchStocks && Object.keys(product.branchStocks).length > 0) {
    return {
      stock: 0,
      avgCost: product.cost,
      lowStockThreshold: product.lowStockThreshold,
    };
  }
  return {
    stock: product.stock,
    avgCost: product.cost,
    lowStockThreshold: product.lowStockThreshold,
  };
}

/**
 * Syncs top-level `stock` and `cost` into `branchStocks[previousBranchId]`
 * and projects `branchStocks[nextBranchId]` to top-level `stock` and `cost`.
 */
export function switchActiveBranchProducts(params: {
  products: readonly Product[];
  previousBranchId: string;
  nextBranchId: string;
}): Product[] {
  const { products, previousBranchId, nextBranchId } = params;
  if (!previousBranchId || !nextBranchId || previousBranchId === nextBranchId) {
    return cloneInventorySnapshot(products);
  }
  const nowIso = new Date().toISOString();
  return products.map((product) => {
    const existingMap = cloneBranchStocks(product.branchStocks) || {};
    existingMap[previousBranchId] = {
      stock: Math.max(0, roundQuantity(product.stock)),
      avgCost: Math.max(0, Math.round((product.cost || 0) * 100) / 100),
      lowStockThreshold: product.lowStockThreshold,
      updatedAtIso: nowIso,
    };

    const targetSnapshot: BranchStockSnapshot = existingMap[nextBranchId] || {
      stock: 0,
      avgCost: product.cost,
      lowStockThreshold: product.lowStockThreshold,
      updatedAtIso: nowIso,
    };
    existingMap[nextBranchId] = targetSnapshot;

    return {
      ...product,
      stock: targetSnapshot.stock,
      cost: targetSnapshot.avgCost,
      branchStocks: existingMap,
      batches: cloneBatches(product.batches),
    };
  });
}

function updateProductBranchEntry(
  product: Product,
  branchId: string | undefined,
  nextStock: number,
  nextCost: number
): Product {
  const safeStock = Math.max(0, roundQuantity(nextStock));
  const safeCost = Math.max(0, Math.round(nextCost * 100) / 100);
  const nextBranchStocks = cloneBranchStocks(product.branchStocks) || {};
  if (branchId) {
    nextBranchStocks[branchId] = {
      stock: safeStock,
      avgCost: safeCost,
      lowStockThreshold: product.lowStockThreshold,
      updatedAtIso: new Date().toISOString(),
    };
  }
  if (branchId) {
    return {
      ...product,
      stock: safeStock,
      cost: safeCost,
      branchStocks: nextBranchStocks,
    };
  }

  // ACCOUNTING (audit H-04): a movement with no branch used to overwrite the product-level
  // `stock` with ONE branch's figure and, worse, wrote that branch's cost as the product cost —
  // money silently moved between branches. Without a branch the position can only be the sum of
  // every branch, so derive it instead of trusting a caller that forgot the branch.
  const branchEntries = Object.values(nextBranchStocks);
  if (branchEntries.length > 0) {
    const summedStock = branchEntries.reduce(
      (sum, entry) => sum + Math.max(0, Number(entry?.stock) || 0),
      0
    );
    const costedEntries = branchEntries.filter(
      (entry) => (Number(entry?.stock) || 0) > 0 && Number(entry?.avgCost) >= 0
    );
    const costedQty = costedEntries.reduce((sum, entry) => sum + (Number(entry?.stock) || 0), 0);
    const weightedCost =
      costedQty > 0
        ? costedEntries.reduce(
            (sum, entry) => sum + (Number(entry?.stock) || 0) * (Number(entry?.avgCost) || 0),
            0
          ) / costedQty
        : Number(product.cost) || 0;
    return {
      ...product,
      stock: roundQuantity(summedStock),
      cost: Math.round(weightedCost * 100) / 100,
      branchStocks: nextBranchStocks,
    };
  }

  return {
    ...product,
    stock: safeStock,
    cost: safeCost,
  };
}

/**
 * Consumes batches using FEFO (First Expired, First Out), falling back to FIFO by receivedAtIso.
 */
function consumeBatchesFefo(
  batches: readonly InventoryBatchLot[] | undefined,
  quantityToDeduct: number,
  branchId?: string
): {
  nextBatches: InventoryBatchLot[] | undefined;
  consumedLots: Array<{ batchNumber: string; qty: number; unitCost: number; expiryDate?: string }>;
} {
  if (!batches || batches.length === 0 || quantityToDeduct <= 0) {
    return { nextBatches: batches ? cloneBatches(batches as InventoryBatchLot[]) : undefined, consumedLots: [] };
  }

  const candidateIndices: number[] = [];
  batches.forEach((b, idx) => {
    if (b.remainingQty > 0 && (!branchId || !b.branchId || b.branchId === branchId)) {
      candidateIndices.push(idx);
    }
  });

  if (candidateIndices.length === 0) {
    return { nextBatches: cloneBatches(batches as InventoryBatchLot[]), consumedLots: [] };
  }

  candidateIndices.sort((idxA, idxB) => {
    const a = batches[idxA];
    const b = batches[idxB];
    if (a.expiryDate && b.expiryDate && a.expiryDate !== b.expiryDate) {
      return a.expiryDate.localeCompare(b.expiryDate);
    }
    if (a.expiryDate && !b.expiryDate) return -1;
    if (!a.expiryDate && b.expiryDate) return 1;
    return a.receivedAtIso.localeCompare(b.receivedAtIso);
  });

  const nextBatches = cloneBatches(batches as InventoryBatchLot[]) || [];
  let remainingToDeduct = roundQuantity(quantityToDeduct);
  const consumedLots: Array<{ batchNumber: string; qty: number; unitCost: number; expiryDate?: string }> = [];

  for (const idx of candidateIndices) {
    if (remainingToDeduct <= 0) break;
    const lot = nextBatches[idx];
    const take = Math.min(lot.remainingQty, remainingToDeduct);
    if (take > 0) {
      lot.remainingQty = Math.max(0, roundQuantity(lot.remainingQty - take));
      remainingToDeduct = Math.max(0, roundQuantity(remainingToDeduct - take));
      consumedLots.push({
        batchNumber: lot.batchNumber,
        qty: roundQuantity(take),
        unitCost: lot.unitCost,
        expiryDate: lot.expiryDate,
      });
    }
  }

  return { nextBatches, consumedLots };
}

function restoreBatches(
  batches: readonly InventoryBatchLot[] | undefined,
  quantityToRestore: number,
  branchId?: string
): InventoryBatchLot[] | undefined {
  if (!batches || batches.length === 0 || quantityToRestore <= 0) {
    return batches ? cloneBatches(batches as InventoryBatchLot[]) : undefined;
  }
  const nextBatches = cloneBatches(batches as InventoryBatchLot[]) || [];
  const candidates = nextBatches
    .map((b, idx) => ({ b, idx }))
    .filter(({ b }) => !branchId || !b.branchId || b.branchId === branchId)
    .sort((a, b) => b.b.receivedAtIso.localeCompare(a.b.receivedAtIso));

  let left = roundQuantity(quantityToRestore);
  for (const { idx } of candidates) {
    if (left <= 0) break;
    const lot = nextBatches[idx];
    const room = Math.max(0, roundQuantity(lot.receivedQty - lot.remainingQty));
    if (room > 0) {
      const addBack = Math.min(room, left);
      lot.remainingQty = roundQuantity(lot.remainingQty + addBack);
      left = Math.max(0, roundQuantity(left - addBack));
    }
  }
  if (left > 0 && candidates.length > 0) {
    nextBatches[candidates[0].idx].remainingQty = roundQuantity(
      nextBatches[candidates[0].idx].remainingQty + left
    );
  }
  return nextBatches;
}

function resolveBomUnitConversionFactor(ingredientUnit: string, rawProductUnit: string): number {
  const ing = String(ingredientUnit || '').trim().toLowerCase();
  const raw = String(rawProductUnit || '').trim().toLowerCase();

  const isGram = (u: string) => u === 'جرام' || u === 'جم' || u === 'g' || u === 'gm' || u === 'gram';
  const isKg = (u: string) => u.includes('كيلو') || u.includes('كجم') || u === 'kg' || u === 'kilo';
  if (isGram(ing) && isKg(raw)) return 0.001;
  if (isKg(ing) && isGram(raw)) return 1000;

  const isMl = (u: string) => u === 'مل' || u === 'مللي' || u === 'ml';
  const isLiter = (u: string) => u.includes('لتر') || u === 'l' || u === 'ltr' || u === 'liter';
  if (isMl(ing) && isLiter(raw)) return 0.001;
  if (isLiter(ing) && isMl(raw)) return 1000;

  return 1;
}

export function aggregateOrderQuantities(
  items: readonly CartItem[],
  products?: readonly Product[],
  recipes?: readonly BOMRecipe[]
): Map<string, number> {
  const quantitiesByProductId = new Map<string, number>();
  for (const cartItem of items) {
    const productId = cartItem.product.id;
    const itemQty = Math.max(0, cartItem.quantity);
    const current = quantitiesByProductId.get(productId) ?? 0;
    quantitiesByProductId.set(productId, roundQuantity(current + itemQty));

    if (cartItem.bomComponents && cartItem.bomComponents.length > 0 && itemQty > 0) {
      for (const comp of cartItem.bomComponents) {
        const compQty = roundQuantity(Math.max(0, comp.quantity) * itemQty);
        if (compQty > 0 && comp.productId) {
          const prevComp = quantitiesByProductId.get(comp.productId) ?? 0;
          quantitiesByProductId.set(comp.productId, roundQuantity(prevComp + compQty));
        }
      }
    }

    if (recipes && recipes.length > 0 && products && products.length > 0 && itemQty > 0) {
      const itemNameLower = (cartItem.product.nameEg || cartItem.product.nameAr || '')
        .trim()
        .toLowerCase();
      const matchedRecipe = recipes.find(
        (r) =>
          (r.productId && r.productId === productId) ||
          (itemNameLower && r.productName.trim().toLowerCase() === itemNameLower)
      );
      if (matchedRecipe) {
        for (const ingredient of matchedRecipe.ingredients) {
          const ingNameLower = (ingredient.name || '').trim().toLowerCase();
          const rawProduct = ingredient.inventoryProductId
            ? products.find((p) => p.id === ingredient.inventoryProductId)
            : products.find(
                (p) =>
                  p.id !== productId &&
                  ((p.nameEg || '').trim().toLowerCase() === ingNameLower ||
                    (p.nameAr || '').trim().toLowerCase() === ingNameLower)
              );
          if (rawProduct && rawProduct.id !== productId) {
            const factor = resolveBomUnitConversionFactor(ingredient.unit, rawProduct.unit);
            const rawDeduction = roundQuantity(Math.max(0, ingredient.amount) * factor * itemQty);
            if (rawDeduction > 0) {
              const prevRaw = quantitiesByProductId.get(rawProduct.id) ?? 0;
              quantitiesByProductId.set(rawProduct.id, roundQuantity(prevRaw + rawDeduction));
            }
          }
        }
      }
    }
  }
  return quantitiesByProductId;
}

// ACCOUNTING (audit H-07): every availability read (sale precheck, B2B, waste) must agree on which
// stock it measures. A product that already has per-branch entries is branch-tracked, so a missing
// entry means "no stock in this branch" — not "fall back to another branch's figure". Only a product
// with no branch map at all (legacy single-stock data) falls back to the company-level `stock`.
export function getAvailableStockForBranch(product: Product, branchId?: string): number {
  if (branchId) {
    const branchEntry = product.branchStocks?.[branchId];
    if (branchEntry) return Math.max(0, Number(branchEntry.stock) || 0);
    if (product.branchStocks && Object.keys(product.branchStocks).length > 0) return 0;
  }
  return Math.max(0, Number(product.stock) || 0);
}

export function validateOrderStockAvailability(params: {
  products: readonly Product[];
  items: readonly CartItem[];
  existingOrder?: { items: readonly CartItem[] } | null;
  recipes?: readonly BOMRecipe[];
  branchId?: string;
}): { ok: boolean; errorMessage?: string } {
  const nextQtyMap = aggregateOrderQuantities(params.items, params.products, params.recipes);
  const oldQtyMap = params.existingOrder
    ? aggregateOrderQuantities(params.existingOrder.items, params.products, params.recipes)
    : new Map<string, number>();

  for (const product of params.products) {
    if (product.trackStock === false) continue;
    const requestedQty = nextQtyMap.get(product.id) ?? 0;
    const previouslyDeductedQty = oldQtyMap.get(product.id) ?? 0;
    const netDeduction = roundQuantity(requestedQty - previouslyDeductedQty);
    const availableStock = getAvailableStockForBranch(product, params.branchId);

    if (netDeduction > 0 && availableStock + 0.0001 < netDeduction) {
      return {
        ok: false,
        errorMessage: `الرصيد المتاح للصنف "${product.nameEg}" هو ${availableStock} فقط ولا يكفي لخصم ${netDeduction}.`,
      };
    }
  }

  return { ok: true };
}

export function commitOrderStockDeduction(params: {
  products: readonly Product[];
  order: { orderNumber: string; items: readonly CartItem[] };
  existingOrder?: { orderNumber: string; items: readonly CartItem[] } | null;
  transactionKey?: string;
  recipes?: readonly BOMRecipe[];
  branchId?: string;
}): StockCommitResult {
  const previousSnapshot = cloneInventorySnapshot(params.products);
  const txKey =
    params.transactionKey ||
    (params.existingOrder
      ? `edit:${params.order.orderNumber}:${params.order.items.length}`
      : `sale:${params.order.orderNumber}`);

  if (!params.existingOrder && hasCommittedTransaction(txKey)) {
    return {
      ok: true,
      alreadyCommitted: true,
      nextProducts: previousSnapshot,
      previousSnapshot,
      movements: [],
    };
  }

  const availability = validateOrderStockAvailability({
    products: params.products,
    items: params.order.items,
    existingOrder: params.existingOrder,
    recipes: params.recipes,
    branchId: params.branchId,
  });
  if (!availability.ok) {
    return {
      ok: false,
      alreadyCommitted: false,
      nextProducts: rollbackStockSnapshot(previousSnapshot),
      previousSnapshot,
      errorMessage: availability.errorMessage,
    };
  }

  try {
    const nextQtyMap = aggregateOrderQuantities(params.order.items, params.products, params.recipes);
    const oldQtyMap = params.existingOrder
      ? aggregateOrderQuantities(params.existingOrder.items, params.products, params.recipes)
      : new Map<string, number>();

    const collectSerialsByProduct = (items: readonly CartItem[]) => {
      const map = new Map<string, Set<string>>();
      for (const item of items) {
        if (item.isService || !item.serialNumber?.trim()) continue;
        const sn = item.serialNumber.trim();
        const set = map.get(item.product.id) ?? new Set<string>();
        set.add(sn);
        map.set(item.product.id, set);
      }
      return map;
    };
    const nextSerialsByProduct = collectSerialsByProduct(params.order.items);
    const oldSerialsByProduct = params.existingOrder
      ? collectSerialsByProduct(params.existingOrder.items)
      : new Map<string, Set<string>>();

    const nowMs = Date.now();
    const slot = stockSlotOf(params.branchId);
    const movements: CommittedStockMovement[] = [];
    const nextProducts = params.products.map((product) => {
      const consumedSerials = nextSerialsByProduct.get(product.id);
      const releasedSerials = oldSerialsByProduct.get(product.id);
      let nextSerialNumbers = product.serialNumbers;
      let serialsChanged = false;
      if (Array.isArray(product.serialNumbers) && (consumedSerials || releasedSerials)) {
        const list = [...product.serialNumbers];
        if (releasedSerials) {
          for (const sn of releasedSerials) {
            if (!consumedSerials?.has(sn) && !list.includes(sn)) {
              list.push(sn);
              serialsChanged = true;
            }
          }
        }
        if (consumedSerials) {
          const filtered = list.filter((sn) => !consumedSerials.has(sn));
          if (filtered.length !== list.length) {
            serialsChanged = true;
          }
          nextSerialNumbers = filtered;
        } else {
          nextSerialNumbers = list;
        }
      }

      if (product.trackStock === false) {
        return serialsChanged ? { ...product, serialNumbers: nextSerialNumbers } : product;
      }

      const requestedQty = nextQtyMap.get(product.id) ?? 0;
      const previouslyDeductedQty = oldQtyMap.get(product.id) ?? 0;
      const netDeduction = roundQuantity(requestedQty - previouslyDeductedQty);

      if (netDeduction === 0) {
        return serialsChanged ? { ...product, serialNumbers: nextSerialNumbers } : product;
      }

      const branchEntry = params.branchId ? product.branchStocks?.[params.branchId] : undefined;
      const currentBranchStock = branchEntry ? branchEntry.stock : product.stock;
      const currentBranchCost = branchEntry ? branchEntry.avgCost : product.cost;
      const nextStock = Math.max(0, roundQuantity(currentBranchStock - netDeduction));
      let nextBatches = product.batches;
      if (netDeduction > 0) {
        nextBatches = consumeBatchesFefo(product.batches, netDeduction, params.branchId).nextBatches;
      } else if (netDeduction < 0) {
        nextBatches = restoreBatches(product.batches, Math.abs(netDeduction), params.branchId);
      }

      const updated: Product = {
        ...updateProductBranchEntry(product, params.branchId, nextStock, currentBranchCost),
        ...(nextBatches ? { batches: nextBatches } : {}),
        ...(serialsChanged ? { serialNumbers: nextSerialNumbers } : {}),
      };
      const applied = roundQuantity(readSlotStock(updated, slot) - readSlotStock(product, slot));
      if (applied !== 0) {
        movements.push({ productId: product.id, slot, delta: applied, txKey, atMs: nowMs });
      }
      return withStockMovement(product, updated, slot, txKey, nowMs);
    });

    if (!params.existingOrder) {
      rememberCommittedTransaction(txKey);
    }

    return {
      ok: true,
      alreadyCommitted: false,
      nextProducts,
      previousSnapshot,
      movements,
    };
  } catch (error) {
    return {
      ok: false,
      alreadyCommitted: false,
      nextProducts: rollbackStockSnapshot(previousSnapshot),
      previousSnapshot,
      errorMessage: error instanceof Error ? error.message : 'فشل تحديث رصيد المخزون',
    };
  }
}

export function applyCartItemsDeduction(
  products: readonly Product[],
  items: readonly CartItem[],
  transactionKey?: string,
  recipes?: readonly BOMRecipe[],
  branchId?: string
): StockCommitResult {
  return commitOrderStockDeduction({
    products,
    order: {
      orderNumber: transactionKey || `batch-${Date.now()}`,
      items,
    },
    transactionKey,
    recipes,
    branchId,
  });
}

export function restoreStockFromRefund(params: {
  products: readonly Product[];
  items: readonly CartItem[];
  restockToInventory: boolean;
  refundTransactionKey?: string;
  recipes?: readonly BOMRecipe[];
  branchId?: string;
}): StockCommitResult {
  const previousSnapshot = cloneInventorySnapshot(params.products);
  if (!params.restockToInventory) {
    return {
      ok: true,
      alreadyCommitted: false,
      nextProducts: previousSnapshot,
      previousSnapshot,
    };
  }

  if (params.refundTransactionKey && hasCommittedTransaction(params.refundTransactionKey)) {
    return {
      ok: true,
      alreadyCommitted: true,
      nextProducts: previousSnapshot,
      previousSnapshot,
    };
  }

  try {
    const restoredSerialsByProduct = new Map<string, string[]>();
    for (const item of params.items) {
      if (item.isService || !item.serialNumber?.trim()) continue;
      const sn = item.serialNumber.trim();
      const list = restoredSerialsByProduct.get(item.product.id) ?? [];
      if (!list.includes(sn)) list.push(sn);
      restoredSerialsByProduct.set(item.product.id, list);
    }
    const qtyToRestore = aggregateOrderQuantities(params.items, params.products, params.recipes);
    const nextProducts = params.products.map((product) => {
      const returnedSerials = restoredSerialsByProduct.get(product.id);
      let nextSerialNumbers = product.serialNumbers;
      let serialsRestored = false;
      if (returnedSerials && returnedSerials.length > 0 && Array.isArray(product.serialNumbers)) {
        const merged = [...product.serialNumbers];
        for (const sn of returnedSerials) {
          if (!merged.includes(sn)) {
            merged.push(sn);
            serialsRestored = true;
          }
        }
        nextSerialNumbers = merged;
      }

      if (product.trackStock === false) {
        return serialsRestored ? { ...product, serialNumbers: nextSerialNumbers } : product;
      }

      const restoreQty = qtyToRestore.get(product.id) ?? 0;
      if (restoreQty <= 0) {
        return serialsRestored ? { ...product, serialNumbers: nextSerialNumbers } : product;
      }
      // ACCOUNTING (audit H-05): the refund used to be added to the PRODUCT total, so returning a
      // Cairo invoice grew Alexandria's availability. It now goes back to the branch that sold it.
      const branchEntry = params.branchId ? product.branchStocks?.[params.branchId] : undefined;
      const baseStock = branchEntry ? Number(branchEntry.stock) || 0 : product.stock;
      const nextStock = roundQuantity(baseStock + restoreQty);
      const nextBatches = restoreBatches(product.batches, restoreQty, params.branchId);
      const updated = updateProductBranchEntry(
        product,
        params.branchId,
        nextStock,
        branchEntry ? Number(branchEntry.avgCost) || product.cost : product.cost
      );
      return {
        ...updated,
        ...(nextBatches ? { batches: nextBatches } : {}),
        ...(serialsRestored ? { serialNumbers: nextSerialNumbers } : {}),
      };
    });

    if (params.refundTransactionKey) {
      rememberCommittedTransaction(params.refundTransactionKey);
    }

    return {
      ok: true,
      alreadyCommitted: false,
      nextProducts,
      previousSnapshot,
    };
  } catch (error) {
    return {
      ok: false,
      alreadyCommitted: false,
      nextProducts: rollbackStockSnapshot(previousSnapshot),
      previousSnapshot,
      errorMessage: error instanceof Error ? error.message : 'فشل استرداد المخزون',
    };
  }
}

export function applyExchangeInventoryDelta(params: {
  products: readonly Product[];
  returnedLines: { product: Product; quantity: number }[];
  restockReturned: boolean;
  replacementProduct?: Product | null;
  replacementQty?: number;
  branchId?: string;
}): StockCommitResult {
  const previousSnapshot = cloneInventorySnapshot(params.products);
  try {
    const deltaByProductId = new Map<string, number>();

    if (params.restockReturned) {
      for (const returnedLine of params.returnedLines) {
        if (returnedLine.quantity <= 0) continue;
        const currentDelta = deltaByProductId.get(returnedLine.product.id) ?? 0;
        deltaByProductId.set(
          returnedLine.product.id,
          roundQuantity(currentDelta + returnedLine.quantity)
        );
      }
    }

    if (params.replacementProduct && (params.replacementQty ?? 0) > 0) {
      const currentDelta = deltaByProductId.get(params.replacementProduct.id) ?? 0;
      deltaByProductId.set(
        params.replacementProduct.id,
        roundQuantity(currentDelta - (params.replacementQty ?? 0))
      );
    }

    for (const product of params.products) {
      if (product.trackStock === false) continue;
      const delta = deltaByProductId.get(product.id) ?? 0;
      if (delta >= 0) continue;
      const branchEntry = params.branchId ? product.branchStocks?.[params.branchId] : undefined;
      const availableStock = branchEntry ? Number(branchEntry.stock) || 0 : product.stock;
      if (availableStock + 0.0001 < Math.abs(delta)) {
        return {
          ok: false,
          alreadyCommitted: false,
          nextProducts: rollbackStockSnapshot(previousSnapshot),
          previousSnapshot,
          errorMessage: `الرصيد المتاح للصنف البديل "${product.nameEg}" هو ${availableStock} فقط ولا يكفي للاستبدال.`,
        };
      }
    }

    const nextProducts = params.products.map((product) => {
      const delta = deltaByProductId.get(product.id) ?? 0;
      if (delta === 0 || product.trackStock === false) return product;
      // ACCOUNTING (audit H-06): the exchange delta moved the product total while the availability
      // check read that same total — both sides are now measured on the branch that is trading.
      const branchEntry = params.branchId ? product.branchStocks?.[params.branchId] : undefined;
      const baseStock = branchEntry ? Number(branchEntry.stock) || 0 : product.stock;
      const nextStock = Math.max(0, roundQuantity(baseStock + delta));
      const nextBatches =
        delta < 0
          ? consumeBatchesFefo(product.batches, Math.abs(delta), params.branchId).nextBatches
          : restoreBatches(product.batches, delta, params.branchId);
      const updated = updateProductBranchEntry(product, params.branchId, nextStock, product.cost);
      return {
        ...updated,
        ...(nextBatches ? { batches: nextBatches } : {}),
      };
    });

    return {
      ok: true,
      alreadyCommitted: false,
      nextProducts,
      previousSnapshot,
    };
  } catch (error) {
    return {
      ok: false,
      alreadyCommitted: false,
      nextProducts: rollbackStockSnapshot(previousSnapshot),
      previousSnapshot,
      errorMessage: error instanceof Error ? error.message : 'فشل تحديث مخزون الاستبدال',
    };
  }
}

export function deductProductStock(
  products: readonly Product[],
  productId: string,
  quantityToDeduct: number,
  branchId?: string
): Product[] {
  if (quantityToDeduct <= 0) return [...products];
  return products.map((product) => {
    if (product.id !== productId || product.trackStock === false) return product;
    // ACCOUNTING (audit H-08): this used to subtract from `product.stock` (which can be the last
    // traded branch's figure) and then write the result into the *requested* branch — a sale/waste
    // in branch B was able to overwrite branch A's balance with B's number. Measure the same slot
    // the write targets.
    const nextStock = Math.max(
      0,
      roundQuantity(getAvailableStockForBranch(product, branchId) - quantityToDeduct)
    );
    const nextBatches = consumeBatchesFefo(product.batches, quantityToDeduct, branchId).nextBatches;
    const updated = updateProductBranchEntry(product, branchId, nextStock, product.cost);
    return {
      ...updated,
      ...(nextBatches ? { batches: nextBatches } : {}),
    };
  });
}

export function setAbsoluteProductStock(
  products: readonly Product[],
  productId: string,
  nextStock: number,
  branchId?: string
): Product[] {
  const safeStock = Math.max(0, roundQuantity(nextStock));
  return products.map((product) => {
    if (product.id !== productId) return product;
    return updateProductBranchEntry(product, branchId, safeStock, product.cost);
  });
}

export function applyPurchaseReceiptStock(
  products: readonly Product[],
  receivedLines: readonly {
    productId: string;
    quantity: number;
    unitCost?: number;
    expiryDate?: string;
    batchNumber?: string;
  }[],
  options?: {
    branchId?: string;
    branchName?: string;
    supplierName?: string;
    grnRef?: string;
  }
): Product[] {
  const branchId = options?.branchId || 'branch-main';
  const branchName = options?.branchName || 'الفرع الرئيسي';
  const aggMap = new Map<
    string,
    {
      quantity: number;
      totalCostValue: number;
      pricedQty: number;
      expiryDate?: string;
      lots: InventoryBatchLot[];
    }
  >();
  const nowIso = new Date().toISOString();

  receivedLines.forEach((line, idx) => {
    if (line.quantity <= 0) return;
    const prev = aggMap.get(line.productId) || {
      quantity: 0,
      totalCostValue: 0,
      pricedQty: 0,
      lots: [],
    };
    const safeQty = roundQuantity(line.quantity);
    const hasValidCost = typeof line.unitCost === 'number' && Number.isFinite(line.unitCost) && line.unitCost > 0;
    const cleanExpiry =
      typeof line.expiryDate === 'string' && line.expiryDate.trim().length > 0
        ? line.expiryDate.trim()
        : prev.expiryDate;

    const batchNo =
      (line.batchNumber || '').trim() ||
      `LOT-${nowIso.slice(2, 10).replace(/-/g, '')}-${String(idx + 1).padStart(2, '0')}`;

    const newLot: InventoryBatchLot = {
      id: `lot-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      batchNumber: batchNo,
      branchId,
      branchName,
      receivedQty: safeQty,
      remainingQty: safeQty,
      unitCost: hasValidCost ? (line.unitCost as number) : 0,
      receivedAtIso: nowIso,
      expiryDate: cleanExpiry,
      supplierName: options?.supplierName,
      grnRef: options?.grnRef,
    };

    aggMap.set(line.productId, {
      quantity: roundQuantity(prev.quantity + safeQty),
      totalCostValue: prev.totalCostValue + (hasValidCost ? safeQty * (line.unitCost as number) : 0),
      pricedQty: prev.pricedQty + (hasValidCost ? safeQty : 0),
      expiryDate: cleanExpiry,
      lots: [...prev.lots, newLot],
    });
  });

  return products.map((product) => {
    const matched = aggMap.get(product.id);
    if (!matched || matched.quantity <= 0) return product;

    // The receipt lands in ONE branch, so the moving average must be computed against that
    // branch's own stock/cost. Using the top-level `product.stock`/`product.cost` (which mirror
    // whichever branch is currently projected) mixed one branch's quantity with another
    // branch's valuation and produced a corrupted avgCost + inflated receiving stock.
    const receiptBranch = options?.branchId;
    const branchEntry =
      receiptBranch && product.branchStocks && product.branchStocks[receiptBranch]
        ? product.branchStocks[receiptBranch]
        : undefined;
    const existingStock = Math.max(
      0,
      roundQuantity(branchEntry ? Number(branchEntry.stock) || 0 : product.stock)
    );
    const existingCost = Math.max(0, branchEntry ? Number(branchEntry.avgCost) || 0 : product.cost);
    const nextStock = roundQuantity(existingStock + matched.quantity);

    let nextCost = existingCost;
    if (matched.pricedQty > 0 && nextStock > 0) {
      const incomingAvgCost = matched.totalCostValue / matched.pricedQty;
      const totalVal = existingStock * existingCost + matched.quantity * incomingAvgCost;
      nextCost = Math.round((totalVal / nextStock) * 100) / 100;
    }

    const hydratedLots = matched.lots.map((l) => ({
      ...l,
      unitCost: l.unitCost > 0 ? l.unitCost : nextCost,
    }));

    const existingBatches = Array.isArray(product.batches) ? product.batches : [];
    const updated = updateProductBranchEntry(
      product,
      receiptBranch,
      nextStock,
      nextCost
    );

    return {
      ...updated,
      ...(matched.expiryDate ? { expiryDate: matched.expiryDate } : {}),
      batches: [...existingBatches, ...hydratedLots],
    };
  });
}

/**
 * Atomic inter-branch stock transfer:
 * - Deducts quantity + FEFO batches from source branch
 * - Adds quantity + weighted average cost + preserved Batch/Lot records to target branch
 */
export function transferStockBetweenBranches(params: {
  products: readonly Product[];
  productId: string;
  sourceBranchId: string;
  sourceBranchName: string;
  targetBranchId: string;
  targetBranchName: string;
  quantity: number;
  activeBranchId?: string;
  isExternalCentralSupply?: boolean;
}): {
  ok: boolean;
  nextProducts: Product[];
  transferredUnitCost: number;
  errorMessage?: string;
} {
  const {
    products,
    productId,
    sourceBranchId,
    sourceBranchName,
    targetBranchId,
    targetBranchName,
    quantity,
    activeBranchId,
    isExternalCentralSupply = false,
  } = params;

  const safeQty = roundQuantity(Math.max(0, quantity));
  if (safeQty <= 0) {
    return { ok: false, nextProducts: cloneInventorySnapshot(products), transferredUnitCost: 0, errorMessage: 'الكمية المحولة يجب أن تكون أكبر من صفر.' };
  }
  if (!isExternalCentralSupply && sourceBranchId === targetBranchId) {
    return { ok: false, nextProducts: cloneInventorySnapshot(products), transferredUnitCost: 0, errorMessage: 'لا يمكن التحويل من نفس الفرع إلى نفسه.' };
  }

  const targetProd = products.find((p) => p.id === productId);
  if (!targetProd) {
    return { ok: false, nextProducts: cloneInventorySnapshot(products), transferredUnitCost: 0, errorMessage: 'الصنف غير موجود.' };
  }

  const srcSnap = getProductBranchStock(targetProd, sourceBranchId);
  if (!isExternalCentralSupply && srcSnap.stock + 0.0001 < safeQty) {
    return {
      ok: false,
      nextProducts: cloneInventorySnapshot(products),
      transferredUnitCost: 0,
      errorMessage: `الرصيد المتاح في (${sourceBranchName}) هو ${srcSnap.stock} ${targetProd.unit} فقط ولا يكفي لتحويل ${safeQty}.`,
    };
  }

  const nowIso = new Date().toISOString();
  let transferredUnitCost = srcSnap.avgCost || targetProd.cost;

  const nextProducts = products.map((product) => {
    if (product.id !== productId) return product;

    const branchMap = cloneBranchStocks(product.branchStocks) || {};
    let batches = cloneBatches(product.batches) || [];
    let consumedLots: Array<{ batchNumber: string; qty: number; unitCost: number; expiryDate?: string }> = [];

    if (!isExternalCentralSupply) {
      const nextSrcStock = Math.max(0, roundQuantity(srcSnap.stock - safeQty));
      branchMap[sourceBranchId] = {
        stock: nextSrcStock,
        avgCost: srcSnap.avgCost,
        lowStockThreshold: product.lowStockThreshold,
        updatedAtIso: nowIso,
      };
      const fefoRes = consumeBatchesFefo(batches, safeQty, sourceBranchId);
      batches = fefoRes.nextBatches || batches;
      consumedLots = fefoRes.consumedLots;
      if (consumedLots.length > 0) {
        const totalLotCost = consumedLots.reduce((s, l) => s + l.qty * l.unitCost, 0);
        const totalLotQty = consumedLots.reduce((s, l) => s + l.qty, 0);
        if (totalLotQty > 0 && totalLotCost > 0) {
          transferredUnitCost = Math.round((totalLotCost / totalLotQty) * 100) / 100;
        }
      }
    }

    if (targetBranchId && targetBranchId !== 'external_transit') {
      const dstSnap =
        branchMap[targetBranchId] ||
        getProductBranchStock(
          { ...product, branchStocks: branchMap },
          targetBranchId
        );
      const nextDstStock = roundQuantity(Math.max(0, dstSnap.stock) + safeQty);
      const nextDstAvgCost =
        nextDstStock > 0
          ? Math.round(
              ((Math.max(0, dstSnap.stock) * Math.max(0, dstSnap.avgCost) + safeQty * transferredUnitCost) /
                nextDstStock) *
                100
            ) / 100
          : transferredUnitCost;

      branchMap[targetBranchId] = {
        stock: nextDstStock,
        avgCost: nextDstAvgCost,
        lowStockThreshold: product.lowStockThreshold,
        updatedAtIso: nowIso,
      };

      const incomingLots: InventoryBatchLot[] =
        consumedLots.length > 0
          ? consumedLots.map((c, idx) => ({
              id: `lot-trf-${Date.now()}-${idx}`,
              batchNumber: `${c.batchNumber}-T`,
              branchId: targetBranchId,
              branchName: targetBranchName,
              receivedQty: c.qty,
              remainingQty: c.qty,
              unitCost: c.unitCost || transferredUnitCost,
              receivedAtIso: nowIso,
              expiryDate: c.expiryDate || product.expiryDate,
              grnRef: `تحويل من ${sourceBranchName}`,
            }))
          : [
              {
                id: `lot-trf-${Date.now()}`,
                batchNumber: `TRF-${nowIso.slice(2, 10).replace(/-/g, '')}`,
                branchId: targetBranchId,
                branchName: targetBranchName,
                receivedQty: safeQty,
                remainingQty: safeQty,
                unitCost: transferredUnitCost,
                receivedAtIso: nowIso,
                expiryDate: product.expiryDate,
                grnRef: isExternalCentralSupply ? 'المخزن المركزي' : `تحويل من ${sourceBranchName}`,
              },
            ];
      batches = [...batches, ...incomingLots];
    }

    const activeViewSnap =
      activeBranchId && branchMap[activeBranchId]
        ? branchMap[activeBranchId]
        : { stock: product.stock, avgCost: product.cost };

    return {
      ...product,
      stock: activeViewSnap.stock,
      cost: activeViewSnap.avgCost,
      branchStocks: branchMap,
      batches,
    };
  });

  return {
    ok: true,
    nextProducts,
    transferredUnitCost,
  };
}

export function addManualBatchLotToProduct(params: {
  products: readonly Product[];
  productId: string;
  branchId: string;
  branchName: string;
  batchNumber: string;
  quantity: number;
  unitCost: number;
  expiryDate?: string;
  supplierName?: string;
  activeBranchId?: string;
}): Product[] {
  const safeQty = roundQuantity(Math.max(0, params.quantity));
  if (safeQty <= 0) return cloneInventorySnapshot(params.products);
  const nowIso = new Date().toISOString();

  return params.products.map((product) => {
    if (product.id !== params.productId) return product;
    const branchMap = cloneBranchStocks(product.branchStocks) || {};
    const curBranch =
      branchMap[params.branchId] || getProductBranchStock(product, params.branchId);
    const nextQty = roundQuantity(curBranch.stock + safeQty);
    const nextAvgCost =
      nextQty > 0
        ? Math.round(
            ((curBranch.stock * curBranch.avgCost + safeQty * Math.max(0, params.unitCost)) /
              nextQty) *
              100
          ) / 100
        : params.unitCost;
    branchMap[params.branchId] = {
      stock: nextQty,
      avgCost: nextAvgCost,
      lowStockThreshold: product.lowStockThreshold,
      updatedAtIso: nowIso,
    };

    const newLot: InventoryBatchLot = {
      id: `lot-man-${Date.now()}`,
      batchNumber: params.batchNumber.trim() || `LOT-${nowIso.slice(2, 10).replace(/-/g, '')}`,
      branchId: params.branchId,
      branchName: params.branchName,
      receivedQty: safeQty,
      remainingQty: safeQty,
      unitCost: Math.max(0, params.unitCost),
      receivedAtIso: nowIso,
      expiryDate: params.expiryDate?.trim() || undefined,
      supplierName: params.supplierName?.trim() || 'إدخال مباشر',
    };

    const activeSnap =
      !params.activeBranchId || params.activeBranchId === params.branchId
        ? branchMap[params.branchId]
        : branchMap[params.activeBranchId] || { stock: product.stock, avgCost: product.cost };

    return {
      ...product,
      stock: activeSnap.stock,
      cost: activeSnap.avgCost,
      ...(params.expiryDate ? { expiryDate: params.expiryDate.trim() } : {}),
      branchStocks: branchMap,
      batches: [...(product.batches || []), newLot],
    };
  });
}

export function applyStocktakeAdjustments(
  products: readonly Product[],
  physicalCountsByProductId: Record<string, number>,
  branchId?: string
): Product[] {
  return products.map((product) => {
    const physicalCount = physicalCountsByProductId[product.id];
    if (typeof physicalCount !== 'number' || !Number.isFinite(physicalCount)) {
      return product;
    }
    return updateProductBranchEntry(product, branchId, physicalCount, product.cost);
  });
}

export function applyPurchaseReturnStock(
  products: readonly Product[],
  params: { productId?: string; quantity?: number; returnTotalValue: number; branchId?: string }
): Product[] {
  if (!params.productId || !params.quantity || params.quantity <= 0) {
    return [...products];
  }
  const safeReturnQty = roundQuantity(params.quantity);
  return products.map((product) => {
    if (product.id !== params.productId) return product;
    const existingStock = Math.max(0, product.stock);
    const nextStock = Math.max(0, roundQuantity(existingStock - safeReturnQty));
    let nextCost = product.cost;
    if (nextStock > 0 && params.returnTotalValue > 0 && existingStock > safeReturnQty) {
      const remainingValue = Math.max(0, existingStock * Math.max(0, product.cost) - params.returnTotalValue);
      nextCost = Math.round((remainingValue / nextStock) * 100) / 100;
    }
    const nextBatches = consumeBatchesFefo(product.batches, safeReturnQty, params.branchId).nextBatches;
    const updated = updateProductBranchEntry(product, params.branchId, nextStock, nextCost);
    return {
      ...updated,
      ...(nextBatches ? { batches: nextBatches } : {}),
    };
  });
}

// ── Stock movement ledger ───────────────────────────────────────────────────────────────────────
// The rules (base + movements, when a ledger is trusted, how two ledgers merge) live in
// src/shared/stockLedgerMerge.ts so the sync server runs exactly the same code.

export function stockSlotOf(branchId?: string): string {
  return branchId || DEFAULT_STOCK_SLOT;
}

function readSlotCost(product: Product, slot: string): number {
  if (slot === DEFAULT_STOCK_SLOT) return product.cost;
  const entry = product.branchStocks?.[slot];
  return entry ? entry.avgCost : product.cost;
}

function writeSlotStock(product: Product, slot: string, stock: number): Product {
  return updateProductBranchEntry(
    product,
    slot === DEFAULT_STOCK_SLOT ? undefined : slot,
    stock,
    readSlotCost(product, slot)
  );
}

/** Returns `after` with the stock change `before` -> `after` appended to the product's ledger. */
function withStockMovement(
  before: Product,
  after: Product,
  slot: string,
  txKey: string,
  atMs: number
): Product {
  const beforeStock = readSlotStock(before, slot);
  const applied = roundQuantity(readSlotStock(after, slot) - beforeStock);
  if (applied === 0) return after;

  const bases: Record<string, number> = { ...(before.stockBases ?? {}) };
  let movements = [...(before.stockMovements ?? [])];
  if (!isSlotLedgerConsistent(before, slot)) {
    // Something other than a sale rewrote the stock: re-anchor this slot's ledger here.
    movements = movements.filter((movement) => movement.slot !== slot);
    bases[slot] = roundQuantity(beforeStock);
  }
  movements.push({ txKey, slot, delta: applied, atMs });
  return { ...after, stockBases: bases, stockMovements: trimStockMovements(movements, bases) };
}

/**
 * Merges two versions of the SAME product by adding their stock movements instead of letting one
 * overwrite the other. Returns null when the ledgers cannot be reconciled safely; callers then
 * keep their existing newest-wins rule.
 */
export function mergeProductStockLedgers(winner: Product, other: Product): Product | null {
  return mergeStockLedgerRecords(winner, other);
}

/**
 * Applies the movements a commit produced to the LATEST products. This is the safe way to publish
 * a sale into React state: `setProducts(prev => applyStockMovementsToLatest(prev, commit.movements))`
 * adds this sale's deltas to whatever `prev` is now, rather than replacing it with a list that was
 * computed from the snapshot the handler captured. Replaying a movement that is already in a
 * product's ledger is a no-op, so applying the same commit twice cannot deduct twice.
 */
export function applyStockMovementsToLatest(
  latest: readonly Product[],
  movements: readonly CommittedStockMovement[] | undefined
): Product[] {
  if (!movements || movements.length === 0) return [...latest];

  const byProduct = new Map<string, CommittedStockMovement[]>();
  for (const movement of movements) {
    const list = byProduct.get(movement.productId);
    if (list) list.push(movement);
    else byProduct.set(movement.productId, [movement]);
  }

  return latest.map((product) => {
    const mine = byProduct.get(product.id);
    if (!mine) return product;

    let current = product;
    for (const movement of mine) {
      const alreadyApplied = (current.stockMovements ?? []).some(
        (known) => known.txKey === movement.txKey && known.slot === movement.slot
      );
      if (alreadyApplied) continue;

      const branchId = movement.slot === DEFAULT_STOCK_SLOT ? undefined : movement.slot;
      const nextStock = Math.max(0, roundQuantity(readSlotStock(current, movement.slot) + movement.delta));
      let nextBatches = current.batches;
      if (movement.delta < 0) {
        nextBatches = consumeBatchesFefo(current.batches, Math.abs(movement.delta), branchId).nextBatches;
      } else if (movement.delta > 0) {
        nextBatches = restoreBatches(current.batches, movement.delta, branchId);
      }
      const updated: Product = {
        ...writeSlotStock(current, movement.slot, nextStock),
        ...(nextBatches ? { batches: nextBatches } : {}),
      };
      current = withStockMovement(current, updated, movement.slot, movement.txKey, movement.atMs);
    }
    return current;
  });
}

/**
 * Reads back the stock movements of the commit that just produced `committedProducts` for an
 * order (sale key `sale:<n>` or edit key `edit:<n>:<ts>`). Only the newest commit is returned: the
 * ledger also holds that order's earlier edits, which must never be replayed.
 */
export function extractOrderStockMovements(
  committedProducts: readonly Product[],
  orderNumber: string
): CommittedStockMovement[] {
  const saleKey = `sale:${orderNumber}`;
  const editPrefix = `edit:${orderNumber}:`;
  const found: CommittedStockMovement[] = [];
  for (const product of committedProducts) {
    for (const movement of product.stockMovements ?? []) {
      if (movement.txKey === saleKey || movement.txKey.startsWith(editPrefix)) {
        found.push({
          productId: product.id,
          slot: movement.slot,
          delta: movement.delta,
          txKey: movement.txKey,
          atMs: movement.atMs,
        });
      }
    }
  }
  if (found.length === 0) return found;

  // An edit always follows the sale it edits, so rank edit keys above the sale key, then by time
  // (the edit key's own timestamp breaks a tie inside the same millisecond).
  const rank = (movement: CommittedStockMovement): [number, number, number] => {
    const isEdit = movement.txKey.startsWith(editPrefix);
    const suffix = isEdit ? Number(movement.txKey.slice(editPrefix.length)) : 0;
    return [isEdit ? 1 : 0, movement.atMs, Number.isFinite(suffix) ? suffix : 0];
  };
  const newest = found.reduce((best, movement) => {
    const a = rank(movement);
    const b = rank(best);
    for (let i = 0; i < 3; i += 1) {
      if (a[i] !== b[i]) return a[i] > b[i] ? movement : best;
    }
    return best;
  });
  return found.filter((movement) => movement.txKey === newest.txKey);
}
