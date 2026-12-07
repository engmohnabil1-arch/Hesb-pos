import { Invoice, ShiftZReport } from '../types/Invoice';
import { addMoney, percentOfMoney, roundMoney, subtractMoney, sumMoney } from '../utils/money';
import {
  doesRecordMatchBranch,
  getEffectiveOrderTax,
  getEffectiveOrderTotal,
  getLastClosedShiftTimestampMs,
  getOrderCreditReceivable,
  resolveInvoiceTimestampMs,
  resolvePartialRefundTimestampMs,
  resolveRefundTimestampMs,
} from '../utils/accountingEngine';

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
  aggregatorCommissionTotal: number;
  aggregatorNetTotal: number;
  aggregatorOrdersCount: number;
  taxTotalCollected: number;
  serviceChargeCollected: number;
  taxExemptSalesTotal: number;
  refundsTotal: number;
  refundsCount: number;
  creditNotesCount: number;
  /** Credit opened by returns inside the shift (a liability, never cash). */
  storeCreditOpenedTotal: number;
  /** Credit redeemed on invoices inside the shift. */
  storeCreditRedeemedTotal: number;
  totalShiftSales: number;
  expectedCashInDrawer: number;
  totalExpectedAllMethods: number;
}

export function calculateShiftExpectedSummary(params: {
  orders: readonly Invoice[];
  zReports: readonly ShiftZReport[];
  branchName: string;
  branchId?: string;
  openingFloat: number;
  totalExpensesAndPayouts: number;
}): ShiftExpectedSummary {
  const lastClosedShiftMs = getLastClosedShiftTimestampMs(
    params.zReports,
    params.branchName,
    params.branchId
  );

  const currentShiftOrders = params.orders.filter((invoice) => {
    if (!doesRecordMatchBranch(invoice, params.branchName, params.branchId)) return false;
    if (lastClosedShiftMs > 0) {
      const orderTs = resolveInvoiceTimestampMs(invoice);
      if (Number.isFinite(orderTs)) {
        return orderTs > lastClosedShiftMs;
      }
      return false;
    }
    return true;
  });

  const priorShiftRefundsInCurrentShift = params.orders.filter((invoice) => {
    if (invoice.status !== 'refunded' || invoice.isRefundCreditNote) return false;
    if (!doesRecordMatchBranch(invoice, params.branchName, params.branchId)) return false;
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
    if (!doesRecordMatchBranch(invoice, params.branchName, params.branchId)) return false;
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
  const creditNotesCount =
    currentShiftOrders.filter((inv) => inv.status === 'refunded' && Boolean(inv.isRefundCreditNote))
      .length +
    priorShiftRefundsInCurrentShift.filter((inv) => Boolean(inv.creditNoteNumber)).length;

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
  let aggregatorCommissionTotal = 0;
  let aggregatorNetTotal = 0;
  let aggregatorOrdersCount = 0;
  let sameShiftPartialCashOutflow = 0;
  let sameShiftPartialRefundTotal = 0;
  let storeCreditOpenedTotal = 0;
  let storeCreditRedeemedTotal = 0;

  for (const invoice of completedOrders) {
    const isAggregator = Boolean(
      invoice.aggregatorPlatform && invoice.aggregatorPlatform !== 'direct'
    );
    if (isAggregator) {
      aggregatorOrdersCount++;
      const effTotal = getEffectiveOrderTotal(invoice);
      aggregatorSales = addMoney(aggregatorSales, effTotal);
      const comm = invoice.aggregatorCommissionAmount ?? percentOfMoney(effTotal, 15);
      aggregatorCommissionTotal = addMoney(aggregatorCommissionTotal, comm);
      aggregatorNetTotal = addMoney(
        aggregatorNetTotal,
        invoice.netAfterAggregatorCommission ?? subtractMoney(effTotal, comm)
      );
      continue;
    }

    // `exchangeAdditionalCash` belongs to the cash drawer of an exchange invoice. It used to be
    // booked as cash even when the extra was collected by card/Visa, inflating the expected cash.
    const exchangeExtraCash = Math.max(0, invoice.exchangeAdditionalCash || 0);
    const exchangeTender = String(invoice.paymentMethod || 'cash');
    if (exchangeExtraCash > 0) {
      if (exchangeTender === 'cash') {
        cashSales = addMoney(cashSales, exchangeExtraCash);
      } else if (exchangeTender === 'card') {
        cardOnlySales = addMoney(cardOnlySales, exchangeExtraCash);
      } else if (exchangeTender === 'instapay') {
        instapayOnlySales = addMoney(instapayOnlySales, exchangeExtraCash);
      } else if (exchangeTender === 'mada') {
        madaSales = addMoney(madaSales, exchangeExtraCash);
      } else if (exchangeTender === 'apple_pay') {
        applePaySales = addMoney(applePaySales, exchangeExtraCash);
      } else if (exchangeTender === 'stc_pay') {
        stcPaySales = addMoney(stcPaySales, exchangeExtraCash);
      } else if (exchangeTender === 'vodafone_cash' || exchangeTender === 'mobile_wallet') {
        vodafoneCashSales = addMoney(vodafoneCashSales, exchangeExtraCash);
      } else {
        cashSales = addMoney(cashSales, exchangeExtraCash);
      }
    }
    const partialCashOut = Math.max(0, invoice.partialRefundCashOutflow || 0);
    if (partialCashOut > 0) {
      sameShiftPartialCashOutflow = addMoney(sameShiftPartialCashOutflow, partialCashOut);
    }
    const partialRefundAmt = Math.max(0, invoice.partialRefundAmount || 0);
    if (partialRefundAmt > 0) {
      sameShiftPartialRefundTotal = addMoney(sameShiftPartialRefundTotal, partialRefundAmt);
    }
    // OWNER DECISION (store_credit): credit opened by a return in this shift, and credit redeemed
    // on an invoice in this shift. Both are liabilities moving, never cash in the drawer.
    const creditOpened = Math.max(0, invoice.storeCreditOpenedAmount || 0);
    if (creditOpened > 0) {
      storeCreditOpenedTotal = addMoney(storeCreditOpenedTotal, creditOpened);
    }
    const creditRedeemed = Math.max(0, invoice.storeCreditRedeemedAmount || 0);
    if (creditRedeemed > 0) {
      storeCreditRedeemedTotal = addMoney(storeCreditRedeemedTotal, creditRedeemed);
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
      // Never invent a 50/50 split: an invoice with no recorded split amounts is booked entirely
      // on the cash side only when it was really paid in cash (legacy records), otherwise we
      // would report cash that never entered the drawer.
      const recordedSplitCash =
        typeof invoice.splitCashAmount === 'number' && Number.isFinite(invoice.splitCashAmount)
          ? invoice.splitCashAmount
          : typeof invoice.splitCardAmount === 'number' && Number.isFinite(invoice.splitCardAmount)
          ? subtractMoney(invoice.total, invoice.splitCardAmount)
          : invoice.total;
      const splitCash = Math.min(invoice.total, Math.max(0, recordedSplitCash));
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
    // Only the cash tender actually enters the drawer; card/wallet exchanges are not cash-in.
    if (String(pInv.paymentMethod || 'cash') === 'cash') {
      priorShiftExchangeCashIn = addMoney(
        priorShiftExchangeCashIn,
        Math.max(0, pInv.exchangeAdditionalCash || 0)
      );
    }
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

  // NOTE: Do NOT subtract priorShiftPartialRefundTotal / priorShiftPartialTaxRefund from current shift sales/tax;
  // prior-shift orders belong to prior shifts' revenue/tax, while cash outflow is reconciled below in expectedCashInDrawer
  // and refunds issued in this shift are tracked in refundsTotal / refundsCount.
  const taxTotalCollected = Math.max(
    0,
    sumMoney(completedOrders.map((inv) => getEffectiveOrderTax(inv)))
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
    priorShiftPartialAdjustmentsInCurrentShift.filter((inv) => (inv.partialRefundAmount || 0) > 0)
      .length;

  const totalShiftSales = Math.max(
    0,
    addMoney(
      sumMoney(completedOrders.map((inv) => getEffectiveOrderTotal(inv))),
      priorShiftExchangeCashIn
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
  const totalExpectedAllMethods = sumMoney([expectedCashInDrawer, visaSales, instapaySales]);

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
    aggregatorCommissionTotal,
    aggregatorNetTotal,
    aggregatorOrdersCount,
    taxTotalCollected,
    serviceChargeCollected,
    taxExemptSalesTotal,
    refundsTotal,
    refundsCount,
    creditNotesCount,
    storeCreditOpenedTotal,
    storeCreditRedeemedTotal,
    totalShiftSales,
    expectedCashInDrawer,
    totalExpectedAllMethods,
  };
}
