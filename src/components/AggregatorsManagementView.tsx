import React, { useState } from 'react';
import {
  Bike,
  DollarSign,
  Percent,
  CheckCircle2,
  Clock,
  Download,
  Search,
  Settings,
  Check,
  CreditCard,
} from 'lucide-react';
import { Order, Currency, DeliveryAggregatorPlatform, BusinessActivityMode } from '../types';
import { DEFAULT_DELIVERY_AGGREGATORS } from '../utils/i18n';
import { formatCurrency } from '../utils/formatters';
import { getEffectiveOrderTotal, isOrderCountableSale } from '../utils/accountingEngine';
import { roundMoney, subtractMoney, sumMoney } from '../utils/money';
import { downloadCsvFile } from '../utils/csv';
import { isResetInProgress } from '../services/resetService';
import {
  getSectorScopedHubStorageKey,
  readEncryptedOrPlainHubState,
  readSectorScopedHubState,
  writeSectorScopedHubState,
} from '../utils/sectorHubSync';
import {
  PageHeader,
  MetricCell,
  StatusIndicator,
  EmptyStateView,
  ModalShell,
} from './ui/SaasPrimitives';

interface AggregatorsManagementViewProps {
  orders: Order[];
  currency: Currency;
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
  currentBranchName?: string;
  onRequireActivatedLicense?: () => boolean;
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
  businessType = 'restaurant_cafe',
  salonGenderMode,
  currentBranchName,
  onRequireActivatedLicense,
}) => {
  const [selectedPlatformFilter, setSelectedPlatformFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [customCommissions, setCustomCommissions] = useState<Record<string, number>>(() => {
    const saved = readSectorScopedHubState<Record<string, number> | null>(
      'hisba_aggregator_commissions',
      businessType,
      null,
      salonGenderMode
    );
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved;
    const init: Record<string, number> = {};
    DEFAULT_DELIVERY_AGGREGATORS.forEach((a) => {
      init[a.id] = a.defaultCommissionPercent;
    });
    return init;
  });

  const [settlements, setSettlements] = useState<PlatformSettlementRecord[]>(() => {
    const saved = readSectorScopedHubState<PlatformSettlementRecord[] | null>(
      'hisba_aggregator_settlements',
      businessType,
      null,
      salonGenderMode
    );
    if (Array.isArray(saved)) return saved;
    return [];
  });

  const [settleModalPlatform, setSettleModalPlatform] =
    useState<DeliveryAggregatorPlatform | null>(null);
  const [settleAmount, setSettleAmount] = useState<string>('');
  const [settleBankRef, setSettleBankRef] = useState<string>('');
  const [showConfigModal, setShowConfigModal] = useState<boolean>(false);
  const [savedFeedback, setSavedFeedback] = useState<string>('');

  // Save commissions to sector-scoped local storage
  const handleSaveCommission = (platformId: string, pct: number) => {
    if (onRequireActivatedLicense && !onRequireActivatedLicense()) return;
    const updated = { ...customCommissions, [platformId]: Math.max(0, Math.min(100, pct)) };
    setCustomCommissions(updated);
    writeSectorScopedHubState(
      'hisba_aggregator_commissions',
      businessType,
      updated,
      salonGenderMode
    );
    setSavedFeedback('تم حفظ نسبة العمولة بنجاح');
    setTimeout(() => setSavedFeedback(''), 2500);
  };

  React.useEffect(() => {
    const commKey = getSectorScopedHubStorageKey(
      'hisba_aggregator_commissions',
      businessType,
      salonGenderMode
    );
    const settleKey = getSectorScopedHubStorageKey(
      'hisba_aggregator_settlements',
      businessType,
      salonGenderMode
    );
    const loadScopedAggregators = () => {
      const nextComm = readEncryptedOrPlainHubState<Record<string, number> | null>(
        commKey,
        null
      );
      if (nextComm && typeof nextComm === 'object' && !Array.isArray(nextComm)) {
        setCustomCommissions(nextComm);
      } else {
        const init: Record<string, number> = {};
        DEFAULT_DELIVERY_AGGREGATORS.forEach((a) => {
          init[a.id] = a.defaultCommissionPercent;
        });
        setCustomCommissions(init);
      }
      const nextSettle = readEncryptedOrPlainHubState<PlatformSettlementRecord[] | null>(
        settleKey,
        null
      );
      setSettlements(Array.isArray(nextSettle) ? nextSettle : []);
    };
    loadScopedAggregators();
    window.addEventListener('hesba-hubs-updated', loadScopedAggregators);
    return () => window.removeEventListener('hesba-hubs-updated', loadScopedAggregators);
  }, [businessType, salonGenderMode]);

  // Filter only valid (non-refunded, non-credit-note) orders belonging to third-party aggregators
  const allPlatformOrders = orders.filter(
    (o) =>
      isOrderCountableSale(o) &&
      o.orderType === 'delivery' &&
      o.aggregatorPlatform &&
      o.aggregatorPlatform !== 'direct'
  );

  const aggregatorOrders = allPlatformOrders.filter((o) => {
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

  // Calculate platform totals using effective post-partial-refund totals
  const totalGrossSales = sumMoney(
    allPlatformOrders.map((o) => getEffectiveOrderTotal(o))
  );

  const totalCommissionsDeducted = sumMoney(
    allPlatformOrders.map((o) => {
      const effectiveTotal = getEffectiveOrderTotal(o);
      const commPct =
        customCommissions[o.aggregatorPlatform || ''] ??
        o.aggregatorCommissionPercent ??
        15;
      return roundMoney((effectiveTotal * commPct) / 100);
    })
  );

  const totalNetDue = Math.max(0, subtractMoney(totalGrossSales, totalCommissionsDeducted));

  const totalSettledInBank = sumMoney(settlements.map((s) => s.amount));
  const pendingCollection = Math.max(0, subtractMoney(totalNetDue, totalSettledInBank));

  // Group by platform
  const platformBreakdown = DEFAULT_DELIVERY_AGGREGATORS.filter((a) => a.id !== 'direct').map(
    (p) => {
      const pOrders = allPlatformOrders.filter((o) => o.aggregatorPlatform === p.id);
      const gross = sumMoney(pOrders.map((o) => getEffectiveOrderTotal(o)));
      const commPct = customCommissions[p.id] ?? p.defaultCommissionPercent;
      const commAmt = roundMoney((gross * commPct) / 100);
      const net = Math.max(0, subtractMoney(gross, commAmt));
      const settled = sumMoney(
        settlements.filter((s) => s.platform === p.id).map((s) => s.amount)
      );
      const pending = Math.max(0, subtractMoney(net, settled));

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
    if (onRequireActivatedLicense && !onRequireActivatedLicense()) return;
    if (!settleModalPlatform) return;
    const amt = parseFloat(settleAmount) || 0;
    if (amt <= 0) return;

    const nowIso = new Date().toISOString();
    const bankRef =
      settleBankRef.trim() || `TRX-${Math.floor(10000 + Math.random() * 90000)}`;

    const newRecord: PlatformSettlementRecord = {
      id: `set-${Date.now()}`,
      platform: settleModalPlatform,
      amount: roundMoney(amt),
      bankReference: bankRef,
      settledAt: nowIso,
    };

    const updated = [newRecord, ...settlements];
    setSettlements(updated);
    if (!isResetInProgress()) {
      writeSectorScopedHubState(
        'hisba_aggregator_settlements',
        businessType,
        updated,
        salonGenderMode
      );

      // Sync bank deposit directly into Treasury bank_account so bank liquidity matches settled platforms
      try {
        const existingVouchers = readSectorScopedHubState<Array<Record<string, unknown>>>(
          'hisba_treasury_vouchers_v1',
          businessType,
          [],
          salonGenderMode
        );
        const voucherId = `tv-agg-${newRecord.id}`;
        const list = Array.isArray(existingVouchers) ? existingVouchers : [];
        if (!list.some((v) => v && v.id === voucherId)) {
          const platformInfo = DEFAULT_DELIVERY_AGGREGATORS.find(
            (a) => a.id === settleModalPlatform
          );
          const platformLabel = platformInfo?.nameAr || settleModalPlatform;
          const bankVoucher = {
            id: voucherId,
            voucherNumber: `AGG-${nowIso.slice(2, 4)}${Math.floor(1000 + Math.random() * 9000)}`,
            type: 'receipt',
            vaultId: 'bank_account',
            amount: newRecord.amount,
            partyName: `تحويل تسوية منصة ${platformLabel}`,
            description: `إيداع بنكي تسوية مبيعات تطبيق ${platformLabel} — مرجع ${bankRef}`,
            date: nowIso.split('T')[0],
            createdAtIso: nowIso,
            createdBy: 'إدارة تسويات المنصات',
            branch: currentBranchName || '',
          };
          writeSectorScopedHubState(
            'hisba_treasury_vouchers_v1',
            businessType,
            [bankVoucher, ...list],
            salonGenderMode
          );
        }
      } catch (_e) {}
    }

    setSettleModalPlatform(null);
    setSettleAmount('');
    setSettleBankRef('');
    setSavedFeedback('تم تسجيل التحويل البنكي وتحديث رصيد البنك بالخزينة بنجاح');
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
        'الإجمالي الصافي',
        'نسبة العمولة %',
        'مبلغ العمولة',
        'صافي المستحق للمتجر',
      ];
      const rows = aggregatorOrders.map((o) => {
        const effectiveTotal = getEffectiveOrderTotal(o);
        const commPct =
          customCommissions[o.aggregatorPlatform || ''] ??
          o.aggregatorCommissionPercent ??
          15;
        const commAmt = roundMoney((effectiveTotal * commPct) / 100);
        const net = Math.max(0, subtractMoney(effectiveTotal, commAmt));
        return [
          o.orderNumber,
          o.aggregatorPlatform || '',
          o.aggregatorOrderReference || '',
          o.timestamp,
          o.customerName || '',
          effectiveTotal.toFixed(2),
          commPct,
          commAmt.toFixed(2),
          net.toFixed(2),
        ];
      });

      downloadCsvFile(
        `Hesba-Aggregators-Settlement-${new Date().toISOString().slice(0, 10)}.csv`,
        headers,
        rows
      );
    } catch (_e) {}
  };

  return (
    <div className="space-y-5 pb-20">
      <PageHeader
        title="إدارة منصات التوصيل والتسويات المالية"
        subtitle="متابعة مبيعات المنصات الخارجية، احتساب العمولات بدقة، ومطابقة التحويلات البنكية"
        meta="جاهز · هنقرستيشن · طلبات · مرسول"
        icon={<Bike className="h-5 w-5" />}
        actions={
          <>
            <button
              type="button"
              onClick={() => setShowConfigModal(true)}
              className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
              <span>ضبط العمولات</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>تصدير ملف إكسيل</span>
            </button>
          </>
        }
      />

      {/* Unified 4-Col KPI Ledger Strip */}
      <div className="md3-card overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--md-sys-color-outline-variant)]">
        <MetricCell
          label="إجمالي مبيعات المنصات"
          value={formatCurrency(totalGrossSales, currency, 'egyptian')}
          footnote={
            <span className="font-mono tabular-nums">
              إجمالي {allPlatformOrders.length} أوردر عبر التطبيقات
            </span>
          }
          icon={<DollarSign className="h-4 w-4" />}
        />
        <MetricCell
          label="عمولات المنصات المستقطعة"
          value={formatCurrency(totalCommissionsDeducted, currency, 'egyptian')}
          tone="danger"
          footnote={
            <span className="font-mono tabular-nums">
              متوسط العمولة:{' '}
              {totalGrossSales > 0
                ? ((totalCommissionsDeducted / totalGrossSales) * 100).toFixed(1)
                : 0}
              %
            </span>
          }
          icon={<Percent className="h-4 w-4 text-rose-600 dark:text-rose-400" />}
        />
        <MetricCell
          label="صافي أرباح المطعم المستحقة"
          value={formatCurrency(totalNetDue, currency, 'egyptian')}
          tone="success"
          footnote="المستحق بعد خصم عمولات المنصات"
          icon={<CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
        />
        <MetricCell
          label="المبالغ المعلقة طرف المنصات"
          value={formatCurrency(pendingCollection, currency, 'egyptian')}
          tone="warning"
          footnote={
            <span className="font-mono tabular-nums">
              تم تحويل {formatCurrency(totalSettledInBank, currency, 'egyptian')} للبنك
            </span>
          }
          icon={<Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
        />
      </div>

      {/* Platform Breakdown Matrix Table */}
      <div className="md3-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)]">
              مطابقة أداء المنصات وموقف التحصيل البنكي
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              تفصيل مبيعات كل منصة، العمولة المستقطعة، والمبالغ الجاري تحصيلها
            </p>
          </div>
          {savedFeedback && <StatusIndicator tone="success" label={savedFeedback} />}
        </div>

        <div className="md3-table-wrap">
          <table className="md3-table">
            <thead>
              <tr className="whitespace-nowrap">
                <th>المنصة</th>
                <th className="text-center">عدد الأوردرات</th>
                <th>إجمالي المبيعات</th>
                <th className="text-center">نسبة العمولة</th>
                <th>مبلغ العمولة</th>
                <th>الصافي للمطعم</th>
                <th>المعلق للتحصيل</th>
                <th className="text-center">إجراءات التحصيل</th>
              </tr>
            </thead>
            <tbody>
              {platformBreakdown.map((row) => (
                <tr key={row.id}>
                  <td>
                    <div className="flex items-center gap-2 font-bold text-[var(--md-sys-color-on-surface)]">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: row.color }}
                        aria-hidden="true"
                      />
                      <span>{row.nameAr}</span>
                    </div>
                  </td>
                  <td className="text-center font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface-variant)]">
                    {row.ordersCount}
                  </td>
                  <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                    {formatCurrency(row.grossSales, currency, 'egyptian')}
                  </td>
                  <td className="text-center font-mono tabular-nums font-bold text-amber-700 dark:text-amber-400">
                    {row.commissionPercent}%
                  </td>
                  <td className="font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400">
                    {formatCurrency(row.commissionAmount, currency, 'egyptian')}
                  </td>
                  <td className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(row.netDue, currency, 'egyptian')}
                  </td>
                  <td className="font-mono tabular-nums font-bold text-amber-700 dark:text-amber-400">
                    {formatCurrency(row.pendingAmount, currency, 'egyptian')}
                  </td>
                  <td className="text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setSettleModalPlatform(row.id);
                        setSettleAmount(row.pendingAmount > 0 ? String(row.pendingAmount) : '');
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] font-bold text-[11px] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      <span>تسجيل تحويل بنكي</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Orders Filter & Ledger */}
      <div className="md3-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <span>
              سجل أوردرات المنصات الخارجية (
              <span className="font-mono tabular-nums">{aggregatorOrders.length}</span> طلب)
            </span>
          </h3>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <select
              aria-label="تصفية حسب المنصة"
              value={selectedPlatformFilter}
              onChange={(e) => setSelectedPlatformFilter(e.target.value)}
              className="h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none"
            >
              <option value="all">جميع المنصات</option>
              {DEFAULT_DELIVERY_AGGREGATORS.filter((a) => a.id !== 'direct').map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameAr}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-64">
              <Search className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="بحث برقم البون أو المنصة"
                placeholder="بحث برقم البون أو المنصة..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full h-10 pr-9 pl-3 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {aggregatorOrders.length === 0 ? (
          <EmptyStateView
            icon={<Bike className="h-5 w-5" />}
            title="لا توجد أوردرات مسجلة لهذه المنصة حتى الآن"
            description="عند اختيار (جاهز، هنقرستيشن، طلبات) من شاشة الكاشير سيتم رصدها وتسجيلها هنا فوراً"
          />
        ) : (
          <div className="md3-table-wrap">
            <table className="md3-table">
              <thead>
                <tr className="whitespace-nowrap">
                  <th>رقم الطلب</th>
                  <th>المنصة</th>
                  <th>كود المنصة</th>
                  <th>التاريخ والوقت</th>
                  <th>العميل / السائق</th>
                  <th>الإجمالي</th>
                  <th>العمولة</th>
                  <th>صافي المطعم</th>
                </tr>
              </thead>
              <tbody>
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
                    <tr key={order.id}>
                      <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                        {order.orderNumber}
                      </td>
                      <td>
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--md-sys-color-on-surface)]">
                          {platConf?.color ? (
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: platConf.color }}
                              aria-hidden="true"
                            />
                          ) : (
                            <Bike className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                          )}
                          <span>{platConf?.nameAr || order.aggregatorPlatform}</span>
                        </span>
                      </td>
                      <td className="font-mono tabular-nums font-bold text-amber-700 dark:text-amber-400">
                        {order.aggregatorOrderReference || '—'}
                      </td>
                      <td className="text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums text-[11px]" dir="ltr">
                        {order.timestamp}
                      </td>
                      <td className="font-medium text-[var(--md-sys-color-on-surface-variant)]">
                        {order.customerName || 'عميل المنصة'}
                      </td>
                      <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                        {formatCurrency(order.total, currency, 'egyptian')}
                      </td>
                      <td className="font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400">
                        -{formatCurrency(commAmt, currency, 'egyptian')}
                      </td>
                      <td className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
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
      <ModalShell
        isOpen={Boolean(settleModalPlatform)}
        onClose={() => setSettleModalPlatform(null)}
        title="تسجيل استلام تحويل بنكي"
        subtitle={
          settleModalPlatform
            ? DEFAULT_DELIVERY_AGGREGATORS.find((a) => a.id === settleModalPlatform)?.nameAr
            : undefined
        }
        icon={<CreditCard className="h-4 w-4" />}
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSettleModalPlatform(null)}
              className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleRecordSettlement}
              className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>تأكيد وقيد التحويل</span>
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-[var(--md-sys-color-on-surface)] mb-1">
              المبلغ المحوّل للبنك ({currency}):
            </label>
            <input
              type="number"
              dir="ltr"
              value={settleAmount}
              onChange={(e) => setSettleAmount(e.target.value)}
              placeholder="0.00"
              className="w-full h-10 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] text-sm focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-bold text-[var(--md-sys-color-on-surface)] mb-1">
              رقم الإشعار / المرجع البنكي:
            </label>
            <input
              type="text"
              dir="ltr"
              value={settleBankRef}
              onChange={(e) => setSettleBankRef(e.target.value)}
              placeholder="TRX-948210"
              className="w-full h-10 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] text-xs focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none"
            />
          </div>
        </div>
      </ModalShell>

      {/* Commission Configuration Modal */}
      <ModalShell
        isOpen={showConfigModal}
        onClose={() => setShowConfigModal(false)}
        title="ضبط نسب عمولات منصات التوصيل"
        subtitle="حدد النسبة المئوية المقتطعة لكل منصة لاحتساب صافي الربح تلقائياً"
        icon={<Settings className="h-4 w-4" />}
        maxWidthClass="max-w-lg"
        footer={
          <button
            type="button"
            onClick={() => setShowConfigModal(false)}
            className="px-5 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Check className="h-4 w-4" />
            <span>حفظ وإغلاق</span>
          </button>
        }
      >
        <div className="divide-y divide-[var(--md-sys-color-outline-variant)] border border-[var(--md-sys-color-outline-variant)] rounded-2xl overflow-hidden">
          {DEFAULT_DELIVERY_AGGREGATORS.filter((a) => a.id !== 'direct').map((p) => {
            const currentVal = customCommissions[p.id] ?? p.defaultCommissionPercent;
            return (
              <div
                key={p.id}
                className="p-3.5 bg-[var(--md-sys-color-surface-container-lowest)] flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 rounded-full shrink-0"
                    style={{ backgroundColor: p.color }}
                    aria-hidden="true"
                  />
                  <div>
                    <div className="font-bold text-[var(--md-sys-color-on-surface)]">{p.nameAr}</div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono">{p.nameEn}</div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">نسبة العمولة:</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    dir="ltr"
                    value={currentVal}
                    onChange={(e) =>
                      handleSaveCommission(p.id, parseFloat(e.target.value) || 0)
                    }
                    className="w-16 h-9 text-center font-mono tabular-nums font-bold text-sm rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none"
                  />
                  <span className="font-bold text-[var(--md-sys-color-on-surface-variant)]">%</span>
                </div>
              </div>
            );
          })}
        </div>
      </ModalShell>
    </div>
  );
};
