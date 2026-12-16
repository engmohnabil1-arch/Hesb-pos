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
  calculateRemainingRefundAmount,
  calculateSplitPayment,
  multiplyMoney,
  percentOfMoney,
  roundMoney,
  sumMoney,
} from '../src/utils/money';
import { calculateOrderTaxes } from '../src/utils/taxAndEInvoicingEngine';
import {
  claimFinalizedInvoiceId,
  releaseFinalizedInvoiceIdClaim,
  calculateShiftExpectedSummary,
  clearActiveShiftSession,
  closeShiftSessionAndBuildZReport,
  openShiftSession,
} from '../src/services/posService';
import {
  doesRecordMatchBranch,
  getEffectiveOrderTotal,
  getOrderCardCollection,
  getOrderCashCollection,
  getOrderCreditReceivable,
  getOpenShiftDrawerExpenses,
  getOrderWalletCollection,
  isOrderCountableSale,
  resolveCanonicalOrderDate,
} from '../src/utils/accountingEngine';
import { buildCompletedInvoice } from '../src/services/invoiceService';
import { analyzeBusinessAdvisor } from '../src/utils/businessAdvisorEngine';
import type { CartItem, Expense, Invoice, Product, ShiftZReport } from '../src/types';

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

test('buildCompletedInvoice exempts isTaxExempt line items from VAT while taxing remaining items', () => {
  const taxableProduct = {
    id: 'p-taxable',
    nameAr: 'بن محمص',
    nameEg: 'بن محمص',
    price: 100,
    cost: 60,
    unit: 'كيس',
    category: 'beans',
    stock: 10,
    isTaxExempt: false,
  } as unknown as Product;
  const exemptProduct = {
    id: 'p-exempt',
    nameAr: 'حليب أطفال معفى',
    nameEg: 'حليب أطفال معفى',
    price: 50,
    cost: 40,
    unit: 'علبة',
    category: 'baby',
    stock: 10,
    isTaxExempt: true,
  } as unknown as Product;

  const inv = buildCompletedInvoice({
    existingInvoices: [],
    items: [
      { product: taxableProduct, quantity: 1 },
      { product: exemptProduct, quantity: 1 },
    ],
    branchName: 'الفرع الرئيسي',
    taxNumber: '300000000000003',
    cashierName: 'أحمد',
    orderType: 'takeaway',
    paymentMethod: 'cash',
    taxRatePercent: 14,
  });

  assertMoney(inv.subtotal, 150, 'subtotal');
  assertMoney(inv.taxAmount, 14, '14% VAT applied only to taxable 100 EGP item');
  assertMoney(inv.total, 164, 'total excludes tax on exempt 50 EGP item');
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

test('store credit is booked as a liability, never as drawer cash (owner decision)', () => {
  const r = shiftSummary(
    [
      // a cash sale where the customer paid 100 in credit from an earlier return
      invoice({ id: 'a', total: 0, paymentMethod: 'cash', storeCreditRedeemedAmount: 100 }),
      // the return that created 250 of credit: cash out, no cash in
      invoice({ id: 'b', total: 0, paymentMethod: 'cash', storeCreditOpenedAmount: 250 }),
    ],
    500,
    0
  );
  assertMoney(r.storeCreditOpenedTotal, 250, 'storeCreditOpenedTotal');
  assertMoney(r.storeCreditRedeemedTotal, 100, 'storeCreditRedeemedTotal');
  // Neither number may leak into the drawer: credit is not cash.
  assertMoney(r.cashSales, 0, 'cashSales');
  assertMoney(r.expectedCashInDrawer, 500, 'expectedCashInDrawer');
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

test('a rejected sale gives its number back, and a second copy of the app cannot replay it (owner decision)', async () => {
  const { getNextSequentialInvoiceNumber, releaseReservedInvoiceNumber } = await import(
    '../src/services/invoiceService'
  );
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
    store.set('hisba_terminal_code_v1', 'POS1');
    store.set('hisba_web_sync_device_id_v1', 'DEVICEA');

    // 1. A rejected sale must not leave a hole in the legal invoice sequence.
    const reserved = getNextSequentialInvoiceNumber([], 2026);
    releaseReservedInvoiceNumber(reserved);
    const afterRelease = getNextSequentialInvoiceNumber([], 2026);
    assertEqual(afterRelease, reserved, 'rejected sale re-uses its own reserved number');
    assertEqual(reserved, 'INV-POS1-2026-00001', 'first invoice of the year on this device');

    // 2. Two copies of one installation (same terminal, different device id) write to different
    //    sequence slots, so neither can replay (re-issue) the other's number.
    const sequenceKeys = () =>
      Array.from(store.keys()).filter((k) => k.startsWith('hisba_invoice_seq_v2_2026_POS1'));
    const keysForDeviceA = sequenceKeys();

    assertEqual(keysForDeviceA.length >= 1, true, 'device A created its own sequence slot');
    assertEqual(
      keysForDeviceA.some((k) => k === 'hisba_invoice_seq_v2_2026_POS1'),
      false,
      'the unscoped terminal counter is never written by one device'
    );

    store.set('hisba_web_sync_device_id_v1', 'DEVICEB');
    const deviceB = getNextSequentialInvoiceNumber([], 2026);
    assertEqual(deviceB, 'INV-POS1-2026-00001', 'device B starts fresh instead of replaying device A');
    assertEqual(
      sequenceKeys().length > keysForDeviceA.length,
      true,
      'device B reserves under a second, separate slot'
    );

    store.set('hisba_web_sync_device_id_v1', 'DEVICEA');
    const deviceAAfter = getNextSequentialInvoiceNumber([], 2026);
    assertEqual(deviceAAfter, 'INV-POS1-2026-00002', 'device A keeps its own running counter');
  } finally {
    if (prevStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
    }
  }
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

test('prior-shift partial refund deducts drawer cash outflow without double-subtracting current shift sales/tax', () => {
  const closedShiftZ = {
    id: 'z-1',
    shiftNumber: 'SH-1',
    date: '2026-11-30',
    createdAtIso: '2026-11-30T10:00:00.000Z',
    branch: 'الفرع الرئيسي',
    branchId: 'b-main',
    cashierName: 'أحمد',
    openingCash: 500,
    drawerPayouts: 0,
    expectedCash: 500,
    actualCashCounted: 500,
    difference: 0,
    ordersCount: 0,
    totalShiftSales: 0,
  };

  const priorOrderPartiallyRefundedToday = invoice({
    id: 'ord-prev',
    branch: 'الفرع الرئيسي',
    branchId: 'b-main',
    total: 200,
    taxAmount: 28,
    paymentMethod: 'cash',
    createdAtIso: '2026-11-30T08:00:00.000Z',
    partialRefundAmount: 50,
    partialRefundTaxAmount: 7,
    partialRefundCashOutflow: 50,
    partialRefundAtIso: '2026-11-30T12:00:00.000Z',
  });

  const currentShiftSale = invoice({
    id: 'ord-curr',
    branch: 'الفرع الرئيسي',
    branchId: 'b-main',
    total: 300,
    taxAmount: 42,
    paymentMethod: 'cash',
    createdAtIso: '2026-11-30T11:00:00.000Z',
  });

  const otherBranchSale = invoice({
    id: 'ord-other-br',
    branch: 'فرع المعادي',
    branchId: 'b-maadi',
    total: 999,
    paymentMethod: 'cash',
    createdAtIso: '2026-11-30T11:30:00.000Z',
  });

  const summary = calculateShiftExpectedSummary({
    orders: [priorOrderPartiallyRefundedToday, currentShiftSale, otherBranchSale],
    zReports: [closedShiftZ as any],
    branchName: 'اسم مختلف بالعرض',
    branchId: 'b-main',
    openingFloat: 500,
    totalExpensesAndPayouts: 0,
  });

  assertMoney(summary.totalShiftSales, 300, 'current shift net sales unaffected by prior-shift refund');
  assertMoney(summary.taxTotalCollected, 42, 'current shift tax unaffected by prior-shift refund');
  assertMoney(summary.refundsTotal, 50, 'prior-shift partial refund tracked in shift refunds total');
  assertMoney(summary.expectedCashInDrawer, 750, '500 float + 300 sale - 50 prior cash refund');
  assertEqual(summary.completedOrders.length, 1, 'branchId isolates from b-maadi even if branchName differs');
});

test('cashier discount ceiling combines percentage discount and discretionary cashback', async () => {
  const { executeAtomicSale } = await import('../src/services/posService');
  const { resetCommittedTransactionLog } = await import('../src/services/inventoryService');
  resetCommittedTransactionLog();

  const itemProd = {
    id: 'p-disc-1',
    nameAr: 'لاتيه',
    nameEg: 'لاتيه',
    price: 100,
    cost: 30,
    stock: 20,
    unit: 'كوب',
    category: 'coffee',
  } as unknown as Product;

  const res = executeAtomicSale({
    isLicenseActivated: true,
    existingInvoices: [],
    products: [itemProd],
    cart: [{ product: itemProd, quantity: 1 }],
    branchName: 'الفرع الرئيسي',
    branchId: 'b1',
    taxNumber: '',
    cashierName: 'كاشير',
    userRole: 'cashier',
    maxDiscountPercent: 10,
    orderType: 'takeaway',
    paymentMethod: 'cash',
    discountPercent: 8,
    cashbackDiscount: 10, // 8% + 10 = 18% > 10% cap!
    taxRatePercent: 0,
    cashTenderedRaw: '100',
    splitCashRaw: '',
    creditPaidNowRaw: '',
    receiptSettings: { cafeName: 'اختبار' } as any,
  });

  assertEqual(res.ok, false, 'rejects combined discretionary discount + cashback > maxDiscountPercent');
  assertEqual(
    res.ok ? false : Boolean(res.errorMessage?.includes('يتجاوز سقف صلاحية الكاشير')),
    true,
    'returns cashier discount ceiling error message'
  );
});

test('AUDIT C-01: a store credit is a tender, so the invoice and the revenue are never doubled', async () => {
  const { executeAtomicSale } = await import('../src/services/posService');
  const { resetCommittedTransactionLog } = await import('../src/services/inventoryService');
  const { buildGeneralLedgerSnapshot } = await import('../src/utils/generalLedgerEngine');
  resetCommittedTransactionLog();

  const creditProd = {
    id: 'p-credit-1',
    nameAr: 'بن سانتوس',
    nameEg: 'بن سانتوس',
    price: 100,
    cost: 0,
    stock: 20,
    unit: 'كيس',
    category: 'coffee',
  } as unknown as Product;

  // 100 of goods + 14% VAT = 114 owed. The customer settles 14 from the exchange credit and hands
  // over nothing else, so the invoice total must stay 114 (not 100) and the revenue booked must
  // be 114 (not 114 + 14 = 128). Before the fix the stored total was net of the credit while the
  // ledger credited it back — the same invoice was counted twice.
  const res = executeAtomicSale({
    isLicenseActivated: true,
    existingInvoices: [],
    products: [creditProd],
    cart: [{ product: creditProd, quantity: 1 }],
    branchName: 'الفرع الرئيسي',
    branchId: 'b-credit',
    taxNumber: '',
    cashierName: 'كاشير',
    userRole: 'admin',
    orderType: 'takeaway',
    paymentMethod: 'cash',
    discountPercent: 0,
    cashbackDiscount: 14,
    exchangeCreditOffset: 14,
    // The owner switched the "store credit limit" off — the case that used to over-book.
    enforceMaxStoreCredit: false,
    taxRatePercent: 14,
    cashTenderedRaw: '100',
    splitCashRaw: '',
    creditPaidNowRaw: '',
    receiptSettings: { cafeName: 'اختبار' } as any,
  });

  assertEqual(res.ok, true, 'the credit-settled sale goes through');
  const invoice = res.ok ? res.invoice : null;
  // 100 goods + 14 VAT = 114 is what the customer owed; 14 of it was settled from the credit and
  // the rest is what the drawer (or the credit balance) actually received.
  assertMoney(invoice?.total ?? -1, 114, 'invoice total is the money owed before the credit is settled');
  assertMoney(
    invoice?.storeCreditRedeemedAmount ?? -1,
    14,
    'the credit is recorded as a settled tender, not swallowed as an unknown discount'
  );
  assertMoney(
    invoice?.paidAmount ?? -1,
    100,
    'the cash tendered plus the 14 credit covers the 114 invoice exactly'
  );

  const snapshot = buildGeneralLedgerSnapshot({
    businessType: 'restaurant_cafe',
    orders: invoice ? [invoice] : [],
    expenses: [],
    products: [creditProd],
    branchFilterName: 'الفرع الرئيسي',
  });
  const revenue = snapshot.trialBalance.find((r) => r.accountCode === '4100')?.creditTurnover ?? -1;
  const liability = snapshot.trialBalance.find((r) => r.accountCode === '2150')?.debitTurnover ?? -1;
  assertMoney(revenue, 114, 'revenue is booked once at the goods value (100 net of VAT + 14 credit)');
  assertMoney(liability, 14, 'the redeemed credit moves the customer liability by exactly 14');
});

test('cashier discount ceiling is also enforced on the split-bill path', async () => {
  const { executeSplitItemsSale } = await import('../src/services/posService');
  const { resetCommittedTransactionLog } = await import('../src/services/inventoryService');
  resetCommittedTransactionLog();

  const splitProd = {
    id: 'p-split-disc',
    nameAr: 'كيكة',
    nameEg: 'كيكة',
    price: 200,
    cost: 50,
    stock: 20,
    unit: 'قطعة',
    category: 'dessert',
  } as unknown as Product;

  const res = executeSplitItemsSale({
    isLicenseActivated: true,
    existingInvoices: [],
    products: [splitProd],
    paidItems: [{ product: splitProd, quantity: 1 }],
    branchName: 'الفرع الرئيسي',
    branchId: 'b1',
    taxNumber: '',
    cashierName: 'كاشير',
    userRole: 'cashier',
    maxDiscountPercent: 10,
    orderType: 'takeaway',
    paymentMethod: 'cash',
    discountPercent: 25, // above the 10% cashier ceiling
    taxRatePercent: 0,
    paidAmount: 150,
    changeAmount: 0,
    receiptSettings: { cafeName: 'اختبار' } as any,
  });

  assertEqual(res.ok, false, 'split-bill path rejects a discount above the cashier ceiling');
  assertEqual(
    res.ok ? false : Boolean(res.errorMessage?.includes('يتجاوز سقف صلاحية الكاشير')),
    true,
    'split-bill path returns the cashier ceiling message'
  );
});

test('validateOrderStockAvailability checks branch-specific stock balances', async () => {
  const { validateOrderStockAvailability } = await import('../src/services/inventoryService');
  const prod = {
    id: 'p-br-stock',
    nameAr: 'بن',
    nameEg: 'بن',
    price: 100,
    cost: 50,
    stock: 50,
    unit: 'كيس',
    category: 'beans',
    branchStocks: {
      'b-1': { stock: 1 },
      'b-2': { stock: 20 },
    },
  } as unknown as Product;

  const checkB1 = validateOrderStockAvailability({
    products: [prod],
    items: [{ product: prod, quantity: 3 }],
    branchId: 'b-1',
  });
  const checkB2 = validateOrderStockAvailability({
    products: [prod],
    items: [{ product: prod, quantity: 3 }],
    branchId: 'b-2',
  });

  assertEqual(checkB1.ok, false, 'b-1 rejects qty 3 when branch stock is 1');
  assertEqual(checkB2.ok, true, 'b-2 allows qty 3 when branch stock is 20');
});

// ---------------------------------------------------------------------------
// Wave 4 Financial & Integrity Checks: Taxable fees, Branch filtering,
// Canonical date parsing, and Shift duration / short-shift detection
// ---------------------------------------------------------------------------

test('serviceChargeTaxable and deliveryTaxable toggle VAT across exclusive and inclusive pricing', () => {
  const exclusiveTaxedFees = calculateInvoiceTotals({
    subtotal: 100,
    taxRatePercent: 14,
    enableServiceCharge: true,
    serviceChargePercent: 10,
    serviceChargeTaxable: true,
    deliveryFee: 20,
    deliveryTaxable: true,
    taxPricingMode: 'tax_exclusive',
  });
  // Taxable base = 100 + 10 + 20 = 130 -> VAT = 18.20, Total = 130 + 18.20 = 148.20
  assertMoney(exclusiveTaxedFees.taxableAmount, 130, 'exclusive combined taxable base');
  assertMoney(exclusiveTaxedFees.taxAmount, 18.2, 'exclusive VAT includes service & delivery');
  assertMoney(exclusiveTaxedFees.total, 148.2, 'exclusive grand total');

  const inclusiveTaxedFees = calculateInvoiceTotals({
    subtotal: 100,
    taxRatePercent: 14,
    enableServiceCharge: true,
    serviceChargePercent: 12,
    serviceChargeTaxable: true,
    deliveryFee: 28,
    deliveryTaxable: true,
    taxPricingMode: 'tax_inclusive',
  });
  // Combined gross = 100 + 12 + 28 = 140 -> taxable net = round(140 / 1.14) = 122.81, VAT = 17.19
  assertMoney(inclusiveTaxedFees.taxAmount, 17.19, 'inclusive VAT extracted from gross + fees');
  assertMoney(inclusiveTaxedFees.total, 140, 'inclusive grand total stays 140');
});

test('doesRecordMatchBranch strictly excludes unbranched records when a branch filter is active', () => {
  const unbranched = { branch: undefined, branchId: undefined };
  const br1 = { branch: 'فرع المعادي', branchId: 'b-maadi' };

  assertEqual(
    doesRecordMatchBranch(unbranched, 'فرع المعادي', 'b-maadi', false),
    false,
    'unbranched excluded when filtering for a specific branch by default'
  );
  assertEqual(
    doesRecordMatchBranch(unbranched, 'فرع المعادي', 'b-maadi', true),
    true,
    'unbranched included only when explicitly requested'
  );
  assertEqual(
    doesRecordMatchBranch(br1, 'فرع المعادي', 'b-maadi', false),
    true,
    'matching branch passes'
  );
});

test('resolveCanonicalOrderDate rejects time-only strings without fabricating today', () => {
  const timeOnly = invoice({ id: 'legacy-1', timestamp: '10:30 ص', createdAtIso: undefined });
  assertEqual(resolveCanonicalOrderDate(timeOnly), null, 'time-only timestamp returns null instead of new Date()');

  const withIso = invoice({
    id: 'legacy-2',
    timestamp: '10:30 ص',
    createdAtIso: '2026-09-15T10:30:00.000Z',
  });
  const parsed = resolveCanonicalOrderDate(withIso);
  assertEqual(parsed?.toISOString(), '2026-09-15T10:30:00.000Z', 'ISO timestamp resolves accurately');
});

test('closeShiftSessionAndBuildZReport records shiftDurationHours and flags short shifts', () => {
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
    clearActiveShiftSession();
    openShiftSession({
      cashierName: 'سارة',
      role: 'cashier',
      branchName: 'الفرع الرئيسي',
      openingCash: 500,
    });
    const zReport = closeShiftSessionAndBuildZReport({
      orders: [],
      zReports: [],
      branchName: 'الفرع الرئيسي',
      cashierName: 'سارة',
      openingFloat: 500,
      totalExpensesAndPayouts: 0,
      expensesSummary: '',
      actualCashCounted: 500,
      actualVisaCounted: 0,
      actualInstapayCounted: 0,
      notes: '',
    });
    assertEqual(typeof zReport.shiftDurationHours === 'number', true, 'shiftDurationHours populated');
    assertEqual(zReport.isShortShift, true, 'newly opened & closed shift flagged as short shift (< 15m)');
  } finally {
    if (prevStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
    }
  }
});

// ---------------------------------------------------------------------------
// Progressive refunds on one invoice (audit M-14)
// ---------------------------------------------------------------------------

test('four quarter returns never pay back more than the invoice collected', () => {
  // 100.00 of goods, 10% discount, 14% VAT -> customer paid 102.60.
  const orderTotal = 102.6;
  const remainingRaw = 100;
  let refunded = 0;
  for (let i = 0; i < 4; i += 1) {
    const slice = calculateRemainingRefundAmount({
      orderTotal,
      itemsRawSubtotal: 100,
      alreadyRefundedAmount: refunded,
      returnedRawAmount: 25,
      remainingRawAmount: remainingRaw - i * 25,
    });
    refunded = roundMoney(refunded + slice);
  }
  assertMoney(refunded, orderTotal, 'total refunded across four partial returns');
});

test('a full return of what is left settles the exact remaining money', () => {
  const refund = calculateRemainingRefundAmount({
    orderTotal: 102.6,
    itemsRawSubtotal: 100,
    alreadyRefundedAmount: 30,
    returnedRawAmount: 70,
    remainingRawAmount: 70,
  });
  assertMoney(refund, 72.6, 'remaining after an earlier 30.00 refund');
});

test('delivery fees are never refunded by a goods return', () => {
  const refund = calculateRemainingRefundAmount({
    orderTotal: 130,
    deliveryFee: 20,
    itemsRawSubtotal: 100,
    alreadyRefundedAmount: 0,
    returnedRawAmount: 100,
    remainingRawAmount: 100,
  });
  assertMoney(refund, 110, 'collection minus the delivery fee');
});

test('a fully refunded invoice returns nothing more', () => {
  const refund = calculateRemainingRefundAmount({
    orderTotal: 102.6,
    itemsRawSubtotal: 100,
    alreadyRefundedAmount: 102.6,
    returnedRawAmount: 25,
    remainingRawAmount: 75,
  });
  assertMoney(refund, 0, 'nothing left to refund');
});

// ---------------------------------------------------------------------------
// Duplicate-sale claim (audit M-13)
// ---------------------------------------------------------------------------

test('the same invoice id can only be claimed once', () => {
  const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
  const memory = new Map<string, string>();
  (globalThis as { localStorage?: Storage }).localStorage = {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memory.set(k, v);
    },
    removeItem: (k: string) => {
      memory.delete(k);
    },
    clear: () => memory.clear(),
    key: () => null,
    length: 0,
  } as Storage;
  try {
    assertEqual(claimFinalizedInvoiceId('inv-1'), true, 'first claim wins');
    assertEqual(claimFinalizedInvoiceId('inv-1'), false, 'second claim refused');
    assertEqual(claimFinalizedInvoiceId('inv-2'), true, 'a different invoice is unaffected');
    releaseFinalizedInvoiceIdClaim('inv-1');
    assertEqual(claimFinalizedInvoiceId('inv-1'), true, 'released claim can be retried');
  } finally {
    if (prevStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
    }
  }
});

// AUDIT H-10: the drawer expense written at shift close belongs to the shift that just ended.
test('a closing drawer expense is never charged again to the next shift', () => {
  const z: ShiftZReport = {
    id: 'zr-1',
    shiftNumber: '1',
    date: '2026-10-01',
    branch: 'الفرع الرئيسي',
    cashierName: 'كاشير',
    openingCash: 200,
    drawerPayouts: 45,
    expectedCash: 155,
    actualCashCounted: 155,
    difference: 0,
    visaTotal: 0,
    actualVisaCounted: 0,
    instapayTotal: 0,
    actualInstapayCounted: 0,
    totalExpectedAllMethods: 155,
    totalActualAllMethods: 155,
    totalDifferenceAllMethods: 0,
    ordersCount: 0,
    totalShiftSales: 0,
    refundsTotal: 0,
    notes: '',
    createdAtIso: '2026-10-01T22:00:00.000Z',
  } as ShiftZReport;
  const closingExpense = {
    id: 'exp-close-1759356000000',
    title: 'مصاريف وردية (1)',
    category: 'مشتريات ومصاريف وردية',
    amount: 45,
    date: '2026-10-01',
    // Written a fraction of a second after the Z-report snapshot.
    createdAtIso: '2026-10-01T22:00:01.000Z',
    branch: 'الفرع الرئيسي',
    paymentMethod: 'كاش من الدرج',
    vaultId: 'cashier_drawer',
    approvedBy: 'كاشير',
  } as Expense;
  const liveExpense = {
    ...closingExpense,
    id: 'exp-drawer-1759430000000',
    amount: 20,
    date: '2026-10-02',
    createdAtIso: '2026-10-02T09:00:00.000Z',
  } as Expense;

  const openShiftRows = getOpenShiftDrawerExpenses(
    [closingExpense, liveExpense],
    [z],
    'الفرع الرئيسي'
  );
  assertEqual(openShiftRows.length, 1, 'only the new shift expense counts');
  assertEqual(openShiftRows[0]?.id, 'exp-drawer-1759430000000', 'the closing row was dropped');
});

suite.run();
