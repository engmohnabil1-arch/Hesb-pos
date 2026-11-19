import { describe, it, expect } from 'vitest';
import {
  DEFAULT_CHART_OF_ACCOUNTS,
  DEFAULT_ACCOUNTING_SETTINGS,
  checkEntry,
  accountBalance,
  postSale,
  postRefund,
  postExpense,
  postPurchase,
  postPayroll,
  trialBalance,
  incomeStatement,
  balanceSheet,
  agedReceivables,
  ledger,
  round2,
  type JournalEntry,
} from '../accounting';

const money = (n: number) => round2(n);

/** A minimal order the accounting engine accepts. */
const order = (over: Partial<Record<string, unknown>> = {}) => ({
  id: 'o-1',
  orderNumber: 'BON-1',
  timestamp: new Date('2026-01-01T10:00:00Z').toISOString(),
  branch: 'main',
  cashierName: 'Ali',
  orderType: 'dine_in',
  subtotal: 1000,
  taxAmount: 140,
  discountAmount: 0,
  total: 1140,
  paidAmount: 1140,
  changeAmount: 0,
  paymentMethod: 'cash',
  status: 'completed',
  items: [
    {
      product: { id: 'p1', sku: 'A-1', nameAr: 'صنف', nameEg: 'صنف', nameEn: 'item', category: 'beverages', price: 1000, cost: 400, stock: 10, unit: 'قطعة' },
      quantity: 1,
      notes: '',
    },
  ],
  ...over,
}) as never;

describe('the chart of accounts', () => {
  it('has a unique code for every account', () => {
    const codes = DEFAULT_CHART_OF_ACCOUNTS.map((a) => a.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('gives every account a type and an Arabic name', () => {
    for (const a of DEFAULT_CHART_OF_ACCOUNTS) {
      expect(a.code, `account ${a.code} has no code`).toBeTruthy();
      expect(a.nameAr, `account ${a.code} has no Arabic name`).toBeTruthy();
      expect(['asset', 'liability', 'equity', 'revenue', 'expense']).toContain(a.type);
    }
  });

  it('covers the five types a double entry needs', () => {
    const types = new Set(DEFAULT_CHART_OF_ACCOUNTS.map((a) => a.type));
    expect(types.size).toBe(5);
  });

  it('points every child account at a real parent', () => {
    const codes = new Set(DEFAULT_CHART_OF_ACCOUNTS.map((a) => a.code));
    for (const a of DEFAULT_CHART_OF_ACCOUNTS) {
      if (!a.parentCode) continue;
      expect(codes.has(a.parentCode!), `${a.code} points at a missing parent`).toBe(true);
    }
  });
});

describe('the entry checker', () => {
  const entry = (lines: Array<{ accountCode: string; debit: number; credit: number }>): JournalEntry => ({
    id: 'j-1',
    date: '2026-01-01',
    memo: 'test',
    sourceType: 'manual',
    lines: lines as never,
  });

  it('accepts a balanced entry', () => {
    const result = checkEntry(
      entry([
        { accountCode: '1101', debit: 100, credit: 0 },
        { accountCode: '4101', debit: 0, credit: 100 },
      ])
    );
    expect(result.balanced).toBe(true);
    expect(result.difference).toBe(0);
  });

  it('rejects an unbalanced entry and reports the difference', () => {
    const result = checkEntry(
      entry([
        { accountCode: '1101', debit: 100, credit: 0 },
        { accountCode: '4101', debit: 0, credit: 90 },
      ])
    );
    expect(result.balanced).toBe(false);
    expect(result.difference).toBe(10);
  });

  it('rejects an unknown account and names it', () => {
    const result = checkEntry(
      entry([
        { accountCode: 'not_a_real_account', debit: 100, credit: 0 },
        { accountCode: '1101', debit: 0, credit: 100 },
      ])
    );
    expect(result.balanced).toBe(false);
    expect(result.unknownAccounts).toContain('not_a_real_account');
  });

  it('rejects a line that is both a debit and a credit', () => {
    const result = checkEntry(
      entry([
        { accountCode: '1101', debit: 100, credit: 100 },
        { accountCode: '4101', debit: 0, credit: 100 },
      ])
    );
    expect(result.balanced).toBe(false);
    expect(result.malformedLines).toBe(1);
  });

  it('rejects a negative amount', () => {
    const result = checkEntry(
      entry([
        { accountCode: '1101', debit: -100, credit: 0 },
        { accountCode: '4101', debit: 0, credit: -100 },
      ])
    );
    expect(result.balanced).toBe(false);
  });
});

describe('posting a sale', () => {
  it('balances a cash sale', () => {
    const entry = postSale(order());
    expect(checkEntry(entry).balanced).toBe(true);
  });

  it('credits the revenue and debits the cash', () => {
    const entry = postSale(order());
    expect(accountBalance([entry], '4101')).toBe(money(1000));
    expect(accountBalance([entry], '1101')).toBe(money(1140));
  });

  it('records the VAT as a liability, not as revenue', () => {
    const entry = postSale(order());
    expect(accountBalance([entry], '2201')).toBe(money(140));
    expect(accountBalance([entry], '4101')).toBe(money(1000));
  });

  it('moves the cost of goods into the inventory account', () => {
    const entry = postSale(order());
    expect(accountBalance([entry], '5101')).toBe(money(400));
    expect(accountBalance([entry], '1301')).toBe(-money(400));
  });

  it('routes a card sale to the bank account', () => {
    const entry = postSale(order({ paymentMethod: 'card' }));
    expect(checkEntry(entry).balanced).toBe(true);
    expect(accountBalance([entry], '1102')).toBe(money(1140));
  });

  it('routes a credit sale to the receivables account', () => {
    const entry = postSale(
      order({ paymentMethod: 'credit', paidAmount: 0, creditDueAmount: 1140 })
    );
    expect(checkEntry(entry).balanced).toBe(true);
    expect(accountBalance([entry], '1201')).toBe(money(1140));
  });

  it('handles a split payment', () => {
    const entry = postSale(
      order({
        paidAmount: 1140,
        splitCashAmount: 640,
        splitCardAmount: 500,
        changeAmount: 0,
      })
    );
    expect(checkEntry(entry).balanced).toBe(true);
    expect(accountBalance([entry], '1101')).toBe(money(640));
    expect(accountBalance([entry], '1102')).toBe(money(500));
  });

  it('treats a discount as a contra revenue account', () => {
    const entry = postSale(order({ discountAmount: 100, total: 1040 }));
    expect(checkEntry(entry).balanced).toBe(true);
    // the discount account is a contra revenue, so its signed balance is negative
    expect(accountBalance([entry], '4301')).toBe(-money(100));
  });

  it('balances a sale with no tax', () => {
    const entry = postSale(order({ taxAmount: 0, total: 1000, paidAmount: 1000 }));
    expect(checkEntry(entry).balanced).toBe(true);
  });

  it('balances a sale with no items', () => {
    const entry = postSale(order({ items: [] }));
    expect(checkEntry(entry).balanced).toBe(true);
  });
});

describe('posting a refund', () => {
  it('balances and reverses the revenue', () => {
    const entry = postRefund(
      order({
        id: 'o-2',
        orderNumber: 'BON-2',
        refundReason: 'customer refused',
        refundedBy: 'manager',
      })
    );
    expect(checkEntry(entry).balanced).toBe(true);
    expect(accountBalance([entry], '4101')).toBe(-money(1000));
  });
});

describe('posting expenses, purchases and payroll', () => {
  it('balances an expense', () => {
    const entry = postExpense({
      id: 'e-1',
      title: 'خامات',
      category: 'raw_materials',
      amount: 2500,
      date: '2026-01-03',
      branch: 'main',
      paidTo: 'مورد',
    } as never);
    expect(checkEntry(entry).balanced).toBe(true);
  });

  it('balances a purchase', () => {
    const entry = postPurchase({
      id: 'p-1',
      title: 'بضاعة',
      category: 'raw_materials',
      amount: 1000,
      date: '2026-01-03',
      branch: 'main',
      paidTo: 'مورد',
    } as never);
    expect(checkEntry(entry).balanced).toBe(true);
  });

  it('balances a payroll run', () => {
    const entry = postPayroll({
      id: 'pr-1',
      date: '2026-01-31',
      total: 9000,
      employeeCount: 2,
      branchId: 'main',
    } as never);
    expect(checkEntry(entry).balanced).toBe(true);
  });
});

describe('a discounted sale', () => {
  // REGRESSION: the income statement used to ADD the discount to the revenue
  // instead of taking it off, because the contra revenue account carries a
  // debit and therefore a negative signed balance. A 100 EGP discount on a
  // 1000 EGP sale reported a 1100 EGP profit.
  const discounted = postSale(
    order({ discountAmount: 100, taxAmount: 0, total: 900, paidAmount: 900 })
  );

  it('takes the discount off the revenue', () => {
    const report = incomeStatement([discounted]);
    expect(report.discounts).toBe(money(100));
    expect(report.netRevenue).toBe(money(900));
    // the seeded item costs 400, so the gross profit is 900 - 400
    expect(report.grossProfit).toBe(money(500));
    expect(report.netProfit).toBe(money(500));
  });

  it('still balances', () => {
    expect(checkEntry(discounted).balanced).toBe(true);
    expect(accountBalance([discounted], '1101')).toBe(money(900));
  });

  it('keeps the balance sheet balanced', () => {
    const sheet = balanceSheet([discounted]);
    expect(sheet.balanced).toBe(true);
    expect(sheet.difference).toBe(0);
    expect(sheet.netProfit).toBe(money(500));
  });

  it('balances an order whose total does not match its own lines', () => {
    // REGRESSION: an inconsistent order used to leave an unbalanced journal
    // entry, which silently corrupted the trial balance. The residue now
    // lands in the suspense account where it is visible.
    const inconsistent = postSale(
      order({ discountAmount: 100, taxAmount: 140, total: 900, paidAmount: 900 })
    );
    expect(checkEntry(inconsistent).balanced).toBe(true);
    expect(trialBalance([inconsistent]).balanced).toBe(true);
    expect(
      inconsistent.lines.some((l) => l.accountCode === '5302')
    ).toBe(true);
  });
});

describe('the financial statements', () => {
  const entries = [
    postSale(order()),
    postSale(
      order({
        id: 'o-2',
        orderNumber: 'BON-2',
        timestamp: new Date('2026-01-02T10:00:00Z').toISOString(),
        paymentMethod: 'credit',
        paidAmount: 0,
        creditDueAmount: 1140,
      })
    ),
  ];

  it('the trial balance sums to zero', () => {
    const tb = trialBalance(entries);
    expect(tb.balanced).toBe(true);
    expect(money(tb.totalDebits)).toBe(money(tb.totalCredits));
  });

  it('the trial balance reports every account with a balance', () => {
    const tb = trialBalance(entries);
    expect(tb.rows.length).toBeGreaterThan(0);
    expect(tb.rows.every((r) => r.accountCode && r.accountNameAr)).toBe(true);
  });

  it('the income statement reports the gross margin', () => {
    const report = incomeStatement(entries);
    expect(report.revenue).toBe(money(2000));
    expect(report.costOfGoodsSold).toBe(money(800));
    expect(report.grossProfit).toBe(money(1200));
    expect(report.netProfit).toBe(money(1200));
  });

  it('the balance sheet balances with the profit', () => {
    const sheet = balanceSheet(entries);
    expect(sheet.balanced).toBe(true);
    expect(money(sheet.assets)).toBe(money(sheet.liabilities + sheet.equity + sheet.netProfit));
  });

  it('the ledger lists the lines of one account', () => {
    const rows = ledger(entries, '4101');
    expect(rows.length).toBe(2);
    expect(rows.every((r) => typeof r.debit === 'number' && typeof r.credit === 'number')).toBe(true);
    expect(rows[rows.length - 1].balance).toBe(money(2000));
  });

  it('the aged receivables split the outstanding balance', () => {
    const rows = agedReceivables(entries, new Date('2026-01-05T00:00:00Z'));
    expect(rows.length).toBeGreaterThan(0);
    const total = rows.reduce((n, r) => n + r.total, 0);
    expect(money(total)).toBe(money(1140));
  });
});
