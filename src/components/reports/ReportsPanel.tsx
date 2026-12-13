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
import { AlertTriangle, Download, Printer, ReceiptText, ShoppingBag, TrendingUp } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
/**
 * شاشة تقارير للعرض فقط.
 * SECURITY (audit T8 + UI-finalize): لا تجميع ولا حساب أي رقم هنا.
 * كل KPI وكل صفوف الجداول وكل أحدث الفواتير تأتي محسوبة من ReportsView
 * كـ props جاهزة للعرض. التصدير والطباعة وفحص الفاتورة وحذفها أزرار عرض
 * تستدعي نفس handlers الحاليين عند الربط — التنفيذ يبقى عند الأعلى.
 * الفلاتر (الفترة/القناة/طريقة الدفع/الفرع) قيم مختارة عند الأعلى تُمرَّر
 * للأسفل وتُعاد للأعلى عند التغيير؛ لا منطق مالي هنا.
 */
export interface ReportKpis {
  totalSales: number;
  ordersCount: number;
  averageTicket: number;
  refundsCount?: number;
  refundsAmount?: number;
  netSales?: number;
  cogs?: number;
  expenses?: number;
  operatingProfit?: number;
  taxCollected?: number;
  grossSales?: number;
  discounts?: number;
  deliveryFees?: number;
  growthPct?: number | null;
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
  note?: string;
  [key: string]: string | number | undefined;
}
export interface ReportTabItem {
  id: string;
  label: string;
  count?: number;
}
export interface ReportFilterOption {
  value: string;
  label: string;
}
export interface ReportInvoiceRow {
  id: string;
  orderNumber: string;
  timestamp: string;
  cashierName: string;
  channelLabel: string;
  paymentMethod: string;
  total: number;
  status: 'completed' | 'refunded' | 'pending';
  hasUnknownCost?: boolean;
}
export interface ReportsPanelProps {
  kpis: ReportKpis;
  unknownCostOrdersCount?: number;
  chartData?: ReportChartPoint[];
  chartKind?: 'bar' | 'line';
  chartDataKey?: string;
  chartDirection?: 'ltr' | 'rtl';
  tableRows?: ReportTableRow[];
  categoriesRows?: ReportTableRow[];
  paymentsRows?: ReportTableRow[];
  taxRows?: ReportTableRow[];
  productRows?: ReportTableRow[];
  slowProductRows?: ReportTableRow[];
  cashierRows?: ReportTableRow[];
  cancellationRows?: ReportTableRow[];
  discountRows?: ReportTableRow[];
  varianceRows?: ReportTableRow[];
  driverRows?: ReportTableRow[];
  zReportRows?: ReportTableRow[];
  auditRows?: ReportTableRow[];
  recentInvoices?: ReportInvoiceRow[];
  invoiceTotalCount?: number;
  canInspectInvoice?: boolean;
  canDeleteInvoice?: boolean;
  formatMoney?: (amount: number) => string;
  formatNumber?: (value: number) => string;
  periodStart?: string;
  periodEnd?: string;
  periodValue?: string;
  periodOptions?: ReportFilterOption[];
  onPeriodChange?: (start: string, end: string) => void;
  onPeriodSelect?: (value: string) => void;
  channelValue?: string;
  channelOptions?: ReportFilterOption[];
  onChannelChange?: (value: string) => void;
  paymentValue?: string;
  paymentOptions?: ReportFilterOption[];
  onPaymentChange?: (value: string) => void;
  branchValue?: string;
  branchOptions?: ReportFilterOption[];
  onBranchChange?: (value: string) => void;
  tabs?: ReportTabItem[];
  activeTab?: string;
  onTabChange?: (id: string) => void;
  onExport?: () => void;
  onPrint?: () => void;
  onInspectInvoice?: (id: string) => void;
  onDeleteInvoice?: (id: string) => void;
  exportDisabled?: boolean;
  emptyTitle?: string;
  emptyHint?: string;
  children?: React.ReactNode;
}
const DEFAULT_PERIODS: ReportFilterOption[] = [
  { value: 'today', label: 'اليوم' },
  { value: 'yesterday', label: 'الأمس' },
  { value: 'week', label: 'هذا الأسبوع' },
  { value: 'month', label: 'هذا الشهر' },
];
function SectionTable({
  title,
  caption,
  rows,
  fmtMoney,
  fmtNumber,
}: {
  title: string;
  caption?: string;
  rows: ReportTableRow[];
  fmtMoney: (amount: number) => string;
  fmtNumber: (value: number) => string;
}) {
  if (rows.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {caption ? (
          <p className="text-xs text-muted-foreground">{caption}</p>
        ) : null}
      </CardHeader>
      <CardContent className="overflow-x-auto p-0">
        <Table>
          {caption ? <TableCaption>{caption}</TableCaption> : null}
          <TableHeader>
            <TableRow>
              <TableHead>البند</TableHead>
              <TableHead className="text-end">المبيعات</TableHead>
              <TableHead className="text-end">عدد الطلبات</TableHead>
              <TableHead className="text-end">المبلغ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-semibold">{row.label}</TableCell>
                <TableCell className="text-end tabular-nums">
                  {typeof row.sales === 'number' ? fmtMoney(row.sales) : '—'}
                  {row.note ? (
                    <span className="block text-[11px] text-muted-foreground">
                      {row.note}
                    </span>
                  ) : null}
                </TableCell>
                <TableCell className="text-end tabular-nums">
                  {typeof row.ordersCount === 'number'
                    ? fmtNumber(row.ordersCount)
                    : '—'}
                </TableCell>
                <TableCell className="text-end tabular-nums">
                  {typeof row.amount === 'number' ? fmtMoney(row.amount) : '—'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
export const ReportsPanel: React.FC<ReportsPanelProps> = ({
  kpis,
  unknownCostOrdersCount = 0,
  chartData = [],
  chartKind = 'bar',
  chartDataKey = 'value',
  chartDirection = 'rtl',
  tableRows = [],
  categoriesRows = [],
  paymentsRows = [],
  taxRows = [],
  productRows = [],
  slowProductRows = [],
  cashierRows = [],
  cancellationRows = [],
  discountRows = [],
  varianceRows = [],
  driverRows = [],
  zReportRows = [],
  auditRows = [],
  recentInvoices = [],
  invoiceTotalCount,
  canInspectInvoice = false,
  canDeleteInvoice = false,
  formatMoney,
  formatNumber,
  periodStart = '',
  periodEnd = '',
  periodValue,
  periodOptions = DEFAULT_PERIODS,
  onPeriodChange,
  onPeriodSelect,
  channelValue,
  channelOptions,
  onChannelChange,
  paymentValue,
  paymentOptions,
  onPaymentChange,
  branchValue,
  branchOptions,
  onBranchChange,
  tabs = [],
  activeTab,
  onTabChange,
  onExport,
  onPrint,
  onInspectInvoice,
  onDeleteInvoice,
  exportDisabled,
  emptyTitle = 'لا توجد بيانات في هذه الفترة',
  emptyHint = 'جرّب توسيع الفترة أو تغيير الفلاتر.',
  children,
}) => {
  const fmtMoney = (amount: number) =>
    formatMoney ? formatMoney(amount) : `${amount.toFixed(2)}`;
  const fmtNumber = (value: number) =>
    formatNumber ? formatNumber(value) : String(value);
  const hasData =
    chartData.length > 0 ||
    tableRows.length > 0 ||
    categoriesRows.length > 0 ||
    kpis.ordersCount > 0 ||
    recentInvoices.length > 0;
  const showDateInputs = Boolean(onPeriodChange);
  const showFilters =
    Boolean(periodOptions?.length && onPeriodSelect) ||
    Boolean(channelOptions?.length && onChannelChange) ||
    Boolean(paymentOptions?.length && onPaymentChange) ||
    Boolean(branchOptions?.length && onBranchChange) ||
    showDateInputs;
  const currentTab = activeTab ?? tabs[0]?.id;
  const filterSelect = (
    label: string,
    value: string | undefined,
    options: ReportFilterOption[] | undefined,
    onChange: ((v: string) => void) | undefined,
  ) => {
    if (!value || !options?.length || !onChange) return null;
    return (
      <div className="space-y-1.5">
        <Label>{label}</Label>
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className="h-11 w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  };
  return (
    <div className="flex flex-col gap-4">
      {showFilters ? (
        <div className="flex flex-wrap items-end gap-3">
          {filterSelect('الفترة', periodValue, periodOptions, onPeriodSelect)}
          {filterSelect('قناة البيع', channelValue, channelOptions, onChannelChange)}
          {filterSelect('طريقة الدفع', paymentValue, paymentOptions, onPaymentChange)}
          {filterSelect('الفرع', branchValue, branchOptions, onBranchChange)}
          {showDateInputs ? (
            <>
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
            </>
          ) : null}
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={onExport}
            disabled={exportDisabled || !onExport}
          >
            <Download className="h-4 w-4" />
            تصدير Excel
          </Button>
          {onPrint ? (
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={onPrint}
            >
              <Printer className="h-4 w-4" />
              طباعة
            </Button>
          ) : null}
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold text-muted-foreground">
              إجمالي المبيعات
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-extrabold tabular-nums text-primary">
              {fmtMoney(kpis.totalSales)}
            </p>
            {typeof kpis.growthPct === 'number' ? (
              <p className="mt-1 text-xs text-muted-foreground">
                النمو مقابل أمس: {kpis.growthPct >= 0 ? '+' : ''}
                {kpis.growthPct.toFixed(1)}%
              </p>
            ) : null}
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
            <p className="text-2xl font-extrabold tabular-nums">
              {fmtNumber(kpis.ordersCount)}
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
          </CardContent>
        </Card>
        {typeof kpis.netSales === 'number' ? (
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold text-muted-foreground">
                صافي المبيعات
              </CardTitle>
              <ReceiptText className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-extrabold tabular-nums">
                {fmtMoney(kpis.netSales)}
              </p>
              {typeof kpis.operatingProfit === 'number' ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  صافي التشغيل: {fmtMoney(kpis.operatingProfit)}
                </p>
              ) : null}
            </CardContent>
          </Card>
        ) : null}
        {typeof kpis.taxCollected === 'number' ? (
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold text-muted-foreground">
                ضريبة محصلة
              </CardTitle>
              <ReceiptText className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-extrabold tabular-nums">
                {fmtMoney(kpis.taxCollected)}
              </p>
              {typeof kpis.expenses === 'number' ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  مصروفات: {fmtMoney(kpis.expenses)}
                </p>
              ) : null}
            </CardContent>
          </Card>
        ) : null}
      </div>
      {unknownCostOrdersCount > 0 ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-950 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <p className="leading-relaxed">
            <span className="font-bold">تنبيه دقة هامش الربح: </span>
            يوجد{' '}
            <span className="font-mono font-bold tabular-nums">
              {fmtNumber(unknownCostOrdersCount)}
            </span>{' '}
            فواتير مكتملة تحتوي على بنود خدمة أو أصناف بدون تكلفة مسجلة (تكلفة تقديرية/صفر)، لذا قد يظهر هامش التشغيل أعلى من الفعلي.
          </p>
        </div>
      ) : null}
      {tabs.length > 0 && onTabChange ? (
        <Tabs value={currentTab} onValueChange={onTabChange}>
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
            {tabs.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id} className="h-10">
                {tab.label}
                {typeof tab.count === 'number' ? ` (${fmtNumber(tab.count)})` : ''}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value={currentTab ?? ''} className="mt-4 space-y-4">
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
                            <XAxis
                              dataKey="label"
                              reversed={chartDirection === 'rtl'}
                            />
                            <YAxis
                              orientation={
                                chartDirection === 'rtl' ? 'right' : 'left'
                              }
                            />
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
                            <XAxis
                              dataKey="label"
                              reversed={chartDirection === 'rtl'}
                            />
                            <YAxis
                              orientation={
                                chartDirection === 'rtl' ? 'right' : 'left'
                              }
                            />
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
                <SectionTable
                  title="تفاصيل المبيعات"
                  rows={tableRows}
                  fmtMoney={fmtMoney}
                  fmtNumber={fmtNumber}
                />
                <SectionTable
                  title="أداء الأقسام"
                  rows={categoriesRows}
                  fmtMoney={fmtMoney}
                  fmtNumber={fmtNumber}
                />
                <SectionTable
                  title="التقرير الضريبي الرسمي"
                  rows={taxRows}
                  fmtMoney={fmtMoney}
                  fmtNumber={fmtNumber}
                />
                <SectionTable
                  title="طرق التحصيل والمدفوعات"
                  rows={paymentsRows}
                  fmtMoney={fmtMoney}
                  fmtNumber={fmtNumber}
                />
                <SectionTable
                  title="أعلى الأصناف ربحية"
                  rows={productRows}
                  fmtMoney={fmtMoney}
                  fmtNumber={fmtNumber}
                />
                <SectionTable
                  title="أصناف بطيئة الحركة"
                  rows={slowProductRows}
                  fmtMoney={fmtMoney}
                  fmtNumber={fmtNumber}
                />
                <SectionTable
                  title="أداء الكاشير"
                  rows={cashierRows}
                  fmtMoney={fmtMoney}
                  fmtNumber={fmtNumber}
                />
                <SectionTable
                  title="الملغيات والمرتجعات"
                  rows={cancellationRows}
                  fmtMoney={fmtMoney}
                  fmtNumber={fmtNumber}
                />
                <SectionTable
                  title="الخصومات"
                  rows={discountRows}
                  fmtMoney={fmtMoney}
                  fmtNumber={fmtNumber}
                />
                <SectionTable
                  title="انحراف المخزون والهالك والطيارين"
                  rows={varianceRows}
                  fmtMoney={fmtMoney}
                  fmtNumber={fmtNumber}
                />
                <SectionTable
                  title="تصفية الطيارين"
                  rows={driverRows}
                  fmtMoney={fmtMoney}
                  fmtNumber={fmtNumber}
                />
                <SectionTable
                  title="إغلاق الورديات"
                  rows={zReportRows}
                  fmtMoney={fmtMoney}
                  fmtNumber={fmtNumber}
                />
                <SectionTable
                  title="السجل الرقابي"
                  rows={auditRows}
                  fmtMoney={fmtMoney}
                  fmtNumber={fmtNumber}
                />
              </>
            )}
            {children}
            {recentInvoices.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle>
                    سجل الفواتير الصادرة
                    {typeof invoiceTotalCount === 'number'
                      ? ` (${fmtNumber(invoiceTotalCount)})`
                      : ''}
                  </CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>رقم الفاتورة</TableHead>
                        <TableHead>الوقت</TableHead>
                        <TableHead>الكاشير</TableHead>
                        <TableHead>القناة</TableHead>
                        <TableHead>طريقة الدفع</TableHead>
                        <TableHead className="text-end">الإجمالي</TableHead>
                        {canInspectInvoice || canDeleteInvoice ? (
                          <TableHead className="text-center">إجراء</TableHead>
                        ) : null}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentInvoices.map((inv) => (
                        <TableRow key={inv.id}>
                          <TableCell className="font-mono font-bold tabular-nums">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{inv.orderNumber}</span>
                              {inv.hasUnknownCost ? (
                                <span
                                  title="تحتوي على سطر خدمة أو صنف بتكلفة غير مسجلة"
                                  className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-sans font-semibold text-amber-800 dark:text-amber-300"
                                >
                                  <AlertTriangle className="h-3 w-3 shrink-0" />
                                  تكلفة تقديرية
                                </span>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground tabular-nums">
                            {inv.timestamp}
                          </TableCell>
                          <TableCell>{inv.cashierName}</TableCell>
                          <TableCell>{inv.channelLabel}</TableCell>
                          <TableCell className="font-mono text-muted-foreground">
                            {inv.paymentMethod}
                          </TableCell>
                          <TableCell className="text-end font-bold tabular-nums">
                            {fmtMoney(inv.total)}
                          </TableCell>
                          {canInspectInvoice || canDeleteInvoice ? (
                            <TableCell className="text-center">
                              <div className="inline-flex items-center gap-1.5">
                                {canInspectInvoice ? (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => onInspectInvoice?.(inv.id)}
                                  >
                                    فحص
                                  </Button>
                                ) : null}
                                {canDeleteInvoice ? (
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => onDeleteInvoice?.(inv.id)}
                                  >
                                    حذف
                                  </Button>
                                ) : null}
                              </div>
                            </TableCell>
                          ) : null}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            ) : null}
          </TabsContent>
        </Tabs>
      ) : (
        <div className="flex flex-col gap-4">
          {!hasData ? (
            <div className="rounded-xl border border-dashed bg-card p-10 text-center">
              <p className="text-lg font-bold">{emptyTitle}</p>
              <p className="mt-1 text-sm text-muted-foreground">{emptyHint}</p>
            </div>
          ) : null}
          {children}
        </div>
      )}
    </div>
  );
};
