/**
 * Phase 4 Market Growth & Intelligence verification suite:
 * - Interactive QR Table Self-Ordering Bridge + KDS status synchronization
 * - Cashier Anomaly Detection (Refund rate, excessive discounts, cash shortages, out-of-hours)
 * - BOM Stock Depletion Forecasting + Expiring Batch alerts
 * - Recipe (BOM) Profitability & Food Cost Analysis
 */
import { createSuite } from './support';
import {
  readQrSelfOrders,
  requestQrTableBillOrWaiter,
  submitQrSelfOrder,
  syncQrOrderFromKdsStatus,
  updateQrSelfOrderStatus,
  validateAndRepriceQrOrderItems,
} from '../src/utils/qrOrderBridge';
import {
  analyzeCashierAnomalies,
  analyzeRecipeProfitability,
  analyzeStockDepletionForecast,
} from '../src/utils/advancedAnalyticsEngine';
import type {
  AuditLogEntry,
  BOMRecipe,
  Order,
  Product,
  ShiftZReport,
} from '../src/types';

// Minimal in-memory localStorage mock for Bun runtime
const memStore = new Map<string, string>();
if (typeof (globalThis as { localStorage?: unknown }).localStorage === 'undefined') {
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return memStore.size;
    },
    clear() {
      memStore.clear();
    },
    getItem(k: string) {
      return memStore.has(k) ? memStore.get(k)! : null;
    },
    setItem(k: string, v: string) {
      memStore.set(k, String(v));
    },
    removeItem(k: string) {
      memStore.delete(k);
    },
    key(index: number) {
      return Array.from(memStore.keys())[index] ?? null;
    },
  };
}

const suite = createSuite('Phase 4 Growth & Analytics');
const { test, assertEqual, assertMoney } = suite;

const makeProd = (
  id: string,
  opts: Partial<Product> & { stock: number; cost: number; price: number; nameEg: string }
): Product =>
  ({
    ...opts,
    id,
    sku: opts.sku || `SKU-${id}`,
    barcode: opts.barcode || `622${id}`,
    nameAr: opts.nameAr || opts.nameEg,
    nameEg: opts.nameEg,
    nameEn: opts.nameEn || opts.nameEg,
    category: opts.category || 'espresso_drinks',
    price: opts.price,
    cost: opts.cost,
    stock: opts.stock,
    unit: opts.unit || 'كوب',
    imageUrl: opts.imageUrl || '',
    lowStockThreshold: opts.lowStockThreshold ?? 5,
    batches: opts.batches,
  }) as Product;

// ---------------------------------------------------------------------------
// 1. QR Self-Ordering -> Cashier -> KDS Live Sync
// ---------------------------------------------------------------------------

test('QR self-order flow links table orders through Cashier and KDS live tracking', () => {
  memStore.clear();
  const latte = makeProd('latte', { stock: 40, cost: 22, price: 85, nameEg: 'لاتيه ساخن' });

  const qrReq = submitQrSelfOrder({
    storeName: 'كافيه النخبة',
    storeCode: 'ELITE-01',
    branchName: 'الفرع الرئيسي',
    tableNumber: 'طاولة 7',
    customerName: 'كريم',
    orderType: 'dine_in',
    items: [{ product: latte, quantity: 2 }],
    taxRatePercent: 14,
    businessType: 'restaurant_cafe',
  });

  assertEqual(qrReq.status, 'pending_cashier', 'initial QR order waits in cashier inbox');
  assertMoney(qrReq.subtotal, 170, 'QR subtotal');
  assertMoney(qrReq.taxAmount, 23.8, 'QR VAT 14%');
  assertMoney(qrReq.total, 193.8, 'QR total');

  const updated = updateQrSelfOrderStatus(qrReq.id, 'sent_to_kitchen', {
    linkedOrderNumber: 'ORD-7701',
    businessType: 'restaurant_cafe',
  });
  assertEqual(updated?.status, 'sent_to_kitchen', 'cashier approves & forwards to KDS');
  assertEqual(updated?.linkedOrderNumber, 'ORD-7701', 'linked POS order number stored');

  // Guest requests waiter & bill from their mobile table view
  requestQrTableBillOrWaiter(qrReq.id, 'waiter', { businessType: 'restaurant_cafe' });
  requestQrTableBillOrWaiter(qrReq.id, 'bill', { businessType: 'restaurant_cafe' });

  // KDS moves order to preparing -> ready -> delivered
  syncQrOrderFromKdsStatus('ORD-7701', 'preparing', { businessType: 'restaurant_cafe' });
  assertEqual(
    readQrSelfOrders('restaurant_cafe')[0].status,
    'preparing',
    'KDS preparing propagates to guest tracker'
  );

  syncQrOrderFromKdsStatus('ORD-7701', 'ready', { businessType: 'restaurant_cafe' });
  assertEqual(
    readQrSelfOrders('restaurant_cafe')[0].status,
    'ready',
    'KDS ready propagates to guest tracker'
  );

  syncQrOrderFromKdsStatus('ORD-7701', 'delivered', { businessType: 'restaurant_cafe' });
  const finalState = readQrSelfOrders('restaurant_cafe')[0];
  assertEqual(finalState.status, 'completed', 'KDS delivered marks QR request completed');
  assertEqual(finalState.waiterCalled, true, 'waiter call preserved');
  assertEqual(finalState.billRequested, true, 'bill request preserved');
});

test('QR validation rejects 86 out-of-stock items, enforces concurrent branch stock holds, and overrides tampered client prices', () => {
  memStore.clear();
  const soldOutCroissant = makeProd('croissant', {
    stock: 10,
    cost: 15,
    price: 45,
    nameEg: 'كرواسون زبدة',
    isOutOfStock86: true,
  });

  const soldOutCheck = validateAndRepriceQrOrderItems({
    items: [{ product: soldOutCroissant, quantity: 1 }],
    catalogProducts: [soldOutCroissant],
    taxRatePercent: 14,
  });
  assertEqual(soldOutCheck.ok, false, 'rejects item flagged as 86 out-of-stock');

  const specialtyBeans = makeProd('beans-eth', {
    stock: 20,
    cost: 100,
    price: 200,
    nameEg: 'إثيوبي محمص',
    branchStocks: { 'br-zamalek': { stock: 3, avgCost: 100 } },
    variants: [{ id: 'v-250', label: '250g', price: 240, cost: 110 }],
    modifiers: [
      {
        id: 'grp-grind',
        name: 'درجة الطحن',
        required: false,
        maxSelect: 1,
        options: [{ id: 'mod-fine', name: 'إسبريسو ناعم', priceDelta: 15 }],
      },
    ],
  });

  // Existing active QR order already holds 2 units in queue
  const existingHold = submitQrSelfOrder({
    storeName: 'كافيه النخبة',
    branchName: 'الزمالك',
    branchId: 'br-zamalek',
    tableNumber: 'طاولة 2',
    items: [{ product: specialtyBeans, quantity: 2 }],
    catalogProducts: [specialtyBeans],
    taxRatePercent: 14,
    businessType: 'restaurant_cafe',
  });
  assertEqual(existingHold.status, 'pending_cashier', 'initial hold saved in cashier inbox');

  // Client requests 2 more (2 held + 2 requested = 4 > branch stock 3) -> MUST fail
  const overHoldCheck = validateAndRepriceQrOrderItems({
    items: [{ product: specialtyBeans, quantity: 2 }],
    catalogProducts: [specialtyBeans],
    existingQrOrders: [existingHold],
    branchId: 'br-zamalek',
    taxRatePercent: 14,
  });
  assertEqual(overHoldCheck.ok, false, 'rejects order exceeding remaining branch stock after active QR holds');

  // Tampered client payload tries to pay 0.01 per unit and 0 modifier delta -> MUST reprice to 240 + 15 = 255
  let threwOnTamperedOverHold = false;
  try {
    submitQrSelfOrder({
      storeName: 'كافيه النخبة',
      branchName: 'الزمالك',
      branchId: 'br-zamalek',
      tableNumber: 'طاولة 3',
      items: [{ product: specialtyBeans, quantity: 2, appliedUnitPrice: 0.01 }],
      catalogProducts: [specialtyBeans],
      taxRatePercent: 14,
      businessType: 'restaurant_cafe',
    });
  } catch {
    threwOnTamperedOverHold = true;
  }
  assertEqual(threwOnTamperedOverHold, true, 'submitQrSelfOrder throws when exceeding remaining room holds');

  const tamperedValidOrder = submitQrSelfOrder({
    storeName: 'كافيه النخبة',
    branchName: 'الزمالك',
    branchId: 'br-zamalek',
    tableNumber: 'طاولة 3',
    items: [
      {
        product: { ...specialtyBeans, price: 1 },
        quantity: 1,
        selectedVariantId: 'v-250',
        selectedVariantLabel: '250g',
        selectedModifiers: [{ groupName: 'درجة الطحن', optionName: 'إسبريسو ناعم', priceDelta: 0 }],
        appliedUnitPrice: 0.01,
      },
    ],
    catalogProducts: [specialtyBeans],
    taxRatePercent: 14,
    businessType: 'restaurant_cafe',
  });
  assertMoney(tamperedValidOrder.items[0].appliedUnitPrice ?? 0, 255, 'repriced unitPrice = 240 variant + 15 modifier');
  assertMoney(tamperedValidOrder.subtotal, 255, 'authoritative subtotal ignores client 0.01');
  assertMoney(tamperedValidOrder.taxAmount, 35.7, 'authoritative 14% VAT on 255 = 35.70');
  assertMoney(tamperedValidOrder.total, 290.7, 'authoritative grand total = 290.70');
});

// ---------------------------------------------------------------------------
// 2. Cashier Anomaly Detection
// ---------------------------------------------------------------------------

test('cashier anomaly detection flags high-risk behavior while keeping clean cashiers normal', () => {
  const prod = makeProd('p1', { stock: 20, cost: 30, price: 100, nameEg: 'وجبة شاورما' });
  const nowDay = '2026-10-10';

  const makeOrder = (
    idx: number,
    cashier: string,
    opts?: Partial<Order>
  ): Order => ({
    id: `ord-${cashier}-${idx}`,
    orderNumber: `ORD-${cashier}-${idx}`,
    items: [{ product: prod, quantity: 1 }],
    subtotal: 100,
    discountAmount: opts?.discountAmount ?? 0,
    taxAmount: 14,
    total: 114 - (opts?.discountAmount ?? 0),
    paymentMethod: 'cash',
    orderType: 'takeaway',
    timestamp: '14:00',
    createdAtIso: opts?.createdAtIso ?? `${nowDay}T14:00:00.000Z`,
    cashierName: cashier,
    branch: 'الفرع الرئيسي',
    status: opts?.status ?? 'completed',
    isRefundCreditNote: opts?.isRefundCreditNote,
  });

  const orders: Order[] = [
    // Risky cashier: 5 orders, 2 refunds (1 at 03:00 AM), 2 steep discounts
    makeOrder(1, 'طارق', { status: 'refunded', createdAtIso: `${nowDay}T03:15:00` }),
    makeOrder(2, 'طارق', { isRefundCreditNote: true }),
    makeOrder(3, 'طارق', { discountAmount: 30 }),
    makeOrder(4, 'طارق', { discountAmount: 25 }),
    makeOrder(5, 'طارق'),
    // Clean cashier: 5 clean full-price sales
    makeOrder(1, 'منى'),
    makeOrder(2, 'منى'),
    makeOrder(3, 'منى'),
    makeOrder(4, 'منى'),
    makeOrder(5, 'منى'),
  ];

  const zReports: ShiftZReport[] = [
    {
      id: 'z-1',
      shiftNumber: 'SH-1',
      date: nowDay,
      createdAtIso: `${nowDay}T22:00:00.000Z`,
      cashierName: 'طارق',
      branch: 'الفرع الرئيسي',
      openingCash: 500,
      expectedCash: 1000,
      actualCashCounted: 820,
      difference: -180,
      totalDifferenceAllMethods: -180,
      visaTotal: 0,
      instapayTotal: 0,
      ordersCount: 5,
      totalShiftSales: 500,
      notes: '',
    },
    {
      id: 'z-2',
      shiftNumber: 'SH-2',
      date: nowDay,
      createdAtIso: `${nowDay}T22:00:00.000Z`,
      cashierName: 'منى',
      branch: 'الفرع الرئيسي',
      openingCash: 500,
      expectedCash: 570,
      actualCashCounted: 570,
      difference: 0,
      totalDifferenceAllMethods: 0,
      visaTotal: 0,
      instapayTotal: 0,
      ordersCount: 5,
      totalShiftSales: 570,
      notes: '',
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'aud-1',
      timestamp: `${nowDay} 03:20`,
      actionType: 'post_print_edit',
      title: 'تعديل بعد الطباعة',
      description: 'حذف صنف بعد الطباعة',
      cashierName: 'طارق',
      branch: 'الفرع الرئيسي',
    },
  ];

  const findings = analyzeCashierAnomalies({
    orders,
    auditLogs,
    zReports,
    branchName: 'الفرع الرئيسي',
  });

  const risky = findings.find((f) => f.cashierName === 'طارق');
  const clean = findings.find((f) => f.cashierName === 'منى');

  assertEqual(risky?.riskLevel, 'high_risk', 'طارق flagged as high_risk');
  assertEqual((risky?.riskScore ?? 0) >= 60, true, 'طارق riskScore >= 60');
  assertEqual(clean?.riskLevel, 'normal', 'منى remains normal');
  assertMoney(clean?.riskScore ?? -1, 0, 'منى zero risk score');
});

// ---------------------------------------------------------------------------
// 3. Stock Depletion Forecast + Recipe (BOM) Profitability
// ---------------------------------------------------------------------------

test('stock depletion forecast propagates BOM usage & recipe profitability calculates food cost', () => {
  const nowMs = new Date('2026-10-10T12:00:00.000Z').getTime();

  const rawBeansKg = makeProd('raw-beans', {
    stock: 1.5, // only 1.5 kg left
    cost: 400, // 400 EGP/kg -> 0.25kg = 100 EGP? Let's make 50g = 0.05kg -> 20 EGP!
    price: 0,
    unit: 'كيلو',
    lowStockThreshold: 1,
    nameEg: 'بن إسبريسو خام',
    batches: [
      {
        id: 'b1',
        batchNumber: 'LOT-SOON',
        branchId: 'branch-main',
        branchName: 'الفرع الرئيسي',
        receivedQty: 1.5,
        remainingQty: 1.5,
        unitCost: 400,
        receivedAtIso: '2026-10-01T00:00:00.000Z',
        expiryDate: '2026-10-15', // 5 days from nowMs!
      },
    ],
  });

  const flatWhite = makeProd('drink-fw', {
    stock: 100,
    cost: 20,
    price: 80,
    unit: 'كوب',
    lowStockThreshold: 5,
    nameEg: 'فلات وايت',
  });

  const recipes: BOMRecipe[] = [
    {
      id: 'rec-fw',
      productId: 'drink-fw',
      productName: 'فلات وايت',
      category: 'espresso_drinks',
      sellingPrice: 80,
      totalCost: 20,
      profitMargin: 75,
      ingredients: [
        {
          name: 'بن إسبريسو خام',
          inventoryProductId: 'raw-beans',
          amount: 50,
          unit: 'جرام',
          cost: 20,
        },
      ],
    },
  ];

  // 40 cups sold over 10-day window = 4 cups/day = 200g/day = 0.2 kg/day
  // Wait: over 10 days: 40 * 0.05kg = 2.0 kg consumed => dailyBurnRate = 2.0/10 = 0.2 kg/day
  // remaining 1.5 kg / 0.2 = 7.5 days + batch expiring in 5 days -> 'warning'
  // Let's sell 100 cups over 10 days => 5.0 kg consumed => 0.5 kg/day => 1.5 / 0.5 = 3.0 days -> 'critical'!
  const orders: Order[] = [
    {
      id: 'ord-fw-1',
      orderNumber: 'ORD-FW-1',
      items: [{ product: flatWhite, quantity: 100 }],
      subtotal: 8000,
      discountAmount: 0,
      taxAmount: 1120,
      total: 9120,
      paymentMethod: 'cash',
      orderType: 'takeaway',
      status: 'completed',
      cashierName: 'منى',
      timestamp: '10:00',
      createdAtIso: '2026-10-08T10:00:00.000Z',
      branch: 'الفرع الرئيسي',
    },
  ];

  const forecasts = analyzeStockDepletionForecast({
    products: [rawBeansKg, flatWhite],
    orders,
    recipes,
    windowDays: 10,
    branchId: 'branch-main',
    branchName: 'الفرع الرئيسي',
    nowMs,
  });

  const beansForecast = forecasts.find((f) => f.productId === 'raw-beans');
  assertMoney(beansForecast?.bomIngredientConsumed ?? 0, 5, '100 cups * 50g = 5.0 kg');
  assertMoney(beansForecast?.dailyBurnRate ?? 0, 0.5, '5.0 kg / 10 days = 0.5 kg/day');
  assertMoney(beansForecast?.daysUntilStockout ?? 0, 3, '1.5 kg / 0.5 kg/day = 3 days');
  assertEqual(beansForecast?.status, 'critical', '3 days stockout triggers critical alert');
  assertEqual(beansForecast?.daysToExpiry, 5, 'detects 5 days to batch expiry');

  const profitRows = analyzeRecipeProfitability({
    products: [rawBeansKg, flatWhite],
    orders,
    recipes,
    branchId: 'branch-main',
    branchName: 'الفرع الرئيسي',
  });

  const fwProfit = profitRows.find((r) => r.productId === 'drink-fw');
  assertEqual(fwProfit?.hasBomRecipe, true, 'Flat White matched BOM recipe');
  assertMoney(fwProfit?.bomOrUnitCost ?? 0, 20, '50g @ 400 EGP/kg = 20 EGP cost');
  assertMoney(fwProfit?.unitProfit ?? 0, 60, '80 - 20 = 60 EGP unit profit');
  assertMoney(fwProfit?.foodCostPct ?? 0, 25, '20 / 80 = 25% food cost');
  assertMoney(fwProfit?.totalProfit ?? 0, 6000, '100 cups * 60 = 6000 total profit');
});

// ---------------------------------------------------------------------------
// 4. Daily summary rollup stays truthful when an order is edited or deleted
// ---------------------------------------------------------------------------

test('daily summary delta reverses an edited or deleted order contribution', async () => {
  const { computePrevOrderContribution } = await import('../src/utils/firebaseSync');

  // A completed 114 EGP cash sale that was already rolled up into the day.
  const storedOrder = {
    status: 'completed',
    total: 114,
    netTotal: 114,
    cashCollected: 114,
    cardCollected: 0,
    walletCollected: 0,
    creditCollected: 0,
    partialRefundAmount: 0,
  };
  const before = computePrevOrderContribution(storedOrder);
  assertMoney(before.totalSales, 114, 'stored sale counted in the daily rollup');
  assertEqual(before.ordersCount, 1, 'stored sale counted once');

  // The same order after a refund: its contribution drops to zero, so the delta must remove 114.
  const afterRefund = computePrevOrderContribution({ ...storedOrder, status: 'refunded', netTotal: 0 });
  assertMoney(afterRefund.totalSales, 0, 'refunded order contributes no sales');
  assertMoney(afterRefund.refundsTotal, 114, 'refunded order contributes the refund total');

  // After a delete the order is gone entirely (null document) — the whole 114 is reversed.
  const afterDelete = computePrevOrderContribution(null);
  assertMoney(afterDelete.totalSales, 0, 'deleted order contributes nothing');
  assertEqual(afterDelete.ordersCount, 0, 'deleted order no longer counted');

  // The reverse arithmetic used by the delete path must never go negative.
  const reverse = (base: number, delta: number) => Math.max(0, base - delta);
  assertMoney(reverse(114, afterDelete.totalSales + 114), 0, 'rollup returns to zero after delete');
  assertMoney(reverse(90, 114), 0, 'rollup clamps at zero instead of going negative');
});

suite.run();
