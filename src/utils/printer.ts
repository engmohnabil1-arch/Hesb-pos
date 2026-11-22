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
        `<tr><td>${line.name}</td><td style="text-align:center">${line.quantity}</td><td style="text-align:left;font-family:monospace">${multiplyMoney(
          line.unitPrice,
          line.quantity
        ).toFixed(2)}</td></tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>إشعار مرتجع فاتورة - ${params.originalOrderNumber}</title>
  <style>
    @page { size: 80mm auto; margin: 2mm; }
    * { box-sizing: border-box; font-family: 'Cairo', 'Tajawal', Tahoma, sans-serif; }
    body { margin: 0; padding: 6px; width: 76mm; color: #000; background: #fff; font-size: 12px; }
    .header { text-align: center; border-bottom: 2px dashed #000; padding-bottom: 6px; margin-bottom: 6px; }
    .store { font-size: 15px; font-weight: 900; }
    .badge { display: inline-block; border: 1.5px solid #000; padding: 2px 8px; border-radius: 4px; font-weight: 900; font-size: 12px; margin-top: 4px; }
    .row { display: flex; justify-content: space-between; margin: 3px 0; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; margin: 6px 0; font-size: 11px; }
    th, td { border-bottom: 1px dashed #888; padding: 4px 2px; text-align: right; }
    .total { display: flex; justify-content: space-between; font-size: 14px; font-weight: 900; border-top: 2px solid #000; padding-top: 5px; margin-top: 6px; }
    .footer { text-align: center; font-size: 10px; border-top: 1px dashed #000; padding-top: 6px; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="header">
    <div class="store">${params.branchName}</div>
    <div class="badge">إشعار مرتجع / استبدال رسمي (Credit Note)</div>
  </div>
  <div class="row"><span>الفاتورة الأصلية:</span><strong style="font-family:monospace">${params.originalOrderNumber}</strong></div>
  <div class="row"><span>تاريخ المرتجع:</span><strong style="font-family:monospace">${new Date().toLocaleString('ar-EG')}</strong></div>
  <div class="row"><span>الكاشير:</span><strong>${params.cashierName}</strong></div>
  <div class="row"><span>نوع العملية:</span><strong>${params.modeLabel}</strong></div>
  <div class="row"><span>السبب:</span><strong>${params.reason}</strong></div>
  <table>
    <thead><tr><th>الصنف المرتجع</th><th style="text-align:center">الكمية</th><th style="text-align:left">القيمة</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="total"><span>إجمالي قيمة المرتجع:</span><span style="font-family:monospace">-${roundMoney(
    params.totalReturned
  ).toFixed(2)} ج.م</span></div>
  <div class="footer">تم تحديث الرصيد المخزني والدرج آلياً — منظومة حِسبة POS</div>
</body>
</html>`;
}

export function buildInvoice80mmHtml(
  invoice: Invoice,
  settings: ReceiptSettings,
  currency: Currency = 'EGP'
): string {
  const rowsHtml = invoice.items
    .map((line) => {
      const unitPrice = getCartItemUnitPrice(line);
      const lineTotal = multiplyMoney(unitPrice, line.quantity);
      const title = getCartItemDisplayTitle(line);
      return `<tr><td>${title}</td><td style="text-align:center">${line.quantity}</td><td style="text-align:left;font-family:monospace">${lineTotal.toFixed(
        2
      )}</td></tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>فاتورة ${invoice.orderNumber}</title>
  <style>
    @page { size: ${settings.paperWidth || '80mm'} auto; margin: 2mm; }
    * { box-sizing: border-box; font-family: 'Cairo', 'Tajawal', Tahoma, sans-serif; }
    body { margin: 0; padding: 6px; width: ${settings.paperWidth === '58mm' ? '54mm' : '76mm'}; color: #000; background: #fff; font-size: 12px; }
    .header { text-align: center; border-bottom: 2px dashed #000; padding-bottom: 6px; margin-bottom: 6px; }
    .store { font-size: 15px; font-weight: 900; }
    .row { display: flex; justify-content: space-between; margin: 3px 0; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; margin: 6px 0; font-size: 11px; }
    th, td { border-bottom: 1px dashed #888; padding: 4px 2px; text-align: right; }
    .total { display: flex; justify-content: space-between; font-size: 14px; font-weight: 900; border-top: 2px solid #000; padding-top: 5px; margin-top: 6px; }
    .footer { text-align: center; font-size: 10px; border-top: 1px dashed #000; padding-top: 6px; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="header">
    <div class="store">${settings.cafeName}</div>
    ${settings.cafeSubName ? `<div>${settings.cafeSubName}</div>` : ''}
    <div>ض.م: ${settings.taxNumber}</div>
  </div>
  <div class="row"><span>رقم الفاتورة:</span><strong style="font-family:monospace">${invoice.orderNumber}</strong></div>
  <div class="row"><span>التوقيت:</span><strong>${invoice.timestamp}</strong></div>
  <div class="row"><span>الكاشير:</span><strong>${invoice.cashierName}</strong></div>
  <table>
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
  <div class="footer">${settings.footerNote}</div>
</body>
</html>`;
}

export function buildZReport80mmHtml(report: ShiftZReport): string {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>تقرير إقفال وردية ${report.shiftNumber}</title>
  <style>
    @page { size: 80mm auto; margin: 2mm; }
    * { box-sizing: border-box; font-family: 'Cairo', 'Tajawal', Tahoma, sans-serif; }
    body { margin: 0; padding: 6px; width: 76mm; color: #000; background: #fff; font-size: 12px; }
    .header { text-align: center; border-bottom: 2px dashed #000; padding-bottom: 6px; margin-bottom: 6px; }
    .row { display: flex; justify-content: space-between; margin: 4px 0; font-size: 11px; }
    .total { border-top: 2px solid #000; padding-top: 5px; margin-top: 6px; font-weight: 900; font-size: 13px; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <strong>تقرير إقفال الوردية (Z-Report)</strong>
    <div style="font-family:monospace">${report.shiftNumber}</div>
    <div>${report.branch} — ${report.date}</div>
  </div>
  <div class="row"><span>الكاشير:</span><strong>${report.cashierName}</strong></div>
  <div class="row"><span>عدد الفواتير:</span><strong>${report.ordersCount}</strong></div>
  <div class="row"><span>عهدة بداية الوردية:</span><span>${report.openingCash.toFixed(2)} ج.م</span></div>
  <div class="row"><span>صرف النثرية:</span><span>-${(report.drawerPayouts || 0).toFixed(2)} ج.م</span></div>
  <div class="row"><span>الكاش المتوقع بالدرج:</span><span>${report.expectedCash.toFixed(2)} ج.م</span></div>
  <div class="row"><span>الكاش الفعلي المعدود:</span><span>${report.actualCashCounted.toFixed(2)} ج.م</span></div>
  <div class="row"><span>مبيعات الفيزا / البطاقة:</span><span>${report.visaTotal.toFixed(2)} ج.م</span></div>
  <div class="row"><span>مبيعات إنستا باي / المحافظ:</span><span>${report.instapayTotal.toFixed(2)} ج.م</span></div>
  <div class="total"><span>إجمالي مبيعات الوردية:</span><span>${report.totalShiftSales.toFixed(2)} ج.م</span></div>
  <div class="row"><span>فارق الجرد (العجز/الزيادة):</span><strong>${report.difference.toFixed(2)} ج.م</strong></div>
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
