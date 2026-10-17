import React, { useState, useEffect } from 'react';
import {
  Bike,
  DollarSign,
  TrendingUp,
  Percent,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  Search,
  Settings,
  Receipt,
  FileSpreadsheet,
  AlertCircle,
  Building2,
  ArrowUpRight,
  ShieldCheck,
  Check,
  RotateCcw,
} from 'lucide-react';
import { Order, Currency, Dialect, DeliveryAggregatorPlatform } from '../types';
import { DEFAULT_DELIVERY_AGGREGATORS } from '../utils/i18n';
import { formatCurrency } from '../utils/formatters';

interface AggregatorsManagementViewProps {
  orders: Order[];
  currency: Currency;
  dialect: Dialect;
}

interface PlatformSettlementRecord {
  id: string;
  platform: DeliveryAggregatorPlatform;
  amount: number;
  bankReference: string;
  settledAt: string;
  notes?: string;
}

export const AggregatorsManagementView: React.FC<AggregatorsManagementViewProps> = ({
  orders,
  currency,
  dialect,
}) => {
  const [selectedPlatformFilter, setSelectedPlatformFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [customCommissions, setCustomCommissions] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem('hisba_aggregator_commissions');
      if (saved) return JSON.parse(saved);
    } catch {}
    const init: Record<string, number> = {};
    DEFAULT_DELIVERY_AGGREGATORS.forEach((a) => {
      init[a.id] = a.defaultCommissionPercent;
    });
    return init;
  });

  const [settlements, setSettlements] = useState<PlatformSettlementRecord[]>(() => {
    try {
      const saved = localStorage.getItem('hisba_aggregator_settlements');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const [settleModalPlatform, setSettleModalPlatform] =
    useState<DeliveryAggregatorPlatform | null>(null);
  const [settleAmount, setSettleAmount] = useState<string>('');
  const [settleBankRef, setSettleBankRef] = useState<string>('');
  const [showConfigModal, setShowConfigModal] = useState<boolean>(false);
  const [savedFeedback, setSavedFeedback] = useState<string>('');

  // Save commissions to local storage
  const handleSaveCommission = (platformId: string, pct: number) => {
    const updated = { ...customCommissions, [platformId]: Math.max(0, Math.min(100, pct)) };
    setCustomCommissions(updated);
    try {
      localStorage.setItem('hisba_aggregator_commissions', JSON.stringify(updated));
    } catch {}
    setSavedFeedback('✓ تم حفظ نسبة العمولة بنجاح');
    setTimeout(() => setSavedFeedback(''), 2500);
  };

  // Filter only orders that belong to third-party aggregators
  const aggregatorOrders = orders.filter((o) => {
    if (o.orderType !== 'delivery') return false;
    if (!o.aggregatorPlatform || o.aggregatorPlatform === 'direct') return false;
    if (selectedPlatformFilter !== 'all' && o.aggregatorPlatform !== selectedPlatformFilter) {
      return false;
    }
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchNum = o.orderNumber.toLowerCase().includes(q);
      const matchRef = o.aggregatorOrderReference?.toLowerCase().includes(q);
      const matchCust = o.customerName?.toLowerCase().includes(q);
      return matchNum || matchRef || matchCust;
    }
    return true;
  });

  // Calculate platform totals
  const allPlatformOrders = orders.filter(
    (o) => o.orderType === 'delivery' && o.aggregatorPlatform && o.aggregatorPlatform !== 'direct'
  );

  const totalGrossSales = allPlatformOrders.reduce((sum, o) => sum + o.total, 0);

  const totalCommissionsDeducted = allPlatformOrders.reduce((sum, o) => {
    const commPct =
      customCommissions[o.aggregatorPlatform || ''] ??
      o.aggregatorCommissionPercent ??
      15;
    return sum + (o.total * commPct) / 100;
  }, 0);

  const totalNetDue = Math.max(0, totalGrossSales - totalCommissionsDeducted);

  const totalSettledInBank = settlements.reduce((sum, s) => sum + s.amount, 0);
  const pendingCollection = Math.max(0, totalNetDue - totalSettledInBank);

  // Group by platform
  const platformBreakdown = DEFAULT_DELIVERY_AGGREGATORS.filter((a) => a.id !== 'direct').map(
    (p) => {
      const pOrders = allPlatformOrders.filter((o) => o.aggregatorPlatform === p.id);
      const gross = pOrders.reduce((s, o) => s + o.total, 0);
      const commPct = customCommissions[p.id] ?? p.defaultCommissionPercent;
      const commAmt = (gross * commPct) / 100;
      const net = Math.max(0, gross - commAmt);
      const settled = settlements
        .filter((s) => s.platform === p.id)
        .reduce((sum, s) => sum + s.amount, 0);
      const pending = Math.max(0, net - settled);

      return {
        ...p,
        commissionPercent: commPct,
        ordersCount: pOrders.length,
        grossSales: gross,
        commissionAmount: commAmt,
        netDue: net,
        settledAmount: settled,
        pendingAmount: pending,
      };
    }
  );

  const handleRecordSettlement = () => {
    if (!settleModalPlatform) return;
    const amt = parseFloat(settleAmount) || 0;
    if (amt <= 0) return;

    const newRecord: PlatformSettlementRecord = {
      id: `set-${Date.now()}`,
      platform: settleModalPlatform,
      amount: amt,
      bankReference: settleBankRef.trim() || `TRX-${Math.floor(10000 + Math.random() * 90000)}`,
      settledAt: new Date().toISOString(),
    };

    const updated = [newRecord, ...settlements];
    setSettlements(updated);
    try {
      localStorage.setItem('hisba_aggregator_settlements', JSON.stringify(updated));
    } catch {}

    setSettleModalPlatform(null);
    setSettleAmount('');
    setSettleBankRef('');
    setSavedFeedback('✓ تم تسجيل استلام التحويل البنكي وتحديث الحساب بنجاح');
    setTimeout(() => setSavedFeedback(''), 3000);
  };

  const handleExportCsv = () => {
    try {
      const headers = [
        'رقم الفاتورة',
        'المنصة',
        'كود الأوردر بالمنصة',
        'التاريخ',
        'العميل',
        'الإجمالي',
        'نسبة العمولة %',
        'مبلغ العمولة',
        'صافي المطعم',
      ];
      const rows = aggregatorOrders.map((o) => {
        const commPct =
          customCommissions[o.aggregatorPlatform || ''] ??
          o.aggregatorCommissionPercent ??
          15;
        const commAmt = ((o.total * commPct) / 100).toFixed(2);
        const net = (o.total - (o.total * commPct) / 100).toFixed(2);
        return [
          o.orderNumber,
          o.aggregatorPlatform,
          o.aggregatorOrderReference || '',
          o.timestamp,
          o.customerName || '',
          o.total.toFixed(2),
          commPct,
          commAmt,
          net,
        ].join(',');
      });

      const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Hesba-Aggregators-Settlement-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (_e) {}
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl bg-gradient-to-r from-[#0F4C5C] to-[#159A9C] text-white shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center text-2xl shadow-inner">
            🛵
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black flex items-center gap-2">
              <span>إدارة منصات التوصيل والتسويات المالية</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black">
                جاهز • هنقرستيشن • طلبات
              </span>
            </h2>
            <p className="text-xs text-white/80 mt-0.5">
              متابعة مبيعات المنصات الخارجية، احتساب العمولات بدقة، ومطابقة التحويلات البنكية
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowConfigModal(true)}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
          >
            <Settings className="h-4 w-4" />
            <span>ضبط العمولات</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-md transition cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>تصدير إكسيل (CSV)</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold">إجمالي مبيعات المنصات</span>
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold">
              💰
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono tabular-nums">
            {formatCurrency(totalGrossSales, currency, 'egyptian')}
          </div>
          <div className="text-[11px] text-slate-500 font-bold mt-1">
            إجمالي {allPlatformOrders.length} أوردر عبر التطبيقات
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold">عمولات المنصات المستقطعة</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
              📉
            </div>
          </div>
          <div className="text-2xl font-black text-rose-600 font-mono tabular-nums">
            {formatCurrency(totalCommissionsDeducted, currency, 'egyptian')}
          </div>
          <div className="text-[11px] text-rose-500 font-bold mt-1">
            متوسط العمولة:{' '}
            {totalGrossSales > 0
              ? ((totalCommissionsDeducted / totalGrossSales) * 100).toFixed(1)
              : 0}
            %
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold">صافي أرباح المطعم المستحقة</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              ✓
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-600 font-mono tabular-nums">
            {formatCurrency(totalNetDue, currency, 'egyptian')}
          </div>
          <div className="text-[11px] text-emerald-600 font-bold mt-1">
            المستحق بعد خصم عمولات المنصات
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold">المبالغ المعلقة طرف المنصات</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
              ⏳
            </div>
          </div>
          <div className="text-2xl font-black text-amber-600 font-mono tabular-nums">
            {formatCurrency(pendingCollection, currency, 'egyptian')}
          </div>
          <div className="text-[11px] text-slate-500 font-bold mt-1">
            تم تحويل {formatCurrency(totalSettledInBank, currency, 'egyptian')} للبنك
          </div>
        </div>
      </div>

      {/* Platform Breakdown Matrix Table */}
      <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <span>مطابقة أداء المنصات وموقف التحصيل البنكي</span>
            </h3>
            <p className="text-xs text-slate-500">
              تفصيل مبيعات كل منصة، العمولة المستقطعة، والمبالغ الجاري تحصيلها
            </p>
          </div>
          {savedFeedback && (
            <span className="text-xs font-black text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              {savedFeedback}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-black border-y border-slate-200">
                <th className="py-3 px-3">المنصة</th>
                <th className="py-3 px-3 text-center">عدد الأوردرات</th>
                <th className="py-3 px-3">إجمالي المبيعات</th>
                <th className="py-3 px-3 text-center">نسبة العمولة</th>
                <th className="py-3 px-3">مبلغ العمولة</th>
                <th className="py-3 px-3">الصافي للمطعم</th>
                <th className="py-3 px-3">المعلق للتحصيل</th>
                <th className="py-3 px-3 text-center">إجراءات التحصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {platformBreakdown.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2 font-black text-slate-900">
                      <span className="text-lg">{row.icon}</span>
                      <span>{row.nameAr}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-center font-mono font-black text-slate-700">
                    {row.ordersCount}
                  </td>
                  <td className="py-3 px-3 font-mono font-black text-slate-900">
                    {formatCurrency(row.grossSales, currency, 'egyptian')}
                  </td>
                  <td className="py-3 px-3 text-center font-mono font-black text-amber-700">
                    <span className="px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200">
                      {row.commissionPercent}%
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono font-black text-rose-600">
                    {formatCurrency(row.commissionAmount, currency, 'egyptian')}
                  </td>
                  <td className="py-3 px-3 font-mono font-black text-emerald-600">
                    {formatCurrency(row.netDue, currency, 'egyptian')}
                  </td>
                  <td className="py-3 px-3 font-mono font-black text-amber-600">
                    {formatCurrency(row.pendingAmount, currency, 'egyptian')}
                  </td>
                  <td className="py-3 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setSettleModalPlatform(row.id);
                        setSettleAmount(row.pendingAmount > 0 ? String(row.pendingAmount) : '');
                      }}
                      className="px-3 py-1 rounded-xl bg-[#0F4C5C] hover:bg-[#159A9C] text-white font-black text-[11px] transition shadow-xs cursor-pointer"
                    >
                      تسجيل تحويل بنكي 💳
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Orders Filter & Ledger */}
      <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
            <span>سجل أوردرات المنصات الخارجية ({aggregatorOrders.length} طلب)</span>
          </h3>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {/* Filter by Platform */}
            <select
              value={selectedPlatformFilter}
              onChange={(e) => setSelectedPlatformFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-black text-slate-800 focus:outline-none focus:border-[#0F4C5C]"
            >
              <option value="all">جميع المنصات</option>
              {DEFAULT_DELIVERY_AGGREGATORS.filter((a) => a.id !== 'direct').map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameAr}
                </option>
              ))}
            </select>

            {/* Search */}
            <div className="relative flex-1 sm:w-56">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute right-3 top-2.5" />
              <input
                type="text"
                placeholder="بحث برقم البون أو المنصة..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pr-8 pl-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0F4C5C]"
              />
            </div>
          </div>
        </div>

        {aggregatorOrders.length === 0 ? (
          <div className="py-12 text-center text-slate-400 space-y-2">
            <div className="text-3xl">🛵</div>
            <p className="text-sm font-black text-slate-600">لا توجد أوردرات مسجلة لهذه المنصة حتى الآن</p>
            <p className="text-xs text-slate-400">
              عند اختيار (جاهز، هنقرستيشن، طلبات) من شاشة الكاشير سيتم رصدها وتسجيلها هنا فوراً
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-black border-y border-slate-200">
                  <th className="py-2.5 px-3">رقم الطلب</th>
                  <th className="py-2.5 px-3">المنصة</th>
                  <th className="py-2.5 px-3">كود المنصة</th>
                  <th className="py-2.5 px-3">التاريخ والوقت</th>
                  <th className="py-2.5 px-3">العميل / السائق</th>
                  <th className="py-2.5 px-3">الإجمالي</th>
                  <th className="py-2.5 px-3">العمولة</th>
                  <th className="py-2.5 px-3">صافي المطعم</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {aggregatorOrders.map((order) => {
                  const platConf = DEFAULT_DELIVERY_AGGREGATORS.find(
                    (a) => a.id === order.aggregatorPlatform
                  );
                  const commPct =
                    customCommissions[order.aggregatorPlatform || ''] ??
                    order.aggregatorCommissionPercent ??
                    15;
                  const commAmt = (order.total * commPct) / 100;
                  const net = Math.max(0, order.total - commAmt);

                  return (
                    <tr key={order.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-black text-slate-900">
                        {order.orderNumber}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                          <span>{platConf?.icon || '🛵'}</span>
                          <span>{platConf?.nameAr || order.aggregatorPlatform}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-black text-amber-700">
                        {order.aggregatorOrderReference || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]" dir="ltr">
                        {order.timestamp}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-700">
                        {order.customerName || 'عميل المنصة'}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-black text-slate-900">
                        {formatCurrency(order.total, currency, 'egyptian')}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-black text-rose-600">
                        -{formatCurrency(commAmt, currency, 'egyptian')}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-black text-emerald-600">
                        {formatCurrency(net, currency, 'egyptian')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Settle Modal: Record Received Bank Payout */}
      {settleModalPlatform && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
                <span>تسجيل استلام تحويل بنكي</span>
                <span className="text-xs px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                  {DEFAULT_DELIVERY_AGGREGATORS.find((a) => a.id === settleModalPlatform)?.nameAr}
                </span>
              </h4>
              <button
                type="button"
                onClick={() => setSettleModalPlatform(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  المبلغ المحوّل للبنك ({currency}):
                </label>
                <input
                  type="number"
                  dir="ltr"
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-xl border border-slate-300 p-2 font-mono font-black text-slate-900 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  رقم الإشعار / المرجع البنكي (Reference ID):
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={settleBankRef}
                  onChange={(e) => setSettleBankRef(e.target.value)}
                  placeholder="TRX-948210"
                  className="w-full rounded-xl border border-slate-300 p-2 font-mono font-bold text-slate-900 text-xs focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSettleModalPlatform(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleRecordSettlement}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md"
              >
                تأكيد وقيد التحويل ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Commission Configuration Modal */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
                <Settings className="h-4 w-4 text-[#0F4C5C]" />
                <span>ضبط نسب عمولات منصات التوصيل</span>
              </h4>
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600">
              حدد النسبة المئوية المقتطعة لكل منصة توصيل ليتم احتساب صافي أرباح المطعم في التقارير تلقائياً:
            </p>

            <div className="space-y-2.5 max-h-[60vh] overflow-y-auto">
              {DEFAULT_DELIVERY_AGGREGATORS.filter((a) => a.id !== 'direct').map((p) => {
                const currentVal = customCommissions[p.id] ?? p.defaultCommissionPercent;
                return (
                  <div
                    key={p.id}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl">{p.icon}</span>
                      <div>
                        <div className="font-black text-slate-900">{p.nameAr}</div>
                        <div className="text-[10px] text-slate-500 font-mono">{p.nameEn}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-700">نسبة العمولة:</span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        dir="ltr"
                        value={currentVal}
                        onChange={(e) =>
                          handleSaveCommission(p.id, parseFloat(e.target.value) || 0)
                        }
                        className="w-16 text-center font-mono font-black text-sm p-1.5 rounded-xl border border-slate-300 bg-white text-amber-700 focus:outline-none focus:border-[#0F4C5C]"
                      />
                      <span className="font-bold text-slate-600">%</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="px-5 py-2 rounded-xl bg-[#0F4C5C] hover:bg-[#159A9C] text-white text-xs font-black shadow-md cursor-pointer"
              >
                حفظ وإغلاق ✓
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
