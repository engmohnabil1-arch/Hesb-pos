/**
 * REPORTS ENGINE — the analytical layer.
 *
 * The POS could show sales totals, but it could not answer the questions an
 * owner actually asks at the end of the day:
 *
 *   - what is my stock really worth?
 *   - who owes me money, and for how long?
 *   - how much VAT do I owe the tax office?
 *   - what are my slow moving items doing to the cash?
 *   - does the cash in the drawer match what the system says?
 *
 * Every function here is PURE: it takes data and a period and returns rows.
 * Nothing is stored, nothing is mutated, and the same input always gives the
 * same output — which is what makes the results trustworthy enough to make a
 * decision on.
 *
 * ## Money
 *
 * Every amount is rounded to two decimals through `round2`. Floating point
 * drift is the classic way a report stops matching the till.
 */
import { round2 } from './accounting';

// ===========================================================================
// The shapes the engine reads
// ===========================================================================

export interface ReportProduct {
  id: string;
  sku?: string;
  nameAr: string;
  nameEg?: string;
  category: string;
  price: number;
  cost: number;
  stock: number;
  unit?: string;
  lowStockThreshold?: number;
  expiryDate?: string;
}

export interface ReportOrderItem {
  productId?: string;
  product?: { id?: string; nameAr?: string; category?: string; cost?: number; price?: number };
  quantity: number;
  notes?: string;
  unitPrice?: number;
  totalPrice?: number;
}

export type ReportPaymentMethod =
  | 'cash' | 'card' | 'wallet' | 'credit' | 'mixed' | 'delivery' | 'other' | string;

export interface ReportOrder {
  id: string;
  orderNumber?: string;
  timestamp: string;
  createdAtIso?: string;
  branch?: string;
  cashierName?: string;
  items: ReportOrderItem[];
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  total: number;
  paidAmount?: number;
  creditDueAmount?: number;
  splitCashAmount?: number;
  splitCardAmount?: number;
  paymentMethod: ReportPaymentMethod;
  status: 'completed' | 'refunded' | 'pending' | string;
  customerName?: string;
  customerPhone?: string;
}

export interface ReportExpense {
  id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  branch?: string;
  taxAmount?: number;
  paymentMethod?: string;
}

export interface ReportShift {
  id?: string;
  cashierName: string;
  branch?: string;
  openingFloat?: number;
  openedAt?: string;
  closedAt?: string;
  countedCash?: number;
  expectedCash?: number;
  zReportTotal?: number;
}

// ===========================================================================
// Period
// ===========================================================================

export type PeriodKey = 'today' | 'yesterday' | 'week' | 'month' | 'quarter' | 'year' | 'all';

export interface Period {
  key: PeriodKey;
  labelAr: string;
  from: Date | null;
  to: Date | null;
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** Resolve a period key into a concrete date range. */
export function resolvePeriod(key: PeriodKey, now: Date = new Date()): Period {
  const labels: Record<PeriodKey, string> = {
    today: 'اليوم',
    yesterday: 'الأمس',
    week: 'هذا الأسبوع',
    month: 'هذا الشهر',
    quarter: 'هذا الربع',
    year: 'هذه السنة',
    all: 'كل الفترات',
  };
  const to = now;
  switch (key) {
    case 'today': {
      const from = startOfDay(now);
      return { key, labelAr: labels[key], from, to };
    }
    case 'yesterday': {
      const d = new Date(now);
      d.setDate(d.getDate() - 1);
      return { key, labelAr: labels[key], from: startOfDay(d), to };
    }
    case 'week': {
      const d = new Date(now);
      const day = (d.getDay() + 1) % 7; // Saturday is the first day of the week
      d.setDate(d.getDate() - day);
      return { key, labelAr: labels[key], from: startOfDay(d), to };
    }
    case 'month': {
      const d = new Date(now.getFullYear(), now.getMonth(), 1);
      return { key, labelAr: labels[key], from: d, to };
    }
    case 'quarter': {
      const q = Math.floor(now.getMonth() / 3);
      const d = new Date(now.getFullYear(), q * 3, 1);
      return { key, labelAr: labels[key], from: d, to };
    }
    case 'year': {
      const d = new Date(now.getFullYear(), 0, 1);
      return { key, labelAr: labels[key], from: d, to };
    }
    default:
      return { key: 'all', labelAr: labels.all, from: null, to: null };
  }
}

/** The date an order belongs to. `createdAtIso` wins over `timestamp`. */
export function orderDate(order: ReportOrder): Date {
  return new Date(order.createdAtIso || order.timestamp);
}

export function isWithinPeriod(date: Date, period: Period): boolean {
  if (!period.from && !period.to) return true;
  const t = date.getTime();
  if (period.from && t < period.from.getTime()) return false;
  if (period.to && t > period.to.getTime()) return false;
  return true;
}

/** Orders inside the period, refunds excluded unless asked for. */
export function ordersInPeriod(
  orders: ReportOrder[],
  period: Period,
  includeRefunded = false
): ReportOrder[] {
  return orders.filter((o) => {
    if (!includeRefunded && o.status === 'refunded') return false;
    return isWithinPeriod(orderDate(o), period);
  });
}

/** A refunded order counts as negative money but is not a sale. */
function isRefund(o: ReportOrder): boolean {
  return o.status === 'refunded';
}

// ===========================================================================
// 1. Inventory valuation — what is the stock really worth?
// ===========================================================================

export interface InventoryValuationRow {
  category: string;
  items: number;
  units: number;
  costValue: number;
  retailValue: number;
  potentialMargin: number;
  marginPercent: number;
  lowStockItems: number;
  expiringSoon: number;
}

export interface InventoryValuation {
  rows: InventoryValuationRow[];
  totalItems: number;
  totalUnits: number;
  totalCostValue: number;
  totalRetailValue: number;
  totalMargin: number;
  totalMarginPercent: number;
  lowStockItems: number;
  expiringSoon: number;
  deadStockValue: number;
}

const EXPIRY_WINDOW_DAYS = 30;

/**
 * What the stock on the shelves is worth, by category.
 *
 * The cost value is the number that matters for the balance sheet. The
 * retail value is what it would bring in. The gap between them is the
 * margin the owner has locked up in the storeroom.
 */
export function inventoryValuation(
  products: ReportProduct[],
  now: Date = new Date()
): InventoryValuation {
  const byCategory = new Map<string, ReportProduct[]>();
  for (const p of products) {
    const list = byCategory.get(p.category) || [];
    list.push(p);
    byCategory.set(p.category, list);
  }

  const rows: InventoryValuationRow[] = [];
  let totalCostValue = 0;
  let totalRetailValue = 0;
  let totalUnits = 0;
  let totalItems = 0;
  let lowStockItems = 0;
  let expiringSoon = 0;

  for (const [category, list] of byCategory) {
    const units = list.reduce((n, p) => n + Number(p.stock || 0), 0);
    const costValue = round2(list.reduce((n, p) => n + Number(p.stock || 0) * Number(p.cost || 0), 0));
    const retailValue = round2(list.reduce((n, p) => n + Number(p.stock || 0) * Number(p.price || 0), 0));
    const margin = round2(retailValue - costValue);
    const low = list.filter((p) => Number(p.stock || 0) <= Number(p.lowStockThreshold || 0)).length;
    const expiring = list.filter((p) => {
      if (!p.expiryDate) return false;
      const d = new Date(p.expiryDate);
      if (Number.isNaN(d.getTime())) return false;
      const days = (d.getTime() - now.getTime()) / (24 * 60 * 60 * 1000);
      return days <= EXPIRY_WINDOW_DAYS;
    }).length;

    rows.push({
      category,
      items: list.length,
      units,
      costValue,
      retailValue,
      potentialMargin: margin,
      marginPercent: retailValue ? round2((margin / retailValue) * 100) : 0,
      lowStockItems: low,
      expiringSoon: expiring,
    });

    totalCostValue = round2(totalCostValue + costValue);
    totalRetailValue = round2(totalRetailValue + retailValue);
    totalUnits += units;
    totalItems += list.length;
    lowStockItems += low;
    expiringSoon += expiring;
  }

  rows.sort((a, b) => b.retailValue - a.retailValue);

  return {
    rows,
    totalItems,
    totalUnits,
    totalCostValue,
    totalRetailValue,
    totalMargin: round2(totalRetailValue - totalCostValue),
    totalMarginPercent: totalRetailValue
      ? round2(((totalRetailValue - totalCostValue) / totalRetailValue) * 100)
      : 0,
    lowStockItems,
    expiringSoon,
    deadStockValue: 0,
  };
}

// ===========================================================================
// 2. Aged receivables — who owes me, and for how long?
// ===========================================================================

export interface ReceivableBucket {
  party: string;
  phone: string;
  orderNumber: string;
  date: string;
  amount: number;
  daysOverdue: number;
  bucket: 'current' | 'd31to60' | 'd61to90' | 'over90';
  bucketLabelAr: string;
}

export interface AgedReceivables {
  rows: ReceivableBucket[];
  current: number;
  d31to60: number;
  d61to90: number;
  over90: number;
  total: number;
}

export const RECEIVABLE_BUCKET_LABELS: Record<ReceivableBucket['bucket'], string> = {
  current: 'غير مستحق',
  d31to60: '٣١ - ٦٠ يوم',
  d61to90: '٦١ - ٩٠ يوم',
  over90: 'أكثر من ٩٠ يوم',
};

/**
 * Every unpaid order, aged.
 *
 * This is the report that finds the money. An order that is 30 days old is
 * a conversation; an order that is 120 days old is a loss.
 */
export function agedReceivables(
  orders: ReportOrder[],
  asOf: Date = new Date()
): AgedReceivables {
  const rows: ReceivableBucket[] = [];

  for (const order of orders) {
    const due = Number(order.creditDueAmount || 0);
    if (!due || due <= 0) continue;
    if (order.status === 'refunded') continue;

    const date = orderDate(order);
    const days = Math.max(0, Math.floor((asOf.getTime() - date.getTime()) / (24 * 60 * 60 * 1000)));
    const bucket: ReceivableBucket['bucket'] =
      days <= 30 ? 'current' : days <= 60 ? 'd31to60' : days <= 90 ? 'd61to90' : 'over90';

    rows.push({
      party: order.customerName || order.customerPhone || 'عميل نقدي',
      phone: order.customerPhone || '',
      orderNumber: order.orderNumber || order.id,
      date: date.toISOString().slice(0, 10),
      amount: round2(due),
      daysOverdue: days,
      bucket,
      bucketLabelAr: RECEIVABLE_BUCKET_LABELS[bucket],
    });
  }

  rows.sort((a, b) => b.daysOverdue - a.daysOverdue);

  const sum = (b: ReceivableBucket['bucket']) =>
    round2(rows.filter((r) => r.bucket === b).reduce((n, r) => n + r.amount, 0));

  const current = sum('current');
  const d31to60 = sum('d31to60');
  const d61to90 = sum('d61to90');
  const over90 = sum('over90');

  return { rows, current, d31to60, d61to90, over90, total: round2(current + d31to60 + d61to90 + over90) };
}

// ===========================================================================
// 3. VAT reconciliation — what do I owe the tax office?
// ===========================================================================

export interface VatReconciliation {
  outputVat: number;
  inputVat: number;
  netPayable: number;
  taxableSales: number;
  taxExemptSales: number;
  effectiveRate: number;
  rows: Array<{
    rate: number;
    taxableBase: number;
    vat: number;
    labelAr: string;
  }>;
}

/**
 * Output VAT (what the shop collected) minus input VAT (what it paid) is
 * what the shop owes the tax office.
 *
 * The report also shows the EFFECTIVE rate, which is how a business finds
 * out that a chunk of its invoices are being written at the wrong rate.
 */
export function vatReconciliation(
  orders: ReportOrder[],
  expenses: ReportExpense[],
  period: Period,
  options: { vatRatePercent?: number; taxExemptProductIds?: Set<string> } = {}
): VatReconciliation {
  const rate = Number(options.vatRatePercent ?? 0);
  const exempt = options.taxExemptProductIds || new Set<string>();

  let taxableSales = 0;
  let taxExemptSales = 0;
  let outputVat = 0;

  for (const order of ordersInPeriod(orders, period, true)) {
    const sign = isRefund(order) ? -1 : 1;
    const allExempt = (order.items || []).every(
      (i) => i.productId && exempt.has(i.productId)
    );
    if (allExempt && (order.items || []).length > 0) {
      taxExemptSales = round2(taxExemptSales + sign * Number(order.subtotal || 0));
      continue;
    }
    taxableSales = round2(taxableSales + sign * Number(order.subtotal || 0));
    outputVat = round2(outputVat + sign * Number(order.taxAmount || 0));
  }

  let inputVat = 0;
  for (const e of expenses) {
    const d = new Date(e.date);
    if (Number.isNaN(d.getTime())) continue;
    if (!isWithinPeriod(d, period)) continue;
    inputVat = round2(inputVat + Number(e.taxAmount || 0));
  }

  const rows: VatReconciliation['rows'] = [];
  if (taxableSales) {
    rows.push({
      rate,
      taxableBase: taxableSales,
      vat: outputVat,
      labelAr: `مبيعات خاضعة ${rate}%`,
    });
  }
  if (taxExemptSales) {
    rows.push({
      rate: 0,
      taxableBase: taxExemptSales,
      vat: 0,
      labelAr: 'مبيعات معفاة',
    });
  }

  return {
    outputVat,
    inputVat,
    netPayable: round2(outputVat - inputVat),
    taxableSales,
    taxExemptSales,
    effectiveRate: taxableSales ? round2((outputVat / taxableSales) * 100) : 0,
    rows,
  };
}

// ===========================================================================
// 4. Product profitability — where does the money come from?
// ===========================================================================

export interface ProductProfitabilityRow {
  productId: string;
  nameAr: string;
  category: string;
  quantitySold: number;
  revenue: number;
  cost: number;
  grossProfit: number;
  marginPercent: number;
  orderCount: number;
}

export interface ProductProfitability {
  rows: ProductProfitabilityRow[];
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  totalMarginPercent: number;
}

export function productProfitability(
  orders: ReportOrder[],
  period: Period,
  products: ReportProduct[] = []
): ProductProfitability {
  const nameOf = new Map(products.map((p) => [p.id, p]));
  const acc = new Map<string, ProductProfitabilityRow>();

  for (const order of ordersInPeriod(orders, period, true)) {
    const sign = isRefund(order) ? -1 : 1;
    for (const item of order.items || []) {
      const pid = item.productId || item.product?.id;
      if (!pid) continue;
      const meta = nameOf.get(pid);
      const unitPrice = Number(item.unitPrice ?? item.product?.price ?? 0);
      const cost = Number(item.product?.cost ?? meta?.cost ?? 0);
      const revenue = round2(sign * unitPrice * Number(item.quantity || 0));
      const lineCost = round2(sign * cost * Number(item.quantity || 0));

      let row = acc.get(pid);
      if (!row) {
        row = {
          productId: pid,
          nameAr: item.product?.nameAr || meta?.nameAr || pid,
          category: item.product?.category || meta?.category || 'غير مصنّف',
          quantitySold: 0,
          revenue: 0,
          cost: 0,
          grossProfit: 0,
          marginPercent: 0,
          orderCount: 0,
        };
        acc.set(pid, row);
      }
      row.quantitySold += sign * Number(item.quantity || 0);
      row.revenue = round2(row.revenue + revenue);
      row.cost = round2(row.cost + lineCost);
      row.grossProfit = round2(row.revenue - row.cost);
      row.marginPercent = row.revenue ? round2((row.grossProfit / row.revenue) * 100) : 0;
      row.orderCount += 1;
    }
  }

  const rows = [...acc.values()].filter((r) => r.quantitySold !== 0);
  rows.sort((a, b) => b.grossProfit - a.grossProfit);

  const totalRevenue = round2(rows.reduce((n, r) => n + r.revenue, 0));
  const totalCost = round2(rows.reduce((n, r) => n + r.cost, 0));
  const totalProfit = round2(totalRevenue - totalCost);

  return {
    rows,
    totalRevenue,
    totalCost,
    totalProfit,
    totalMarginPercent: totalRevenue ? round2((totalProfit / totalRevenue) * 100) : 0,
  };
}

// ===========================================================================
// 5. Dead stock — the cash sitting on the shelf
// ===========================================================================

export interface DeadStockRow {
  productId: string;
  nameAr: string;
  category: string;
  stock: number;
  costValue: number;
  lastSoldAt: string | null;
  daysSinceLastSale: number | null;
  severity: 'critical' | 'warning' | 'watch';
  severityLabelAr: string;
}

export interface DeadStock {
  rows: DeadStockRow[];
  totalValue: number;
  items: number;
}

export const DEAD_STOCK_SEVERITY_LABELS = {
  critical: 'حرج — راكد جداً',
  warning: 'تحذير — بطيء',
  watch: 'مراقبة — بداية الركود',
} as const;

/**
 * Items that have not sold, with the cash they hold.
 *
 * `noSalesDays` is the window; the severity is how far past it the item is.
 */
export function deadStock(
  products: ReportProduct[],
  orders: ReportOrder[],
  now: Date = new Date(),
  options: { noSalesDays?: number } = {}
): DeadStock {
  const window = Number(options.noSalesDays ?? 30);
  const lastSale = new Map<string, number>();

  for (const order of orders) {
    if (order.status === 'refunded') continue;
    const t = orderDate(order).getTime();
    for (const item of order.items || []) {
      const pid = item.productId || item.product?.id;
      if (!pid) continue;
      lastSale.set(pid, Math.max(lastSale.get(pid) || 0, t));
    }
  }

  const rows: DeadStockRow[] = [];
  for (const p of products) {
    const stock = Number(p.stock || 0);
    if (stock <= 0) continue;
    const sold = lastSale.get(p.id);
    const days = sold ? Math.floor((now.getTime() - sold) / (24 * 60 * 60 * 1000)) : null;
    if (days !== null && days < window) continue;

    const severity: DeadStockRow['severity'] =
      days === null ? 'critical' : days >= window * 3 ? 'critical' : days >= window * 2 ? 'warning' : 'watch';

    rows.push({
      productId: p.id,
      nameAr: p.nameAr,
      category: p.category,
      stock,
      costValue: round2(stock * Number(p.cost || 0)),
      lastSoldAt: sold ? new Date(sold).toISOString().slice(0, 10) : null,
      daysSinceLastSale: days,
      severity,
      severityLabelAr: DEAD_STOCK_SEVERITY_LABELS[severity],
    });
  }

  rows.sort((a, b) => b.costValue - a.costValue);
  return {
    rows,
    totalValue: round2(rows.reduce((n, r) => n + r.costValue, 0)),
    items: rows.length,
  };
}

// ===========================================================================
// 6. Cash reconciliation — does the drawer match the system?
// ===========================================================================

export interface CashReconciliation {
  expectedCash: number;
  countedCash: number;
  difference: number;
  isBalanced: boolean;
  statusAr: string;
  byMethod: Array<{ method: string; labelAr: string; amount: number }>;
}

/**
 * What the drawer should hold against what was actually counted.
 *
 * A negative difference is money that vanished. The report says so in words
 * because that is the sentence an owner has to say out loud.
 */
export function cashReconciliation(
  orders: ReportOrder[],
  shifts: ReportShift[] = [],
  countedCash?: number
): CashReconciliation {
  let cashSales = 0;
  let cardSales = 0;
  let walletSales = 0;
  let creditSales = 0;

  for (const order of orders) {
    if (order.status === 'refunded') continue;
    const sign = 1;
    const total = Number(order.total || 0);
    if (order.paymentMethod === 'cash') cashSales = round2(cashSales + sign * total);
    else if (order.paymentMethod === 'card') cardSales = round2(cardSales + sign * total);
    else if (order.paymentMethod === 'wallet') walletSales = round2(walletSales + sign * total);
    else if (order.paymentMethod === 'credit') creditSales = round2(creditSales + sign * total);
  }

  const openingFloat = round2(shifts.reduce((n, s) => n + Number(s.openingFloat || 0), 0));
  const expectedCash = round2(cashSales + openingFloat);
  const counted = countedCash === undefined
    ? round2(shifts.reduce((n, s) => n + Number(s.countedCash || 0), 0))
    : round2(countedCash);
  const difference = round2(counted - expectedCash);

  return {
    expectedCash,
    countedCash: counted,
    difference,
    isBalanced: Math.abs(difference) < 0.01,
    statusAr:
      Math.abs(difference) < 0.01
        ? 'الصندوق مطابق'
        : difference < 0
          ? `نقص في الصندوق بـ ${Math.abs(difference).toFixed(2)}`
          : `زيادة في الصندوق بـ ${difference.toFixed(2)}`,
    byMethod: [
      { method: 'cash', labelAr: 'نقدي', amount: cashSales },
      { method: 'card', labelAr: 'شبكة', amount: cardSales },
      { method: 'wallet', labelAr: 'محفظة إلكترونية', amount: walletSales },
      { method: 'credit', labelAr: 'آجل', amount: creditSales },
    ],
  };
}

// ===========================================================================
// 7. Category performance — which part of the business pays
// ===========================================================================

export interface CategoryPerformanceRow {
  category: string;
  revenue: number;
  cost: number;
  grossProfit: number;
  marginPercent: number;
  quantitySold: number;
  shareOfSales: number;
}

export interface CategoryPerformance {
  rows: CategoryPerformanceRow[];
  totalRevenue: number;
  totalProfit: number;
}

export function categoryPerformance(
  orders: ReportOrder[],
  period: Period,
  products: ReportProduct[] = []
): CategoryPerformance {
  const meta = new Map(products.map((p) => [p.id, p]));
  const acc = new Map<string, { revenue: number; cost: number; quantity: number }>();

  for (const order of ordersInPeriod(orders, period, true)) {
    const sign = isRefund(order) ? -1 : 1;
    for (const item of order.items || []) {
      const pid = item.productId || item.product?.id;
      const category = item.product?.category || (pid ? meta.get(pid)?.category : '') || 'غير مصنّف';
      const unitPrice = Number(item.unitPrice ?? item.product?.price ?? 0);
      const cost = Number(item.product?.cost ?? (pid ? meta.get(pid)?.cost : 0) ?? 0);
      const cur = acc.get(category) || { revenue: 0, cost: 0, quantity: 0 };
      cur.revenue = round2(cur.revenue + sign * unitPrice * Number(item.quantity || 0));
      cur.cost = round2(cur.cost + sign * cost * Number(item.quantity || 0));
      cur.quantity += sign * Number(item.quantity || 0);
      acc.set(category, cur);
    }
  }

  const totalRevenue = round2([...acc.values()].reduce((n, c) => n + c.revenue, 0));
  const rows: CategoryPerformanceRow[] = [...acc.entries()].map(([category, c]) => {
    const profit = round2(c.revenue - c.cost);
    return {
      category,
      revenue: c.revenue,
      cost: c.cost,
      grossProfit: profit,
      marginPercent: c.revenue ? round2((profit / c.revenue) * 100) : 0,
      quantitySold: c.quantity,
      shareOfSales: totalRevenue ? round2((c.revenue / totalRevenue) * 100) : 0,
    };
  });
  rows.sort((a, b) => b.revenue - a.revenue);

  return {
    rows,
    totalRevenue,
    totalProfit: round2(rows.reduce((n, r) => n + r.grossProfit, 0)),
  };
}

// ===========================================================================
// 8. The daily trend — the shape of the business over time
// ===========================================================================

export interface DailyTrendPoint {
  date: string;
  labelAr: string;
  orders: number;
  revenue: number;
  profit: number;
  averageTicket: number;
}

export function dailyTrend(
  orders: ReportOrder[],
  period: Period,
  products: ReportProduct[] = []
): DailyTrendPoint[] {
  const meta = new Map(products.map((p) => [p.id, p]));
  const acc = new Map<string, { orders: number; revenue: number; cost: number }>();

  for (const order of ordersInPeriod(orders, period, true)) {
    const sign = isRefund(order) ? -1 : 1;
    const key = orderDate(order).toISOString().slice(0, 10);
    const cur = acc.get(key) || { orders: 0, revenue: 0, cost: 0 };
    cur.orders += 1;
    cur.revenue = round2(cur.revenue + sign * Number(order.subtotal || 0));
    for (const item of order.items || []) {
      const pid = item.productId || item.product?.id;
      const cost = Number(item.product?.cost ?? (pid ? meta.get(pid)?.cost : 0) ?? 0);
      cur.cost = round2(cur.cost + sign * cost * Number(item.quantity || 0));
    }
    acc.set(key, cur);
  }

  return [...acc.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, c]) => {
      const d = new Date(date);
      return {
        date,
        labelAr: d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }),
        orders: c.orders,
        revenue: c.revenue,
        profit: round2(c.revenue - c.cost),
        averageTicket: c.orders ? round2(c.revenue / c.orders) : 0,
      };
    });
}

// ===========================================================================
// 9. The headline numbers
// ===========================================================================

export interface KpiSummary {
  orders: number;
  grossRevenue: number;
  netRevenue: number;
  discounts: number;
  taxes: number;
  refunds: number;
  costOfGoods: number;
  grossProfit: number;
  grossMarginPercent: number;
  averageTicket: number;
  netItemsSold: number;
  byMethod: Array<{ method: string; labelAr: string; amount: number; share: number }>;
}

const METHOD_LABELS: Record<string, string> = {
  cash: 'نقدي',
  card: 'شبكة',
  wallet: 'محفظة إلكترونية',
  credit: 'آجل',
  mixed: 'مدفوع',
  delivery: 'توصيل',
  other: 'أخرى',
};

export function kpiSummary(
  orders: ReportOrder[],
  period: Period,
  products: ReportProduct[] = []
): KpiSummary {
  const meta = new Map(products.map((p) => [p.id, p]));
  const inPeriod = ordersInPeriod(orders, period, true);
  const sales = inPeriod.filter((o) => !isRefund(o));
  const refunds = inPeriod.filter((o) => isRefund(o));

  const grossRevenue = round2(sales.reduce((n, o) => n + Number(o.subtotal || 0), 0));
  const discounts = round2(sales.reduce((n, o) => n + Number(o.discountAmount || 0), 0));
  const taxes = round2(sales.reduce((n, o) => n + Number(o.taxAmount || 0), 0));
  const refundTotal = round2(refunds.reduce((n, o) => n + Number(o.total || 0), 0));

  let costOfGoods = 0;
  let netItemsSold = 0;
  for (const order of sales) {
    for (const item of order.items || []) {
      const pid = item.productId || item.product?.id;
      const cost = Number(item.product?.cost ?? (pid ? meta.get(pid)?.cost : 0) ?? 0);
      costOfGoods = round2(costOfGoods + cost * Number(item.quantity || 0));
      netItemsSold += Number(item.quantity || 0);
    }
  }
  for (const order of refunds) {
    for (const item of order.items || []) {
      const pid = item.productId || item.product?.id;
      const cost = Number(item.product?.cost ?? (pid ? meta.get(pid)?.cost : 0) ?? 0);
      costOfGoods = round2(costOfGoods - cost * Number(item.quantity || 0));
      netItemsSold -= Number(item.quantity || 0);
    }
  }

  const netRevenue = round2(grossRevenue - discounts - refundTotal);
  const grossProfit = round2(netRevenue - costOfGoods);

  const byMethodMap = new Map<string, number>();
  for (const o of sales) {
    byMethodMap.set(o.paymentMethod, round2((byMethodMap.get(o.paymentMethod) || 0) + Number(o.total || 0)));
  }
  const totalByMethod = round2([...byMethodMap.values()].reduce((n, v) => n + v, 0));
  const byMethod = [...byMethodMap.entries()]
    .map(([method, amount]) => ({
      method,
      labelAr: METHOD_LABELS[method] || method,
      amount,
      share: totalByMethod ? round2((amount / totalByMethod) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    orders: sales.length,
    grossRevenue,
    netRevenue,
    discounts,
    taxes,
    refunds: refundTotal,
    costOfGoods,
    grossProfit,
    grossMarginPercent: netRevenue ? round2((grossProfit / netRevenue) * 100) : 0,
    averageTicket: sales.length ? round2(grossRevenue / sales.length) : 0,
    netItemsSold,
    byMethod,
  };
}

// ===========================================================================
// 10. One call for the whole screen
// ===========================================================================

export interface ReportsBundle {
  period: Period;
  kpi: KpiSummary;
  inventory: InventoryValuation;
  receivables: AgedReceivables;
  vat: VatReconciliation;
  profitability: ProductProfitability;
  deadStock: DeadStock;
  cash: CashReconciliation;
  categories: CategoryPerformance;
  trend: DailyTrendPoint[];
}

/**
 * Every report for one period in a single call.
 *
 * The screen renders one bundle instead of firing ten separate queries, and
 * every number on it comes from the same data at the same moment — so the
 * totals always agree with each other.
 */
export function buildReportsBundle(input: {
  orders: ReportOrder[];
  products: ReportProduct[];
  expenses?: ReportExpense[];
  shifts?: ReportShift[];
  period: Period;
  now?: Date;
  vatRatePercent?: number;
  countedCash?: number;
}): ReportsBundle {
  const now = input.now || new Date();
  const period = input.period;
  const orders = input.orders;
  const products = input.products;
  const expenses = input.expenses || [];
  const shifts = input.shifts || [];

  const inPeriod = ordersInPeriod(orders, period, true);

  return {
    period,
    kpi: kpiSummary(orders, period, products),
    inventory: inventoryValuation(products, now),
    receivables: agedReceivables(inPeriod, now),
    vat: vatReconciliation(orders, expenses, period, {
      vatRatePercent: input.vatRatePercent ?? 0,
    }),
    profitability: productProfitability(orders, period, products),
    deadStock: deadStock(products, orders, now),
    cash: cashReconciliation(inPeriod, shifts, input.countedCash),
    categories: categoryPerformance(orders, period, products),
    trend: dailyTrend(orders, period, products),
  };
}
