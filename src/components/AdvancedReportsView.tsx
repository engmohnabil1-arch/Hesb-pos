import React, { useMemo, useState } from 'react';
import {
  buildReportsBundle,
  resolvePeriod,
  type PeriodKey,
  type ReportExpense,
  type ReportOrder,
  type ReportProduct,
  type ReportShift,
} from '../utils/reportsEngine';

interface Props {
  orders: ReportOrder[];
  products: ReportProduct[];
  expenses?: ReportExpense[];
  shifts?: ReportShift[];
  currency?: string;
}

type SectionKey =
  | 'overview'
  | 'inventory'
  | 'receivables'
  | 'vat'
  | 'profitability'
  | 'deadStock'
  | 'cash'
  | 'categories';

const SECTIONS: Array<{ id: SectionKey; label: string }> = [
  { id: 'overview', label: 'نظرة عامة' },
  { id: 'inventory', label: 'تقييم المخزون' },
  { id: 'receivables', label: 'أعمار الذمم' },
  { id: 'vat', label: 'مطابقة الضريبة' },
  { id: 'profitability', label: 'ربحية الأصناف' },
  { id: 'deadStock', label: 'الأصناف الراكدة' },
  { id: 'cash', label: 'مطابقة الصندوق' },
  { id: 'categories', label: 'أداء الفئات' },
];

const PERIODS: Array<{ id: PeriodKey; label: string }> = [
  { id: 'today', label: 'اليوم' },
  { id: 'yesterday', label: 'الأمس' },
  { id: 'week', label: 'هذا الأسبوع' },
  { id: 'month', label: 'هذا الشهر' },
  { id: 'quarter', label: 'هذا الربع' },
  { id: 'year', label: 'هذه السنة' },
  { id: 'all', label: 'كل الفترات' },
];

const money = (n: number, currency = 'ج.م') =>
  `${Number(n || 0).toLocaleString('ar-EG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`;

/**
 * The analytical reports screen.
 *
 * Every number here comes from one bundle that is built once per period, so
 * the totals on the screen always agree with each other. The engine behind
 * it is `src/utils/reportsEngine.ts`, which is pure and tested.
 */
export const AdvancedReportsView: React.FC<Props> = ({
  orders,
  products,
  expenses = [],
  shifts = [],
  currency = 'ج.م',
}) => {
  const [periodKey, setPeriodKey] = useState<PeriodKey>('month');
  const [section, setSection] = useState<SectionKey>('overview');

  const bundle = useMemo(
    () =>
      buildReportsBundle({
        orders,
        products,
        expenses,
        shifts,
        period: resolvePeriod(periodKey),
        vatRatePercent: 14,
      }),
    [orders, products, expenses, shifts, periodKey]
  );

  const { kpi, inventory, receivables, vat, profitability, deadStock, cash, categories, trend } =
    bundle;

  return (
    <div dir="rtl" className="space-y-5">
      {/* the controls */}
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="flex flex-wrap gap-1.5">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriodKey(p.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                periodKey === p.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-slate-500 font-mono">
          {bundle.period.labelAr}
        </span>
      </div>

      {/* the section tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSection(s.id)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              section === s.id
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {section === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="عدد الفواتير" value={String(kpi.orders)} />
            <Kpi label="صافي المبيعات" value={money(kpi.netRevenue, currency)} tone="good" />
            <Kpi label="مجمل الربح" value={money(kpi.grossProfit, currency)} tone="good" />
            <Kpi label="هامش الربح" value={`${kpi.grossMarginPercent}%`} tone="good" />
            <Kpi label="متوسط الفاتورة" value={money(kpi.averageTicket, currency)} />
            <Kpi label="الخصومات" value={money(kpi.discounts, currency)} tone="warn" />
            <Kpi label="المرتجعات" value={money(kpi.refunds, currency)} tone="warn" />
            <Kpi label="الضريبة المحصّلة" value={money(kpi.taxes, currency)} />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h4 className="text-sm font-bold text-slate-900 mb-3">التحصيل حسب طريقة الدفع</h4>
            <div className="space-y-2">
              {kpi.byMethod.map((m) => (
                <div key={m.method} className="flex items-center gap-3">
                  <span className="w-28 text-xs text-slate-600 shrink-0">{m.labelAr}</span>
                  <div className="flex-1 h-5 bg-slate-100 rounded-md overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-md"
                      style={{ width: `${Math.min(100, m.share)}%` }}
                    />
                  </div>
                  <span className="w-24 text-xs font-mono text-slate-700 text-left shrink-0">
                    {money(m.amount, currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {trend.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <h4 className="text-sm font-bold text-slate-900 mb-3">اتجاه المبيعات اليومي</h4>
              <div className="flex items-end gap-1.5 h-32">
                {trend.map((p) => {
                  const max = Math.max(...trend.map((x) => x.revenue), 1);
                  return (
                    <div key={p.date} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                      <div
                        className="w-full bg-emerald-500/80 rounded-t"
                        style={{ height: `${Math.max(3, (p.revenue / max) * 100)}%` }}
                        title={`${p.labelAr}: ${money(p.revenue, currency)}`}
                      />
                      <span className="text-[9px] text-slate-400 truncate w-full text-center">
                        {p.labelAr}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {section === 'inventory' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="عدد الأصناف" value={String(inventory.totalItems)} />
            <Kpi label="قيمة المخزون بالتكلفة" value={money(inventory.totalCostValue, currency)} />
            <Kpi label="قيمة المخزون بالبيع" value={money(inventory.totalRetailValue, currency)} />
            <Kpi
              label="الربح المحتمل في المخزون"
              value={money(inventory.totalMargin, currency)}
              tone="good"
            />
          </div>
          <Table
            head={['الفئة', 'أصناف', 'وحدات', 'قيمة التكلفة', 'قيمة البيع', 'الهامش', 'قارب على النفاد']}
            rows={inventory.rows.map((r) => [
              r.category,
              String(r.items),
              String(r.units),
              money(r.costValue, currency),
              money(r.retailValue, currency),
              `${r.marginPercent}%`,
              String(r.lowStockItems),
            ])}
          />
        </div>
      )}

      {section === 'receivables' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="غير مستحق" value={money(receivables.current, currency)} />
            <Kpi label="٣١ - ٦٠ يوم" value={money(receivables.d31to60, currency)} tone="warn" />
            <Kpi label="٦١ - ٩٠ يوم" value={money(receivables.d61to90, currency)} tone="warn" />
            <Kpi label="أكثر من ٩٠ يوم" value={money(receivables.over90, currency)} tone="bad" />
          </div>
          <Table
            head={['العميل', 'الفاتورة', 'التاريخ', 'المبلغ', 'أيام التأخير', 'الفئة']}
            rows={receivables.rows.map((r) => [
              r.party,
              r.orderNumber,
              r.date,
              money(r.amount, currency),
              String(r.daysOverdue),
              r.bucketLabelAr,
            ])}
            empty="لا يوجد مبيعات آجلة في هذه الفترة"
          />
        </div>
      )}

      {section === 'vat' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="ضريبة المخرجات" value={money(vat.outputVat, currency)} />
            <Kpi label="ضريبة المدخلات" value={money(vat.inputVat, currency)} />
            <Kpi
              label="صافي المستحق للهيئة"
              value={money(vat.netPayable, currency)}
              tone={vat.netPayable > 0 ? 'warn' : 'good'}
            />
            <Kpi label="النسبة الفعلية" value={`${vat.effectiveRate}%`} />
          </div>
          <Table
            head={['البيان', 'الأساس الخاضع', 'الضريبة']}
            rows={vat.rows.map((r) => [r.labelAr, money(r.taxableBase, currency), money(r.vat, currency)])}
          />
        </div>
      )}

      {section === 'profitability' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <Kpi label="إجمالي المبيعات" value={money(profitability.totalRevenue, currency)} />
            <Kpi label="تكلفة البضاعة" value={money(profitability.totalCost, currency)} />
            <Kpi label="مجمل الربح" value={money(profitability.totalProfit, currency)} tone="good" />
          </div>
          <Table
            head={['الصنف', 'الفئة', 'الكمية', 'المبيعات', 'التكلفة', 'الربح', 'الهامش']}
            rows={profitability.rows.slice(0, 60).map((r) => [
              r.nameAr,
              r.category,
              String(r.quantitySold),
              money(r.revenue, currency),
              money(r.cost, currency),
              money(r.grossProfit, currency),
              `${r.marginPercent}%`,
            ])}
            empty="لا مبيعات في هذه الفترة"
          />
        </div>
      )}

      {section === 'deadStock' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Kpi label="عدد الأصناف الراكدة" value={String(deadStock.items)} tone="warn" />
            <Kpi label="المخزون المحبوس فيها" value={money(deadStock.totalValue, currency)} tone="warn" />
          </div>
          <Table
            head={['الصنف', 'الفئة', 'الكمية', 'قيمة التكلفة', 'آخر بيع', 'الحالة']}
            rows={deadStock.rows.map((r) => [
              r.nameAr,
              r.category,
              String(r.stock),
              money(r.costValue, currency),
              r.lastSoldAt || 'لم يُبع أبداً',
              r.severityLabelAr,
            ])}
            empty="كل الأصناف تتحرك — لا يوجد راكد"
          />
        </div>
      )}

      {section === 'cash' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <Kpi label="المتوقع في الصندوق" value={money(cash.expectedCash, currency)} />
            <Kpi label="المحصّل فعلياً" value={money(cash.countedCash, currency)} />
            <Kpi
              label="الفرق"
              value={money(cash.difference, currency)}
              tone={cash.isBalanced ? 'good' : 'bad'}
            />
          </div>
          <div
            className={`rounded-xl border p-4 text-sm font-bold ${
              cash.isBalanced
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {cash.statusAr}
          </div>
          <Table
            head={['طريقة الدفع', 'المبلغ']}
            rows={cash.byMethod.map((m) => [m.labelAr, money(m.amount, currency)])}
          />
        </div>
      )}

      {section === 'categories' && (
        <Table
          head={['الفئة', 'المبيعات', 'التكلفة', 'الربح', 'الهامش', 'نسبة المبيعات', 'الكمية']}
          rows={categories.rows.map((r) => [
            r.category,
            money(r.revenue, currency),
            money(r.cost, currency),
            money(r.grossProfit, currency),
            `${r.marginPercent}%`,
            `${r.shareOfSales}%`,
            String(r.quantitySold),
          ])}
          empty="لا مبيعات في هذه الفترة"
        />
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */

const Kpi: React.FC<{
  label: string;
  value: string;
  tone?: 'good' | 'warn' | 'bad';
}> = ({ label, value, tone }) => {
  const toneClass =
    tone === 'good'
      ? 'text-emerald-700'
      : tone === 'warn'
      ? 'text-amber-600'
      : tone === 'bad'
      ? 'text-red-600'
      : 'text-slate-900';
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3.5">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className={`text-lg font-bold mt-1 font-mono ${toneClass}`}>{value}</div>
    </div>
  );
};

const Table: React.FC<{
  head: string[];
  rows: string[][];
  empty?: string;
}> = ({ head, rows, empty }) => (
  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-slate-50 text-slate-500">
            {head.map((h) => (
              <th key={h} className="text-right font-semibold px-3 py-2.5 whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={head.length} className="px-3 py-6 text-center text-slate-400">
                {empty || 'لا يوجد بيانات'}
              </td>
            </tr>
          ) : (
            rows.map((row, i) => (
              <tr key={i} className="border-t border-slate-100">
                {row.map((cell, j) => (
                  <td key={j} className="px-3 py-2 text-slate-700 whitespace-nowrap">
                    {cell}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </div>
);

export default AdvancedReportsView;
