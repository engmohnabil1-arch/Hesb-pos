/**
 * First regression tests for the money path: invoice totals, tax modes,
 * payment breakdowns and shift drawer expectation.
 *
 * These cover pure functions only (no DOM, no Firestore, no device state).
 * Run with: bun run test
 */
import { createSuite } from './support';
import {
  calculateCashChange,
  calculateCreditDue,
  calculateInstantExchangeDiff,
  calculateInvoiceTotals,
  calculatePartialRefundTotals,
  calculateSplitPayment,
  multiplyMoney,
  percentOfMoney,
  roundMoney,
  sumMoney,
} from '../src/utils/money';
import { calculateOrderTaxes } from '../src/utils/taxAndEInvoicingEngine';
import { calculateShiftExpectedSummary } from '../src/services/posService';
import {
  getEffectiveOrderTotal,
  getOrderCardCollection,
  getOrderCashCollection,
  getOrderCreditReceivable,
  getOrderWalletCollection,
  isOrderCountableSale,
} from '../src/utils/accountingEngine';
import { buildCompletedInvoice } from '../src/services/invoiceService';
import { analyzeBusinessAdvisor } from '../src/utils/businessAdvisorEngine';
import type { CartItem, Invoice, Product } from '../src/types';

const suite = createSuite('financial core');
const { test, assertMoney, assertEqual } = suite;

// ---------------------------------------------------------------------------
// Invoice totals
// ---------------------------------------------------------------------------

test('tax-exclusive 14% on a 100 subtotal adds 14.00', () => {
  const r = calculateInvoiceTotals({ subtotal: 100, taxRatePercent: 14 });
  assertMoney(r.subtotal, 100, 'subtotal');
  assertMoney(r.taxableAmount, 100, 'taxableAmount');
  assertMoney(r.taxAmount, 14, 'taxAmount');
  assertMoney(r.total, 114, 'total');
});

test('10% discount is applied before tax', () => {
  const r = calculateInvoiceTotals({ subtotal: 100, discountPercent: 10, taxRatePercent: 14 });
  assertMoney(r.discountAmount, 10, 'discountAmount');
  assertMoney(r.taxAmount, 12.6, 'taxAmount');
  assertMoney(r.total, 102.6, 'total');
});

test('tax-inclusive mode extracts 14.00 out of 114.00', () => {
  const r = calculateInvoiceTotals({
    subtotal: 114,
    taxRatePercent: 14,
    taxPricingMode: 'tax_inclusive',
  });
  assertMoney(r.taxableAmount, 100, 'taxableAmount');
  assertMoney(r.taxAmount, 14, 'taxAmount');
  assertMoney(r.total, 114, 'total');
});

test('tax-exempt portion keeps its share of the discount untaxed', () => {
  const r = calculateInvoiceTotals({ subtotal: 100, taxExemptSubtotal: 40, taxRatePercent: 14 });
  assertMoney(r.taxableAmount, 60, 'taxableAmount');
  assertMoney(r.taxAmount, 8.4, 'taxAmount');
  assertMoney(r.total, 108.4, 'total');
});

test('delivery fee is added after tax and never taxed', () => {
  const r = calculateInvoiceTotals({ subtotal: 100, taxRatePercent: 14, deliveryFee: 25 });
  assertMoney(r.taxAmount, 14, 'taxAmount');
  assertMoney(r.deliveryAmount, 25, 'deliveryAmount');
  assertMoney(r.total, 139, 'total');
});

test('service charge is charged on the discounted subtotal', () => {
  const r = calculateInvoiceTotals({
    subtotal: 100,
    taxRatePercent: 14,
    serviceChargePercent: 10,
    enableServiceCharge: true,
  });
  assertMoney(r.serviceChargeAmount, 10, 'serviceChargeAmount');
  assertMoney(r.taxAmount, 14, 'taxAmount');
  assertMoney(r.total, 124, 'total');
});

test('cashback discount is clamped so the invoice never goes negative', () => {
  const r = calculateInvoiceTotals({ subtotal: 100, cashbackDiscount: 500, taxRatePercent: 14 });
  assertMoney(r.discountAmount, 100, 'discountAmount');
  assertMoney(r.total, 0, 'total');
});

test('negative subtotal and negative tax rate are treated as zero', () => {
  const r = calculateInvoiceTotals({ subtotal: -50, taxRatePercent: -5 });
  assertMoney(r.subtotal, 0, 'subtotal');
  assertMoney(r.taxAmount, 0, 'taxAmount');
  assertMoney(r.total, 0, 'total');
});

// ---------------------------------------------------------------------------
// Payment breakdowns
// ---------------------------------------------------------------------------

test('cash overpayment returns the change', () => {
  const r = calculateCashChange(114, 200);
  assertEqual(r.isUnderpaid, false, 'isUnderpaid');
  assertMoney(r.change, 86, 'change');
});

test('cash underpayment reports the shortfall and no change', () => {
  const r = calculateCashChange(114, 100);
  assertEqual(r.isUnderpaid, true, 'isUnderpaid');
  assertMoney(r.shortfall, 14, 'shortfall');
  assertMoney(r.change, 0, 'change');
});

test('exact cash on a null tender needs no change', () => {
  const r = calculateCashChange(114, null);
  assertMoney(r.tendered, 114, 'tendered');
  assertMoney(r.change, 0, 'change');
  assertEqual(r.isUnderpaid, false, 'isUnderpaid');
});

test('split payment requires cash strictly between zero and the total', () => {
  const partial = calculateSplitPayment(114, 50);
  assertEqual(partial.isValid, true, 'isValid for 50 of 114');
  assertMoney(partial.cardAmount, 64, 'cardAmount');
  assertEqual(calculateSplitPayment(114, 0).isValid, false, 'isValid for zero cash');
  assertEqual(calculateSplitPayment(114, 114).isValid, false, 'isValid for full cash');
});

test('credit sale keeps the unpaid remainder as due', () => {
  const r = calculateCreditDue(114, 50);
  assertEqual(r.isValid, true, 'isValid');
  assertMoney(r.creditDue, 64, 'creditDue');
  assertEqual(calculateCreditDue(114, 114).isValid, false, 'fully paid credit sale');
});

// ---------------------------------------------------------------------------
// Rounding and refunds
// ---------------------------------------------------------------------------

test('float artifacts do not leak into money math', () => {
  assertMoney(multiplyMoney(0.1, 3), 0.3, 'multiplyMoney');
  assertMoney(sumMoney([0.1, 0.2]), 0.3, 'sumMoney');
  assertMoney(percentOfMoney(114, 14), 15.96, 'percentOfMoney');
  assertMoney(roundMoney(1.005), 1.01, 'roundMoney');
});

test('partial refund sums only positive price/quantity lines', () => {
  const total = calculatePartialRefundTotals([
    { unitPrice: 19.99, quantity: 3 },
    { unitPrice: 5, quantity: 2 },
    { unitPrice: 0, quantity: 5 },
    { unitPrice: 10, quantity: 0 },
  ]);
  assertMoney(total, 69.97, 'refund total');
});

test('instant exchange returns the difference against the refund value', () => {
  const r = calculateInstantExchangeDiff(20, 2, 30);
  assertMoney(r.replacementTotal, 40, 'replacementTotal');
  assertMoney(r.netDifference, 10, 'netDifference');
});

// ---------------------------------------------------------------------------
// Order-level tax engine
// ---------------------------------------------------------------------------

const cartItem = (unitPrice: number, quantity: number, isTaxExempt = false): CartItem =>
  ({
    product: { id: `p-${unitPrice}-${quantity}`, price: unitPrice, isTaxExempt },
    quantity,
  } as unknown as CartItem);

test('order tax engine charges 14% on taxable items only', () => {
  const r = calculateOrderTaxes({
    items: [cartItem(100, 1), cartItem(50, 1, true)],
    taxRatePercent: 14,
  });
  assertMoney(r.subtotal, 150, 'subtotal');
  assertMoney(r.taxableSubtotal, 100, 'taxableSubtotal');
  assertMoney(r.taxExemptSubtotal, 50, 'taxExemptSubtotal');
  assertMoney(r.taxAmount, 14, 'taxAmount');
  assertMoney(r.grandTotal, 164, 'grandTotal');
});

test('order tax engine supports tax-inclusive pricing', () => {
  const r = calculateOrderTaxes({
    items: [cartItem(114, 1)],
    taxRatePercent: 14,
    isTaxInclusive: true,
  });
  assertMoney(r.taxAmount, 14, 'taxAmount');
  assertMoney(r.grandTotal, 114, 'grandTotal');
});

test('order tax engine keeps the service charge outside the tax base', () => {
  // Current engine behavior after the upstream tax-engine update: VAT applies to
  // the goods only, and the service charge is added on top of the taxed total.
  const r = calculateOrderTaxes({
    items: [cartItem(100, 1)],
    taxRatePercent: 14,
    serviceChargePercent: 10,
    enableServiceCharge: true,
  });
  assertMoney(r.serviceChargeAmount, 10, 'serviceChargeAmount');
  assertMoney(r.taxAmount, 14, 'taxAmount');
  assertMoney(r.grandTotal, 124, 'grandTotal');
});

// ---------------------------------------------------------------------------
// Shift drawer expectation
// ---------------------------------------------------------------------------

const invoice = (overrides: Partial<Invoice>): Invoice =>
  ({
    id: 'inv-1',
    orderNumber: 'ORD-1',
    total: 0,
    status: 'completed',
    paymentMethod: 'cash',
    branch: 'BR-1',
    ...overrides,
  } as unknown as Invoice);

const shiftSummary = (orders: Invoice[], openingFloat: number, payouts: number) =>
  calculateShiftExpectedSummary({
    orders,
    zReports: [],
    branchName: 'BR-1',
    openingFloat,
    totalExpensesAndPayouts: payouts,
  });

test('expected drawer cash is opening float + cash sales - payouts', () => {
  const r = shiftSummary(
    [
      invoice({ id: 'a', total: 200, paymentMethod: 'cash' }),
      invoice({ id: 'b', total: 100, paymentMethod: 'card' }),
    ],
    500,
    50
  );
  assertMoney(r.cashSales, 200, 'cashSales');
  assertMoney(r.visaSales, 100, 'visaSales');
  assertMoney(r.expectedCashInDrawer, 650, 'expectedCashInDrawer');
  assertMoney(r.totalExpectedAllMethods, 750, 'totalExpectedAllMethods');
  assertMoney(r.totalShiftSales, 300, 'totalShiftSales');
  assertEqual(r.completedOrders.length, 2, 'completed orders');
});

test('refunded invoices leave the drawer but stay in the refund totals', () => {
  const r = shiftSummary(
    [
      invoice({ id: 'a', total: 200, paymentMethod: 'cash' }),
      invoice({ id: 'b', total: 80, paymentMethod: 'cash', status: 'refunded' }),
    ],
    500,
    0
  );
  assertMoney(r.cashSales, 200, 'cashSales');
  assertMoney(r.refundsTotal, 80, 'refundsTotal');
  assertEqual(r.refundsCount, 1, 'refundsCount');
  assertMoney(r.totalShiftSales, 200, 'totalShiftSales');
});

test('aggregator orders never enter the cashier drawer', () => {
  const r = shiftSummary(
    [
      invoice({ id: 'a', total: 200, paymentMethod: 'cash' }),
      invoice({ id: 'b', total: 300, paymentMethod: 'cash', aggregatorPlatform: 'talabat' }),
    ],
    500,
    0
  );
  assertMoney(r.cashSales, 200, 'cashSales');
  assertMoney(r.aggregatorSales, 300, 'aggregatorSales');
  assertMoney(r.expectedCashInDrawer, 700, 'expectedCashInDrawer');
  assertMoney(r.totalExpectedAllMethods, 700, 'totalExpectedAllMethods');
});

test('split invoices divide between cash and card', () => {
  const r = shiftSummary(
    [invoice({ id: 'a', total: 100, paymentMethod: 'split', splitCashAmount: 40 })],
    0,
    0
  );
  assertMoney(r.cashSales, 40, 'cashSales');
  assertMoney(r.visaSales, 60, 'visaSales');
  assertMoney(r.totalExpectedAllMethods, 100, 'totalExpectedAllMethods');
});

// ---------------------------------------------------------------------------
// Accounting engine & sector-scoped aggregator commissions
// ---------------------------------------------------------------------------

test('isOrderCountableSale excludes refunded orders and refund credit notes', () => {
  assertEqual(isOrderCountableSale(invoice({ status: 'completed' })), true, 'completed order');
  assertEqual(isOrderCountableSale(invoice({ status: 'refunded' })), false, 'refunded order');
  assertEqual(
    isOrderCountableSale(invoice({ status: 'completed', isRefundCreditNote: true })),
    false,
    'credit note'
  );
  assertEqual(isOrderCountableSale(invoice({ status: 'pending' })), false, 'pending order');
});

test('effective total, cash collection, and credit receivable reflect partial refunds & exchanges', () => {
  const partialCash = invoice({
    total: 200,
    paymentMethod: 'cash',
    partialRefundAmount: 50,
    partialRefundCashOutflow: 50,
    exchangeAdditionalCash: 20,
  });
  assertMoney(getEffectiveOrderTotal(partialCash), 170, 'effective total after partial refund + exchange');
  assertMoney(getOrderCashCollection(partialCash), 170, 'cash collection after partial refund + exchange');

  const refundedCash = invoice({ total: 200, paymentMethod: 'cash', status: 'refunded' });
  assertMoney(getOrderCashCollection(refundedCash), 0, 'refunded cash collection');
  assertMoney(getOrderCreditReceivable(refundedCash), 0, 'refunded credit receivable');

  const partialCredit = invoice({
    total: 300,
    paymentMethod: 'credit',
    paidAmount: 100,
    creditDueAmount: 200,
    partialRefundAmount: 75,
  });
  assertMoney(getOrderCreditReceivable(partialCredit), 125, 'credit receivable after partial refund');
});

test('buildCompletedInvoice reads sector and salon-gender scoped aggregator commissions', () => {
  const store = new Map<string, string>();
  const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
  (globalThis as { localStorage?: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.has(k) ? store.get(k)! : null;
    },
    key(idx: number) {
      return Array.from(store.keys())[idx] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
    setItem(k: string, v: string) {
      store.set(k, String(v));
    },
  };

  try {
    store.set('hisba_aggregator_commissions_restaurant_cafe', JSON.stringify({ talabat: 18 }));
    store.set('hisba_aggregator_commissions_beauty_salon_women', JSON.stringify({ talabat: 12 }));

    const itemLine: CartItem = {
      product: { id: 'p1', nameAr: 'وجبة', nameEg: 'وجبة', price: 100, cost: 40, unit: 'قطعة', category: 'main', stock: 10 } as unknown as Product,
      quantity: 1,
    };

    const restInv = buildCompletedInvoice({
      existingInvoices: [],
      items: [itemLine],
      branchName: 'الفرع الرئيسي',
      taxNumber: '300000000000003',
      cashierName: 'أحمد',
      orderType: 'delivery',
      paymentMethod: 'cash',
      taxRatePercent: 0,
      aggregatorPlatform: 'talabat',
      businessType: 'restaurant_cafe',
    });

    assertEqual(restInv.aggregatorCommissionPercent, 18, 'restaurant talabat %');
    assertMoney(restInv.aggregatorCommissionAmount ?? 0, 18, 'restaurant talabat fee');
    assertMoney(restInv.netAfterAggregatorCommission ?? 0, 82, 'restaurant talabat net');

    const salonWomenInv = buildCompletedInvoice({
      existingInvoices: [],
      items: [itemLine],
      branchName: 'فرع السيدات',
      taxNumber: '300000000000003',
      cashierName: 'سارة',
      orderType: 'delivery',
      paymentMethod: 'cash',
      taxRatePercent: 0,
      aggregatorPlatform: 'talabat',
      businessType: 'beauty_salon',
      salonGenderMode: 'women_salon',
    });

    assertEqual(salonWomenInv.aggregatorCommissionPercent, 12, 'women salon talabat %');
    assertMoney(salonWomenInv.aggregatorCommissionAmount ?? 0, 12, 'women salon talabat fee');
    assertMoney(salonWomenInv.netAfterAggregatorCommission ?? 0, 88, 'women salon talabat net');
  } finally {
    if (prevStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
    }
  }
});

test('terminal-prefixed invoice numbers prevent offline cross-terminal collisions & keep Credit Notes unique', async () => {
  const { getNextSequentialInvoiceNumber } = await import('../src/services/invoiceService');
  const { generateOfficialCreditNote } = await import('../src/utils/taxAndEInvoicingEngine');

  const invPos1 = getNextSequentialInvoiceNumber([], 2026, 'POS1');
  const invPos2 = getNextSequentialInvoiceNumber([], 2026, 'POS2');

  assertEqual(invPos1, 'INV-POS1-2026-00001', 'POS1 first sequential number');
  assertEqual(invPos2, 'INV-POS2-2026-00001', 'POS2 first sequential number');
  assertEqual(invPos1 !== invPos2, true, 'concurrent offline terminals do not collide');

  const invPos1Next = getNextSequentialInvoiceNumber([invoice({ orderNumber: invPos1 })], 2026, 'POS1');
  assertEqual(invPos1Next, 'INV-POS1-2026-00002', 'POS1 increments independently of POS2');

  const cn1 = generateOfficialCreditNote(invoice({ orderNumber: invPos1 }), 'Admin', 'Refund');
  const cn2 = generateOfficialCreditNote(invoice({ orderNumber: invPos2 }), 'Admin', 'Refund');
  assertEqual(cn1.orderNumber, 'CN-POS1-2026-00001', 'CN preserves POS1 terminal tag');
  assertEqual(cn2.orderNumber, 'CN-POS2-2026-00001', 'CN preserves POS2 terminal tag');
  assertEqual(cn1.orderNumber !== cn2.orderNumber, true, 'credit notes across terminals stay distinct');
});

test('card, wallet, and split collections reconcile both cash-outflow and non-cash partial refunds', () => {
  const cardNonCashRefund = invoice({
    total: 300,
    paymentMethod: 'card',
    partialRefundAmount: 80,
    partialRefundCashOutflow: 0,
  });
  assertMoney(getOrderCardCollection(cardNonCashRefund), 220, 'card non-cash partial refund');
  assertMoney(getOrderCashCollection(cardNonCashRefund), 0, 'card non-cash refund cash collection');

  const cardCashDrawerRefund = invoice({
    total: 300,
    paymentMethod: 'mada',
    partialRefundAmount: 80,
    partialRefundCashOutflow: 80,
  });
  assertMoney(getOrderCardCollection(cardCashDrawerRefund), 300, 'card keeps full charge when refunded from drawer');
  assertMoney(getOrderCashCollection(cardCashDrawerRefund), -80, 'drawer reflects 80 cash payout');

  const walletNonCashRefund = invoice({
    total: 250,
    paymentMethod: 'instapay',
    partialRefundAmount: 50,
    partialRefundCashOutflow: 0,
  });
  assertMoney(getOrderWalletCollection(walletNonCashRefund), 200, 'instapay non-cash partial refund');

  const splitCashRefund = invoice({
    total: 100,
    paymentMethod: 'split',
    splitCashAmount: 40,
    splitCardAmount: 60,
    partialRefundAmount: 50,
    partialRefundCashOutflow: 50,
  });
  assertMoney(
    getOrderCashCollection(splitCashRefund) + getOrderCardCollection(splitCashRefund),
    getEffectiveOrderTotal(splitCashRefund),
    'split cash+card reconciles to effective total'
  );
});

test('analyzeBusinessAdvisor counts only completed non-credit-note sales for burn rate', () => {
  const prod = {
    id: 'p-adv-1',
    nameAr: 'إسبريسو',
    nameEg: 'إسبريسو',
    nameEn: 'Espresso',
    category: 'espresso_drinks',
    price: 60,
    cost: 20,
    stock: 15,
    unit: 'كوب',
  } as unknown as Product;

  const orders: Invoice[] = [
    invoice({
      id: 'ord-sale',
      status: 'completed',
      isRefundCreditNote: false,
      items: [{ product: prod, quantity: 2 }],
    }),
    invoice({
      id: 'ord-pending',
      status: 'pending',
      items: [{ product: prod, quantity: 5 }],
    }),
    invoice({
      id: 'ord-refunded',
      status: 'refunded',
      items: [{ product: prod, quantity: 4 }],
    }),
    invoice({
      id: 'ord-credit-note',
      status: 'completed',
      isRefundCreditNote: true,
      items: [{ product: prod, quantity: 3 }],
    }),
  ];

  const report = analyzeBusinessAdvisor([prod], orders);
  assertEqual(report.topMovingItems.length, 1, 'one moving item');
  assertEqual(
    report.topMovingItems[0].totalSoldLast7Days,
    2,
    'excludes pending, refunded, and credit note orders'
  );
});

suite.run();
