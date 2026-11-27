import React, { useState } from 'react';
import {
  Radio,
  Smartphone,
  Monitor,
  Tablet,
  RefreshCw,
  Copy,
  Check,
  WifiOff,
  AlertTriangle,
  Receipt,
  FileCheck2,
  ShieldAlert,
  Cloud,
  UploadCloud,
} from 'lucide-react';
import {
  AuditLogEntry,
  Currency,
  Dialect,
  Order,
  ShiftZReport,
  StoreDailySummary,
  StoreDeviceHeartbeat,
} from '../types';
import { formatCurrency } from '../utils/formatters';
import { FEED_LIMITS, FEED_WINDOW_DAYS } from '../utils/firebaseSync';
import type { StoreFeedTruncationKey } from '../types';
import { StatusIndicator } from './ui/SaasPrimitives';

interface LiveOwnerMonitorBannerProps {
  isCloudConnected: boolean;
  isOnline: boolean;
  isSyncingCloud: boolean;
  storeCloudCode: string;
  lastEventAtIso: string | null;
  pendingOutboxCount: number;
  liveDailySummary: StoreDailySummary | null;
  connectedDevices: StoreDeviceHeartbeat[];
  recentOrders: Order[];
  recentZReports: ShiftZReport[];
  recentAuditLogs: AuditLogEntry[];
  feedTruncation?: Partial<Record<StoreFeedTruncationKey, boolean>>;
  currency: Currency;
  dialect: Dialect;
  onSyncNow: () => void;
  onOpenCloudModal: () => void;
  onViewOrderReceipt?: (order: Order) => void;
}

function formatRelativeAgo(iso: string): string {
  if (!iso) return 'غير محدد';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 45) return 'متصل الآن';
  if (diffSec < 3600) return `منذ ${Math.floor(diffSec / 60)} د`;
  if (diffSec < 86400) return `منذ ${Math.floor(diffSec / 3600)} س`;
  return new Date(iso).toLocaleDateString('ar-EG');
}

function getPlatformIcon(platform: StoreDeviceHeartbeat['platform']) {
  if (platform === 'electron') return Monitor;
  if (platform === 'android') return Smartphone;
  if (platform === 'pwa') return Tablet;
  return Smartphone;
}

function getPlatformLabel(platform: StoreDeviceHeartbeat['platform']): string {
  if (platform === 'electron') return 'كمبيوتر Windows';
  if (platform === 'android') return 'تطبيق أندرويد';
  if (platform === 'pwa') return 'تطبيق موبايل / آيباد';
  return 'متصفح الويب';
}

function getRoleLabel(role: StoreDeviceHeartbeat['deviceRole']): string {
  if (role === 'pos') return 'نقطة كاشير';
  if (role === 'admin') return 'إدارة المالك';
  if (role === 'kds') return 'شاشة مطبخ';
  return 'نظام شامل';
}

export const LiveOwnerMonitorBanner: React.FC<LiveOwnerMonitorBannerProps> = ({
  isCloudConnected,
  isOnline,
  isSyncingCloud,
  storeCloudCode,
  lastEventAtIso,
  pendingOutboxCount,
  liveDailySummary,
  connectedDevices,
  recentOrders,
  recentZReports,
  recentAuditLogs,
  feedTruncation,
  currency,
  dialect,
  onSyncNow,
  onOpenCloudModal,
  onViewOrderReceipt,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [activeLiveTab, setActiveLiveTab] = useState<'devices' | 'orders' | 'zreports' | 'alerts'>('devices');

  const handleCopyStoreCode = async () => {
    try {
      await navigator.clipboard.writeText(storeCloudCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const todayAlerts = recentAuditLogs.slice(0, 6);
  const latestOrders = recentOrders.slice(0, 6);
  const latestZReports = recentZReports.slice(0, 4);

  const truncatedFeedLabels = [
    feedTruncation?.orders
      ? `آخر ${FEED_LIMITS.orders} طلب / ${FEED_WINDOW_DAYS.orders} يوم`
      : null,
    feedTruncation?.zReports ? `آخر ${FEED_LIMITS.zReports} تقفيل وردية` : null,
    feedTruncation?.expenses ? `آخر ${FEED_LIMITS.expenses} مصروف` : null,
    feedTruncation?.auditLogs
      ? `آخر ${FEED_LIMITS.auditLogs} سجل تدقيق / ${FEED_WINDOW_DAYS.auditLogs} يوم`
      : null,
    feedTruncation?.dailySummaries ? `آخر ${FEED_LIMITS.dailySummaries} ملخص يومي` : null,
  ].filter(Boolean) as string[];

  return (
    <section
      aria-label="مركز البث اللحظي لمتابعة المالك على الموبايل والكمبيوتر"
      className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      {truncatedFeedLabels.length > 0 && (
        <div className="bg-amber-50 px-4 py-2 text-[11px] font-semibold leading-relaxed text-amber-900 border-b border-amber-200">
          القوائم السحابية هنا معروضة مختصرة ({truncatedFeedLabels.join(' · ')}) — الإجماليات
          والتقارير بتتحسب من البيانات الكاملة المحفوظة على الجهاز، والأقدم من كده مش بيتحمّل
          سحابياً على الأجهزة الجديدة.
        </div>
      )}
      {/* Obsidian Status Command Header */}
      <div className="bg-[#0F172A] text-white px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/[0.08]">
        <div className="flex items-start sm:items-center gap-3">
          <div
            className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
              isCloudConnected && isOnline
                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
            }`}
          >
            {isCloudConnected && isOnline ? (
              <Radio className="h-4 w-4" />
            ) : (
              <WifiOff className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-white tracking-tight">
                غرفة المراقبة اللحظية للمالك والفروع (Live Stream)
              </h3>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-bold whitespace-nowrap ${
                  isCloudConnected && isOnline ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    isCloudConnected && isOnline ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <span>
                  {isCloudConnected
                    ? isOnline
                      ? 'بث لحظي نشط'
                      : 'وضع أوفلاين (حفظ مؤقت)'
                    : 'غير مربوط سحابياً'}
                </span>
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
              {isCloudConnected
                ? 'متابعة فورية لكل فاتورة أو تقفيل وردية أو مصروف من اللابتوب والموبايل.'
                : 'اربط حساب Google الموحد لتشغيل البث اللحظي للفواتير والتقارير لحظة بلحظة.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Store Pairing Code */}
          <button
            type="button"
            onClick={handleCopyStoreCode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#162032] hover:bg-[#1E293B] border border-white/10 text-[11px] font-mono text-slate-100 transition-colors cursor-pointer"
            title="انسخ كود المتجر لربط موبايل المالك وأجهزة الكاشير"
          >
            <span className="text-slate-400 font-sans">كود المتجر:</span>
            <span className="font-bold text-emerald-400" dir="ltr">
              {storeCloudCode}
            </span>
            {copiedCode ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400" />
            )}
          </button>

          {pendingOutboxCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-200 text-[11px] font-bold">
              <UploadCloud className="h-3.5 w-3.5" />
              <span className="font-mono tabular-nums">{pendingOutboxCount}</span>
              <span>بانتظار الرفع</span>
            </span>
          )}

          {isCloudConnected ? (
            <button
              type="button"
              onClick={onSyncNow}
              disabled={isSyncingCloud}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0F172A] text-[11px] font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncingCloud ? 'animate-spin' : ''}`} />
              <span>تحديث فوري</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenCloudModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0F172A] text-[11px] font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Cloud className="h-3.5 w-3.5" />
              <span>تفعيل البث المباشر</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Daily Cloud Rollup Ledger Strip (Unboxed Hairline Dividers) */}
      {isCloudConnected && liveDailySummary && (
        <div className="grid grid-cols-2 sm:grid-cols-5 bg-white border-b border-[#E5E7EB] divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#E5E7EB]">
          <div className="px-4 py-3.5">
            <div className="text-[11px] font-semibold text-[#64748B]">مبيعات السحابة اليوم</div>
            <div className="text-sm sm:text-base font-extrabold font-mono text-[#0F172A] tabular-nums mt-0.5">
              {formatCurrency(liveDailySummary.totalSales, currency, dialect)}
            </div>
            <div className="text-[10px] text-emerald-700 font-semibold mt-0.5 tabular-nums">
              {liveDailySummary.ordersCount} فاتورة مسجلة
            </div>
          </div>
          <div className="px-4 py-3.5">
            <div className="text-[11px] font-semibold text-[#64748B]">نقدي (كاش بالدرج)</div>
            <div className="text-sm sm:text-base font-extrabold font-mono text-[#0F172A] tabular-nums mt-0.5">
              {formatCurrency(liveDailySummary.cashSales, currency, dialect)}
            </div>
            <div className="text-[10px] text-[#64748B] mt-0.5 font-mono tabular-nums">
              آخر بون: {liveDailySummary.lastOrderNumber || '—'}
            </div>
          </div>
          <div className="px-4 py-3.5">
            <div className="text-[11px] font-semibold text-[#64748B]">فيزا ومدفوعات رقمية</div>
            <div className="text-sm sm:text-base font-extrabold font-mono text-[#0F172A] tabular-nums mt-0.5">
              {formatCurrency(
                liveDailySummary.cardSales + liveDailySummary.walletSales,
                currency,
                dialect
              )}
            </div>
            <div className="text-[10px] text-[#64748B] font-medium mt-0.5">
              بطاقات + محافظ/إنستاباي
            </div>
          </div>
          <div className="px-4 py-3.5">
            <div className="text-[11px] font-semibold text-[#64748B]">مصروفات ومرتجعات</div>
            <div className="text-sm sm:text-base font-extrabold font-mono text-rose-700 tabular-nums mt-0.5">
              {formatCurrency(
                liveDailySummary.expensesTotal + liveDailySummary.refundsTotal,
                currency,
                dialect
              )}
            </div>
            <div className="text-[10px] text-[#64748B] mt-0.5 tabular-nums">
              {liveDailySummary.refundsCount} مرتجع
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1 px-4 py-3.5 bg-[#F8FAFC]">
            <div className="text-[11px] font-semibold text-[#64748B]">صافي النقدية الحية</div>
            <div className="text-sm sm:text-base font-extrabold font-mono text-emerald-700 tabular-nums mt-0.5">
              {formatCurrency(
                Math.max(
                  0,
                  liveDailySummary.cashSales -
                    liveDailySummary.expensesTotal -
                    liveDailySummary.refundsTotal
                ),
                currency,
                dialect
              )}
            </div>
            <div className="text-[10px] text-[#64748B] mt-0.5 font-mono tabular-nums">
              {lastEventAtIso
                ? `آخر تحديث: ${new Date(lastEventAtIso).toLocaleTimeString('ar-EG', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : 'مباشر'}
            </div>
          </div>
        </div>
      )}

      {/* Compact Segmented Sub-Tabs for Live Stream */}
      <div className="px-4 sm:px-5 py-2.5 bg-[#F8FAFC] border-b border-[#E5E7EB] flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
        <div className="md3-segmented flex-nowrap">
          <button
            type="button"
            onClick={() => setActiveLiveTab('devices')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeLiveTab === 'devices' ? 'is-active' : ''
            }`}
          >
            الأجهزة المتصلة ({connectedDevices.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveLiveTab('orders')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeLiveTab === 'orders' ? 'is-active' : ''
            }`}
          >
            أحدث الفواتير الحية ({latestOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveLiveTab('zreports')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeLiveTab === 'zreports' ? 'is-active' : ''
            }`}
          >
            تقارير الورديات Z ({latestZReports.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveLiveTab('alerts')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeLiveTab === 'alerts' ? 'is-active' : ''
            }`}
          >
            تنبيهات الرقابة ({todayAlerts.length})
          </button>
        </div>
      </div>

      {/* Stream Content */}
      <div className="p-4 sm:px-5 sm:py-4">
        {activeLiveTab === 'devices' && (
          <div>
            {connectedDevices.length === 0 ? (
              <div className="text-xs text-[#64748B] flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {isCloudConnected
                    ? 'في انتظار نبضة الاتصال من أجهزة الكاشير أو الموبايل المرتبطة بنفس الكود...'
                    : 'قم بتسجيل الدخول السحابي من مركز المزامنة لعرض الأجهزة المتصلة لحظياً (كمبيوتر + موبايل + مطبخ).'}
                </span>
                <button
                  type="button"
                  onClick={onOpenCloudModal}
                  className="text-emerald-700 font-bold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  فتح إعدادات الربط السحابي ←
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {connectedDevices.map((dev) => {
                  const PlatformIcon = getPlatformIcon(dev.platform);
                  const diffMs = Date.now() - new Date(dev.lastHeartbeatIso || 0).getTime();
                  const recentlySeen = Number.isFinite(diffMs) && diffMs < 180_000;
                  return (
                    <div
                      key={dev.deviceId}
                      className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 flex flex-col justify-between gap-2.5"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                              recentlySeen
                                ? 'bg-[#0F172A] text-emerald-400'
                                : 'bg-white border border-[#E5E7EB] text-[#64748B]'
                            }`}
                          >
                            <PlatformIcon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[#0F172A] truncate">
                              {dev.deviceName}
                            </div>
                            <div className="text-[11px] text-[#64748B] truncate">
                              {getRoleLabel(dev.deviceRole)} · {getPlatformLabel(dev.platform)} · {dev.branchName}
                            </div>
                          </div>
                        </div>
                        <StatusIndicator
                          label={formatRelativeAgo(dev.lastHeartbeatIso)}
                          tone={recentlySeen ? 'success' : 'neutral'}
                        />
                      </div>
                      {(dev.activeCashierName || dev.pendingOutboxCount > 0) && (
                        <div className="pt-2 border-t border-[#E5E7EB] flex items-center justify-between text-[11px]">
                          <span className="text-[#475569] font-semibold truncate">
                            {dev.activeCashierName ? `المستخدم: ${dev.activeCashierName}` : 'جهاز نشط'}
                          </span>
                          {dev.pendingOutboxCount > 0 && (
                            <span className="text-amber-700 font-bold font-mono tabular-nums">
                              {dev.pendingOutboxCount} معلق
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeLiveTab === 'orders' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {latestOrders.length === 0 ? (
              <div className="col-span-full text-xs text-[#64748B] py-2">
                لا توجد فواتير مسجلة حتى الآن.
              </div>
            ) : (
              latestOrders.map((ord) => (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => onViewOrderReceipt && onViewOrderReceipt(ord)}
                  className="md3-card-interactive bg-[#F8FAFC] hover:bg-white p-3.5 text-right flex flex-col justify-between gap-2.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <div className="flex items-center gap-2 min-w-0">
                      <Receipt className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span className="text-xs font-extrabold text-[#0F172A] font-mono tabular-nums">
                        {ord.orderNumber}
                      </span>
                    </div>
                    <StatusIndicator
                      label={ord.status === 'refunded' ? 'مرتجع' : 'مكتمل'}
                      tone={ord.status === 'refunded' ? 'danger' : 'success'}
                    />
                  </div>
                  <div className="pt-2 border-t border-[#E5E7EB] flex items-center justify-between gap-2 w-full">
                    <span className="text-[11px] text-[#64748B] truncate">
                      {ord.cashierName} · {ord.branch} · {ord.timestamp}
                    </span>
                    <span className="text-xs font-extrabold font-mono text-[#0F172A] tabular-nums shrink-0">
                      {formatCurrency(ord.total, currency, dialect)}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {activeLiveTab === 'zreports' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {latestZReports.length === 0 ? (
              <div className="col-span-full text-xs text-[#64748B] py-2">
                لم يتم إغلاق أي وردية (تقرير Z) بعد. فور تقفيل أي كاشير لورديته سيظهر هنا فوراً.
              </div>
            ) : (
              latestZReports.map((rep) => {
                const diff = rep.totalDifferenceAllMethods ?? rep.difference;
                return (
                  <div
                    key={rep.id}
                    className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <FileCheck2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span className="text-xs font-extrabold text-[#0F172A]">
                          وردية {rep.shiftNumber}
                        </span>
                        <span className="text-[11px] text-[#64748B]">· {rep.date}</span>
                      </div>
                      <div className="text-[11px] text-[#475569] mt-1 truncate">
                        الكاشير: {rep.cashierName} · {rep.ordersCount} فاتورة
                      </div>
                    </div>
                    <div className="text-left shrink-0">
                      <div className="text-xs font-extrabold font-mono text-[#0F172A] tabular-nums">
                        {formatCurrency(rep.totalShiftSales, currency, dialect)}
                      </div>
                      <div
                        className={`text-[11px] font-bold font-mono tabular-nums mt-0.5 ${
                          Math.abs(diff) < 0.01
                            ? 'text-emerald-700'
                            : diff < 0
                            ? 'text-rose-700'
                            : 'text-sky-700'
                        }`}
                      >
                        {Math.abs(diff) < 0.01
                          ? 'مطابقة تامة'
                          : diff < 0
                          ? `عجز ${formatCurrency(Math.abs(diff), currency, dialect)}`
                          : `زيادة +${formatCurrency(diff, currency, dialect)}`}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeLiveTab === 'alerts' && (
          <div className="space-y-2">
            {todayAlerts.length === 0 ? (
              <div className="text-xs text-[#64748B] py-2">
                سجل الرقابة نظيف — لا توجد مرتجعات أو خصومات استثنائية.
              </div>
            ) : (
              todayAlerts.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 flex items-start justify-between gap-2.5"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {log.isWaste ? (
                      <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                    ) : (
                      <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0F172A] truncate">
                        {log.title || log.description}
                      </div>
                      <div className="text-[11px] text-[#64748B] truncate mt-0.5">
                        {log.cashierName}
                        {log.approvedBy ? ` · اعتماد: ${log.approvedBy}` : ''} · {log.timestamp}
                      </div>
                    </div>
                  </div>
                  {typeof log.amountImpact === 'number' && log.amountImpact > 0 && (
                    <span className="text-xs font-bold font-mono text-rose-700 tabular-nums shrink-0">
                      {formatCurrency(log.amountImpact, currency, dialect)}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
};
