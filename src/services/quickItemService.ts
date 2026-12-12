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
import { roundQuantity } from '../utils/money';
import type { CartItem, Product, QuickItemErrorReason, QuickItemInput } from '../types';

export type QuickCartResult =
  | { ok: true; cart: CartItem[]; line: CartItem; service: boolean }
  | { ok: false; errorMessage: string; reason: QuickItemErrorReason };

const fail = (reason: QuickItemErrorReason, errorMessage: string): QuickCartResult => ({
  ok: false,
  reason,
  errorMessage,
});

const qtyInCart = (cart: readonly CartItem[], productId: string): number =>
  roundQuantity(
    cart
      .filter((item) => !item.isService && item.product.id === productId)
      .reduce((sum, item) => sum + item.quantity, 0)
  );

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
  const nextCart = addItemToCart(cart, lineProduct, quantity, {
    appliedUnitPrice: source.unitPrice,
    notes,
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
          item.appliedUnitPrice === source.unitPrice
      ) ?? nextCart[nextCart.length - 1];

  return { ok: true, cart: nextCart, line, service: false };
}
