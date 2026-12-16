import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  BarChart3,
  Layers,
  PieChart,
} from 'lucide-react';
import { Order, Expense, Product, Currency, Dialect } from '../types';
import { formatCurrency } from '../utils/formatters';
import {
  getOrderCOGS,
  getOrderNetRevenueExTaxAndDelivery,
  isOperatingExpense,
  resolveCanonicalExpenseDate,
  resolveCanonicalOrderDate,
} from '../utils/accountingEngine';
import { roundMoney } from '../utils/money';

interface ExecutiveFinancialChartsProps {
  orders: Order[];
  expenses: Expense[];
  products: Product[];
  currency: Currency;
  dialect: Dialect;
}

type TimeHorizon = 'today' | '7days' | '30days';
type ChartDisplayType = 'area_trend' | 'bar_compare' | 'margin_pnl';

interface TimePointData {
  label: string;
  shortLabel: string;
  revenue: number;
  cogs: number;
  expenses: number;
  totalCost: number;
  netProfit: number;
  ordersCount: number;
  marginPct: number;
}

export const ExecutiveFinancialCharts: React.FC<ExecutiveFinancialChartsProps> = ({
  orders,
  expenses,
  products,
  currency,
  dialect,
}) => {
  const [horizon, setHorizon] = useState<TimeHorizon>('7days');
  const [chartType, setChartType] = useState<ChartDisplayType>('area_trend');
  const [hoveredPointIndex, setHoveredPointIndex] = useState<number | null>(null);

  const getOrderHour = (ord: Order): number | null => {
    const ts = ord.timestamp || '';
    const matchH = ts.match(/(\d+):/);
    if (matchH) {
      let ordH = parseInt(matchH[1], 10);
      const isPM = ts.includes('م') || ts.includes('PM');
      const isAM = ts.includes('ص') || ts.includes('AM');
      if (isPM && ordH < 12) ordH += 12;
      if (isAM && ordH === 12) ordH = 0;
      return ordH;
    }
    const d = resolveCanonicalOrderDate(ord);
    return d ? d.getHours() : null;
  };

  // Aggregate time series strictly from real orders & operating expenses (ex-VAT revenue & exact COGS)
  const timeSeriesData: TimePointData[] = useMemo(() => {
    const now = new Date();
    const todayKey = now.toDateString();
    const completedOrders = orders.filter((o) => o.status === 'completed');
    const operatingExpenses = expenses.filter(isOperatingExpense);

    if (horizon === 'today') {
      const todayOrders = completedOrders.filter((ord) => {
        const d = resolveCanonicalOrderDate(ord);
        return d ? d.toDateString() === todayKey : false;
      });
      const todayExpensesTotal = operatingExpenses
        .filter((exp) => {
          const d = resolveCanonicalExpenseDate(exp);
          return d ? d.toDateString() === todayKey : false;
        })
        .reduce((sum, exp) => sum + exp.amount, 0);
      const totalTodayRev = todayOrders.reduce(
        (sum, o) => sum + getOrderNetRevenueExTaxAndDelivery(o),
        0
      );

      const blocks: TimePointData[] = [];
      for (let h = 8; h <= 22; h += 2) {
        const startH = h;
        const endH = h + 2;
        const startLabel = `${startH > 12 ? startH - 12 : startH}:00 ${startH >= 12 ? 'م' : 'ص'}`;
        const endLabel = `${endH > 12 ? endH - 12 : endH}:00 ${endH >= 12 ? 'م' : 'ص'}`;
        const displayLabel = `${startLabel} - ${endLabel}`;
        const shortLabel = `${startH > 12 ? startH - 12 : startH}${startH >= 12 ? 'م' : 'ص'}`;

        let blockRev = 0;
        let blockCogs = 0;
        let blockOrdersCount = 0;

        todayOrders.forEach((ord) => {
          const ordH = getOrderHour(ord);
          const matchesFirstBlock = ordH !== null && ordH < 8 && h === 8;
          if ((ordH !== null && ordH >= startH && ordH < endH) || matchesFirstBlock) {
            blockRev += getOrderNetRevenueExTaxAndDelivery(ord);
            blockOrdersCount += 1;
            blockCogs += getOrderCOGS(ord);
          }
        });

        const blockExp =
          totalTodayRev > 0
            ? (todayExpensesTotal * blockRev) / totalTodayRev
            : h === 8
            ? todayExpensesTotal
            : 0;
        const totalCost = blockCogs + blockExp;
        const netProfit = blockRev - totalCost;
        const marginPct = blockRev > 0 ? (netProfit / blockRev) * 100 : 0;

        blocks.push({
          label: displayLabel,
          shortLabel,
          revenue: roundMoney(blockRev),
          cogs: roundMoney(blockCogs),
          expenses: roundMoney(blockExp),
          totalCost: roundMoney(totalCost),
          netProfit: roundMoney(netProfit),
          ordersCount: blockOrdersCount,
          marginPct: Math.round(marginPct),
        });
      }
      return blocks;
    }

    if (horizon === '7days') {
      const days: TimePointData[] = [];
      const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        const dayKey = d.toDateString();
        const dayOfWeek = dayNames[d.getDay()];
        const dateStr = `${d.getDate()}/${d.getMonth() + 1}`;
        const isToday = i === 0;

        let dayRev = 0;
        let dayCogs = 0;
        let dayOrdersCount = 0;

        completedOrders.forEach((ord) => {
          const ordDate = resolveCanonicalOrderDate(ord);
          if (ordDate && ordDate.toDateString() === dayKey) {
            dayRev += getOrderNetRevenueExTaxAndDelivery(ord);
            dayOrdersCount += 1;
            dayCogs += getOrderCOGS(ord);
          }
        });

        const dayExp = operatingExpenses
          .filter((exp) => {
            const expDate = resolveCanonicalExpenseDate(exp);
            return expDate ? expDate.toDateString() === dayKey : false;
          })
          .reduce((sum, exp) => sum + exp.amount, 0);

        const totalCost = dayCogs + dayExp;
        const netProfit = dayRev - totalCost;
        const marginPct = dayRev > 0 ? (netProfit / dayRev) * 100 : 0;

        days.push({
          label: `${dayOfWeek} (${dateStr})${isToday ? ' - اليوم' : ''}`,
          shortLabel: isToday ? 'اليوم' : dayOfWeek,
          revenue: roundMoney(dayRev),
          cogs: roundMoney(dayCogs),
          expenses: roundMoney(dayExp),
          totalCost: roundMoney(totalCost),
          netProfit: roundMoney(netProfit),
          ordersCount: dayOrdersCount,
          marginPct: Math.round(marginPct),
        });
      }
      return days;
    }

    // 30 days (grouped by 5-day intervals = 6 buckets)
    const buckets: TimePointData[] = [];
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const dayMs = 24 * 60 * 60 * 1000;

    for (let b = 5; b >= 0; b--) {
      const bucketName =
        b === 0
          ? 'آخر 5 أيام'
          : b === 1
          ? 'من 6-10 أيام'
          : b === 2
          ? 'من 11-15 يوماً'
          : b === 3
          ? 'من 16-20 يوماً'
          : b === 4
          ? 'من 21-25 يوماً'
          : 'من 26-30 يوماً';

      const minDaysAgo = b * 5;
      const maxDaysAgo = minDaysAgo + 4;

      let bucketRev = 0;
      let bucketCogs = 0;
      let bucketOrdersCount = 0;
      let bucketExp = 0;

      completedOrders.forEach((ord) => {
        const ordDate = resolveCanonicalOrderDate(ord);
        if (!ordDate) return;
        const ordDayStart = new Date(
          ordDate.getFullYear(),
          ordDate.getMonth(),
          ordDate.getDate()
        ).getTime();
        const diffDays = Math.floor((todayStart - ordDayStart) / dayMs);
        if (diffDays >= minDaysAgo && diffDays <= maxDaysAgo) {
          bucketRev += getOrderNetRevenueExTaxAndDelivery(ord);
          bucketOrdersCount += 1;
          bucketCogs += getOrderCOGS(ord);
        }
      });

      operatingExpenses.forEach((exp) => {
        const expDate = resolveCanonicalExpenseDate(exp);
        if (!expDate) return;
        const expDayStart = new Date(
          expDate.getFullYear(),
          expDate.getMonth(),
          expDate.getDate()
        ).getTime();
        const diffDays = Math.floor((todayStart - expDayStart) / dayMs);
        if (diffDays >= minDaysAgo && diffDays <= maxDaysAgo) {
          bucketExp += exp.amount;
        }
      });

      const totalCost = bucketCogs + bucketExp;
      const netProfit = bucketRev - totalCost;
      const marginPct = bucketRev > 0 ? (netProfit / bucketRev) * 100 : 0;

      buckets.push({
        label: bucketName,
        shortLabel: b === 0 ? 'الحالية' : `فترة -${b}`,
        revenue: roundMoney(bucketRev),
        cogs: roundMoney(bucketCogs),
        expenses: roundMoney(bucketExp),
        totalCost: roundMoney(totalCost),
        netProfit: roundMoney(netProfit),
        ordersCount: bucketOrdersCount,
        marginPct: Math.round(marginPct),
      });
    }
    return buckets;
  }, [horizon, orders, expenses, products]);

  // Aggregate totals for the selected period
  const periodTotals = useMemo(() => {
    let rev = 0;
    let cogs = 0;
    let exp = 0;
    let profit = 0;
    let orders = 0;

    timeSeriesData.forEach((pt) => {
      rev += pt.revenue;
      cogs += pt.cogs;
      exp += pt.expenses;
      profit += pt.netProfit;
      orders += pt.ordersCount;
    });

    const marginPct = rev > 0 ? (profit / rev) * 100 : 0;
    const maxDay = [...timeSeriesData].sort((a, b) => b.revenue - a.revenue)[0];

    return {
      revenue: rev,
      cogs,
      expenses: exp,
      netProfit: profit,
      ordersCount: orders,
      marginPct,
      topPerformingPoint: maxDay,
    };
  }, [timeSeriesData]);

  // Calculate SVG scales
  const maxRevenueVal = Math.max(
    ...timeSeriesData.map((d) => Math.max(d.revenue, d.totalCost, 1000))
  );
  const chartHeight = 260;
  const chartWidth = 720;
  const paddingX = 45;
  const paddingY = 30;
  const usableWidth = chartWidth - paddingX * 2;
  const usableHeight = chartHeight - paddingY * 2;

  // Generate SVG points
  const points = useMemo(() => {
    const step =
      timeSeriesData.length > 1 ? usableWidth / (timeSeriesData.length - 1) : 0;

    return timeSeriesData.map((d, index) => {
      const x = paddingX + index * step;
      const revRatio = Math.min(1, Math.max(0, d.revenue / maxRevenueVal));
      const profitRatio = Math.min(
        1,
        Math.max(0, Math.max(0, d.netProfit) / maxRevenueVal)
      );
      const costRatio = Math.min(1, Math.max(0, d.totalCost / maxRevenueVal));

      const yRev = chartHeight - paddingY - revRatio * usableHeight;
      const yProfit = chartHeight - paddingY - profitRatio * usableHeight;
      const yCost = chartHeight - paddingY - costRatio * usableHeight;

      return {
        ...d,
        x,
        yRev,
        yProfit,
        yCost,
        index,
      };
    });
  }, [timeSeriesData, maxRevenueVal, usableWidth, usableHeight]);

  // Build SVG smooth path strings (Catmull-Rom or cubic bezier)
  const buildSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;

    let path = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i === 0 ? 0 : i - 1];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2 < pts.length ? i + 2 : i + 1];

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;

      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(
        1
      )} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return path;
  };

  const revLinePath = buildSmoothPath(points.map((p) => ({ x: p.x, y: p.yRev })));
  const profitLinePath = buildSmoothPath(
    points.map((p) => ({ x: p.x, y: p.yProfit }))
  );

  const revAreaPath =
    points.length > 0
      ? `${revLinePath} L ${points[points.length - 1].x} ${
          chartHeight - paddingY
        } L ${points[0].x} ${chartHeight - paddingY} Z`
      : '';

  const profitAreaPath =
    points.length > 0
      ? `${profitLinePath} L ${points[points.length - 1].x} ${
          chartHeight - paddingY
        } L ${points[0].x} ${chartHeight - paddingY} Z`
      : '';

  const activePoint =
    hoveredPointIndex !== null && points[hoveredPointIndex]
      ? points[hoveredPointIndex]
      : points[points.length - 1] || null;

  return (
    <div className="md3-card p-5 sm:p-6">
      {/* TOP HEADER: TITLE + HORIZON SELECTOR + VIEW TYPE TABS */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[var(--md-sys-color-outline-variant)]">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2 tracking-tight">
            <TrendingUp className="h-5 w-5 text-[var(--md-sys-color-primary)] shrink-0" />
            <span>منحنى المبيعات وصافي الأرباح وتحليل الدخل (P&amp;L)</span>
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">
            متابعة الإيرادات والمصروفات وهامش الربح الصافي عبر الفترات الزمنية
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Chart Display Mode Switcher */}
          <div className="md3-segmented">
            <button
              type="button"
              onClick={() => setChartType('area_trend')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                chartType === 'area_trend' ? 'is-active' : ''
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
              <span>منحنى التدفق</span>
            </button>

            <button
              type="button"
              onClick={() => setChartType('bar_compare')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                chartType === 'bar_compare' ? 'is-active' : ''
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
              <span>أعمدة المقارنة</span>
            </button>

            <button
              type="button"
              onClick={() => setChartType('margin_pnl')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                chartType === 'margin_pnl' ? 'is-active' : ''
              }`}
            >
              <PieChart className="h-3.5 w-3.5 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
              <span>شلال المكسب والهامش</span>
            </button>
          </div>

          {/* Time Horizon Filter */}
          <div className="md3-segmented">
            {[
              { id: 'today', label: 'ساعات اليوم' },
              { id: '7days', label: 'آخر 7 أيام' },
              { id: '30days', label: 'آخر 30 يوماً' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setHorizon(t.id as TimeHorizon);
                  setHoveredPointIndex(null);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  horizon === t.id ? 'is-active' : ''
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SUMMARY EXECUTIVE LEDGER STRIP (Unified M3 Tonal Hairline Cells) */}
      <div className="my-5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] overflow-hidden grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--md-sys-color-outline-variant)]">
        <div className="p-4 flex flex-col justify-between bg-[var(--md-sys-color-surface-container-lowest)]">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
            <span>مبيعات الفترة</span>
            <span className="text-[var(--md-sys-color-on-surface-variant)] font-mono text-[11px] tabular-nums">
              {periodTotals.ordersCount} طلب
            </span>
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono text-[var(--md-sys-color-on-surface)] tabular-nums mt-1.5">
            {formatCurrency(periodTotals.revenue, currency, dialect)}
          </div>
        </div>

        <div className="p-4 flex flex-col justify-between bg-[var(--md-sys-color-surface-container-lowest)]">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
            <span>صافي الربح الفعلي</span>
            <span className="text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-mono font-bold text-[11px] tabular-nums">
              +{periodTotals.marginPct.toFixed(1)}% هامش
            </span>
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] tabular-nums mt-1.5">
            {formatCurrency(periodTotals.netProfit, currency, dialect)}
          </div>
        </div>

        <div className="p-4 flex flex-col justify-between bg-[var(--md-sys-color-surface-container-lowest)]">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
            <span>إجمالي التكاليف (خامات + مصاريف)</span>
            <span className="text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-mono font-bold text-[11px] tabular-nums">
              {periodTotals.revenue > 0
                ? (((periodTotals.cogs + periodTotals.expenses) / periodTotals.revenue) * 100).toFixed(0)
                : '0'}
              %
            </span>
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] tabular-nums mt-1.5">
            {formatCurrency(periodTotals.cogs + periodTotals.expenses, currency, dialect)}
          </div>
        </div>

        <div className="p-4 flex flex-col justify-between bg-[var(--md-sys-color-surface-container-low)]">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
            <span>أعلى نقطة أداءً</span>
            <span className="text-[var(--md-sys-color-on-surface-variant)] font-mono text-[11px]">ذروة</span>
          </div>
          <div className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] truncate mt-1.5">
            {periodTotals.topPerformingPoint?.label || 'اليوم'}
          </div>
          <div className="text-xs font-mono text-[var(--md-sys-color-on-surface-variant)] tabular-nums mt-0.5">
            {formatCurrency(periodTotals.topPerformingPoint?.revenue || 0, currency, dialect)}
          </div>
        </div>
      </div>

      {/* =========================================================================
          VIEW 1: AREA & SPLINE FLOW TREND (Revenue vs Net Profit Curves)
         ========================================================================= */}
      {chartType === 'area_trend' && (
        <div className="relative pt-2">
          {/* Chart Legends */}
          <div className="flex flex-wrap items-center justify-end gap-5 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--md-sys-color-primary)]" />
              <span>إجمالي المبيعات</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--md-sys-color-primary)] dark:bg-[var(--md-sys-color-primary)]" />
              <span>صافي الربح</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--md-sys-color-error)] dark:bg-[var(--md-sys-color-error)]" />
              <span>التكاليف والمصاريف</span>
            </div>
          </div>

          {/* SVG Vector Canvas */}
          <div className="w-full overflow-x-auto no-scrollbar">
            <div className="min-w-[640px] relative">
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                className="w-full h-auto overflow-visible select-none"
              >
                <defs>
                  <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--md-sys-color-primary)" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="var(--md-sys-color-primary)" stopOpacity="0.0" />
                  </linearGradient>

                  <linearGradient id="profitGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--md-sys-color-primary)" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="var(--md-sys-color-primary)" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Horizontal Grid Lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = chartHeight - paddingY - ratio * usableHeight;
                  const labelVal = Math.round(ratio * maxRevenueVal);
                  return (
                    <g key={ratio}>
                      <line
                        x1={paddingX}
                        y1={y}
                        x2={chartWidth - paddingX}
                        y2={y}
                        stroke="var(--md-sys-color-outline-variant)"
                        strokeWidth="1"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={paddingX - 10}
                        y={y + 4}
                        textAnchor="end"
                        fill="var(--md-sys-color-on-surface-variant)"
                        fontSize="10"
                        fontFamily="'IBM Plex Mono', monospace"
                      >
                        {labelVal > 1000 ? `${(labelVal / 1000).toFixed(0)}k` : labelVal}
                      </text>
                    </g>
                  );
                })}

                <path d={revAreaPath} fill="url(#revGradient)" />
                <path d={profitAreaPath} fill="url(#profitGradient)" />

                <path
                  d={revLinePath}
                  fill="none"
                  stroke="var(--md-sys-color-primary)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />

                <path
                  d={profitLinePath}
                  fill="none"
                  stroke="var(--md-sys-color-primary)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />

                {/* Interactive Points / Hover Triggers */}
                {points.map((pt, idx) => {
                  const isHovered = hoveredPointIndex === idx;
                  return (
                    <g
                      key={pt.label}
                      onMouseEnter={() => setHoveredPointIndex(idx)}
                      onClick={() => setHoveredPointIndex(idx)}
                      className="cursor-pointer"
                    >
                      {isHovered && (
                        <line
                          x1={pt.x}
                          y1={paddingY}
                          x2={pt.x}
                          y2={chartHeight - paddingY}
                          stroke="var(--md-sys-color-outline)"
                          strokeWidth="1"
                          strokeDasharray="3 3"
                        />
                      )}

                      <circle
                        cx={pt.x}
                        cy={pt.yRev}
                        r={isHovered ? 5.5 : 3.5}
                        fill="var(--md-sys-color-surface-container-lowest)"
                        stroke="var(--md-sys-color-primary)"
                        strokeWidth={isHovered ? 2.5 : 2}
                      />

                      <circle
                        cx={pt.x}
                        cy={pt.yProfit}
                        r={isHovered ? 6 : 4}
                        fill="var(--md-sys-color-primary)"
                        stroke="var(--md-sys-color-surface-container-lowest)"
                        strokeWidth={isHovered ? 2.5 : 1.5}
                      />

                      <text
                        x={pt.x}
                        y={chartHeight - paddingY + 18}
                        textAnchor="middle"
                        fill={isHovered ? '#10B981' : 'var(--md-sys-color-on-surface-variant)'}
                        fontSize="11"
                        fontWeight={isHovered ? '700' : '500'}
                      >
                        {pt.shortLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 2: DUAL BARS COMPARISON (Sales vs Costs vs Net Profit)
         ========================================================================= */}
      {chartType === 'bar_compare' && (
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-end gap-5 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-2">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--md-sys-color-primary)]" />
              <span>المبيعات</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--md-sys-color-error)] dark:bg-[var(--md-sys-color-error)]" />
              <span>التكاليف والمصاريف</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--md-sys-color-primary)] dark:bg-[var(--md-sys-color-primary)]" />
              <span>المكسب الصافي</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {timeSeriesData.map((pt, idx) => {
              const maxValInBar = Math.max(pt.revenue, 1);
              const costPct = (pt.totalCost / maxValInBar) * 100;
              const profitPct = (Math.max(0, pt.netProfit) / maxValInBar) * 100;

              return (
                <button
                  key={pt.label}
                  type="button"
                  onClick={() => setHoveredPointIndex(idx)}
                  className={`md3-card-interactive w-full text-right p-4 transition-colors cursor-pointer ${
                    hoveredPointIndex === idx
                      ? '!border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/40 dark:bg-[var(--md-sys-color-primary)]/30'
                      : 'bg-[var(--md-sys-color-surface-container-low)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-[var(--md-sys-color-outline-variant)]">
                    <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">{pt.label}</span>
                    <span className="text-xs font-mono font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] tabular-nums">
                      +{pt.marginPct}% هامش
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-[var(--md-sys-color-on-surface-variant)] mb-1">
                        <span>المبيعات</span>
                        <span className="font-mono text-[var(--md-sys-color-on-surface)] font-bold tabular-nums">
                          {formatCurrency(pt.revenue, currency, dialect)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[var(--md-sys-color-surface-container-highest)] overflow-hidden">
                        <div className="h-full rounded-full bg-[var(--md-sys-color-primary)]" style={{ width: '100%' }} />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] text-[var(--md-sys-color-on-surface-variant)] mb-1">
                        <span>تكلفة وخامات ومصاريف</span>
                        <span className="font-mono text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-bold tabular-nums">
                          {formatCurrency(pt.totalCost, currency, dialect)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[var(--md-sys-color-surface-container-highest)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--md-sys-color-error)] dark:bg-[var(--md-sys-color-error)]"
                          style={{ width: `${Math.min(100, costPct)}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] mb-1">
                        <span>صافي الربح</span>
                        <span className="font-mono text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-extrabold tabular-nums">
                          {formatCurrency(pt.netProfit, currency, dialect)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[var(--md-sys-color-surface-container-highest)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--md-sys-color-primary)] dark:bg-[var(--md-sys-color-primary)]"
                          style={{ width: `${Math.min(100, profitPct)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 3: P&L WATERFALL & MARGIN BREAKDOWN
         ========================================================================= */}
      {chartType === 'margin_pnl' && (
        <div className="space-y-4 pt-2">
          <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-4">
            <h4 className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <Layers className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
              <span>توزيع المبيعات وقائمة الدخل التراكمية للفترة المحددة</span>
            </h4>

            {/* Stacked Waterfall Strip */}
            <div className="h-7 w-full rounded-xl overflow-hidden flex bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--md-sys-color-outline-variant)]">
              {periodTotals.revenue <= 0 ? (
                <div className="h-full w-full flex items-center justify-center text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                  لا توجد مبيعات مسجلة لهذه الفترة حتى الآن (0%)
                </div>
              ) : (
                <>
                  <div
                    className="h-full bg-[var(--md-sys-color-primary)] flex items-center justify-center text-[11px] font-bold text-white truncate px-1.5"
                    style={{ width: `${Math.max(0, periodTotals.marginPct)}%` }}
                    title={`صافي الربح: ${periodTotals.marginPct.toFixed(1)}%`}
                  >
                    ربح {Math.max(0, periodTotals.marginPct).toFixed(0)}%
                  </div>
                  <div
                    className="h-full bg-[var(--md-sys-color-error)] flex items-center justify-center text-[11px] font-bold text-white truncate px-1.5"
                    style={{
                      width: `${(periodTotals.cogs / periodTotals.revenue) * 100}%`,
                    }}
                    title="تكلفة البضاعة المباعة"
                  >
                    خامات {((periodTotals.cogs / periodTotals.revenue) * 100).toFixed(0)}%
                  </div>
                  <div
                    className="h-full bg-[var(--hesba-warn)] flex items-center justify-center text-[11px] font-bold text-[var(--md-sys-color-on-surface)] truncate px-1.5"
                    style={{
                      width: `${(periodTotals.expenses / periodTotals.revenue) * 100}%`,
                    }}
                    title="المصروفات التشغيلية"
                  >
                    مصاريف {((periodTotals.expenses / periodTotals.revenue) * 100).toFixed(0)}%
                  </div>
                </>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--md-sys-color-outline-variant)] text-xs overflow-hidden">
              <div className="flex items-center gap-2.5 p-3.5">
                <span className="h-3 w-3 rounded-sm bg-[var(--md-sys-color-primary)] dark:bg-[var(--md-sys-color-primary)] shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--md-sys-color-on-surface-variant)] text-[11px]">صافي الربح</div>
                  <div className="font-mono font-extrabold text-sm text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] tabular-nums mt-0.5">
                    {formatCurrency(periodTotals.netProfit, currency, dialect)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 p-3.5">
                <span className="h-3 w-3 rounded-sm bg-[var(--md-sys-color-error)] dark:bg-[var(--md-sys-color-error)] shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--md-sys-color-on-surface-variant)] text-[11px]">تكلفة البضاعة والخامات</div>
                  <div className="font-mono font-extrabold text-sm text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] tabular-nums mt-0.5">
                    {formatCurrency(periodTotals.cogs, currency, dialect)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 p-3.5">
                <span className="h-3 w-3 rounded-sm bg-[var(--hesba-warn)] dark:bg-[var(--hesba-warn)] shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--md-sys-color-on-surface-variant)] text-[11px]">مصروفات التشغيل والرواتب</div>
                  <div className="font-mono font-extrabold text-sm text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] tabular-nums mt-0.5">
                    {formatCurrency(periodTotals.expenses, currency, dialect)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DETAILED ACTIVE TOOLTIP CARD (When hovering over a point in the chart) */}
      {activePoint && (
        <div className="mt-5 pt-4 border-t border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center shrink-0">
              <BarChart3 className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
            </div>
            <div>
              <div className="font-extrabold text-[var(--md-sys-color-on-surface)] text-sm">{activePoint.label}</div>
              <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                تفاصيل النقطة المحددة ({activePoint.ordersCount} طلب مكتمل)
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-mono">
            <div className="text-right">
              <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] block font-sans">المبيعات</span>
              <span className="font-extrabold text-[var(--md-sys-color-on-surface)] text-sm tabular-nums">
                {formatCurrency(activePoint.revenue, currency, dialect)}
              </span>
            </div>

            <div className="text-right">
              <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] block font-sans">التكاليف</span>
              <span className="font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] text-sm tabular-nums">
                -{formatCurrency(activePoint.totalCost, currency, dialect)}
              </span>
            </div>

            <div className="text-right">
              <span className="text-[11px] text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] block font-sans font-semibold">صافي الربح</span>
              <span className="font-extrabold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] text-base tabular-nums">
                {formatCurrency(activePoint.netProfit, currency, dialect)}
              </span>
            </div>

            <div className="text-right">
              <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] block font-sans">هامش الربح</span>
              <span className="text-sm font-extrabold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-mono tabular-nums">
                {activePoint.marginPct}%
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
