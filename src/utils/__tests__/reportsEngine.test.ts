import { describe, it, expect } from 'vitest';
import {
  resolvePeriod,
  ordersInPeriod,
  inventoryValuation,
  agedReceivables,
  vatReconciliation,
  productProfitability,
  deadStock,
  cashReconciliation,
  categoryPerformance,
  dailyTrend,
  kpiSummary,
  buildReportsBundle,
  type ReportOrder,
  type ReportProduct,
} from '../reportsEngine';

const NOW = new Date('2026-03-15T12:00:00Z');

const product = (over: Partial<ReportProduct> = {}): ReportProduct => ({
  id: 'p1',
  nameAr: 'صنف',
  category: 'beverages',
  price: 100,
  cost: 60,
  stock: 10,
  lowStockThreshold: 2,
  ...over,
});

const order = (over: Partial<ReportOrder> = {}): ReportOrder => ({
  id: 'o1',
  orderNumber: 'BON-1',
  timestamp: '2026-03-15T10:00:00Z',
  branch: 'main',
  items: [
    { productId: 'p1', quantity: 2, unitPrice: 100, product: { id: 'p1', cost: 60, category: 'beverages' } },
  ],
  subtotal: 200,
  taxAmount: 28,
  discountAmount: 0,
  total: 228,
  paidAmount: 228,
  paymentMethod: 'cash',
  status: 'completed',
  ...over,
});

describe('the period', () => {
  it('resolves every key', () => {
    for (const key of ['today', 'yesterday', 'week', 'month', 'quarter', 'year', 'all'] as const) {
      const p = resolvePeriod(key, NOW);
      expect(p.key).toBe(key);
      expect(p.labelAr.length).toBeGreaterThan(0);
    }
  });

  it('the all period has no bounds', () => {
    const p = resolvePeriod('all', NOW);
    expect(p.from).toBeNull();
    expect(p.to).toBeNull();
  });

  it('filters the orders inside the period', () => {
    const period = resolvePeriod('today', NOW);
    const inside = ordersInPeriod(
      [order({ timestamp: '2026-03-15T08:00:00Z' }), order({ timestamp: '2026-03-14T08:00:00Z' })],
      period
    );
    expect(inside.length).toBe(1);
  });

  it('leaves the refunds out unless they are asked for', () => {
    const period = resolvePeriod('all', NOW);
    const orders = [order(), order({ status: 'refunded' })];
    expect(ordersInPeriod(orders, period).length).toBe(1);
    expect(ordersInPeriod(orders, period, true).length).toBe(2);
  });
});

describe('the inventory valuation', () => {
  it('values the stock at cost and at retail', () => {
    const v = inventoryValuation([product({ stock: 10, price: 100, cost: 60 })], NOW);
    expect(v.totalCostValue).toBe(600);
    expect(v.totalRetailValue).toBe(1000);
    expect(v.totalMargin).toBe(400);
    expect(v.totalMarginPercent).toBe(40);
  });

  it('groups by category', () => {
    const v = inventoryValuation(
      [product({ id: 'a', category: 'beverages' }), product({ id: 'b', category: 'bakery' })],
      NOW
    );
    expect(v.rows.length).toBe(2);
    expect(v.totalItems).toBe(2);
  });

  it('counts the low stock items', () => {
    const v = inventoryValuation([product({ stock: 1, lowStockThreshold: 2 })], NOW);
    expect(v.lowStockItems).toBe(1);
  });

  it('counts the items that expire within thirty days', () => {
    const soon = new Date(NOW.getTime() + 10 * 24 * 3600 * 1000).toISOString().slice(0, 10);
    const later = new Date(NOW.getTime() + 200 * 24 * 3600 * 1000).toISOString().slice(0, 10);
    const v = inventoryValuation(
      [product({ id: 'a', expiryDate: soon }), product({ id: 'b', expiryDate: later })],
      NOW
    );
    expect(v.expiringSoon).toBe(1);
  });

  it('handles an empty catalogue', () => {
    const v = inventoryValuation([], NOW);
    expect(v.totalCostValue).toBe(0);
    expect(v.rows.length).toBe(0);
  });
});

describe('the aged receivables', () => {
  it('splits the debt into buckets', () => {
    const report = agedReceivables(
      [
        order({ id: 'a', creditDueAmount: 100, customerName: 'سالم' }),
        order({
          id: 'b',
          creditDueAmount: 200,
          customerName: 'حسن',
          timestamp: '2025-11-01T10:00:00Z',
        }),
      ],
      NOW
    );
    expect(report.rows.length).toBe(2);
    expect(report.rows.find((r) => r.party === 'سالم')!.bucket).toBe('current');
    expect(report.rows.find((r) => r.party === 'حسن')!.bucket).toBe('over90');
    expect(report.rows.find((r) => r.party === 'حسن')!.daysOverdue).toBeGreaterThan(90);
    expect(report.over90).toBe(200);
    expect(report.total).toBe(300);
  });

  it('ignores the orders that were paid', () => {
    const report = agedReceivables([order({ creditDueAmount: 0 })], NOW);
    expect(report.rows.length).toBe(0);
  });

  it('ignores the refunded orders', () => {
    const report = agedReceivables([order({ creditDueAmount: 100, status: 'refunded' })], NOW);
    expect(report.rows.length).toBe(0);
  });
});

describe('the VAT reconciliation', () => {
  const period = resolvePeriod('all', NOW);

  it('nets the output VAT against the input VAT', () => {
    const r = vatReconciliation([order()], [
      { id: 'e1', title: 'x', category: 'c', amount: 100, date: '2026-03-01', taxAmount: 14 },
    ], period, { vatRatePercent: 14 });
    expect(r.outputVat).toBe(28);
    expect(r.inputVat).toBe(14);
    expect(r.netPayable).toBe(14);
    expect(r.effectiveRate).toBe(14);
  });

  it('a refund reduces the output VAT', () => {
    const r = vatReconciliation(
      [order(), order({ id: 'o2', status: 'refunded', taxAmount: 28 })],
      [],
      period,
      { vatRatePercent: 14 }
    );
    expect(r.outputVat).toBe(0);
  });

  it('keeps the tax exempt sales out of the taxable base', () => {
    const exempt = new Set(['p1']);
    const r = vatReconciliation([order({ taxAmount: 0 })], [], period, {
      vatRatePercent: 14,
      taxExemptProductIds: exempt,
    });
    expect(r.taxableSales).toBe(0);
    expect(r.taxExemptSales).toBe(200);
  });
});

describe('the product profitability', () => {
  it('reports the margin of every item that sold', () => {
    const p = productProfitability([order()], resolvePeriod('all', NOW), [product()]);
    expect(p.rows.length).toBe(1);
    expect(p.rows[0].revenue).toBe(200);
    expect(p.rows[0].cost).toBe(120);
    expect(p.rows[0].grossProfit).toBe(80);
    expect(p.rows[0].marginPercent).toBe(40);
    expect(p.totalProfit).toBe(80);
  });

  it('a refund reverses the margin', () => {
    const p = productProfitability(
      [order(), order({ id: 'o2', status: 'refunded' })],
      resolvePeriod('all', NOW),
      [product()]
    );
    expect(p.totalProfit).toBe(0);
  });
});

describe('the dead stock', () => {
  it('finds the items that never sold', () => {
    const d = deadStock([product({ id: 'old', stock: 5, cost: 60 })], [], NOW);
    expect(d.items).toBe(1);
    expect(d.rows[0].severity).toBe('critical');
    expect(d.totalValue).toBe(300);
  });

  it('leaves the items that sold recently alone', () => {
    const d = deadStock([product({ id: 'p1', stock: 5 })], [order()], NOW);
    expect(d.items).toBe(0);
  });

  it('grades the items that are just starting to stall', () => {
    const old = new Date(NOW.getTime() - 40 * 24 * 3600 * 1000).toISOString();
    const d = deadStock([product({ id: 'p1', stock: 5 })], [order({ timestamp: old })], NOW, {
      noSalesDays: 30,
    });
    expect(d.rows[0].severity).toBe('watch');
  });
});

describe('the cash reconciliation', () => {
  it('compares the drawer against the sales', () => {
    const c = cashReconciliation([order()], [], 228);
    expect(c.expectedCash).toBe(228);
    expect(c.difference).toBe(0);
    expect(c.isBalanced).toBe(true);
  });

  it('reports a shortage in words', () => {
    const c = cashReconciliation([order()], [], 200);
    expect(c.difference).toBe(-28);
    expect(c.statusAr).toContain('نقص');
  });

  it('adds the opening float', () => {
    const c = cashReconciliation([order()], [{ cashierName: 'x', openingFloat: 100 }], 328);
    expect(c.expectedCash).toBe(328);
    expect(c.isBalanced).toBe(true);
  });

  it('splits the sales by payment method', () => {
    const c = cashReconciliation(
      [order({ paymentMethod: 'cash' }), order({ id: 'o2', paymentMethod: 'card' })],
      [],
      228
    );
    expect(c.byMethod.find((m) => m.method === 'card')!.amount).toBe(228);
  });
});

describe('the category performance', () => {
  it('shows the share of every category', () => {
    const c = categoryPerformance([order()], resolvePeriod('all', NOW), [product()]);
    expect(c.rows.length).toBe(1);
    expect(c.rows[0].shareOfSales).toBe(100);
    expect(c.totalProfit).toBe(80);
  });
});

describe('the daily trend', () => {
  it('returns one point per day', () => {
    const t = dailyTrend(
      [order({ id: 'a' }), order({ id: 'b', timestamp: '2026-03-14T10:00:00Z' })],
      resolvePeriod('all', NOW),
      [product()]
    );
    expect(t.length).toBe(2);
    expect(t[0].date).toBe('2026-03-14');
    expect(t[0].averageTicket).toBe(200);
  });
});

describe('the KPI summary', () => {
  it('adds the headline numbers up', () => {
    const k = kpiSummary([order()], resolvePeriod('all', NOW), [product()]);
    expect(k.orders).toBe(1);
    expect(k.grossRevenue).toBe(200);
    expect(k.taxes).toBe(28);
    expect(k.costOfGoods).toBe(120);
    expect(k.grossProfit).toBe(80);
    expect(k.averageTicket).toBe(200);
    expect(k.netItemsSold).toBe(2);
  });

  it('splits the payment methods with their share', () => {
    const k = kpiSummary([order()], resolvePeriod('all', NOW), [product()]);
    expect(k.byMethod[0].method).toBe('cash');
    expect(k.byMethod[0].share).toBe(100);
    expect(k.byMethod[0].labelAr).toBe('نقدي');
  });
});

describe('the reports bundle', () => {
  it('builds every report from one call', () => {
    const bundle = buildReportsBundle({
      orders: [order()],
      products: [product()],
      expenses: [],
      shifts: [],
      period: resolvePeriod('all', NOW),
      now: NOW,
      vatRatePercent: 14,
      countedCash: 228,
    });
    expect(bundle.kpi.orders).toBe(1);
    expect(bundle.inventory.totalCostValue).toBe(600);
    expect(bundle.vat.outputVat).toBe(28);
    expect(bundle.cash.isBalanced).toBe(true);
    expect(bundle.categories.rows.length).toBe(1);
    expect(bundle.trend.length).toBe(1);
    expect(bundle.profitability.totalProfit).toBe(80);
  });

  it('the totals inside the bundle agree with each other', () => {
    const bundle = buildReportsBundle({
      orders: [order()],
      products: [product()],
      period: resolvePeriod('all', NOW),
      now: NOW,
    });
    // the cost of goods in the KPI must be the cost in the profitability report
    expect(bundle.kpi.costOfGoods).toBe(bundle.profitability.totalCost);
  });
});
