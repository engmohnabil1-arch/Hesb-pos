/**
 * Quick-sale line builder (audit H-09).
 *
 * Pure and framework-free so it can be regression-tested without React. It replaces the old
 * `handleAddQuickItemToCart` that fabricated a product with `stock: 999` and `cost: 0`, added it
 * straight to the cart and therefore bypassed availability, branch deduction and real COGS.
 *
 * Two shapes only (see src/types/QuickItem.ts):
 *  - `input.source` present → a real catalog product is sold. Stock is checked against the selling
 *    branch, the line goes through `addItemToCart` (same line keys/merging as normal sales) and the
 *    product keeps its real `cost`, so the invoice/COGS/ledger stay truthful.
 *  - `input.source` absent → an explicit service/manufactured line: `trackStock: false`,
 *    `isService: true`, `costEstimated: true`, never counted as stocked goods.
 */
import { addItemToCart } from './posService';
import { getAvailableStockForBranch } from './inventoryService';
import { addMoney, multiplyMoney, roundMoney, roundQuantity } from '../utils/money';
import type {
  CartItem,
  CartItemBomComponent,
  Product,
  QuickItemComponentSource,
  QuickItemErrorReason,
  QuickItemInput,
} from '../types';

export type QuickCartResult =
  | { ok: true; cart: CartItem[]; line: CartItem; service: boolean }
  | { ok: false; errorMessage: string; reason: QuickItemErrorReason };

const fail = (reason: QuickItemErrorReason, errorMessage: string): QuickCartResult => ({
  ok: false,
  reason,
  errorMessage,
});

const qtyInCart = (cart: readonly CartItem[], productId: string): number => {
  let total = 0;
  for (const item of cart) {
    const qty = Math.max(0, item.quantity || 0);
    if (!item.isService && item.product.id === productId) {
      total += qty;
    }
    if (item.bomComponents && item.bomComponents.length > 0 && qty > 0) {
      for (const comp of item.bomComponents) {
        if (comp.productId === productId) {
          total += Math.max(0, comp.quantity || 0) * qty;
        }
      }
    }
  }
  return roundQuantity(total);
};

function composeNotes(input: QuickItemInput): string | undefined {
  const parts: string[] = [];
  if (input.notes?.trim()) parts.push(input.notes.trim());
  const source = input.source;
  if (source?.serialNumber?.trim() && !input.nameAr.includes(source.serialNumber.trim())) {
    parts.push(`سيريال: ${source.serialNumber.trim()}`);
  }
  if (source?.warrantyMonths && source.warrantyMonths > 0 && !input.notes?.includes('ضمان')) {
    parts.push(`ضمان: ${source.warrantyMonths} شهر`);
  }
  return parts.length > 0 ? parts.join(' — ') : undefined;
}

function buildServiceLine(input: QuickItemInput): CartItem {
  const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const product: Product = {
    id: `svc-${suffix}`,
    sku: `SVC-${suffix.toUpperCase()}`,
    barcode: '',
    nameAr: input.nameAr.trim(),
    nameEg: input.nameAr.trim(),
    nameEn: input.nameAr.trim(),
    category: 'services',
    price: input.price,
    // No invented cost: the line is flagged as service/estimated so margin reports can exclude it.
    cost: 0,
    costEstimated: true,
    costSource: 'service_line',
    stock: 0,
    trackStock: false,
    unit: input.unit?.trim() || 'خدمة',
    imageUrl: '',
    lowStockThreshold: 0,
  };
  return {
    product,
    quantity: 1,
    appliedUnitPrice: input.price,
    notes: composeNotes(input),
    isService: true,
  };
}

function buildCompositeBomCartResult(params: {
  cart: readonly CartItem[];
  products: readonly Product[];
  input: QuickItemInput;
  components: readonly QuickItemComponentSource[];
  branchId?: string;
}): QuickCartResult {
  const { cart, products, input, components, branchId } = params;

  const aggregated = new Map<
    string,
    { product: Product; quantity: number; label?: string }
  >();

  for (const rawComp of components) {
    const prod = products.find((candidate) => candidate.id === rawComp.productId);
    if (!prod) {
      return fail(
        'unknown_product',
        `أحد مكونات العرض غير موجود في الكتالوج (${rawComp.productId}). لم يُضف السطر.`
      );
    }
    const compQty = roundQuantity(rawComp.quantity);
    if (!(compQty > 0)) {
      return fail(
        'invalid_quantity',
        `كمية المكوّن "${prod.nameEg || prod.nameAr}" يجب أن تكون أكبر من صفر.`
      );
    }
    const prev = aggregated.get(prod.id);
    aggregated.set(prod.id, {
      product: prod,
      quantity: roundQuantity((prev?.quantity ?? 0) + compQty),
      label: prev?.label || rawComp.label,
    });
  }

  let compositeCost = 0;
  let anyEstimatedCost = Boolean(input.partialCostEstimated);
  const bomComponents: CartItemBomComponent[] = [];

  for (const { product: prod, quantity: neededQty, label } of aggregated.values()) {
    if (prod.trackStock !== false) {
      const available = getAvailableStockForBranch(prod, branchId);
      const already = qtyInCart(cart, prod.id);
      if (roundQuantity(already + neededQty) > available + 0.0001) {
        const where = branchId ? 'في هذا الفرع' : 'في المخزن';
        return fail(
          'insufficient_stock',
          `الرصيد المتاح ${where} للمكوّن "${prod.nameEg || prod.nameAr}" هو ${available} فقط ولا يكفي لطلب ${roundQuantity(already + neededQty)}.`
        );
      }
    }
    const compUnitCost = Math.max(0, Number(prod.cost) || 0);
    if (prod.costEstimated || compUnitCost <= 0) {
      anyEstimatedCost = true;
    }
    compositeCost = addMoney(compositeCost, multiplyMoney(compUnitCost, neededQty));
    bomComponents.push({
      productId: prod.id,
      quantity: neededQty,
      unitCost: roundMoney(compUnitCost),
      ...(label ? { label } : {}),
    });
  }

  const stableSig = bomComponents
    .map((c) => `${c.productId.replace(/[^a-zA-Z0-9_-]/g, '')}:${c.quantity}`)
    .sort()
    .join('_')
    .slice(0, 48);
  const compositeProduct: Product = {
    id: `cmp-${stableSig}`,
    sku: `CMP-${stableSig.toUpperCase()}`,
    barcode: '',
    nameAr: input.nameAr.trim(),
    nameEg: input.nameAr.trim(),
    nameEn: input.nameAr.trim(),
    category: 'cold_signature',
    price: input.price,
    cost: roundMoney(compositeCost),
    ...(anyEstimatedCost ? { costEstimated: true, costSource: 'service_line' as const } : {}),
    stock: 0,
    trackStock: false,
    unit: input.unit?.trim() || 'مكوّن مجمّع',
    imageUrl: '',
    lowStockThreshold: 0,
  };

  const notes = composeNotes(input);
  const nextCart = addItemToCart(cart, compositeProduct, 1, {
    appliedUnitPrice: input.price,
    notes,
    bomComponents,
    skipStockCap: true,
  });

  const line =
    [...nextCart]
      .reverse()
      .find(
        (item) =>
          item.product.id === compositeProduct.id &&
          item.notes === notes &&
          item.appliedUnitPrice === input.price
      ) ?? nextCart[nextCart.length - 1];

  return { ok: true, cart: nextCart, line, service: false };
}

export function addQuickItemToCart(params: {
  cart: readonly CartItem[];
  products: readonly Product[];
  input: QuickItemInput;
  branchId?: string;
}): QuickCartResult {
  const { cart, products, input, branchId } = params;

  if (!input.nameAr || !input.nameAr.trim()) {
    return fail('invalid_name', 'اسم السطر مطلوب.');
  }
  if (!Number.isFinite(input.price) || input.price < 0) {
    return fail('invalid_price', 'سعر السطر غير صالح.');
  }

  if (Array.isArray(input.components) && input.components.length > 0) {
    return buildCompositeBomCartResult({
      cart,
      products,
      input,
      components: input.components,
      branchId,
    });
  }

  const source = input.source;
  if (!source) {
    const line = buildServiceLine(input);
    return { ok: true, cart: [...cart, line], line, service: true };
  }

  const product = products.find((candidate) => candidate.id === source.productId);
  if (!product) {
    return fail(
      'unknown_product',
      `الصنف المصدر غير موجود في الكتالوج (${source.productId}). لم تُضف أي سطر.`
    );
  }

  const quantity = roundQuantity(source.quantity);
  if (!(quantity > 0)) {
    return fail('invalid_quantity', 'الكمية المطلوبة يجب أن تكون أكبر من صفر.');
  }
  if (!Number.isFinite(source.unitPrice) || source.unitPrice < 0) {
    return fail('invalid_price', 'سعر وحدة المخزون غير صالح.');
  }

  const available = getAvailableStockForBranch(product, branchId);
  const already = qtyInCart(cart, product.id);
  if (roundQuantity(already + quantity) > available + 0.0001) {
    const where = branchId ? 'في هذا الفرع' : 'في المخزن';
    return fail(
      'insufficient_stock',
      `الرصيد المتاح ${where} للصنف "${product.nameEg}" هو ${available} فقط ولا يكفي لطلب ${quantity}.`
    );
  }

  const lineProduct: Product = { ...product, nameAr: input.nameAr.trim() };
  const notes = composeNotes(input);
  const serialNumber = source.serialNumber?.trim() || undefined;
  const nextCart = addItemToCart(cart, lineProduct, quantity, {
    appliedUnitPrice: source.unitPrice,
    notes,
    serialNumber,
    // Availability was checked above against the selling branch, not against `product.stock`.
    skipStockCap: true,
  });

  // addItemToCart is silent on rejection (stock gate). Compare what actually landed so the POS can
  // report a failure instead of pretending the line was added.
  const after = qtyInCart(nextCart, product.id);
  if (roundQuantity(after - already) + 0.0001 < quantity) {
    return fail(
      'insufficient_stock',
      `تعذر إضافة "${product.nameEg}" للسلة رغم توفّر رصيد الفرع (${available}). راجع وحدة البيع وسعر الوحدة.`
    );
  }

  const line =
    [...nextCart]
      .reverse()
      .find(
        (item) =>
          !item.isService &&
          item.product.id === product.id &&
          item.notes === notes &&
          item.serialNumber === serialNumber &&
          item.appliedUnitPrice === source.unitPrice
      ) ?? nextCart[nextCart.length - 1];

  return { ok: true, cart: nextCart, line, service: false };
}
