/**
 * generalLedgerEngine.ts
 * محرك دفتر الأستاذ العام والقيد المزدوج المتكامل (General Ledger & Double-Entry ERP Engine)
 * يبني شجرة حسابات مخصصة لكل قطاع تجاري، ويرحّل قيوداً مزدوجة متزنة آلياً مع كل عملية،
 * ويستخرج ميزان المراجعة وقائمة المركز المالي وكشوف الحسابات التفصيلية.
 */

import {
  BusinessActivityMode,
  Expense,
  Order,
  Product,
  ShiftZReport,
} from '../types';
import {
  addMoney,
  multiplyMoney,
  roundMoney,
  subtractMoney,
  sumMoney,
} from './money';
import {
  getEffectiveOrderTax,
  getEffectiveOrderTotal,
  getExpenseVaultId,
  getOrderCOGS,
  getOrderCardCollection,
  getOrderCashCollection,
  getOrderCreditReceivable,
  getOrderNetRevenueExTaxAndDelivery,
  getOrderWalletCollection,
  isDrawerFundedExpense,
  isExternalAggregatorOrder,
  isOperatingExpense,
  isOrderCountableSale,
  resolveCanonicalExpenseDate,
  resolveCanonicalOrderDate,
} from './accountingEngine';

export type AccountCategory = 'asset' | 'liability' | 'equity' | 'revenue' | 'cogs' | 'expense';
export type NormalBalanceSide = 'debit' | 'credit';

export interface AccountDefinition {
  code: string;
  nameAr: string;
  nameEn: string;
  category: AccountCategory;
  normalBalance: NormalBalanceSide;
  parentCode?: string;
  isSystemLocked?: boolean;
}

export interface JournalLine {
  accountCode: string;
  accountNameAr: string;
  debit: number;
  credit: number;
  memo?: string;
}

export type JournalSourceType =
  | 'opening_inventory'
  | 'pos_invoice'
  | 'refund_credit_note'
  | 'operating_expense'
  | 'supplier_grn'
  | 'supplier_payment'
  | 'wholesale_collection'
  | 'wastage_voucher'
  | 'z_report_shift'
  | 'customer_deposit'
  | 'deferred_revenue'
  | 'service_commission'
  | 'manual_journal';

export interface JournalEntry {
  id: string;
  entryNumber: string;
  date: string;
  timestampIso: string;
  branch: string;
  sourceType: JournalSourceType;
  sourceRef: string;
  description: string;
  lines: JournalLine[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
}

export interface TrialBalanceRow {
  accountCode: string;
  accountNameAr: string;
  category: AccountCategory;
  normalBalance: NormalBalanceSide;
  debitTurnover: number;
  creditTurnover: number;
  endingDebit: number;
  endingCredit: number;
  netBalance: number;
}

export interface BalanceSheetLine {
  accountCode: string;
  accountNameAr: string;
  amount: number;
}

export interface BalanceSheetStatement {
  asOfDate: string;
  assets: BalanceSheetLine[];
  liabilities: BalanceSheetLine[];
  equity: BalanceSheetLine[];
  currentPeriodNetIncome: number;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  totalLiabilitiesAndEquity: number;
  imbalanceDifference: number;
  isBalanced: boolean;
}

export interface IncomeStatementSummary {
  totalSalesRevenue: number;
  totalDeliveryRevenue: number;
  salesReturns: number;
  netRevenue: number;
  totalCogs: number;
  wastageLoss: number;
  grossProfit: number;
  operatingExpenses: number;
  /** Drawer/cash shortages and overages (6800) — shown apart from operating expenses. */
  cashVariance: number;
  netOperatingIncome: number;
}

export interface AccountLedgerMovement {
  entryId: string;
  entryNumber: string;
  date: string;
  sourceType: JournalSourceType;
  sourceRef: string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
}

export interface GeneralLedgerSnapshot {
  chartOfAccounts: AccountDefinition[];
  entries: JournalEntry[];
  trialBalance: TrialBalanceRow[];
  totalTrialDebitTurnover: number;
  totalTrialCreditTurnover: number;
  totalTrialEndingDebit: number;
  totalTrialEndingCredit: number;
  isTrialBalanceBalanced: boolean;
  incomeStatement: IncomeStatementSummary;
  balanceSheet: BalanceSheetStatement;
}

export interface ExternalAccountingInputs {
  grnList?: Array<{
    id: string;
    grnNumber: string;
    supplierName: string;
    date: string;
    invoiceRef?: string;
    totalAmount: number;
    paidAmount: number;
    creditAmount: number;
    branch?: string;
  }>;
  supplierLedger?: Array<{
    id: string;
    supplierId: string;
    date: string;
    refNumber: string;
    type: 'grn_invoice' | 'payment' | 'purchase_return' | 'refund';
    description: string;
    debit: number;
    credit: number;
  }>;
  treasuryVouchers?: Array<{
    id: string;
    type: 'receipt' | 'payment' | 'supplier_refund';
    vaultId?: 'cashier_drawer' | 'main_safe' | 'bank_account' | 'digital_wallet';
    amount: number;
    branch?: string;
    description: string;
    date: string;
    createdAtIso?: string;
    reference?: string;
  }>;
  wastageHistory?: Array<{
    id: string;
    voucherNo: string;
    date: string;
    productName: string;
    quantity: number;
    totalLoss: number;
    reason: string;
    branch?: string;
  }>;
  deposits?: Array<{
    id: string;
    reference: string;
    description: string;
    amount: number;
    date?: string;
    branch?: string;
    vaultId?: 'cashier_drawer' | 'main_safe' | 'bank_account' | 'digital_wallet';
    status: 'received' | 'applied' | 'refunded';
  }>;
  deferredSubscriptions?: Array<{
    id: string;
    reference: string;
    description: string;
    totalAmount: number;
    recognizedAmount: number;
    date?: string;
    branch?: string;
    vaultId?: 'cashier_drawer' | 'main_safe' | 'bank_account' | 'digital_wallet';
  }>;
  serviceCommissions?: Array<{
    id: string;
    reference: string;
    description: string;
    amount: number;
    date?: string;
    branch?: string;
  }>;
  manualEntries?: JournalEntry[];
}

function getSectorSpecificAccountLabels(businessType: BusinessActivityMode = 'restaurant_cafe'): {
  inventoryLabel: string;
  salesLabel: string;
  cogsLabel: string;
} {
  switch (businessType) {
    case 'cafe_only':
      return {
        inventoryLabel: 'مخزون حبوب البن ومستلزمات الكافيه',
        salesLabel: 'إيرادات مبيعات المشروبات والبن',
        cogsLabel: 'تكلفة البن والمشروبات المباعة',
      };
    case 'patisserie_sweets':
      return {
        inventoryLabel: 'مخزون خامات الحلويات والشوكولاتة',
        salesLabel: 'إيرادات الحلواني والباتيسري والتورت',
        cogsLabel: 'تكلفة إنتاج ومبيعات الحلواني',
      };
    case 'coffee_mill_only':
      return {
        inventoryLabel: 'مخزون الدقيق والزبدة ومواد الخبيز',
        salesLabel: 'إيرادات المخبوزات والفرن الطازج',
        cogsLabel: 'تكلفة المخبوزات المباعة',
      };
    case 'perfumery':
      return {
        inventoryLabel: 'مخزون الزيوت العطرية والزجاجات والبخور',
        salesLabel: 'إيرادات مبيعات العطور والتركيبات',
        cogsLabel: 'تكلفة الزيوت والعبوات المباعة',
      };
    case 'beauty_salon':
      return {
        inventoryLabel: 'مخزون الصبغات ومستحضرات التجميل',
        salesLabel: 'إيرادات خدمات الصالون والعناية',
        cogsLabel: 'تكلفة المستلزمات والخدمات',
      };
    case 'gym_fitness':
      return {
        inventoryLabel: 'مخزون المكملات والمشروبات الرياضية',
        salesLabel: 'إيرادات الاشتراكات والتدريب والمكملات',
        cogsLabel: 'تكلفة المكملات والباقات',
      };
    case 'general_commercial':
      return {
        inventoryLabel: 'مخزون الأجهزة والأدوات المنزلية والتجزئة العامة',
        salesLabel: 'إيرادات مبيعات التجزئة العامة والأجهزة المنزلية',
        cogsLabel: 'تكلفة الأجهزة والبضاعة العامة المباعة',
      };
    case 'supermarket':
    case 'produce_market':
      return {
        inventoryLabel: 'مخزون السلع الغذائية والبضاعة',
        salesLabel: 'إيرادات مبيعات السوبر ماركت والطازج',
        cogsLabel: 'تكلفة البضاعة المباعة',
      };
    case 'retail_fashion':
      return {
        inventoryLabel: 'مخزون الملابس والأحذية والموديلات',
        salesLabel: 'إيرادات مبيعات الملابس والتجزئة',
        cogsLabel: 'تكلفة الموديلات المباعة',
      };
    case 'electrical_hardware':
      return {
        inventoryLabel: 'مخزون الكابلات والعدد والأدوات الكهربائية',
        salesLabel: 'إيرادات مبيعات الأدوات الكهربائية',
        cogsLabel: 'تكلفة الأدوات والكابلات المباعة',
      };
    case 'bookstore_stationary':
      return {
        inventoryLabel: 'مخزون الكتب والقرطاسية والورق',
        salesLabel: 'إيرادات مبيعات المكتبة والطباعة',
        cogsLabel: 'تكلفة الكتب والطباعة المباعة',
      };
    default:
      return {
        inventoryLabel: 'مخزون الخامات والسلع الغذائية',
        salesLabel: 'إيرادات المبيعات والتشغيل (صالة وتيك أواي)',
        cogsLabel: 'تكلفة البضاعة والريسبي المباع (COGS)',
      };
  }
}

export function getChartOfAccountsForSector(
  businessType: BusinessActivityMode = 'restaurant_cafe'
): AccountDefinition[] {
  const labels = getSectorSpecificAccountLabels(businessType);
  return [
    // 1000 Assets
    { code: '1100', nameAr: 'النقدية بدرج الكاشير', nameEn: 'Cash in Drawer', category: 'asset', normalBalance: 'debit', isSystemLocked: true },
    { code: '1110', nameAr: 'الخزينة الرئيسية', nameEn: 'Main Safe', category: 'asset', normalBalance: 'debit', isSystemLocked: true },
    { code: '1120', nameAr: 'حسابات البنك والفيزا (مدى/بطاقات)', nameEn: 'Bank & Card Clearing', category: 'asset', normalBalance: 'debit', isSystemLocked: true },
    { code: '1130', nameAr: 'المحافظ الإلكترونية وانستا باي', nameEn: 'Digital Wallets & InstaPay', category: 'asset', normalBalance: 'debit', isSystemLocked: true },
    { code: '1200', nameAr: 'ذمم العملاء (الآجل والجملة B2B)', nameEn: 'Accounts Receivable', category: 'asset', normalBalance: 'debit', isSystemLocked: true },
    { code: '1210', nameAr: 'مستحقات تطبيقات التوصيل (طلبات/هنقرستيشن)', nameEn: 'Delivery Aggregators Receivable', category: 'asset', normalBalance: 'debit', isSystemLocked: true },
    { code: '1300', nameAr: labels.inventoryLabel, nameEn: 'Merchandise & Raw Inventory', category: 'asset', normalBalance: 'debit', isSystemLocked: true },
    { code: '1400', nameAr: 'ضريبة مدخلات مشتريات قابلة للخصم', nameEn: 'Input VAT Receivable', category: 'asset', normalBalance: 'debit' },

    // 2000 Liabilities
    { code: '2100', nameAr: 'حسابات الموردين (الدائنين)', nameEn: 'Accounts Payable', category: 'liability', normalBalance: 'credit', isSystemLocked: true },
    { code: '2200', nameAr: 'ضريبة القيمة المضافة المستحقة (مخرجات)', nameEn: 'Output VAT Payable', category: 'liability', normalBalance: 'credit', isSystemLocked: true },
    { code: '2300', nameAr: 'رسوم الخدمة المجمعة للطاقم', nameEn: 'Service Charge Payable', category: 'liability', normalBalance: 'credit' },
    { code: '2150', nameAr: 'أرصدة عملاء وكريدت المتجر (دائن)', nameEn: 'Customer Store Credit', category: 'liability', normalBalance: 'credit' },
    { code: '2120', nameAr: 'عربون حجوزات عملاء (التزام)', nameEn: 'Customer Deposits Payable', category: 'liability', normalBalance: 'credit' },
    { code: '2130', nameAr: 'إيرادات اشتراكات مؤجلة (التزام)', nameEn: 'Deferred Subscription Revenue', category: 'liability', normalBalance: 'credit' },
    { code: '2140', nameAr: 'عمولات مستحقة للمختصين (التزام)', nameEn: 'Service Commissions Payable', category: 'liability', normalBalance: 'credit' },

    // 3000 Equity
    { code: '3100', nameAr: 'رأس المال والرصيد الافتتاحي', nameEn: 'Owner Capital & Opening Equity', category: 'equity', normalBalance: 'credit', isSystemLocked: true },
    { code: '3200', nameAr: 'الأرباح المحتجزة والتسويات', nameEn: 'Retained Earnings', category: 'equity', normalBalance: 'credit', isSystemLocked: true },

    // 4000 Revenue
    { code: '4100', nameAr: labels.salesLabel, nameEn: 'Sales Revenue', category: 'revenue', normalBalance: 'credit', isSystemLocked: true },
    { code: '4200', nameAr: 'إيرادات خدمات التوصيل والشحن', nameEn: 'Delivery Fee Revenue', category: 'revenue', normalBalance: 'credit' },
    { code: '4900', nameAr: 'مردودات ومسموحات المبيعات', nameEn: 'Sales Returns & Allowances', category: 'revenue', normalBalance: 'debit' },

    // 5000 Cost of Goods Sold
    { code: '5100', nameAr: labels.cogsLabel, nameEn: 'Cost of Goods Sold', category: 'cogs', normalBalance: 'debit', isSystemLocked: true },
    { code: '5200', nameAr: 'تكلفة الهالك والتالف المخزني', nameEn: 'Inventory Wastage & Shrinkage', category: 'cogs', normalBalance: 'debit' },

    // 6000 Operating Expenses
    { code: '6100', nameAr: 'مصروفات الرواتب والأجور والحوافز', nameEn: 'Payroll & Salaries', category: 'expense', normalBalance: 'debit' },
    { code: '6200', nameAr: 'مصروف الإيجار والتمليك', nameEn: 'Rent Expense', category: 'expense', normalBalance: 'debit' },
    { code: '6300', nameAr: 'مصروفات الكهرباء والمياه والمرافق', nameEn: 'Utilities Expense', category: 'expense', normalBalance: 'debit' },
    { code: '6400', nameAr: 'مصروفات الصيانة والإصلاح', nameEn: 'Maintenance Expense', category: 'expense', normalBalance: 'debit' },
    { code: '6500', nameAr: 'مصروفات التسويق والإعلان', nameEn: 'Marketing Expense', category: 'expense', normalBalance: 'debit' },
    { code: '6600', nameAr: 'عمولات منصات وتطبيقات التوصيل', nameEn: 'Aggregator Commissions', category: 'expense', normalBalance: 'debit' },
    { code: '6700', nameAr: 'مصروفات التعبئة والتغليف ومستلزمات التشغيل', nameEn: 'Packaging & Supplies', category: 'expense', normalBalance: 'debit' },
    { code: '6800', nameAr: 'فروق وعجز الورديات والخزينة', nameEn: 'Cash Short / Over Variance', category: 'expense', normalBalance: 'debit' },
    { code: '6900', nameAr: 'مصروفات تشغيلية وإدارية أخرى', nameEn: 'Other Operating Expenses', category: 'expense', normalBalance: 'debit' },
    { code: '6950', nameAr: 'عمولات خدمات المختصين', nameEn: 'Specialist Service Commissions', category: 'expense', normalBalance: 'debit' },
  ];
}

function mapExpenseCategoryToAccountCode(category?: string, title?: string): string {
  const c = (category || '').toLowerCase();
  const t = (title || '').toLowerCase();
  if (c === 'salaries' || t.includes('راتب') || t.includes('رواتب') || t.includes('أجور')) return '6100';
  if (c === 'rent' || t.includes('إيجار') || t.includes('ايجار')) return '6200';
  if (c === 'utilities' || t.includes('كهرباء') || t.includes('مياه') || t.includes('نت') || t.includes('غاز')) return '6300';
  if (c === 'maintenance' || t.includes('صيانة')) return '6400';
  if (c === 'marketing' || t.includes('إعلان') || t.includes('تسويق')) return '6500';
  if (c === 'packaging' || t.includes('أكياس') || t.includes('تغليف') || t.includes('علب')) return '6700';
  if (t.includes('عجز')) return '6800';
  return '6900';
}

function mapVaultIdToAccountCode(
  vaultId?: 'cashier_drawer' | 'main_safe' | 'bank_account' | 'digital_wallet'
): string {
  switch (vaultId) {
    case 'cashier_drawer':
      return '1100';
    case 'bank_account':
      return '1120';
    case 'digital_wallet':
      return '1130';
    default:
      return '1110';
  }
}

function createBalancedJournalEntry(params: {
  id: string;
  entrySeq: number;
  date: string;
  timestampIso: string;
  branch: string;
  sourceType: JournalSourceType;
  sourceRef: string;
  description: string;
  rawLines: Array<{ accountCode: string; debit?: number; credit?: number; memo?: string }>;
  accountMap: Map<string, AccountDefinition>;
}): JournalEntry | null {
  const cleanLines: JournalLine[] = [];
  for (const rl of params.rawLines) {
    const debit = roundMoney(Math.max(0, rl.debit || 0));
    const credit = roundMoney(Math.max(0, rl.credit || 0));
    if (debit <= 0 && credit <= 0) continue;
    const acc = params.accountMap.get(rl.accountCode);
    cleanLines.push({
      accountCode: rl.accountCode,
      accountNameAr: acc?.nameAr || `حساب ${rl.accountCode}`,
      debit,
      credit,
      memo: rl.memo,
    });
  }

  if (cleanLines.length < 2) return null;

  let totalDebit = sumMoney(cleanLines.map((l) => l.debit));
  let totalCredit = sumMoney(cleanLines.map((l) => l.credit));
  const diff = roundMoney(subtractMoney(totalDebit, totalCredit));

  // Auto-reconcile sub-piastre rounding drift (<= 0.05) onto the final matching side
  if (diff !== 0 && Math.abs(diff) <= 0.05) {
    if (diff > 0) {
      const creditLine = [...cleanLines].reverse().find((l) => l.credit > 0);
      if (creditLine) {
        creditLine.credit = addMoney(creditLine.credit, diff);
      }
    } else {
      const debitLine = [...cleanLines].reverse().find((l) => l.debit > 0);
      if (debitLine) {
        debitLine.debit = addMoney(debitLine.debit, Math.abs(diff));
      }
    }
    totalDebit = sumMoney(cleanLines.map((l) => l.debit));
    totalCredit = sumMoney(cleanLines.map((l) => l.credit));
  }

  return {
    id: params.id,
    entryNumber: `JE-${String(params.entrySeq).padStart(5, '0')}`,
    date: params.date,
    timestampIso: params.timestampIso,
    branch: params.branch || 'الفرع الرئيسي',
    sourceType: params.sourceType,
    sourceRef: params.sourceRef,
    description: params.description,
    lines: cleanLines,
    totalDebit,
    totalCredit,
    isBalanced: Math.abs(subtractMoney(totalDebit, totalCredit)) < 0.01,
  };
}

export function buildGeneralLedgerSnapshot(params: {
  businessType?: BusinessActivityMode;
  orders: readonly Order[];
  expenses: readonly Expense[];
  products: readonly Product[];
  zReports?: readonly ShiftZReport[];
  branchFilterName?: string;
  externalInputs?: ExternalAccountingInputs;
}): GeneralLedgerSnapshot {
  const {
    businessType = 'restaurant_cafe',
    orders,
    expenses,
    products,
    zReports = [],
    branchFilterName,
    externalInputs = {},
  } = params;

  const chartOfAccounts = getChartOfAccountsForSector(businessType);
  const accountMap = new Map(chartOfAccounts.map((acc) => [acc.code, acc]));
  const entries: JournalEntry[] = [];
  let seq = 1;

  // ACCOUNTING (audit L-07): an unbranched row belongs to the MAIN branch only. It used to match
  // every filter, so one legacy invoice was reported as revenue of every branch at once.
  const mainBranchName = 'الفرع الرئيسي';
  const rowBranch = (b?: string) => (b && String(b).trim() ? String(b).trim() : mainBranchName);
  const scopedOrders = branchFilterName
    ? orders.filter((o) => rowBranch(o.branch) === branchFilterName)
    : orders;
  const scopedExpenses = branchFilterName
    ? expenses.filter((e) => rowBranch(e.branch) === branchFilterName)
    : expenses;
  const scopedZReports = branchFilterName
    ? zReports.filter((z) => rowBranch(z.branch) === branchFilterName)
    : zReports;

  // 1. Opening Inventory & COGS Baseline Capital Balancing Entry
  // Ensures Inventory Asset (1300) carries current valuation + consumed stock back to Equity (3100)
  // ACCOUNTING (audit L-08): two branches holding the same SKU were valued twice, because the
  // ledger read the flat product.stock while sales deduct from product.branchStocks. When the
  // per-branch snapshots exist they are the truth; the flat stock is only the legacy fallback.
  const valueProductStock = (p: Product): number => {
    const snapshots = p.branchStocks ? Object.values(p.branchStocks) : [];
    if (snapshots.length === 0) return multiplyMoney(Math.max(0, p.cost || 0), Math.max(0, p.stock || 0));
    return sumMoney(
      snapshots.map((snap) =>
        multiplyMoney(
          Math.max(0, (snap && snap.avgCost) || p.cost || 0),
          Math.max(0, (snap && snap.stock) || 0)
        )
      )
    );
  };
  const currentInventoryValue = sumMoney(products.map(valueProductStock));
  const totalSoldCogs = sumMoney(
    scopedOrders.filter(isOrderCountableSale).map((o) => getOrderCOGS(o))
  );
  const totalGrnValue = sumMoney(
    (externalInputs.grnList || [])
      .filter((g) => !branchFilterName || !g.branch || g.branch === branchFilterName)
      .map((g) => Math.max(0, g.totalAmount || 0))
  );
  const totalWastageValue = sumMoney(
    (externalInputs.wastageHistory || [])
      .filter((w) => !branchFilterName || !w.branch || w.branch === branchFilterName)
      .map((w) => Math.max(0, w.totalLoss || 0))
  );
  const impliedOpeningInventory = Math.max(
    0,
    roundMoney(
      subtractMoney(addMoney(addMoney(currentInventoryValue, totalSoldCogs), totalWastageValue), totalGrnValue)
    )
  );
  // ACCOUNTING (audit L-01): the drawer float is capital injected ONCE per branch, not on every
  // shift. Summing each shift's opening cash booked a fresh equity line every morning and
  // inflated both 1100 and 3100 by (shifts x float). Only the earliest closed shift counts.
  const earliestShift = scopedZReports
    .filter((z) => !z.isXReport)
    .sort((a, b) => {
      const ta = Date.parse(a.createdAtIso || '') || 0;
      const tb = Date.parse(b.createdAtIso || '') || 0;
      return ta - tb;
    })[0];
  const totalOpeningFloats = Math.max(0, roundMoney(earliestShift?.openingCash || 0));
  if (impliedOpeningInventory > 0 || totalOpeningFloats > 0) {
    const openingEntry = createBalancedJournalEntry({
      id: 'je-opening-baseline',
      entrySeq: seq++,
      date: new Date().toISOString().split('T')[0],
      timestampIso: new Date().toISOString(),
      branch: branchFilterName || 'الفرع الرئيسي',
      sourceType: 'opening_inventory',
      sourceRef: 'OPEN-BAL-01',
      description: 'القيد الافتتاحي للمخزون السلعي وعهد البداية ورأس المال العامل',
      rawLines: [
        { accountCode: '1300', debit: impliedOpeningInventory, memo: 'رصيد المخزون المبدئي' },
        { accountCode: '1100', debit: totalOpeningFloats, memo: 'عهد فتح الدرج المسجلة' },
        {
          accountCode: '3100',
          credit: addMoney(impliedOpeningInventory, totalOpeningFloats),
          memo: 'رأس مال التشغيل الافتتاحي',
        },
      ],
      accountMap,
    });
    if (openingEntry) entries.push(openingEntry);
  }

  // 2. POS Invoices & Credit Notes
  for (const order of scopedOrders) {
    const orderDateObj = resolveCanonicalOrderDate(order) || new Date();
    const dateStr = orderDateObj.toISOString().split('T')[0];
    const timestampIso = order.createdAtIso || orderDateObj.toISOString();
    const branch = order.branch || branchFilterName || 'الفرع الرئيسي';

    if (order.status === 'refunded') {
      if (order.isRefundCreditNote || !order.creditNoteNumber) {
        // Post double-entry reversal for refunded order (avoid double-posting if credit note also exists)
        const orderTax = Math.max(0, order.taxAmount || 0);
        const deliveryFee = Math.max(0, order.deliveryDetails?.deliveryFee || 0);
        const svcCharge = Math.max(0, order.serviceChargeAmount || 0);
        const netSalesReturn = Math.max(
          0,
          subtractMoney(subtractMoney(subtractMoney(order.total || 0, orderTax), deliveryFee), svcCharge)
        );
        const creditLines: Array<{ accountCode: string; debit?: number; credit?: number; memo?: string }> = [
          { accountCode: '4900', debit: addMoney(netSalesReturn, deliveryFee), memo: 'مردودات مبيعات' },
          { accountCode: '2200', debit: orderTax, memo: 'عكس ضريبة القيمة المضافة' },
          { accountCode: '2300', debit: svcCharge, memo: 'عكس رسوم الخدمة' },
        ];
        if (order.paymentMethod === 'credit') {
          const paidNow = Math.min(order.total || 0, Math.max(0, order.paidAmount || 0));
          const creditPart = Math.max(0, subtractMoney(order.total || 0, paidNow));
          if (paidNow > 0) creditLines.push({ accountCode: '1100', credit: paidNow, memo: 'رد نقدي للعميل' });
          if (creditPart > 0) creditLines.push({ accountCode: '1200', credit: creditPart, memo: 'تخفيض ذمة العميل الآجل' });
        } else if (
          order.paymentMethod === 'card' ||
          order.paymentMethod === 'mada' ||
          order.paymentMethod === 'apple_pay' ||
          order.paymentMethod === 'fawry'
        ) {
          creditLines.push({ accountCode: '1120', credit: order.total || 0, memo: 'رد مبلغ عبر البطاقة/البنك' });
        } else if (
          order.paymentMethod === 'instapay' ||
          order.paymentMethod === 'vodafone_cash' ||
          order.paymentMethod === 'mobile_wallet' ||
          order.paymentMethod === 'stc_pay' ||
          order.paymentMethod === 'aman'
        ) {
          creditLines.push({ accountCode: '1130', credit: order.total || 0, memo: 'رد مبلغ عبر المحفظة الإلكترونية' });
        } else {
          creditLines.push({ accountCode: '1100', credit: order.total || 0, memo: 'رد نقدي من درج الكاشير' });
        }

        const cogsVal = getOrderCOGS(order);
        if (cogsVal > 0) {
          if (order.isWasteRefund) {
            creditLines.push({ accountCode: '5200', debit: cogsVal, memo: 'تحويل تكلفة المرتجع إلى هالك' });
            creditLines.push({ accountCode: '1300', credit: cogsVal, memo: 'تخفيض المخزون بالهالك' });
          } else {
            creditLines.push({ accountCode: '1300', debit: cogsVal, memo: 'رد تكلفة البضاعة للمخزون' });
            creditLines.push({ accountCode: '5100', credit: cogsVal, memo: 'عكس تكلفة البضاعة المباعة' });
          }
        }

        const refundEntry = createBalancedJournalEntry({
          id: `je-ref-${order.id}`,
          entrySeq: seq++,
          date: dateStr,
          timestampIso,
          branch,
          sourceType: 'refund_credit_note',
          sourceRef: order.creditNoteNumber || order.orderNumber,
          description: `قيد مرتجع وإشعار دائن فاتورة (${order.orderNumber})${order.refundReason ? ` — ${order.refundReason}` : ''}`,
          rawLines: creditLines,
          accountMap,
        });
        if (refundEntry) entries.push(refundEntry);
      }
      continue;
    }

    if (!isOrderCountableSale(order)) continue;

    const effectiveTotal = getEffectiveOrderTotal(order);
    const effectiveTax = getEffectiveOrderTax(order);
    const deliveryFee = Math.max(0, order.deliveryDetails?.deliveryFee || 0);
    const svcCharge = Math.max(0, order.serviceChargeAmount || 0);
    const netOperatingRev = getOrderNetRevenueExTaxAndDelivery(order);
    const netItemsRevenue = Math.max(0, subtractMoney(netOperatingRev, svcCharge));

    const saleLines: Array<{ accountCode: string; debit?: number; credit?: number; memo?: string }> = [];

    if (isExternalAggregatorOrder(order)) {
      const commissionAmt = Math.max(0, order.aggregatorCommissionAmount || 0);
      const netReceivable = Math.max(0, subtractMoney(effectiveTotal, commissionAmt));
      saleLines.push({
        accountCode: '1210',
        debit: netReceivable,
        memo: `صافي مستحق من منصة (${order.aggregatorPlatform})`,
      });
      if (commissionAmt > 0) {
        saleLines.push({
          accountCode: '6600',
          debit: commissionAmt,
          memo: `عمولة منصة (${order.aggregatorPlatform})`,
        });
      }
    } else {
      const cashAmt = getOrderCashCollection(order);
      const cardAmt = getOrderCardCollection(order);
      const walletAmt = getOrderWalletCollection(order);
      const creditAmt = getOrderCreditReceivable(order);
      // ACCOUNTING (audit L-03): a redeemed store credit is a real tender, not a discount. The
      // invoice total is stored NET of it, so it has to be added back to both sides: the sale
      // revenue was understated and the customer liability (2150) was never reduced.
      const storeCreditUsed = Math.max(0, roundMoney(order.storeCreditRedeemedAmount || 0));
      const collectedSum = addMoney(
        addMoney(addMoney(cashAmt, cardAmt), addMoney(walletAmt, creditAmt)),
        storeCreditUsed
      );
      const unassignedDiff = subtractMoney(addMoney(effectiveTotal, storeCreditUsed), collectedSum);

      if (cashAmt > 0) saleLines.push({ accountCode: '1100', debit: cashAmt, memo: 'تحصيل نقدي' });
      if (cardAmt > 0) saleLines.push({ accountCode: '1120', debit: cardAmt, memo: 'تحصيل بطاقة/فيزا' });
      if (walletAmt > 0) saleLines.push({ accountCode: '1130', debit: walletAmt, memo: 'تحصيل محفظة/انستا باي' });
      if (creditAmt > 0) {
        saleLines.push({
          accountCode: '1200',
          debit: creditAmt,
          memo: `مبيعات آجلة (${order.customerName || 'عميل'})`,
        });
      }
      if (storeCreditUsed > 0) {
        saleLines.push({
          accountCode: '2150',
          debit: storeCreditUsed,
          memo: 'استهلاك كريدت متجر/رصيد عميل في الفاتورة',
        });
      }
      // Any leftover difference is a genuine unexplained gap between the bill and the money
      // received. It used to be parked on 1120 (which invented a card receivable and a bank
      // balance that never existed) or on 4900 (which wrote revenue off). It now settles
      // against the equity rounding account, the same place drawer overages already go.
      if (unassignedDiff > 0.01) {
        saleLines.push({ accountCode: '3200', debit: unassignedDiff, memo: 'فرق غير مسند بين الفاتورة والمحصّل' });
      } else if (unassignedDiff < -0.01) {
        saleLines.push({ accountCode: '3200', credit: Math.abs(unassignedDiff), memo: 'فرق محصّل زائد عن الفاتورة' });
      }
    }

    // ACCOUNTING (audit L-03 / corrected by C-01): `posService` stores the invoice total WITH the
    // store credit included — the credit is a tender settled on top of the goods value, never a
    // discount. A legacy invoice that was stored NET of the credit (total 112 on a 114 sale) is
    // still readable: it is detected by its total falling short of the credit by exactly the
    // difference, and only then is the credit added back so old books keep reconciling.
    // Invoices written by the current build are NOT grossed up again — that double-counted the
    // revenue of every credit-settled sale.
    const storeCreditOnSale = isExternalAggregatorOrder(order)
      ? 0
      : Math.max(0, roundMoney(order.storeCreditRedeemedAmount || 0));
    const collectedForOrder = addMoney(
      addMoney(
        addMoney(getOrderCashCollection(order), getOrderCardCollection(order)),
        getOrderWalletCollection(order)
      ),
      getOrderCreditReceivable(order)
    );
    const legacyNetOfCredit =
      storeCreditOnSale > 0 &&
      subtractMoney(addMoney(effectiveTotal, storeCreditOnSale), collectedForOrder) > 0.01;
    const grossItemsRevenue = legacyNetOfCredit
      ? addMoney(netItemsRevenue, storeCreditOnSale)
      : netItemsRevenue;
    if (grossItemsRevenue > 0) {
      saleLines.push({ accountCode: '4100', credit: grossItemsRevenue, memo: 'صافي إيراد المبيعات' });
    }
    if (deliveryFee > 0) {
      saleLines.push({ accountCode: '4200', credit: deliveryFee, memo: 'إيراد خدمة التوصيل' });
    }
    if (svcCharge > 0) {
      saleLines.push({ accountCode: '2300', credit: svcCharge, memo: 'رسوم خدمة الصالة' });
    }
    if (effectiveTax > 0) {
      saleLines.push({ accountCode: '2200', credit: effectiveTax, memo: 'ضريبة القيمة المضافة المحصلة' });
    }

    const cogsAmt = getOrderCOGS(order);
    if (cogsAmt > 0) {
      saleLines.push({ accountCode: '5100', debit: cogsAmt, memo: 'إثبات تكلفة البضاعة المباعة' });
      saleLines.push({ accountCode: '1300', credit: cogsAmt, memo: 'صرف تكلفة البضاعة من المخزون' });
    }

    const saleEntry = createBalancedJournalEntry({
      id: `je-ord-${order.id}`,
      entrySeq: seq++,
      date: dateStr,
      timestampIso,
      branch,
      sourceType: 'pos_invoice',
      sourceRef: order.orderNumber,
      description: `قيد مبيعات وتكلفة فاتورة (${order.orderNumber})${order.customerName ? ` — ${order.customerName}` : ''}`,
      rawLines: saleLines,
      accountMap,
    });
    if (saleEntry) entries.push(saleEntry);
  }

  // 3. Operating Expenses
  for (const exp of scopedExpenses) {
    if (!isOperatingExpense(exp)) continue;
    const expDate = resolveCanonicalExpenseDate(exp) || new Date();
    const expAcct = mapExpenseCategoryToAccountCode(exp.category, exp.title);
    // ACCOUNTING (audit L-05): a drawer-funded expense always leaves 1100, whatever the label
    // the cashier typed in the payment method field.
    const vaultAcct = isDrawerFundedExpense(exp) ? '1100' : mapVaultIdToAccountCode(getExpenseVaultId(exp));
    const entry = createBalancedJournalEntry({
      id: `je-exp-${exp.id}`,
      entrySeq: seq++,
      date: expDate.toISOString().split('T')[0],
      timestampIso: exp.createdAtIso || expDate.toISOString(),
      branch: exp.branch || branchFilterName || 'الفرع الرئيسي',
      sourceType: 'operating_expense',
      sourceRef: exp.receiptNumber || exp.id,
      description: `قيد مصروف تشغيلي: ${exp.title}`,
      rawLines: [
        { accountCode: expAcct, debit: exp.amount, memo: exp.title },
        { accountCode: vaultAcct, credit: exp.amount, memo: exp.paymentMethod || 'سداد من الخزينة' },
      ],
      accountMap,
    });
    if (entry) entries.push(entry);
  }

  // 4. Supplier Purchase GRNs
  for (const grn of externalInputs.grnList || []) {
    if (branchFilterName && grn.branch && grn.branch !== branchFilterName) continue;
    const lines: Array<{ accountCode: string; debit?: number; credit?: number; memo?: string }> = [
      { accountCode: '1300', debit: grn.totalAmount, memo: `استلام مشتريات (${grn.supplierName})` },
    ];
    if (grn.paidAmount > 0) {
      lines.push({ accountCode: '1110', credit: grn.paidAmount, memo: 'سداد نقدي للمورد' });
    }
    if (grn.creditAmount > 0) {
      lines.push({ accountCode: '2100', credit: grn.creditAmount, memo: `مستحق آجل للمورد (${grn.supplierName})` });
    }
    const entry = createBalancedJournalEntry({
      id: `je-grn-${grn.id}`,
      entrySeq: seq++,
      date: grn.date || new Date().toISOString().split('T')[0],
      timestampIso: `${grn.date || new Date().toISOString().split('T')[0]}T12:00:00.000Z`,
      branch: grn.branch || branchFilterName || 'الفرع الرئيسي',
      sourceType: 'supplier_grn',
      sourceRef: grn.grnNumber,
      description: `قيد توريد مشتريات مخزنية (${grn.grnNumber}) — ${grn.supplierName}`,
      rawLines: lines,
      accountMap,
    });
    if (entry) entries.push(entry);
  }

  // 5. Supplier Payments (Debits A/P 2100, Credits Main Safe 1110)
  for (const sEntry of externalInputs.supplierLedger || []) {
    // ACCOUNTING (audit L-06): a purchase return is money the supplier owes back; posting it as
    // another payable raised 2100 instead of lowering it and left 1300 overvalued.
    if (sEntry.type === 'refund' && (sEntry.debit > 0 || sEntry.credit > 0)) {
      const refundAmt = roundMoney(sEntry.credit > 0 ? sEntry.credit : sEntry.debit);
      const entry = createBalancedJournalEntry({
        id: `je-supret-${sEntry.id}`,
        entrySeq: seq++,
        date: sEntry.date || new Date().toISOString().split('T')[0],
        timestampIso: `${sEntry.date || new Date().toISOString().split('T')[0]}T13:30:00.000Z`,
        branch: branchFilterName || 'الفرع الرئيسي',
        sourceType: 'supplier_payment',
        sourceRef: sEntry.refNumber,
        description: `قيد مرتجع مشتريات وخفض ذمة مورد (${sEntry.refNumber})`,
        rawLines: [
          { accountCode: '2100', debit: refundAmt, memo: 'تخفيض ذمة المورد بمرتجع' },
          { accountCode: '1300', credit: refundAmt, memo: 'إخراج بضاعة مرتجعة من المخزون' },
        ],
        accountMap,
      });
      if (entry) entries.push(entry);
      continue;
    }
    if (sEntry.type !== 'payment' || sEntry.debit <= 0) continue;
    const entry = createBalancedJournalEntry({
      id: `je-suppay-${sEntry.id}`,
      entrySeq: seq++,
      date: sEntry.date || new Date().toISOString().split('T')[0],
      timestampIso: `${sEntry.date || new Date().toISOString().split('T')[0]}T13:00:00.000Z`,
      branch: branchFilterName || 'الفرع الرئيسي',
      sourceType: 'supplier_payment',
      sourceRef: sEntry.refNumber,
      description: `قيد سداد مستحقات مورد (${sEntry.refNumber}): ${sEntry.description}`,
      rawLines: [
        { accountCode: '2100', debit: sEntry.debit, memo: 'تخفيض ذمة المورد' },
        { accountCode: '1110', credit: sEntry.debit, memo: 'صرف من الخزينة' },
      ],
      accountMap,
    });
    if (entry) entries.push(entry);
  }

  // 6. Wholesale B2B Collection Vouchers
  for (const voucher of externalInputs.treasuryVouchers || []) {
    // ACCOUNTING (audit L-06): a supplier refund is not customer revenue. It credits the supplier
    // payable (2100) and debits the vault that received the money.
    if (voucher.type === 'supplier_refund' && voucher.amount > 0) {
      if (branchFilterName && voucher.branch && voucher.branch !== branchFilterName) continue;
      const vaultAcct = mapVaultIdToAccountCode(voucher.vaultId || 'main_safe');
      const entry = createBalancedJournalEntry({
        id: `je-vouch-${voucher.id}`,
        entrySeq: seq++,
        date: voucher.date || new Date().toISOString().split('T')[0],
        timestampIso: voucher.createdAtIso || new Date().toISOString(),
        branch: voucher.branch || branchFilterName || 'الفرع الرئيسي',
        sourceType: 'supplier_payment',
        sourceRef: voucher.reference || voucher.id,
        description: `قيد استرداد نقدي من مورد: ${voucher.description}`,
        rawLines: [
          { accountCode: vaultAcct, debit: voucher.amount, memo: 'إيداع استرداد المورد' },
          { accountCode: '2100', credit: voucher.amount, memo: 'خفض ذمة المورد' },
        ],
        accountMap,
      });
      if (entry) entries.push(entry);
      continue;
    }
    if (voucher.type !== 'receipt' || voucher.amount <= 0) continue;
    if (branchFilterName && voucher.branch && voucher.branch !== branchFilterName) continue;
    const vaultAcct = mapVaultIdToAccountCode(voucher.vaultId || 'main_safe');
    const entry = createBalancedJournalEntry({
      id: `je-vouch-${voucher.id}`,
      entrySeq: seq++,
      date: voucher.date || new Date().toISOString().split('T')[0],
      timestampIso: voucher.createdAtIso || new Date().toISOString(),
      branch: voucher.branch || branchFilterName || 'الفرع الرئيسي',
      sourceType: 'wholesale_collection',
      sourceRef: voucher.reference || voucher.id,
      description: `قيد تحصيل مديونية عميل: ${voucher.description}`,
      rawLines: [
        { accountCode: vaultAcct, debit: voucher.amount, memo: 'إيداع نقدي/بنكي' },
        { accountCode: '1200', credit: voucher.amount, memo: 'تخفيض مديونية العميل الآجل' },
      ],
      accountMap,
    });
    if (entry) entries.push(entry);
  }

  // 7. Inventory Wastage Vouchers
  for (const w of externalInputs.wastageHistory || []) {
    if (w.totalLoss <= 0) continue;
    if (branchFilterName && w.branch && w.branch !== branchFilterName) continue;
    const entry = createBalancedJournalEntry({
      id: `je-wst-${w.id}`,
      entrySeq: seq++,
      date: new Date().toISOString().split('T')[0],
      timestampIso: new Date().toISOString(),
      branch: w.branch || branchFilterName || 'الفرع الرئيسي',
      sourceType: 'wastage_voucher',
      sourceRef: w.voucherNo,
      description: `قيد إثبات هالك وتالف مخزني (${w.productName}) — ${w.reason}`,
      rawLines: [
        { accountCode: '5200', debit: w.totalLoss, memo: w.reason },
        { accountCode: '1300', credit: w.totalLoss, memo: 'استبعاد الهالك من المخزون' },
      ],
      accountMap,
    });
    if (entry) entries.push(entry);
  }

  // 7b. Customer Deposits, Deferred Subscriptions & Service Commissions
  for (const dep of externalInputs.deposits || []) {
    if (dep.amount <= 0) continue;
    if (branchFilterName && dep.branch && dep.branch !== branchFilterName) continue;
    const vaultAcct = mapVaultIdToAccountCode(dep.vaultId || 'main_safe');
    const depDate = dep.date || new Date().toISOString().split('T')[0];
    const rawLines: Array<{ accountCode: string; debit?: number; credit?: number; memo?: string }> =
      dep.status === 'received'
        ? [
            { accountCode: vaultAcct, debit: dep.amount, memo: 'تحصيل عربون عميل' },
            { accountCode: '2120', credit: dep.amount, memo: 'التزام عربون حجز مستحق الخدمة' },
          ]
        : dep.status === 'applied'
        ? [
            { accountCode: '2120', debit: dep.amount, memo: 'تحويل العربون لإيراد عند التنفيذ' },
            { accountCode: '4100', credit: dep.amount, memo: 'إيراد خدمة منفذة (عربون مطبق)' },
          ]
        : [
            { accountCode: '2120', debit: dep.amount, memo: 'رد عربون ملغي للعميل' },
            { accountCode: vaultAcct, credit: dep.amount, memo: 'رد نقدي من الخزنة' },
          ];
    const entry = createBalancedJournalEntry({
      id: `je-dep-${dep.id}`,
      entrySeq: seq++,
      date: depDate,
      timestampIso: `${depDate}T14:00:00.000Z`,
      branch: dep.branch || branchFilterName || 'الفرع الرئيسي',
      sourceType: 'customer_deposit',
      sourceRef: dep.reference,
      description: `قيد عربون عميل: ${dep.description} (${dep.reference})`,
      rawLines,
      accountMap,
    });
    if (entry) entries.push(entry);
  }
  for (const sub of externalInputs.deferredSubscriptions || []) {
    if (sub.totalAmount <= 0) continue;
    if (branchFilterName && sub.branch && sub.branch !== branchFilterName) continue;
    const vaultAcct = mapVaultIdToAccountCode(sub.vaultId || 'main_safe');
    const subDate = sub.date || new Date().toISOString().split('T')[0];
    const recognized = roundMoney(Math.min(Math.max(0, sub.recognizedAmount || 0), sub.totalAmount));
    const deferred = roundMoney(sub.totalAmount - recognized);
    const rawLines: Array<{ accountCode: string; debit?: number; credit?: number; memo?: string }> = [
      { accountCode: vaultAcct, debit: sub.totalAmount, memo: 'تحصيل اشتراك كامل مقدمًا' },
    ];
    if (deferred > 0) rawLines.push({ accountCode: '2130', credit: deferred, memo: 'إيراد مؤجل — لم تُقدم خدمته بعد' });
    if (recognized > 0) rawLines.push({ accountCode: '4100', credit: recognized, memo: 'إيراد معترف به حتى تاريخ التقرير' });
    const entry = createBalancedJournalEntry({
      id: `je-sub-${sub.id}`,
      entrySeq: seq++,
      date: subDate,
      timestampIso: `${subDate}T14:30:00.000Z`,
      branch: sub.branch || branchFilterName || 'الفرع الرئيسي',
      sourceType: 'deferred_revenue',
      sourceRef: sub.reference,
      description: `قيد اشتراك مؤجل: ${sub.description} (${sub.reference})`,
      rawLines,
      accountMap,
    });
    if (entry) entries.push(entry);
  }
  for (const com of externalInputs.serviceCommissions || []) {
    if (com.amount <= 0) continue;
    if (branchFilterName && com.branch && com.branch !== branchFilterName) continue;
    const comDate = com.date || new Date().toISOString().split('T')[0];
    const entry = createBalancedJournalEntry({
      id: `je-com-${com.id}`,
      entrySeq: seq++,
      date: comDate,
      timestampIso: `${comDate}T15:00:00.000Z`,
      branch: com.branch || branchFilterName || 'الفرع الرئيسي',
      sourceType: 'service_commission',
      sourceRef: com.reference,
      description: `قيد عمولة مختص: ${com.description} (${com.reference})`,
      rawLines: [
        { accountCode: '6950', debit: com.amount, memo: 'مصروف عمولة خدمة' },
        { accountCode: '2140', credit: com.amount, memo: 'عمولة مستحقة للمختص' },
      ],
      accountMap,
    });
    if (entry) entries.push(entry);
  }

  // 8. Closed Shift Z-Reports: Drawer-to-Safe Handover + Cash Variance
  for (const z of scopedZReports) {
    if (z.isXReport) continue;
    const handoverAmt = Math.max(0, z.actualCashCounted || 0);
    const diff = roundMoney(z.difference || 0); // actual - expected: negative = shortage
    const shiftLines: Array<{ accountCode: string; debit?: number; credit?: number; memo?: string }> = [];
    // ACCOUNTING (audit L-02): the drawer is emptied of the amount that should have been there
    // (expected), the safe receives what was actually counted (handover), and the variance takes
    // the rest. Before, the drawer was credited with the counted cash AND the shortage was
    // credited again, so the entry never balanced and 1100 went negative after a real shortage.
    // difference = counted - expected, so expected = counted - difference.
    const drawerCredit = Math.max(0, roundMoney(handoverAmt - diff), handoverAmt);
    if (handoverAmt > 0) {
      shiftLines.push({ accountCode: '1110', debit: handoverAmt, memo: `ترحيل نقدية وردية ${z.shiftNumber} للخزينة` });
    }
    if (drawerCredit > 0) {
      shiftLines.push({ accountCode: '1100', credit: drawerCredit, memo: 'تصفير درج الكاشير بعد الجرد' });
    }
    if (diff < -0.01) {
      shiftLines.push({ accountCode: '6800', debit: Math.abs(diff), memo: `عجز نقدية وردية ${z.shiftNumber}` });
    } else if (diff > 0.01) {
      shiftLines.push({ accountCode: '3200', credit: diff, memo: 'تسوية زيادة درج الكاشير' });
    }
    if (shiftLines.length >= 2) {
      const entry = createBalancedJournalEntry({
        id: `je-z-${z.id}`,
        entrySeq: seq++,
        date: (z.createdAtIso || new Date().toISOString()).split('T')[0],
        timestampIso: z.createdAtIso || new Date().toISOString(),
        branch: z.branch || branchFilterName || 'الفرع الرئيسي',
        sourceType: 'z_report_shift',
        sourceRef: z.shiftNumber,
        description: `قيد تقفيل وردية (${z.shiftNumber}) للكاشير ${z.cashierName}`,
        rawLines: shiftLines,
        accountMap,
      });
      if (entry) entries.push(entry);
    }
  }

  // 9. Optional Manual Journal Entries
  for (const m of externalInputs.manualEntries || []) {
    if (m.isBalanced) entries.push(m);
  }

  // Sort chronological (newest first for display, but calculate balances cleanly)
  const totalsByCode = new Map<string, { debit: number; credit: number }>();
  for (const acc of chartOfAccounts) {
    totalsByCode.set(acc.code, { debit: 0, credit: 0 });
  }
  // AUDIT L-03: any line posted to an account missing from the chart (e.g. 2150 on an older
  // build) still has to reach the trial balance, otherwise Assets != Liabilities + Equity.
  const accountLabel = new Map(chartOfAccounts.map((acc) => [acc.code, acc.nameAr]));
  const accountCategory = new Map(chartOfAccounts.map((acc) => [acc.code, acc.category]));
  const accountNormal = new Map(chartOfAccounts.map((acc) => [acc.code, acc.normalBalance]));
  for (const entry of entries) {
    for (const line of entry.lines) {
      if (!accountLabel.has(line.accountCode)) {
        const lead = String(line.accountCode).charAt(0);
        const fallbackCategory: AccountCategory =
          lead === '1' ? 'asset' : lead === '2' ? 'liability' : lead === '3' ? 'equity' : lead === '4' ? 'revenue' : 'expense';
        accountLabel.set(line.accountCode, line.accountNameAr || `حساب ${line.accountCode}`);
        accountCategory.set(line.accountCode, fallbackCategory);
        accountNormal.set(line.accountCode, fallbackCategory === 'asset' || fallbackCategory === 'expense' ? 'debit' : 'credit');
      }
      const cur = totalsByCode.get(line.accountCode) || { debit: 0, credit: 0 };
      cur.debit = addMoney(cur.debit, line.debit);
      cur.credit = addMoney(cur.credit, line.credit);
      totalsByCode.set(line.accountCode, cur);
    }
  }

  const trialBalance: TrialBalanceRow[] = [];
  const accountCodes = [...chartOfAccounts.map((a) => a.code), ...[...accountLabel.keys()].filter((c) => !chartOfAccounts.some((a) => a.code === c))];
  for (const code of accountCodes) {
    const t = totalsByCode.get(code) || { debit: 0, credit: 0 };
    if (t.debit === 0 && t.credit === 0) continue;
    const rawDiff = subtractMoney(t.debit, t.credit);
    const endingDebit = rawDiff > 0 ? rawDiff : 0;
    const endingCredit = rawDiff < 0 ? Math.abs(rawDiff) : 0;
    const normalBalance = accountNormal.get(code) || 'debit';
    const netBalance = normalBalance === 'debit' ? rawDiff : subtractMoney(t.credit, t.debit);

    trialBalance.push({
      accountCode: code,
      accountNameAr: accountLabel.get(code) || `حساب ${code}`,
      category: accountCategory.get(code) || 'expense',
      normalBalance,
      debitTurnover: t.debit,
      creditTurnover: t.credit,
      endingDebit,
      endingCredit,
      netBalance,
    });
  }

  const totalTrialDebitTurnover = sumMoney(trialBalance.map((r) => r.debitTurnover));
  const totalTrialCreditTurnover = sumMoney(trialBalance.map((r) => r.creditTurnover));
  const totalTrialEndingDebit = sumMoney(trialBalance.map((r) => r.endingDebit));
  const totalTrialEndingCredit = sumMoney(trialBalance.map((r) => r.endingCredit));
  const isTrialBalanceBalanced =
    Math.abs(subtractMoney(totalTrialDebitTurnover, totalTrialCreditTurnover)) < 0.05 &&
    Math.abs(subtractMoney(totalTrialEndingDebit, totalTrialEndingCredit)) < 0.05;

  // Income Statement
  const getNetCredit = (code: string) => {
    const r = trialBalance.find((row) => row.accountCode === code);
    return r ? subtractMoney(r.creditTurnover, r.debitTurnover) : 0;
  };
  const getNetDebit = (code: string) => {
    const r = trialBalance.find((row) => row.accountCode === code);
    return r ? subtractMoney(r.debitTurnover, r.creditTurnover) : 0;
  };

  const totalSalesRevenue = getNetCredit('4100');
  const totalDeliveryRevenue = getNetCredit('4200');
  const salesReturns = getNetDebit('4900');
  const netRevenue = subtractMoney(addMoney(totalSalesRevenue, totalDeliveryRevenue), salesReturns);
  const totalCogs = getNetDebit('5100');
  const wastageLoss = getNetDebit('5200');
  const grossProfit = subtractMoney(netRevenue, addMoney(totalCogs, wastageLoss));
  // ACCOUNTING (audit L-04): drawer/cash variances (6800) are reported as their own line under
  // gross profit instead of being folded into operating expenses, so cost analysis stays clean.
  const cashVariance = getNetDebit('6800');
  const operatingExpenses = sumMoney(
    trialBalance
      .filter((r) => r.category === 'expense' && r.accountCode !== '6800')
      .map((r) => subtractMoney(r.debitTurnover, r.creditTurnover))
  );
  const netOperatingIncome = subtractMoney(subtractMoney(grossProfit, operatingExpenses), cashVariance);

  // Balance Sheet
  const assets: BalanceSheetLine[] = trialBalance
    .filter((r) => r.category === 'asset' && Math.abs(r.netBalance) >= 0.01)
    .map((r) => ({
      accountCode: r.accountCode,
      accountNameAr: r.accountNameAr,
      amount: r.netBalance,
    }));

  const liabilities: BalanceSheetLine[] = trialBalance
    .filter((r) => r.category === 'liability' && Math.abs(r.netBalance) >= 0.01)
    .map((r) => ({
      accountCode: r.accountCode,
      accountNameAr: r.accountNameAr,
      amount: r.netBalance,
    }));

  const equity: BalanceSheetLine[] = trialBalance
    .filter((r) => r.category === 'equity' && Math.abs(r.netBalance) >= 0.01)
    .map((r) => ({
      accountCode: r.accountCode,
      accountNameAr: r.accountNameAr,
      amount: r.netBalance,
    }));

  const totalAssets = sumMoney(assets.map((a) => a.amount));
  const totalLiabilities = sumMoney(liabilities.map((l) => l.amount));
  const totalBaseEquity = sumMoney(equity.map((e) => e.amount));
  const totalEquity = addMoney(totalBaseEquity, netOperatingIncome);
  const totalLiabilitiesAndEquity = addMoney(totalLiabilities, totalEquity);
  const imbalanceDifference = subtractMoney(totalAssets, totalLiabilitiesAndEquity);

  return {
    chartOfAccounts,
    entries: [...entries].sort((a, b) => b.timestampIso.localeCompare(a.timestampIso)),
    trialBalance,
    totalTrialDebitTurnover,
    totalTrialCreditTurnover,
    totalTrialEndingDebit,
    totalTrialEndingCredit,
    isTrialBalanceBalanced,
    incomeStatement: {
      totalSalesRevenue,
      totalDeliveryRevenue,
      salesReturns,
      netRevenue,
      totalCogs,
      wastageLoss,
      grossProfit,
      operatingExpenses,
      cashVariance,
      netOperatingIncome,
    },
    balanceSheet: {
      asOfDate: new Date().toISOString().split('T')[0],
      assets,
      liabilities,
      equity,
      currentPeriodNetIncome: netOperatingIncome,
      totalAssets,
      totalLiabilities,
      totalEquity,
      totalLiabilitiesAndEquity,
      imbalanceDifference,
      isBalanced: Math.abs(imbalanceDifference) < 0.05,
    },
  };
}

export function getAccountLedgerEntries(
  snapshot: GeneralLedgerSnapshot,
  accountCode: string
): AccountLedgerMovement[] {
  const acc = snapshot.chartOfAccounts.find((a) => a.code === accountCode);
  const normalDebit = acc ? acc.normalBalance === 'debit' : true;
  const chronological = [...snapshot.entries].sort((a, b) =>
    a.timestampIso.localeCompare(b.timestampIso)
  );

  let running = 0;
  const rows: AccountLedgerMovement[] = [];
  for (const entry of chronological) {
    for (const line of entry.lines) {
      if (line.accountCode !== accountCode) continue;
      running = normalDebit
        ? addMoney(subtractMoney(running, line.credit), line.debit)
        : addMoney(subtractMoney(running, line.debit), line.credit);
      rows.push({
        entryId: entry.id,
        entryNumber: entry.entryNumber,
        date: entry.date,
        sourceType: entry.sourceType,
        sourceRef: entry.sourceRef,
        description: line.memo ? `${entry.description} — ${line.memo}` : entry.description,
        debit: line.debit,
        credit: line.credit,
        runningBalance: running,
      });
    }
  }
  return rows;
}
