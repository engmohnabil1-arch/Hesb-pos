import React from 'react';
import {
  Printer,
  Receipt,
  Clock,
  Percent,
  Banknote,
} from 'lucide-react';
import { Currency, Dialect, Order, ReceiptSettings, ShiftZReport } from '../types';
import { buildShiftReportSnapshot, formatHijriDate } from '../utils/taxAndEInvoicingEngine';
import { formatCurrency } from '../utils/formatters';
import {
  getSavedPrinterConfig,
  printHtmlDocumentViaIframe,
  wrapThermalDocumentHtml,
} from '../utils/directPrinter';
import { addMoney, subtractMoney } from '../utils/money';
import { ModalShell, MetricCell, StatusIndicator } from './ui/SaasPrimitives';

interface ShiftXReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  zReports?: ShiftZReport[];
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
  zReports = [],
  openingFloat,
  drawerPayoutsTotal,
  cashierName,
  branchName,
  currency,
  dialect,
  receiptSettings,
}) => {
  if (!isOpen) return null;

  // Build real-time X-Report snapshot scoped to the current open shift without closing
  const xReport: ShiftZReport = buildShiftReportSnapshot({
    orders,
    zReports,
    openingCash: openingFloat,
    drawerPayouts: drawerPayoutsTotal,
    cashierName,
    branchName,
    shiftNumber: `X-${new Date().getHours()}${new Date().getMinutes()}`,
    isXReport: true,
  });

  const hijriStr = xReport.hijriDate || formatHijriDate(new Date(), 'ar');
  const cashSales = addMoney(
    subtractMoney(xReport.expectedCash, openingFloat),
    drawerPayoutsTotal
  );

  const handlePrintXReport = () => {
    const esc = (raw: string) =>
      String(raw || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const paperWidth: '80mm' | '58mm' =
      receiptSettings?.paperWidth === '58mm' ? '58mm' : '80mm';

    const bodyHtml = [
      `<div class="receipt-page">`,
      `  <div class="center">`,
      `    <div class="title">${esc(receiptSettings?.cafeName || 'حِسبة POS')}</div>`,
      `    <div class="badge-solid">تقرير X — استعلام مبيعات الوردية (بدون إغلاق)</div>`,
      `    <div class="sub" style="margin-top:3px;">${esc(hijriStr)} · ${esc(xReport.date)}</div>`,
      `  </div>`,
      `  <div class="hr"></div>`,
      `  <div class="row"><span>الفرع:</span><span>${esc(branchName)}</span></div>`,
      `  <div class="row"><span>الكاشير:</span><span>${esc(cashierName)}</span></div>`,
      `  <div class="row"><span>رقم الاستعلام:</span><span dir="ltr">${esc(xReport.shiftNumber)}</span></div>`,
      `  <div class="hr"></div>`,
      `  <div class="row"><span>نقدية العهدة الافتتاحية:</span><span dir="ltr">${openingFloat.toFixed(2)}</span></div>`,
      `  <div class="row"><span>المصروفات النثرية المسحوبة:</span><span dir="ltr">-${drawerPayoutsTotal.toFixed(2)}</span></div>`,
      `  <div class="total-box"><span>النقدية المتوقعة بالدرج حالياً:</span><span dir="ltr">${xReport.expectedCash.toFixed(2)}</span></div>`,
      `  <div class="hr"></div>`,
      `  <div class="center sub-bold">تفصيل طرق الدفع</div>`,
      `  <div class="row"><span>كاش نقدي:</span><span dir="ltr">${cashSales.toFixed(2)}</span></div>`,
      `  <div class="row"><span>بطاقات بنكية / فيزا:</span><span dir="ltr">${(xReport.visaTotal || 0).toFixed(2)}</span></div>`,
      (xReport.madaTotal || 0) > 0
        ? `  <div class="row"><span>مدى (MADA):</span><span dir="ltr">${(xReport.madaTotal || 0).toFixed(2)}</span></div>`
        : '',
      (xReport.applePayTotal || 0) > 0
        ? `  <div class="row"><span>Apple Pay:</span><span dir="ltr">${(xReport.applePayTotal || 0).toFixed(2)}</span></div>`
        : '',
      (xReport.stcPayTotal || 0) > 0
        ? `  <div class="row"><span>STC Pay:</span><span dir="ltr">${(xReport.stcPayTotal || 0).toFixed(2)}</span></div>`
        : '',
      (xReport.instapayTotal || 0) > 0
        ? `  <div class="row"><span>انستا باي InstaPay:</span><span dir="ltr">${(xReport.instapayTotal || 0).toFixed(2)}</span></div>`
        : '',
      (xReport.vodafoneCashTotal || 0) > 0
        ? `  <div class="row"><span>فودافون كاش ومحافظ:</span><span dir="ltr">${(xReport.vodafoneCashTotal || 0).toFixed(2)}</span></div>`
        : '',
      (xReport.fawryTotal || 0) > 0
        ? `  <div class="row"><span>فوري Fawry:</span><span dir="ltr">${(xReport.fawryTotal || 0).toFixed(2)}</span></div>`
        : '',
      (xReport.creditSalesTotal || 0) > 0
        ? `  <div class="row"><span>آجل / ذمم:</span><span dir="ltr">${(xReport.creditSalesTotal || 0).toFixed(2)}</span></div>`
        : '',
      (xReport.aggregatorOrdersCount || 0) > 0
        ? [
            `  <div class="hr"></div>`,
            `  <div class="sub-bold">منصات التوصيل (حساب مستقل):</div>`,
            `  <div class="row"><span>مبيعات المنصات (${xReport.aggregatorOrdersCount} طلب):</span><span dir="ltr">${(xReport.aggregatorSalesTotal || 0).toFixed(2)}</span></div>`,
            `  <div class="row"><span>عمولات المنصات:</span><span dir="ltr">-${(xReport.aggregatorCommissionTotal || 0).toFixed(2)}</span></div>`,
            `  <div class="row"><span>صافي المستحق للمحل:</span><span dir="ltr">${(xReport.aggregatorNetTotal || 0).toFixed(2)}</span></div>`,
          ].join('\n')
        : '',
      `  <div class="hr"></div>`,
      `  <div class="center sub-bold">الموقف الضريبي والمبيعات</div>`,
      `  <div class="row"><span>إجمالي المبيعات النشطة:</span><span dir="ltr">${xReport.totalShiftSales.toFixed(2)}</span></div>`,
      `  <div class="row"><span>ضريبة القيمة المضافة المحصلة:</span><span dir="ltr">${(xReport.taxTotalCollected || 0).toFixed(2)}</span></div>`,
      (xReport.serviceChargeCollected || 0) > 0
        ? `  <div class="row"><span>ضريبة الخدمة (Service):</span><span dir="ltr">${(xReport.serviceChargeCollected || 0).toFixed(2)}</span></div>`
        : '',
      (xReport.taxExemptSalesTotal || 0) > 0
        ? `  <div class="row"><span>المبيعات المعفاة من الضريبة:</span><span dir="ltr">${(xReport.taxExemptSalesTotal || 0).toFixed(2)}</span></div>`
        : '',
      `  <div class="row"><span>عدد الفواتير المنفذة:</span><span dir="ltr">${xReport.ordersCount}</span></div>`,
      (xReport.refundsTotal || 0) > 0
        ? `  <div class="row"><span>مرتجعات وإشعارات دائنة (${xReport.refundsCount || 0}):</span><span dir="ltr">-${(xReport.refundsTotal || 0).toFixed(2)}</span></div>`
        : '',
      `  <div class="hr"></div>`,
      `  <div class="center sub">* هذا التقرير استعلامي فقط (تقرير X) ولا يغلق الوردية.</div>`,
      `  <div class="cutter-feed-space" aria-hidden="true"></div>`,
      `</div>`,
    ]
      .filter(Boolean)
      .join('\n');

    const html = wrapThermalDocumentHtml(
      bodyHtml,
      `تقرير X للوردية ${xReport.shiftNumber}`,
      paperWidth
    );
    const printerCfg = getSavedPrinterConfig();
    printHtmlDocumentViaIframe(html, {
      paperWidth,
      printerName: printerCfg.cashierPrinterName || undefined,
    });
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="تقرير X (استعلام الوردية الحالية اللحظي)"
      subtitle="مراجعة دقيقة لإيراد الدرج والضرائب وبوابات الدفع دون إغلاق الوردية"
      icon={<Clock className="h-4 w-4" />}
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-xl text-xs font-semibold text-[#475569] hover:text-[#0F172A] bg-white border border-[#E5E7EB] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            إغلاق النافذة
          </button>

          <button
            type="button"
            onClick={handlePrintXReport}
            className="h-10 flex items-center gap-1.5 px-5 rounded-xl text-xs font-semibold bg-[#0F172A] hover:bg-[#1E293B] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>طباعة تقرير X على الطابعة الحرارية</span>
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Header Metadata */}
        <div className="rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-[11px] text-[#64748B] block">الكاشير</span>
            <strong className="font-bold text-[#0F172A]">{cashierName}</strong>
          </div>
          <div>
            <span className="text-[11px] text-[#64748B] block">الفرع</span>
            <strong className="font-bold text-[#0F172A]">{branchName}</strong>
          </div>
          <div>
            <span className="text-[11px] text-[#64748B] block">التاريخ الهجري</span>
            <strong className="font-semibold text-emerald-700 text-[11px]">{hijriStr}</strong>
          </div>
          <div className="flex flex-col items-start">
            <span className="text-[11px] text-[#64748B] block">الحالة · الفواتير</span>
            <StatusIndicator tone="info" label={`${xReport.ordersCount} طلب (مفتوحة)`} />
          </div>
        </div>

        {/* Drawer Cash KPI Strip */}
        <div className="rounded-2xl border border-[#E5E7EB] overflow-hidden grid grid-cols-1 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#E5E7EB]">
          <MetricCell
            tone="obsidian"
            icon={<Banknote className="h-4 w-4" />}
            label="النقدية المتوقعة بالدرج"
            value={formatCurrency(xReport.expectedCash, currency, dialect)}
          />
          <MetricCell
            label="عهدة البداية"
            value={formatCurrency(openingFloat, currency, dialect)}
          />
          <MetricCell
            tone="success"
            label="مبيعات كاش"
            value={formatCurrency(cashSales, currency, dialect)}
          />
          <MetricCell
            tone="danger"
            label="مصاريف ونثريات"
            value={`-${formatCurrency(drawerPayoutsTotal, currency, dialect)}`}
          />
        </div>

        {/* Payment Methods Breakdown */}
        <div className="md3-card p-4 space-y-3 text-xs">
          <div className="font-extrabold text-[#0F172A] text-xs border-b border-[#E5E7EB] pb-2.5 flex items-center justify-between gap-2 flex-wrap">
            <span>توزيع المقبوضات حسب طرق الدفع</span>
            <span className="text-[11px] font-medium text-[#64748B]">
              إجمالي المبيعات:{' '}
              <span className="font-mono tabular-nums font-bold text-[#0F172A]">
                {formatCurrency(xReport.totalShiftSales, currency, dialect)}
              </span>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[11px]">
            {[
              { label: 'فيزا وبطاقات', val: xReport.visaTotal || 0, tone: 'text-[#0F172A]' },
              { label: 'مدى (MADA)', val: xReport.madaTotal || 0, tone: 'text-emerald-700' },
              { label: 'انستا باي (InstaPay)', val: xReport.instapayTotal || 0, tone: 'text-violet-700' },
              { label: 'فودافون كاش ومحافظ', val: xReport.vodafoneCashTotal || 0, tone: 'text-rose-700' },
              { label: 'Apple Pay', val: xReport.applePayTotal || 0, tone: 'text-[#0F172A]' },
              { label: 'STC Pay', val: xReport.stcPayTotal || 0, tone: 'text-violet-700' },
              { label: 'فوري وأمان', val: addMoney(xReport.fawryTotal || 0, xReport.amanTotal || 0), tone: 'text-amber-700' },
              { label: 'تابي وتمارا (تقسيط)', val: addMoney(xReport.tabbyTotal || 0, xReport.tamaraTotal || 0), tone: 'text-teal-700' },
              { label: 'مبيعات آجلة (ذمم)', val: xReport.creditSalesTotal || 0, tone: 'text-orange-700' },
            ].map((pm) => (
              <div key={pm.label} className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB]">
                <span className="text-[#64748B] block text-[10px] mb-0.5">{pm.label}</span>
                <strong className={`font-mono tabular-nums font-bold ${pm.tone}`}>
                  {formatCurrency(pm.val, currency, dialect)}
                </strong>
              </div>
            ))}
          </div>
        </div>

        {/* Dedicated Aggregators External Ledger */}
        {(xReport.aggregatorOrdersCount || 0) > 0 && (
          <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-bold text-amber-950 flex items-center gap-1.5">
                <Receipt className="h-4 w-4 text-amber-700 shrink-0" />
                <span>منصات التوصيل الخارجية (جاهز · طلبات · هنقرستيشن)</span>
              </span>
              <span className="font-mono tabular-nums font-semibold text-amber-900 text-[11px]">
                {xReport.aggregatorOrdersCount} طلبات منصات
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px] pt-2 border-t border-amber-200">
              <div>
                <span className="text-amber-800 block text-[10px]">إجمالي مبيعات المنصات</span>
                <strong className="font-mono tabular-nums font-bold text-[#0F172A] text-xs">{formatCurrency(xReport.aggregatorSalesTotal || 0, currency, dialect)}</strong>
              </div>
              <div>
                <span className="text-amber-800 block text-[10px]">عمولات المنصات المستقطعة</span>
                <strong className="font-mono tabular-nums font-bold text-rose-700 text-xs">-{formatCurrency(xReport.aggregatorCommissionTotal || 0, currency, dialect)}</strong>
              </div>
              <div>
                <span className="text-amber-800 block text-[10px]">صافي المستحق للمحل</span>
                <strong className="font-mono tabular-nums font-bold text-emerald-700 text-xs">{formatCurrency(xReport.aggregatorNetTotal || 0, currency, dialect)}</strong>
              </div>
            </div>
            <p className="text-[10px] text-amber-800 font-medium">
              * مبيعات المنصات معزولة بالكامل عن صندوق الكاشير ولا تؤثر على عهدة طياري المحل النقدية.
            </p>
          </div>
        )}

        {/* Taxes & Return Summary */}
        <div className="rounded-2xl bg-[#F8FAFC] border border-[#E5E7EB] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-extrabold text-[#0F172A] flex items-center gap-1.5">
              <Percent className="h-4 w-4 text-emerald-700" />
              <span>الموقف الضريبي للوردية</span>
            </div>
            <div className="text-[11px] text-[#475569] mt-1 flex flex-wrap items-center gap-2">
              <span>ضريبة ق.م: <strong className="font-mono tabular-nums font-bold text-[#0F172A]">{formatCurrency(xReport.taxTotalCollected || 0, currency, dialect)}</strong></span>
              {(xReport.serviceChargeCollected || 0) > 0 && (
                <span>· خدمة: <strong className="font-mono tabular-nums font-bold text-[#0F172A]">{formatCurrency(xReport.serviceChargeCollected || 0, currency, dialect)}</strong></span>
              )}
              {(xReport.taxExemptSalesTotal || 0) > 0 && (
                <span>· معفى: <strong className="font-mono tabular-nums font-bold text-[#0F172A]">{formatCurrency(xReport.taxExemptSalesTotal || 0, currency, dialect)}</strong></span>
              )}
            </div>
          </div>

          {(xReport.refundsTotal || 0) > 0 && (
            <StatusIndicator
              tone="danger"
              label={`مرتجعات: -${formatCurrency(xReport.refundsTotal || 0, currency, dialect)} (${xReport.refundsCount} فواتير)`}
            />
          )}
        </div>
      </div>
    </ModalShell>
  );
};
