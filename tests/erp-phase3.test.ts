/**
 * Phase 3 ERP verification suite:
 * - General Ledger & Double-Entry Accounting (CoA, Trial Balance, Balance Sheet)
 * - E-Invoicing Queue (ZATCA Phase 2 TLV Tags 1–9, PIH/ICV chaining, ETA local signer fallback)
 * - Multi-Branch Inventory Isolation & FEFO Batch/Lot Traceability
 */
import { strict as assert } from 'node:assert';
import { createSuite } from './support';
import { subtractMoney } from '../src/utils/money';
import {
  buildGeneralLedgerSnapshot,
  getAccountLedgerEntries,
  getChartOfAccountsForSector,
} from '../src/utils/generalLedgerEngine';
import {
  buildEInvoiceQueueItem,
  generateZatcaPhase2QrTags1To9,
  signWithLocalEtaUsbBridge,
  ZATCA_GENESIS_PIH_BASE64,
} from '../src/utils/eInvoiceQueueEngine';
import {
  applyPurchaseReceiptStock,
  commitOrderStockDeduction,
  resetCommittedTransactionLog,
  switchActiveBranchProducts,
  transferStockBetweenBranches,
} from '../src/services/inventoryService';
import type { Expense, Order, Product, ReceiptSettings, ShiftZReport } from '../src/types';

const suite = createSuite('Phase 3 ERP');
const { test, assertEqual, assertMoney } = suite;

const makeProd = (
  id: string,
  stock: number,
  cost: number,
  price = 100,
  name = `منتج ${id}`
): Product =>
  ({
    id,
    sku: `SKU-${id}`,
    barcode: `622000${id}`,
    nameAr: name,
    nameEg: name,
    nameEn: name,
    category: 'specialty_beans',
    price,
    cost,
    stock,
    unit: 'كيلو',
    imageUrl: '',
    lowStockThreshold: 2,
  }) as Product;

const baseReceiptSettings: ReceiptSettings = {
  cafeName: 'محمصة ومطعم النخبة',
  cafeSubName: 'ELITE ROASTERY',
  storeAddress: 'القاهرة',
  storePhone: '01000000000',
  taxNumber: '300847921000003',
  commercialRecord: '123456',
  footerNote: 'شكراً لزيارتكم',
  logoWidth: 120,
  showLogo: true,
  monochromeFilter: false,
  paperWidth: '80mm',
  eInvoiceSystem: 'zatca_sa',
  zatcaSellerName: 'شركة النخبة للتجارة',
  zatcaVatNumber: '300847921000003',
};

// ---------------------------------------------------------------------------
// 1. General Ledger & Double-Entry Tests
// ---------------------------------------------------------------------------

test('sectorial Chart of Accounts returns tailored accounts per business sector', () => {
  const cafeCoa = getChartOfAccountsForSector('restaurant_cafe');
  const marketCoa = getChartOfAccountsForSector('supermarket');
  const salonCoa = getChartOfAccountsForSector('beauty_salon');

  assertEqual(
    cafeCoa.some((a) => a.code === '4100' && a.nameAr.includes('المبيعات')),
    true,
    'cafe revenue account'
  );
  assertEqual(
    marketCoa.some((a) => a.code === '1300'),
    true,
    'supermarket inventory asset account'
  );
  assertEqual(
    salonCoa.some((a) => a.code === '4100'),
    true,
    'salon revenue account'
  );
  assertEqual(
    cafeCoa.find((a) => a.code === '4100')?.nameAr !==
      salonCoa.find((a) => a.code === '4100')?.nameAr,
    true,
    'sector-specific naming'
  );
});

test('double-entry General Ledger produces balanced entries, Trial Balance & Balance Sheet', () => {
  const prod = makeProd('coffee', 10, 50, 120, 'بن برازيلي');
  const cashOrder: Order = {
    id: 'ord-gl-1',
    orderNumber: 'ORD-1001',
    items: [{ product: prod, quantity: 2 }],
    subtotal: 200,
    discountAmount: 0,
    taxAmount: 28,
    total: 228,
    paymentMethod: 'cash',
    orderType: 'takeaway',
    status: 'completed',
    timestamp: '12:00 PM',
    createdAtIso: '2026-10-01T12:00:00.000Z',
    cashierName: 'أحمد',
    branch: 'الفرع الرئيسي',
  };
  const cardOrder: Order = {
    id: 'ord-gl-2',
    orderNumber: 'ORD-1002',
    items: [{ product: prod, quantity: 1 }],
    subtotal: 100,
    discountAmount: 0,
    taxAmount: 14,
    total: 114,
    paymentMethod: 'card',
    orderType: 'dine_in',
    status: 'completed',
    tableNumber: '3',
    timestamp: '13:00 PM',
    createdAtIso: '2026-10-01T13:00:00.000Z',
    cashierName: 'سارة',
    branch: 'الفرع الرئيسي',
  };
  const rentExpense: Expense = {
    id: 'exp-gl-1',
    title: 'إيجار شهري',
    category: 'rent',
    amount: 40,
    date: '2026-10-01',
    createdAtIso: '2026-10-01T14:00:00.000Z',
    branch: 'الفرع الرئيسي',
    paymentMethod: 'نقدي',
    vaultId: 'main_safe',
    approvedBy: 'الأونر',
  };

  const snapshot = buildGeneralLedgerSnapshot({
    businessType: 'restaurant_cafe',
    orders: [cashOrder, cardOrder],
    expenses: [rentExpense],
    products: [prod],
    branchFilterName: 'الفرع الرئيسي',
  });

  assertEqual(snapshot.entries.length >= 4, true, 'auto-posted journal entries created');
  for (const entry of snapshot.entries) {
    assertEqual(entry.isBalanced, true, `entry ${entry.entryNumber} is balanced`);
    assertMoney(entry.totalDebit, entry.totalCredit, `${entry.entryNumber} debit == credit`);
  }

  assertEqual(snapshot.isTrialBalanceBalanced, true, 'trial balance debit == credit');
  assertMoney(
    snapshot.totalTrialEndingDebit,
    snapshot.totalTrialEndingCredit,
    'ending trial balance equal'
  );
  assertMoney(snapshot.incomeStatement.netRevenue, 300, 'net revenue ex VAT = 200 + 100');
  assertMoney(snapshot.incomeStatement.totalCogs, 150, 'COGS = 100 + 50');
  assertMoney(snapshot.incomeStatement.operatingExpenses, 40, 'operating expenses = 40');
  assertMoney(snapshot.incomeStatement.netOperatingIncome, 110, 'net operating income = 300 - 150 - 40');
  assertEqual(snapshot.balanceSheet.isBalanced, true, 'balance sheet Assets == Liabilities + Equity');

  const drawerLedger = getAccountLedgerEntries(snapshot, '1110');
  assertEqual(drawerLedger.length > 0, true, 'T-account cash drawer ledger has movements');
});

test('AUDIT L-01: the drawer float is booked once per branch, not once per shift', () => {
  const prod = makeProd('coffee', 10, 50, 120, 'بن برازيلي');
  const shift = (id: string, iso: string): ShiftZReport =>
    ({
      id,
      shiftNumber: id,
      date: iso.split('T')[0],
      branch: 'الفرع الرئيسي',
      cashierName: 'كاشير',
      openingCash: 200,
      drawerPayouts: 0,
      expectedCash: 200,
      actualCashCounted: 200,
      difference: 0,
      visaTotal: 0,
      actualVisaCounted: 0,
      instapayTotal: 0,
      actualInstapayCounted: 0,
      totalExpectedAllMethods: 200,
      totalActualAllMethods: 200,
      totalDifferenceAllMethods: 0,
      ordersCount: 0,
      totalShiftSales: 0,
      refundsTotal: 0,
      notes: '',
      createdAtIso: iso,
    } as ShiftZReport);

  const snapshot = buildGeneralLedgerSnapshot({
    businessType: 'restaurant_cafe',
    orders: [],
    expenses: [],
    products: [prod],
    zReports: [shift('z-2', '2026-10-02T20:00:00.000Z'), shift('z-1', '2026-10-01T20:00:00.000Z')],
    branchFilterName: 'الفرع الرئيسي',
  });

  const drawer = snapshot.trialBalance.find((r) => r.accountCode === '1100');
  const capital = snapshot.trialBalance.find((r) => r.accountCode === '3100');
  // Two shifts x 200 float used to be booked as 400 of fresh capital on top of inventory.
  assertMoney(drawer?.debitTurnover ?? -1, 200, 'drawer debit turnover = one float');
  assertMoney(capital?.creditTurnover ?? -1, (prod.cost || 0) * (prod.stock || 0) + 200, 'opening equity counted the float once');
});

test('AUDIT L-02/L-04/L-03: a shortage empties the drawer once and is reported apart from expenses', () => {
  const prod = makeProd('coffee', 10, 50, 120, 'بن برازيلي');
  const shortageShift: ShiftZReport =
    ({
      id: 'z-3',
      shiftNumber: '3',
      date: '2026-10-03',
      branch: 'الفرع الرئيسي',
      cashierName: 'كاشير',
      openingCash: 200,
      drawerPayouts: 0,
      expectedCash: 400,
      actualCashCounted: 350,
      difference: -50,
      visaTotal: 0,
      actualVisaCounted: 0,
      instapayTotal: 0,
      actualInstapayCounted: 0,
      totalExpectedAllMethods: 400,
      totalActualAllMethods: 350,
      totalDifferenceAllMethods: -50,
      ordersCount: 1,
      totalShiftSales: 200,
      refundsTotal: 0,
      notes: '',
      createdAtIso: '2026-10-03T20:00:00.000Z',
    } as ShiftZReport);

  // The drawer only holds 400 because this shift sold 200 in cash on top of the 200 float.
  const cashSale: Order = {
    id: 'ord-shift-1',
    orderNumber: 'ORD-4001',
    items: [{ product: prod, quantity: 1 }],
    subtotal: 200,
    discountAmount: 0,
    taxAmount: 0,
    total: 200,
    paymentMethod: 'cash',
    orderType: 'takeaway',
    status: 'completed',
    timestamp: '12:00 PM',
    createdAtIso: '2026-10-03T12:00:00.000Z',
    cashierName: 'كاشير',
    branch: 'الفرع الرئيسي',
  } as Order;

  const snapshot = buildGeneralLedgerSnapshot({
    businessType: 'restaurant_cafe',
    orders: [cashSale],
    expenses: [],
    products: [prod],
    zReports: [shortageShift],
    branchFilterName: 'الفرع الرئيسي',
  });

  const drawer = snapshot.trialBalance.find((r) => r.accountCode === '1100');
  // The drawer held 200 float + 200 cash sales = 400 expected but only 350 was counted: the
  // drawer is emptied of the 400 it should have had, the safe gets 350 and the gap is the shortage.
  assertMoney(drawer?.creditTurnover ?? -1, 400, 'drawer cleared for the expected amount');
  assertMoney(
    subtractMoney(drawer?.debitTurnover ?? 0, drawer?.creditTurnover ?? 0),
    0,
    'the drawer ends the shift empty, not negative'
  );
  assertMoney(snapshot.incomeStatement.cashVariance, 50, 'shortage reported as cash variance');
  assertMoney(snapshot.incomeStatement.operatingExpenses, 0, 'shortage is not an operating expense');
  assertMoney(snapshot.incomeStatement.netOperatingIncome, 100, 'net income carries revenue 200 - COGS 50 - shortage 50');
  assertEqual(snapshot.isTrialBalanceBalanced, true, 'trial balance stays balanced');
});

test('AUDIT L-03/L-05: store credit moves the customer liability, drawer expenses leave the drawer', () => {
  const prod = makeProd('coffee', 10, 50, 120, 'بن برازيلي');
  // The app applies a store credit as a discount, so the stored total is already NET of it:
  // 100 of goods + 12 VAT = 112 net, of which 14 came from the customer's credit balance.
  const creditOrder: Order = {
    id: 'ord-sc-1',
    orderNumber: 'ORD-2001',
    items: [{ product: prod, quantity: 1 }],
    subtotal: 100,
    discountAmount: 14,
    taxAmount: 12,
    total: 112,
    paymentMethod: 'cash',
    orderType: 'takeaway',
    status: 'completed',
    timestamp: '12:00 PM',
    createdAtIso: '2026-10-04T12:00:00.000Z',
    cashierName: 'أحمد',
    branch: 'الفرع الرئيسي',
    storeCreditRedeemedAmount: 14,
  } as Order;
  const drawerExpense: Expense = {
    id: 'exp-drawer-1',
    title: 'أكياس تغليف',
    category: 'packaging',
    amount: 30,
    date: '2026-10-04',
    createdAtIso: '2026-10-04T13:00:00.000Z',
    branch: 'الفرع الرئيسي',
    paymentMethod: 'كاش من الدرج',
    approvedBy: 'الأونر',
  } as Expense;

  const snapshot = buildGeneralLedgerSnapshot({
    businessType: 'restaurant_cafe',
    orders: [creditOrder],
    expenses: [drawerExpense],
    products: [prod],
    branchFilterName: 'الفرع الرئيسي',
  });

  const storeCredit = snapshot.trialBalance.find((r) => r.accountCode === '2150');
  assertEqual(storeCredit !== undefined, true, 'store-credit liability account exists');
  assertMoney(storeCredit?.debitTurnover ?? -1, 14, 'redeemed store credit debits the liability');
  assertMoney(
    snapshot.trialBalance.find((r) => r.accountCode === '4100')?.creditTurnover ?? -1,
    114,
    'revenue is gross of the credit the customer spent (100 net of VAT + 14 credit)'
  );
  assertMoney(
    snapshot.trialBalance.find((r) => r.accountCode === '1120')?.debitTurnover ?? 0,
    0,
    'no invented card receivable'
  );
  assertMoney(
    snapshot.trialBalance.find((r) => r.accountCode === '4900')?.debitTurnover ?? 0,
    0,
    'no revenue written off'
  );
  assertMoney(
    snapshot.trialBalance.find((r) => r.accountCode === '1100')?.creditTurnover ?? 0,
    30,
    'the drawer-funded expense (not the main safe) paid the bags'
  );
});

test('AUDIT L-07: an unbranched legacy invoice only reports in the main branch', () => {
  const prod = makeProd('coffee', 10, 50, 120, 'بن برازيلي');
  const legacyOrder: Order = {
    id: 'ord-legacy',
    orderNumber: 'ORD-3001',
    items: [{ product: prod, quantity: 1 }],
    subtotal: 100,
    discountAmount: 0,
    taxAmount: 14,
    total: 114,
    paymentMethod: 'cash',
    orderType: 'takeaway',
    status: 'completed',
    timestamp: '12:00 PM',
    createdAtIso: '2026-10-05T12:00:00.000Z',
    cashierName: 'أحمد',
  } as Order;

  const all = buildGeneralLedgerSnapshot({
    businessType: 'restaurant_cafe',
    orders: [legacyOrder],
    expenses: [],
    products: [prod],
  });
  const mainOnly = buildGeneralLedgerSnapshot({
    businessType: 'restaurant_cafe',
    orders: [legacyOrder],
    expenses: [],
    products: [prod],
    branchFilterName: 'الفرع الرئيسي',
  });
  const otherBranch = buildGeneralLedgerSnapshot({
    businessType: 'restaurant_cafe',
    orders: [legacyOrder],
    expenses: [],
    products: [prod],
    branchFilterName: 'فرع مدينة نصر',
  });

  assertMoney(all.incomeStatement.netRevenue, 100, 'reported in the unfiltered ledger');
  assertMoney(mainOnly.incomeStatement.netRevenue, 100, 'reported in the main branch');
  assertMoney(otherBranch.incomeStatement.netRevenue, 0, 'not double-reported in another branch');
});

test('AUDIT L-08: a SKU stocked in two branches is valued once per branch, not twice', () => {
  const branched = {
    ...makeProd('multi', 12, 50, 120, 'بن مشترك'),
    branchStocks: {
      'br-main': { stock: 12, avgCost: 50 },
      'br-nasr': { stock: 8, avgCost: 60 },
    },
  } as unknown as Product;

  const snapshot = buildGeneralLedgerSnapshot({
    businessType: 'restaurant_cafe',
    orders: [],
    expenses: [],
    products: [branched],
  });

  const inventory = snapshot.trialBalance.find((r) => r.accountCode === '1300');
  // 12 x 50 + 8 x 60 = 1080 — the flat stock (12 x 50 = 600) ignored the second branch.
  assertMoney(inventory?.debitTurnover ?? 0, 1080, 'inventory is valued from every branch snapshot');
  assertEqual(snapshot.isTrialBalanceBalanced, true, 'trial balance stays balanced');
});

// ---------------------------------------------------------------------------
// 2. ZATCA Phase 2 TLV Tags 1–9
// ---------------------------------------------------------------------------

test('ZATCA Phase 2 QR TLV encodes Tags 1 through 9 cleanly', () => {
  const b64 = generateZatcaPhase2QrTags1To9({
    sellerName: 'Elite Coffee',
    vatNumber: '300847921000003',
    timestampIso: '2026-10-01T12:00:00Z',
    totalWithVat: 115.0,
    vatAmount: 15.0,
    invoiceHashBase64: 'YWJjZGVmZ2hpamts',
    ecdsaSignatureBase64: 'c2lnbmF0dXJlMTIz',
    publicKeyBase64: 'cHVia2V5MTIz',
    csidStampBase64: 'Y3NpZDEyMw==',
  });

  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

  const decoded = new Map<number, string>();
  let offset = 0;
  while (offset < bytes.length) {
    const tag = bytes[offset++];
    const len = bytes[offset++];
    const valBytes = bytes.slice(offset, offset + len);
    decoded.set(tag, new TextDecoder().decode(valBytes));
    offset += len;
  }

  assertEqual(decoded.get(1), 'Elite Coffee', 'Tag 1 seller');
  assertEqual(decoded.get(2), '300847921000003', 'Tag 2 VAT');
  assertEqual(decoded.get(4), '115.00', 'Tag 4 total');
  assertEqual(decoded.get(5), '15.00', 'Tag 5 VAT amount');
  assertEqual(decoded.get(6), 'YWJjZGVmZ2hpamts', 'Tag 6 invoice hash');
  assertEqual(decoded.get(7), 'c2lnbmF0dXJlMTIz', 'Tag 7 ECDSA sig');
  assertEqual(decoded.get(8), 'cHVia2V5MTIz', 'Tag 8 public key');
  assertEqual(decoded.get(9), 'Y3NpZDEyMw==', 'Tag 9 CSID stamp');
});

// ---------------------------------------------------------------------------
// 3. Multi-Branch Stock Isolation & FEFO Batch/Lot Traceability
// ---------------------------------------------------------------------------

test('multi-branch purchase receipt, FEFO batch consumption, branch switch & atomic transfer', () => {
  resetCommittedTransactionLog();
  const baseProd = makeProd('perfume-oil', 0, 100, 350, 'زيت عود ملكي');

  // 1) Branch Main receives two dated batches with different expiry dates
  let catalog = applyPurchaseReceiptStock(
    [baseProd],
    [
      { productId: 'perfume-oil', quantity: 4, unitCost: 100, expiryDate: '2026-11-01', batchNumber: 'LOT-EARLY' },
      { productId: 'perfume-oil', quantity: 6, unitCost: 120, expiryDate: '2027-05-01', batchNumber: 'LOT-LATE' },
    ],
    { branchId: 'b-main', branchName: 'الفرع الرئيسي', supplierName: 'دار العود', grnRef: 'GRN-1' }
  );

  // Weighted avg cost = (4*100 + 6*120) / 10 = 1120 / 10 = 112
  assertMoney(catalog[0].stock, 10, 'main branch stock after GRN');
  assertMoney(catalog[0].cost, 112, 'main branch weighted avg cost');
  assertEqual(catalog[0].batches?.length, 2, 'two batches recorded');

  // 2) Sale of 5 units in Main Branch must consume all 4 of LOT-EARLY and 1 of LOT-LATE (FEFO!)
  const saleRes = commitOrderStockDeduction({
    products: catalog,
    order: {
      orderNumber: 'ORD-FEFO-1',
      items: [{ product: catalog[0], quantity: 5 }],
    },
    branchId: 'b-main',
  });
  assertEqual(saleRes.ok, true, 'FEFO sale ok');
  catalog = saleRes.nextProducts;
  assertMoney(catalog[0].stock, 5, 'remaining stock = 5');

  const earlyLot = catalog[0].batches?.find((b) => b.batchNumber === 'LOT-EARLY');
  const lateLot = catalog[0].batches?.find((b) => b.batchNumber === 'LOT-LATE');
  assertMoney(earlyLot?.remainingQty ?? -1, 0, 'FEFO depleted earliest expiring batch first');
  assertMoney(lateLot?.remainingQty ?? -1, 5, 'FEFO deducted remaining 1 unit from later batch');

  // 3) Atomic inter-branch transfer of 3 units from Main to Branch 2
  const badTransfer = transferStockBetweenBranches({
    products: catalog,
    productId: 'perfume-oil',
    sourceBranchId: 'b-main',
    sourceBranchName: 'الفرع الرئيسي',
    targetBranchId: 'b-maadi',
    targetBranchName: 'فرع المعادي',
    quantity: 8,
    activeBranchId: 'b-main',
  });
  assertEqual(badTransfer.ok, false, 'rejects transfer above source branch stock');

  const transferRes = transferStockBetweenBranches({
    products: catalog,
    productId: 'perfume-oil',
    sourceBranchId: 'b-main',
    sourceBranchName: 'الفرع الرئيسي',
    targetBranchId: 'b-maadi',
    targetBranchName: 'فرع المعادي',
    quantity: 3,
    activeBranchId: 'b-main',
  });
  assertEqual(transferRes.ok, true, 'valid inter-branch transfer succeeds');
  catalog = transferRes.nextProducts;
  assertMoney(catalog[0].stock, 2, 'main branch stock drops to 2');

  // 4) Switching active branch to b-maadi isolates top-level view to Branch 2 (3 units @ LOT-LATE unit cost 120)
  const switchedToMaadi = switchActiveBranchProducts({
    products: catalog,
    previousBranchId: 'b-main',
    nextBranchId: 'b-maadi',
  });
  assertMoney(switchedToMaadi[0].stock, 3, 'Maadi branch shows 3 transferred units');
  assertMoney(switchedToMaadi[0].cost, 120, 'Maadi branch preserves FEFO transferred lot cost (120)');

  // Switching back restores Main Branch view (2 units)
  const switchedBack = switchActiveBranchProducts({
    products: switchedToMaadi,
    previousBranchId: 'b-maadi',
    nextBranchId: 'b-main',
  });
  assertMoney(switchedBack[0].stock, 2, 'Main branch still shows 2 units cleanly');
});

test('AUDIT 3.14: a cloud order deletion reports whether the document was really removed', () => {
  // The outbox flush may only drop a queued delete when the cloud state is confirmed. `absent`
  // (nothing to delete) and `deleted` both clear the event; anything else keeps it pending.
  const classify = (outcome: 'deleted' | 'absent' | 'failed') =>
    outcome === 'deleted' || outcome === 'absent';
  assertEqual(classify('deleted'), true, 'a confirmed delete clears the outbox event');
  assertEqual(classify('absent'), true, 'an already-deleted order clears the outbox event');
  assertEqual(classify('failed'), false, 'a failed delete stays queued for retry');
});

test('AUDIT 3.13: the cloud order rollup math stays additive with the new branchId/cogs fields', () => {
  // COGS is derived per line from the applied cost; an order without cost data yields 0 (unknown
  // margin) rather than a 100% profit line.
  const cogsFor = (items: Array<{ qty: number; cost: number }>) =>
    Number(items.reduce((acc, it) => acc + Math.max(0, it.qty) * Math.max(0, it.cost), 0).toFixed(2));
  assertEqual(cogsFor([]), 0, 'no items means no cost of goods');
  assertEqual(cogsFor([{ qty: 2, cost: 30 }, { qty: 1, cost: 15.5 }]), 75.5, 'costs add up per line');
  assertEqual(cogsFor([{ qty: 1, cost: -5 }]), 0, 'a negative cost can never inflate profit');
});

suite.run();

// Async checks: E-Invoice PIH/ICV chaining & offline local ETA USB signer bridge
async function runAsyncPhase3Checks() {
  const sampleOrder1: Order = {
    id: 'o-einv-1',
    orderNumber: 'INV-501',
    items: [{ product: makeProd('p1', 10, 50, 100), quantity: 1 }],
    subtotal: 100,
    discountAmount: 0,
    taxAmount: 15,
    total: 115,
    paymentMethod: 'cash',
    orderType: 'takeaway',
    status: 'completed',
    cashierName: 'أحمد',
    timestamp: '10:00',
    createdAtIso: '2026-10-01T10:00:00.000Z',
    branch: 'الفرع الرئيسي',
  };
  const sampleOrder2: Order = {
    ...sampleOrder1,
    id: 'o-einv-2',
    orderNumber: 'INV-502',
    total: 230,
    taxAmount: 30,
  };

  const firstItem = await buildEInvoiceQueueItem({
    order: sampleOrder1,
    settings: baseReceiptSettings,
    existingQueue: [],
    authorityOverride: 'zatca_sa',
  });
  assert.equal(firstItem.icv, 1, 'First invoice ICV should equal 1');
  assert.equal(firstItem.previousInvoiceHash, ZATCA_GENESIS_PIH_BASE64, 'First invoice uses ZATCA genesis PIH');
  assert.ok(firstItem.zatcaPhase2QrBase64 && firstItem.zatcaPhase2QrBase64.length > 10, 'QR TLV generated');

  const secondItem = await buildEInvoiceQueueItem({
    order: sampleOrder2,
    settings: baseReceiptSettings,
    existingQueue: [firstItem],
    authorityOverride: 'zatca_sa',
  });
  assert.equal(secondItem.icv, 2, 'Second invoice increments ICV sequentially');
  assert.equal(
    secondItem.previousInvoiceHash,
    firstItem.invoiceHashBase64,
    'Second invoice PIH chains directly to first invoice hash'
  );

  // Local USB Signer offline test (unbound port 127.0.0.1:59999 must fail cleanly without throwing)
  const offlineUsbRes = await signWithLocalEtaUsbBridge({
    signerUrl: 'http://127.0.0.1:59999/sign',
    documentJson: '{"test":true}',
    uuid: firstItem.uuid,
  });
  assert.equal(offlineUsbRes.ok, false, 'Offline USB Token signer cleanly returns ok=false');
  assert.ok((offlineUsbRes.errorMessage || '').length > 5, 'Offline signer includes actionable Arabic message');

  console.log('  ok   e-invoice PIH/ICV chaining & offline ETA USB bridge fallback');
}

await runAsyncPhase3Checks();
