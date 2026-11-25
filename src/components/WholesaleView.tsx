import React, { useState } from 'react';
import {
  Building2,
  Plus,
  Phone,
  MapPin,
  DollarSign,
  Package,
  Clock,
  X,
  FileText,
  FileCheck2,
  Printer,
  ArrowRightLeft,
  CheckCircle2,
  FileSpreadsheet,
  MessageCircle,
} from 'lucide-react';
import { WholesaleCustomer, Product, Currency, Dialect, BusinessActivityMode } from '../types';
import { formatCurrency } from '../utils/formatters';
import { getActivityThemeConfig } from './AppLogo';
import { isDemoTransactionsClearedFor, isResetInProgress } from '../services/resetService';
import {
  getSavedPrinterConfig,
  printHtmlDocumentViaIframe,
  wrapThermalDocumentHtml,
} from '../utils/directPrinter';
import {
  addMoney,
  multiplyMoney,
  percentOfMoney,
  subtractMoney,
  sumMoney,
} from '../utils/money';

export interface WholesaleLedgerEntry {
  id: string;
  customerId: string;
  date: string;
  refNumber: string;
  type: 'invoice' | 'collection';
  description: string;
  debit: number; // Invoice added to customer debt
  credit: number; // Payment collected from customer
  previousBalance?: number;
  remainingBalance?: number;
  paymentMethodLabel?: string;
}

export interface ThermalCollectionVoucherData {
  voucherNumber: string;
  date: string;
  time: string;
  customerName: string;
  contactPerson: string;
  phone: string;
  previousBalance: number;
  paidAmount: number;
  remainingBalance: number;
  paymentMethod: string;
  notes: string;
}

export interface B2BQuotation {
  id: string;
  quoteNumber: string;
  customerId: string;
  customerName: string;
  itemsSummary: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  vatPercent: number;
  subtotal: number;
  netTotalWithVat: number;
  validUntil: string;
  status: 'pending' | 'converted_to_invoice';
  createdAt: string;
}

interface WholesaleViewProps {
  customers: WholesaleCustomer[];
  products?: Product[];
  currency: Currency;
  dialect: Dialect;
  businessType?: BusinessActivityMode;
  storeName?: string;
  onAddCustomer: (customer: WholesaleCustomer) => void;
  onRecordWholesaleSale: (
    customerId: string,
    amount: number,
    beanName: string,
    weightKg: number,
    productId?: string
  ) => void;
  onCollectPayment: (customerId: string, amount: number) => void;
}

const INITIAL_QUOTATIONS: B2BQuotation[] = [
  {
    id: 'qt-101',
    quoteNumber: 'QT-2026-410',
    customerId: 'ws-1',
    customerName: 'شركة النيل للاستشارات الهندسية (توريد وجبات يومية)',
    itemsSummary: 'توريد وجبات مشويات وساندوتشات ومشروبات ضيافة يومية للشركة',
    quantity: 25,
    unitPrice: 950,
    discountPercent: 10,
    vatPercent: 14,
    subtotal: 23750,
    netTotalWithVat: 24367.5,
    validUntil: '2026-10-15',
    status: 'pending',
    createdAt: '2026-09-27',
  },
  {
    id: 'qt-102',
    quoteNumber: 'QT-2026-411',
    customerId: 'ws-2',
    customerName: 'مستشفى المعادي التخصصي (تعاقد كافيتريا وإعاشة)',
    itemsSummary: 'توريد بوكسات وجبات ساخنة ومخبوزات طازجة لقسم الضيافة والإعاشة',
    quantity: 40,
    unitPrice: 680,
    discountPercent: 15,
    vatPercent: 14,
    subtotal: 27200,
    netTotalWithVat: 26356.8,
    validUntil: '2026-10-20',
    status: 'converted_to_invoice',
    createdAt: '2026-09-25',
  },
];

export const WholesaleView: React.FC<WholesaleViewProps> = ({
  customers,
  products = [],
  currency,
  dialect,
  businessType = 'restaurant_cafe',
  storeName = 'حِسبة POS & ERP',
  onAddCustomer,
  onRecordWholesaleSale,
  onCollectPayment,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'accounts' | 'quotations'>('accounts');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showNewQuoteModal, setShowNewQuoteModal] = useState(false);
  const [printableQuote, setPrintableQuote] = useState<B2BQuotation | null>(null);
  const [printableVoucher, setPrintableVoucher] =
    useState<ThermalCollectionVoucherData | null>(null);

  const isElectrical = businessType === 'electrical_hardware';
  const isBookstore = businessType === 'bookstore_stationary';
  const isPerfumery = businessType === 'perfumery';
  const isGym = businessType === 'gym_fitness';
  const isFashion = businessType === 'retail_fashion';
  const isCoffeeMill = businessType === 'coffee_mill_only';
  const actTheme = getActivityThemeConfig(businessType);

  const [quotations, setQuotations] = useState<B2BQuotation[]>(() => {
    try {
      const saved = localStorage.getItem('hisba_b2b_quotations_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_e) {}
    if (isDemoTransactionsClearedFor(businessType)) return [];
    return INITIAL_QUOTATIONS;
  });

  const saveQuotations = (updated: B2BQuotation[]) => {
    setQuotations(updated);
    try {
      localStorage.setItem('hisba_b2b_quotations_v1', JSON.stringify(updated));
    } catch (_e) {}
  };

  const [selectedCustomerForSale, setSelectedCustomerForSale] =
    useState<WholesaleCustomer | null>(null);
  const [selectedCustomerForPayment, setSelectedCustomerForPayment] =
    useState<WholesaleCustomer | null>(null);
  const [statementCustomer, setStatementCustomer] =
    useState<WholesaleCustomer | null>(null);

  const [customerLedger, setCustomerLedger] = useState<WholesaleLedgerEntry[]>(() => {
    try {
      const saved = localStorage.getItem('hisba_wholesale_ledger_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_e) {}
    if (isDemoTransactionsClearedFor(businessType)) return [];
    return [
      {
        id: 'wled-1',
        customerId: 'ws-1',
        date: '2026-09-20',
        refNumber: 'B2B-2026-501',
        type: 'invoice',
        description: 'فاتورة توريد وجبات وبوكسات ضيافة شركات (آجل)',
        debit: 20000,
        credit: 0,
      },
      {
        id: 'wled-2',
        customerId: 'ws-1',
        date: '2026-09-22',
        refNumber: 'RV-2026-711',
        type: 'collection',
        description: 'تحصيل دفعة نقدية بموجب إيصال استلام',
        debit: 0,
        credit: 5500,
      },
      {
        id: 'wled-3',
        customerId: 'ws-3',
        date: '2026-09-24',
        refNumber: 'B2B-2026-504',
        type: 'invoice',
        description: 'توريد أغذية ومشروبات شهرية للأكاديمية',
        debit: 28000,
        credit: 0,
      },
    ];
  });

  React.useEffect(() => {
    if (isResetInProgress()) return;
    try {
      localStorage.setItem('hisba_wholesale_ledger_v1', JSON.stringify(customerLedger));
    } catch (_e) {}
  }, [customerLedger]);

  const [bizName, setBizName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [creditLimit, setCreditLimit] = useState<number>(50000);
  const [discountRate, setDiscountRate] = useState<number>(15);

  const [selectedSaleProductId, setSelectedSaleProductId] = useState<string>(
    products[0]?.id || 'custom'
  );
  const [saleBeanName, setSaleBeanName] = useState(
    products[0]?.nameEg || 'توريد وجبات ومشروبات تعاقد شركات'
  );
  const [saleWeightKg, setSaleWeightKg] = useState<number>(10);
  const [pricePerKg, setPricePerKg] = useState<number>(products[0]?.price || 340);

  const [collectAmount, setCollectAmount] = useState<number>(5000);
  const [collectPaymentMethod, setCollectPaymentMethod] = useState<string>('نقدي بالخزينة');
  const [collectNotes, setCollectNotes] = useState<string>('دفعة مسددة من حساب المديونية الآجلة');

  // New Quotation Form State
  const [quoteCustomerId, setQuoteCustomerId] = useState<string>(customers[0]?.id || '');
  const [quoteItemsSummary, setQuoteItemsSummary] = useState<string>(
    isElectrical
      ? 'توريد كابلات السويدي ولوحات قواطع وإضاءة ليد للموقع'
      : isBookstore
      ? 'توريد كتب دراسية وورق تصوير ومستلزمات مكتبية'
      : isPerfumery
      ? 'توريد زيوت عطرية سويسرية وزجاجات كريستال وبوكسات هدايا'
      : isGym
      ? 'تعاقد باقات عضوية جماعية للشركة شاملة الجيم والـ InBody'
      : isCoffeeMill
      ? 'توريد مخبوزات وكرواسون وفينو يومي للكافيهات والفنادق'
      : 'توريد دفعة أصناف وخامات جملة حسب المواصفات'
  );
  const [quoteQty, setQuoteQty] = useState<number>(15);
  const [quoteUnitPrice, setQuoteUnitPrice] = useState<number>(850);
  const [quoteDiscountPct, setQuoteDiscountPct] = useState<number>(10);
  const [quoteVatPct, setQuoteVatPct] = useState<number>(14);
  const [quoteValidUntil, setQuoteValidUntil] = useState<string>('2026-10-25');

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bizName) return;

    const newCust: WholesaleCustomer = {
      id: `ws-${Date.now()}`,
      businessName: bizName,
      contactPerson: contactName,
      phone,
      address,
      balanceDue: 0,
      creditLimit,
      discountRate,
      lastOrderDate: new Date().toISOString().split('T')[0],
    };

    onAddCustomer(newCust);
    setShowAddModal(false);
    setBizName('');
    setContactName('');
    setPhone('');
    setAddress('');
  };

  const handleSaleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerForSale || saleWeightKg <= 0) return;

    const rawTotal = multiplyMoney(pricePerKg, saleWeightKg);
    const discount = percentOfMoney(rawTotal, selectedCustomerForSale.discountRate);
    const netTotal = subtractMoney(rawTotal, discount);

    onRecordWholesaleSale(
      selectedCustomerForSale.id,
      netTotal,
      saleBeanName,
      saleWeightKg,
      selectedSaleProductId !== 'custom' ? selectedSaleProductId : undefined
    );
    setCustomerLedger((prev) => [
      {
        id: `wled-${Date.now()}`,
        customerId: selectedCustomerForSale.id,
        date: new Date().toISOString().split('T')[0],
        refNumber: `B2B-${Math.floor(1000 + Math.random() * 9000)}`,
        type: 'invoice',
        description: `فاتورة آجل: ${saleWeightKg} × ${saleBeanName} (خصم ${selectedCustomerForSale.discountRate}%)`,
        debit: netTotal,
        credit: 0,
      },
      ...prev,
    ]);
    setSelectedCustomerForSale(null);
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerForPayment || collectAmount <= 0) return;

    const prevBal = selectedCustomerForPayment.balanceDue;
    const paid = Number(collectAmount);
    const remBal = Math.max(0, subtractMoney(prevBal, paid));
    const voucherNo = `RV-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const todayStr = new Date().toISOString().split('T')[0];
    const timeStr = new Date().toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    });

    onCollectPayment(selectedCustomerForPayment.id, paid);
    setCustomerLedger((prev) => [
      {
        id: `wled-pay-${Date.now()}`,
        customerId: selectedCustomerForPayment.id,
        date: todayStr,
        refNumber: voucherNo,
        type: 'collection',
        description: `${collectNotes || 'تحصيل دفعة من الحساب الآجل'} (${collectPaymentMethod})`,
        debit: 0,
        credit: paid,
        previousBalance: prevBal,
        remainingBalance: remBal,
        paymentMethodLabel: collectPaymentMethod,
      },
      ...prev,
    ]);

    setPrintableVoucher({
      voucherNumber: voucherNo,
      date: todayStr,
      time: timeStr,
      customerName: selectedCustomerForPayment.businessName,
      contactPerson: selectedCustomerForPayment.contactPerson,
      phone: selectedCustomerForPayment.phone,
      previousBalance: prevBal,
      paidAmount: paid,
      remainingBalance: remBal,
      paymentMethod: collectPaymentMethod,
      notes: collectNotes || 'تحصيل دفعة من حساب المديونية الآجلة',
    });

    setSelectedCustomerForPayment(null);
  };

  const handleCreateQuotation = (e: React.FormEvent) => {
    e.preventDefault();
    const targetCust = customers.find((c) => c.id === quoteCustomerId) || customers[0];
    const subtotal = multiplyMoney(quoteUnitPrice, quoteQty);
    const discountAmt = percentOfMoney(subtotal, quoteDiscountPct);
    const afterDiscount = Math.max(0, subtractMoney(subtotal, discountAmt));
    const vatAmt = percentOfMoney(afterDiscount, quoteVatPct);
    const netTotalWithVat = addMoney(afterDiscount, vatAmt);

    const newQ: B2BQuotation = {
      id: `qt-${Date.now()}`,
      quoteNumber: `QT-2026-${Math.floor(100 + Math.random() * 900)}`,
      customerId: targetCust?.id || 'ws-custom',
      customerName: targetCust?.businessName || 'عميل شركات B2B',
      itemsSummary: quoteItemsSummary,
      quantity: quoteQty,
      unitPrice: quoteUnitPrice,
      discountPercent: quoteDiscountPct,
      vatPercent: quoteVatPct,
      subtotal,
      netTotalWithVat,
      validUntil: quoteValidUntil,
      status: 'pending',
      createdAt: new Date().toISOString().split('T')[0],
    };

    saveQuotations([newQ, ...quotations]);
    setShowNewQuoteModal(false);
    setPrintableQuote(newQ);
  };

  const handleConvertQuoteToInvoice = (quote: B2BQuotation) => {
    if (quote.status === 'converted_to_invoice') return;
    onRecordWholesaleSale(
      quote.customerId,
      quote.netTotalWithVat,
      quote.itemsSummary,
      quote.quantity
    );
    const updated = quotations.map((q) =>
      q.id === quote.id ? { ...q, status: 'converted_to_invoice' as const } : q
    );
    saveQuotations(updated);
  };

  const totalWholesaleBalance = sumMoney(customers.map((c) => c.balanceDue));

  const accountsTabTitle = isElectrical
    ? 'حسابات المقاولين والمهندسين والآجل'
    : isBookstore
    ? 'حسابات المدارس والسناتر والآجل'
    : isPerfumery
    ? 'حسابات تجار العطور والفروع والآجل'
    : isGym
    ? 'حسابات تعاقدات الشركات وأقساط المشتركين'
    : isFashion
    ? 'حسابات تجار الجملة والعملاء الآجل'
    : isCoffeeMill
    ? 'حسابات الكافيهات والفنادق (توريد مخبوزات آجل)'
    : 'حسابات عملاء الآجل والشركات';

  const printThermalVoucher80mm = (v: ThermalCollectionVoucherData) => {
    const esc = (raw: string) =>
      String(raw || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const bodyHtml = [
      `<div class="receipt-page">`,
      `  <div class="center">`,
      `    <div class="title">${esc(storeName)}</div>`,
      `    <div class="sub-bold">${esc(actTheme.titleAr)}</div>`,
      `    <div class="badge-outline" style="margin-top:4px;">سند قبض / إيصال تحصيل دفعة</div>`,
      `  </div>`,
      `  <div class="hr"></div>`,
      `  <div class="row"><span>رقم السند:</span><span dir="ltr">${esc(v.voucherNumber)}</span></div>`,
      `  <div class="row"><span>التاريخ والوقت:</span><span dir="ltr">${esc(v.date)} - ${esc(v.time)}</span></div>`,
      `  <div class="row"><span>العميل / الجهة:</span><span>${esc(v.customerName)}</span></div>`,
      `  <div class="row"><span>المسؤول:</span><span>${esc(v.contactPerson || '—')}${v.phone ? ` (${esc(v.phone)})` : ''}</span></div>`,
      `  <div class="row"><span>طريقة الدفع:</span><span>${esc(v.paymentMethod)}</span></div>`,
      `  <div class="box">`,
      `    <div class="row"><span>الرصيد السابق قبل الدفعة:</span><span dir="ltr">${v.previousBalance.toFixed(2)} ج.م</span></div>`,
      `    <div class="total-box"><span>المبلغ المحصل الآن:</span><span dir="ltr">${v.paidAmount.toFixed(2)} ج.م</span></div>`,
      `    <div class="row"><span>الرصيد المتبقي بذمة العميل:</span><span dir="ltr">${v.remainingBalance.toFixed(2)} ج.م</span></div>`,
      `  </div>`,
      `  <div class="row"><span>البيان:</span><span>${esc(v.notes)}</span></div>`,
      `  <div class="row" style="margin-top:10px;"><span>توقيع المستلم (الخزينة):</span><span>..................</span></div>`,
      `  <div class="hr"></div>`,
      `  <div class="center sub">إيصال رسمي معتمد من منظومة حِسبة POS &amp; ERP</div>`,
      `  <div class="cutter-feed-space" aria-hidden="true"></div>`,
      `</div>`,
    ].join('\n');
    const html = wrapThermalDocumentHtml(
      bodyHtml,
      `إيصال تحصيل نقدية - ${v.voucherNumber}`,
      '80mm'
    );
    const printerCfg = getSavedPrinterConfig();
    printHtmlDocumentViaIframe(html, {
      paperWidth: '80mm',
      printerName: printerCfg.cashierPrinterName || undefined,
    });
  };

  return (
    <div className="space-y-5">
      {/* Header & Sub-Tabs */}
      <div className="rounded-2xl border border-[#E4E4DF] bg-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1 bg-[#F4F4F2] p-1 rounded-xl border border-[#E4E4DF] overflow-x-auto no-scrollbar scroll-smooth flex-nowrap sm:flex-wrap w-full lg:w-fit">
          <button
            type="button"
            onClick={() => setActiveSubTab('accounts')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeSubTab === 'accounts'
                ? 'bg-[#0B0F14] text-white'
                : 'text-[#525A65] hover:text-[#0B0F14]'
            }`}
          >
            <Building2 className="h-4 w-4" />
            <span className="tabular-nums">{accountsTabTitle} ({customers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('quotations')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeSubTab === 'quotations'
                ? 'bg-[#0B0F14] text-white'
                : 'text-[#525A65] hover:text-[#0B0F14]'
            }`}
          >
            <FileText className="h-4 w-4" />
            <span className="tabular-nums">عروض الأسعار والفواتير الضريبية B2B ({quotations.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-right pl-3 border-l border-[#E4E4DF]">
            <span className="text-[11px] text-[#525A65] block font-semibold">
              إجمالي المديونيات الآجلة
            </span>
            <span className="text-sm sm:text-base font-bold text-[#0B0F14] font-mono tabular-nums">
              {formatCurrency(totalWholesaleBalance, currency, dialect)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowNewQuoteModal(true)}
            className="flex items-center gap-1.5 rounded-xl bg-white hover:bg-[#F9F9F7] border border-[#E4E4DF] px-3.5 py-2 text-xs font-semibold text-[#0B0F14] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <FileText className="h-4 w-4" />
            <span>إصدار عرض سعر رسمي</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 rounded-xl bg-[#0B0F14] hover:bg-[#161F29] px-4 py-2 text-xs font-bold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة عميل جملة / آجل</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          TAB 1: WHOLESALE CUSTOMERS & CREDIT ACCOUNTS
      ===================================================================== */}
      {activeSubTab === 'accounts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {customers.map((cust) => {
            const isNearLimit = cust.balanceDue >= cust.creditLimit * 0.8;

            return (
              <div
                key={cust.id}
                className="rounded-2xl border border-[#E4E4DF] bg-white p-4 sm:p-5 hover:border-[#0B0F14]/35 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200 mb-3">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm sm:text-base line-clamp-1">
                        {cust.businessName}
                      </h3>
                      <div className="text-xs text-slate-500 font-medium">
                        {cust.contactPerson}
                      </div>
                    </div>

                    <span className="text-[11px] font-semibold font-mono tabular-nums text-amber-700 shrink-0">
                      خصم {cust.discountRate}%
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-700 py-2.5 border-b border-slate-100 mb-3">
                    <div className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                      <span dir="ltr" className="font-mono tabular-nums text-[11px]">
                        {cust.phone}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                      <span className="text-[11px] truncate">{cust.address}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-500 text-[11px]">
                      <Clock className="h-3 w-3 text-slate-400 shrink-0" />
                      <span className="font-mono tabular-nums">آخر معاملة: {cust.lastOrderDate}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 mb-3 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-700 font-semibold">المديونية المستحقة عليه</span>
                      <span
                        className={`font-mono tabular-nums font-bold text-sm ${
                          cust.balanceDue > 0 ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatCurrency(cust.balanceDue, currency, dialect)}
                      </span>
                    </div>

                    <div className="flex justify-between text-slate-500 text-[11px]">
                      <span>الحد الائتماني المسموح</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrency(cust.creditLimit, currency, dialect)}
                      </span>
                    </div>

                    {isNearLimit && (
                      <div className="text-[11px] text-rose-700 font-semibold bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-200 text-center">
                        تنبيه: العميل اقترب من الحد الائتماني الأقصى
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 pt-3 border-t border-[#E4E4DF]">
                  <button
                    onClick={() => {
                      if (products[0]) {
                        setSelectedSaleProductId(products[0].id);
                        setSaleBeanName(products[0].nameEg);
                        setPricePerKg(products[0].price);
                      }
                      setSelectedCustomerForSale(cust);
                    }}
                    className="flex items-center justify-center gap-1 py-2 rounded-lg bg-[#0B0F14] hover:bg-[#161F29] text-white text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Package className="h-3.5 w-3.5" />
                    <span>فاتورة آجل</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStatementCustomer(cust)}
                    className="flex items-center justify-center gap-1 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 text-[11px] font-semibold transition-colors border border-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    <span>كشف حساب</span>
                  </button>

                  <button
                    onClick={() => {
                      setCollectAmount(Math.min(5000, cust.balanceDue));
                      setSelectedCustomerForPayment(cust);
                    }}
                    disabled={cust.balanceDue <= 0}
                    className={`flex items-center justify-center gap-1 py-2 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      cust.balanceDue > 0
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <DollarSign className="h-3.5 w-3.5" />
                    <span>تحصيل</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* =====================================================================
          TAB 2: B2B QUOTATIONS & TAX INVOICES
      ===================================================================== */}
      {activeSubTab === 'quotations' && (
        <div className="rounded-2xl border border-[#E4E4DF] bg-white overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#E4E4DF] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0B0F14] flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-[#525A65]" />
                <span>سجل عروض الأسعار والفواتير الضريبية للشركات (B2B Quotations)</span>
              </h3>
              <p className="text-xs text-[#525A65] mt-0.5">
                أصدر عرض سعر رسمي شامل ضريبة القيمة المضافة وحوّله بضغطة زر واحدة إلى فاتورة بيع آجل معتمدة في حساب العميل
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-[#E4E4DF] bg-[#F9F9F7] text-[#525A65] font-bold">
                  <th className="p-3.5">رقم العرض</th>
                  <th className="p-3.5">الشركة / العميل</th>
                  <th className="p-3.5">بيان الأصناف والكمية</th>
                  <th className="p-3.5">الخصم والضريبة</th>
                  <th className="p-3.5">الصافي شامل الضريبة</th>
                  <th className="p-3.5">صالح حتى</th>
                  <th className="p-3.5">الحالة</th>
                  <th className="p-3.5">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4DF] text-[#0B0F14]">
                {quotations.map((q) => (
                  <tr key={q.id} className="hover:bg-[#F9F9F7] transition-colors">
                    <td className="p-3.5 font-mono tabular-nums font-bold text-slate-900">
                      {q.quoteNumber}
                    </td>
                    <td className="p-3.5 font-semibold text-slate-900">{q.customerName}</td>
                    <td className="p-3.5">
                      <div className="font-semibold text-slate-800">{q.itemsSummary}</div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                        الكمية: {q.quantity} · سعر الوحدة: {q.unitPrice} ج.م
                      </div>
                    </td>
                    <td className="p-3.5 font-mono tabular-nums text-[11px] text-slate-600">
                      خصم {q.discountPercent}% · ضريبة {q.vatPercent}%
                    </td>
                    <td className="p-3.5 font-mono tabular-nums font-bold text-sm text-slate-900">
                      {formatCurrency(q.netTotalWithVat, currency, dialect)}
                    </td>
                    <td className="p-3.5 font-mono tabular-nums text-[11px] text-slate-600">
                      {q.validUntil}
                    </td>
                    <td className="p-3.5">
                      {q.status === 'converted_to_invoice' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>تم التحويل لفاتورة</span>
                        </span>
                      ) : (
                        <span className="text-amber-700 font-semibold">عرض سعر ساري</span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <div className="flex items-center gap-1.5">
                        {q.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => handleConvertQuoteToInvoice(q)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <ArrowRightLeft className="h-3 w-3" />
                            <span>تحويل لفاتورة</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPrintableQuote(q)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold text-[11px] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>طباعة</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Create New Official Quotation */}
      {showNewQuoteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setShowNewQuoteModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إصدار عرض سعر رسمي للشركات والعملاء"
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-xs space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="h-4 w-4 text-slate-700" />
                <span>إصدار عرض سعر رسمي للشركات والعملاء (Quotation)</span>
              </h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setShowNewQuoteModal(false)}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateQuotation} className="space-y-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  اختر العميل / الشركة:
                </label>
                <select
                  value={quoteCustomerId}
                  onChange={(e) => setQuoteCustomerId(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-semibold focus:outline-none focus:border-slate-900"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.businessName} ({c.contactPerson})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  بيان الأصناف والمواصفات في عرض السعر:
                </label>
                <input
                  type="text"
                  required
                  value={quoteItemsSummary}
                  onChange={(e) => setQuoteItemsSummary(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">الكمية:</label>
                  <input
                    type="number"
                    min="1"
                    value={quoteQty}
                    onChange={(e) => setQuoteQty(Number(e.target.value))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">سعر الوحدة:</label>
                  <input
                    type="number"
                    min="1"
                    value={quoteUnitPrice}
                    onChange={(e) => setQuoteUnitPrice(Number(e.target.value))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">الخصم %:</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={quoteDiscountPct}
                    onChange={(e) => setQuoteDiscountPct(Number(e.target.value))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">الضريبة %:</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={quoteVatPct}
                    onChange={(e) => setQuoteVatPct(Number(e.target.value))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  تاريخ انتهاء صلاحية العرض:
                </label>
                <input
                  type="date"
                  value={quoteValidUntil}
                  onChange={(e) => setQuoteValidUntil(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 flex items-center justify-between">
                <span className="font-semibold text-slate-700">الصافي النهائي شامل الضريبة:</span>
                <span className="font-mono tabular-nums font-bold text-base text-slate-900">
                  {formatCurrency(
                    quoteQty *
                      quoteUnitPrice *
                      (1 - quoteDiscountPct / 100) *
                      (1 + quoteVatPct / 100),
                    currency,
                    dialect
                  )}
                </span>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewQuoteModal(false)}
                  className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
                >
                  حفظ ومعاينة عرض السعر
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Printable Quotation / B2B Tax Invoice */}
      {printableQuote && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setPrintableQuote(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              printableQuote.status === 'converted_to_invoice'
                ? 'فاتورة ضريبية مبسطة للشركات'
                : 'عرض سعر رسمي معتمد'
            }
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl text-xs space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="text-xs font-semibold text-slate-600">
                  حِسبة للإدارة والمبيعات المؤسسية (B2B ERP)
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  {printableQuote.status === 'converted_to_invoice'
                    ? 'فاتورة ضريبية مبسطة للشركات (Tax Invoice)'
                    : 'عرض سعر رسمي معتمد (Official Quotation)'}
                </h3>
                <div className="font-mono tabular-nums text-slate-500 mt-0.5">
                  رقم المستند: {printableQuote.quoteNumber} · التاريخ: {printableQuote.createdAt}
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setPrintableQuote(null)}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-lg border border-slate-200 p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-600 font-semibold">مقدم إلى السادة:</span>
                <span className="font-bold text-slate-900">{printableQuote.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 font-semibold">صالح حتى تاريخ:</span>
                <span className="font-mono tabular-nums font-semibold text-slate-800">{printableQuote.validUntil}</span>
              </div>
              <div className="pt-2 border-t border-slate-200">
                <span className="text-slate-600 font-semibold block mb-1">بيان التوريد:</span>
                <div className="font-semibold text-slate-900">{printableQuote.itemsSummary}</div>
                <div className="font-mono tabular-nums text-slate-600 mt-1">
                  الكمية: {printableQuote.quantity} × {printableQuote.unitPrice} ج.م ={' '}
                  {formatCurrency(printableQuote.subtotal, currency, dialect)}
                </div>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between font-semibold text-slate-700">
                <span>الخصم التجاري ({printableQuote.discountPercent}%) + الضريبة ({printableQuote.vatPercent}%):</span>
                <span className="font-mono tabular-nums font-bold text-base text-slate-900">
                  {formatCurrency(printableQuote.netTotalWithVat, currency, dialect)}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setPrintableQuote(null)}
                className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة المستند الرسمي</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: New Wholesale Customer */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تسجيل عميل جملة أو حساب آجل جديد"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-xs space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-slate-700" />
                <span>تسجيل عميل جملة أو حساب آجل جديد</span>
              </h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-3">
              <div>
                <label className="block text-slate-700 mb-1 font-semibold">
                  اسم العميل أو الكافيه:
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: كافيه سبوت هليوبوليس"
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">
                    اسم المسؤول:
                  </label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="أ/ أحمد النجار"
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">
                    رقم الهاتف:
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="010..."
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1 font-semibold">
                  العنوان:
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="القاهرة - المعادي"
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">
                    الحد الائتماني الآجل (ج.م):
                  </label>
                  <input
                    type="number"
                    value={creditLimit}
                    onChange={(e) => setCreditLimit(Number(e.target.value))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">
                    نسبة الخصم %:
                  </label>
                  <input
                    type="number"
                    value={discountRate}
                    onChange={(e) => setDiscountRate(Number(e.target.value))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                >
                  حفظ العميل
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Wholesale Sale */}
      {selectedCustomerForSale && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setSelectedCustomerForSale(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`إصدار فاتورة جملة لـ ${selectedCustomerForSale.businessName}`}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-xs space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Package className="h-4 w-4 text-slate-700" />
                <span>إصدار فاتورة جملة لـ {selectedCustomerForSale.businessName}</span>
              </h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setSelectedCustomerForSale(null)}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaleSubmit} className="space-y-3">
              {products.length > 0 && (
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">
                    اختر من أصناف المخزن (يُخصم من الرصيد تلقائياً):
                  </label>
                  <select
                    value={selectedSaleProductId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedSaleProductId(val);
                      if (val !== 'custom') {
                        const found = products.find((p) => p.id === val);
                        if (found) {
                          setSaleBeanName(found.nameEg);
                          setPricePerKg(found.price);
                        }
                      }
                    }}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-semibold focus:outline-none focus:border-slate-900"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nameEg} — السعر: {p.price} ج.م (الرصيد: {p.stock})
                      </option>
                    ))}
                    <option value="custom">+ بند توريد خاص للشركات (بدون خصم مخزني)</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-slate-700 mb-1 font-semibold">
                  بيان الصنف / التوريد بالفاتورة:
                </label>
                <input
                  type="text"
                  value={saleBeanName}
                  onChange={(e) => setSaleBeanName(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">
                    الكمية / العدد:
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={saleWeightKg}
                    onChange={(e) => setSaleWeightKg(Number(e.target.value))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">
                    سعر الوحدة (ج.م):
                  </label>
                  <input
                    type="number"
                    value={pricePerKg}
                    onChange={(e) => setPricePerKg(Number(e.target.value))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                    required
                  />
                </div>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 space-y-1 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>الإجمالي قبل الخصم:</span>
                  <span className="font-mono tabular-nums">{saleWeightKg * pricePerKg} ج.م</span>
                </div>
                <div className="flex justify-between text-emerald-800 font-semibold">
                  <span>خصم الجملة ({selectedCustomerForSale.discountRate}%):</span>
                  <span className="font-mono tabular-nums">
                    -{(saleWeightKg * pricePerKg * selectedCustomerForSale.discountRate) / 100} ج.م
                  </span>
                </div>
                <div className="flex justify-between text-slate-900 font-bold text-sm pt-1.5 border-t border-slate-200">
                  <span>الصافي المضاف لحساب العميل:</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {(
                      saleWeightKg *
                      pricePerKg *
                      (1 - selectedCustomerForSale.discountRate / 100)
                    ).toFixed(2)}{' '}
                    ج.م
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCustomerForSale(null)}
                  className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
                >
                  تأكيد الفاتورة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Collect Payment */}
      {selectedCustomerForPayment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setSelectedCustomerForPayment(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`تحصيل دفعة من ${selectedCustomerForPayment.businessName}`}
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-xs space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-slate-700" />
                <span>تحصيل دفعة من {selectedCustomerForPayment.businessName}</span>
              </h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setSelectedCustomerForPayment(null)}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div className="text-slate-600 font-medium">المديونية الحالية:</div>
              <div className="text-base font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {formatCurrency(selectedCustomerForPayment.balanceDue, currency, dialect)}
              </div>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-3">
              <div>
                <label className="block text-slate-700 mb-1 font-semibold">
                  المبلغ المحصل الآن (ج.م):
                </label>
                <input
                  type="number"
                  min="1"
                  max={selectedCustomerForPayment.balanceDue}
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(Number(e.target.value))}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono tabular-nums text-sm font-bold focus:outline-none focus:border-slate-900"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">
                    طريقة التحصيل:
                  </label>
                  <select
                    value={collectPaymentMethod}
                    onChange={(e) => setCollectPaymentMethod(e.target.value)}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 text-slate-900 font-semibold focus:outline-none focus:border-slate-900"
                  >
                    <option value="نقدي بالخزينة">نقدي بالخزينة</option>
                    <option value="تحويل إنستا باي (InstaPay)">إنستا باي (InstaPay)</option>
                    <option value="محفظة فودافون كاش">فودافون كاش</option>
                    <option value="تحويل بنكي / شيك">تحويل بنكي / شيك</option>
                    <option value="فيزا / ماكينة الصراف">فيزا / بطاقة بنكية</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">
                    المتبقي بعد الدفعة:
                  </label>
                  <div className="w-full rounded-lg bg-emerald-50 border border-emerald-200 p-2 text-emerald-900 font-mono tabular-nums font-bold text-center">
                    {Math.max(0, subtractMoney(selectedCustomerForPayment.balanceDue, collectAmount || 0)).toFixed(2)} ج.م
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1 font-semibold">
                  ملاحظات الإيصال (تظهر في سند القبض):
                </label>
                <input
                  type="text"
                  value={collectNotes}
                  onChange={(e) => setCollectNotes(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCustomerForPayment(null)}
                  className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>تأكيد وإصدار إيصال 80mm</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Official 80mm Thermal Collection Voucher (سند قبض / إيصال تحصيل دفعة) */}
      {printableVoucher && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setPrintableVoucher(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="سند قبض وإيصال تحصيل دفعة"
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-xs space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    سند قبض / إيصال تحصيل دفعة (80mm)
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    تم خصم الدفعة من مديونية العميل وتحديث كشف الحساب
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setPrintableVoucher(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 80mm Thermal Receipt Preview Card */}
            <div className="rounded-lg border-2 border-dashed border-slate-700 bg-[#FFFDF9] p-4 font-sans text-slate-900 space-y-2.5">
              <div className="text-center border-b border-dashed border-slate-400 pb-2.5">
                <div className="text-sm font-bold">{storeName}</div>
                <div className="text-[11px] font-medium text-slate-500">{actTheme.titleAr}</div>
                <span className="inline-block mt-1 px-2.5 py-0.5 rounded border border-slate-900 text-[11px] font-bold">
                  إيصال استلام نقدية / دفعة آجل
                </span>
              </div>

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">رقم السند:</span>
                  <strong className="font-mono tabular-nums">{printableVoucher.voucherNumber}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">التاريخ والوقت:</span>
                  <strong className="font-mono tabular-nums">
                    {printableVoucher.date} · {printableVoucher.time}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">العميل / الجهة:</span>
                  <strong>{printableVoucher.customerName}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">طريقة السداد:</span>
                  <strong>{printableVoucher.paymentMethod}</strong>
                </div>
              </div>

              <div className="rounded-lg bg-slate-100 p-2.5 border border-slate-300 space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="font-semibold text-slate-600">الرصيد السابق قبل الدفعة:</span>
                  <span className="font-mono tabular-nums font-semibold">
                    {formatCurrency(printableVoucher.previousBalance, currency, dialect)}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-bold text-emerald-800 pt-1 border-t border-slate-200">
                  <span>المبلغ المحصل الآن:</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(printableVoucher.paidAmount, currency, dialect)}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-bold text-rose-700 pt-1 border-t border-slate-200">
                  <span>الرصيد المتبقي بذمة العميل:</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(printableVoucher.remainingBalance, currency, dialect)}
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-slate-600 pt-1">
                <strong>البيان:</strong> {printableVoucher.notes}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => printThermalVoucher80mm(printableVoucher)}
                className="flex-1 py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة بون تحصيل 80mm</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const cleanPhone = (printableVoucher.phone || '').replace(/\D/g, '');
                  const intlPhone = cleanPhone.startsWith('0')
                    ? `2${cleanPhone}`
                    : cleanPhone || '';
                  const msg = encodeURIComponent(
                    `إيصال تحصيل دفعة رسمي — ${storeName}\nرقم الإيصال: ${printableVoucher.voucherNumber}\nالعميل: ${printableVoucher.customerName}\nالرصيد السابق: ${printableVoucher.previousBalance} ج.م\nالمبلغ المسدد: ${printableVoucher.paidAmount} ج.م (${printableVoucher.paymentMethod})\nالرصيد المتبقي: ${printableVoucher.remainingBalance} ج.م\nشكراً لتعاملكم معنا.`
                  );
                  const link = document.createElement('a');
                  link.href = intlPhone
                    ? `https://wa.me/${intlPhone}?text=${msg}`
                    : `https://wa.me/?text=${msg}`;
                  link.target = '_blank';
                  link.rel = 'noopener noreferrer';
                  link.click();
                }}
                className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageCircle className="h-4 w-4" />
                <span>واتساب</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Wholesale Customer Statement of Account (كشف حساب عميل آجل تفصيلي) */}
      {statementCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
          onClick={() => setStatementCustomer(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`كشف حساب عميل آجل: ${statementCustomer.businessName}`}
            className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl text-xs space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-3 border-b border-slate-200">
              <div>
                <span className="text-[11px] font-semibold text-slate-500">
                  كشف حساب عميل آجل وشركات · {actTheme.shortTitleAr}
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  {statementCustomer.businessName}
                </h3>
                <div className="text-[11px] text-slate-500 font-medium">
                  المسؤول: {statementCustomer.contactPerson} · هاتف: <span className="font-mono tabular-nums">{statementCustomer.phone}</span> · خصم التعاقد: <span className="font-mono tabular-nums">{statementCustomer.discountRate}%</span>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setStatementCustomer(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
              <div>
                <span className="text-slate-500 font-medium block">الحد الائتماني المسموح</span>
                <span className="font-mono tabular-nums font-bold text-sm text-slate-900">
                  {formatCurrency(statementCustomer.creditLimit, currency, dialect)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 font-medium block">آخر معاملة مسجلة</span>
                <span className="font-mono tabular-nums font-bold text-sm text-slate-800">
                  {statementCustomer.lastOrderDate}
                </span>
              </div>
              <div>
                <span className="text-slate-500 font-medium block">المديونية المستحقة عليه</span>
                <span className="font-mono tabular-nums font-bold text-base text-rose-700">
                  {formatCurrency(statementCustomer.balanceDue, currency, dialect)}
                </span>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden max-h-72 overflow-y-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="p-2.5">التاريخ</th>
                    <th className="p-2.5">رقم المستند</th>
                    <th className="p-2.5">البيان والحركة</th>
                    <th className="p-2.5">مدين (فواتير مسحوبات)</th>
                    <th className="p-2.5">دائن (دفعات محصلة)</th>
                    <th className="p-2.5 text-center">إيصال</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {customerLedger
                    .filter((e) => e.customerId === statementCustomer.id)
                    .map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50">
                        <td className="p-2.5 font-mono tabular-nums text-slate-600">{entry.date}</td>
                        <td className="p-2.5 font-mono tabular-nums font-bold text-slate-900">
                          {entry.refNumber}
                        </td>
                        <td className="p-2.5 font-medium text-slate-900">{entry.description}</td>
                        <td className="p-2.5 font-mono tabular-nums font-bold text-rose-700">
                          {entry.debit > 0 ? `+${entry.debit.toFixed(0)} ج.م` : '—'}
                        </td>
                        <td className="p-2.5 font-mono tabular-nums font-bold text-emerald-700">
                          {entry.credit > 0 ? `-${entry.credit.toFixed(0)} ج.م` : '—'}
                        </td>
                        <td className="p-2.5 text-center">
                          {entry.type === 'collection' && entry.credit > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPrintableVoucher({
                                  voucherNumber: entry.refNumber,
                                  date: entry.date,
                                  time: '12:00 م',
                                  customerName: statementCustomer.businessName,
                                  contactPerson: statementCustomer.contactPerson,
                                  phone: statementCustomer.phone,
                                  previousBalance:
                                    entry.previousBalance ??
                                    addMoney(statementCustomer.balanceDue, entry.credit),
                                  paidAmount: entry.credit,
                                  remainingBalance:
                                    entry.remainingBalance ?? statementCustomer.balanceDue,
                                  paymentMethod: entry.paymentMethodLabel || 'نقدي بالخزينة',
                                  notes: entry.description,
                                })
                              }
                              className="px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Printer className="h-3 w-3" />
                              <span>إيصال 80mm</span>
                            </button>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  {customerLedger.filter((e) => e.customerId === statementCustomer.id).length ===
                    0 && (
                    <tr>
                      <td colSpan={6} className="p-4 text-center text-slate-500 font-medium">
                        لا توجد حركات مسجلة بعد — أي فاتورة آجل أو تحصيل نقدي يظهر هنا بالتفصيل
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setStatementCustomer(null)}
                className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة كشف الحساب</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
