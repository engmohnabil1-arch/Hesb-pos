/**
 * Phase 3 ERP verification suite:
 * - General Ledger & Double-Entry Accounting (CoA, Trial Balance, Balance Sheet)
 * - E-Invoicing Queue (ZATCA Phase 2 TLV Tags 1–9, PIH/ICV chaining, ETA local signer fallback)
 * - Multi-Branch Inventory Isolation & FEFO Batch/Lot Traceability
 */
import { strict as assert } from 'node:assert';
import { createSuite } from './support';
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
import type { Expense, Order, Product, ReceiptSettings } from '../src/types';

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
