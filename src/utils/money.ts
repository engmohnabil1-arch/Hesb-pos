export interface InvoiceTotalsInput {
  subtotal: number;
  taxExemptSubtotal?: number;
  discountPercent?: number;
  cashbackDiscount?: number;
  taxRatePercent?: number;
  taxPricingMode?: 'tax_inclusive' | 'tax_exclusive';
  serviceChargePercent?: number;
  enableServiceCharge?: boolean;
  serviceChargeTaxable?: boolean;
  deliveryTaxable?: boolean;
  deliveryFee?: number;
}

export interface InvoiceTotalsResult {
  subtotal: number;
  safeDiscountPercent: number;
  percentageDiscountAmount: number;
  cashbackDiscountAmount: number;
  discountAmount: number;
  taxableAmount: number;
  serviceChargeAmount: number;
  taxAmount: number;
  deliveryAmount: number;
  total: number;
}

export interface CashPaymentBreakdown {
  tendered: number;
  isUnderpaid: boolean;
  shortfall: number;
  change: number;
}

export interface SplitPaymentBreakdown {
  cashAmount: number;
  cardAmount: number;
  isValid: boolean;
}

export interface CreditPaymentBreakdown {
  paidNow: number;
  creditDue: number;
  isValid: boolean;
}

export function toCents(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Number.EPSILON) * 100);
}

export function fromCents(cents: number): number {
  if (!Number.isFinite(cents)) return 0;
  return Math.round(cents) / 100;
}

export function roundMoney(amount: number): number {
  return fromCents(toCents(amount));
}

export function roundQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 0;
  return Math.round((quantity + Number.EPSILON) * 1000) / 1000;
}

export function addMoney(left: number, right: number): number {
  return fromCents(toCents(left) + toCents(right));
}

export function subtractMoney(left: number, right: number): number {
  return fromCents(toCents(left) - toCents(right));
}

export function multiplyMoney(unitAmount: number, quantity: number): number {
  if (!Number.isFinite(unitAmount) || !Number.isFinite(quantity)) return 0;
  return fromCents(Math.round(toCents(unitAmount) * quantity));
}

export function sumMoney(amounts: readonly number[]): number {
  let totalCents = 0;
  for (const amount of amounts) {
    totalCents += toCents(amount);
  }
  return fromCents(totalCents);
}

export function percentOfMoney(baseAmount: number, percent: number): number {
  if (!Number.isFinite(baseAmount) || !Number.isFinite(percent)) return 0;
  const boundedPercent = Math.max(0, percent);
  return fromCents(Math.round((toCents(baseAmount) * boundedPercent) / 100));
}

export function calculateInvoiceTotals(input: InvoiceTotalsInput): InvoiceTotalsResult {
  const subtotal = roundMoney(Math.max(0, input.subtotal));
  const rawTaxExempt = roundMoney(Math.min(subtotal, Math.max(0, input.taxExemptSubtotal ?? 0)));
  const safeDiscountPercent = Math.min(100, Math.max(0, input.discountPercent ?? 0));
  const percentageDiscountAmount = percentOfMoney(subtotal, safeDiscountPercent);
  const maxRemainingAfterPct = Math.max(0, subtractMoney(subtotal, percentageDiscountAmount));
  const cashbackDiscountAmount = Math.min(
    roundMoney(Math.max(0, input.cashbackDiscount ?? 0)),
    maxRemainingAfterPct
  );
  const discountAmount = addMoney(percentageDiscountAmount, cashbackDiscountAmount);
  const netAfterDiscount = Math.max(0, subtractMoney(subtotal, discountAmount));

  const effectiveServicePercent =
    input.enableServiceCharge && (input.serviceChargePercent ?? 0) > 0
      ? Math.max(0, input.serviceChargePercent ?? 0)
      : 0;
  const serviceChargeAmount =
    effectiveServicePercent > 0 ? percentOfMoney(netAfterDiscount, effectiveServicePercent) : 0;

  const effectiveTaxRate = Math.max(0, input.taxRatePercent ?? 0);
  const taxMode = input.taxPricingMode ?? 'tax_exclusive';
  const deliveryAmount = roundMoney(Math.max(0, input.deliveryFee ?? 0));

  const taxExemptRatio = subtotal > 0 ? Math.min(1, rawTaxExempt / subtotal) : 0;
  const exemptAfterDiscount =
    rawTaxExempt > 0
      ? Math.min(netAfterDiscount, roundMoney(netAfterDiscount * taxExemptRatio))
      : 0;
  const netTaxablePortion = Math.max(0, subtractMoney(netAfterDiscount, exemptAfterDiscount));
  const taxableService = input.serviceChargeTaxable ? serviceChargeAmount : 0;
  const taxableDelivery = input.deliveryTaxable ? deliveryAmount : 0;
  const combinedTaxableBase = addMoney(
    addMoney(netTaxablePortion, taxableService),
    taxableDelivery
  );

  let taxableAmount = combinedTaxableBase;
  let taxAmount = 0;

  if (effectiveTaxRate > 0 && combinedTaxableBase > 0) {
    if (taxMode === 'tax_inclusive') {
      const taxDivisor = 1 + effectiveTaxRate / 100;
      const baseWithoutVat = roundMoney(combinedTaxableBase / taxDivisor);
      taxAmount = Math.max(0, subtractMoney(combinedTaxableBase, baseWithoutVat));
      taxableAmount = baseWithoutVat;
      const total = addMoney(addMoney(netAfterDiscount, serviceChargeAmount), deliveryAmount);
      return {
        subtotal,
        safeDiscountPercent,
        percentageDiscountAmount,
        cashbackDiscountAmount,
        discountAmount,
        taxableAmount,
        serviceChargeAmount,
        taxAmount,
        deliveryAmount,
        total,
      };
    }
    taxAmount = percentOfMoney(taxableAmount, effectiveTaxRate);
  }

  const total = addMoney(addMoney(addMoney(netAfterDiscount, taxAmount), serviceChargeAmount), deliveryAmount);

  return {
    subtotal,
    safeDiscountPercent,
    percentageDiscountAmount,
    cashbackDiscountAmount,
    discountAmount,
    taxableAmount,
    serviceChargeAmount,
    taxAmount,
    deliveryAmount,
    total,
  };
}

export function calculateCashChange(totalDue: number, rawTendered: number | null): CashPaymentBreakdown {
  const safeTotal = roundMoney(Math.max(0, totalDue));
  if (rawTendered === null || !Number.isFinite(rawTendered)) {
    return {
      tendered: safeTotal,
      isUnderpaid: false,
      shortfall: 0,
      change: 0,
    };
  }
  const tendered = roundMoney(rawTendered);
  const totalCents = toCents(safeTotal);
  const tenderedCents = toCents(tendered);
  if (tenderedCents < totalCents) {
    return {
      tendered,
      isUnderpaid: true,
      shortfall: fromCents(totalCents - tenderedCents),
      change: 0,
    };
  }
  return {
    tendered,
    isUnderpaid: false,
    shortfall: 0,
    change: fromCents(tenderedCents - totalCents),
  };
}

export function calculateSplitPayment(totalDue: number, cashInput: number): SplitPaymentBreakdown {
  const safeTotal = roundMoney(Math.max(0, totalDue));
  const safeCash = roundMoney(Math.max(0, cashInput));
  const totalCents = toCents(safeTotal);
  const cashCents = toCents(safeCash);
  const isValid = cashCents > 0 && cashCents < totalCents;
  return {
    cashAmount: safeCash,
    cardAmount: isValid ? fromCents(totalCents - cashCents) : 0,
    isValid,
  };
}

export function calculateCreditDue(totalDue: number, paidNowInput: number): CreditPaymentBreakdown {
  const safeTotal = roundMoney(Math.max(0, totalDue));
  const safePaidNow = roundMoney(Math.max(0, paidNowInput));
  const totalCents = toCents(safeTotal);
  const paidCents = toCents(safePaidNow);
  const isValid = totalCents > 0 && paidCents < totalCents;
  return {
    paidNow: safePaidNow,
    creditDue: isValid ? fromCents(totalCents - paidCents) : 0,
    isValid,
  };
}

export function calculatePartialRefundTotals(
  unitPricesAndQtys: readonly { unitPrice: number; quantity: number }[]
): number {
  let cents = 0;
  for (const line of unitPricesAndQtys) {
    if (line.quantity > 0 && line.unitPrice > 0) {
      cents += toCents(multiplyMoney(line.unitPrice, line.quantity));
    }
  }
  return fromCents(cents);
}

/**
 * Calculates proportional refund value respecting invoice-level discounts, VAT, and service charge.
 * Excludes non-refundable delivery fees from item proportionality.
 */
export function calculateProportionalRefundAmount(params: {
  orderTotal: number;
  deliveryFee?: number;
  itemsRawSubtotal: number;
  returnedRawAmount: number;
}): number {
  const safeReturnedRaw = roundMoney(Math.max(0, params.returnedRawAmount));
  if (safeReturnedRaw <= 0) return 0;

  const safeOrderTotal = roundMoney(Math.max(0, params.orderTotal));
  const safeDelivery = roundMoney(Math.max(0, params.deliveryFee || 0));
  const refundableItemsTotal = Math.max(0, subtractMoney(safeOrderTotal, safeDelivery));
  const safeItemsRawSubtotal = roundMoney(Math.max(0, params.itemsRawSubtotal));

  if (safeItemsRawSubtotal <= 0 || refundableItemsTotal <= 0) {
    return safeReturnedRaw;
  }

  const ratio = Math.min(1, safeReturnedRaw / safeItemsRawSubtotal);
  if (ratio >= 0.9999) {
    return refundableItemsTotal;
  }
  return roundMoney(refundableItemsTotal * ratio);
}

/**
 * Refund for a *subsequent* partial return on the same invoice.
 *
 * ACCOUNTING (audit M-14): the proportional refund above is correct for the first return, but it
 * was reused for every later one, so returning 25% of a discounted invoice four times paid back
 * more than the customer ever handed over. Each return now shares out the money that is still
 * un-refunded, weighted by the *remaining* raw item value, and a full return of the remaining
 * items settles the exact leftover — no rounding drift, no over-refund.
 */
export function calculateRemainingRefundAmount(params: {
  orderTotal: number;
  deliveryFee?: number;
  itemsRawSubtotal: number;
  alreadyRefundedAmount?: number;
  returnedRawAmount: number;
  remainingRawAmount: number;
}): number {
  const safeOrderTotal = roundMoney(Math.max(0, params.orderTotal));
  const safeDelivery = roundMoney(Math.max(0, params.deliveryFee || 0));
  const refundableItemsTotal = Math.max(0, subtractMoney(safeOrderTotal, safeDelivery));
  const alreadyRefunded = Math.min(
    refundableItemsTotal,
    roundMoney(Math.max(0, params.alreadyRefundedAmount || 0))
  );
  const remainingRefundable = Math.max(0, subtractMoney(refundableItemsTotal, alreadyRefunded));
  if (remainingRefundable <= 0) return 0;

  const returnedRaw = roundMoney(Math.max(0, params.returnedRawAmount));
  if (returnedRaw <= 0) return 0;

  const remainingRaw = roundMoney(Math.max(0, params.remainingRawAmount));
  // Returning everything that is left closes the invoice: hand back the exact remaining money.
  if (remainingRaw <= 0 || returnedRaw >= remainingRaw) {
    return remainingRefundable;
  }
  return roundMoney(remainingRefundable * (returnedRaw / remainingRaw));
}

export function calculateProportionalRefundBreakdown(params: {
  orderTotal: number;
  orderTaxAmount?: number;
  deliveryFee?: number;
  itemsRawSubtotal: number;
  returnedRawAmount: number;
}): { refundTotal: number; refundTax: number } {
  const refundTotal = calculateProportionalRefundAmount(params);
  if (refundTotal <= 0) return { refundTotal: 0, refundTax: 0 };

  const safeDelivery = roundMoney(Math.max(0, params.deliveryFee || 0));
  const refundableTotal = Math.max(0, subtractMoney(Math.max(0, params.orderTotal), safeDelivery));
  const safeTax = roundMoney(Math.max(0, params.orderTaxAmount || 0));
  if (refundableTotal <= 0 || safeTax <= 0) {
    return { refundTotal, refundTax: 0 };
  }

  const ratio = Math.min(1, refundTotal / refundableTotal);
  const refundTax = ratio >= 0.9999 ? safeTax : roundMoney(safeTax * ratio);
  return { refundTotal, refundTax };
}

export function calculateInstantExchangeDiff(
  replacementUnitPrice: number,
  replacementQty: number,
  refundValue: number
): { replacementTotal: number; netDifference: number } {
  const replacementTotal = multiplyMoney(replacementUnitPrice, Math.max(0, replacementQty));
  const netDifference = subtractMoney(replacementTotal, Math.max(0, refundValue));
  return { replacementTotal, netDifference };
}
