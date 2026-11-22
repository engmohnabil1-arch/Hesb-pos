import {
  Currency,
  Invoice,
  ReceiptSettings,
  ShiftZReport,
  getCartItemDisplayTitle,
  getCartItemUnitPrice,
} from '../types/Invoice';
import { formatCurrency } from './formatters';
import { multiplyMoney, roundMoney } from './money';
import {
  getDirectPrinterStatus,
  printHtmlDocumentViaIframe,
  printOrderDirectEscPos,
} from './directPrinter';

export interface ReturnSlipLine {
  name: string;
  quantity: number;
  unitPrice: number;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildReturnSlip80mmHtml(params: {
  branchName: string;
  originalOrderNumber: string;
  cashierName: string;
  modeLabel: string;
  reason: string;
  returnedLines: ReturnSlipLine[];
  totalReturned: number;
}): string {
  const rowsHtml = params.returnedLines
    .map(
      (line) =>
        `<tr><td style="word-break:break-word;">${escapeHtml(line.name)}</td><td style="text-align:center;white-space:nowrap;">${line.quantity}</td><td style="text-align:left;font-family:monospace;white-space:nowrap;">${multiplyMoney(
          line.unitPrice,
          line.quantity
        ).toFixed(2)}</td></tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>إشعار مرتجع فاتورة - ${escapeHtml(params.originalOrderNumber)}</title>
  <style>
    @page { size: 80mm auto; margin: 0mm; }
    * { box-sizing: border-box; font-family: 'Cairo', 'Tajawal', Tahoma, sans-serif; color: #000 !important; }
    html, body { margin: 0; padding: 0; width: 100%; background: #fff; font-size: 11px; }
    .sheet { width: 66mm; max-width: 100%; margin: 0 auto; padding: 3mm 2.5mm; overflow: hidden; }
    .header { text-align: center; border-bottom: 1.5px dashed #000; padding-bottom: 6px; margin-bottom: 6px; }
    .store { font-size: 14px; font-weight: 900; }
    .badge { display: inline-block; border: 1.5px solid #000; padding: 2px 7px; border-radius: 4px; font-weight: 900; font-size: 11px; margin-top: 4px; }
    .row { display: flex; justify-content: space-between; gap: 6px; margin: 3px 0; font-size: 10.5px; }
    table { width: 100%; table-layout: fixed; border-collapse: collapse; margin: 6px 0; font-size: 10.5px; }
    th, td { border-bottom: 1px dashed #666; padding: 4px 2px; text-align: right; }
    .total { display: flex; justify-content: space-between; font-size: 13px; font-weight: 900; border-top: 2px solid #000; padding-top: 5px; margin-top: 6px; }
    .footer { text-align: center; font-size: 9.5px; border-top: 1px dashed #000; padding-top: 6px; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="store">${escapeHtml(params.branchName)}</div>
      <div class="badge">إشعار مرتجع / استبدال رسمي (Credit Note)</div>
    </div>
    <div class="row"><span>الفاتورة الأصلية:</span><strong style="font-family:monospace">${escapeHtml(params.originalOrderNumber)}</strong></div>
    <div class="row"><span>تاريخ المرتجع:</span><strong style="font-family:monospace">${new Date().toLocaleString('ar-EG')}</strong></div>
    <div class="row"><span>الكاشير:</span><strong>${escapeHtml(params.cashierName)}</strong></div>
    <div class="row"><span>نوع العملية:</span><strong>${escapeHtml(params.modeLabel)}</strong></div>
    <div class="row"><span>السبب:</span><strong>${escapeHtml(params.reason)}</strong></div>
    <table>
      <colgroup><col style="width:52%" /><col style="width:20%" /><col style="width:28%" /></colgroup>
      <thead><tr><th>الصنف المرتجع</th><th style="text-align:center">الكمية</th><th style="text-align:left">القيمة</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div class="total"><span>إجمالي قيمة المرتجع:</span><span style="font-family:monospace">-${roundMoney(
      params.totalReturned
    ).toFixed(2)} ج.م</span></div>
    <div class="footer">تم تحديث الرصيد المخزني والدرج آلياً — منظومة حِسبة POS</div>
  </div>
</body>
</html>`;
}

export function buildInvoice80mmHtml(
  invoice: Invoice,
  settings: ReceiptSettings,
  currency: Currency = 'EGP'
): string {
  const safeSheetW = settings.paperWidth === '58mm' ? '45mm' : '66mm';
  const rowsHtml = invoice.items
    .map((line) => {
      const unitPrice = getCartItemUnitPrice(line);
      const lineTotal = multiplyMoney(unitPrice, line.quantity);
      const title = escapeHtml(getCartItemDisplayTitle(line));
      return `<tr><td style="word-break:break-word;">${title}</td><td style="text-align:center;white-space:nowrap;">${line.quantity}</td><td style="text-align:left;font-family:monospace;white-space:nowrap;">${lineTotal.toFixed(
        2
      )}</td></tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>فاتورة ${escapeHtml(invoice.orderNumber)}</title>
  <style>
    @page { size: ${settings.paperWidth || '80mm'} auto; margin: 0mm; }
    * { box-sizing: border-box; font-family: 'Cairo', 'Tajawal', Tahoma, sans-serif; color: #000 !important; }
    html, body { margin: 0; padding: 0; width: 100%; background: #fff; font-size: 11px; }
    .sheet { width: ${safeSheetW}; max-width: 100%; margin: 0 auto; padding: 3mm 2.5mm; overflow: hidden; }
    .header { text-align: center; border-bottom: 1.5px dashed #000; padding-bottom: 6px; margin-bottom: 6px; }
    .store { font-size: 14px; font-weight: 900; }
    .row { display: flex; justify-content: space-between; gap: 6px; margin: 3px 0; font-size: 10.5px; }
    table { width: 100%; table-layout: fixed; border-collapse: collapse; margin: 6px 0; font-size: 10.5px; }
    th, td { border-bottom: 1px dashed #666; padding: 4px 2px; text-align: right; }
    .total { display: flex; justify-content: space-between; font-size: 13px; font-weight: 900; border-top: 2px solid #000; padding-top: 5px; margin-top: 6px; }
    .footer { text-align: center; font-size: 9.5px; border-top: 1px dashed #000; padding-top: 6px; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="store">${escapeHtml(settings.cafeName)}</div>
      ${settings.cafeSubName ? `<div>${escapeHtml(settings.cafeSubName)}</div>` : ''}
      <div>ض.م: ${escapeHtml(settings.taxNumber)}</div>
    </div>
    <div class="row"><span>رقم الفاتورة:</span><strong style="font-family:monospace">${escapeHtml(invoice.orderNumber)}</strong></div>
    <div class="row"><span>التوقيت:</span><strong>${escapeHtml(invoice.timestamp)}</strong></div>
    <div class="row"><span>الكاشير:</span><strong>${escapeHtml(invoice.cashierName)}</strong></div>
    <table>
      <colgroup><col style="width:52%" /><col style="width:20%" /><col style="width:28%" /></colgroup>
      <thead><tr><th>الصنف</th><th style="text-align:center">الكمية</th><th style="text-align:left">الإجمالي</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div class="row"><span>المجموع الفرعي:</span><span>${formatCurrency(invoice.subtotal, currency, 'ar')}</span></div>
    ${
      invoice.discountAmount > 0
        ? `<div class="row"><span>الخصم:</span><span>-${formatCurrency(invoice.discountAmount, currency, 'ar')}</span></div>`
        : ''
    }
    <div class="row"><span>الضريبة:</span><span>+${formatCurrency(invoice.taxAmount, currency, 'ar')}</span></div>
    <div class="total"><span>الإجمالي:</span><span>${formatCurrency(invoice.total, currency, 'ar')}</span></div>
    <div class="footer">${escapeHtml(settings.footerNote)}</div>
  </div>
</body>
</html>`;
}

export function buildZReport80mmHtml(report: ShiftZReport): string {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>تقرير إقفال وردية ${escapeHtml(report.shiftNumber)}</title>
  <style>
    @page { size: 80mm auto; margin: 0mm; }
    * { box-sizing: border-box; font-family: 'Cairo', 'Tajawal', Tahoma, sans-serif; color: #000 !important; }
    html, body { margin: 0; padding: 0; width: 100%; background: #fff; font-size: 11px; }
    .sheet { width: 66mm; max-width: 100%; margin: 0 auto; padding: 3mm 2.5mm; overflow: hidden; }
    .header { text-align: center; border-bottom: 1.5px dashed #000; padding-bottom: 6px; margin-bottom: 6px; }
    .row { display: flex; justify-content: space-between; gap: 6px; margin: 4px 0; font-size: 10.5px; }
    .total { border-top: 2px solid #000; padding-top: 5px; margin-top: 6px; font-weight: 900; font-size: 12.5px; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <strong>تقرير إقفال الوردية (Z-Report)</strong>
      <div style="font-family:monospace">${escapeHtml(report.shiftNumber)}</div>
      <div>${escapeHtml(report.branch)} — ${escapeHtml(report.date)}</div>
    </div>
    <div class="row"><span>الكاشير:</span><strong>${escapeHtml(report.cashierName)}</strong></div>
    <div class="row"><span>عدد الفواتير:</span><strong>${report.ordersCount}</strong></div>
    <div class="row"><span>عهدة بداية الوردية:</span><span>${report.openingCash.toFixed(2)} ج.م</span></div>
    <div class="row"><span>صرف النثرية:</span><span>-${(report.drawerPayouts || 0).toFixed(2)} ج.م</span></div>
    <div class="row"><span>الكاش المتوقع بالدرج:</span><span>${report.expectedCash.toFixed(2)} ج.م</span></div>
    <div class="row"><span>الكاش الفعلي المعدود:</span><span>${report.actualCashCounted.toFixed(2)} ج.م</span></div>
    <div class="row"><span>مبيعات الفيزا / البطاقة:</span><span>${report.visaTotal.toFixed(2)} ج.م</span></div>
    <div class="row"><span>مبيعات إنستا باي / المحافظ:</span><span>${report.instapayTotal.toFixed(2)} ج.م</span></div>
    <div class="total"><span>إجمالي مبيعات الوردية:</span><span>${report.totalShiftSales.toFixed(2)} ج.م</span></div>
    <div class="row"><span>فارق الجرد (العجز/الزيادة):</span><strong>${report.difference.toFixed(2)} ج.م</strong></div>
  </div>
</body>
</html>`;
}

export function printReturnSlip80mm(params: {
  branchName: string;
  originalOrderNumber: string;
  cashierName: string;
  modeLabel: string;
  reason: string;
  returnedLines: ReturnSlipLine[];
  totalReturned: number;
}): void {
  const html = buildReturnSlip80mmHtml(params);
  printHtmlDocumentViaIframe(html);
}

export function printZReport80mm(report: ShiftZReport): void {
  const html = buildZReport80mmHtml(report);
  printHtmlDocumentViaIframe(html);
}

export async function printOrderReceipt80mm(
  invoice: Invoice,
  settings: ReceiptSettings,
  currency: Currency = 'EGP'
): Promise<boolean> {
  if (getDirectPrinterStatus().connected) {
    const directResult = await printOrderDirectEscPos(invoice, settings, currency);
    return directResult.handledDirectly;
  }
  const html = buildInvoice80mmHtml(invoice, settings, currency);
  printHtmlDocumentViaIframe(html);
  return true;
}
