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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-5 overflow-y-auto"
      dir="rtl"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تقرير X استعلام الوردية الحالية"
        className="relative w-full max-w-xl rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl text-slate-800 space-y-4 my-auto max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                <span>تقرير X (استعلام الوردية الحالية اللحظي)</span>
                <span className="text-xs font-medium text-sky-700">
                  · بدون إغلاق الوردية
                </span>
              </h3>
              <p className="text-[11px] text-slate-500">
                مراجعة دقيقة لإيراد الدرج والضرائب وبوابات الدفع حتى هذه اللحظة مع استمرار العمل
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Header Metadata */}
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div>
            <span className="text-[10px] text-slate-500 block">الكاشير:</span>
            <strong className="font-semibold text-slate-900">{cashierName}</strong>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block">الفرع:</span>
            <strong className="font-semibold text-slate-900">{branchName}</strong>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block">التاريخ الهجري:</span>
            <strong className="font-semibold text-emerald-700 text-[11px]">{hijriStr}</strong>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block">عدد الفواتير:</span>
            <strong className="font-mono tabular-nums font-bold text-slate-900">{xReport.ordersCount} طلب</strong>
          </div>
        </div>

        {/* Drawer Cash Snapshot */}
        <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-amber-950 flex items-center gap-1.5">
              <Banknote className="h-4 w-4 text-amber-700" />
              <span>النقدية المتوقعة بالدرج (Cash in Drawer):</span>
            </span>
            <span className="text-lg font-bold font-mono tabular-nums text-amber-900">
              {formatCurrency(xReport.expectedCash, currency, dialect)}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px] pt-2 border-t border-amber-200 text-slate-700">
            <div>
              <span className="text-slate-500 block text-[10px]">عهدة البداية:</span>
              <strong className="font-mono tabular-nums font-semibold">{formatCurrency(openingFloat, currency, dialect)}</strong>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">مبيعات كاش:</span>
              <strong className="font-mono tabular-nums font-semibold text-emerald-700">
                {formatCurrency(xReport.expectedCash - openingFloat + drawerPayoutsTotal, currency, dialect)}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">مصاريف ونثريات:</span>
              <strong className="font-mono tabular-nums font-semibold text-rose-700">
                -{formatCurrency(drawerPayoutsTotal, currency, dialect)}
              </strong>
            </div>
          </div>
        </div>

        {/* Payment Methods Breakdown */}
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5 text-xs">
          <div className="font-bold text-slate-900 text-xs border-b border-slate-100 pb-2 flex items-center justify-between gap-2 flex-wrap">
            <span>توزيع المقبوضات حسب طرق الدفع:</span>
            <span className="text-[11px] font-medium text-slate-500">
              إجمالي المبيعات:{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-800">
                {formatCurrency(xReport.totalShiftSales, currency, dialect)}
              </span>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px] mb-0.5">فيزا وبطاقات</span>
              <strong className="font-mono tabular-nums font-bold text-slate-900">
                {formatCurrency(xReport.visaTotal || 0, currency, dialect)}
              </strong>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px] mb-0.5">مدى (MADA)</span>
              <strong className="font-mono tabular-nums font-bold text-emerald-700">
                {formatCurrency(xReport.madaTotal || 0, currency, dialect)}
              </strong>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px] mb-0.5">انستا باي (InstaPay)</span>
              <strong className="font-mono tabular-nums font-bold text-violet-700">
                {formatCurrency(xReport.instapayTotal || 0, currency, dialect)}
              </strong>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px] mb-0.5">فودافون كاش ومحافظ</span>
              <strong className="font-mono tabular-nums font-bold text-rose-700">
                {formatCurrency(xReport.vodafoneCashTotal || 0, currency, dialect)}
              </strong>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px] mb-0.5">Apple Pay</span>
              <strong className="font-mono tabular-nums font-bold text-slate-900">
                {formatCurrency(xReport.applePayTotal || 0, currency, dialect)}
              </strong>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px] mb-0.5">STC Pay</span>
              <strong className="font-mono tabular-nums font-bold text-violet-700">
                {formatCurrency(xReport.stcPayTotal || 0, currency, dialect)}
              </strong>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px] mb-0.5">فوري وأمان</span>
              <strong className="font-mono tabular-nums font-bold text-amber-700">
                {formatCurrency((xReport.fawryTotal || 0) + (xReport.amanTotal || 0), currency, dialect)}
              </strong>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px] mb-0.5">تابي وتمارا (تقسيط)</span>
              <strong className="font-mono tabular-nums font-bold text-teal-700">
                {formatCurrency((xReport.tabbyTotal || 0) + (xReport.tamaraTotal || 0), currency, dialect)}
              </strong>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px] mb-0.5">مبيعات آجلة (ذمم)</span>
              <strong className="font-mono tabular-nums font-bold text-orange-700">
                {formatCurrency(xReport.creditSalesTotal || 0, currency, dialect)}
              </strong>
            </div>
          </div>
        </div>

        {/* Dedicated Aggregators External Ledger */}
        {(xReport.aggregatorOrdersCount || 0) > 0 && (
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-bold text-amber-950 flex items-center gap-1.5">
                <Receipt className="h-4 w-4 text-amber-700 shrink-0" />
                <span>منصات التوصيل الخارجية (جاهز · طلبات · هنقرستيشن):</span>
              </span>
              <span className="font-mono tabular-nums font-semibold text-amber-900 text-[11px]">
                {xReport.aggregatorOrdersCount} طلبات منصات
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px] pt-2 border-t border-amber-200">
              <div>
                <span className="text-amber-800 block text-[10px]">إجمالي مبيعات المنصات:</span>
                <strong className="font-mono tabular-nums font-bold text-slate-900 text-xs">{formatCurrency(xReport.aggregatorSalesTotal || 0, currency, dialect)}</strong>
              </div>
              <div>
                <span className="text-amber-800 block text-[10px]">عمولات المنصات المستقطعة:</span>
                <strong className="font-mono tabular-nums font-bold text-rose-700 text-xs">-{formatCurrency(xReport.aggregatorCommissionTotal || 0, currency, dialect)}</strong>
              </div>
              <div>
                <span className="text-amber-800 block text-[10px]">صافي المستحق للمحل:</span>
                <strong className="font-mono tabular-nums font-bold text-emerald-700 text-xs">{formatCurrency(xReport.aggregatorNetTotal || 0, currency, dialect)}</strong>
              </div>
            </div>
            <p className="text-[10px] text-amber-800 font-medium">
              * مبيعات المنصات معزولة بالكامل عن صندوق الكاشير ولا تؤثر على عهدة طياري المحل النقدية.
            </p>
          </div>
        )}

        {/* Taxes & Return Summary */}
        <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-bold text-emerald-950 flex items-center gap-1.5">
              <Percent className="h-4 w-4 text-emerald-700" />
              <span>الموقف الضريبي للوردية:</span>
            </div>
            <div className="text-[11px] text-emerald-900 mt-0.5 space-x-2 space-x-reverse">
              <span>ضريبة ق.م: <strong className="font-mono tabular-nums font-bold">{formatCurrency(xReport.taxTotalCollected || 0, currency, dialect)}</strong></span>
              {(xReport.serviceChargeCollected || 0) > 0 && (
                <span>· خدمة: <strong className="font-mono tabular-nums font-bold">{formatCurrency(xReport.serviceChargeCollected || 0, currency, dialect)}</strong></span>
              )}
              {(xReport.taxExemptSalesTotal || 0) > 0 && (
                <span>· معفى: <strong className="font-mono tabular-nums font-bold">{formatCurrency(xReport.taxExemptSalesTotal || 0, currency, dialect)}</strong></span>
              )}
            </div>
          </div>

          {(xReport.refundsTotal || 0) > 0 && (
            <div className="text-left font-mono tabular-nums text-[11px] text-rose-700 bg-rose-50 px-2.5 py-1 rounded-md border border-rose-200 font-semibold">
              مرتجعات: -{formatCurrency(xReport.refundsTotal || 0, currency, dialect)} ({xReport.refundsCount} فواتير)
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            إغلاق النافذة
          </button>

          <button
            type="button"
            onClick={handlePrintXReport}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>طباعة تقرير X على الطابعة الحرارية</span>
          </button>
        </div>
      </div>
    </div>
  );
};
