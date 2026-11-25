import {
  Currency,
  Invoice,
  ReceiptSettings,
  ShiftZReport,
  getCartItemDisplayTitle,
  getCartItemUnitPrice,
} from '../types/Invoice';
import { formatCurrency } from './formatters';
import { multiplyMoney, roundMoney, roundQuantity } from './money';
import {
  getDirectPrinterStatus,
  hasActiveDirectHardware,
  printHtmlDocumentViaIframe,
  printOrderDirectEscPos,
  wrapThermalDocumentHtml,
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
  paperWidth?: '80mm' | '58mm' | 'A4';
}): string {
  const rowsHtml = params.returnedLines
    .map(
      (line) =>
        `<tr><td class="col-item">${escapeHtml(line.name)}</td><td class="col-qty" dir="ltr">${roundQuantity(
          line.quantity
        )}</td><td class="col-total" dir="ltr">${multiplyMoney(
          line.unitPrice,
          line.quantity
        ).toFixed(2)}</td></tr>`
    )
    .join('');

  const bodyHtml = [
    `<div class="receipt-page">`,
    `  <div class="center">`,
    `    <div class="title">${escapeHtml(params.branchName)}</div>`,
    `    <div class="badge-outline">إشعار مرتجع / استبدال رسمي (Credit Note)</div>`,
    `  </div>`,
    `  <div class="hr"></div>`,
    `  <div class="row"><span>الفاتورة الأصلية:</span><span dir="ltr">${escapeHtml(params.originalOrderNumber)}</span></div>`,
    `  <div class="row"><span>تاريخ المرتجع:</span><span dir="ltr">${escapeHtml(new Date().toLocaleString('ar-EG'))}</span></div>`,
    `  <div class="row"><span>الكاشير:</span><span>${escapeHtml(params.cashierName)}</span></div>`,
    `  <div class="row"><span>نوع العملية:</span><span>${escapeHtml(params.modeLabel)}</span></div>`,
    `  <div class="row"><span>السبب:</span><span>${escapeHtml(params.reason)}</span></div>`,
    `  <div class="hr"></div>`,
    `  <table>`,
    `    <colgroup><col style="width:48%" /><col style="width:22%" /><col style="width:30%" /></colgroup>`,
    `    <thead><tr><th class="col-item">الصنف المرتجع</th><th class="col-qty">الكمية</th><th class="col-total">القيمة</th></tr></thead>`,
    `    <tbody>${rowsHtml}</tbody>`,
    `  </table>`,
    `  <div class="total-box"><span>إجمالي قيمة المرتجع:</span><span dir="ltr">-${roundMoney(
      params.totalReturned
    ).toFixed(2)} ج.م</span></div>`,
    `  <div class="hr"></div>`,
    `  <div class="center sub-bold">تم تحديث الرصيد المخزني والدرج آلياً — منظومة حِسبة POS</div>`,
    `  <div class="cutter-feed-space" aria-hidden="true"></div>`,
    `</div>`,
  ].join('\n');

  return wrapThermalDocumentHtml(
    bodyHtml,
    `إشعار مرتجع فاتورة - ${params.originalOrderNumber}`,
    params.paperWidth || '80mm'
  );
}

export function buildInvoice80mmHtml(
  invoice: Invoice,
  settings: ReceiptSettings,
  currency: Currency = 'EGP'
): string {
  const paperWidth = settings.paperWidth || '80mm';
  const rowsHtml = invoice.items
    .map((line) => {
      const unitPrice = getCartItemUnitPrice(line);
      const lineTotal = multiplyMoney(unitPrice, line.quantity);
      const title = escapeHtml(getCartItemDisplayTitle(line));
      return `<tr><td class="col-item">${title}</td><td class="col-qty" dir="ltr">${roundQuantity(
        line.quantity
      )}</td><td class="col-total" dir="ltr">${lineTotal.toFixed(2)}</td></tr>`;
    })
    .join('');

  const bodyHtml = [
    `<div class="receipt-page">`,
    `  <div class="center">`,
    `    <div class="title">${escapeHtml(settings.cafeName)}</div>`,
    settings.cafeSubName ? `<div class="sub">${escapeHtml(settings.cafeSubName)}</div>` : '',
    settings.taxNumber ? `<div class="sub-bold">ض.م: ${escapeHtml(settings.taxNumber)}</div>` : '',
    `  </div>`,
    `  <div class="hr"></div>`,
    `  <div class="row"><span>رقم الفاتورة:</span><span dir="ltr">${escapeHtml(invoice.orderNumber)}</span></div>`,
    `  <div class="row"><span>التوقيت:</span><span dir="ltr">${escapeHtml(invoice.timestamp)}</span></div>`,
    `  <div class="row"><span>الكاشير:</span><span>${escapeHtml(invoice.cashierName)}</span></div>`,
    `  <div class="hr"></div>`,
    `  <table>`,
    `    <colgroup><col style="width:48%" /><col style="width:22%" /><col style="width:30%" /></colgroup>`,
    `    <thead><tr><th class="col-item">الصنف</th><th class="col-qty">الكمية</th><th class="col-total">الإجمالي</th></tr></thead>`,
    `    <tbody>${rowsHtml}</tbody>`,
    `  </table>`,
    `  <div class="hr"></div>`,
    `  <div class="row"><span>المجموع الفرعي:</span><span dir="ltr">${formatCurrency(invoice.subtotal, currency, 'ar')}</span></div>`,
    invoice.discountAmount > 0
      ? `<div class="row"><span>الخصم:</span><span dir="ltr">-${formatCurrency(invoice.discountAmount, currency, 'ar')}</span></div>`
      : '',
    `<div class="row"><span>الضريبة:</span><span dir="ltr">+${formatCurrency(invoice.taxAmount, currency, 'ar')}</span></div>`,
    `<div class="total-box"><span>الإجمالي:</span><span dir="ltr">${formatCurrency(invoice.total, currency, 'ar')}</span></div>`,
    `<div class="hr"></div>`,
    `<div class="center sub-bold">${escapeHtml(settings.footerNote)}</div>`,
    `<div class="cutter-feed-space" aria-hidden="true"></div>`,
    `</div>`,
  ].join('\n');

  return wrapThermalDocumentHtml(bodyHtml, `فاتورة ${invoice.orderNumber}`, paperWidth);
}

export function buildZReport80mmHtml(
  report: ShiftZReport,
  paperWidth: '80mm' | '58mm' | 'A4' = '80mm'
): string {
  const bodyHtml = [
    `<div class="receipt-page">`,
    `  <div class="center">`,
    `    <div class="title">تقرير إقفال الوردية (Z-Report)</div>`,
    `    <div class="badge-outline" dir="ltr">${escapeHtml(report.shiftNumber)}</div>`,
    `    <div class="sub">${escapeHtml(report.branch)} — ${escapeHtml(report.date)}</div>`,
    `  </div>`,
    `  <div class="hr"></div>`,
    `  <div class="row"><span>الكاشير:</span><span>${escapeHtml(report.cashierName)}</span></div>`,
    `  <div class="row"><span>عدد الفواتير:</span><span dir="ltr">${report.ordersCount}</span></div>`,
    `  <div class="hr"></div>`,
    `  <div class="row"><span>عهدة بداية الوردية:</span><span dir="ltr">${roundMoney(report.openingCash).toFixed(2)} ج.م</span></div>`,
    `  <div class="row"><span>صرف النثرية:</span><span dir="ltr">-${roundMoney(report.drawerPayouts || 0).toFixed(2)} ج.م</span></div>`,
    `  <div class="row"><span>الكاش المتوقع بالدرج:</span><span dir="ltr">${roundMoney(report.expectedCash).toFixed(2)} ج.م</span></div>`,
    `  <div class="row"><span>الكاش الفعلي المعدود:</span><span dir="ltr">${roundMoney(report.actualCashCounted).toFixed(2)} ج.م</span></div>`,
    `  <div class="row"><span>مبيعات الفيزا / البطاقة:</span><span dir="ltr">${roundMoney(report.visaTotal).toFixed(2)} ج.م</span></div>`,
    `  <div class="row"><span>مبيعات إنستا باي / المحافظ:</span><span dir="ltr">${roundMoney(report.instapayTotal).toFixed(2)} ج.م</span></div>`,
    `  <div class="total-box"><span>إجمالي مبيعات الوردية:</span><span dir="ltr">${roundMoney(report.totalShiftSales).toFixed(2)} ج.م</span></div>`,
    `  <div class="row"><span>فارق الجرد (العجز/الزيادة):</span><span dir="ltr">${roundMoney(report.difference).toFixed(2)} ج.م</span></div>`,
    `  <div class="cutter-feed-space" aria-hidden="true"></div>`,
    `</div>`,
  ].join('\n');

  return wrapThermalDocumentHtml(
    bodyHtml,
    `تقرير إقفال وردية ${report.shiftNumber}`,
    paperWidth
  );
}

export function printReturnSlip80mm(params: {
  branchName: string;
  originalOrderNumber: string;
  cashierName: string;
  modeLabel: string;
  reason: string;
  returnedLines: ReturnSlipLine[];
  totalReturned: number;
  paperWidth?: '80mm' | '58mm' | 'A4';
}): void {
  const html = buildReturnSlip80mmHtml(params);
  printHtmlDocumentViaIframe(html, { paperWidth: params.paperWidth || '80mm' });
}

export function printZReport80mm(
  report: ShiftZReport,
  paperWidth: '80mm' | '58mm' | 'A4' = '80mm'
): void {
  const html = buildZReport80mmHtml(report, paperWidth);
  printHtmlDocumentViaIframe(html, { paperWidth });
}

export async function printOrderReceipt80mm(
  invoice: Invoice,
  settings: ReceiptSettings,
  currency: Currency = 'EGP'
): Promise<boolean> {
  if (hasActiveDirectHardware() || getDirectPrinterStatus().connected) {
    const directResult = await printOrderDirectEscPos(invoice, settings, currency);
    if (directResult.handledDirectly) return true;
  }
  const html = buildInvoice80mmHtml(invoice, settings, currency);
  printHtmlDocumentViaIframe(html, { paperWidth: settings.paperWidth || '80mm' });
  return true;
}
