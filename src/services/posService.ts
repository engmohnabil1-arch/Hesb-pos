import {
  CartItem,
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
  getEffectiveOrderTax,
  getEffectiveOrderTotal,
  getLastClosedShiftTimestampMs,
  getOrderCreditReceivable,
  resolveInvoiceTimestampMs,
  resolvePartialRefundTimestampMs,
  resolveRefundTimestampMs,
} from '../utils/accountingEngine';
import {
  commitOrderStockDeduction,
  rollbackStockSnapshot,
  validateOrderStockAvailability,
} from './inventoryService';
import {
  buildCompletedInvoice,
  getNextSequentialShiftNumber,
} from './invoiceService';

const ACTIVE_SHIFT_SESSION_KEY = 'hisba_active_shift_session_v1';

export interface PosCartCalculationInput {
  cart: readonly CartItem[];
  discountPercent: number;
  redeemedCashbackEgp: number;
  taxRatePercent: number;
  taxPricingMode?: 'tax_inclusive' | 'tax_exclusive';
  serviceChargePercent?: number;
  enableServiceCharge?: boolean;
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
}

export interface AtomicSaleResult {
  ok: boolean;
  invoice?: Invoice;
  nextProducts?: Product[];
  errorMessage?: string;
}

export interface ShiftExpectedSummary {
  completedOrders: Invoice[];
  refundedOrders: Invoice[];
  cashSales: number;
  visaSales: number;
  madaSales: number;
  applePaySales: number;
  stcPaySales: number;
  instapaySales: number;
  vodafoneCashSales: number;
  fawrySales: number;
  amanSales: number;
  tabbySales: number;
  tamaraSales: number;
  creditSales: number;
  aggregatorSales: number;
  taxTotalCollected: number;
  serviceChargeCollected: number;
  taxExemptSalesTotal: number;
  refundsTotal: number;
  refundsCount: number;
  totalShiftSales: number;
  expectedCashInDrawer: number;
  totalExpectedAllMethods: number;
}

let saleCommitLockUntilMs = 0;

export function addItemToCart(
  currentCart: readonly CartItem[],
  product: Product,
  customQuantity: number = 1,
  options?: {
    variant?: ProductVariant;
    modifiers?: CartItemSelectedModifier[];
    businessType?: BusinessActivityMode;
    activeSalonStylist?: string;
  }
): CartItem[] {
  const safeQty = roundQuantity(customQuantity);
  if (product.stock <= 0 || safeQty <= 0) {
    return [...currentCart];
  }

  const chosenVariant = options?.variant;
  const chosenModifiers =
    options?.modifiers && options.modifiers.length > 0 ? options.modifiers : undefined;
  const baseUnitPrice = chosenVariant ? chosenVariant.price : product.price;
  const modifiersSum = sumMoney((chosenModifiers || []).map((modifier) => modifier.priceDelta || 0));
  const computedUnitPrice = addMoney(baseUnitPrice, modifiersSum);
  const hasCustomPrice = Boolean(chosenVariant) || Boolean(chosenModifiers);

  const candidateItem: CartItem = {
    product,
    quantity: safeQty,
    selectedVariantId: chosenVariant?.id,
    selectedVariantLabel: chosenVariant?.label,
    selectedModifiers: chosenModifiers,
    appliedUnitPrice: hasCustomPrice ? computedUnitPrice : undefined,
    selectedSize:
      options?.businessType === 'retail_fashion'
        ? product.availableSizes?.[1] || product.availableSizes?.[0] || 'L'
        : undefined,
    selectedColor:
      options?.businessType === 'retail_fashion'
        ? product.availableColors?.[0] || 'أسود'
        : undefined,
    notes:
      options?.businessType === 'cafe_only' &&
      (product.category === 'espresso_drinks' || product.category === 'cold_signature')
        ? 'سكر مظبوط'
        : options?.businessType === 'beauty_salon' && options.activeSalonStylist
        ? options.activeSalonStylist
        : undefined,
  };

  const lineKey = getCartItemLineKey(candidateItem);
  candidateItem.cartLineId = lineKey;

  const existingLine = currentCart.find((cartItem) => getCartItemLineKey(cartItem) === lineKey);
  const totalProductQtyInCart = roundQuantity(
    currentCart
      .filter((cartItem) => cartItem.product.id === product.id)
      .reduce((sum, cartItem) => sum + cartItem.quantity, 0)
  );

  if (roundQuantity(totalProductQtyInCart + safeQty) > product.stock + 0.0001) {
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
    if (delta > 0 && roundQuantity(otherLinesQty + nextQty) > cartItem.product.stock + 0.0001) {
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

  const nowMs = Date.now();
  if (nowMs < saleCommitLockUntilMs) {
    return { ok: false, errorMessage: 'جاري حفظ الفاتورة الحالية، برجاء الانتظار لحظة.' };
  }

  if (
    params.userRole === 'cashier' &&
    typeof params.maxDiscountPercent === 'number' &&
    params.discountPercent > params.maxDiscountPercent
  ) {
    return {
      ok: false,
      errorMessage: `الخصم المطلوب (${params.discountPercent}%) يتجاوز سقف صلاحية الكاشير (${params.maxDiscountPercent}%). يرجى اعتماد المدير.`,
    };
  }

  const financials = calculateCartFinancials({
    cart: params.cart,
    discountPercent: params.discountPercent,
    redeemedCashbackEgp: params.cashbackDiscount,
    taxRatePercent: params.taxRatePercent,
    taxPricingMode: params.receiptSettings?.taxPricingMode,
    serviceChargePercent: params.receiptSettings?.serviceChargePercent,
    enableServiceCharge: params.receiptSettings?.enableServiceCharge,
    orderType: params.orderType,
    deliveryFee: params.deliveryDetails?.deliveryFee ?? 0,
  });

  const hasExchangeCreditSettlement =
    typeof params.exchangeCreditOffset === 'number' && params.exchangeCreditOffset > 0;

  if (hasExchangeCreditSettlement ? financials.total < 0 : financials.total <= 0) {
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
    subtractMoney(financials.subtotal, financials.discountAmount)
  );
  const settledExchangePortion = hasExchangeCreditSettlement
    ? Math.min(financials.discountAmount, params.exchangeCreditOffset || 0)
    : 0;
  const effectiveRevenueAgainstCost = addMoney(netItemsRevenue, settledExchangePortion);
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
    financials.total,
    hasCashInput ? parseFloat(params.cashTenderedRaw) : null
  );
  if (params.paymentMethod === 'cash' && cashBreakdown.isUnderpaid) {
    return {
      ok: false,
      errorMessage: `المبلغ المدفوع أقل من المطلوب بمقدار ${cashBreakdown.shortfall.toFixed(2)} ج.م`,
    };
  }

  const splitBreakdown = calculateSplitPayment(
    financials.total,
    parseFloat(params.splitCashRaw) || 0
  );
  if (params.paymentMethod === 'split' && !splitBreakdown.isValid) {
    return { ok: false, errorMessage: 'قيمة الدفع المختلط (كاش + فيزا) غير صحيحة.' };
  }

  const creditBreakdown = calculateCreditDue(
    financials.total,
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

  // Validate stock BEFORE setting lock or incrementing sequential invoice counter
  const stockPrecheck = validateOrderStockAvailability({
    products: params.products,
    items: params.cart,
    existingOrder,
    recipes: params.recipes,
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
      : financials.total;

  saleCommitLockUntilMs = nowMs + 400;

  const builtInvoice = buildCompletedInvoice({
    existingInvoices: params.existingInvoices,
    editingOrderNumber: params.editingOrderNumber,
    items: params.cart,
    branchName: params.branchName,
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
    cashbackDiscount: params.cashbackDiscount,
    taxRatePercent: params.taxRatePercent,
    receiptSettings: params.receiptSettings,
    paidAmount: actualPaid,
    changeAmount: params.paymentMethod === 'cash' ? cashBreakdown.change : 0,
    splitCashAmount: params.paymentMethod === 'split' ? splitBreakdown.cashAmount : undefined,
    splitCardAmount: params.paymentMethod === 'split' ? splitBreakdown.cardAmount : undefined,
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
    transactionKey: existingOrder
      ? `edit:${builtInvoice.orderNumber}:${nowMs}`
      : `sale:${builtInvoice.orderNumber}`,
  });

  if (!stockCommit.ok) {
    saleCommitLockUntilMs = 0;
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

  if (params.paymentMethod === 'cash') {
    const cashCheck = calculateCashChange(partialTotals.total, params.paidAmount);
    if (cashCheck.isUnderpaid) {
      return {
        ok: false,
        errorMessage: `المبلغ المدفوع أقل من المطلوب بمقدار ${cashCheck.shortfall.toFixed(2)} ج.م`,
      };
    }
  }

  const stockPrecheck = validateOrderStockAvailability({
    products: params.products,
    items: params.paidItems,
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
    transactionKey: `sale:${partialOrder.orderNumber}`,
  });

  if (!stockCommit.ok) {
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

export function calculateShiftExpectedSummary(params: {
  orders: readonly Invoice[];
  zReports: readonly ShiftZReport[];
  branchName: string;
  openingFloat: number;
  totalExpensesAndPayouts: number;
}): ShiftExpectedSummary {
  const lastClosedShiftMs = getLastClosedShiftTimestampMs(params.zReports, params.branchName);

  const currentShiftOrders = params.orders.filter((invoice) => {
    if (invoice.branch && invoice.branch !== params.branchName) return false;
    if (lastClosedShiftMs > 0) {
      const orderTs = resolveInvoiceTimestampMs(invoice);
      if (Number.isFinite(orderTs)) {
        return orderTs > lastClosedShiftMs;
      }
      // Dateless legacy seed orders must not leak into subsequent closed shifts
      return false;
    }
    return true;
  });

  const priorShiftRefundsInCurrentShift = params.orders.filter((invoice) => {
    if (invoice.status !== 'refunded' || invoice.isRefundCreditNote) return false;
    if (invoice.branch && invoice.branch !== params.branchName) return false;
    if (lastClosedShiftMs <= 0) return false;
    const origTs = resolveInvoiceTimestampMs(invoice);
    const refundTs = resolveRefundTimestampMs(invoice);
    return (
      (!Number.isFinite(origTs) || origTs <= lastClosedShiftMs) &&
      Number.isFinite(refundTs) &&
      refundTs > lastClosedShiftMs
    );
  });

  const priorShiftPartialAdjustmentsInCurrentShift = params.orders.filter((invoice) => {
    if (invoice.status !== 'completed') return false;
    if (invoice.branch && invoice.branch !== params.branchName) return false;
    if (lastClosedShiftMs <= 0) return false;
    const hasPartialOrExchange =
      (invoice.partialRefundAmount || 0) > 0 ||
      (invoice.partialRefundCashOutflow || 0) > 0 ||
      (invoice.exchangeAdditionalCash || 0) > 0;
    if (!hasPartialOrExchange) return false;
    const origTs = resolveInvoiceTimestampMs(invoice);
    const adjTs = resolvePartialRefundTimestampMs(invoice);
    return (
      (!Number.isFinite(origTs) || origTs <= lastClosedShiftMs) &&
      Number.isFinite(adjTs) &&
      adjTs > lastClosedShiftMs
    );
  });

  const completedOrders = currentShiftOrders.filter((invoice) => invoice.status === 'completed');
  const sameShiftRefunds = currentShiftOrders.filter(
    (invoice) => invoice.status === 'refunded' && !invoice.isRefundCreditNote
  );
  const refundedOrders = [...sameShiftRefunds, ...priorShiftRefundsInCurrentShift];

  let cashSales = 0;
  let cardOnlySales = 0;
  let madaSales = 0;
  let applePaySales = 0;
  let stcPaySales = 0;
  let instapayOnlySales = 0;
  let vodafoneCashSales = 0;
  let fawrySales = 0;
  let amanSales = 0;
  let tabbySales = 0;
  let tamaraSales = 0;
  let creditSales = 0;
  let aggregatorSales = 0;
  let sameShiftPartialCashOutflow = 0;
  let sameShiftPartialRefundTotal = 0;

  for (const invoice of completedOrders) {
    const isAggregator = Boolean(
      invoice.aggregatorPlatform && invoice.aggregatorPlatform !== 'direct'
    );
    if (isAggregator) {
      aggregatorSales = addMoney(aggregatorSales, getEffectiveOrderTotal(invoice));
      continue;
    }

    const exchangeExtraCash = Math.max(0, invoice.exchangeAdditionalCash || 0);
    if (exchangeExtraCash > 0) {
      cashSales = addMoney(cashSales, exchangeExtraCash);
    }
    const partialCashOut = Math.max(0, invoice.partialRefundCashOutflow || 0);
    if (partialCashOut > 0) {
      sameShiftPartialCashOutflow = addMoney(sameShiftPartialCashOutflow, partialCashOut);
    }
    const partialRefundAmt = Math.max(0, invoice.partialRefundAmount || 0);
    if (partialRefundAmt > 0) {
      sameShiftPartialRefundTotal = addMoney(sameShiftPartialRefundTotal, partialRefundAmt);
    }

    const pm = invoice.paymentMethod;
    if (pm === 'cash') {
      cashSales = addMoney(cashSales, invoice.total);
    } else if (pm === 'card') {
      cardOnlySales = addMoney(cardOnlySales, invoice.total);
    } else if (pm === 'mada') {
      madaSales = addMoney(madaSales, invoice.total);
    } else if (pm === 'apple_pay') {
      applePaySales = addMoney(applePaySales, invoice.total);
    } else if (pm === 'stc_pay') {
      stcPaySales = addMoney(stcPaySales, invoice.total);
    } else if (pm === 'instapay') {
      instapayOnlySales = addMoney(instapayOnlySales, invoice.total);
    } else if (pm === 'vodafone_cash' || pm === 'mobile_wallet') {
      vodafoneCashSales = addMoney(vodafoneCashSales, invoice.total);
    } else if (pm === 'fawry') {
      fawrySales = addMoney(fawrySales, invoice.total);
    } else if (pm === 'aman') {
      amanSales = addMoney(amanSales, invoice.total);
    } else if (pm === 'tabby') {
      tabbySales = addMoney(tabbySales, invoice.total);
    } else if (pm === 'tamara') {
      tamaraSales = addMoney(tamaraSales, invoice.total);
    } else if (pm === 'credit') {
      const paidNow = Math.min(invoice.total, Math.max(0, invoice.paidAmount ?? 0));
      const dueAmount = getOrderCreditReceivable(invoice);
      if (paidNow > 0) cashSales = addMoney(cashSales, paidNow);
      if (dueAmount > 0) creditSales = addMoney(creditSales, dueAmount);
    } else if (pm === 'split') {
      const splitCash = Math.min(
        invoice.total,
        Math.max(0, invoice.splitCashAmount ?? roundMoney(invoice.total / 2))
      );
      const splitCard =
        invoice.splitCardAmount !== undefined
          ? invoice.splitCardAmount
          : Math.max(0, subtractMoney(invoice.total, splitCash));
      cashSales = addMoney(cashSales, splitCash);
      cardOnlySales = addMoney(cardOnlySales, splitCard);
    }
  }

  let priorShiftPartialCashOutflow = 0;
  let priorShiftPartialRefundTotal = 0;
  let priorShiftPartialTaxRefund = 0;
  let priorShiftExchangeCashIn = 0;
  for (const pInv of priorShiftPartialAdjustmentsInCurrentShift) {
    priorShiftPartialCashOutflow = addMoney(
      priorShiftPartialCashOutflow,
      Math.max(0, pInv.partialRefundCashOutflow || 0)
    );
    priorShiftPartialRefundTotal = addMoney(
      priorShiftPartialRefundTotal,
      Math.max(0, pInv.partialRefundAmount || 0)
    );
    priorShiftPartialTaxRefund = addMoney(
      priorShiftPartialTaxRefund,
      Math.max(0, pInv.partialRefundTaxAmount || 0)
    );
    priorShiftExchangeCashIn = addMoney(
      priorShiftExchangeCashIn,
      Math.max(0, pInv.exchangeAdditionalCash || 0)
    );
  }
  if (priorShiftExchangeCashIn > 0) {
    cashSales = addMoney(cashSales, priorShiftExchangeCashIn);
  }

  // Group into the 3 Shift Closing settlement inputs (Cash, Visa/Cards/Fawry, InstaPay/Wallets/Aman)
  const visaSales = sumMoney([cardOnlySales, madaSales, applePaySales, fawrySales]);
  const instapaySales = sumMoney([instapayOnlySales, vodafoneCashSales, stcPaySales, amanSales]);

  // Subtract cash refunded in THIS shift for orders that originated in PREVIOUS shifts
  let priorShiftCashRefundOutflow = 0;
  for (const rInv of priorShiftRefundsInCurrentShift) {
    if (rInv.paymentMethod === 'cash') {
      priorShiftCashRefundOutflow = addMoney(priorShiftCashRefundOutflow, rInv.total || 0);
    } else if (rInv.paymentMethod === 'split') {
      const splitCash = Math.min(rInv.total || 0, Math.max(0, rInv.splitCashAmount ?? 0));
      priorShiftCashRefundOutflow = addMoney(priorShiftCashRefundOutflow, splitCash);
    } else if (rInv.paymentMethod === 'credit') {
      const paidNow = Math.min(rInv.total || 0, Math.max(0, rInv.paidAmount ?? 0));
      priorShiftCashRefundOutflow = addMoney(priorShiftCashRefundOutflow, paidNow);
    }
  }

  const taxTotalCollected = Math.max(
    0,
    subtractMoney(
      sumMoney(completedOrders.map((inv) => getEffectiveOrderTax(inv))),
      priorShiftPartialTaxRefund
    )
  );
  const serviceChargeCollected = sumMoney(
    completedOrders.map((inv) => inv.serviceChargeAmount || 0)
  );
  const taxExemptSalesTotal = sumMoney(completedOrders.map((inv) => inv.taxExemptAmount || 0));
  const refundsTotal = sumMoney([
    ...refundedOrders.map((inv) => inv.total || 0),
    sameShiftPartialRefundTotal,
    priorShiftPartialRefundTotal,
  ]);
  const refundsCount =
    refundedOrders.length +
    completedOrders.filter((inv) => (inv.partialRefundAmount || 0) > 0).length +
    priorShiftPartialAdjustmentsInCurrentShift.filter((inv) => (inv.partialRefundAmount || 0) > 0).length;

  const totalShiftSales = Math.max(
    0,
    subtractMoney(
      addMoney(sumMoney(completedOrders.map((inv) => getEffectiveOrderTotal(inv))), priorShiftExchangeCashIn),
      priorShiftPartialRefundTotal
    )
  );
  const totalCashOutflows = sumMoney([
    params.totalExpensesAndPayouts,
    priorShiftCashRefundOutflow,
    sameShiftPartialCashOutflow,
    priorShiftPartialCashOutflow,
  ]);
  const expectedCashInDrawer = subtractMoney(
    addMoney(params.openingFloat, cashSales),
    totalCashOutflows
  );
  // Countable tenders physically reconciled by cashier at shift close (Cash drawer + Card/Fawry + Wallets/Aman)
  // Deferred/receivable settlements (Tabby, Tamara, Store Credit, External Aggregators) are tracked separately.
  const totalExpectedAllMethods = sumMoney([
    expectedCashInDrawer,
    visaSales,
    instapaySales,
  ]);

  return {
    completedOrders,
    refundedOrders,
    cashSales,
    visaSales,
    madaSales,
    applePaySales,
    stcPaySales,
    instapaySales,
    vodafoneCashSales,
    fawrySales,
    amanSales,
    tabbySales,
    tamaraSales,
    creditSales,
    aggregatorSales,
    taxTotalCollected,
    serviceChargeCollected,
    taxExemptSalesTotal,
    refundsTotal,
    refundsCount,
    totalShiftSales,
    expectedCashInDrawer,
    totalExpectedAllMethods,
  };
}

export function closeShiftSessionAndBuildZReport(params: {
  orders: readonly Invoice[];
  zReports: readonly ShiftZReport[];
  branchName: string;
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
      ? Math.max(0.25, Math.round(((closedNowMs - openedMs) / 3_600_000) * 100) / 100)
      : undefined;

  clearActiveShiftSession();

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
    branch: params.branchName,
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
