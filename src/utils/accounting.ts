/**
 * DOUBLE ENTRY ACCOUNTING ENGINE (محاسبة القيد المزدوج).
 *
 * ## Why this module exists
 *
 * The system calls itself an ERP, but until now it had no accounting. The
 * profit and loss report was computed straight from the sales orders, there
 * was no chart of accounts, no journal, and no balance sheet.
 *
 * That is not accounting: it cannot be audited, it cannot be reconciled
 * against a bank statement, and it cannot produce the returns a tax
 * authority asks for.
 *
 * This module implements real double entry:
 *
 *   - every transaction becomes a JOURNAL ENTRY with debit and credit lines;
 *   - every entry MUST balance (total debits === total credits), otherwise it
 *     is rejected;
 *   - the ledger, the trial balance, the income statement and the balance
 *     sheet are all derived from the same entries, so they can never disagree.
 *
 * The engine is pure: it takes orders and expenses and returns entries. It
 * never touches storage, so it can be tested exhaustively.
 */

import type { Order } from '../types';

// ===========================================================================
// Chart of accounts
// ===========================================================================

export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';

export interface Account {
  code: string;
  nameAr: string;
  nameEn: string;
  type: AccountType;
  /** The parent account in the hierarchy. */
  parentCode?: string;
  /** Cash and bank accounts, used by the cash flow statement. */
  isCash?: boolean;
  /** Input VAT (مدخلات) or output VAT (مخرجات). */
  vatKind?: 'input' | 'output';
  /** Whether the account is normally a customer or supplier balance. */
  isPartner?: boolean;
}

/**
 * The default chart of accounts for an Egyptian or Gulf retail business.
 *
 * The numbering follows the usual convention: 1 assets, 2 liabilities,
 * 3 equity, 4 revenue, 5 expenses.
 */
export const DEFAULT_CHART_OF_ACCOUNTS: Account[] = [
  // ---- 1 Assets ----
  { code: '1000', nameAr: 'الأصول', nameEn: 'Assets', type: 'asset', parentCode: undefined },
  { code: '1101', nameAr: 'النقدية بالصندوق', nameEn: 'Cash on Hand', type: 'asset', parentCode: '1000', isCash: true },
  { code: '1102', nameAr: 'البنك', nameEn: 'Bank', type: 'asset', parentCode: '1000', isCash: true },
  { code: '1201', nameAr: 'العملاء (ذمم مدينة)', nameEn: 'Accounts Receivable', type: 'asset', parentCode: '1000', isPartner: true },
  { code: '1301', nameAr: 'المخزون', nameEn: 'Inventory', type: 'asset', parentCode: '1000' },
  { code: '1401', nameAr: 'أرصدة مدينون diverse', nameEn: 'Prepayments', type: 'asset', parentCode: '1000' },
  { code: '1501', nameAr: 'أصول ثابتة', nameEn: 'Fixed Assets', type: 'asset', parentCode: '1000' },
  { code: '1502', nameAr: 'مجمع إهلاك الأصول', nameEn: 'Accumulated Depreciation', type: 'asset', parentCode: '1000' },

  // ---- 2 Liabilities ----
  { code: '2000', nameAr: 'الالتزامات', nameEn: 'Liabilities', type: 'liability' },
  { code: '2101', nameAr: 'الموردون (ذمم دائنة)', nameEn: 'Accounts Payable', type: 'liability', parentCode: '2000', isPartner: true },
  { code: '2201', nameAr: 'ضريبة القيمة المضافة المستحقة', nameEn: 'VAT Payable', type: 'liability', parentCode: '2000', vatKind: 'output' },
  { code: '2202', nameAr: 'ضريبة القيمة المضافة على المشتريات', nameEn: 'VAT Input', type: 'asset', parentCode: '1000', vatKind: 'input' },
  { code: '2301', nameAr: 'رواتب مستحقة', nameEn: 'Accrued Salaries', type: 'liability', parentCode: '2000' },
  { code: '2401', nameAr: 'موردون', nameEn: 'Other Payables', type: 'liability', parentCode: '2000' },

  // ---- 3 Equity ----
  { code: '3000', nameAr: 'حقوق الملكية', nameEn: 'Equity', type: 'equity' },
  { code: '3101', nameAr: 'رأس المال', nameEn: 'Capital', type: 'equity', parentCode: '3000' },
  { code: '3201', nameAr: 'الأرباح المحتجزة', nameEn: 'Retained Earnings', type: 'equity', parentCode: '3000' },

  // ---- 4 Revenue ----
  { code: '4000', nameAr: 'الإيرادات', nameEn: 'Revenue', type: 'revenue' },
  { code: '4101', nameAr: 'إيرادات المبيعات', nameEn: 'Sales Revenue', type: 'revenue', parentCode: '4000' },
  { code: '4102', nameAr: 'مردودات المبيعات', nameEn: 'Sales Returns', type: 'revenue', parentCode: '4000' },
  { code: '4201', nameAr: 'إيرادات خدمات', nameEn: 'Service Revenue', type: 'revenue', parentCode: '4000' },
  { code: '4301', nameAr: 'خصومات ممنوحة', nameEn: 'Discounts Granted', type: 'revenue', parentCode: '4000' },

  // ---- 5 Expenses ----
  { code: '5000', nameAr: 'المصروفات', nameEn: 'Expenses', type: 'expense' },
  { code: '5101', nameAr: 'تكلفة البضاعة المباعة', nameEn: 'Cost of Goods Sold', type: 'expense', parentCode: '5000' },
  { code: '5201', nameAr: 'الإيجار', nameEn: 'Rent', type: 'expense', parentCode: '5000' },
  { code: '5202', nameAr: 'الرواتب والأجور', nameEn: 'Salaries and Wages', type: 'expense', parentCode: '5000' },
  { code: '5203', nameAr: 'كهرباء ومياه', nameEn: 'Utilities', type: 'expense', parentCode: '5000' },
  { code: '5204', nameAr: 'مرافق وصيانة', nameEn: 'Maintenance', type: 'expense', parentCode: '5000' },
  { code: '5205', nameAr: 'تسويق ودعاية', nameEn: 'Marketing', type: 'expense', parentCode: '5000' },
  { code: '5206', nameAr: 'مصروفات بنكية', nameEn: 'Bank Charges', type: 'expense', parentCode: '5000' },
  { code: '5301', nameAr: 'مصروفات متنوعة', nameEn: 'Other Expenses', type: 'expense', parentCode: '5000' },
  { code: '5302', nameAr: 'فروق الجرد والتسوية', nameEn: 'Rounding and Suspense', type: 'expense', parentCode: '5000' },
];

export const ACCOUNTS_BY_CODE = new Map(DEFAULT_CHART_OF_ACCOUNTS.map((a) => [a.code, a]));

export function getAccount(code: string): Account | undefined {
  return ACCOUNTS_BY_CODE.get(code);
}

/** The Arabic name of an account, or the code when it is unknown. */
export function accountNameAr(code: string): string {
  return ACCOUNTS_BY_CODE.get(code)?.nameAr || code;
}

// ===========================================================================
// Journal
// ===========================================================================

export interface JournalLine {
  accountCode: string;
  /** مدين — increases an asset or an expense, decreases a liability. */
  debit: number;
  /** دائن — the opposite of debit. */
  credit: number;
  description?: string;
  branchId?: string;
  /** The counterparty, for the partner ledgers. */
  partyType?: 'customer' | 'supplier' | 'employee' | 'other';
  partyId?: string;
  partyName?: string;
}

export type JournalSourceType =
  | 'sale'
  | 'refund'
  | 'expense'
  | 'purchase'
  | 'payroll'
  | 'opening'
  | 'adjustment'
  | 'manual';

export interface JournalEntry {
  id: string;
  date: string;
  memo: string;
  sourceType: JournalSourceType;
  /** The id of the order, expense or document this entry came from. */
  sourceId?: string;
  /** The human readable reference, for example the invoice number. */
  reference?: string;
  branchId?: string;
  lines: JournalLine[];
}

/** The sign convention: what a debit means for an account type. */
function normalBalanceSign(type: AccountType): 1 | -1 {
  return type === 'asset' || type === 'expense' ? 1 : -1;
}

/** The signed balance of one account from a set of lines. */
export function lineBalance(line: JournalLine, account: Account): number {
  return (line.debit - line.credit) * normalBalanceSign(account.type);
}

/** The signed balance of an account from a set of entries. */
export function accountBalance(entries: JournalEntry[], accountCode: string): number {
  const account = getAccount(accountCode);
  if (!account) return 0;
  let total = 0;
  for (const entry of entries) {
    for (const line of entry.lines) {
      if (line.accountCode === accountCode) total += lineBalance(line, account);
    }
  }
  return total;
}

export interface BalanceCheck {
  balanced: boolean;
  totalDebits: number;
  totalCredits: number;
  difference: number;
  /** Lines that name an account the chart does not contain. */
  unknownAccounts: string[];
  /** Lines where both debit and credit are set, or neither is. */
  malformedLines: number;
}

/**
 * Validate a journal entry.
 *
 * A balanced entry with known accounts and well formed lines is the only kind
 * the engine accepts.
 */
export function checkEntry(entry: JournalEntry): BalanceCheck {
  let totalDebits = 0;
  let totalCredits = 0;
  const unknown: string[] = [];
  let malformed = 0;

  for (const line of entry.lines) {
    const debit = Number(line.debit || 0);
    const credit = Number(line.credit || 0);
    if ((debit > 0 && credit > 0) || (debit === 0 && credit === 0)) malformed++;
    if (debit < 0 || credit < 0) malformed++;
    totalDebits += debit;
    totalCredits += credit;
    if (!getAccount(line.accountCode)) unknown.push(line.accountCode);
  }

  const difference = round2(totalDebits - totalCredits);
  return {
    balanced: difference === 0 && unknown.length === 0 && malformed === 0,
    totalDebits: round2(totalDebits),
    totalCredits: round2(totalCredits),
    difference,
    unknownAccounts: [...new Set(unknown)],
    malformedLines: malformed,
  };
}

/** Round to two decimals, avoiding the floating point drift. */
export function round2(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

// ===========================================================================
// Posting the business events
// ===========================================================================

export interface AccountingSettings {
  /** The VAT rate, for example 14 in Egypt and 15 in Saudi Arabia. */
  taxRatePercent: number;
  /** Which cash account receives the money. */
  cashAccountCode?: string;
  /** Which bank account receives the card money. */
  bankAccountCode?: string;
  /** The revenue account for the sale. */
  salesAccountCode?: string;
  /** The COGS account. */
  cogsAccountCode?: string;
  /** The receivables account. */
  receivablesAccountCode?: string;
  /** The VAT payable account. */
  vatPayableAccountCode?: string;
  /** The discount account. */
  discountAccountCode?: string;
}

export const DEFAULT_ACCOUNTING_SETTINGS: Required<
  Pick<
    AccountingSettings,
    | 'cashAccountCode'
    | 'bankAccountCode'
    | 'salesAccountCode'
    | 'cogsAccountCode'
    | 'receivablesAccountCode'
    | 'vatPayableAccountCode'
    | 'discountAccountCode'
  >
> = {
  cashAccountCode: '1101',
  bankAccountCode: '1102',
  salesAccountCode: '4101',
  cogsAccountCode: '5101',
  receivablesAccountCode: '1201',
  vatPayableAccountCode: '2201',
  discountAccountCode: '4301',
};

/**
 * Post a completed sale.
 *
 * The entry has three parts:
 *   - the revenue side: debit cash/bank/receivables, credit revenue;
 *   - the VAT side: credit the VAT payable account;
 *   - the cost side: credit inventory and debit cost of goods sold.
 */
export function postSale(
  order: Order,
  settings: AccountingSettings = { taxRatePercent: 0 }
): JournalEntry {
  const s = { ...DEFAULT_ACCOUNTING_SETTINGS, ...settings };
  const lines: JournalLine[] = [];

  const net = round2(Number(order.subtotal || 0));
  const tax = round2(Number(order.taxAmount || 0));
  const discount = round2(Number(order.discountAmount || 0));
  const total = round2(Number(order.total || 0));
  // The delivery fee is part of the total but not of the merchandise. The POS
  // computes total = (subtotal - discount) + tax + delivery, so the delivery
  // part is whatever is left over.
  const deliveryFee = round2(Math.max(0, total - (net - discount + tax)));

  // --- the money side ---
  const paid = round2(Number(order.paidAmount || 0));
  const due = round2(Number(order.creditDueAmount || 0));
  const splitCash = round2(Number(order.splitCashAmount || 0));
  const splitCard = round2(Number(order.splitCardAmount || 0));

  if (splitCash > 0) {
    lines.push({ accountCode: s.cashAccountCode, debit: splitCash, credit: 0, description: 'نقدي' });
  }
  if (splitCard > 0) {
    lines.push({ accountCode: s.bankAccountCode, debit: splitCard, credit: 0, description: 'شبكة' });
  }

  const method = order.paymentMethod;
  if (splitCash > 0 || splitCard > 0) {
    // A split payment: the remaining amount is whatever is still due.
    const remaining = round2(total - splitCash - splitCard);
    if (remaining > 0) {
      lines.push({
        accountCode: s.receivablesAccountCode,
        debit: remaining,
        credit: 0,
        description: 'باقي على العميل',
        partyType: 'customer',
        partyName: order.customerName,
      });
    }
  } else if (method === 'credit') {
    lines.push({
      accountCode: s.receivablesAccountCode,
      debit: total,
      credit: 0,
      description: 'بيع آجل',
      partyType: 'customer',
      partyName: order.customerName,
      partyId: order.customerPhone,
    });
  } else if (method === 'cash') {
    const cash = paid > 0 ? paid : total;
    lines.push({ accountCode: s.cashAccountCode, debit: cash, credit: 0, description: 'نقدي' });
    const change = round2(cash - total);
    if (change > 0) {
      // The change comes back out of the drawer.
      lines.push({ accountCode: s.cashAccountCode, debit: 0, credit: change, description: 'الباقي للعميل' });
    }
  } else {
    // Card, wallet and every other electronic method settle through the bank.
    lines.push({
      accountCode: s.bankAccountCode,
      debit: total,
      credit: 0,
      description: 'تحصيل إلكتروني',
    });
  }

  // --- the revenue side ---
  lines.push({
    accountCode: s.salesAccountCode,
    debit: 0,
    credit: net,
    description: `إيراد بيع ${order.orderNumber}`,
  });

  if (discount > 0) {
    // A discount reduces the revenue. Debit the discount account so it shows
    // as a contra revenue.
    lines.push({
      accountCode: s.discountAccountCode,
      debit: discount,
      credit: 0,
      description: 'خصم ممنوح',
    });
  }

  if (tax > 0) {
    lines.push({
      accountCode: s.vatPayableAccountCode,
      debit: 0,
      credit: tax,
      description: 'ضريبة القيمة المضافة المستحقة',
    });
  }

  if (deliveryFee > 0) {
    lines.push({
      accountCode: '4201',
      debit: 0,
      credit: deliveryFee,
      description: 'إيراد توصيل',
    });
  }

  // --- the cost side ---
  const cogs = round2(
    (order.items || []).reduce(
      (sum, item) => sum + (Number(item.product?.cost || 0) * Number(item.quantity || 0)),
      0
    )
  );
  if (cogs > 0) {
    lines.push({
      accountCode: s.cogsAccountCode,
      debit: cogs,
      credit: 0,
      description: 'تكلفة البضاعة المباعة',
    });
    lines.push({
      accountCode: '1301',
      debit: 0,
      credit: cogs,
      description: 'صرف من المخزون',
    });
  }

  const kept = lines.filter((l) => l.debit !== 0 || l.credit !== 0);

  // A journal entry MUST balance: the trial balance is the one number the
  // owner trusts. An order whose total does not match its own subtotal,
  // discount and tax (a manual edit, a rounding drift, a POS bug) would
  // otherwise leave a residue that silently corrupts the trial balance.
  // The residue goes to the suspense account where it is visible.
  const residue = round2(
    kept.reduce((n, l) => n + Number(l.debit || 0) - Number(l.credit || 0), 0)
  );
  if (residue !== 0) {
    kept.push({
      accountCode: '5302',
      // the plug goes the opposite way of the residue
      debit: residue < 0 ? -residue : 0,
      credit: residue > 0 ? residue : 0,
      description: 'فروق جرد وتسوية',
    });
  }

  return {
    id: `je-${order.id}`,
    date: order.createdAtIso || order.timestamp || new Date().toISOString(),
    memo: `فاتورة بيع ${order.orderNumber}`,
    sourceType: 'sale',
    sourceId: order.id,
    reference: order.orderNumber,
    branchId: order.branch,
    lines: kept,
  };
}

/** Post a refund: the mirror image of the sale. */
export function postRefund(
  order: Order,
  settings: AccountingSettings = { taxRatePercent: 0 }
): JournalEntry {
  const s = { ...DEFAULT_ACCOUNTING_SETTINGS, ...settings };
  const total = round2(Number(order.total || 0));
  const net = round2(Number(order.subtotal || 0));
  const tax = round2(Number(order.taxAmount || 0));
  const cogs = round2(
    (order.items || []).reduce(
      (sum, item) => sum + (Number(item.product?.cost || 0) * Number(item.quantity || 0)),
      0
    )
  );

  const lines: JournalLine[] = [
    { accountCode: s.salesAccountCode, debit: net, credit: 0, description: 'مردود مبيعات' },
  ];
  if (tax > 0) {
    lines.push({ accountCode: s.vatPayableAccountCode, debit: tax, credit: 0, description: 'عكس ضريبة مستحقة' });
  }
  lines.push({
    accountCode: order.paymentMethod === 'credit' ? s.receivablesAccountCode : s.cashAccountCode,
    debit: 0,
    credit: total,
    description: 'صرف مردود',
  });
  if (cogs > 0) {
    lines.push({ accountCode: '1301', debit: cogs, credit: 0, description: 'إرجاع للمخزون' });
    lines.push({ accountCode: s.cogsAccountCode, debit: 0, credit: cogs, description: 'عكس تكلفة' });
  }

  return {
    id: `je-refund-${order.id}`,
    date: new Date().toISOString(),
    memo: `مرتجع ${order.orderNumber}`,
    sourceType: 'refund',
    sourceId: order.id,
    reference: order.orderNumber,
    branchId: order.branch,
    lines: lines.filter((l) => l.debit !== 0 || l.credit !== 0),
  };
}

/** Post an expense. */
export function postExpense(expense: {
  id: string;
  amount: number;
  category: string;
  date: string;
  description?: string;
  vendor?: string;
  branchId?: string;
}): JournalEntry {
  const amount = round2(Number(expense.amount || 0));
  const code = expenseAccountForCategory(expense.category);
  const lines: JournalLine[] = [
    { accountCode: code, debit: amount, credit: 0, description: expense.description || expense.category },
    { accountCode: '1101', debit: 0, credit: amount, description: 'سداد مصروف' },
  ];
  return {
    id: `je-exp-${expense.id}`,
    date: expense.date || new Date().toISOString(),
    memo: expense.description || `مصروف ${expense.category}`,
    sourceType: 'expense',
    sourceId: expense.id,
    branchId: expense.branchId,
    lines,
  };
}

/** Map an expense category to its account. */
export function expenseAccountForCategory(category: string): string {
  const c = String(category || '').toLowerCase();
  if (c.includes('rent') || c.includes('إيجار')) return '5201';
  if (c.includes('salar') || c.includes('رواتب')) return '5202';
  if (c.includes('utilit') || c.includes('كهرباء') || c.includes('مرافق')) return '5203';
  if (c.includes('maint') || c.includes('صيانة')) return '5204';
  if (c.includes('market') || c.includes('تسويق') || c.includes('دعاية')) return '5205';
  if (c.includes('bank') || c.includes('بنك')) return '5206';
  return '5301';
}

/** Post a payroll run. */
export function postPayroll(run: {
  id: string;
  date: string;
  total: number;
  employeeCount?: number;
  branchId?: string;
}): JournalEntry {
  const total = round2(Number(run.total || 0));
  return {
    id: `je-pay-${run.id}`,
    date: run.date || new Date().toISOString(),
    memo: `مسير رواتب ${run.employeeCount || ''}`.trim(),
    sourceType: 'payroll',
    sourceId: run.id,
    branchId: run.branchId,
    lines: [
      { accountCode: '5202', debit: total, credit: 0, description: 'رواتب وأجور' },
      { accountCode: '2301', debit: 0, credit: total, description: 'رواتب مستحقة' },
    ],
  };
}

/** Post a purchase: inventory up, supplier and VAT up, cash down. */
export function postPurchase(purchase: {
  id: string;
  date: string;
  amount: number;
  taxAmount?: number;
  supplierName?: string;
  supplierId?: string;
  branchId?: string;
  description?: string;
}): JournalEntry {
  const net = round2(Number(purchase.amount || 0));
  const tax = round2(Number(purchase.taxAmount || 0));
  const lines: JournalLine[] = [
    { accountCode: '1301', debit: net, credit: 0, description: 'استلام بضاعة' },
  ];
  if (tax > 0) {
    lines.push({ accountCode: '2202', debit: tax, credit: 0, description: 'ضريبة مدخلات' });
  }
  lines.push({
    accountCode: '2101',
    debit: 0,
    credit: round2(net + tax),
    description: 'فاتورة مورد',
    partyType: 'supplier',
    partyName: purchase.supplierName,
    partyId: purchase.supplierId,
  });
  return {
    id: `je-pur-${purchase.id}`,
    date: purchase.date || new Date().toISOString(),
    memo: purchase.description || `شراء من ${purchase.supplierName || 'مورد'}`,
    sourceType: 'purchase',
    sourceId: purchase.id,
    branchId: purchase.branchId,
    lines,
  };
}

// ===========================================================================
// The statements
// ===========================================================================

export interface TrialBalanceRow {
  accountCode: string;
  accountNameAr: string;
  type: AccountType;
  debit: number;
  credit: number;
  balance: number;
}

export interface TrialBalance {
  rows: TrialBalanceRow[];
  totalDebits: number;
  totalCredits: number;
  balanced: boolean;
}

/**
 * The trial balance.
 *
 * Every account that carries a balance appears, whether it is a debit or a
 * credit balance, and the two totals must agree.
 */
export function trialBalance(entries: JournalEntry[]): TrialBalance {
  const rows: TrialBalanceRow[] = [];
  let totalDebits = 0;
  let totalCredits = 0;

  for (const account of DEFAULT_CHART_OF_ACCOUNTS) {
    if (!account.parentCode) continue; // skip the headers
    let debit = 0;
    let credit = 0;
    for (const entry of entries) {
      for (const line of entry.lines) {
        if (line.accountCode !== account.code) continue;
        debit += Number(line.debit || 0);
        credit += Number(line.credit || 0);
      }
    }
    debit = round2(debit);
    credit = round2(credit);
    if (debit === 0 && credit === 0) continue;
    const signed = round2(debit - credit) * normalBalanceSign(account.type);
    totalDebits += debit;
    totalCredits += credit;
    rows.push({
      accountCode: account.code,
      accountNameAr: account.nameAr,
      type: account.type,
      debit,
      credit,
      balance: signed,
    });
  }

  return {
    rows,
    totalDebits: round2(totalDebits),
    totalCredits: round2(totalCredits),
    balanced: round2(totalDebits - totalCredits) === 0,
  };
}

export interface IncomeStatement {
  revenue: number;
  discounts: number;
  netRevenue: number;
  costOfGoodsSold: number;
  grossProfit: number;
  operatingExpenses: number;
  netProfit: number;
  /** The rows that make up the operating expenses. */
  expenseBreakdown: Array<{ accountCode: string; nameAr: string; amount: number }>;
}

/**
 * The income statement.
 *
 * Revenue minus the cost of goods sold gives the gross profit, and the gross
 * profit minus the operating expenses gives the net profit.
 */
export function incomeStatement(entries: JournalEntry[]): IncomeStatement {
  const revenue = round2(accountBalance(entries, '4101') + accountBalance(entries, '4201'));
  // The discount account is a contra revenue: it carries a DEBIT, so its
  // signed balance is already negative. Taking it as it is would ADD the
  // discount to the revenue instead of taking it off, and the statement
  // would overstate the profit by the discount on every discounted sale.
  const discounts = round2(Math.abs(accountBalance(entries, '4301')));
  const cogs = round2(accountBalance(entries, '5101'));

  const expenseBreakdown: Array<{ accountCode: string; nameAr: string; amount: number }> = [];
  let operatingExpenses = 0;
  for (const account of DEFAULT_CHART_OF_ACCOUNTS) {
    if (account.type !== 'expense') continue;
    if (account.code === '5101') continue;
    const balance = round2(accountBalance(entries, account.code));
    if (balance === 0) continue;
    operatingExpenses += balance;
    expenseBreakdown.push({ accountCode: account.code, nameAr: account.nameAr, amount: balance });
  }
  operatingExpenses = round2(operatingExpenses);

  const netRevenue = round2(revenue - discounts);
  const grossProfit = round2(netRevenue - cogs);
  const netProfit = round2(grossProfit - operatingExpenses);

  return {
    revenue,
    discounts,
    netRevenue,
    costOfGoodsSold: cogs,
    grossProfit,
    operatingExpenses,
    netProfit,
    expenseBreakdown,
  };
}

export interface BalanceSheet {
  assets: number;
  liabilities: number;
  equity: number;
  /** The current period profit, added to the equity. */
  netProfit: number;
  /** assets === liabilities + equity + profit. */
  balanced: boolean;
  difference: number;
  assetBreakdown: Array<{ accountCode: string; nameAr: string; amount: number }>;
  liabilityBreakdown: Array<{ accountCode: string; nameAr: string; amount: number }>;
}

/** The balance sheet. */
export function balanceSheet(entries: JournalEntry[]): BalanceSheet {
  const assetBreakdown: Array<{ accountCode: string; nameAr: string; amount: number }> = [];
  const liabilityBreakdown: Array<{ accountCode: string; nameAr: string; amount: number }> = [];
  let assets = 0;
  let liabilities = 0;
  let equity = 0;

  for (const account of DEFAULT_CHART_OF_ACCOUNTS) {
    if (!account.parentCode) continue;
    const balance = round2(accountBalance(entries, account.code));
    if (balance === 0) continue;
    if (account.type === 'asset') {
      assets += balance;
      assetBreakdown.push({ accountCode: account.code, nameAr: account.nameAr, amount: balance });
    } else if (account.type === 'liability') {
      liabilities += balance;
      liabilityBreakdown.push({ accountCode: account.code, nameAr: account.nameAr, amount: balance });
    } else if (account.type === 'equity') {
      equity += balance;
    }
  }

  assets = round2(assets);
  liabilities = round2(liabilities);
  equity = round2(equity);

  const netProfit = incomeStatement(entries).netProfit;
  const difference = round2(assets - liabilities - equity - netProfit);

  return {
    assets,
    liabilities,
    equity,
    netProfit,
    balanced: difference === 0,
    difference,
    assetBreakdown,
    liabilityBreakdown,
  };
}

export interface LedgerRow {
  date: string;
  memo: string;
  reference?: string;
  debit: number;
  credit: number;
  /** The running balance after this line. */
  balance: number;
}

/** The ledger of one account, with the running balance. */
export function ledger(entries: JournalEntry[], accountCode: string): LedgerRow[] {
  const account = getAccount(accountCode);
  if (!account) return [];
  const rows: LedgerRow[] = [];
  let running = 0;
  const sorted = [...entries].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  for (const entry of sorted) {
    for (const line of entry.lines) {
      if (line.accountCode !== accountCode) continue;
      running = round2(running + lineBalance(line, account));
      rows.push({
        date: entry.date,
        memo: entry.memo,
        reference: entry.reference,
        debit: Number(line.debit || 0),
        credit: Number(line.credit || 0),
        balance: running,
      });
    }
  }
  return rows;
}

/**
 * The aged receivables: how much each customer owes, split by age.
 * This is what a shop owner needs when a customer says "I will pay next week".
 */
export interface AgedReceivable {
  partyId: string;
  partyName: string;
  current: number;
  days31to60: number;
  days61to90: number;
  over90: number;
  total: number;
}

export function agedReceivables(
  entries: JournalEntry[],
  asOf: Date = new Date()
): AgedReceivable[] {
  const map = new Map<string, AgedReceivable>();
  const msDay = 24 * 60 * 60 * 1000;

  for (const entry of entries) {
    for (const line of entry.lines) {
      if (line.accountCode !== '1201') continue;
      const key = line.partyId || line.partyName || 'غير محدد';
      const existing =
        map.get(key) ||
        ({
          partyId: key,
          partyName: line.partyName || key,
          current: 0,
          days31to60: 0,
          days61to90: 0,
          over90: 0,
          total: 0,
        } as AgedReceivable);

      const ageDays = Math.floor((asOf.getTime() - new Date(entry.date).getTime()) / msDay);
      const amount = round2(line.debit - line.credit);
      if (ageDays <= 30) existing.current = round2(existing.current + amount);
      else if (ageDays <= 60) existing.days31to60 = round2(existing.days31to60 + amount);
      else if (ageDays <= 90) existing.days61to90 = round2(existing.days61to90 + amount);
      else existing.over90 = round2(existing.over90 + amount);
      existing.total = round2(existing.total + amount);
      map.set(key, existing);
    }
  }

  return [...map.values()].filter((r) => r.total !== 0).sort((a, b) => b.total - a.total);
}
