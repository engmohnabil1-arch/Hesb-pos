import {
  CartItem,
  Expense,
  Invoice,
  ShiftZReport,
  getCartItemUnitPrice,
} from '../types/Invoice';
import {
  addMoney,
  multiplyMoney,
  roundMoney,
  subtractMoney,
  sumMoney,
} from './money';

export type TreasuryVaultId = 'cashier_drawer' | 'main_safe' | 'bank_account' | 'digital_wallet';

export function isExternalAggregatorOrder(order: Invoice): boolean {
  return Boolean(order.aggregatorPlatform && order.aggregatorPlatform !== 'direct');
}

export function isOrderCountableSale(order: Invoice): boolean {
  return order.status === 'completed' && !order.isRefundCreditNote;
}

export function getOrderItemUnitCost(item: CartItem): number {
  const matchedVariant = item.selectedVariantId
    ? item.product.variants?.find((v) => v.id === item.selectedVariantId)
    : undefined;
  if (matchedVariant && typeof matchedVariant.cost === 'number' && matchedVariant.cost >= 0) {
    return roundMoney(matchedVariant.cost);
  }
  return roundMoney(Math.max(0, item.product.cost || 0));
}

/** True when any line has no real cost yet (quick item with cost 0, or an estimated import cost). */
export function hasUnknownOrderCost(order: Invoice): boolean {
  return (order.items || []).some((item) => {
    if (item.product?.costEstimated) return true;
    const matchedVariant = item.selectedVariantId
      ? item.product?.variants?.find((v) => v.id === item.selectedVariantId)
      : undefined;
    if (matchedVariant?.costEstimated) return true;
    return getOrderItemUnitCost(item) <= 0;
  });
}

export function getOrderCOGS(order: Invoice): number {
  const rawCogs = sumMoney(
    order.items.map((item) => multiplyMoney(getOrderItemUnitCost(item), item.quantity))
  );
  const reversed = Math.max(0, order.partialRefundCogsReversed || 0);
  const exchangeAddedCogs = Math.max(0, order.exchangeAdditionalCogs || 0);
  return Math.max(0, addMoney(subtractMoney(rawCogs, reversed), exchangeAddedCogs));
}

export function getEffectiveOrderTotal(order: Invoice): number {
  const refundedPart = Math.max(0, order.partialRefundAmount || 0);
  const exchangeAdded = Math.max(0, order.exchangeAdditionalCash || 0);
  return Math.max(0, addMoney(subtractMoney(order.total || 0, refundedPart), exchangeAdded));
}

export function getEffectiveOrderTax(order: Invoice): number {
  const refundedTax = Math.max(0, order.partialRefundTaxAmount || 0);
  const exchangeAddedTax = Math.max(0, order.exchangeAdditionalTax || 0);
  return Math.max(0, addMoney(subtractMoney(order.taxAmount || 0, refundedTax), exchangeAddedTax));
}

/**
 * Canonical Net Operating Revenue (Ex-VAT & Ex-Delivery)
 * Equivalent across both tax_inclusive and tax_exclusive modes:
 * effectiveTotal - effectiveTax - deliveryFee
 */
export function getOrderNetRevenueExTaxAndDelivery(order: Invoice): number {
  const effectiveTotal = getEffectiveOrderTotal(order);
  const effectiveTax = getEffectiveOrderTax(order);
  const deliveryFee = Math.max(0, order.deliveryDetails?.deliveryFee || 0);
  return Math.max(0, subtractMoney(subtractMoney(effectiveTotal, effectiveTax), deliveryFee));
}

/**
 * Allocates an order's net ex-VAT item revenue proportionally across its line items
 * so category/product breakdowns reconcile 100% with invoice discounts & inclusive VAT.
 */
export function getOrderLineNetRevenueMap(order: Invoice): number[] {
  const items = order.items || [];
  if (items.length === 0) return [];

  const rawLines = items.map((item) =>
    multiplyMoney(getCartItemUnitPrice(item), Math.max(0, item.quantity || 0))
  );
  const rawItemsTotal = sumMoney(rawLines);
  const serviceCharge = Math.max(0, order.serviceChargeAmount || 0);
  const itemsNetRevenue = Math.max(
    0,
    subtractMoney(getOrderNetRevenueExTaxAndDelivery(order), serviceCharge)
  );

  if (rawItemsTotal <= 0 || itemsNetRevenue <= 0) {
    return items.map(() => 0);
  }

  const ratio = itemsNetRevenue / rawItemsTotal;
  const allocated = rawLines.map((lineRaw) => roundMoney(lineRaw * ratio));
  const allocatedSum = sumMoney(allocated);
  const drift = subtractMoney(itemsNetRevenue, allocatedSum);
  if (drift !== 0 && allocated.length > 0) {
    allocated[allocated.length - 1] = Math.max(
      0,
      addMoney(allocated[allocated.length - 1], drift)
    );
  }
  return allocated;
}

export function getOrderCashCollection(order: Invoice): number {
  if (isExternalAggregatorOrder(order) || order.status === 'refunded') return 0;

  let baseCash = 0;
  if (order.paymentMethod === 'cash') {
    baseCash = order.total || 0;
  } else if (order.paymentMethod === 'split') {
    baseCash = Math.min(
      order.total || 0,
      Math.max(0, order.splitCashAmount ?? roundMoney((order.total || 0) / 2))
    );
  } else if (order.paymentMethod === 'credit') {
    baseCash = Math.min(order.total || 0, Math.max(0, order.paidAmount ?? 0));
  }

  const exchangeAdded = Math.max(0, order.exchangeAdditionalCash || 0);
  const cashRefunded = Math.max(0, order.partialRefundCashOutflow || 0);
  return subtractMoney(addMoney(baseCash, exchangeAdded), cashRefunded);
}

export function getOrderCardCollection(order: Invoice): number {
  if (isExternalAggregatorOrder(order) || order.status === 'refunded') return 0;
  const pm = order.paymentMethod;
  const totalRefund = Math.max(0, order.partialRefundAmount || 0);
  const cashRefundOutflow = Math.max(0, order.partialRefundCashOutflow || 0);
  const nonCashRefund = Math.max(0, subtractMoney(totalRefund, cashRefundOutflow));

  if (pm === 'card' || pm === 'mada' || pm === 'apple_pay' || pm === 'fawry') {
    return Math.max(0, subtractMoney(order.total || 0, nonCashRefund));
  }
  if (pm === 'split') {
    const splitCash = Math.min(
      order.total || 0,
      Math.max(0, order.splitCashAmount ?? roundMoney((order.total || 0) / 2))
    );
    const splitCard =
      order.splitCardAmount !== undefined
        ? Math.max(0, order.splitCardAmount)
        : Math.max(0, subtractMoney(order.total || 0, splitCash));
    return Math.max(0, subtractMoney(splitCard, nonCashRefund));
  }
  return 0;
}

export function getOrderWalletCollection(order: Invoice): number {
  if (isExternalAggregatorOrder(order) || order.status === 'refunded') return 0;
  const pm = order.paymentMethod;
  if (
    pm === 'instapay' ||
    pm === 'vodafone_cash' ||
    pm === 'mobile_wallet' ||
    pm === 'stc_pay' ||
    pm === 'aman'
  ) {
    const totalRefund = Math.max(0, order.partialRefundAmount || 0);
    const cashRefundOutflow = Math.max(0, order.partialRefundCashOutflow || 0);
    const nonCashRefund = Math.max(0, subtractMoney(totalRefund, cashRefundOutflow));
    return Math.max(0, subtractMoney(order.total || 0, nonCashRefund));
  }
  return 0;
}

export function getOrderCreditReceivable(order: Invoice): number {
  if (isExternalAggregatorOrder(order) || order.status !== 'completed') return 0;
  if (order.paymentMethod !== 'credit') return 0;
  const paidNow = Math.max(0, order.paidAmount ?? 0);
  const baseDue =
    order.creditDueAmount !== undefined
      ? order.creditDueAmount
      : Math.max(0, subtractMoney(order.total || 0, paidNow));
  return Math.max(0, subtractMoney(baseDue, order.partialRefundAmount || 0));
}

/**
 * Raw material / supplier payable cash payouts are Balance Sheet settlements,
 * NOT P&L operating expenses (since sold goods are already expensed in COGS).
 */
export function isOperatingExpense(expense: Expense): boolean {
  return expense.category !== 'raw_materials' && expense.category !== 'green_beans';
}

export function isDrawerFundedExpense(expense: Expense): boolean {
  return (
    expense.vaultId === 'cashier_drawer' ||
    expense.paymentMethod === 'كاش من الدرج' ||
    expense.id.startsWith('exp-drawer-') ||
    expense.id.startsWith('exp-close-')
  );
}

export function getExpenseVaultId(expense: Expense): TreasuryVaultId {
  if (expense.vaultId) return expense.vaultId;
  if (isDrawerFundedExpense(expense)) return 'cashier_drawer';
  const pm = (expense.paymentMethod || '').toLowerCase();
  if (pm.includes('بنك') || pm.includes('فيزا') || pm.includes('bank') || pm.includes('شيك')) {
    return 'bank_account';
  }
  if (pm.includes('محفظ') || pm.includes('انستا') || pm.includes('instapay') || pm.includes('فودافون')) {
    return 'digital_wallet';
  }
  return 'main_safe';
}

export function parseZReportTimestampMs(zReport: ShiftZReport): number {
  if (zReport.createdAtIso) {
    const isoTs = Date.parse(zReport.createdAtIso);
    if (Number.isFinite(isoTs)) return isoTs;
  }
  const idStr = String(zReport.id || '').trim();
  const match = /^z(?:-report)?-(\d+)/.exec(idStr);
  if (match) {
    const ts = Number(match[1]);
    if (Number.isFinite(ts)) return ts;
  }
  const dateTs = zReport.date ? Date.parse(zReport.date) : NaN;
  return Number.isFinite(dateTs) ? dateTs : 0;
}

export function doesRecordMatchBranch(
  record: { branch?: string; branchId?: string },
  branchName?: string,
  branchId?: string,
  includeUnbranched: boolean = false
): boolean {
  // ACCOUNTING (audit H-07): a record booked against ANOTHER branch must never fall through to a
  // name comparison (renamed branch, duplicated name) and be counted in this branch's totals.
  if (branchId && record.branchId) {
    if (record.branchId !== branchId) return false;
    // Same ID: trust it unless the caller also knows the name and the record disagrees, which
    // means the record predates a rename — the ID is the authoritative key.
    return true;
  }
  if (branchId && !record.branchId && record.branch) {
    // Legacy record with a name but no ID: it can only belong here if the name matches.
    return Boolean(branchName) && record.branch === branchName;
  }
  if (branchName && record.branch) {
    return record.branch === branchName;
  }
  if (!record.branchId && !record.branch) {
    return includeUnbranched || (!branchName && !branchId);
  }
  return false;
}

export function getLastClosedShiftTimestampMs(
  zReports: readonly ShiftZReport[],
  branchName?: string,
  branchId?: string
): number {
  let lastClosedShiftMs = 0;
  for (const zReport of zReports) {
    if (!doesRecordMatchBranch(zReport, branchName, branchId)) continue;
    const ts = parseZReportTimestampMs(zReport);
    if (ts > lastClosedShiftMs) lastClosedShiftMs = ts;
  }
  return lastClosedShiftMs;
}

export function getExpenseTimestampMs(expense: Expense): number {
  if (expense.createdAtIso) {
    const isoTs = Date.parse(expense.createdAtIso);
    if (Number.isFinite(isoTs)) return isoTs;
  }
  const match = /^exp-(?:drawer|close|grn|sup|pay)?-?(\d{10,})/i.exec(String(expense.id || ''));
  if (match) {
    const idTs = Number(match[1]);
    if (Number.isFinite(idTs)) return idTs;
  }
  if (expense.date) {
    const parsed = Date.parse(expense.date);
    if (Number.isFinite(parsed)) return parsed;
  }
  return NaN;
}

export function resolveInvoiceTimestampMs(invoice: Invoice): number {
  if (invoice.createdAtIso) {
    const isoTs = Date.parse(invoice.createdAtIso);
    if (Number.isFinite(isoTs)) return isoTs;
  }
  const match = /^(?:ord|refund)-(?:[a-z]+-)?(\d+)/i.exec(String(invoice.id || ''));
  if (match) {
    const idTs = Number(match[1]);
    if (Number.isFinite(idTs)) return idTs;
  }
  const rawTs = String(invoice.timestamp || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(rawTs)) {
    const parsed = Date.parse(rawTs);
    if (Number.isFinite(parsed)) return parsed;
  }
  return NaN;
}

export function resolveRefundTimestampMs(invoice: Invoice): number {
  if (invoice.refundedAtIso) {
    const ts = Date.parse(invoice.refundedAtIso);
    if (Number.isFinite(ts)) return ts;
  }
  return resolveInvoiceTimestampMs(invoice);
}

export function resolvePartialRefundTimestampMs(invoice: Invoice): number {
  if (invoice.partialRefundAtIso) {
    const ts = Date.parse(invoice.partialRefundAtIso);
    if (Number.isFinite(ts)) return ts;
  }
  return resolveInvoiceTimestampMs(invoice);
}

export function getOpenShiftDrawerExpenses(
  expenses: readonly Expense[],
  zReports: readonly ShiftZReport[],
  branchName: string,
  branchId?: string
): Expense[] {
  const lastClosedShiftMs = getLastClosedShiftTimestampMs(zReports, branchName, branchId);
  return expenses.filter((expense) => {
    if (!isDrawerFundedExpense(expense)) return false;
    if (!doesRecordMatchBranch(expense, branchName, branchId)) return false;
    // ACCOUNTING (audit H-09/H-10): an exp-close-* row IS the closing shift's own drawer outflow
    // and it is written a moment AFTER that shift's Z-report timestamp. The date filter below
    // therefore saw it as "newer than the last close" and charged it again to the next shift,
    // which opened with a phantom shortage. Closing rows never belong to an open shift.
    if (expense.id.startsWith('exp-close-')) return false;
    if (lastClosedShiftMs > 0) {
      const ts = getExpenseTimestampMs(expense);
      return Number.isFinite(ts) && ts > lastClosedShiftMs;
    }
    return true;
  });
}


/**
 * Audit M-08/A-15: legacy rows stored a human Arabic timestamp ("اليوم 10:30 م" / "أمس 01:12 ص")
 * instead of an ISO instant. Parsing "اليوم" and "أمس" relative to the moment the report is
 * opened silently re-dated yesterday's sales to today once the clock rolled over, and "اليوم"
 * rows from last week landed in today's report. When the record is found in a dated ledger we
 * now recover the real day from the ledger key and keep only the time-of-day from the label;
 * if nothing can be recovered the record is returned unbranched (null) instead of being guessed.
 */
function resolveArabicLabelDay(raw: string, anchor?: string | null): Date | null {
  const timeMatch = /(\d{1,2}):(\d{2})/.exec(raw);
  const anchorDate = anchor ? new Date(anchor) : null;
  const base =
    anchorDate && !Number.isNaN(anchorDate.getTime()) ? new Date(anchorDate) : null;
  if (!base) return null;
  if (timeMatch) {
    base.setHours(Number(timeMatch[1]), Number(timeMatch[2]), 0, 0);
  }
  if (raw.includes('أمس') || raw.includes('امس')) {
    base.setDate(base.getDate() - 1);
  }
  return Number.isNaN(base.getTime()) ? null : base;
}

export function resolveCanonicalOrderDate(
  order: Invoice,
  dayAnchorIso?: string | null
): Date | null {
  if (order.createdAtIso) {
    const d = new Date(order.createdAtIso);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const match = /^(?:ord|refund)-(?:[a-z]+-)?(\d{10,})/i.exec(String(order.id || ''));
  if (match) {
    const d = new Date(Number(match[1]));
    if (!Number.isNaN(d.getTime())) return d;
  }
  const raw = (order.timestamp || '').trim();
  if (!raw) return null;
  if (raw.includes('اليوم') || raw.includes('أمس') || raw.includes('امس')) {
    return resolveArabicLabelDay(raw, dayAnchorIso);
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
}

export function resolveCanonicalExpenseDate(
  expense: Expense,
  dayAnchorIso?: string | null
): Date | null {
  if (expense.createdAtIso) {
    const d = new Date(expense.createdAtIso);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const raw = (expense.date || '').trim();
  if (!raw) return null;
  if (raw.includes('اليوم') || raw.includes('أمس') || raw.includes('امس')) {
    return resolveArabicLabelDay(raw, dayAnchorIso);
  }
  const parsed = new Date(raw);
  return !Number.isNaN(parsed.getTime()) ? parsed : null;
}
