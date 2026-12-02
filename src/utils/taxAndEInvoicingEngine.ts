/**
 * taxAndEInvoicingEngine.ts
 * محرك الفوترة الإلكترونية المصرية (ETA) والسعودية (ZATCA Phase 1 & 2)
 * ونظام الضرائب المرن وطرق الدفع الخليجية والمصرية وتقارير X & Z والتاريخ الهجري
 */

import { sha256 } from '@noble/hashes/sha2.js';
import {
  CartItem,
  Order,
  ReceiptSettings,
  ShiftZReport,
  getCartItemDisplayTitle,
  getCartItemUnitPrice,
} from '../types';
import {
  addMoney,
  calculateInvoiceTotals,
  multiplyMoney,
  percentOfMoney,
  roundMoney,
  subtractMoney,
  sumMoney,
} from './money';
import {
  getEffectiveOrderTax,
  getEffectiveOrderTotal,
  getLastClosedShiftTimestampMs,
  getOrderCreditReceivable,
  resolveInvoiceTimestampMs,
  resolvePartialRefundTimestampMs,
  resolveRefundTimestampMs,
} from './accountingEngine';

function resolveSafeOrderDate(order: Order): Date {
  if (order.createdAtIso) {
    const parsedIso = new Date(order.createdAtIso);
    if (!Number.isNaN(parsedIso.getTime())) return parsedIso;
  }
  if (order.timestamp) {
    const parsedTs = new Date(order.timestamp);
    if (!Number.isNaN(parsedTs.getTime())) return parsedTs;
  }
  return new Date();
}

export interface TaxCalculationResult {
  subtotal: number;
  taxableSubtotal: number;
  taxExemptSubtotal: number;
  taxRatePercent: number;
  taxAmount: number;
  serviceChargePercent: number;
  serviceChargeAmount: number;
  discountAmount: number;
  grandTotal: number;
  isTaxInclusive: boolean;
}

export interface PaymentMethodMeta {
  id: string;
  nameAr: string;
  nameEn: string;
  icon: string;
  region: 'eg' | 'sa_gcc' | 'all';
  category: 'cash' | 'card' | 'wallet' | 'bnpl' | 'other';
  badgeColor: string;
}

export const SUPPORTED_PAYMENT_METHODS: PaymentMethodMeta[] = [
  { id: 'cash', nameAr: 'نقدي (كاش)', nameEn: 'Cash', icon: '💵', region: 'all', category: 'cash', badgeColor: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30' },
  { id: 'card', nameAr: 'بطاقة بنكية / فيزا', nameEn: 'Credit/Debit Card', icon: '💳', region: 'all', category: 'card', badgeColor: 'bg-blue-500/10 text-blue-700 border-blue-500/30' },
  { id: 'mada', nameAr: 'مدى (MADA)', nameEn: 'Mada', icon: '💳', region: 'sa_gcc', category: 'card', badgeColor: 'bg-green-600/10 text-green-700 border-green-600/30' },
  { id: 'apple_pay', nameAr: 'Apple Pay', nameEn: 'Apple Pay', icon: '', region: 'all', category: 'wallet', badgeColor: 'bg-slate-800/10 text-slate-800 border-slate-700/30' },
  { id: 'stc_pay', nameAr: 'STC Pay', nameEn: 'STC Pay', icon: '📱', region: 'sa_gcc', category: 'wallet', badgeColor: 'bg-purple-600/10 text-purple-700 border-purple-600/30' },
  { id: 'tabby', nameAr: 'تابي (Tabby)', nameEn: 'Tabby BNPL', icon: '🛍️', region: 'sa_gcc', category: 'bnpl', badgeColor: 'bg-teal-500/10 text-teal-700 border-teal-500/30' },
  { id: 'tamara', nameAr: 'تمارا (Tamara)', nameEn: 'Tamara BNPL', icon: '⚡', region: 'sa_gcc', category: 'bnpl', badgeColor: 'bg-amber-600/10 text-amber-700 border-amber-600/30' },
  { id: 'instapay', nameAr: 'انستا باي (InstaPay)', nameEn: 'InstaPay', icon: '⚡', region: 'eg', category: 'wallet', badgeColor: 'bg-violet-600/10 text-violet-700 border-violet-600/30' },
  { id: 'vodafone_cash', nameAr: 'فودافون كاش ومحافظ', nameEn: 'Vodafone Cash', icon: '🔴', region: 'eg', category: 'wallet', badgeColor: 'bg-red-600/10 text-red-700 border-red-600/30' },
  { id: 'fawry', nameAr: 'فوري (Fawry)', nameEn: 'Fawry Pay', icon: '🟡', region: 'eg', category: 'wallet', badgeColor: 'bg-yellow-600/10 text-yellow-800 border-yellow-600/30' },
  { id: 'aman', nameAr: 'أمان (Aman)', nameEn: 'Aman Pay', icon: '🔵', region: 'eg', category: 'wallet', badgeColor: 'bg-cyan-600/10 text-cyan-800 border-cyan-600/30' },
  { id: 'split', nameAr: 'دفع مقسم (Split)', nameEn: 'Split Payment', icon: '⚖️', region: 'all', category: 'other', badgeColor: 'bg-indigo-600/10 text-indigo-700 border-indigo-600/30' },
  { id: 'credit', nameAr: 'آجل / حساب عميل', nameEn: 'Store Credit / On Account', icon: '📋', region: 'all', category: 'other', badgeColor: 'bg-orange-600/10 text-orange-700 border-orange-600/30' },
];

/**
 * توليد معرّف UUID v4 قياسي مطابق لـ RFC 4122
 */
export function generateUuidV4(): string {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
  } catch (_e) {}
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * حساب قيمة التجزئة SHA-256 كود غير متزامن أو بديل متوافق سريع
 */
export async function computeSha256Hex(content: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(content);
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) {
      const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch (_e) {}
  return Array.from(sha256(msgBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * تحويل التاريخ الميلادي إلى التاريخ الهجري (تقويم أم القرى التقريبي الدقيق)
 */
export function formatHijriDate(date: Date = new Date(), lang: 'ar' | 'en' = 'ar'): string {
  try {
    const formatter = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-islamic-umalqura' : 'en-US-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const formatted = formatter.format(date);
    return lang === 'ar' ? `${formatted} هـ` : `${formatted} AH`;
  } catch (_e) {
    // Basic approximate Islamic date fallback if Intl islamic calendar is not fully available
    const gYear = date.getFullYear();
    const gMonth = date.getMonth();
    const gDay = date.getDate();
    // Approximate conversion
    const hijriYear = Math.round((gYear - 622) * (33 / 32));
    const monthsAr = [
      'محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
      'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'
    ];
    const m = monthsAr[gMonth % 12];
    return `${gDay} ${m} ${hijriYear} هـ`;
  }
}

/**
 * محرك تشفير ZATCA TLV Base64 (هيئة الزكاة والضريبة والجمارك السعودية)
 * يدعم الحقول الـ 5 للمرحلة الأولى، وحقل الهاش والتوقيع للمرحلة الثانية
 */
export function generateZatcaTlvBase64(params: {
  sellerName: string;
  vatNumber: string;
  timestampIso: string;
  totalWithVat: number;
  vatAmount: number;
  invoiceHashHex?: string;
  ecdsaSignature?: string;
}): string {
  const seller = (params.sellerName || 'متجر معتمد').trim();
  const vat = (params.vatNumber || '300000000000003').replace(/\D/g, '') || '300000000000003';
  const time = params.timestampIso || new Date().toISOString();
  const total = Number(params.totalWithVat || 0).toFixed(2);
  const vatTotal = Number(params.vatAmount || 0).toFixed(2);

  const tags: { tag: number; value: string }[] = [
    { tag: 1, value: seller },
    { tag: 2, value: vat },
    { tag: 3, value: time },
    { tag: 4, value: total },
    { tag: 5, value: vatTotal },
  ];

  if (params.invoiceHashHex) {
    tags.push({ tag: 6, value: params.invoiceHashHex.trim() });
  }
  if (params.ecdsaSignature) {
    tags.push({ tag: 7, value: params.ecdsaSignature.trim() });
  }

  // Construct TLV bytes
  const bytes: number[] = [];
  const encoder = new TextEncoder();

  for (const item of tags) {
    const valBytes = encoder.encode(item.value);
    const tagNum = item.tag;
    const length = valBytes.length;

    bytes.push(tagNum);
    // Length (supports standard single byte length up to 255)
    bytes.push(length);
    for (let i = 0; i < valBytes.length; i++) {
      bytes.push(valBytes[i]);
    }
  }

  // Encode to Base64
  let binary = '';
  const len = bytes.length;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  try {
    return btoa(binary);
  } catch (_e) {
    // Fallback if browser btoa fails with non-latin1 characters
    return btoa(unescape(encodeURIComponent(binary)));
  }
}

/**
 * تجهيز هيكل XML UBL 2.1 القياسي لفاتورة زاتكا المبسطة (ZATCA Simplified Tax Invoice)
 */
export function generateZatcaUblXml(order: Order, settings: ReceiptSettings): string {
  const uuid = order.eInvoiceUuid || generateUuidV4();
  const safeDate = resolveSafeOrderDate(order);
  const issueDate = safeDate.toISOString().split('T')[0];
  const issueTime = safeDate.toTimeString().split(' ')[0] || '12:00:00';
  const sellerVat = (settings.taxNumber || '300000000000003').replace(/\D/g, '');
  const sellerName = settings.cafeName || 'متجر معتمد';
  const taxRateDefault = settings.taxRatePercent ?? 15;
  const isTaxInclusive = Boolean(order.isTaxInclusive);
  const discountTotal = roundMoney(Math.max(0, order.discountAmount || 0));
  const serviceChargeAmt = roundMoney(Math.max(0, order.serviceChargeAmount || 0));
  const deliveryFeeAmt = roundMoney(Math.max(0, order.deliveryDetails?.deliveryFee || 0));
  const chargesTotal = addMoney(serviceChargeAmt, deliveryFeeAmt);
  const totalTax = roundMoney(Math.max(0, order.taxAmount || 0));
  const totalPayable = roundMoney(Math.max(0, order.total || 0));
  const taxExclusiveTotal = Math.max(0, subtractMoney(totalPayable, totalTax));
  const rawGrossLinesTotal = sumMoney(
    order.items.map((item) => multiplyMoney(getCartItemUnitPrice(item), item.quantity))
  );
  const netAfterDiscountRatio =
    rawGrossLinesTotal > 0
      ? Math.max(0, subtractMoney(rawGrossLinesTotal, discountTotal)) / rawGrossLinesTotal
      : 1;

  const taxableBaseForTaxSubtotal = roundMoney(
    order.taxableAmount ?? Math.max(0, subtractMoney(taxExclusiveTotal, chargesTotal))
  );
  const netLinesAfterDiscountExVat = Math.max(0, subtractMoney(taxExclusiveTotal, chargesTotal));

  const computedLines = order.items.map((item, idx) => {
    const grossUnitPrice = getCartItemUnitPrice(item);
    const vatRate = item.product.isTaxExempt ? 0 : taxRateDefault;
    const exVatUnitPrice =
      isTaxInclusive && vatRate > 0
        ? roundMoney(grossUnitPrice / (1 + vatRate / 100))
        : roundMoney(grossUnitPrice);
    const lineExVatBeforeDiscount = multiplyMoney(exVatUnitPrice, item.quantity);
    const lineDiscount =
      discountTotal > 0 ? roundMoney(lineExVatBeforeDiscount * (1 - netAfterDiscountRatio)) : 0;
    const lineNetExVat = Math.max(0, subtractMoney(lineExVatBeforeDiscount, lineDiscount));
    const lineTax = percentOfMoney(lineNetExVat, vatRate);
    return {
      idx,
      item,
      vatRate,
      exVatUnitPrice,
      lineExVatBeforeDiscount,
      lineNetExVat,
      lineTax,
    };
  });

  if (computedLines.length > 0) {
    const sumLineNet = sumMoney(computedLines.map((l) => l.lineNetExVat));
    const netDrift = subtractMoney(netLinesAfterDiscountExVat, sumLineNet);
    const lastIdx = computedLines.length - 1;
    if (netDrift !== 0) {
      computedLines[lastIdx].lineNetExVat = Math.max(
        0,
        addMoney(computedLines[lastIdx].lineNetExVat, netDrift)
      );
    }
    const sumLineTax = sumMoney(computedLines.map((l) => l.lineTax));
    const taxDrift = subtractMoney(totalTax, sumLineTax);
    if (taxDrift !== 0) {
      computedLines[lastIdx].lineTax = Math.max(
        0,
        addMoney(computedLines[lastIdx].lineTax, taxDrift)
      );
    }
  }

  const lineExtensionSum = sumMoney(computedLines.map((l) => l.lineExVatBeforeDiscount));
  const linesXml = computedLines
    .map(
      ({ idx, item, vatRate, exVatUnitPrice, lineNetExVat, lineTax }) => `    <cac:InvoiceLine>
      <cbc:ID>${idx + 1}</cbc:ID>
      <cbc:InvoicedQuantity unitCode="PCE">${item.quantity}</cbc:InvoicedQuantity>
      <cbc:LineExtensionAmount currencyID="SAR">${lineNetExVat.toFixed(2)}</cbc:LineExtensionAmount>
      <cac:TaxTotal>
        <cbc:TaxAmount currencyID="SAR">${lineTax.toFixed(2)}</cbc:TaxAmount>
        <cbc:RoundingAmount currencyID="SAR">${addMoney(lineNetExVat, lineTax).toFixed(2)}</cbc:RoundingAmount>
      </cac:TaxTotal>
      <cac:Item>
        <cbc:Name>${escapeXml(getCartItemDisplayTitle(item))}</cbc:Name>
        <cac:ClassifiedTaxCategory>
          <cbc:ID>${item.product.isTaxExempt ? 'E' : 'S'}</cbc:ID>
          <cbc:Percent>${vatRate}</cbc:Percent>
          <cac:TaxScheme>
            <cbc:ID>VAT</cbc:ID>
          </cac:TaxScheme>
        </cac:ClassifiedTaxCategory>
      </cac:Item>
      <cac:Price>
        <cbc:PriceAmount currencyID="SAR">${exVatUnitPrice.toFixed(2)}</cbc:PriceAmount>
      </cac:Price>
    </cac:InvoiceLine>`
    )
    .join('\n');

  const allowanceExVat = Math.max(0, subtractMoney(lineExtensionSum, netLinesAfterDiscountExVat));

  return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:ProfileID>reporting:1.0</cbc:ProfileID>
  <cbc:ID>${escapeXml(order.orderNumber)}</cbc:ID>
  <cbc:UUID>${escapeXml(uuid)}</cbc:UUID>
  <cbc:IssueDate>${issueDate}</cbc:IssueDate>
  <cbc:IssueTime>${issueTime}</cbc:IssueTime>
  <cbc:InvoiceTypeCode name="0200000">${order.creditNoteNumber ? '381' : '388'}</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>SAR</cbc:DocumentCurrencyCode>
  <cbc:TaxCurrencyCode>SAR</cbc:TaxCurrencyCode>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="CRN">${escapeXml(settings.commercialRecord || '1010000000')}</cbc:ID>
      </cac:PartyIdentification>
      <cac:PostalAddress>
        <cbc:StreetName>${escapeXml(settings.storeAddress || 'الرياض - المملكة العربية السعودية')}</cbc:StreetName>
        <cbc:CityName>الرياض</cbc:CityName>
        <cac:Country>
          <cbc:IdentificationCode>SA</cbc:IdentificationCode>
        </cac:Country>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>${escapeXml(sellerVat)}</cbc:CompanyID>
        <cac:TaxScheme>
          <cbc:ID>VAT</cbc:ID>
        </cac:TaxScheme>
      </cac:PartyTaxScheme>
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>${escapeXml(sellerName)}</cbc:RegistrationName>
      </cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="SAR">${totalTax.toFixed(2)}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="SAR">${taxableBaseForTaxSubtotal.toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="SAR">${totalTax.toFixed(2)}</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>${totalTax > 0 ? 'S' : 'E'}</cbc:ID>
        <cbc:Percent>${taxRateDefault}</cbc:Percent>
        <cac:TaxScheme>
          <cbc:ID>VAT</cbc:ID>
        </cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="SAR">${lineExtensionSum.toFixed(2)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="SAR">${taxExclusiveTotal.toFixed(2)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="SAR">${totalPayable.toFixed(2)}</cbc:TaxInclusiveAmount>
    <cbc:AllowanceTotalAmount currencyID="SAR">${allowanceExVat.toFixed(2)}</cbc:AllowanceTotalAmount>
    <cbc:ChargeTotalAmount currencyID="SAR">${chargesTotal.toFixed(2)}</cbc:ChargeTotalAmount>
    <cbc:PayableAmount currencyID="SAR">${totalPayable.toFixed(2)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
${linesXml}
</Invoice>`;
}

function escapeXml(unsafe: string): string {
  return (unsafe || '').replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&apos;';
      case '"': return '&quot;';
      default: return c;
    }
  });
}

function mapArabicUnitToEtaCode(rawUnit?: string): string {
  const u = (rawUnit || '').trim().toLowerCase();
  if (!u) return 'EA';
  if (/^[a-z0-9]{2,4}$/i.test(u)) return u.toUpperCase();
  if (u.includes('لفة') || u.includes('رول') || u.includes('roll') || u.includes('بكرة')) return 'ROL';
  if (u.includes('متر') || u.includes('meter') || u.includes('mtr')) return 'MTR';
  if (u.includes('كيلو') || u.includes('كجم') || u.includes('kg')) return 'KGM';
  if (u.includes('جم') || u.includes('جرام') || u.includes('gram')) return 'GRM';
  if (u.includes('لتر') || u.includes('liter')) return 'LTR';
  if (u.includes('كرتون') || u.includes('علب') || u.includes('صندوق') || u.includes('box')) return 'BX';
  if (u.includes('باكت') || u.includes('عبوة') || u.includes('كيس') || u.includes('pack')) return 'PK';
  if (u.includes('زجاج') || u.includes('قنينة') || u.includes('bottle')) return 'BO';
  if (u.includes('طقم') || u.includes('set')) return 'SET';
  if (u.includes('زوج') || u.includes('pair')) return 'PR';
  return 'EA';
}

function isValidGs1Gtin(rawCode?: string): boolean {
  const digits = (rawCode || '').trim();
  if (!/^\d{8}$|^\d{12}$|^\d{13}$|^\d{14}$/.test(digits)) return false;
  const arr = digits.split('').map(Number);
  const checkDigit = arr[arr.length - 1];
  let sum = 0;
  for (let i = arr.length - 2, pos = 1; i >= 0; i--, pos++) {
    sum += arr[i] * (pos % 2 === 1 ? 3 : 1);
  }
  const computed = (10 - (sum % 10)) % 10;
  return computed === checkDigit;
}

function resolveEtaActivityCode(settings: ReceiptSettings): string {
  const explicit = (settings.etaActivityCode || '').replace(/\D/g, '');
  if (explicit.length >= 4) return explicit;
  switch (settings.businessType) {
    case 'electrical_hardware':
      return '4759'; // بيع الأجهزة والمعدات والعدد والأدوات الكهربائية بالتجزئة
    case 'retail_fashion':
      return '4771'; // بيع الملابس والأحذية بالتجزئة
    case 'supermarket':
    case 'produce_market':
      return '4711'; // البيع بالتجزئة في المتاجر غير المتخصصة (سوبر ماركت / أغذية)
    case 'bookstore_stationary':
      return '4761'; // بيع الكتب والصحف والأدوات المكتبية
    case 'perfumery':
      return '4772'; // بيع مستحضرات التجميل والعطور
    case 'beauty_salon':
      return '9602'; // تصفيف الشعر وتجميل السيدات والرجال
    case 'gym_fitness':
      return '9311'; // تشغيل المنشآت والمراكز الرياضية
    default:
      return '5610'; // المطاعم والكافيهات والخدمات الغذائية
  }
}

/**
 * تجهيز وثيقة الإيصال الإلكتروني المصري القياسية (ETA E-Receipt Schema v1.0)
 * مصلحة الضرائب المصرية
 */
export function generateEtaReceiptJson(
  order: Order,
  settings: ReceiptSettings,
  previousReceiptUuid?: string
): Record<string, unknown> {
  const uuid = order.eInvoiceUuid || generateUuidV4();
  const taxId = (settings.etaTaxRegistrationNumber || settings.taxNumber || '300847921').replace(/\D/g, '');
  const safeDate = resolveSafeOrderDate(order);

  const isTaxInclusive = Boolean(order.isTaxInclusive);
  const taxRateDefault = settings.taxRatePercent ?? 14;
  const totalDiscount = roundMoney(Math.max(0, order.discountAmount || 0));
  const serviceChargeAmt = roundMoney(Math.max(0, order.serviceChargeAmount || 0));
  const deliveryFeeAmt = roundMoney(Math.max(0, order.deliveryDetails?.deliveryFee || 0));
  const taxAmount = roundMoney(Math.max(0, order.taxAmount || 0));
  const totalAmount = roundMoney(Math.max(0, order.total || 0));

  const rawGrossLinesTotal = sumMoney(
    order.items.map((item) => multiplyMoney(getCartItemUnitPrice(item), item.quantity))
  );
  const discountRatio =
    rawGrossLinesTotal > 0 ? Math.min(1, totalDiscount / rawGrossLinesTotal) : 0;

  let computedExVatTotalSales = 0;
  let computedCommercialDiscount = 0;

  const invoiceLines = order.items.map((item, index) => {
    const grossUnitPrice = getCartItemUnitPrice(item);
    const quantity = item.quantity;
    const isExempt = !!item.product.isTaxExempt;
    const taxRate = isExempt ? 0 : taxRateDefault;
    const unitPriceExVat =
      isTaxInclusive && taxRate > 0
        ? roundMoney(grossUnitPrice / (1 + taxRate / 100))
        : roundMoney(grossUnitPrice);
    const lineSalesExVat = multiplyMoney(unitPriceExVat, quantity);
    const lineDiscount =
      totalDiscount > 0 ? roundMoney(lineSalesExVat * discountRatio) : 0;
    const lineNetExVat = Math.max(0, subtractMoney(lineSalesExVat, lineDiscount));
    const lineTax = percentOfMoney(lineNetExVat, taxRate);

    computedExVatTotalSales = addMoney(computedExVatTotalSales, lineSalesExVat);
    computedCommercialDiscount = addMoney(computedCommercialDiscount, lineDiscount);

    const rawBarcode = (item.product.barcode || '').trim();
    const isGs1 = isValidGs1Gtin(rawBarcode);
    const skuClean = (item.product.sku || item.product.id || `ITEM-${index + 1}`)
      .replace(/[^A-Za-z0-9_-]/g, '');

    return {
      lineReference: `${index + 1}`,
      itemCode: isGs1 ? rawBarcode : `EG-${taxId}-${skuClean}`,
      itemType: isGs1 ? 'GS1' : 'EGS',
      description: getCartItemDisplayTitle(item),
      unitType: mapArabicUnitToEtaCode(item.product.unit),
      quantity,
      unitPrice: unitPriceExVat,
      netPrice: unitPriceExVat,
      totalSales: lineSalesExVat,
      totalDiscount: lineDiscount,
      netAmount: lineNetExVat,
      taxableItems: [
        {
          taxType: 'T1', // ضريبة القيمة المضافة
          subType: isExempt ? 'V001' : 'V009', // V001 معفى، V009 عام
          rate: taxRate,
          amount: lineTax,
        },
      ],
      total: addMoney(lineNetExVat, lineTax),
    };
  });

  if (serviceChargeAmt > 0) {
    invoiceLines.push({
      lineReference: `${invoiceLines.length + 1}`,
      itemCode: `EG-${taxId}-SVC-CHARGE`,
      itemType: 'EGS',
      description: 'رسوم خدمة الصالة',
      unitType: 'EA',
      quantity: 1,
      unitPrice: serviceChargeAmt,
      netPrice: serviceChargeAmt,
      totalSales: serviceChargeAmt,
      totalDiscount: 0,
      netAmount: serviceChargeAmt,
      taxableItems: [{ taxType: 'T1', subType: 'V001', rate: 0, amount: 0 }],
      total: serviceChargeAmt,
    });
    computedExVatTotalSales = addMoney(computedExVatTotalSales, serviceChargeAmt);
  }

  if (deliveryFeeAmt > 0) {
    invoiceLines.push({
      lineReference: `${invoiceLines.length + 1}`,
      itemCode: `EG-${taxId}-DELIVERY-FEE`,
      itemType: 'EGS',
      description: 'رسوم التوصيل',
      unitType: 'EA',
      quantity: 1,
      unitPrice: deliveryFeeAmt,
      netPrice: deliveryFeeAmt,
      totalSales: deliveryFeeAmt,
      totalDiscount: 0,
      netAmount: deliveryFeeAmt,
      taxableItems: [{ taxType: 'T1', subType: 'V001', rate: 0, amount: 0 }],
      total: deliveryFeeAmt,
    });
    computedExVatTotalSales = addMoney(computedExVatTotalSales, deliveryFeeAmt);
  }

  const netAmount = Math.max(0, subtractMoney(totalAmount, taxAmount));
  const targetItemsNetAmount = Math.max(
    0,
    subtractMoney(netAmount, addMoney(serviceChargeAmt, deliveryFeeAmt))
  );

  // Reconcile multi-line rounding drift onto the last product line so ETA header totals match sum of lines
  const productLineCount = order.items.length;
  if (productLineCount > 0) {
    const productLines = invoiceLines.slice(0, productLineCount);
    const sumProductNet = sumMoney(productLines.map((line) => line.netAmount));
    const netDrift = subtractMoney(targetItemsNetAmount, sumProductNet);
    const lastLine = productLines[productLineCount - 1];
    if (netDrift !== 0) {
      lastLine.netAmount = Math.max(0, addMoney(lastLine.netAmount, netDrift));
      lastLine.totalDiscount = Math.max(0, subtractMoney(lastLine.totalSales, lastLine.netAmount));
      computedCommercialDiscount = sumMoney(productLines.map((line) => line.totalDiscount));
    }
    const sumLineTax = sumMoney(productLines.map((line) => line.taxableItems[0]?.amount || 0));
    const taxDrift = subtractMoney(taxAmount, sumLineTax);
    if (taxDrift !== 0 && lastLine.taxableItems[0]) {
      lastLine.taxableItems[0].amount = Math.max(
        0,
        addMoney(lastLine.taxableItems[0].amount, taxDrift)
      );
    }
    lastLine.total = addMoney(lastLine.netAmount, lastLine.taxableItems[0]?.amount || 0);
  }

  const normalizedCommercialDiscount = Math.max(
    0,
    subtractMoney(computedExVatTotalSales, netAmount)
  );
  const itemsSumTotal = sumMoney(invoiceLines.map((line) => line.total));
  const adjustment = subtractMoney(totalAmount, itemsSumTotal);

  return {
    header: {
      dateTimeIssued: safeDate.toISOString(),
      receiptNumber: order.orderNumber,
      uuid,
      previousUUID: previousReceiptUuid || '',
      referenceOldUUID: order.originalInvoiceUuid || '',
      currency: 'EGP',
      exchangeRate: 0,
      sOrderNameCode: order.orderType || 'takeaway',
      orderdeliveryMode: order.deliveryDetails ? 'delivery' : 'direct',
    },
    documentType: {
      receiptType: order.creditNoteNumber ? 'rReturn' : 'rReceipt',
      typeVersion: '1.2',
    },
    seller: {
      rin: taxId,
      companyTradeName: settings.cafeName || 'شركة معتمدة',
      branchCode: settings.etaBranchCode || '0',
      deviceSerialNumber: settings.etaPosDeviceSerialNumber || 'POS-EGY-001',
      activityCode: resolveEtaActivityCode(settings),
      branchAddress: {
        country: 'EG',
        governorate: 'Cairo',
        regionCity: settings.storeAddress || 'New Cairo',
        street: settings.storeAddress || 'Street 90',
        buildingNumber: '1',
      },
    },
    buyer: {
      type: 'P', // Person
      id: order.customerPhone || '0000000000',
      name: order.customerName || 'عميل تجزئة نقدي',
      mobileNumber: order.customerPhone || '',
    },
    itemData: invoiceLines,
    totalSales: computedExVatTotalSales,
    totalCommercialDiscount: normalizedCommercialDiscount,
    totalItemsDiscount: computedCommercialDiscount,
    extraReceiptDiscountData: [],
    netAmount,
    taxTotals: [
      {
        taxType: 'T1',
        amount: taxAmount,
      },
    ],
    totalAmount,
    paymentMethod: order.paymentMethod || 'cash',
    adjustment,
  };
}

/**
 * حساب تفاصيل الضرائب والخدمة والإعفاءات للطلب بدقة فائقة (موحد مع calculateInvoiceTotals)
 */
export function calculateOrderTaxes(params: {
  items: CartItem[];
  discountAmount?: number;
  taxRatePercent?: number;
  serviceChargePercent?: number;
  enableServiceCharge?: boolean;
  isTaxInclusive?: boolean;
}): TaxCalculationResult {
  const {
    items,
    discountAmount = 0,
    taxRatePercent = 14,
    serviceChargePercent = 12,
    enableServiceCharge = false,
    isTaxInclusive = false,
  } = params;

  const rawSubtotal = sumMoney(
    items.map((item) => multiplyMoney(getCartItemUnitPrice(item) || 0, item.quantity || 1))
  );
  const exemptRaw = sumMoney(
    items
      .filter((item) => Boolean(item.product?.isTaxExempt))
      .map((item) => multiplyMoney(getCartItemUnitPrice(item) || 0, item.quantity || 1))
  );

  const totals = calculateInvoiceTotals({
    subtotal: rawSubtotal,
    taxExemptSubtotal: exemptRaw,
    cashbackDiscount: discountAmount,
    taxRatePercent,
    taxPricingMode: isTaxInclusive ? 'tax_inclusive' : 'tax_exclusive',
    serviceChargePercent,
    enableServiceCharge,
    deliveryFee: 0,
  });

  const netAfterDiscount = Math.max(0, subtractMoney(totals.subtotal, totals.discountAmount));
  const exemptRatio = totals.subtotal > 0 ? exemptRaw / totals.subtotal : 0;
  const discountedExempt = exemptRaw > 0 ? roundMoney(netAfterDiscount * exemptRatio) : 0;

  return {
    subtotal: totals.subtotal,
    taxableSubtotal: totals.taxableAmount,
    taxExemptSubtotal: discountedExempt,
    taxRatePercent,
    taxAmount: totals.taxAmount,
    serviceChargePercent: enableServiceCharge ? serviceChargePercent : 0,
    serviceChargeAmount: totals.serviceChargeAmount,
    discountAmount: totals.discountAmount,
    grandTotal: totals.total,
    isTaxInclusive,
  };
}

/**
 * حساب بيانات تقرير X اللحظي (X-Report) أو تقرير Z للإغلاق (Z-Report)
 */
export function buildShiftReportSnapshot(params: {
  orders: Order[];
  zReports?: ShiftZReport[];
  openingCash: number;
  drawerPayouts: number;
  cashierName: string;
  branchName: string;
  shiftNumber: string;
  isXReport?: boolean;
  notes?: string;
}): ShiftZReport {
  const {
    orders,
    zReports = [],
    openingCash,
    drawerPayouts,
    cashierName,
    branchName,
    shiftNumber,
    isXReport = false,
    notes = '',
  } = params;

  const lastClosedShiftMs = getLastClosedShiftTimestampMs(zReports, branchName);

  const currentShiftOrders = orders.filter((order) => {
    if (order.branch && order.branch !== branchName) return false;
    if (lastClosedShiftMs > 0) {
      const orderTs = resolveInvoiceTimestampMs(order);
      if (Number.isFinite(orderTs)) {
        return orderTs > lastClosedShiftMs;
      }
      return false;
    }
    return true;
  });

  const priorShiftRefundsInCurrentShift = orders.filter((order) => {
    if (order.status !== 'refunded' || order.isRefundCreditNote) return false;
    if (order.branch && order.branch !== branchName) return false;
    if (lastClosedShiftMs <= 0) return false;
    const origTs = resolveInvoiceTimestampMs(order);
    const refundTs = resolveRefundTimestampMs(order);
    return (
      (!Number.isFinite(origTs) || origTs <= lastClosedShiftMs) &&
      Number.isFinite(refundTs) &&
      refundTs > lastClosedShiftMs
    );
  });

  const priorShiftPartialAdjustments = orders.filter((order) => {
    if (order.status !== 'completed') return false;
    if (order.branch && order.branch !== branchName) return false;
    if (lastClosedShiftMs <= 0) return false;
    const hasPartialOrExchange =
      (order.partialRefundAmount || 0) > 0 ||
      (order.partialRefundCashOutflow || 0) > 0 ||
      (order.exchangeAdditionalCash || 0) > 0;
    if (!hasPartialOrExchange) return false;
    const origTs = resolveInvoiceTimestampMs(order);
    const adjTs = resolvePartialRefundTimestampMs(order);
    return (
      (!Number.isFinite(origTs) || origTs <= lastClosedShiftMs) &&
      Number.isFinite(adjTs) &&
      adjTs > lastClosedShiftMs
    );
  });

  let cashTotal = 0;
  let cardOnlyTotal = 0;
  let madaTotal = 0;
  let stcPayTotal = 0;
  let applePayTotal = 0;
  let instapayOnlyTotal = 0;
  let vodafoneCashTotal = 0;
  let fawryTotal = 0;
  let amanTotal = 0;
  let tabbyTotal = 0;
  let tamaraTotal = 0;
  let creditSalesTotal = 0;

  let totalSales = 0;
  let taxTotalCollected = 0;
  let serviceChargeCollected = 0;
  let taxExemptSalesTotal = 0;
  let refundsTotal = 0;
  let refundsCount = 0;
  let creditNotesCount = 0;
  let validOrdersCount = 0;
  let sameShiftPartialCashOutflow = 0;

  let aggregatorSalesTotal = 0;
  let aggregatorCommissionTotal = 0;
  let aggregatorNetTotal = 0;
  let aggregatorOrdersCount = 0;

  for (const order of currentShiftOrders) {
    if (order.status === 'refunded') {
      if (!order.isRefundCreditNote) {
        refundsTotal = addMoney(refundsTotal, order.total);
        refundsCount++;
      } else {
        creditNotesCount++;
      }
      continue;
    }

    if (order.status !== 'completed') continue;

    validOrdersCount++;
    totalSales = addMoney(totalSales, getEffectiveOrderTotal(order));
    taxTotalCollected = addMoney(taxTotalCollected, getEffectiveOrderTax(order));
    serviceChargeCollected = addMoney(serviceChargeCollected, order.serviceChargeAmount || 0);
    taxExemptSalesTotal = addMoney(taxExemptSalesTotal, order.taxExemptAmount || 0);

    if ((order.partialRefundAmount || 0) > 0) {
      refundsTotal = addMoney(refundsTotal, order.partialRefundAmount || 0);
      refundsCount++;
    }
    if ((order.partialRefundCashOutflow || 0) > 0) {
      sameShiftPartialCashOutflow = addMoney(
        sameShiftPartialCashOutflow,
        order.partialRefundCashOutflow || 0
      );
    }

    // External Delivery Platform Isolation: Does NOT affect in-house cashier cash drawer
    const isAggregator = Boolean(order.aggregatorPlatform && order.aggregatorPlatform !== 'direct');
    if (isAggregator) {
      aggregatorOrdersCount++;
      const effTotal = getEffectiveOrderTotal(order);
      aggregatorSalesTotal = addMoney(aggregatorSalesTotal, effTotal);
      const comm =
        order.aggregatorCommissionAmount ?? percentOfMoney(effTotal, 15);
      aggregatorCommissionTotal = addMoney(aggregatorCommissionTotal, comm);
      aggregatorNetTotal = addMoney(
        aggregatorNetTotal,
        order.netAfterAggregatorCommission ?? subtractMoney(effTotal, comm)
      );
      continue;
    }

    if ((order.exchangeAdditionalCash || 0) > 0) {
      cashTotal = addMoney(cashTotal, order.exchangeAdditionalCash || 0);
    }

    const pm = order.paymentMethod;
    if (pm === 'cash') {
      cashTotal = addMoney(cashTotal, order.total);
    } else if (pm === 'card') {
      cardOnlyTotal = addMoney(cardOnlyTotal, order.total);
    } else if (pm === 'mada') {
      madaTotal = addMoney(madaTotal, order.total);
    } else if (pm === 'stc_pay') {
      stcPayTotal = addMoney(stcPayTotal, order.total);
    } else if (pm === 'apple_pay') {
      applePayTotal = addMoney(applePayTotal, order.total);
    } else if (pm === 'instapay') {
      instapayOnlyTotal = addMoney(instapayOnlyTotal, order.total);
    } else if (pm === 'vodafone_cash' || pm === 'mobile_wallet') {
      vodafoneCashTotal = addMoney(vodafoneCashTotal, order.total);
    } else if (pm === 'fawry') {
      fawryTotal = addMoney(fawryTotal, order.total);
    } else if (pm === 'aman') {
      amanTotal = addMoney(amanTotal, order.total);
    } else if (pm === 'tabby') {
      tabbyTotal = addMoney(tabbyTotal, order.total);
    } else if (pm === 'tamara') {
      tamaraTotal = addMoney(tamaraTotal, order.total);
    } else if (pm === 'credit') {
      const paidNow = Math.min(order.total, Math.max(0, order.paidAmount || 0));
      const dueAmt = getOrderCreditReceivable(order);
      if (paidNow > 0) cashTotal = addMoney(cashTotal, paidNow);
      if (dueAmt > 0) creditSalesTotal = addMoney(creditSalesTotal, dueAmt);
    } else if (pm === 'split') {
      const splitCash = Math.min(
        order.total,
        Math.max(0, order.splitCashAmount ?? roundMoney(order.total / 2))
      );
      const splitCard =
        order.splitCardAmount !== undefined
          ? order.splitCardAmount
          : Math.max(0, subtractMoney(order.total, splitCash));
      cashTotal = addMoney(cashTotal, splitCash);
      cardOnlyTotal = addMoney(cardOnlyTotal, splitCard);
    }
  }

  let priorShiftCashRefundOutflow = 0;
  for (const rInv of priorShiftRefundsInCurrentShift) {
    refundsTotal = addMoney(refundsTotal, rInv.total || 0);
    refundsCount++;
    if (rInv.creditNoteNumber) creditNotesCount++;
    if (rInv.paymentMethod === 'cash') {
      priorShiftCashRefundOutflow = addMoney(priorShiftCashRefundOutflow, rInv.total || 0);
    } else if (rInv.paymentMethod === 'split') {
      const splitCash = Math.min(rInv.total || 0, Math.max(0, rInv.splitCashAmount ?? 0));
      priorShiftCashRefundOutflow = addMoney(priorShiftCashRefundOutflow, splitCash);
    } else if (rInv.paymentMethod === 'credit') {
      const paidNow = Math.min(rInv.total || 0, Math.max(0, rInv.paidAmount ?? 0));
      priorShiftCashRefundOutflow = addMoney(priorShiftCashRefundOutflow, paidNow);
    }
  }

  let priorShiftPartialCashOutflow = 0;
  for (const pInv of priorShiftPartialAdjustments) {
    if ((pInv.partialRefundAmount || 0) > 0) {
      refundsTotal = addMoney(refundsTotal, pInv.partialRefundAmount || 0);
      refundsCount++;
      totalSales = Math.max(0, subtractMoney(totalSales, pInv.partialRefundAmount || 0));
      taxTotalCollected = Math.max(
        0,
        subtractMoney(taxTotalCollected, pInv.partialRefundTaxAmount || 0)
      );
    }
    if ((pInv.exchangeAdditionalCash || 0) > 0) {
      cashTotal = addMoney(cashTotal, pInv.exchangeAdditionalCash || 0);
      totalSales = addMoney(totalSales, pInv.exchangeAdditionalCash || 0);
    }
    if ((pInv.partialRefundCashOutflow || 0) > 0) {
      priorShiftPartialCashOutflow = addMoney(
        priorShiftPartialCashOutflow,
        pInv.partialRefundCashOutflow || 0
      );
    }
  }

  const visaTotal = sumMoney([cardOnlyTotal, madaTotal, applePayTotal, fawryTotal]);
  const instapayTotal = sumMoney([instapayOnlyTotal, vodafoneCashTotal, stcPayTotal, amanTotal]);
  const totalCashOutflows = sumMoney([
    drawerPayouts,
    priorShiftCashRefundOutflow,
    sameShiftPartialCashOutflow,
    priorShiftPartialCashOutflow,
  ]);
  const expectedCashInDrawer = subtractMoney(addMoney(openingCash, cashTotal), totalCashOutflows);
  const totalExpectedAllMethods = sumMoney([expectedCashInDrawer, visaTotal, instapayTotal]);

  const hijriStr = formatHijriDate(new Date(), 'ar');

  return {
    id: isXReport ? `x-report-${Date.now()}` : `z-report-${Date.now()}`,
    shiftNumber,
    date: `${new Date().toLocaleDateString('ar-EG')} · ${new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}`,
    createdAtIso: new Date().toISOString(),
    branch: branchName,
    cashierName,
    openingCash: roundMoney(openingCash),
    drawerPayouts: roundMoney(drawerPayouts),
    expectedCash: expectedCashInDrawer,
    actualCashCounted: expectedCashInDrawer, // In X-report it shows matching by default
    difference: 0,
    visaTotal,
    instapayTotal,
    totalExpectedAllMethods,
    totalActualAllMethods: totalExpectedAllMethods,
    totalDifferenceAllMethods: 0,
    ordersCount: validOrdersCount,
    totalShiftSales: totalSales,
    notes: notes || (isXReport ? 'تقرير X استعلامي لحظي لمبيعات الوردية دون إغلاق' : 'تقرير Z الإغلاق النهائي وتصفير الوردية'),
    // Enhanced breakdown properties
    madaTotal,
    stcPayTotal,
    applePayTotal,
    vodafoneCashTotal,
    fawryTotal,
    amanTotal,
    tabbyTotal,
    tamaraTotal,
    creditSalesTotal,
    taxTotalCollected,
    serviceChargeCollected,
    taxExemptSalesTotal,
    refundsTotal,
    refundsCount,
    creditNotesCount,
    aggregatorSalesTotal,
    aggregatorCommissionTotal,
    aggregatorNetTotal,
    aggregatorOrdersCount,
    isXReport,
    hijriDate: hijriStr,
  };
}

/**
 * إنشاء إشعار دائن رسمي (Credit Note) عند استرجاع فاتورة معتمدة
 */
export function generateOfficialCreditNote(originalOrder: Order, cashierName: string, reason: string): Order {
  const nowIso = new Date().toISOString();
  const stripped = (originalOrder.orderNumber || '')
    .trim()
    .replace(/[^A-Za-z0-9-]/g, '')
    .replace(/^INV-/i, '');
  const cnNumber = `CN-${stripped || Date.now().toString().slice(-6)}`;
  const uuid = generateUuidV4();

  return {
    ...originalOrder,
    id: `refund-${originalOrder.id}-${Date.now()}`,
    orderNumber: cnNumber,
    timestamp: new Date().toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }),
    createdAtIso: nowIso,
    refundedAtIso: nowIso,
    isRefundCreditNote: true,
    status: 'refunded',
    creditNoteNumber: cnNumber,
    originalInvoiceNumber: originalOrder.orderNumber,
    originalInvoiceUuid: originalOrder.eInvoiceUuid || originalOrder.id,
    refundedBy: cashierName,
    refundReason: reason || 'مرتجع رسمي وإشعار دائن مسجل',
    eInvoiceUuid: uuid,
    isLocked: true,
  };
}
