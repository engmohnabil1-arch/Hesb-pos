import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChefHat,
  FileSpreadsheet,
  Package,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  AuditLogEntry,
  BOMRecipe,
  Currency,
  Dialect,
  Order,
  Product,
  ShiftZReport,
} from '../types';
import { formatCurrency } from '../utils/formatters';
import { downloadCsvFile } from '../utils/csv';
import {
  analyzeCashierAnomalies,
  analyzeRecipeProfitability,
  analyzeStockDepletionForecast,
} from '../utils/advancedAnalyticsEngine';
import {
  EmptyStateView,
  Md3DataTableShell,
  Md3KpiGrid,
  MetricCell,
  StatusIndicator,
} from './ui/SaasPrimitives';

interface AdvancedAnalyticsPanelProps {
  orders: Order[];
  products: Product[];
  recipes: BOMRecipe[];
  auditLogs: AuditLogEntry[];
  zReports: ShiftZReport[];
  branchId?: string;
  branchName?: string;
  currency: Currency;
  dialect: Dialect;
}

export const AdvancedAnalyticsPanel: React.FC<AdvancedAnalyticsPanelProps> = ({
  orders,
  products,
  recipes,
  auditLogs,
  zReports,
  branchId,
  branchName,
  currency,
  dialect,
}) => {
  const [subTab, setSubTab] = useState<'anomalies' | 'stock_forecast' | 'recipe_profit'>(
    'anomalies'
  );
  const [forecastWindowDays, setForecastWindowDays] = useState<7 | 14 | 30>(14);
  const [expandedRecipeId, setExpandedRecipeId] = useState<string | null>(null);

  const anomalyFindings = useMemo(
    () => analyzeCashierAnomalies({ orders, auditLogs, zReports, branchName }),
    [orders, auditLogs, zReports, branchName]
  );

  const depletionRows = useMemo(
    () =>
      analyzeStockDepletionForecast({
        products,
        orders,
        recipes,
        windowDays: forecastWindowDays,
        branchId,
        branchName,
      }),
    [products, orders, recipes, forecastWindowDays, branchId, branchName]
  );

  const recipeRows = useMemo(
    () =>
      analyzeRecipeProfitability({
        products,
        orders,
        recipes,
        branchId,
        branchName,
      }),
    [products, orders, recipes, branchId, branchName]
  );

  const highRiskCount = anomalyFindings.filter((f) => f.riskLevel === 'high_risk').length;
  const criticalDepletionCount = depletionRows.filter((r) => r.status === 'critical').length;
  const lowMarginRecipesCount = recipeRows.filter((r) => r.marginPct < 30).length;

  const handleExportCsv = () => {
    if (subTab === 'anomalies') {
      downloadCsvFile(
        `cashier_anomalies_${new Date().toISOString().slice(0, 10)}.csv`,
        [
          'الكاشير',
          'عدد الفواتير',
          'المبيعات',
          'المرتجعات',
          'نسبة المرتجع %',
          'فواتير الخصم',
          'عجز الورديات',
          'درجة المخاطرة',
          'الملاحظات',
        ],
        anomalyFindings.map((f) => [
          f.cashierName,
          f.ordersCount,
          f.totalSales,
          f.refundsCount,
          `${f.refundRatePct}%`,
          f.discountedOrdersCount,
          f.totalCashVariance,
          f.riskScore,
          f.flags.join(' | '),
        ])
      );
    } else if (subTab === 'stock_forecast') {
      downloadCsvFile(
        `stock_depletion_forecast_${forecastWindowDays}d.csv`,
        [
          'الكود',
          'الصنف',
          'الرصيد الحالي',
          'السحب اليومي',
          'أيام النفاد المتوقعة',
          'الكمية المقترح طلبها',
          'الحالة',
          'التوصية',
        ],
        depletionRows.map((r) => [
          r.sku,
          r.nameAr,
          `${r.currentStock} ${r.unit}`,
          r.dailyBurnRate,
          r.daysUntilStockout >= 999 ? 'غير محدد' : r.daysUntilStockout,
          r.suggestedReorderQty,
          r.status,
          r.recommendationAr,
        ])
      );
    } else {
      downloadCsvFile(
        `recipe_profitability_${new Date().toISOString().slice(0, 10)}.csv`,
        [
          'الصنف',
          'سعر البيع',
          'تكلفة الريسبي/الوحدة',
          'صافي ربح الوحدة',
          'نسبة تكلفة الغذاء %',
          'هامش الربح %',
          'الكمية المباعة',
          'إجمالي الربح المحقق',
          'التوصية',
        ],
        recipeRows.map((r) => [
          r.nameAr,
          r.sellingPrice,
          r.bomOrUnitCost,
          r.unitProfit,
          `${r.foodCostPct}%`,
          `${r.marginPct}%`,
          r.soldQty,
          r.totalProfit,
          r.recommendationAr,
        ])
      );
    }
  };

  return (
    <div className="space-y-5" dir="rtl">
      {/* KPI Summary Strip */}
      <Md3KpiGrid columnsClass="grid-cols-1 sm:grid-cols-3">
        <MetricCell
          label="مراقبة سلوك الكاشير"
          value={
            <span className="font-mono tabular-nums">
              {highRiskCount > 0 ? `${highRiskCount} تنبيه مرتفع` : 'لا توجد حالات شاذة'}
            </span>
          }
          footnote={`تم فحص ${anomalyFindings.length} كاشير / مستخدم`}
        />
        <MetricCell
          label="مخاطر نفاد المخزون القريبة"
          value={<span className="font-mono tabular-nums">{criticalDepletionCount} صنف حرج</span>}
          footnote={`بناءً على معدل الاستهلاك الفعلي + الريسبي خلال ${forecastWindowDays} يوم`}
        />
        <MetricCell
          label="تحليل هوامش الريسبي والتكلفة"
          value={<span className="font-mono tabular-nums">{recipeRows.length} صنف محلل</span>}
          footnote={
            lowMarginRecipesCount > 0
              ? `${lowMarginRecipesCount} صنف بهامش أقل من 30% يحتاج مراجعة`
              : 'كل الهوامش في النطاق الآمن'
          }
        />
      </Md3KpiGrid>

      {/* Sub-Tabs Toolbar */}
      <div className="md3-card p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="md3-segmented overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setSubTab('anomalies')}
            className={`px-3.5 py-2 text-xs ${subTab === 'anomalies' ? 'is-active' : ''}`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>كشف الأنماط الشاذة للكاشير</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('stock_forecast')}
            className={`px-3.5 py-2 text-xs ${subTab === 'stock_forecast' ? 'is-active' : ''}`}
          >
            <Package className="h-3.5 w-3.5" />
            <span>توقعات نفاد المخزون والاستهلاك</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('recipe_profit')}
            className={`px-3.5 py-2 text-xs ${subTab === 'recipe_profit' ? 'is-active' : ''}`}
          >
            <ChefHat className="h-3.5 w-3.5" />
            <span>ربحية الأصناف بالريسبي</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {subTab === 'stock_forecast' && (
            <div className="flex items-center gap-1 rounded-full bg-[var(--md-sys-color-surface-container)] p-0.5 text-[11px] font-bold">
              {([7, 14, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setForecastWindowDays(d)}
                  className={`px-2.5 py-1 rounded-full cursor-pointer transition-colors ${
                    forecastWindowDays === d
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)]'
                  }`}
                >
                  {d} يوم
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-3.5 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--md-sys-color-on-primary-container)]" />
            <span>تصدير CSV</span>
          </button>
        </div>
      </div>

      {/* TAB 1: CASHIER ANOMALIES */}
      {subTab === 'anomalies' && (
        <div className="md3-card p-5 space-y-4">
          {anomalyFindings.length === 0 ? (
            <EmptyStateView
              icon={<ShieldAlert className="h-5 w-5" />}
              title="لا توجد بيانات فواتير أو ورديات كافية للتحليل"
              description="تظهر مؤشرات مخاطر الكاشير والرقابة الذكية تلقائياً بمجرد تسجيل الفواتير وتقفيل الورديات."
            />
          ) : (
            <Md3DataTableShell
              title="مؤشر الانحراف السلوكي والمالي للكاشير"
              meta={`${anomalyFindings.length} كاشير`}
            >
              <table className="md3-table text-right">
                <thead>
                  <tr>
                    <th>الكاشير / الموظف</th>
                    <th>الفواتير / المبيعات</th>
                    <th>المرتجعات</th>
                    <th>الخصومات</th>
                    <th>عجز/زيادة الدرج</th>
                    <th>درجة المخاطرة</th>
                    <th>مؤشرات المراجعة</th>
                  </tr>
                </thead>
                <tbody>
                  {anomalyFindings.map((row) => (
                    <tr key={row.cashierName}>
                      <td className="font-bold">{row.cashierName}</td>
                      <td className="font-mono tabular-nums text-xs">
                        {row.ordersCount} فاتورة · {formatCurrency(row.totalSales, currency, dialect)}
                      </td>
                      <td className="font-mono tabular-nums text-xs">
                        {row.refundsCount} ({row.refundRatePct}%)
                      </td>
                      <td className="font-mono tabular-nums text-xs">
                        {row.discountedOrdersCount} ({row.discountRatePct}%)
                      </td>
                      <td
                        className={`font-mono font-bold tabular-nums text-xs ${
                          row.totalCashVariance < -10
                            ? 'text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]'
                            : 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'
                        }`}
                      >
                        {formatCurrency(row.totalCashVariance, currency, dialect)}
                      </td>
                      <td>
                        <StatusIndicator
                          tone={
                            row.riskLevel === 'high_risk'
                              ? 'danger'
                              : row.riskLevel === 'watch'
                              ? 'warning'
                              : 'success'
                          }
                          label={`${row.riskScore}/100 (${
                            row.riskLevel === 'high_risk'
                              ? 'مخاطرة عالية'
                              : row.riskLevel === 'watch'
                              ? 'تحت المراقبة'
                              : 'طبيعي'
                          })`}
                        />
                      </td>
                      <td className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] max-w-xs">
                        {row.flags.map((fl, i) => (
                          <div key={i} className="flex items-start gap-1">
                            {row.riskLevel !== 'normal' && (
                              <AlertTriangle className="h-3 w-3 text-[var(--hesba-warn)] shrink-0 mt-0.5" />
                            )}
                            <span>{fl}</span>
                          </div>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Md3DataTableShell>
          )}
        </div>
      )}

      {/* TAB 2: STOCK DEPLETION FORECAST */}
      {subTab === 'stock_forecast' && (
        <div className="md3-card p-5 space-y-4">
          {depletionRows.length === 0 ? (
            <EmptyStateView
              icon={<Package className="h-5 w-5" />}
              title="لا توجد أصناف مخزنية مسجلة"
              description="أضف أصناف المخزون لتتبع معدل استهلاكها وتاريخ النفاد المتوقع."
            />
          ) : (
            <Md3DataTableShell
              title={`توقعات نفاد المخزون حسب معدل السحب (${forecastWindowDays} يوم)`}
              meta={`${criticalDepletionCount} صنف حرج`}
            >
              <table className="md3-table text-right">
                <thead>
                  <tr>
                    <th>الصنف</th>
                    <th>الرصيد الحالي</th>
                    <th>السحب اليومي</th>
                    <th>النفاد المتوقع</th>
                    <th>الكمية المقترح طلبها</th>
                    <th>الصلاحية</th>
                    <th>الحالة والتوصية</th>
                  </tr>
                </thead>
                <tbody>
                  {depletionRows.slice(0, 60).map((row) => (
                    <tr key={row.productId}>
                      <td className="font-bold">
                        <div>{row.nameAr}</div>
                        <div className="text-[10px] font-mono text-[var(--md-sys-color-on-surface-variant)]">
                          {row.sku}
                        </div>
                      </td>
                      <td className="font-mono font-bold tabular-nums">
                        {row.currentStock} {row.unit}
                      </td>
                      <td className="font-mono tabular-nums text-xs">
                        {row.dailyBurnRate} {row.unit}/يوم
                        {row.bomIngredientConsumed > 0 && (
                          <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
                            منها {row.bomIngredientConsumed} بالريسبي
                          </div>
                        )}
                      </td>
                      <td className="font-mono font-bold tabular-nums">
                        {row.daysUntilStockout >= 999
                          ? 'غير محدد'
                          : `${row.daysUntilStockout} يوم`}
                      </td>
                      <td className="font-mono font-extrabold text-[var(--md-sys-color-primary)] tabular-nums">
                        {row.suggestedReorderQty > 0
                          ? `+${row.suggestedReorderQty} ${row.unit}`
                          : '—'}
                      </td>
                      <td className="font-mono text-[11px] tabular-nums">
                        {row.soonestExpiryDate
                          ? `${row.soonestExpiryDate} (${row.daysToExpiry}ي)`
                          : '—'}
                      </td>
                      <td className="max-w-xs space-y-1">
                        <StatusIndicator
                          tone={
                            row.status === 'critical'
                              ? 'danger'
                              : row.status === 'warning'
                              ? 'warning'
                              : row.status === 'stagnant'
                              ? 'info'
                              : 'success'
                          }
                          label={
                            row.status === 'critical'
                              ? 'حرج'
                              : row.status === 'warning'
                              ? 'تنبيه'
                              : row.status === 'stagnant'
                              ? 'راكد'
                              : 'آمن'
                          }
                        />
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                          {row.recommendationAr}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Md3DataTableShell>
          )}
        </div>
      )}

      {/* TAB 3: RECIPE & UNIT PROFITABILITY */}
      {subTab === 'recipe_profit' && (
        <div className="md3-card p-5 space-y-4">
          {recipeRows.length === 0 ? (
            <EmptyStateView
              icon={<TrendingUp className="h-5 w-5" />}
              title="لا توجد أصناف أو ريسبي للتحليل"
              description="أضف أسعار وتكاليف الأصناف ومكونات الريسبي لمتابعة الربحية الصافية لكل وحدة."
            />
          ) : (
            <Md3DataTableShell
              title="تحليل ربحية كل صنف وتكلفة الريسبي (BOM Unit Economics)"
              meta={`${recipeRows.filter((r) => r.hasBomRecipe).length} صنف بريسبي مفصل`}
            >
              <table className="md3-table text-right">
                <thead>
                  <tr>
                    <th>الصنف</th>
                    <th>سعر البيع</th>
                    <th>تكلفة الريسبي</th>
                    <th>صافي ربح الوحدة</th>
                    <th>Food Cost %</th>
                    <th>هامش الربح %</th>
                    <th>إجمالي الربح المحقق</th>
                    <th>توصية التسعير</th>
                  </tr>
                </thead>
                <tbody>
                  {recipeRows.slice(0, 60).map((row) => {
                    const isExpanded = expandedRecipeId === row.productId;
                    return (
                      <React.Fragment key={row.productId}>
                        <tr
                          onClick={() =>
                            row.ingredientBreakdown.length > 0 &&
                            setExpandedRecipeId(isExpanded ? null : row.productId)
                          }
                          className={row.ingredientBreakdown.length > 0 ? 'cursor-pointer' : ''}
                        >
                          <td className="font-bold">
                            <div className="flex items-center gap-1.5">
                              <span>{row.nameAr}</span>
                              {row.hasBomRecipe && (
                                <span className="px-2 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/50 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] text-[10px]">
                                  BOM
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="font-mono tabular-nums">
                            {formatCurrency(row.sellingPrice, currency, dialect)}
                          </td>
                          <td className="font-mono tabular-nums text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">
                            {formatCurrency(row.bomOrUnitCost, currency, dialect)}
                          </td>
                          <td className="font-mono font-bold tabular-nums text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                            {formatCurrency(row.unitProfit, currency, dialect)}
                          </td>
                          <td className="font-mono tabular-nums font-bold">
                            {row.foodCostPct}%
                          </td>
                          <td>
                            <StatusIndicator
                              tone={
                                row.marginPct < 25
                                  ? 'danger'
                                  : row.marginPct < 40
                                  ? 'warning'
                                  : 'success'
                              }
                              label={`${row.marginPct}%`}
                            />
                          </td>
                          <td className="font-mono font-extrabold tabular-nums">
                            {formatCurrency(row.totalProfit, currency, dialect)}
                            <span className="block text-[10px] font-normal text-[var(--md-sys-color-on-surface-variant)]">
                              ({row.soldQty} مباع)
                            </span>
                          </td>
                          <td className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] max-w-xs">
                            {row.recommendationAr}
                          </td>
                        </tr>
                        {isExpanded && row.ingredientBreakdown.length > 0 && (
                          <tr>
                            <td colSpan={8} className="bg-[var(--md-sys-color-surface-container-low)] p-3">
                              <div className="text-[11px] font-bold mb-1.5">
                                تفاصيل تكلفة مكونات الريسبي ({row.nameAr}):
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                {row.ingredientBreakdown.map((ing, i) => (
                                  <div
                                    key={i}
                                    className="rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] p-2 flex items-center justify-between text-[11px]"
                                  >
                                    <span className="font-semibold">
                                      {ing.ingredientName} ({ing.quantityPerUnit}×)
                                    </span>
                                    <span className="font-mono font-bold">
                                      {formatCurrency(ing.lineCost, currency, dialect)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </Md3DataTableShell>
          )}
        </div>
      )}
    </div>
  );
};
