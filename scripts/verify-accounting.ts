/**
 * Live verification of the double entry accounting engine.
 * Run: npx tsx scripts/verify-accounting.ts
 */
import {
  postSale,
  postRefund,
  postExpense,
  postPurchase,
  postPayroll,
  checkEntry,
  trialBalance,
  incomeStatement,
  balanceSheet,
  ledger,
  agedReceivables,
  round2,
  DEFAULT_CHART_OF_ACCOUNTS,
  type JournalEntry,
} from '../src/utils/accounting';
import type { Order } from '../src/types';

let failures = 0;
function check(name: string, ok: boolean, extra = '') {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`);
  if (!ok) failures++;
}

function makeOrder(over: Partial<Order> = {}): Order {
  return {
    id: 'o-1',
    orderNumber: 'INV-001',
    timestamp: '2026-11-16T09:00:00.000Z',
    createdAtIso: '2026-11-16T09:00:00.000Z',
    branch: 'main',
    cashierName: 'كاشير',
    orderType: 'dine_in',
    items: [
      { product: { id: 'p1', sku: 'S1', barcode: '1', nameAr: 'صنف', nameEg: 'x', nameEn: 'x', category: 'general', price: 100, cost: 60, stock: 10, unit: 'قطعة', imageUrl: '', lowStockThreshold: 1 }, quantity: 1 },
    ],
    subtotal: 100,
    taxAmount: 14,
    discountAmount: 0,
    total: 114,
    paidAmount: 114,
    changeAmount: 0,
    paymentMethod: 'cash',
    status: 'completed',
    ...over,
  } as Order;
}

console.log('\n=== 1. the chart of accounts is coherent ===');
const codes = new Set(DEFAULT_CHART_OF_ACCOUNTS.map((a) => a.code));
check('no duplicate account codes', codes.size === DEFAULT_CHART_OF_ACCOUNTS.length);
const brokenParents = DEFAULT_CHART_OF_ACCOUNTS.filter((a) => a.parentCode && !codes.has(a.parentCode));
check('every parent code exists', brokenParents.length === 0, brokenParents.map((a) => a.code).join(','));

console.log('\n=== 2. a cash sale posts a balanced entry ===');
const cashSale = postSale(makeOrder(), { taxRatePercent: 14 });
const cashCheck = checkEntry(cashSale);
check('the entry balances', cashCheck.balanced, `D=${cashCheck.totalDebits} C=${cashCheck.totalCredits}`);
check('no unknown account', cashCheck.unknownAccounts.length === 0);
check('no malformed line', cashCheck.malformedLines === 0);
check('the cash account is debited', cashSale.lines.some((l) => l.accountCode === '1101' && l.debit === 114));
check('the revenue is credited', cashSale.lines.some((l) => l.accountCode === '4101' && l.credit === 100));
check('the VAT is credited', cashSale.lines.some((l) => l.accountCode === '2201' && l.credit === 14));

console.log('\n=== 3. every payment method posts a balanced entry ===');
const scenarios: Array<[string, Partial<Order>]> = [
  ['cash', { paymentMethod: 'cash', paidAmount: 114 }],
  ['cash with change', { paymentMethod: 'cash', paidAmount: 200, changeAmount: 86 }],
  ['card', { paymentMethod: 'card', paidAmount: 114 }],
  ['instapay', { paymentMethod: 'instapay', paidAmount: 114 }],
  ['mada', { paymentMethod: 'mada', paidAmount: 114 }],
  ['credit sale', { paymentMethod: 'credit', creditDueAmount: 114 }],
  ['split', { paymentMethod: 'split', splitCashAmount: 50, splitCardAmount: 64 }],
  ['with a discount', { discountAmount: 10, subtotal: 100, taxAmount: 12.6, total: 102.6, paidAmount: 102.6 }],
  ['with a delivery fee', { subtotal: 100, taxAmount: 14, discountAmount: 0, total: 129, paidAmount: 129 }],
  ['zero tax', { taxAmount: 0, total: 100, paidAmount: 100 }],
  ['no payment yet', { paymentMethod: 'credit', creditDueAmount: 114, paidAmount: 0 }],
];
for (const [name, over] of scenarios) {
  const e = postSale(makeOrder(over), { taxRatePercent: 14 });
  const c = checkEntry(e);
  check(`${name} balances`, c.balanced, `D=${c.totalDebits} C=${c.totalCredits} diff=${c.difference}`);
}

console.log('\n=== 4. a card sale goes to the bank, a credit sale to the receivables ===');
const cardSale = postSale(makeOrder({ paymentMethod: 'card', paidAmount: 114 }), { taxRatePercent: 14 });
check('card money reaches the bank', cardSale.lines.some((l) => l.accountCode === '1102' && l.debit === 114));
check('card sale does not touch the cash drawer', !cardSale.lines.some((l) => l.accountCode === '1101'));
const creditSale = postSale(makeOrder({ paymentMethod: 'credit', creditDueAmount: 114 }), { taxRatePercent: 14 });
check('credit sale reaches the receivables', creditSale.lines.some((l) => l.accountCode === '1201' && l.debit === 114));
check('the customer is attached to the receivable line', creditSale.lines.some((l) => l.accountCode === '1201' && l.partyType === 'customer'));

console.log('\n=== 5. the cost of goods sold is posted ===');
const cogsSale = postSale(makeOrder(), { taxRatePercent: 14 });
check('the COGS is debited 60', cogsSale.lines.some((l) => l.accountCode === '5101' && l.debit === 60));
check('the inventory is credited 60', cogsSale.lines.some((l) => l.accountCode === '1301' && l.credit === 60));

console.log('\n=== 6. refunds, expenses, purchases and payroll balance ===');
const refund = postRefund(makeOrder(), { taxRatePercent: 14 });
check('the refund balances', checkEntry(refund).balanced);
const expense = postExpense({ id: 'e1', amount: 500, category: 'rent', date: '2026-11-16' });
check('the expense balances', checkEntry(expense).balanced);
check('the rent goes to the rent account', expense.lines.some((l) => l.accountCode === '5201' && l.debit === 500));
const purchase = postPurchase({ id: 'pu1', date: '2026-11-16', amount: 1000, taxAmount: 140, supplierName: 'مورد' });
check('the purchase balances', checkEntry(purchase).balanced);
check('the inventory is debited', purchase.lines.some((l) => l.accountCode === '1301' && l.debit === 1000));
check('the supplier is credited', purchase.lines.some((l) => l.accountCode === '2101' && l.credit === 1140));
const payroll = postPayroll({ id: 'pr1', date: '2026-11-16', total: 8000, employeeCount: 4 });
check('the payroll balances', checkEntry(payroll).balanced);

console.log('\n=== 7. the trial balance ===');
const entries: JournalEntry[] = [cashSale, cardSale, creditSale, expense, purchase, payroll];
const tb = trialBalance(entries);
check('the trial balance balances', tb.balanced, `D=${tb.totalDebits} C=${tb.totalCredits}`);
check('the trial balance has rows', tb.rows.length > 0, `${tb.rows.length} rows`);
check('every row has a known account', tb.rows.every((r) => r.accountNameAr !== r.accountCode));

console.log('\n=== 8. the income statement ===');
const is = incomeStatement(entries);
// three sales of 100 net each, one rent of 500 and a payroll of 8000
check('the revenue is 300', is.revenue === 300, String(is.revenue));
check('the cost of goods sold is 180', is.costOfGoodsSold === 180, String(is.costOfGoodsSold));
check('the gross profit is 120', is.grossProfit === 120, String(is.grossProfit));
check('the operating expenses are 8500', is.operatingExpenses === 8500, String(is.operatingExpenses));
check('the net profit is -8380', is.netProfit === -8380, String(is.netProfit));
check('the expense breakdown lists the rent and the payroll', is.expenseBreakdown.length === 2, `${is.expenseBreakdown.length} rows`);

console.log('\n=== 9. the balance sheet balances with the profit ===');
const bs = balanceSheet(entries);
check('the balance sheet balances', bs.balanced, `A=${bs.assets} L=${bs.liabilities} E=${bs.equity} P=${bs.netProfit} diff=${bs.difference}`);
check('the assets are listed', bs.assetBreakdown.length > 0);
check('the liabilities are listed', bs.liabilityBreakdown.length > 0);

console.log('\n=== 10. the ledger and the aged receivables ===');
const cashLedger = ledger(entries, '1101');
check('the cash ledger has rows', cashLedger.length > 0);
// 114 in from the cash sale, then 500 out for the rent
check('the cash ledger ends on the right balance', cashLedger.length > 0 && round2(cashLedger[cashLedger.length - 1].balance) === -386, String(cashLedger[cashLedger.length - 1]?.balance));

const aged = agedReceivables(entries, new Date('2026-11-16T12:00:00Z'));
check('the aged receivables list the customer', aged.length === 1, `${aged.length} rows`);
check('the receivable total is 114', aged.length === 1 && aged[0].total === 114, String(aged[0]?.total));
check('the receivable is in the current bucket', aged.length === 1 && aged[0].current === 114);

console.log('\n=== 11. an unbalanced entry is rejected ===');
const broken: JournalEntry = {
  id: 'bad',
  date: '2026-11-16',
  memo: 'قيد تالف',
  sourceType: 'manual',
  lines: [{ accountCode: '1101', debit: 100, credit: 0 }],
};
check('an unbalanced entry is not balanced', !checkEntry(broken).balanced);
check('the difference is reported', checkEntry(broken).difference === 100);
const unknownAccount: JournalEntry = {
  id: 'bad2',
  date: '2026-11-16',
  memo: 'حساب غير موجود',
  sourceType: 'manual',
  lines: [
    { accountCode: '9999', debit: 10, credit: 0 },
    { accountCode: '1101', debit: 0, credit: 10 },
  ],
};
check('an unknown account is rejected', !checkEntry(unknownAccount).balanced);
check('the unknown account is named', checkEntry(unknownAccount).unknownAccounts[0] === '9999');


// --- REGRESSION 1: a discount must come OFF the revenue, not onto it ---
{
  const discounted = postSale({
    id: 'reg-1', orderNumber: 'BON-REG', timestamp: '2026-01-01', branch: 'main',
    cashierName: 'Ali', orderType: 'dine_in',
    subtotal: 1000, taxAmount: 0, discountAmount: 100, total: 900,
    paidAmount: 900, changeAmount: 0, paymentMethod: 'cash', status: 'completed',
    items: [],
  } as never);
  const report = incomeStatement([discounted]);
  check('a discount is reported as a discount', Math.abs(report.discounts - 100) < 0.01,
    `discounts=${report.discounts}`);
  check('a discount comes OFF the revenue', Math.abs(report.netRevenue - 900) < 0.01,
    `netRevenue=${report.netRevenue}`);
}

// --- REGRESSION 2: an inconsistent order must still balance ---
{
  const inconsistent = postSale({
    id: 'reg-2', orderNumber: 'BON-REG2', timestamp: '2026-01-01', branch: 'main',
    cashierName: 'Ali', orderType: 'dine_in',
    subtotal: 1000, taxAmount: 140, discountAmount: 100, total: 900,
    paidAmount: 900, changeAmount: 0, paymentMethod: 'cash', status: 'completed',
    items: [],
  } as never);
  check('an inconsistent order still balances', checkEntry(inconsistent).balanced);
  check('the trial balance stays balanced', trialBalance([inconsistent]).balanced);
  check(
    'the residue lands in the suspense account where it is visible',
    inconsistent.lines.some((l) => l.accountCode === '5302')
  );
}

console.log(`\n${failures === 0 ? '✓ ALL ACCOUNTING CHECKS PASSED' : `✗ ${failures} CHECK(S) FAILED`}`);
process.exit(failures === 0 ? 0 : 1);
