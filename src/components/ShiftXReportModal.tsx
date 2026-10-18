import React from 'react';
import {
  X,
  Printer,
  Share2,
  Receipt,
  Clock,
  TrendingUp,
  Percent,
  CheckCircle2,
  Calendar,
  CreditCard,
  Banknote,
  Smartphone,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { Currency, Dialect, Order, ReceiptSettings, ShiftZReport } from '../types';
import { buildShiftReportSnapshot, formatHijriDate } from '../utils/taxAndEInvoicingEngine';
import { formatCurrency } from '../utils/formatters';
import { printHtmlDocumentViaIframe } from '../utils/directPrinter';

interface ShiftXReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  openingFloat: number;
  drawerPayoutsTotal: number;
  cashierName: string;
  branchName: string;
  currency: Currency;
  dialect: Dialect;
  receiptSettings?: ReceiptSettings;
}

export const ShiftXReportModal: React.FC<ShiftXReportModalProps> = ({
  isOpen,
  onClose,
  orders,
  openingFloat,
  drawerPayoutsTotal,
  cashierName,
  branchName,
  currency,
  dialect,
  receiptSettings,
}) => {
  if (!isOpen) return null;

  // Build real-time X-Report snapshot without closing the shift
  const xReport: ShiftZReport = buildShiftReportSnapshot({
    orders,
    openingCash: openingFloat,
    drawerPayouts: drawerPayoutsTotal,
    cashierName,
    branchName,
    shiftNumber: `X-${new Date().getHours()}${new Date().getMinutes()}`,
    isXReport: true,
  });

  const hijriStr = xReport.hijriDate || formatHijriDate(new Date(), 'ar');

  const handlePrintXReport = () => {
    const html = `
      <div style="font-family: monospace; font-size: 11px; width: 280px; margin: 0 auto; direction: rtl; text-align: right; color: #000; padding: 10px;">
        <div style="text-align: center; font-weight: bold; font-size: 14px; border-bottom: 2px dashed #000; padding-bottom: 6px;">
          ${receiptSettings?.cafeName || 'حِسبة POS'}
        </div>
        <div style="text-align: center; font-weight: bold; font-size: 13px; margin: 6px 0; background: #eee; padding: 3px;">
          ★ تقرير X — استعلام مبيعات الوردية (بدون إغلاق) ★
        </div>
        <div style="text-align: center; font-size: 9px; margin-bottom: 6px;">
          ${hijriStr} · ${xReport.date}
        </div>
        <div style="border-bottom: 1px dashed #000; padding-bottom: 6px; font-size: 10px;">
          <div>الفرع: <b>${branchName}</b></div>
          <div>الكاشير: <b>${cashierName}</b></div>
          <div>رقم الاستعلام: <b>${xReport.shiftNumber}</b></div>
        </div>

        <div style="padding: 6px 0; border-bottom: 1px dashed #000; font-size: 10px;">
          <div style="display: flex; justify-content: space-between;">
            <span>نقدية العهدة الافتتاحية:</span>
            <b>${openingFloat.toFixed(2)}</b>
          </div>
          <div style="display: flex; justify-content: space-between;">
            <span>المصروفات النثرية المسحوبة:</span>
            <b>-${drawerPayoutsTotal.toFixed(2)}</b>
          </div>
          <div style="display: flex; justify-content: space-between; font-weight: bold; background: #f5f5f5; padding: 2px 0;">
            <span>النقدية المتوقعة بالدرج حالياً:</span>
            <b>${xReport.expectedCash.toFixed(2)}</b>
          </div>
        </div>

        <div style="padding: 6px 0; border-bottom: 1px dashed #000; font-size: 10px;">
          <div style="font-weight: bold; text-align: center; margin-bottom: 4px;">تفصيل طرق الدفع</div>
          <div style="display: flex; justify-content: space-between;">
            <span>كاش نقدي:</span>
            <b>${(xReport.expectedCash - openingFloat + drawerPayoutsTotal).toFixed(2)}</b>
          </div>
          <div style="display: flex; justify-content: space-between;">
            <span>بطاقات بنكية / فيزا:</span>
            <b>${(xReport.visaTotal || 0).toFixed(2)}</b>
          </div>
          ${(xReport.madaTotal || 0) > 0 ? `
          <div style="display: flex; justify-content: space-between;">
            <span>مدى (MADA):</span>
            <b>${(xReport.madaTotal || 0).toFixed(2)}</b>
          </div>` : ''}
          ${(xReport.applePayTotal || 0) > 0 ? `
          <div style="display: flex; justify-content: space-between;">
            <span>Apple Pay:</span>
            <b>${(xReport.applePayTotal || 0).toFixed(2)}</b>
          </div>` : ''}
          ${(xReport.stcPayTotal || 0) > 0 ? `
          <div style="display: flex; justify-content: space-between;">
            <span>STC Pay:</span>
            <b>${(xReport.stcPayTotal || 0).toFixed(2)}</b>
          </div>` : ''}
          ${(xReport.instapayTotal || 0) > 0 ? `
          <div style="display: flex; justify-content: space-between;">
            <span>انستا باي InstaPay:</span>
            <b>${(xReport.instapayTotal || 0).toFixed(2)}</b>
          </div>` : ''}
          ${(xReport.vodafoneCashTotal || 0) > 0 ? `
          <div style="display: flex; justify-content: space-between;">
            <span>فودافون كاش ومحافظ:</span>
            <b>${(xReport.vodafoneCashTotal || 0).toFixed(2)}</b>
          </div>` : ''}
          ${(xReport.fawryTotal || 0) > 0 ? `
          <div style="display: flex; justify-content: space-between;">
            <span>فوري Fawry:</span>
            <b>${(xReport.fawryTotal || 0).toFixed(2)}</b>
          </div>` : ''}
          ${(xReport.creditSalesTotal || 0) > 0 ? `
          <div style="display: flex; justify-content: space-between;">
            <span>آجل / ذمم:</span>
            <b>${(xReport.creditSalesTotal || 0).toFixed(2)}</b>
          </div>` : ''}
          ${(xReport.aggregatorOrdersCount || 0) > 0 ? `
          <div style="padding: 4px 0; border-top: 1px dashed #000; margin-top: 4px;">
            <div style="font-weight: bold; font-size: 9px; color: #333;">منصات التوصيل (جاهز/طلبات) - حساب مستقل:</div>
            <div style="display: flex; justify-content: space-between;">
              <span>مبيعات المنصات (${xReport.aggregatorOrdersCount} طلب):</span>
              <b>${(xReport.aggregatorSalesTotal || 0).toFixed(2)}</b>
            </div>
            <div style="display: flex; justify-content: space-between; color: #777;">
              <span>عمولات المنصات:</span>
              <b>-${(xReport.aggregatorCommissionTotal || 0).toFixed(2)}</b>
            </div>
            <div style="display: flex; justify-content: space-between; font-weight: bold;">
              <span>صافي المستحق للمحل:</span>
              <b>${(xReport.aggregatorNetTotal || 0).toFixed(2)}</b>
            </div>
          </div>` : ''}
        </div>

        <div style="padding: 6px 0; border-bottom: 2px dashed #000; font-size: 10px;">
          <div style="font-weight: bold; text-align: center; margin-bottom: 4px;">الموقف الضريبي والمبيعات</div>
          <div style="display: flex; justify-content: space-between;">
            <span>إجمالي المبيعات النشطة:</span>
            <b>${xReport.totalShiftSales.toFixed(2)}</b>
          </div>
          <div style="display: flex; justify-content: space-between;">
            <span>ضريبة القيمة المضافة المحصلة:</span>
            <b>${(xReport.taxTotalCollected || 0).toFixed(2)}</b>
          </div>
          ${(xReport.serviceChargeCollected || 0) > 0 ? `
          <div style="display: flex; justify-content: space-between;">
            <span>ضريبة الخدمة (Service):</span>
            <b>${(xReport.serviceChargeCollected || 0).toFixed(2)}</b>
          </div>` : ''}
          ${(xReport.taxExemptSalesTotal || 0) > 0 ? `
          <div style="display: flex; justify-content: space-between;">
            <span>المبيعات المعفاة من الضريبة:</span>
            <b>${(xReport.taxExemptSalesTotal || 0).toFixed(2)}</b>
          </div>` : ''}
          <div style="display: flex; justify-content: space-between;">
            <span>عدد الفواتير المنفذة:</span>
            <b>${xReport.ordersCount}</b>
          </div>
          ${(xReport.refundsTotal || 0) > 0 ? `
          <div style="display: flex; justify-content: space-between; color: red;">
            <span>مرتجعات وإشعارات دائنة (${xReport.refundsCount || 0}):</span>
            <b>-${(xReport.refundsTotal || 0).toFixed(2)}</b>
          </div>` : ''}
        </div>

        <div style="text-align: center; font-size: 8px; margin-top: 8px; color: #555;">
          * هذا التقرير استعلامي فقط (تقرير X) ولا يؤثر على استمرار الوردية أو تصفيرها.
        </div>
      </div>
    `;
    printHtmlDocumentViaIframe(html);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
      dir="rtl"
    >
      <div className="relative w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl text-slate-800 space-y-4 animate-in fade-in zoom-in-95 my-auto max-h-[92vh] overflow-y-auto">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-700 font-black">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                <span>تقرير X (استعلام الوردية الحالية اللحظي)</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-800 border border-sky-500/30 font-bold">
                  بدون إغلاق الوردية
                </span>
              </h3>
              <p className="text-[11px] text-slate-600">
                مراجعة دقيقة لإيراد الدرج والضرائب وبوابات الدفع حتى هذه اللحظة مع استمرار العمل
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Header Metadata */}
        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div>
            <span className="text-[10px] text-slate-500 block">الكاشير:</span>
            <strong className="font-bold text-slate-900">{cashierName}</strong>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block">الفرع:</span>
            <strong className="font-bold text-slate-900">{branchName}</strong>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block">التاريخ الهجري:</span>
            <strong className="font-bold text-emerald-800 text-[11px]">{hijriStr}</strong>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block">عدد الفواتير:</span>
            <strong className="font-mono font-black text-slate-900">{xReport.ordersCount} طلب</strong>
          </div>
        </div>

        {/* Drawer Cash Snapshot */}
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-black text-amber-950 flex items-center gap-1.5">
              <Banknote className="h-4 w-4 text-amber-700" />
              <span>النقدية المتوقعة بالدرج (Cash in Drawer):</span>
            </span>
            <span className="text-lg font-black font-mono text-amber-900">
              {formatCurrency(xReport.expectedCash, currency, dialect)}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px] pt-1.5 border-t border-amber-500/20 text-slate-700">
            <div>
              <span className="text-slate-500 block text-[10px]">عهدة البداية:</span>
              <strong className="font-mono font-bold">{formatCurrency(openingFloat, currency, dialect)}</strong>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">مبيعات كاش:</span>
              <strong className="font-mono font-bold text-emerald-800">
                {formatCurrency(xReport.expectedCash - openingFloat + drawerPayoutsTotal, currency, dialect)}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">مصاريف ونثريات:</span>
              <strong className="font-mono font-bold text-rose-700">
                -{formatCurrency(drawerPayoutsTotal, currency, dialect)}
              </strong>
            </div>
          </div>
        </div>

        {/* Payment Methods Breakdown */}
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2 text-xs">
          <div className="font-black text-slate-900 text-xs border-b border-slate-100 pb-1.5 flex items-center justify-between">
            <span>توزيع المقبوضات حسب طرق الدفع:</span>
            <span className="text-[10px] text-slate-500">إجمالي المبيعات: {formatCurrency(xReport.totalShiftSales, currency, dialect)}</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px]">💳 فيزا وبطاقات:</span>
              <strong className="font-mono font-black text-slate-900">
                {formatCurrency(xReport.visaTotal || 0, currency, dialect)}
              </strong>
            </div>

            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px]">💳 مدى (MADA):</span>
              <strong className="font-mono font-black text-green-700">
                {formatCurrency(xReport.madaTotal || 0, currency, dialect)}
              </strong>
            </div>

            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px]">⚡ انستا باي (InstaPay):</span>
              <strong className="font-mono font-black text-violet-700">
                {formatCurrency(xReport.instapayTotal || 0, currency, dialect)}
              </strong>
            </div>

            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px]">🔴 فودافون كاش ومحافظ:</span>
              <strong className="font-mono font-black text-red-700">
                {formatCurrency(xReport.vodafoneCashTotal || 0, currency, dialect)}
              </strong>
            </div>

            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px]"> Apple Pay:</span>
              <strong className="font-mono font-black text-slate-900">
                {formatCurrency(xReport.applePayTotal || 0, currency, dialect)}
              </strong>
            </div>

            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px]">📱 STC Pay:</span>
              <strong className="font-mono font-black text-purple-700">
                {formatCurrency(xReport.stcPayTotal || 0, currency, dialect)}
              </strong>
            </div>

            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px]">🟡 فوري وأمان:</span>
              <strong className="font-mono font-black text-amber-700">
                {formatCurrency((xReport.fawryTotal || 0) + (xReport.amanTotal || 0), currency, dialect)}
              </strong>
            </div>

            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px]">🛍️ تابي وتمارا (تقسيط):</span>
              <strong className="font-mono font-black text-teal-700">
                {formatCurrency((xReport.tabbyTotal || 0) + (xReport.tamaraTotal || 0), currency, dialect)}
              </strong>
            </div>

            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px]">📋 مبيعات آجلة (ذمم):</span>
              <strong className="font-mono font-black text-orange-700">
                {formatCurrency(xReport.creditSalesTotal || 0, currency, dialect)}
              </strong>
            </div>
          </div>
        </div>

        {/* Dedicated Aggregators External Ledger */}
        {(xReport.aggregatorOrdersCount || 0) > 0 && (
          <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-300 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-black text-amber-950 flex items-center gap-1.5">
                <span className="text-sm">🛵</span>
                <span>منصات التوصيل الخارجية (جاهز · طلبات · هنقرستيشن):</span>
              </span>
              <span className="font-mono font-black text-amber-900 bg-amber-200/70 px-2 py-0.5 rounded-md text-[10px]">
                {xReport.aggregatorOrdersCount} طلبات منصات
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px] pt-1.5 border-t border-amber-200">
              <div>
                <span className="text-amber-800 block text-[10px]">إجمالي مبيعات المنصات:</span>
                <strong className="font-mono font-black text-slate-900 text-xs">{formatCurrency(xReport.aggregatorSalesTotal || 0, currency, dialect)}</strong>
              </div>
              <div>
                <span className="text-amber-800 block text-[10px]">عمولات المنصات المستقطعة:</span>
                <strong className="font-mono font-black text-rose-700 text-xs">-{formatCurrency(xReport.aggregatorCommissionTotal || 0, currency, dialect)}</strong>
              </div>
              <div>
                <span className="text-amber-800 block text-[10px]">صافي المستحق للمحل:</span>
                <strong className="font-mono font-black text-emerald-800 text-xs">{formatCurrency(xReport.aggregatorNetTotal || 0, currency, dialect)}</strong>
              </div>
            </div>
            <p className="text-[10px] text-amber-800/90 font-bold">
              * مبيعات المنصات معزولة بالكامل عن صندوق الكاشير ولا تؤثر على عهدة طياري المحل النقدية.
            </p>
          </div>
        )}

        {/* Taxes & Return Summary */}
        <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-black text-emerald-950 flex items-center gap-1.5">
              <Percent className="h-4 w-4 text-emerald-700" />
              <span>الموقف الضريبي للوردية:</span>
            </div>
            <div className="text-[11px] text-emerald-900 mt-0.5 space-x-2 space-x-reverse">
              <span>ضريبة ق.م: <strong className="font-mono font-black">{formatCurrency(xReport.taxTotalCollected || 0, currency, dialect)}</strong></span>
              {(xReport.serviceChargeCollected || 0) > 0 && (
                <span>· خدمة: <strong className="font-mono font-black">{formatCurrency(xReport.serviceChargeCollected || 0, currency, dialect)}</strong></span>
              )}
              {(xReport.taxExemptSalesTotal || 0) > 0 && (
                <span>· معفى: <strong className="font-mono font-black">{formatCurrency(xReport.taxExemptSalesTotal || 0, currency, dialect)}</strong></span>
              )}
            </div>
          </div>

          {(xReport.refundsTotal || 0) > 0 && (
            <div className="text-left font-mono text-[11px] text-rose-700 bg-rose-50 px-2 py-1 rounded-xl border border-rose-200">
              مرتجعات: -{formatCurrency(xReport.refundsTotal || 0, currency, dialect)} ({xReport.refundsCount} فواتير)
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition-colors"
          >
            إغلاق النافذة
          </button>

          <button
            type="button"
            onClick={handlePrintXReport}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#0F4C5C] hover:bg-[#0b3844] text-white transition-all active:scale-95 shadow-md"
          >
            <Printer className="h-4 w-4" />
            <span>طباعة تقرير X على الطابعة الحرارية</span>
          </button>
        </div>
      </div>
    </div>
  );
};
