import { CartItem } from '../types/Invoice';
import { BOMRecipe, Product } from '../types/Product';
import { roundQuantity } from '../utils/money';

export interface StockCommitResult {
  ok: boolean;
  alreadyCommitted: boolean;
  nextProducts: Product[];
  previousSnapshot: Product[];
  errorMessage?: string;
}

export interface StockDeltaLine {
  productId: string;
  quantityDelta: number;
}

const committedSaleTransactions = new Set<string>();

export function cloneInventorySnapshot(products: readonly Product[]): Product[] {
  return products.map((product) => ({ ...product }));
}

export function rollbackStockSnapshot(previousSnapshot: readonly Product[]): Product[] {
  return cloneInventorySnapshot(previousSnapshot);
}

export function resetCommittedTransactionLog(): void {
  committedSaleTransactions.clear();
}

export function hasCommittedTransaction(transactionKey: string): boolean {
  return committedSaleTransactions.has(transactionKey);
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

export function validateOrderStockAvailability(params: {
  products: readonly Product[];
  items: readonly CartItem[];
  existingOrder?: { items: readonly CartItem[] } | null;
  recipes?: readonly BOMRecipe[];
}): { ok: boolean; errorMessage?: string } {
  const nextQtyMap = aggregateOrderQuantities(params.items, params.products, params.recipes);
  const oldQtyMap = params.existingOrder
    ? aggregateOrderQuantities(params.existingOrder.items, params.products, params.recipes)
    : new Map<string, number>();

  for (const product of params.products) {
    const requestedQty = nextQtyMap.get(product.id) ?? 0;
    const previouslyDeductedQty = oldQtyMap.get(product.id) ?? 0;
    const netDeduction = roundQuantity(requestedQty - previouslyDeductedQty);

    if (netDeduction > 0 && product.stock + 0.0001 < netDeduction) {
      return {
        ok: false,
        errorMessage: `الرصيد المتاح للصنف "${product.nameEg}" هو ${product.stock} فقط ولا يكفي لخصم ${netDeduction}.`,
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
}): StockCommitResult {
  const previousSnapshot = cloneInventorySnapshot(params.products);
  const txKey =
    params.transactionKey ||
    (params.existingOrder
      ? `edit:${params.order.orderNumber}:${params.order.items.length}`
      : `sale:${params.order.orderNumber}`);

  if (!params.existingOrder && committedSaleTransactions.has(txKey)) {
    return {
      ok: true,
      alreadyCommitted: true,
      nextProducts: previousSnapshot,
      previousSnapshot,
    };
  }

  const availability = validateOrderStockAvailability({
    products: params.products,
    items: params.order.items,
    existingOrder: params.existingOrder,
    recipes: params.recipes,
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

    const nextProducts = params.products.map((product) => {
      const requestedQty = nextQtyMap.get(product.id) ?? 0;
      const previouslyDeductedQty = oldQtyMap.get(product.id) ?? 0;
      const netDeduction = roundQuantity(requestedQty - previouslyDeductedQty);

      if (netDeduction === 0) {
        return product;
      }

      const nextStock = Math.max(0, roundQuantity(product.stock - netDeduction));
      return {
        ...product,
        stock: nextStock,
      };
    });

    if (!params.existingOrder) {
      committedSaleTransactions.add(txKey);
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
      errorMessage: error instanceof Error ? error.message : 'فشل تحديث رصيد المخزون',
    };
  }
}

export function applyCartItemsDeduction(
  products: readonly Product[],
  items: readonly CartItem[],
  transactionKey?: string,
  recipes?: readonly BOMRecipe[]
): StockCommitResult {
  return commitOrderStockDeduction({
    products,
    order: {
      orderNumber: transactionKey || `batch-${Date.now()}`,
      items,
    },
    transactionKey,
    recipes,
  });
}

export function restoreStockFromRefund(params: {
  products: readonly Product[];
  items: readonly CartItem[];
  restockToInventory: boolean;
  refundTransactionKey?: string;
  recipes?: readonly BOMRecipe[];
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

  if (params.refundTransactionKey && committedSaleTransactions.has(params.refundTransactionKey)) {
    return {
      ok: true,
      alreadyCommitted: true,
      nextProducts: previousSnapshot,
      previousSnapshot,
    };
  }

  try {
    const qtyToRestore = aggregateOrderQuantities(params.items, params.products, params.recipes);
    const nextProducts = params.products.map((product) => {
      const restoreQty = qtyToRestore.get(product.id) ?? 0;
      if (restoreQty <= 0) return product;
      return {
        ...product,
        stock: roundQuantity(product.stock + restoreQty),
      };
    });

    if (params.refundTransactionKey) {
      committedSaleTransactions.add(params.refundTransactionKey);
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
      const delta = deltaByProductId.get(product.id) ?? 0;
      if (delta < 0 && product.stock + 0.0001 < Math.abs(delta)) {
        return {
          ok: false,
          alreadyCommitted: false,
          nextProducts: rollbackStockSnapshot(previousSnapshot),
          previousSnapshot,
          errorMessage: `الرصيد المتاح للصنف البديل "${product.nameEg}" هو ${product.stock} فقط ولا يكفي للاستبدال.`,
        };
      }
    }

    const nextProducts = params.products.map((product) => {
      const delta = deltaByProductId.get(product.id) ?? 0;
      if (delta === 0) return product;
      return {
        ...product,
        stock: Math.max(0, roundQuantity(product.stock + delta)),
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
  quantityToDeduct: number
): Product[] {
  if (quantityToDeduct <= 0) return [...products];
  return products.map((product) =>
    product.id === productId
      ? { ...product, stock: Math.max(0, roundQuantity(product.stock - quantityToDeduct)) }
      : product
  );
}

export function setAbsoluteProductStock(
  products: readonly Product[],
  productId: string,
  nextStock: number
): Product[] {
  const safeStock = Math.max(0, roundQuantity(nextStock));
  return products.map((product) =>
    product.id === productId ? { ...product, stock: safeStock } : product
  );
}

export function applyPurchaseReceiptStock(
  products: readonly Product[],
  receivedLines: readonly { productId: string; quantity: number; unitCost?: number; expiryDate?: string }[]
): Product[] {
  const aggMap = new Map<
    string,
    { quantity: number; totalCostValue: number; pricedQty: number; expiryDate?: string }
  >();
  for (const line of receivedLines) {
    if (line.quantity <= 0) continue;
    const prev = aggMap.get(line.productId) || { quantity: 0, totalCostValue: 0, pricedQty: 0 };
    const safeQty = roundQuantity(line.quantity);
    const hasValidCost = typeof line.unitCost === 'number' && Number.isFinite(line.unitCost) && line.unitCost > 0;
    const cleanExpiry =
      typeof line.expiryDate === 'string' && line.expiryDate.trim().length > 0
        ? line.expiryDate.trim()
        : prev.expiryDate;
    aggMap.set(line.productId, {
      quantity: roundQuantity(prev.quantity + safeQty),
      totalCostValue: prev.totalCostValue + (hasValidCost ? safeQty * (line.unitCost as number) : 0),
      pricedQty: prev.pricedQty + (hasValidCost ? safeQty : 0),
      expiryDate: cleanExpiry,
    });
  }
  return products.map((product) => {
    const matched = aggMap.get(product.id);
    if (!matched || matched.quantity <= 0) return product;

    const existingStock = Math.max(0, product.stock);
    const nextStock = roundQuantity(existingStock + matched.quantity);

    let nextCost = product.cost;
    if (matched.pricedQty > 0 && nextStock > 0) {
      const incomingAvgCost = matched.totalCostValue / matched.pricedQty;
      const totalStockAfterPriced = existingStock + matched.quantity;
      const totalVal = existingStock * Math.max(0, product.cost) + matched.quantity * incomingAvgCost;
      nextCost = Math.round((totalVal / totalStockAfterPriced) * 100) / 100;
    }

    return {
      ...product,
      stock: nextStock,
      cost: nextCost,
      ...(matched.expiryDate ? { expiryDate: matched.expiryDate } : {}),
    };
  });
}

export function applyStocktakeAdjustments(
  products: readonly Product[],
  physicalCountsByProductId: Record<string, number>
): Product[] {
  return products.map((product) => {
    const physicalCount = physicalCountsByProductId[product.id];
    if (typeof physicalCount !== 'number' || !Number.isFinite(physicalCount)) {
      return product;
    }
    return {
      ...product,
      stock: Math.max(0, roundQuantity(physicalCount)),
    };
  });
}

export function applyPurchaseReturnStock(
  products: readonly Product[],
  params: { productId?: string; quantity?: number; returnTotalValue: number }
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
    return {
      ...product,
      stock: nextStock,
      cost: nextCost,
    };
  });
}
