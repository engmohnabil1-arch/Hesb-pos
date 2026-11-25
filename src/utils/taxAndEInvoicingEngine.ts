/**
 * taxAndEInvoicingEngine.ts
 * محرك الفوترة الإلكترونية المصرية (ETA) والسعودية (ZATCA Phase 1 & 2)
 * ونظام الضرائب المرن وطرق الدفع الخليجية والمصرية وتقارير X & Z والتاريخ الهجري
 */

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
  multiplyMoney,
  percentOfMoney,
  roundMoney,
  subtractMoney,
  sumMoney,
} from './money';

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
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) {
      const msgBuffer = new TextEncoder().encode(content);
      const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (_e) {}
  // Deterministic fallback hash for offline / non-crypto contexts
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    hash = (hash << 5) - hash + content.charCodeAt(i);
    hash |= 0;
  }
  const hex = Math.abs(hash).toString(16).padStart(8, '0');
  return `${hex}${hex}${hex}${hex}${hex}${hex}${hex}${hex}`.substring(0, 64);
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

  const linesXml = order.items
    .map((item, idx) => {
      const unitPrice = getCartItemUnitPrice(item);
      const lineTotal = multiplyMoney(unitPrice, item.quantity);
      const vatRate = item.product.isTaxExempt ? 0 : (settings.taxRatePercent || 15);
      const lineTax = percentOfMoney(lineTotal, vatRate);
      return `    <cac:InvoiceLine>
      <cbc:ID>${idx + 1}</cbc:ID>
      <cbc:InvoicedQuantity unitCode="PCE">${item.quantity}</cbc:InvoicedQuantity>
      <cbc:LineExtensionAmount currencyID="SAR">${lineTotal.toFixed(2)}</cbc:LineExtensionAmount>
      <cac:TaxTotal>
        <cbc:TaxAmount currencyID="SAR">${lineTax.toFixed(2)}</cbc:TaxAmount>
        <cbc:RoundingAmount currencyID="SAR">${addMoney(lineTotal, lineTax).toFixed(2)}</cbc:RoundingAmount>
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
        <cbc:PriceAmount currencyID="SAR">${Number(unitPrice).toFixed(2)}</cbc:PriceAmount>
      </cac:Price>
    </cac:InvoiceLine>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:ProfileID>reporting:1.0</cbc:ProfileID>
  <cbc:ID>${order.orderNumber}</cbc:ID>
  <cbc:UUID>${uuid}</cbc:UUID>
  <cbc:IssueDate>${issueDate}</cbc:IssueDate>
  <cbc:IssueTime>${issueTime}</cbc:IssueTime>
  <cbc:InvoiceTypeCode name="0200000">388</cbc:InvoiceTypeCode>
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
        <cbc:CompanyID>${sellerVat}</cbc:CompanyID>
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
    <cbc:TaxAmount currencyID="SAR">${Number(order.taxAmount).toFixed(2)}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="SAR">${Number(order.subtotal).toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="SAR">${Number(order.taxAmount).toFixed(2)}</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>S</cbc:ID>
        <cbc:Percent>${settings.taxRatePercent || 15}</cbc:Percent>
        <cac:TaxScheme>
          <cbc:ID>VAT</cbc:ID>
        </cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="SAR">${Number(order.subtotal).toFixed(2)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="SAR">${Number(order.subtotal).toFixed(2)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="SAR">${Number(order.total).toFixed(2)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="SAR">${Number(order.total).toFixed(2)}</cbc:PayableAmount>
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

/**
 * تجهيز وثيقة الإيصال الإلكتروني المصري القياسية (ETA E-Receipt Schema v1.0)
 * مصلحة الضرائب المصرية
 */
export function generateEtaReceiptJson(order: Order, settings: ReceiptSettings): Record<string, unknown> {
  const uuid = order.eInvoiceUuid || generateUuidV4();
  const taxId = (settings.taxNumber || '300847921').replace(/\D/g, '');
  const safeDate = resolveSafeOrderDate(order);

  const totalDiscount = roundMoney(order.discountAmount || 0);
  const netAmount = Math.max(0, subtractMoney(order.subtotal, totalDiscount));
  const taxAmount = roundMoney(order.taxAmount || 0);
  const totalAmount = roundMoney(order.total || 0);

  const invoiceLines = order.items.map((item, index) => {
    const unitPrice = getCartItemUnitPrice(item);
    const quantity = item.quantity;
    const lineSubtotal = multiplyMoney(unitPrice, quantity);
    const isExempt = !!item.product.isTaxExempt;
    const taxRate = isExempt ? 0 : (settings.taxRatePercent || 14);
    const lineTax = percentOfMoney(lineSubtotal, taxRate);

    return {
      lineReference: `${index + 1}`,
      itemCode: item.product.barcode || item.product.sku || `ITEM-${item.product.id}`,
      itemType: 'GS1',
      description: getCartItemDisplayTitle(item),
      unitType: item.product.unit || 'EA',
      quantity,
      unitPrice,
      netPrice: unitPrice,
      totalSales: lineSubtotal,
      totalDiscount: 0,
      netAmount: lineSubtotal,
      taxableItems: [
        {
          taxType: 'T1', // ضريبة القيمة المضافة
          subType: isExempt ? 'V001' : 'V009', // V001 معفى، V009 عام
          rate: taxRate,
          amount: lineTax,
        },
      ],
      total: addMoney(lineSubtotal, lineTax),
    };
  });

  return {
    header: {
      dateTimeIssued: safeDate.toISOString(),
      receiptNumber: order.orderNumber,
      uuid,
      previousUUID: '',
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
      activityCode: '5610', // كود نشاط المطاعم والخدمات الغذائية والتجزئة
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
    totalSales: order.subtotal,
    totalCommercialDiscount: totalDiscount,
    totalItemsDiscount: 0,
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
    adjustment: 0,
  };
}

/**
 * حساب تفاصيل الضرائب والخدمة والإعفاءات للطلب بدقة فائقة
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
  const taxableRaw = Math.max(0, subtractMoney(rawSubtotal, exemptRaw));

  const effectiveDiscount = Math.min(roundMoney(Math.max(0, discountAmount)), rawSubtotal);
  const discountedSubtotal = Math.max(0, subtractMoney(rawSubtotal, effectiveDiscount));
  const discountRatio = rawSubtotal > 0 ? discountedSubtotal / rawSubtotal : 1;

  const discountedExempt = exemptRaw > 0 ? roundMoney(exemptRaw * discountRatio) : 0;
  const discountedTaxable = Math.max(0, subtractMoney(discountedSubtotal, discountedExempt));

  let serviceChargeAmount = 0;
  if (enableServiceCharge && serviceChargePercent > 0) {
    serviceChargeAmount = percentOfMoney(discountedSubtotal, serviceChargePercent);
  }

  let taxAmount = 0;
  let grandTotal = 0;

  if (isTaxInclusive) {
    const rateFactor = 1 + taxRatePercent / 100;
    const baseBeforeTax = roundMoney(discountedTaxable / rateFactor);
    taxAmount = Math.max(0, subtractMoney(discountedTaxable, baseBeforeTax));
    grandTotal = addMoney(discountedSubtotal, serviceChargeAmount);
  } else {
    const serviceShareForTaxable =
      enableServiceCharge && discountedSubtotal > 0
        ? roundMoney(serviceChargeAmount * (discountedTaxable / discountedSubtotal))
        : 0;
    const taxableBase = addMoney(discountedTaxable, serviceShareForTaxable);
    taxAmount = percentOfMoney(taxableBase, taxRatePercent);
    grandTotal = addMoney(addMoney(discountedSubtotal, serviceChargeAmount), taxAmount);
  }

  return {
    subtotal: rawSubtotal,
    taxableSubtotal: discountedTaxable,
    taxExemptSubtotal: discountedExempt,
    taxRatePercent,
    taxAmount,
    serviceChargePercent: enableServiceCharge ? serviceChargePercent : 0,
    serviceChargeAmount,
    discountAmount: effectiveDiscount,
    grandTotal,
    isTaxInclusive,
  };
}

/**
 * حساب بيانات تقرير X اللحظي (X-Report) أو تقرير Z للإغلاق (Z-Report)
 */
export function buildShiftReportSnapshot(params: {
  orders: Order[];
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
    openingCash,
    drawerPayouts,
    cashierName,
    branchName,
    shiftNumber,
    isXReport = false,
    notes = '',
  } = params;

  let cashTotal = 0;
  let cardTotal = 0;
  let madaTotal = 0;
  let stcPayTotal = 0;
  let applePayTotal = 0;
  let instapayTotal = 0;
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

  let aggregatorSalesTotal = 0;
  let aggregatorCommissionTotal = 0;
  let aggregatorNetTotal = 0;
  let aggregatorOrdersCount = 0;

  for (const order of orders) {
    if (order.status === 'refunded') {
      refundsTotal = addMoney(refundsTotal, order.total);
      refundsCount++;
      if (order.creditNoteNumber) {
        creditNotesCount++;
      }
      continue;
    }

    validOrdersCount++;
    totalSales = addMoney(totalSales, order.total);
    taxTotalCollected = addMoney(taxTotalCollected, order.taxAmount || 0);
    serviceChargeCollected = addMoney(serviceChargeCollected, order.serviceChargeAmount || 0);
    taxExemptSalesTotal = addMoney(taxExemptSalesTotal, order.taxExemptAmount || 0);

    // External Delivery Platform Isolation: Does NOT affect in-house cashier cash drawer
    const isAggregator = Boolean(order.aggregatorPlatform && order.aggregatorPlatform !== 'direct');
    if (isAggregator) {
      aggregatorOrdersCount++;
      aggregatorSalesTotal = addMoney(aggregatorSalesTotal, order.total);
      const comm =
        order.aggregatorCommissionAmount ?? percentOfMoney(order.total, 15);
      aggregatorCommissionTotal = addMoney(aggregatorCommissionTotal, comm);
      aggregatorNetTotal = addMoney(
        aggregatorNetTotal,
        order.netAfterAggregatorCommission ?? subtractMoney(order.total, comm)
      );
      continue;
    }

    const pm = order.paymentMethod;
    if (pm === 'cash') {
      cashTotal = addMoney(cashTotal, order.total);
    } else if (pm === 'card') {
      cardTotal = addMoney(cardTotal, order.total);
    } else if (pm === 'mada') {
      madaTotal = addMoney(madaTotal, order.total);
    } else if (pm === 'stc_pay') {
      stcPayTotal = addMoney(stcPayTotal, order.total);
    } else if (pm === 'apple_pay') {
      applePayTotal = addMoney(applePayTotal, order.total);
    } else if (pm === 'instapay') {
      instapayTotal = addMoney(instapayTotal, order.total);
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
      const dueAmt =
        order.creditDueAmount !== undefined
          ? order.creditDueAmount
          : Math.max(0, subtractMoney(order.total, paidNow));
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
      cardTotal = addMoney(cardTotal, splitCard);
    }
  }

  const expectedCashInDrawer = subtractMoney(addMoney(openingCash, cashTotal), drawerPayouts);
  const nonCashTotal = sumMoney([
    cardTotal,
    madaTotal,
    stcPayTotal,
    applePayTotal,
    instapayTotal,
    vodafoneCashTotal,
    fawryTotal,
    amanTotal,
    tabbyTotal,
    tamaraTotal,
    creditSalesTotal,
    aggregatorSalesTotal,
  ]);

  const totalExpectedAllMethods = addMoney(expectedCashInDrawer, nonCashTotal);

  const hijriStr = formatHijriDate(new Date(), 'ar');

  return {
    id: isXReport ? `x-report-${Date.now()}` : `z-report-${Date.now()}`,
    shiftNumber,
    date: `${new Date().toLocaleDateString('ar-EG')} · ${new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}`,
    branch: branchName,
    cashierName,
    openingCash: roundMoney(openingCash),
    drawerPayouts: roundMoney(drawerPayouts),
    expectedCash: expectedCashInDrawer,
    actualCashCounted: expectedCashInDrawer, // In X-report it shows matching by default
    difference: 0,
    visaTotal: cardTotal,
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
  const cnNumber = `CN-${originalOrder.orderNumber.replace(/\D/g, '') || Date.now().toString().slice(-5)}`;
  const uuid = generateUuidV4();

  return {
    ...originalOrder,
    id: `refund-${originalOrder.id}-${Date.now()}`,
    orderNumber: cnNumber,
    timestamp: new Date().toISOString(),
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
