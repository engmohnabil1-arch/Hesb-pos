import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, ReceiptText, ShoppingBag, TrendingUp } from 'lucide-react';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

/**
 * شاشة تقارير للعرض فقط.
 * SECURITY (audit T8): لا تجميع ولا حساب أي رقم هنا. كل القيم
 * (`kpis`, نقاط التشارت, صفوف الجدول) تأتي محسوبة من الأعلى كـ props.
 * التصدير زر عرض فقط — التنفيذ يبقى في `useReportsExport` الحالي عند الربط.
 */
export interface ReportKpis {
  totalSales: number;
  ordersCount: number;
  averageTicket: number;
  refundsCount?: number;
  refundsAmount?: number;
}

export interface ReportChartPoint {
  label: string;
  value: number;
  [key: string]: string | number;
}

export interface ReportTableRow {
  id: string;
  label: string;
  sales?: number;
  ordersCount?: number;
  amount?: number;
  [key: string]: string | number | undefined;
}

export interface ReportsPanelProps {
  kpis: ReportKpis;
  chartData?: ReportChartPoint[];
  chartKind?: 'bar' | 'line';
  chartDataKey?: string;
  chartDirection?: 'ltr' | 'rtl';
  tableRows?: ReportTableRow[];
  formatMoney?: (amount: number) => string;
  formatNumber?: (value: number) => string;
  periodStart?: string;
  periodEnd?: string;
  onPeriodChange?: (start: string, end: string) => void;
  onExport?: () => void;
  exportDisabled?: boolean;
  emptyTitle?: string;
  emptyHint?: string;
}

export const ReportsPanel: React.FC<ReportsPanelProps> = ({
  kpis,
  chartData = [],
  chartKind = 'bar',
  chartDataKey = 'value',
  chartDirection = 'ltr',
  tableRows = [],
  formatMoney,
  formatNumber,
  periodStart = '',
  periodEnd = '',
  onPeriodChange,
  onExport,
  exportDisabled,
  emptyTitle = 'لا توجد بيانات في هذه الفترة',
  emptyHint = 'جرّب توسيع الفترة الزمنية.',
}) => {
  const fmtMoney = (amount: number) =>
    formatMoney ? formatMoney(amount) : `${amount.toFixed(2)}`;
  const fmtNumber = (value: number) =>
    formatNumber ? formatNumber(value) : String(value);

  const hasData =
    chartData.length > 0 || tableRows.length > 0 || kpis.ordersCount > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="report-from">من تاريخ</Label>
          <Input
            id="report-from"
            type="date"
            value={periodStart}
            onChange={(e) => onPeriodChange?.(e.target.value, periodEnd)}
            className="h-11 w-44"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="report-to">إلى تاريخ</Label>
          <Input
            id="report-to"
            type="date"
            value={periodEnd}
            onChange={(e) => onPeriodChange?.(periodStart, e.target.value)}
            className="h-11 w-44"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          className="h-11"
          onClick={onExport}
          disabled={exportDisabled || !onExport}
        >
          <Download className="h-4 w-4" />
          تصدير
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold text-muted-foreground">
              إجمالي المبيعات
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold tabular-nums text-primary">
              {fmtMoney(kpis.totalSales)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold text-muted-foreground">
              عدد الطلبات
            </CardTitle>
            <ShoppingBag className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold tabular-nums">
              {fmtNumber(kpis.ordersCount)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold text-muted-foreground">
              متوسط الفاتورة
            </CardTitle>
            <ReceiptText className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-extrabold tabular-nums">
              {fmtMoney(kpis.averageTicket)}
            </p>
            {typeof kpis.refundsCount === 'number' ? (
              <p className="mt-1 text-xs text-muted-foreground">
                مرتجعات: {fmtNumber(kpis.refundsCount)}
                {typeof kpis.refundsAmount === 'number'
                  ? ` · ${fmtMoney(kpis.refundsAmount)}`
                  : ''}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {!hasData ? (
        <div className="rounded-xl border border-dashed bg-card p-10 text-center">
          <p className="text-lg font-bold">{emptyTitle}</p>
          <p className="mt-1 text-sm text-muted-foreground">{emptyHint}</p>
        </div>
      ) : (
        <>
          {chartData.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>المبيعات عبر الفترة</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  {chartKind === 'line' ? (
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" reversed={chartDirection === 'rtl'} />
                      <YAxis orientation={chartDirection === 'rtl' ? 'right' : 'left'} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey={chartDataKey}
                        stroke="var(--primary)"
                        strokeWidth={2}
                      />
                    </LineChart>
                  ) : (
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" reversed={chartDirection === 'rtl'} />
                      <YAxis orientation={chartDirection === 'rtl' ? 'right' : 'left'} />
                      <Tooltip />
                      <Bar
                        dataKey={chartDataKey}
                        fill="var(--primary)"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </CardContent>
            </Card>
          ) : null}

          {tableRows.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>التفاصيل</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto p-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50 text-start">
                      <th className="px-4 py-3 text-start font-semibold">البند</th>
                      <th className="px-4 py-3 text-start font-semibold">المبيعات</th>
                      <th className="px-4 py-3 text-start font-semibold">عدد الطلبات</th>
                      <th className="px-4 py-3 text-start font-semibold">المبلغ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tableRows.map((row) => (
                      <tr key={row.id} className="border-b last:border-0">
                        <td className="px-4 py-3 font-semibold">{row.label}</td>
                        <td className="px-4 py-3 text-end tabular-nums">
                          {typeof row.sales === 'number' ? fmtMoney(row.sales) : '—'}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {typeof row.ordersCount === 'number'
                            ? fmtNumber(row.ordersCount)
                            : '—'}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {typeof row.amount === 'number' ? (
                            <Badge variant="outline">{fmtMoney(row.amount)}</Badge>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
};
