import {
  CartItem,
  CartItemBomComponent,
  DeliveryAggregatorPlatform,
  DeliveryDetails,
  Invoice,
  OrderType,
  PaymentMethod,
  ReceiptSettings,
  ShiftSession,
  ShiftZReport,
  getCartItemLineKey,
  getCartItemUnitPrice,
} from '../types/Invoice';
import {
  BOMRecipe,
  BusinessActivityMode,
  CartItemSelectedModifier,
  Product,
  ProductVariant,
} from '../types/Product';
import { UserRole } from '../types/User';
import {
  addMoney,
  calculateCashChange,
  calculateCreditDue,
  calculateInvoiceTotals,
  calculateSplitPayment,
  multiplyMoney,
  roundMoney,
  roundQuantity,
  subtractMoney,
  sumMoney,
} from '../utils/money';
import {
  calculateShiftExpectedSummary,
  type ShiftExpectedSummary,
} from './shiftSummaryEngine';
import {
  commitOrderStockDeduction,
  rollbackStockSnapshot,
  validateOrderStockAvailability,
} from './inventoryService';
import {
  buildCompletedInvoice,
  getNextSequentialShiftNumber,
  releaseReservedInvoiceNumber,
} from './invoiceService';

export { calculateShiftExpectedSummary, type ShiftExpectedSummary };

const ACTIVE_SHIFT_SESSION_KEY = 'hisba_active_shift_session_v1';

export interface PosCartCalculationInput {
  cart: readonly CartItem[];
  discountPercent: number;
  redeemedCashbackEgp: number;
  taxRatePercent: number;
  taxPricingMode?: 'tax_inclusive' | 'tax_exclusive';
  serviceChargePercent?: number;
  enableServiceCharge?: boolean;
  serviceChargeTaxable?: boolean;
  deliveryTaxable?: boolean;
  orderType: OrderType;
  deliveryFee: number;
}

export interface AtomicSaleParams {
  isLicenseActivated: boolean;
  products: readonly Product[];
  existingInvoices: readonly Invoice[];
  editingOrderNumber?: string | null;
  cart: readonly CartItem[];
  branchName: string;
  branchId?: string;
  taxNumber: string;
  cashierName: string;
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  tableNumber?: string;
  guestCount?: number;
  customerName?: string;
  customerPhone?: string;
  deliveryDetails?: DeliveryDetails;
  discountPercent: number;
  cashbackDiscount: number;
  taxRatePercent: number;
  receiptSettings?: ReceiptSettings;
  cashTenderedRaw: string;
  splitCashRaw: string;
  creditPaidNowRaw: string;
  aggregatorPlatform?: DeliveryAggregatorPlatform;
  aggregatorOrderReference?: string;
  virtualBrandId?: string;
  userRole?: UserRole;
  maxDiscountPercent?: number;
  // OWNER DECISION (switchable caps): undefined = limit applies (historical behaviour).
  enforceMaxDiscount?: boolean;
  maxStoreCreditPercent?: number;
  enforceMaxStoreCredit?: boolean;
  /**
   * LOGIC (audit M-03): the cashier's "may give discounts" switch was only ever read by the UI.
   * `false` now blocks any discretionary discount coming from a cashier, whatever the ceiling.
   */
  allowDiscount?: boolean;
  allowSellBelowCost?: boolean;
  exchangeCreditOffset?: number;
  recipes?: readonly BOMRecipe[];
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
}

export interface AtomicSplitSaleParams {
  isLicenseActivated: boolean;
  products: readonly Product[];
  existingInvoices: readonly Invoice[];
  paidItems: readonly CartItem[];
  branchName: string;
  branchId?: string;
  taxNumber: string;
  cashierName: string;
  orderType: OrderType;
  paymentMethod: 'cash' | 'card' | 'instapay';
  tableNumber?: string;
  guestCount?: number;
  customerName?: string;
  customerPhone?: string;
  discountPercent: number;
  taxRatePercent: number;
  receiptSettings?: ReceiptSettings;
  paidAmount: number;
  changeAmount: number;
  recipes?: readonly BOMRecipe[];
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
  userRole?: UserRole;
  maxDiscountPercent?: number;
  enforceMaxDiscount?: boolean;
  allowDiscount?: boolean;
}

export interface AtomicSaleResult {
  ok: boolean;
  invoice?: Invoice;
  nextProducts?: Product[];
  errorMessage?: string;
  /** `true` when the refusal is only "another commit is already running in this tab". */
  busy?: boolean;
}

// Re-entrancy guard for the whole commit pipeline (invoice build -> stock deduction).
// It used to be a fixed 400ms wall-clock window; that blocked a legitimate second sale on a
// slow terminal while still letting a double-click through once 400ms elapsed, and it never
// guarded the split-bill path at all.
//
// It is only an in-tab guard. Two more layers cover the cases it cannot see: a second browser
// tab, and a retry after a reload. `claimFinalizedInvoiceId` below is the durable one — an
// invoice id is written to disk the moment it is presented for payment, and a second
// presentation of the same id is refused (audit M-13).
let isSaleCommitInProgress = false;

const FINALIZED_INVOICE_CLAIM_KEY = 'hisba_finalized_invoice_claims_v1';
const FINALIZED_INVOICE_CLAIM_RETENTION = 400;

// Exported so the caller can release a claim when the parent refused the order (stock rejection),
// otherwise a legitimately retried invoice would be blocked forever.
export function releaseFinalizedInvoiceIdClaim(invoiceId: string): void {
  const id = String(invoiceId || '').trim();
  if (!id) return;
  try {
    const raw = localStorage.getItem(FINALIZED_INVOICE_CLAIM_KEY);
    const list: string[] = Array.isArray(JSON.parse(raw || '[]')) ? JSON.parse(raw || '[]') : [];
    localStorage.setItem(
      FINALIZED_INVOICE_CLAIM_KEY,
      JSON.stringify(list.filter((entry) => entry !== id))
    );
  } catch (releaseErr) {
    console.error('تعذر إلغاء حجز رقم الفاتورة بعد رفض الاعتماد:', releaseErr);
  }
}

/**
 * Claims an invoice id as "already paid" on this device.
 *
 * @returns `true` the first time this id is seen (the caller may commit), `false` if it was
 *          already committed here — meaning this is a duplicate/submit-twice attempt.
 */
export function claimFinalizedInvoiceId(invoiceId: string): boolean {
  const id = String(invoiceId || '').trim();
  if (!id) return true;
  try {
    const raw = localStorage.getItem(FINALIZED_INVOICE_CLAIM_KEY);
    const list: string[] = Array.isArray(JSON.parse(raw || '[]')) ? JSON.parse(raw || '[]') : [];
    if (list.includes(id)) return false;
    const next = [id, ...list].slice(0, FINALIZED_INVOICE_CLAIM_RETENTION);
    localStorage.setItem(FINALIZED_INVOICE_CLAIM_KEY, JSON.stringify(next));
    return true;
  } catch {
    // Storage unavailable: fall back to the in-memory guard only rather than blocking sales.
    return true;
  }
}

/** Runs a sale commit exactly once at a time. Always releases the guard (finally). */
function runWithSaleCommitLock<T>(
  worker: () => T
): { ok: true; value: T } | { ok: false; reason: 'busy' } {
  if (isSaleCommitInProgress) return { ok: false, reason: 'busy' };
  isSaleCommitInProgress = true;
  try {
    return { ok: true, value: worker() };
  } finally {
    isSaleCommitInProgress = false;
  }
}

export function addItemToCart(
  currentCart: readonly CartItem[],
  product: Product,
  customQuantity: number = 1,
  options?: {
    variant?: ProductVariant;
    modifiers?: CartItemSelectedModifier[];
    businessType?: BusinessActivityMode;
    activeSalonStylist?: string;
    selectedSize?: string;
    selectedColor?: string;
    notes?: string;
    appliedUnitPrice?: number;
    serialNumber?: string;
    bomComponents?: CartItemBomComponent[];
    /**
     * Caller already validated availability against the SELLING BRANCH (quick-item sales do this in
     * quickItemService). Skip the company-level `product.stock` cap, which can reflect another
     * branch's figure and would otherwise reject a sale the branch can fulfil.
     */
    skipStockCap?: boolean;
  }
): CartItem[] {
  const safeQty = roundQuantity(customQuantity);
  // Service/manufactured lines (trackStock === false) have no inventory by design; everything else
  // keeps the existing stock gate. See src/types/QuickItem.ts for the two quick-sale shapes.
  const tracksStock = product.trackStock !== false;
  if (safeQty <= 0 || (tracksStock && !options?.skipStockCap && product.stock <= 0)) {
    return [...currentCart];
  }

  const chosenVariant = options?.variant;
  const chosenModifiers =
    options?.modifiers && options.modifiers.length > 0 ? options.modifiers : undefined;
  const baseUnitPrice =
    typeof options?.appliedUnitPrice === 'number' && Number.isFinite(options.appliedUnitPrice)
      ? Math.max(0, options.appliedUnitPrice)
      : chosenVariant
      ? chosenVariant.price
      : product.price;
  const modifiersSum = sumMoney((chosenModifiers || []).map((modifier) => modifier.priceDelta || 0));
  const computedUnitPrice = addMoney(baseUnitPrice, modifiersSum);
  const hasCustomPrice =
    Boolean(chosenVariant) ||
    Boolean(chosenModifiers) ||
    (typeof options?.appliedUnitPrice === 'number' && Number.isFinite(options.appliedUnitPrice));

  const trimmedSerial = options?.serialNumber?.trim();
  const candidateItem: CartItem = {
    product,
    quantity: safeQty,
    selectedVariantId: chosenVariant?.id,
    selectedVariantLabel: chosenVariant?.label,
    selectedModifiers: chosenModifiers,
    appliedUnitPrice: hasCustomPrice ? computedUnitPrice : undefined,
    selectedSize:
      options?.selectedSize ||
      (options?.businessType === 'retail_fashion'
        ? product.availableSizes?.[1] || product.availableSizes?.[0] || 'L'
        : undefined),
    selectedColor:
      options?.selectedColor ||
      (options?.businessType === 'retail_fashion'
        ? product.availableColors?.[0] || 'أسود'
        : undefined),
    notes:
      options?.notes !== undefined
        ? options.notes
        : options?.businessType === 'cafe_only' &&
          (product.category === 'espresso_drinks' || product.category === 'cold_signature')
        ? 'سكر مظبوط'
        : options?.businessType === 'beauty_salon' && options.activeSalonStylist
        ? options.activeSalonStylist
        : undefined,
    ...(trimmedSerial ? { serialNumber: trimmedSerial } : {}),
    ...(options?.bomComponents && options.bomComponents.length > 0
      ? { bomComponents: options.bomComponents }
      : {}),
  };

  const lineKey = getCartItemLineKey(candidateItem);
  candidateItem.cartLineId = lineKey;

  const existingLine = currentCart.find((cartItem) => getCartItemLineKey(cartItem) === lineKey);
  const totalProductQtyInCart = roundQuantity(
    currentCart
      .filter((cartItem) => cartItem.product.id === product.id)
      .reduce((sum, cartItem) => sum + cartItem.quantity, 0)
  );

  if (
    !options?.skipStockCap &&
    tracksStock &&
    roundQuantity(totalProductQtyInCart + safeQty) > product.stock + 0.0001
  ) {
    return [...currentCart];
  }

  if (existingLine) {
    return currentCart.map((cartItem) =>
      getCartItemLineKey(cartItem) === lineKey
        ? { ...cartItem, quantity: roundQuantity(cartItem.quantity + safeQty) }
        : cartItem
    );
  }

  return [...currentCart, candidateItem];
}

export function updateCartLineQuantity(
  currentCart: readonly CartItem[],
  lineKey: string,
  delta: number
): CartItem[] {
  const updated: CartItem[] = [];
  for (const cartItem of currentCart) {
    if (getCartItemLineKey(cartItem) !== lineKey) {
      updated.push(cartItem);
      continue;
    }
    const nextQty = roundQuantity(cartItem.quantity + delta);
    const otherLinesQty = roundQuantity(
      currentCart
        .filter(
          (other) =>
            other.product.id === cartItem.product.id && getCartItemLineKey(other) !== lineKey
        )
        .reduce((sum, other) => sum + other.quantity, 0)
    );
    if (
      cartItem.product.trackStock !== false &&
      delta > 0 &&
      roundQuantity(otherLinesQty + nextQty) > cartItem.product.stock + 0.0001
    ) {
      updated.push(cartItem);
      continue;
    }
    if (nextQty > 0) {
      updated.push({ ...cartItem, quantity: nextQty });
    }
  }
  return updated;
}

export function setCartLineExactQuantity(
  currentCart: readonly CartItem[],
  lineKey: string,
  exactQuantity: number
): CartItem[] {
  if (exactQuantity <= 0) {
    return currentCart.filter((cartItem) => getCartItemLineKey(cartItem) !== lineKey);
  }
  return currentCart.map((cartItem) => {
    if (getCartItemLineKey(cartItem) !== lineKey) return cartItem;
    if (cartItem.product.trackStock === false) {
      return { ...cartItem, quantity: roundQuantity(exactQuantity) };
    }
    const otherLinesQty = roundQuantity(
      currentCart
        .filter(
          (other) =>
            other.product.id === cartItem.product.id && getCartItemLineKey(other) !== lineKey
        )
        .reduce((sum, other) => sum + other.quantity, 0)
    );
    const maxForThisLine = Math.max(0, roundQuantity(cartItem.product.stock - otherLinesQty));
    const boundedQty = Math.min(maxForThisLine, roundQuantity(exactQuantity));
    return { ...cartItem, quantity: boundedQty };
  });
}

export function removeCartLine(currentCart: readonly CartItem[], lineKey: string): CartItem[] {
  return currentCart.filter((cartItem) => getCartItemLineKey(cartItem) !== lineKey);
}

export function calculateCartFinancials(input: PosCartCalculationInput) {
  const subtotal = sumMoney(
    input.cart.map((cartItem) => multiplyMoney(getCartItemUnitPrice(cartItem), cartItem.quantity))
  );
  const taxExemptSubtotal = sumMoney(
    input.cart
      .filter((cartItem) => cartItem.product.isTaxExempt)
      .map((cartItem) => multiplyMoney(getCartItemUnitPrice(cartItem), cartItem.quantity))
  );
  const deliveryFee = input.orderType === 'delivery' ? input.deliveryFee : 0;
  return calculateInvoiceTotals({
    subtotal,
    taxExemptSubtotal,
    discountPercent: input.discountPercent,
    cashbackDiscount: input.redeemedCashbackEgp,
    taxRatePercent: input.taxRatePercent,
    taxPricingMode: input.taxPricingMode,
    serviceChargePercent: input.serviceChargePercent,
    enableServiceCharge: input.enableServiceCharge,
    serviceChargeTaxable: input.serviceChargeTaxable,
    deliveryTaxable: input.deliveryTaxable,
    deliveryFee,
  });
}

export function calculateSplitItemsInvoiceTotals(params: {
  paidItems: readonly CartItem[];
  discountPercent: number;
  taxRatePercent: number;
  taxPricingMode?: 'tax_inclusive' | 'tax_exclusive';
  serviceChargePercent?: number;
  enableServiceCharge?: boolean;
}) {
  const subtotal = sumMoney(
    params.paidItems.map((cartItem) => multiplyMoney(getCartItemUnitPrice(cartItem), cartItem.quantity))
  );
  const taxExemptSubtotal = sumMoney(
    params.paidItems
      .filter((cartItem) => cartItem.product.isTaxExempt)
      .map((cartItem) => multiplyMoney(getCartItemUnitPrice(cartItem), cartItem.quantity))
  );
  return calculateInvoiceTotals({
    subtotal,
    taxExemptSubtotal,
    discountPercent: params.discountPercent,
    cashbackDiscount: 0,
    taxRatePercent: params.taxRatePercent,
    taxPricingMode: params.taxPricingMode,
    serviceChargePercent: params.serviceChargePercent,
    enableServiceCharge: params.enableServiceCharge,
    deliveryFee: 0,
  });
}

export function executeAtomicSale(params: AtomicSaleParams): AtomicSaleResult {
  if (!params.isLicenseActivated) {
    return { ok: false, errorMessage: 'يرجى تفعيل نسخة النظام أولاً قبل إتمام عملية البيع.' };
  }
  if (params.cart.length === 0) {
    return { ok: false, errorMessage: 'لا يمكن إتمام فاتورة فارغة.' };
  }

  const locked = runWithSaleCommitLock(() => commitAtomicSaleLocked(params));
  if (!locked.ok) {
    return {
      ok: false,
      busy: true,
      errorMessage: 'جاري حفظ الفاتورة الحالية، برجاء الانتظار لحظة.',
    };
  }
  return locked.value;
}

function commitAtomicSaleLocked(params: AtomicSaleParams): AtomicSaleResult {
  const nowMs = Date.now();

  const financials = calculateCartFinancials({
    cart: params.cart,
    discountPercent: params.discountPercent,
    redeemedCashbackEgp: params.cashbackDiscount,
    taxRatePercent: params.taxRatePercent,
    taxPricingMode: params.receiptSettings?.taxPricingMode,
    serviceChargePercent: params.receiptSettings?.serviceChargePercent,
    enableServiceCharge: params.receiptSettings?.enableServiceCharge,
    serviceChargeTaxable: params.receiptSettings?.serviceChargeTaxable,
    deliveryTaxable: params.receiptSettings?.deliveryTaxable,
    orderType: params.orderType,
    deliveryFee: params.deliveryDetails?.deliveryFee ?? 0,
  });

  const hasExchangeCreditSettlement =
    typeof params.exchangeCreditOffset === 'number' && params.exchangeCreditOffset > 0;
  // ACCOUNTING (audit C-01): `calculateInvoiceTotals` folds the store-credit offset into its
  // cashback discount, so `financials.total` came out NET of a credit the customer actually handed
  // over. That credit is a TENDER, not a discount: booking it as a discount understated the
  // invoice while `generalLedgerEngine` credited the full sale value back to revenue, which
  // doubled the revenue of every credit-settled invoice. The credit is now settled on top of the
  // goods value, and the cashier's own percentage stays the only discretionary discount.
  const exchangeCreditAmount = hasExchangeCreditSettlement
    ? roundMoney(params.exchangeCreditOffset || 0)
    : 0;
  // The pre-credit invoice equals the normal one; only the credit is settled afterwards. Rebuilding
  // it here (instead of subtracting from a total that already contained the credit) keeps the tax,
  // service charge and delivery exactly where `calculateInvoiceTotals` puts them.
  const taxExemptSubtotal = sumMoney(
    params.cart
      .filter((cartItem) => cartItem.product.isTaxExempt)
      .map((cartItem) => multiplyMoney(getCartItemUnitPrice(cartItem), cartItem.quantity))
  );
  // Loyalty wallet points are a genuine discount, so they stay part of the pre-credit total; the
  // store credit (exchange value / customer balance) is the tender that is settled on top of it.
  const preCreditTotals = calculateInvoiceTotals({
    subtotal: financials.subtotal,
    taxExemptSubtotal,
    discountPercent: financials.safeDiscountPercent,
    cashbackDiscount: hasExchangeCreditSettlement
      ? Math.max(0, subtractMoney(params.cashbackDiscount || 0, exchangeCreditAmount))
      : params.cashbackDiscount || 0,
    taxRatePercent: params.taxRatePercent,
    taxPricingMode: params.receiptSettings?.taxPricingMode,
    serviceChargePercent: params.receiptSettings?.serviceChargePercent,
    enableServiceCharge: params.receiptSettings?.enableServiceCharge,
    serviceChargeTaxable: params.receiptSettings?.serviceChargeTaxable,
    deliveryTaxable: params.receiptSettings?.deliveryTaxable,
    deliveryFee: params.deliveryDetails?.deliveryFee ?? 0,
  });
  // The customer's own credit can never pay for more than the goods, and never for tax, service or
  // delivery. OWNER DECISION (switchable caps): with the cap switched off it is not limited to a
  // percentage of the subtotal, but the absolute "not more than the goods" rule still holds.
  const goodsValue = Math.max(0, subtractMoney(preCreditTotals.subtotal, preCreditTotals.discountAmount));
  const settledExchangePortion = Math.min(exchangeCreditAmount, goodsValue);
  const effectiveTotals =
    settledExchangePortion > 0
      ? {
          ...preCreditTotals,
          total: subtractMoney(preCreditTotals.total, settledExchangePortion),
        }
      : financials;
  const discretionaryDiscountAmount = preCreditTotals.discountAmount;
  const effectiveDiscretionaryPct =
    financials.subtotal > 0
      ? Math.min(
          100,
          Math.max(0, roundMoney((discretionaryDiscountAmount / financials.subtotal) * 100))
        )
      : params.discountPercent;



  if (
    params.userRole === 'cashier' &&
    params.allowDiscount === false &&
    discretionaryDiscountAmount > 0.01
  ) {
    return {
      ok: false,
      errorMessage: `صلاحية الخصم غير مفعّلة لهذا الكاشير (${effectiveDiscretionaryPct.toFixed(
        1
      )}%). يرجى اعتماد المدير أو تفعيل الصلاحية من شاشة الصلاحيات.`,
    };
  }

  if (
    params.userRole === 'cashier' &&
    params.enforceMaxDiscount !== false &&
    typeof params.maxDiscountPercent === 'number' &&
    Math.max(params.discountPercent, effectiveDiscretionaryPct) > params.maxDiscountPercent + 0.01
  ) {
    return {
      ok: false,
      errorMessage: `إجمالي الخصم المطلوب (${effectiveDiscretionaryPct.toFixed(
        1
      )}%) يتجاوز سقف صلاحية الكاشير (${params.maxDiscountPercent}%). يرجى اعتماد المدير.`,
    };
  }

  if (effectiveTotals.total < 0 || (effectiveTotals.total <= 0 && settledExchangePortion <= 0)) {
    return { ok: false, errorMessage: 'إجمالي الفاتورة يجب أن يكون أكبر من صفر.' };
  }

  const totalCostFloor = sumMoney(
    params.cart.map((cartItem) => {
      const matchedVariant = cartItem.selectedVariantId
        ? cartItem.product.variants?.find((v) => v.id === cartItem.selectedVariantId)
        : undefined;
      const unitCost =
        matchedVariant && typeof matchedVariant.cost === 'number' && matchedVariant.cost >= 0
          ? matchedVariant.cost
          : cartItem.product.cost;
      return multiplyMoney(Math.max(0, unitCost), cartItem.quantity);
    })
  );
  const netItemsRevenue = Math.max(
    0,
    subtractMoney(preCreditTotals.subtotal, preCreditTotals.discountAmount)
  );
  const effectiveRevenueAgainstCost = netItemsRevenue;
  if (
    !params.allowSellBelowCost &&
    params.userRole !== 'admin' &&
    totalCostFloor > 0 &&
    effectiveRevenueAgainstCost + 0.01 < totalCostFloor
  ) {
    return {
      ok: false,
      errorMessage: `لا يمكن إتمام البيع بأقل من إجمالي التكلفة (${totalCostFloor.toFixed(
        2
      )} ج.م) دون اعتماد المالك أو المدير.`,
    };
  }

  const hasCashInput = params.cashTenderedRaw.trim() !== '';
  const cashBreakdown = calculateCashChange(
    effectiveTotals.total,
    hasCashInput ? parseFloat(params.cashTenderedRaw) : null
  );
  if (params.paymentMethod === 'cash' && cashBreakdown.isUnderpaid) {
    return {
      ok: false,
      errorMessage: `المبلغ المدفوع أقل من المطلوب بمقدار ${cashBreakdown.shortfall.toFixed(2)} ج.م`,
    };
  }

  const splitBreakdown = calculateSplitPayment(
    effectiveTotals.total,
    parseFloat(params.splitCashRaw) || 0
  );
  if (params.paymentMethod === 'split' && !splitBreakdown.isValid) {
    return { ok: false, errorMessage: 'قيمة الدفع المختلط (كاش + فيزا) غير صحيحة.' };
  }

  const creditBreakdown = calculateCreditDue(
    effectiveTotals.total,
    parseFloat(params.creditPaidNowRaw) || 0
  );
  if (params.paymentMethod === 'credit') {
    if (!creditBreakdown.isValid) {
      return { ok: false, errorMessage: 'بيانات البيع الآجل غير صالحة.' };
    }
    if ((params.customerName || '').trim().length < 2 || (params.customerPhone || '').trim().length < 8) {
      return { ok: false, errorMessage: 'يرجى إدخال اسم ورقم هاتف العميل لإتمام البيع الآجل.' };
    }
  }

  const existingOrder = params.editingOrderNumber
    ? params.existingInvoices.find((inv) => inv.orderNumber === params.editingOrderNumber) || null
    : null;

  // Every rejection path below stays inside runWithSaleCommitLock, so the guard is always
  // released by its `finally` — no manual unlock bookkeeping that could leak a stuck lock.
  // Validate stock BEFORE incrementing the sequential invoice counter
  const stockPrecheck = validateOrderStockAvailability({
    products: params.products,
    items: params.cart,
    existingOrder,
    recipes: params.recipes,
    branchId: params.branchId,
  });
  if (!stockPrecheck.ok) {
    return {
      ok: false,
      errorMessage: stockPrecheck.errorMessage || 'الرصيد المتاح في المخزن لا يكفي لإتمام الفاتورة.',
    };
  }

  const actualPaid =
    params.paymentMethod === 'cash'
      ? cashBreakdown.tendered
      : params.paymentMethod === 'credit'
      ? creditBreakdown.paidNow
      : effectiveTotals.total;

  const builtInvoice = buildCompletedInvoice({
    existingInvoices: params.existingInvoices,
    editingOrderNumber: params.editingOrderNumber,
    items: params.cart,
    branchName: params.branchName,
    branchId: params.branchId,
    taxNumber: params.taxNumber,
    cashierName: params.cashierName,
    orderType: params.orderType,
    paymentMethod: params.paymentMethod,
    tableNumber: params.tableNumber,
    guestCount: params.guestCount,
    customerName: params.customerName,
    customerPhone: params.customerPhone,
    deliveryDetails: params.deliveryDetails,
    discountPercent: params.discountPercent,
    // ACCOUNTING (audit C-01): the stored invoice must expose the *actual* discount. The store
    // credit is not a discount — it is booked separately as `storeCreditRedeemedAmount` and as a
    // tender, so the total the invoice shows is what the customer really owed.
    cashbackDiscount: preCreditTotals.cashbackDiscountAmount,
    taxRatePercent: params.taxRatePercent,
    receiptSettings: params.receiptSettings,
    paidAmount: actualPaid,
    changeAmount: params.paymentMethod === 'cash' ? cashBreakdown.change : 0,
    splitCashAmount: params.paymentMethod === 'split' ? splitBreakdown.cashAmount : undefined,
    splitCardAmount: params.paymentMethod === 'split' ? splitBreakdown.cardAmount : undefined,
    // OWNER DECISION (store_credit): the credit actually consumed by this invoice, so the shift
    // report and the cloud order can total the outstanding store-credit liability.
    storeCreditRedeemedAmount: settledExchangePortion,
    creditDueAmount: params.paymentMethod === 'credit' ? creditBreakdown.creditDue : undefined,
    aggregatorPlatform: params.aggregatorPlatform,
    aggregatorOrderReference: params.aggregatorOrderReference,
    virtualBrandId: params.virtualBrandId,
    businessType: params.businessType,
    salonGenderMode: params.salonGenderMode,
  });

  const stockCommit = commitOrderStockDeduction({
    products: params.products,
    order: builtInvoice,
    existingOrder,
    recipes: params.recipes,
    branchId: params.branchId,
    transactionKey: existingOrder
      ? `edit:${builtInvoice.orderNumber}:${nowMs}`
      : `sale:${builtInvoice.orderNumber}`,
  });

  if (!stockCommit.ok) {
    // The invoice never reached the ledger: hand the reserved sequential number back instead of
    // leaving a permanent gap in the legal invoice sequence.
    releaseReservedInvoiceNumber(builtInvoice.orderNumber);
    return {
      ok: false,
      nextProducts: rollbackStockSnapshot(stockCommit.previousSnapshot),
      errorMessage: stockCommit.errorMessage || 'تعذر خصم المخزون — تم التراجع عن العملية.',
    };
  }

  return {
    ok: true,
    invoice: builtInvoice,
    nextProducts: stockCommit.nextProducts,
  };
}

export function executeSplitItemsSale(params: AtomicSplitSaleParams): AtomicSaleResult {
  if (!params.isLicenseActivated) {
    return { ok: false, errorMessage: 'يرجى تفعيل نسخة النظام أولاً قبل إتمام عملية البيع.' };
  }
  if (params.paidItems.length === 0) {
    return { ok: false, errorMessage: 'يرجى اختيار صنف واحد على الأقل لتقسيم الفاتورة.' };
  }

  // The split-bill path used to bypass the sale lock entirely, so a double click produced two
  // partial invoices (double stock deduction) for the same items.
  const locked = runWithSaleCommitLock(() => commitSplitItemsSaleLocked(params));
  if (!locked.ok) {
    return {
      ok: false,
      busy: true,
      errorMessage: 'جاري حفظ الفاتورة الحالية، برجاء الانتظار لحظة.',
    };
  }
  return locked.value;
}

function commitSplitItemsSaleLocked(params: AtomicSplitSaleParams): AtomicSaleResult {
  const partialTotals = calculateSplitItemsInvoiceTotals({
    paidItems: params.paidItems,
    discountPercent: params.discountPercent,
    taxRatePercent: params.taxRatePercent,
    taxPricingMode: params.receiptSettings?.taxPricingMode,
    serviceChargePercent: params.receiptSettings?.serviceChargePercent,
    enableServiceCharge: params.receiptSettings?.enableServiceCharge,
  });

  if (partialTotals.total <= 0) {
    return { ok: false, errorMessage: 'إجمالي الجزء المدفوع يجب أن يكون أكبر من صفر.' };
  }

  // Audit H-05: the split path enforced no cashier discount ceiling at all, so a cashier could
  // split the bill and apply any percentage. The ceiling is measured on the same basis as a
  // normal sale (discount as a share of the items subtotal) and enforced here, not in the UI.
  if (params.userRole === 'cashier' && params.allowDiscount === false && partialTotals.discountAmount > 0.01) {
    return {
      ok: false,
      errorMessage: 'صلاحية الخصم غير مفعّلة لهذا الكاشير. يرجى اعتماد المدير.',
    };
  }

  if (params.userRole === 'cashier' && params.enforceMaxDiscount !== false && typeof params.maxDiscountPercent === 'number') {
    const splitDiscountPct =
      partialTotals.subtotal > 0
        ? roundMoney((partialTotals.discountAmount / partialTotals.subtotal) * 100)
        : 0;
    if (splitDiscountPct > params.maxDiscountPercent + 0.01) {
      return {
        ok: false,
        errorMessage: `إجمالي الخصم المطلوب (${splitDiscountPct.toFixed(
          1
        )}%) يتجاوز سقف صلاحية الكاشير (${params.maxDiscountPercent}%). يرجى اعتماد المدير.`,
      };
    }
  }

  if (params.paymentMethod === 'cash') {
    const cashCheck = calculateCashChange(partialTotals.total, params.paidAmount);
    if (cashCheck.isUnderpaid) {
      return {
        ok: false,
        errorMessage: `المبلغ المدفوع أقل من المطلوب بمقدار ${cashCheck.shortfall.toFixed(2)} ج.م`,
      };
    }
  }

  // INVENTORY (audit H-01): the availability check ran WITHOUT the branch while the deduction
  // below ran WITH it, so a split bill could be approved against company-wide stock and then
  // deducted from a branch that never had the goods (or the opposite). Check and deduction must
  // always read the same branch — see ENGINEERING_GUIDE "كل فحص مخزون يمر عبر
  // getAvailableStockForBranch".
  const stockPrecheck = validateOrderStockAvailability({
    products: params.products,
    items: params.paidItems,
    branchId: params.branchId,
    recipes: params.recipes,
  });
  if (!stockPrecheck.ok) {
    return {
      ok: false,
      errorMessage: stockPrecheck.errorMessage || 'الرصيد المتاح في المخزن لا يكفي لإتمام التقسيم.',
    };
  }

  const partialOrder = buildCompletedInvoice({
    existingInvoices: params.existingInvoices,
    items: params.paidItems,
    branchName: params.branchName,
    // INVENTORY (audit H-01): the partial invoice carried no branch id, so the stock ledger and
    // every per-branch report filed the split under "no branch".
    branchId: params.branchId,
    taxNumber: params.taxNumber,
    cashierName: params.cashierName,
    orderType: params.orderType,
    paymentMethod: params.paymentMethod,
    tableNumber: params.tableNumber,
    guestCount: params.guestCount,
    customerName: params.customerName,
    customerPhone: params.customerPhone,
    discountPercent: params.discountPercent,
    taxRatePercent: params.taxRatePercent,
    receiptSettings: params.receiptSettings,
    paidAmount: params.paidAmount,
    changeAmount: params.changeAmount,
    businessType: params.businessType,
    salonGenderMode: params.salonGenderMode,
  });

  const stockCommit = commitOrderStockDeduction({
    products: params.products,
    order: partialOrder,
    recipes: params.recipes,
    // ACCOUNTING (audit H-03): the split invoice carries a branch, so its deduction must land on
    // that branch's stock only — omitting it wrote the figures to every branch at once.
    branchId: params.branchId,
    transactionKey: `sale:${partialOrder.orderNumber}`,
  });

  if (!stockCommit.ok) {
    releaseReservedInvoiceNumber(partialOrder.orderNumber);
    return {
      ok: false,
      nextProducts: rollbackStockSnapshot(stockCommit.previousSnapshot),
      errorMessage: stockCommit.errorMessage || 'تعذر خصم المخزون للجزء المقسوم.',
    };
  }

  return {
    ok: true,
    invoice: partialOrder,
    nextProducts: stockCommit.nextProducts,
  };
}

export function openShiftSession(params: {
  cashierName: string;
  role: UserRole;
  branchName: string;
  openingCash: number;
  existingReports?: readonly ShiftZReport[];
}): ShiftSession {
  const existing = getActiveShiftSession();
  if (
    existing &&
    existing.status === 'open' &&
    existing.cashierName === params.cashierName &&
    existing.branchName === params.branchName
  ) {
    return existing;
  }

  const now = new Date();
  const session: ShiftSession = {
    id: `shift-${now.getTime()}`,
    shiftNumber: getNextSequentialShiftNumber(params.existingReports || []),
    cashierName: params.cashierName,
    role: params.role,
    branchName: params.branchName,
    openedAtIso: now.toISOString(),
    openedAtMs: now.getTime(),
    openingCash: roundMoney(Math.max(0, params.openingCash)),
    status: 'open',
  };

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ACTIVE_SHIFT_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }

  return session;
}

export function getActiveShiftSession(): ShiftSession | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(ACTIVE_SHIFT_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ShiftSession;
    return parsed && parsed.status === 'open' ? parsed : null;
  } catch {
    return null;
  }
}

export function clearActiveShiftSession(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(ACTIVE_SHIFT_SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

/**
 * Closes the active shift ONLY once its Z-report is safely persisted. Audit H-08: the session used
 * to be wiped while the report was being built, so a failed save lost the drawer state and the
 * next shift re-used a stale opening float.
 */
export function completeShiftSessionClose(): void {
  clearActiveShiftSession();
}

export function closeShiftSessionAndBuildZReport(params: {
  orders: readonly Invoice[];
  zReports: readonly ShiftZReport[];
  branchName: string;
  branchId?: string;
  cashierName: string;
  openingFloat: number;
  totalExpensesAndPayouts: number;
  expensesSummary: string;
  actualCashCounted: number;
  actualVisaCounted: number;
  actualInstapayCounted: number;
  notes: string;
}): ShiftZReport {
  const expected = calculateShiftExpectedSummary({
    orders: params.orders,
    zReports: params.zReports,
    branchName: params.branchName,
    branchId: params.branchId,
    openingFloat: params.openingFloat,
    totalExpensesAndPayouts: params.totalExpensesAndPayouts,
  });

  const activeSession = getActiveShiftSession();
  const shiftNumber =
    activeSession?.shiftNumber || getNextSequentialShiftNumber(params.zReports);

  const cashCounted = roundMoney(Math.max(0, params.actualCashCounted));
  const visaCounted = roundMoney(Math.max(0, params.actualVisaCounted));
  const instapayCounted = roundMoney(Math.max(0, params.actualInstapayCounted));
  const totalEnteredAll = addMoney(addMoney(cashCounted, visaCounted), instapayCounted);

  const cashDifference = subtractMoney(cashCounted, expected.expectedCashInDrawer);
  const visaDifference = subtractMoney(visaCounted, expected.visaSales);
  const instapayDifference = subtractMoney(instapayCounted, expected.instapaySales);
  const totalDifferenceAllMethods = subtractMoney(
    totalEnteredAll,
    expected.totalExpectedAllMethods
  );

  const closedNowMs = Date.now();
  const closedIso = new Date(closedNowMs).toISOString();
  const openedMs = activeSession?.openedAtMs;
  const shiftDurationHours =
    openedMs && Number.isFinite(openedMs) && closedNowMs >= openedMs
      ? Math.round(((closedNowMs - openedMs) / 3_600_000) * 100) / 100
      : undefined;
  const isShortShift =
    shiftDurationHours !== undefined ? shiftDurationHours < 0.25 : undefined;

  return {
    id: `z-${closedNowMs}`,
    shiftNumber,
    date: new Date(closedNowMs).toLocaleString('ar-EG', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }),
    createdAtIso: closedIso,
    openedAtIso: activeSession?.openedAtIso,
    shiftDurationHours,
    isShortShift,
    branch: params.branchName,
    branchId: params.branchId,
    cashierName: params.cashierName,
    openingCash: roundMoney(params.openingFloat),
    drawerPayouts: roundMoney(params.totalExpensesAndPayouts),
    extraExpensesTitle: params.expensesSummary || undefined,
    expectedCash: expected.expectedCashInDrawer,
    actualCashCounted: cashCounted,
    difference: cashDifference,
    visaTotal: expected.visaSales,
    actualVisaCounted: visaCounted,
    visaDifference,
    instapayTotal: expected.instapaySales,
    actualInstapayCounted: instapayCounted,
    instapayDifference,
    totalExpectedAllMethods: expected.totalExpectedAllMethods,
    totalActualAllMethods: totalEnteredAll,
    totalDifferenceAllMethods,
    ordersCount: expected.completedOrders.length,
    totalShiftSales: expected.totalShiftSales,
    madaTotal: expected.madaSales,
    applePayTotal: expected.applePaySales,
    stcPayTotal: expected.stcPaySales,
    vodafoneCashTotal: expected.vodafoneCashSales,
    fawryTotal: expected.fawrySales,
    amanTotal: expected.amanSales,
    tabbyTotal: expected.tabbySales,
    tamaraTotal: expected.tamaraSales,
    creditSalesTotal: expected.creditSales,
    aggregatorSalesTotal: expected.aggregatorSales,
    taxTotalCollected: expected.taxTotalCollected,
    serviceChargeCollected: expected.serviceChargeCollected,
    taxExemptSalesTotal: expected.taxExemptSalesTotal,
    refundsTotal: expected.refundsTotal,
    refundsCount: expected.refundsCount,
    notes:
      params.notes.trim() ||
      (params.expensesSummary
        ? `مصاريف الوردية: ${params.expensesSummary}`
        : 'تقفيل وتسليم الوردية اليومية'),
  };
}
