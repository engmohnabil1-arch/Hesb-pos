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
import { BusinessActivityMode, CartItemSelectedModifier, Product, ProductVariant } from '../types/Product';
import { UserRole } from '../types/User';
import {
  addMoney,
  calculateCashChange,
  calculateCreditDue,
  calculateInvoiceTotals,
  calculateSplitPayment,
  multiplyMoney,
  roundMoney,
  subtractMoney,
  sumMoney,
} from '../utils/money';
import {
  commitOrderStockDeduction,
  rollbackStockSnapshot,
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
}

export interface AtomicSaleResult {
  ok: boolean;
  invoice?: Invoice;
  nextProducts?: Product[];
  errorMessage?: string;
}

export interface ShiftExpectedSummary {
  completedOrders: Invoice[];
  cashSales: number;
  visaSales: number;
  instapaySales: number;
  /** Outstanding credit (آجل) debt of the shift — reported, never in the till. */
  creditDueSales: number;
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
  if (product.stock <= 0 || customQuantity <= 0) {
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
    quantity: Number(customQuantity.toFixed(3)),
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
  const totalProductQtyInCart = currentCart
    .filter((cartItem) => cartItem.product.id === product.id)
    .reduce((sum, cartItem) => sum + cartItem.quantity, 0);

  if (totalProductQtyInCart + customQuantity > product.stock) {
    return [...currentCart];
  }

  if (existingLine) {
    return currentCart.map((cartItem) =>
      getCartItemLineKey(cartItem) === lineKey
        ? { ...cartItem, quantity: Number((cartItem.quantity + customQuantity).toFixed(3)) }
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
    const nextQty = Number((cartItem.quantity + delta).toFixed(3));
    if (nextQty > cartItem.product.stock) {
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
    const boundedQty = Math.min(cartItem.product.stock, Number(exactQuantity.toFixed(3)));
    return { ...cartItem, quantity: boundedQty };
  });
}

export function removeCartLine(currentCart: readonly CartItem[], lineKey: string): CartItem[] {
  return currentCart.filter((cartItem) => getCartItemLineKey(cartItem) !== lineKey);
}

/**
 * Sum of the lines that are legally exempt from VAT.
 */
export function sumTaxExemptLineAmounts(items: readonly CartItem[]): number {
  return sumMoney(
    items
      .filter((cartItem) => cartItem.product?.isTaxExempt)
      .map((cartItem) => multiplyMoney(getCartItemUnitPrice(cartItem), cartItem.quantity))
  );
}

export function calculateCartFinancials(input: PosCartCalculationInput) {
  const subtotal = sumMoney(
    input.cart.map((cartItem) => multiplyMoney(getCartItemUnitPrice(cartItem), cartItem.quantity))
  );
  const deliveryFee = input.orderType === 'delivery' ? input.deliveryFee : 0;
  return calculateInvoiceTotals({
    subtotal,
    discountPercent: input.discountPercent,
    cashbackDiscount: input.redeemedCashbackEgp,
    taxRatePercent: input.taxRatePercent,
    taxPricingMode: input.taxPricingMode,
    serviceChargePercent: input.serviceChargePercent,
    enableServiceCharge: input.enableServiceCharge,
    deliveryFee,
    taxExemptAmount: sumTaxExemptLineAmounts(input.cart),
  });
}

/**
 * Totals for one part of a split-by-items bill.
 *
 * It must run through the very same engine as the full invoice — otherwise
 * the amount shown to the customer and the amount stored on the invoice drift
 * apart by a piastre (and by a whole VAT percentage when the store prices
 * tax-inclusive).
 */
export function calculateSplitItemsInvoiceTotals(params: {
  paidItems: readonly CartItem[];
  discountPercent: number;
  taxRatePercent: number;
  taxPricingMode?: 'tax_inclusive' | 'tax_exclusive';
  cashbackDiscount?: number;
  serviceChargePercent?: number;
  enableServiceCharge?: boolean;
  deliveryFee?: number;
}) {
  const subtotal = sumMoney(
    params.paidItems.map((cartItem) => multiplyMoney(getCartItemUnitPrice(cartItem), cartItem.quantity))
  );
  return calculateInvoiceTotals({
    subtotal,
    discountPercent: params.discountPercent,
    cashbackDiscount: params.cashbackDiscount ?? 0,
    taxRatePercent: params.taxRatePercent,
    taxPricingMode: params.taxPricingMode,
    serviceChargePercent: params.serviceChargePercent,
    enableServiceCharge: params.enableServiceCharge,
    deliveryFee: params.deliveryFee ?? 0,
    taxExemptAmount: sumTaxExemptLineAmounts(params.paidItems),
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
  saleCommitLockUntilMs = nowMs + 400;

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


  if (financials.total <= 0) {
    return { ok: false, errorMessage: 'إجمالي الفاتورة يجب أن يكون أكبر من صفر.' };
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
  if (
    params.paymentMethod === 'split' &&
    addMoney(splitBreakdown.cashAmount, splitBreakdown.cardAmount) !== financials.total
  ) {
    return { ok: false, errorMessage: 'مجموع الدفع المختلط لا يساوي إجمالي الفاتورة.' };
  }

  const creditBreakdown = calculateCreditDue(
    financials.total,
    parseFloat(params.creditPaidNowRaw) || 0
  );
  if (params.paymentMethod === 'credit' && !creditBreakdown.isValid) {
    return { ok: false, errorMessage: 'بيانات البيع الآجل غير صالحة.' };
  }

  const actualPaid =
    params.paymentMethod === 'cash'
      ? cashBreakdown.tendered
      : params.paymentMethod === 'credit'
      ? creditBreakdown.paidNow
      : financials.total;

  const existingOrder = params.editingOrderNumber
    ? params.existingInvoices.find((inv) => inv.orderNumber === params.editingOrderNumber) || null
    : null;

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
  });

  const stockCommit = commitOrderStockDeduction({
    products: params.products,
    order: builtInvoice,
    existingOrder,
    transactionKey: existingOrder
      ? `edit:${builtInvoice.orderNumber}:${Date.now()}`
      : `sale:${builtInvoice.orderNumber}`,
  });

  if (!stockCommit.ok) {
    rollbackStockSnapshot(stockCommit.previousSnapshot);
    return {
      ok: false,
      nextProducts: stockCommit.previousSnapshot,
      errorMessage: stockCommit.errorMessage || 'تعذر خصم المخزون — تم التراجع عن العملية.',
    };
  }

  return {
    ok: true,
    invoice: builtInvoice,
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
 * How one invoice is split across the money channels.
 *
 * This is the SINGLE source of truth for "which till did this money land in".
 * The Z report, the daily financial report and the executive charts used to
 * each carry their own payment-method switch, so the same invoice was counted
 * as "visa" in one report and as "nothing at all" in the other.
 */
export interface InvoicePaymentChannels {
  /** Physical cash that must be in the drawer. */
  cash: number;
  /** Card / POS / electronic card rails. */
  card: number;
  /** Mobile wallets (InstaPay, Vodafone Cash, STC Pay, Aman, …). */
  wallet: number;
  /** Part of a credit sale that was actually paid today. */
  creditPaidNow: number;
  /** Outstanding debt of a credit sale. */
  creditDue: number;
  /** The invoice total, exactly as stored. */
  total: number;
}

export const CARD_PAYMENT_METHODS: readonly PaymentMethod[] = [
  'card',
  'fawry',
  'apple_pay',
  'mada',
];

export const WALLET_PAYMENT_METHODS: readonly PaymentMethod[] = [
  'instapay',
  'vodafone_cash',
  'mobile_wallet',
  'stc_pay',
  'aman',
];

export function classifyInvoicePaymentChannels(invoice: Invoice): InvoicePaymentChannels {
  const total = roundMoney(Math.max(0, invoice.total ?? 0));
  const empty: InvoicePaymentChannels = {
    cash: 0,
    card: 0,
    wallet: 0,
    creditPaidNow: 0,
    creditDue: 0,
    total,
  };

  if (invoice.paymentMethod === 'cash') {
    return { ...empty, cash: total };
  }

  if (invoice.paymentMethod === 'split') {
    // Never invent a 50/50 split: derive the missing side from the invoice
    // total so cash + card always reconciles to the exact total.
    const storedCash = invoice.splitCashAmount;
    const cash = roundMoney(Math.max(0, storedCash ?? 0));
    const storedCard = invoice.splitCardAmount;
    const card =
      storedCard !== undefined && storedCard !== null
        ? roundMoney(Math.max(0, storedCard))
        : Math.max(0, subtractMoney(total, cash));
    return { ...empty, cash, card };
  }

  if (invoice.paymentMethod === 'credit') {
    const paidNow = roundMoney(Math.max(0, invoice.paidAmount ?? 0));
    const due =
      invoice.creditDueAmount !== undefined && invoice.creditDueAmount !== null
        ? roundMoney(Math.max(0, invoice.creditDueAmount))
        : Math.max(0, subtractMoney(total, paidNow));
    return { ...empty, cash: paidNow, creditPaidNow: paidNow, creditDue: due };
  }

  if (CARD_PAYMENT_METHODS.includes(invoice.paymentMethod)) {
    return { ...empty, card: total };
  }

  if (WALLET_PAYMENT_METHODS.includes(invoice.paymentMethod)) {
    return { ...empty, wallet: total };
  }

  // Unknown method: keep it visible in the card bucket instead of dropping it.
  return { ...empty, card: total };
}

export function calculateShiftExpectedSummary(params: {
  orders: readonly Invoice[];
  zReports: readonly ShiftZReport[];
  branchName: string;
  openingFloat: number;
  totalExpensesAndPayouts: number;
}): ShiftExpectedSummary {
  let lastClosedShiftMs = 0;
  for (const zReport of params.zReports) {
    if (zReport.branch && zReport.branch !== params.branchName) continue;
    const match = /^z-(\d+)/.exec(String(zReport.id || ''));
    if (match) {
      const ts = Number(match[1]);
      if (Number.isFinite(ts) && ts > lastClosedShiftMs) lastClosedShiftMs = ts;
    }
  }

  const completedOrders = params.orders.filter((invoice) => {
    if (invoice.status !== 'completed') return false;
    if (invoice.branch && invoice.branch !== params.branchName) return false;
    if (lastClosedShiftMs > 0) {
      let orderTs = invoice.createdAtIso ? Date.parse(invoice.createdAtIso) : NaN;
      if (!Number.isFinite(orderTs)) {
        const match = /^ord-(\d+)/.exec(String(invoice.id || ''));
        if (match) orderTs = Number(match[1]);
      }
      if (Number.isFinite(orderTs) && orderTs <= lastClosedShiftMs) return false;
    }
    return true;
  });

  const channels = completedOrders.map((invoice) => classifyInvoicePaymentChannels(invoice));

  const cashSales = sumMoney(channels.map((c) => c.cash));
  const visaSales = sumMoney(channels.map((c) => c.card));
  const instapaySales = sumMoney(channels.map((c) => c.wallet));
  const creditDueSales = sumMoney(channels.map((c) => c.creditDue));

  // The shift sales are the sum of the invoice totals — to the piastre.
  // Credit sales are part of them; only the part that was not collected today
  // stays as a receivable, and it is reported separately below.
  const totalShiftSales = sumMoney(completedOrders.map((invoice) => invoice.total));

  const expectedCashInDrawer = subtractMoney(
    addMoney(params.openingFloat, cashSales),
    params.totalExpensesAndPayouts
  );
  const totalExpectedAllMethods = addMoney(
    addMoney(expectedCashInDrawer, visaSales),
    instapaySales
  );

  return {
    completedOrders,
    cashSales,
    visaSales,
    instapaySales,
    creditDueSales,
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

  clearActiveShiftSession();

  return {
    id: `z-${Date.now()}`,
    shiftNumber,
    date: new Date().toLocaleString('ar-EG', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }),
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
    creditDueTotal: expected.creditDueSales,
    totalExpectedAllMethods: expected.totalExpectedAllMethods,
    totalActualAllMethods: totalEnteredAll,
    totalDifferenceAllMethods,
    ordersCount: expected.completedOrders.length,
    totalShiftSales: expected.totalShiftSales,
    notes:
      params.notes.trim() ||
      (params.expensesSummary
        ? `مصاريف الوردية: ${params.expensesSummary}`
        : 'تقفيل وتسليم الوردية اليومية'),
  };
}
