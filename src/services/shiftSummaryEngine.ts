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
    totalShiftSales,
    expectedCashInDrawer,
    totalExpectedAllMethods,
  };
}
