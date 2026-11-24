export interface InvoiceTotalsInput {
  subtotal: number;
  discountPercent?: number;
  cashbackDiscount?: number;
  taxRatePercent?: number;
  taxPricingMode?: 'tax_inclusive' | 'tax_exclusive';
  serviceChargePercent?: number;
  enableServiceCharge?: boolean;
  deliveryFee?: number;
  /**
   * Part of the subtotal that is legally exempt from VAT (Egypt: some
   * food items / medicines / books are taxed differently).
   *
   * The invoice-level discount is allocated between the taxable and the
   * exempt portions proportionally, so the VAT base never includes an
   * exempt line. Before this field existed the whole subtotal was taxed
   * while the ZATCA/ETA XML exempted the same lines — the printed invoice
   * and the e-invoice disagreed on the total.
   */
  taxExemptAmount?: number;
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
  const subtotalCents = toCents(Math.max(0, input.subtotal));
  const subtotal = fromCents(subtotalCents);

  const safeDiscountPercent = Math.min(100, Math.max(0, input.discountPercent ?? 0));
  const percentageDiscountAmount = percentOfMoney(subtotal, safeDiscountPercent);

  // The cashback can never eat more than what is left after the percentage.
  const maxRemainingAfterPct = Math.max(0, subtractMoney(subtotal, percentageDiscountAmount));
  const cashbackDiscountAmount = Math.min(
    roundMoney(Math.max(0, input.cashbackDiscount ?? 0)),
    maxRemainingAfterPct
  );
  const discountAmount = addMoney(percentageDiscountAmount, cashbackDiscountAmount);

  // --- Split the subtotal into a taxable base and an exempt base ----------
  const exemptCents = Math.min(
    subtotalCents,
    Math.max(0, toCents(Math.max(0, input.taxExemptAmount ?? 0)))
  );
  const taxableGrossCents = subtotalCents - exemptCents;

  // The invoice discount is shared between both bases proportionally, so the
  // exempt portion is discounted by exactly the same ratio as the taxable one.
  const discountCents = toCents(discountAmount);
  const taxableDiscountCents =
    subtotalCents > 0 ? Math.round((discountCents * taxableGrossCents) / subtotalCents) : 0;
  const taxableBase = fromCents(Math.max(0, taxableGrossCents - taxableDiscountCents));

  const exemptBase = fromCents(
    Math.max(0, exemptCents - Math.max(0, discountCents - taxableDiscountCents))
  );
  const netAfterDiscount = addMoney(taxableBase, exemptBase);

  const effectiveServicePercent =
    input.enableServiceCharge && (input.serviceChargePercent ?? 0) > 0
      ? Math.max(0, input.serviceChargePercent ?? 0)
      : 0;

  const effectiveTaxRate = Math.max(0, input.taxRatePercent ?? 0);
  const taxMode = input.taxPricingMode ?? 'tax_exclusive';
  const deliveryAmount = roundMoney(Math.max(0, input.deliveryFee ?? 0));

  let taxableAmount = taxableBase;
  let taxAmount = 0;

  if (effectiveTaxRate > 0 && taxableGrossCents > 0) {
    if (taxMode === 'tax_inclusive') {
      // The price already carries the VAT: extract it from the taxable base.
      const taxDivisor = 1 + effectiveTaxRate / 100;
      const baseWithoutVat = roundMoney(taxableBase / taxDivisor);
      taxAmount = Math.max(0, subtractMoney(taxableBase, baseWithoutVat));
      taxableAmount = baseWithoutVat;
    } else {
      taxAmount = percentOfMoney(taxableAmount, effectiveTaxRate);
    }
  }

  // Service charge is computed on the discounted net, then added on top.
  const serviceChargeAmount =
    effectiveServicePercent > 0
      ? percentOfMoney(netAfterDiscount, effectiveServicePercent)
      : 0;

  const total = addMoney(
    addMoney(addMoney(taxableAmount, exemptBase), taxAmount),
    addMoney(serviceChargeAmount, deliveryAmount)
  );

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

export function calculateInstantExchangeDiff(
  replacementUnitPrice: number,
  replacementQty: number,
  refundValue: number
): { replacementTotal: number; netDifference: number } {
  const replacementTotal = multiplyMoney(replacementUnitPrice, Math.max(0, replacementQty));
  const netDifference = subtractMoney(replacementTotal, Math.max(0, refundValue));
  return { replacementTotal, netDifference };
}
