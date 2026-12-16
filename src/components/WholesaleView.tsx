import React, { useState } from 'react';
import {
  Building2,
  Plus,
  Phone,
  MapPin,
  DollarSign,
  Package,
  Clock,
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
  getSectorScopedHubStorageKey,
  readEncryptedOrPlainHubState,
  readSectorScopedHubState,
  resolveHubSectorSuffix,
  writeSectorScopedHubState,
} from '../utils/sectorHubSync';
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
import {
  PageHeader,
  Md3KpiGrid,
  Md3DataTableShell,
  SideDrawer,
  MetricCell,
  StatusIndicator,
  EmptyStateView,
  ModalShell,
} from './ui/SaasPrimitives';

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
  productId?: string;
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
  salonGenderMode?: string;
  taxRatePercent?: number;
  taxPricingMode?: 'tax_inclusive' | 'tax_exclusive';
  storeName?: string;
  onAddCustomer: (customer: WholesaleCustomer) => void;
  onRecordWholesaleSale: (
    customerId: string,
    amount: number,
    beanName: string,
    weightKg: number,
    productId?: string,
    productQty?: number,
    taxMeta?: { includesVat?: boolean; vatPercent?: number }
  ) => { ok: boolean; errorMessage?: string } | void;
  onCollectPayment: (
    customerId: string,
    amount: number,
    paymentMethodLabel?: string
  ) => { ok: boolean; errorMessage?: string } | void;
  onRequireActivatedLicense?: () => boolean;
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
  salonGenderMode,
  taxRatePercent = 14,
  taxPricingMode = 'tax_exclusive',
  storeName = 'حِسبة POS & ERP',
  onAddCustomer,
  onRecordWholesaleSale,
  onCollectPayment,
  onRequireActivatedLicense,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'accounts' | 'quotations'>('accounts');
  const [tableDensity, setTableDensity] = useState<'standard' | 'compact'>('standard');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showNewQuoteModal, setShowNewQuoteModal] = useState(false);
  const [printableQuote, setPrintableQuote] = useState<B2BQuotation | null>(null);
  const [printableVoucher, setPrintableVoucher] =
    useState<ThermalCollectionVoucherData | null>(null);
  const [wholesaleError, setWholesaleError] = useState<string | null>(null);

  const isElectrical = businessType === 'electrical_hardware';
  const isBookstore = businessType === 'bookstore_stationary';
  const isPerfumery = businessType === 'perfumery';
  const isGym = businessType === 'gym_fitness';
  const isFashion = businessType === 'retail_fashion';
  const isCoffeeMill = businessType === 'coffee_mill_only';
  const actTheme = getActivityThemeConfig(businessType);

  const [quotations, setQuotations] = useState<B2BQuotation[]>(() => {
    const saved = readSectorScopedHubState<B2BQuotation[] | null>(
      'hisba_b2b_quotations_v1',
      businessType,
      null,
      salonGenderMode
    );
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(businessType, salonGenderMode)) return [];
    return INITIAL_QUOTATIONS;
  });

  const saveQuotations = (updated: B2BQuotation[]) => {
    setQuotations(updated);
    writeSectorScopedHubState(
      'hisba_b2b_quotations_v1',
      businessType,
      updated,
      salonGenderMode
    );
  };

  const [selectedCustomerForSale, setSelectedCustomerForSale] =
    useState<WholesaleCustomer | null>(null);
  const [selectedCustomerForPayment, setSelectedCustomerForPayment] =
    useState<WholesaleCustomer | null>(null);
  const [statementCustomer, setStatementCustomer] =
    useState<WholesaleCustomer | null>(null);

  const INITIAL_WHOLESALE_LEDGER: WholesaleLedgerEntry[] = [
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

  const [customerLedger, setCustomerLedger] = useState<WholesaleLedgerEntry[]>(() => {
    const saved = readSectorScopedHubState<WholesaleLedgerEntry[] | null>(
      'hisba_wholesale_ledger_v1',
      businessType,
      null,
      salonGenderMode
    );
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(businessType, salonGenderMode)) return [];
    return INITIAL_WHOLESALE_LEDGER;
  });

  React.useEffect(() => {
    const nextQuotes = readSectorScopedHubState<B2BQuotation[] | null>(
      'hisba_b2b_quotations_v1',
      businessType,
      null,
      salonGenderMode
    );
    if (Array.isArray(nextQuotes)) {
      setQuotations(nextQuotes);
    } else {
      setQuotations(
        isDemoTransactionsClearedFor(businessType, salonGenderMode) ? [] : INITIAL_QUOTATIONS
      );
    }
    const nextLedger = readSectorScopedHubState<WholesaleLedgerEntry[] | null>(
      'hisba_wholesale_ledger_v1',
      businessType,
      null,
      salonGenderMode
    );
    if (Array.isArray(nextLedger)) {
      setCustomerLedger(nextLedger);
    } else {
      setCustomerLedger(
        isDemoTransactionsClearedFor(businessType, salonGenderMode) ? [] : INITIAL_WHOLESALE_LEDGER
      );
    }
  }, [businessType, salonGenderMode]);

  React.useEffect(() => {
    if (isResetInProgress()) return;
    writeSectorScopedHubState(
      'hisba_wholesale_ledger_v1',
      businessType,
      customerLedger,
      salonGenderMode
    );
  }, [customerLedger, businessType, salonGenderMode]);

  React.useEffect(() => {
    const quotesKey = getSectorScopedHubStorageKey(
      'hisba_b2b_quotations_v1',
      businessType,
      salonGenderMode
    );
    const ledgerKey = getSectorScopedHubStorageKey(
      'hisba_wholesale_ledger_v1',
      businessType,
      salonGenderMode
    );
    const onHubsUpdated = () => {
      const nextQuotes = readEncryptedOrPlainHubState<B2BQuotation[] | null>(
        quotesKey,
        null
      );
      if (Array.isArray(nextQuotes)) setQuotations(nextQuotes);
      const nextLedger = readEncryptedOrPlainHubState<WholesaleLedgerEntry[] | null>(
        ledgerKey,
        null
      );
      if (Array.isArray(nextLedger)) setCustomerLedger(nextLedger);
    };
    window.addEventListener('hesba-hubs-updated', onHubsUpdated);
    return () => window.removeEventListener('hesba-hubs-updated', onHubsUpdated);
  }, [businessType, salonGenderMode]);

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
  const [quoteVatPct, setQuoteVatPct] = useState<number>(
    taxPricingMode === 'tax_inclusive' ? 0 : taxRatePercent
  );
  const [quoteValidUntil, setQuoteValidUntil] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  });

  const nextSequentialWholesaleRef = (prefix: 'B2B' | 'RV' | 'QT'): string => {
    const year = new Date().getFullYear();
    const fullPrefix = `${prefix}-${year}-`;
    let maxSeq = 0;
    const scanRefs = [
      ...customerLedger.map((e) => e.refNumber),
      ...quotations.map((q) => q.quoteNumber),
    ];
    for (const ref of scanRefs) {
      if (typeof ref === 'string' && ref.startsWith(fullPrefix)) {
        const parsed = parseInt(ref.slice(fullPrefix.length), 10);
        if (Number.isFinite(parsed) && parsed > maxSeq) maxSeq = parsed;
      }
    }
    const suffix = resolveHubSectorSuffix(businessType, salonGenderMode);
    const seqStorageKey = `hisba_ws_seq_${suffix}_${prefix}_${year}`;
    let storedSeq = 0;
    try {
      storedSeq = parseInt(localStorage.getItem(seqStorageKey) || '0', 10) || 0;
    } catch {}
    const nextSeq = Math.max(maxSeq, storedSeq) + 1;
    try {
      localStorage.setItem(seqStorageKey, String(nextSeq));
    } catch {}
    return `${fullPrefix}${String(nextSeq).padStart(4, '0')}`;
  };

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

    const selectedProd =
      selectedSaleProductId !== 'custom'
        ? products.find((p) => p.id === selectedSaleProductId)
        : undefined;

    const discountedUnitPrice = subtractMoney(
      pricePerKg,
      percentOfMoney(pricePerKg, selectedCustomerForSale.discountRate)
    );
    if (selectedProd && selectedProd.cost > 0 && discountedUnitPrice < selectedProd.cost) {
      setWholesaleError(
        `البيع بأقل من التكلفة مرفوض: سعر الوحدة بعد خصم العميل (${discountedUnitPrice.toFixed(
          2
        )} ج.م) أقل من التكلفة (${selectedProd.cost.toFixed(2)} ج.م).`
      );
      return;
    }

    if (selectedProd && selectedProd.stock < saleWeightKg) {
      setWholesaleError(
        `الرصيد بالمخزن غير كافٍ للصنف "${selectedProd.nameEg}" (المتاح: ${selectedProd.stock}، المطلوب: ${saleWeightKg}).`
      );
      return;
    }

    const effectiveTaxPct =
      taxPricingMode === 'tax_inclusive' ? 0 : Math.max(0, Number(taxRatePercent) || 0);
    const rawTotal = multiplyMoney(pricePerKg, saleWeightKg);
    const discount = percentOfMoney(rawTotal, selectedCustomerForSale.discountRate);
    const netTotal = subtractMoney(rawTotal, discount);
    const vatAmt = effectiveTaxPct > 0 ? percentOfMoney(netTotal, effectiveTaxPct) : 0;
    const grossTotal = addMoney(netTotal, vatAmt);
    const projectedBalance = addMoney(selectedCustomerForSale.balanceDue, grossTotal);

    if (
      selectedCustomerForSale.creditLimit > 0 &&
      projectedBalance > selectedCustomerForSale.creditLimit
    ) {
      setWholesaleError(
        `تجاوز الحد الائتماني المسموح للعميل (${selectedCustomerForSale.creditLimit.toFixed(
          2
        )} ج.م). المديونية المتوقعة: ${projectedBalance.toFixed(2)} ج.م.`
      );
      return;
    }

    const qtyToDeduct = selectedSaleProductId !== 'custom' ? saleWeightKg : undefined;
    const res = onRecordWholesaleSale(
      selectedCustomerForSale.id,
      grossTotal,
      saleBeanName,
      saleWeightKg,
      selectedSaleProductId !== 'custom' ? selectedSaleProductId : undefined,
      qtyToDeduct,
      { includesVat: true, vatPercent: effectiveTaxPct }
    );
    if (res && res.ok === false) {
      setWholesaleError(res.errorMessage || 'تعذر تسجيل الفاتورة الآجلة.');
      return;
    }

    setWholesaleError(null);
    const invoiceRef = nextSequentialWholesaleRef('B2B');

    setCustomerLedger((prev) => [
      {
        id: `wled-${Date.now()}`,
        customerId: selectedCustomerForSale.id,
        date: new Date().toISOString().split('T')[0],
        refNumber: invoiceRef,
        type: 'invoice',
        description: `فاتورة آجل (${invoiceRef}): ${saleWeightKg} × ${saleBeanName} (خصم ${selectedCustomerForSale.discountRate}%${
          effectiveTaxPct > 0 ? ` + ضريبة ${effectiveTaxPct}%` : ''
        })`,
        debit: grossTotal,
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
    const res = onCollectPayment(selectedCustomerForPayment.id, paid, collectPaymentMethod);
    if (res && res.ok === false) {
      setWholesaleError(res.errorMessage || 'تعذر تحصيل الدفعة من الحساب الآجل.');
      return;
    }

    setWholesaleError(null);
    const remBal = subtractMoney(prevBal, paid);
    const voucherNo = nextSequentialWholesaleRef('RV');
    const todayStr = new Date().toISOString().split('T')[0];
    const timeStr = new Date().toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    });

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
    if (onRequireActivatedLicense && !onRequireActivatedLicense()) return;
    const targetCust = customers.find((c) => c.id === quoteCustomerId) || customers[0];
    const subtotal = multiplyMoney(quoteUnitPrice, quoteQty);
    const discountAmt = percentOfMoney(subtotal, quoteDiscountPct);
    const afterDiscount = Math.max(0, subtractMoney(subtotal, discountAmt));
    const vatAmt = percentOfMoney(afterDiscount, quoteVatPct);
    const netTotalWithVat = addMoney(afterDiscount, vatAmt);

    const newQ: B2BQuotation = {
      id: `qt-${Date.now()}`,
      quoteNumber: nextSequentialWholesaleRef('QT'),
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
    if (onRequireActivatedLicense && !onRequireActivatedLicense()) return;
    if (quote.status === 'converted_to_invoice') return;
    const todayStr = new Date().toISOString().split('T')[0];
    if (quote.validUntil && quote.validUntil < todayStr) {
      setWholesaleError(
        `لا يمكن تحويل عرض السعر (${quote.quoteNumber}) لأنه منتهي الصلاحية بتاريخ ${quote.validUntil}.`
      );
      return;
    }

    const matchedProd = quote.productId
      ? products.find((p) => p.id === quote.productId)
      : undefined;
    if (matchedProd && matchedProd.stock < quote.quantity) {
      setWholesaleError(
        `الرصيد بالمخزن غير كافٍ لتحويل عرض السعر (${quote.quoteNumber}) للصنف "${matchedProd.nameEg}" (المتاح: ${matchedProd.stock}، المطلوب: ${quote.quantity}).`
      );
      return;
    }

    const targetCust = customers.find((c) => c.id === quote.customerId);
    if (
      targetCust &&
      targetCust.creditLimit > 0 &&
      addMoney(targetCust.balanceDue, quote.netTotalWithVat) > targetCust.creditLimit
    ) {
      setWholesaleError(
        `تحويل عرض السعر (${quote.quoteNumber}) سيتجاوز الحد الائتماني المسموح للعميل (${targetCust.creditLimit.toFixed(
          2
        )} ج.م).`
      );
      return;
    }

    const res = onRecordWholesaleSale(
      quote.customerId,
      quote.netTotalWithVat,
      quote.itemsSummary,
      quote.quantity,
      quote.productId,
      quote.productId ? quote.quantity : undefined,
      { includesVat: true, vatPercent: quote.vatPercent }
    );
    if (res && res.ok === false) {
      setWholesaleError(res.errorMessage || 'تعذر تحويل عرض السعر إلى فاتورة آجل.');
      return;
    }

    setWholesaleError(null);
    const invoiceRef = nextSequentialWholesaleRef('B2B');

    setCustomerLedger((prev) => [
      {
        id: `wled-qt-${Date.now()}`,
        customerId: quote.customerId,
        date: todayStr,
        refNumber: invoiceRef,
        type: 'invoice',
        description: `تحويل عرض سعر (${quote.quoteNumber}) إلى فاتورة: ${quote.quantity} × ${quote.itemsSummary}`,
        debit: quote.netTotalWithVat,
        credit: 0,
      },
      ...prev,
    ]);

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
      `  <div class="center sub">إيصال رسمي معتمد من منظومة حِسبة للإدارة والمبيعات</div>`,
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
      {wholesaleError && !selectedCustomerForSale && (
        <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-bold text-xs flex items-center justify-between gap-3">
          <span>{wholesaleError}</span>
          <button
            type="button"
            onClick={() => setWholesaleError(null)}
            className="text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] hover:underline font-extrabold px-2 cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}
      {/* Header & Sub-Tabs */}
      <PageHeader
        title="إدارة مبيعات الجملة والتعاقدات الآجلة (B2B)"
        subtitle="إصدار عروض الأسعار الضريبية، الفواتير الآجلة، متابعة الحدود الائتمانية وسندات التحصيل"
        icon={<Building2 className="h-5 w-5" />}
        meta={`${customers.length} حساب جملة · ${quotations.length} عرض سعر`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewQuoteModal(true)}
              className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] px-4 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <FileText className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
              <span>إصدار عرض سعر رسمي</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 px-4 py-2 text-xs font-bold text-[var(--md-sys-color-on-primary)] whitespace-nowrap shrink-0 transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة عميل جملة / آجل</span>
            </button>
          </div>
        }
      />

      {/* KPI Strip & Segmented Tabs */}
      <Md3KpiGrid columnsClass="grid-cols-1 sm:grid-cols-3">
        <MetricCell
          label="إجمالي المديونيات الآجلة المستحقة"
          value={formatCurrency(totalWholesaleBalance, currency, dialect)}
          footnote="أرصدة قيد التحصيل من تعاقدات الجملة"
          tone="obsidian"
          icon={<DollarSign className="h-4 w-4" />}
        />
        <MetricCell
          label="عملاء التعاقدات والآجل"
          value={`${customers.length} عميل`}
          footnote="مع حدود ائتمان ونسب خصم مخصصة"
          icon={<Building2 className="h-4 w-4" />}
        />
        <MetricCell
          label="عروض الأسعار والفواتير B2B"
          value={`${quotations.length} مستند`}
          footnote={`محول لفاتورة: ${quotations.filter((q) => q.status === 'converted_to_invoice').length}`}
          tone="success"
          icon={<FileCheck2 className="h-4 w-4" />}
        />
      </Md3KpiGrid>

      <div className="md3-segmented overflow-x-auto no-scrollbar scroll-smooth flex-nowrap sm:flex-wrap">
        <button
          type="button"
          onClick={() => setActiveSubTab('accounts')}
          className={`flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'accounts' ? 'is-active' : ''
          }`}
        >
          <Building2 className="h-4 w-4" />
          <span className="tabular-nums">{accountsTabTitle} ({customers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('quotations')}
          className={`flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'quotations' ? 'is-active' : ''
          }`}
        >
          <FileText className="h-4 w-4" />
          <span className="tabular-nums">عروض الأسعار والفواتير الضريبية B2B ({quotations.length})</span>
        </button>
      </div>

      {/* =====================================================================
          TAB 1: WHOLESALE CUSTOMERS & CREDIT ACCOUNTS
      ===================================================================== */}
      {activeSubTab === 'accounts' && (
        customers.length === 0 ? (
          <EmptyStateView
            icon={<Building2 className="h-5 w-5" />}
            title="لا يوجد عملاء جملة مسجلين بعد"
            description="أضف أول شركة أو عميل جملة لإصدار الفواتير الآجلة ومتابعة التحصيلات."
            action={
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs cursor-pointer flex items-center gap-1.5 transition-all"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة عميل جملة</span>
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {customers.map((cust) => {
              const isNearLimit = cust.balanceDue >= cust.creditLimit * 0.8;

              return (
                <div
                  key={cust.id}
                  className="md3-card-interactive p-4 flex flex-col justify-between gap-3"
                >
                  {/* Tier 1: Header & Status */}
                  <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[var(--md-sys-color-outline-variant)]">
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-[var(--md-sys-color-on-surface)] text-sm truncate">
                        {cust.businessName}
                      </h3>
                      <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium mt-0.5 truncate">
                        {cust.contactPerson || 'مسؤول التعاقد'} · خصم{' '}
                        <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                          {cust.discountRate}%
                        </span>
                      </div>
                    </div>

                    <StatusIndicator
                      label={
                        isNearLimit
                          ? 'قرب الحد الائتماني'
                          : cust.balanceDue > 0
                          ? 'مديونية قائمة'
                          : 'حساب منتظم'
                      }
                      tone={isNearLimit ? 'danger' : cust.balanceDue > 0 ? 'warning' : 'success'}
                    />
                  </div>

                  {/* Tier 2: Body & Financial Strip */}
                  <div className="space-y-3">
                    <div className="space-y-1.5 text-xs text-[var(--md-sys-color-on-surface)]">
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                        <span dir="ltr" className="font-mono tabular-nums text-[11px]">
                          {cust.phone || '—'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                        <span className="text-[11px] truncate">{cust.address || '—'}</span>
                      </div>
                      <div className="flex items-center gap-2 text-[var(--md-sys-color-on-surface-variant)] text-[11px]">
                        <Clock className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        <span className="font-mono tabular-nums">آخر معاملة: {cust.lastOrderDate}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-2.5 gap-2 text-xs">
                      <div>
                        <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] block">المديونية المستحقة</span>
                        <span
                          className={`font-mono tabular-nums font-extrabold text-sm ${
                            cust.balanceDue > 0
                              ? 'text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]'
                              : 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'
                          }`}
                        >
                          {formatCurrency(cust.balanceDue, currency, dialect)}
                        </span>
                      </div>
                      <div className="border-r border-[var(--md-sys-color-outline-variant)] pr-2.5">
                        <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] block">الحد الائتماني</span>
                        <span className="font-mono tabular-nums font-bold text-sm text-[var(--md-sys-color-on-surface)]">
                          {formatCurrency(cust.creditLimit, currency, dialect)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tier 3: Actions */}
                  <div className="grid grid-cols-3 gap-1.5 pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]">
                    <button
                      type="button"
                      onClick={() => {
                        if (products[0]) {
                          setSelectedSaleProductId(products[0].id);
                          setSaleBeanName(products[0].nameEg);
                          setPricePerKg(products[0].price);
                        }
                        setSelectedCustomerForSale(cust);
                      }}
                      className="flex items-center justify-center gap-1 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap"
                    >
                      <Package className="h-3.5 w-3.5" />
                      <span>فاتورة آجل</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setStatementCustomer(cust)}
                      className="flex items-center justify-center gap-1 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] text-[11px] font-semibold transition-colors border border-[var(--md-sys-color-outline-variant)] cursor-pointer whitespace-nowrap"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      <span>كشف حساب</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCollectAmount(Math.min(5000, cust.balanceDue));
                        setSelectedCustomerForPayment(cust);
                      }}
                      disabled={cust.balanceDue <= 0}
                      className={`flex items-center justify-center gap-1 py-2 rounded-full text-[11px] font-bold transition-colors whitespace-nowrap ${
                        cust.balanceDue > 0
                          ? 'bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white cursor-pointer'
                          : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] opacity-60 cursor-not-allowed'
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
        )
      )}

      {/* =====================================================================
          TAB 2: B2B QUOTATIONS & TAX INVOICES
      ===================================================================== */}
      {activeSubTab === 'quotations' && (
        quotations.length === 0 ? (
          <EmptyStateView
            icon={<FileText className="h-5 w-5" />}
            title="لا توجد عروض أسعار مسجلة بعد"
            description="أصدر أول عرض سعر رسمي للشركات لتحويله بسهولة إلى فاتورة آجل."
            action={
              <button
                type="button"
                onClick={() => setShowNewQuoteModal(true)}
                className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs cursor-pointer transition-all"
              >
                إصدار عرض سعر رسمي
              </button>
            }
          />
        ) : (
          <Md3DataTableShell
            title="سجل عروض الأسعار والفواتير الضريبية للشركات"
            meta={`${quotations.length} مستند`}
            density={tableDensity}
            onToggleDensity={() =>
              setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
            }
          >
            <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}>
              <thead>
                <tr>
                  <th>رقم العرض</th>
                  <th>الشركة / العميل</th>
                  <th>بيان الأصناف والكمية</th>
                  <th>الخصم والضريبة</th>
                  <th>الصافي شامل الضريبة</th>
                  <th>صالح حتى</th>
                  <th>الحالة</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {quotations.map((q) => (
                  <tr key={q.id}>
                    <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                      {q.quoteNumber}
                    </td>
                    <td className="font-bold text-[var(--md-sys-color-on-surface)]">{q.customerName}</td>
                    <td>
                      <div className="font-semibold text-[var(--md-sys-color-on-surface)]">{q.itemsSummary}</div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                        الكمية: {q.quantity} · سعر الوحدة: {q.unitPrice} ج.م
                      </div>
                    </td>
                    <td className="font-mono tabular-nums text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      خصم {q.discountPercent}% · ضريبة {q.vatPercent}%
                    </td>
                    <td className="font-mono tabular-nums font-extrabold text-sm text-[var(--md-sys-color-on-surface)]">
                      {formatCurrency(q.netTotalWithVat, currency, dialect)}
                    </td>
                    <td className="font-mono tabular-nums text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      {q.validUntil}
                    </td>
                    <td>
                      <StatusIndicator
                        label={q.status === 'converted_to_invoice' ? 'تم التحويل لفاتورة' : 'عرض سعر ساري'}
                        tone={q.status === 'converted_to_invoice' ? 'success' : 'warning'}
                      />
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        {q.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => handleConvertQuoteToInvoice(q)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-semibold text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                          >
                            <ArrowRightLeft className="h-3 w-3" />
                            <span>تحويل لفاتورة</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPrintableQuote(q)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-semibold text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
          </Md3DataTableShell>
        )
      )}

      {/* Modal: Create New Official Quotation */}
      <ModalShell
        isOpen={showNewQuoteModal}
        onClose={() => setShowNewQuoteModal(false)}
        title="إصدار عرض سعر رسمي للشركات والعملاء"
        subtitle="تسعير آلي مع احتساب الخصم التجاري وضريبة القيمة المضافة"
        icon={<FileText className="h-4 w-4" />}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleCreateQuotation} className="space-y-3 text-xs">
          <div>
            <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
              اختر العميل / الشركة:
            </label>
            <select
              value={quoteCustomerId}
              onChange={(e) => setQuoteCustomerId(e.target.value)}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.businessName} ({c.contactPerson})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
              بيان الأصناف والمواصفات في عرض السعر:
            </label>
            <input
              type="text"
              required
              value={quoteItemsSummary}
              onChange={(e) => setQuoteItemsSummary(e.target.value)}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">الكمية:</label>
              <input
                type="number"
                min="1"
                value={quoteQty}
                onChange={(e) => setQuoteQty(Number(e.target.value))}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">سعر الوحدة:</label>
              <input
                type="number"
                min="1"
                value={quoteUnitPrice}
                onChange={(e) => setQuoteUnitPrice(Number(e.target.value))}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">الخصم %:</label>
              <input
                type="number"
                min="0"
                max="100"
                value={quoteDiscountPct}
                onChange={(e) => setQuoteDiscountPct(Number(e.target.value))}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">الضريبة %:</label>
              <input
                type="number"
                min="0"
                max="100"
                value={quoteVatPct}
                onChange={(e) => setQuoteVatPct(Number(e.target.value))}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
              تاريخ انتهاء صلاحية العرض:
            </label>
            <input
              type="date"
              value={quoteValidUntil}
              onChange={(e) => setQuoteValidUntil(e.target.value)}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] p-3.5 rounded-2xl flex items-center justify-between">
            <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">الصافي النهائي شامل الضريبة:</span>
            <span className="font-mono tabular-nums font-extrabold text-base text-[var(--md-sys-color-on-primary-container)]">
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

          <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewQuoteModal(false)}
              className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-all"
            >
              حفظ ومعاينة عرض السعر
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Modal: Printable Quotation / B2B Tax Invoice */}
      <ModalShell
        isOpen={Boolean(printableQuote)}
        onClose={() => setPrintableQuote(null)}
        title={
          printableQuote?.status === 'converted_to_invoice'
            ? 'فاتورة ضريبية مبسطة للشركات (Tax Invoice)'
            : 'عرض سعر رسمي معتمد (Official Quotation)'
        }
        subtitle={
          printableQuote
            ? `حِسبة للإدارة والمبيعات المؤسسية · رقم: ${printableQuote.quoteNumber} · ${printableQuote.createdAt}`
            : undefined
        }
        icon={<FileCheck2 className="h-4 w-4" />}
        maxWidthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPrintableQuote(null)}
              className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-semibold cursor-pointer whitespace-nowrap shrink-0 text-xs transition-colors"
            >
              إغلاق
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 text-xs transition-all"
            >
              <Printer className="h-4 w-4" />
              <span>طباعة المستند الرسمي</span>
            </button>
          </>
        }
      >
        {printableQuote && (
          <div className="bg-[var(--md-sys-color-surface-container-low)] rounded-2xl border border-[var(--md-sys-color-outline-variant)] p-4 space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--md-sys-color-on-surface-variant)] font-semibold">مقدم إلى السادة:</span>
              <span className="font-bold text-[var(--md-sys-color-on-surface)]">{printableQuote.customerName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--md-sys-color-on-surface-variant)] font-semibold">صالح حتى تاريخ:</span>
              <span className="font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)]">
                {printableQuote.validUntil}
              </span>
            </div>
            <div className="pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]">
              <span className="text-[var(--md-sys-color-on-surface-variant)] font-semibold block mb-1">بيان التوريد:</span>
              <div className="font-bold text-[var(--md-sys-color-on-surface)]">{printableQuote.itemsSummary}</div>
              <div className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)] mt-1">
                الكمية: {printableQuote.quantity} × {printableQuote.unitPrice} ج.م ={' '}
                {formatCurrency(printableQuote.subtotal, currency, dialect)}
              </div>
            </div>
            <div className="pt-2.5 border-t border-[var(--md-sys-color-outline-variant)] flex justify-between font-semibold text-[var(--md-sys-color-on-surface)]">
              <span>
                الخصم التجاري ({printableQuote.discountPercent}%) + الضريبة ({printableQuote.vatPercent}%):
              </span>
              <span className="font-mono tabular-nums font-extrabold text-base text-[var(--md-sys-color-on-surface)]">
                {formatCurrency(printableQuote.netTotalWithVat, currency, dialect)}
              </span>
            </div>
          </div>
        )}
      </ModalShell>

      {/* Modal: New Wholesale Customer */}
      <ModalShell
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="تسجيل عميل جملة أو حساب آجل جديد"
        subtitle="إضافة جهة تعاقد تجارية بحد ائتماني ونسبة خصم مخصصة"
        icon={<Building2 className="h-4 w-4" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-semibold">
              اسم العميل أو الكافيه:
            </label>
            <input
              type="text"
              required
              placeholder="مثال: كافيه سبوت هليوبوليس"
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-semibold">
                اسم المسؤول:
              </label>
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="أ/ أحمد النجار"
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-semibold">
                رقم الهاتف:
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="010..."
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-semibold">
              العنوان:
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="القاهرة - المعادي"
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-semibold">
                الحد الائتماني الآجل (ج.م):
              </label>
              <input
                type="number"
                value={creditLimit}
                onChange={(e) => setCreditLimit(Number(e.target.value))}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-semibold">
                نسبة الخصم %:
              </label>
              <input
                type="number"
                value={discountRate}
                onChange={(e) => setDiscountRate(Number(e.target.value))}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              حفظ العميل
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Modal: Record Wholesale Sale */}
      <ModalShell
        isOpen={Boolean(selectedCustomerForSale)}
        onClose={() => {
          setWholesaleError(null);
          setSelectedCustomerForSale(null);
        }}
        title={
          selectedCustomerForSale
            ? `إصدار فاتورة جملة — ${selectedCustomerForSale.businessName}`
            : 'إصدار فاتورة جملة'
        }
        subtitle={
          selectedCustomerForSale
            ? `خصم تعاقد العميل: ${selectedCustomerForSale.discountRate}%`
            : undefined
        }
        icon={<Package className="h-4 w-4" />}
        maxWidthClass="max-w-md"
      >
        {selectedCustomerForSale && (
          <form onSubmit={handleSaleSubmit} className="space-y-3 text-xs">
            {wholesaleError && (
              <div className="p-3 rounded-2xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-bold text-xs">
                {wholesaleError}
              </div>
            )}
            {products.length > 0 && (
              <div>
                <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-semibold">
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
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
              <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-semibold">
                بيان الصنف / التوريد بالفاتورة:
              </label>
              <input
                type="text"
                value={saleBeanName}
                onChange={(e) => setSaleBeanName(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-semibold">
                  الكمية / العدد:
                </label>
                <input
                  type="number"
                  min="1"
                  value={saleWeightKg}
                  onChange={(e) => setSaleWeightKg(Number(e.target.value))}
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  required
                />
              </div>
              <div>
                <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-semibold">
                  سعر الوحدة (ج.م):
                </label>
                <input
                  type="number"
                  value={pricePerKg}
                  onChange={(e) => setPricePerKg(Number(e.target.value))}
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  required
                />
              </div>
            </div>

            {(() => {
              const rawT = multiplyMoney(pricePerKg, saleWeightKg);
              const discAmt = percentOfMoney(rawT, selectedCustomerForSale.discountRate);
              const netAfterDisc = subtractMoney(rawT, discAmt);
              const effectiveTaxPct =
                taxPricingMode === 'tax_inclusive' ? 0 : Math.max(0, Number(taxRatePercent) || 0);
              const vatAmt = effectiveTaxPct > 0 ? percentOfMoney(netAfterDisc, effectiveTaxPct) : 0;
              const grandTotal = addMoney(netAfterDisc, vatAmt);
              return (
                <div className="bg-[var(--md-sys-color-surface-container-low)] p-3.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] space-y-1.5 text-xs">
                  <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)]">
                    <span>الإجمالي قبل الخصم:</span>
                    <span className="font-mono tabular-nums">{rawT.toFixed(2)} ج.م</span>
                  </div>
                  <div className="flex justify-between text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-semibold">
                    <span>خصم الجملة ({selectedCustomerForSale.discountRate}%):</span>
                    <span className="font-mono tabular-nums">-{discAmt.toFixed(2)} ج.م</span>
                  </div>
                  {effectiveTaxPct > 0 && (
                    <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)] font-semibold">
                      <span>ضريبة القيمة المضافة ({effectiveTaxPct}%):</span>
                      <span className="font-mono tabular-nums">+{vatAmt.toFixed(2)} ج.م</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[var(--md-sys-color-on-surface)] font-extrabold text-sm pt-2 border-t border-[var(--md-sys-color-outline-variant)]">
                    <span>الصافي المضاف لحساب العميل:</span>
                    <span className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                      {grandTotal.toFixed(2)} ج.م
                    </span>
                  </div>
                </div>
              );
            })()}

            <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedCustomerForSale(null)}
                className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-all"
              >
                تأكيد الفاتورة
              </button>
            </div>
          </form>
        )}
      </ModalShell>

      {/* Modal: Collect Payment */}
      <ModalShell
        isOpen={Boolean(selectedCustomerForPayment)}
        onClose={() => setSelectedCustomerForPayment(null)}
        title={
          selectedCustomerForPayment
            ? `تحصيل دفعة — ${selectedCustomerForPayment.businessName}`
            : 'تحصيل دفعة'
        }
        subtitle="تسجيل تحصيل نقدي أو بنكي وخصم المبلغ من ذمة العميل"
        icon={<DollarSign className="h-4 w-4" />}
        maxWidthClass="max-w-sm"
      >
        {selectedCustomerForPayment && (
          <div className="space-y-4 text-xs">
            {wholesaleError && (
              <div className="p-3 rounded-2xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-bold text-xs">
                {wholesaleError}
              </div>
            )}
            <div className="bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] p-3.5 rounded-2xl flex items-center justify-between">
              <span className="text-[var(--md-sys-color-on-surface-variant)] font-medium">المديونية الحالية:</span>
              <span className="text-base font-extrabold text-[var(--hesba-warn)] font-mono tabular-nums">
                {formatCurrency(selectedCustomerForPayment.balanceDue, currency, dialect)}
              </span>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-3">
              <div>
                <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-semibold">
                  المبلغ المحصل الآن (ج.م):
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(Number(e.target.value))}
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums text-sm font-bold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-semibold">
                    طريقة التحصيل:
                  </label>
                  <select
                    value={collectPaymentMethod}
                    onChange={(e) => setCollectPaymentMethod(e.target.value)}
                    className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  >
                    <option value="نقدي بالخزينة">نقدي بالخزينة</option>
                    <option value="تحويل إنستا باي (InstaPay)">إنستا باي (InstaPay)</option>
                    <option value="محفظة فودافون كاش">فودافون كاش</option>
                    <option value="تحويل بنكي / شيك">تحويل بنكي / شيك</option>
                    <option value="فيزا / ماكينة الصراف">فيزا / بطاقة بنكية</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-semibold">
                    المتبقي بعد الدفعة:
                  </label>
                  <div className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 px-2 flex items-center justify-center text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-mono tabular-nums font-bold">
                    {Math.max(0, subtractMoney(selectedCustomerForPayment.balanceDue, collectAmount || 0)).toFixed(2)} ج.م
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-semibold">
                  ملاحظات الإيصال (تظهر في سند القبض):
                </label>
                <input
                  type="text"
                  value={collectNotes}
                  onChange={(e) => setCollectNotes(e.target.value)}
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
              </div>

              <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCustomerForPayment(null)}
                  className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] text-white font-bold hover:bg-[var(--md-sys-color-primary)] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>تأكيد وإصدار إيصال 80mm</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </ModalShell>

      {/* Modal: Official 80mm Thermal Collection Voucher (سند قبض / إيصال تحصيل دفعة) */}
      <ModalShell
        isOpen={Boolean(printableVoucher)}
        onClose={() => setPrintableVoucher(null)}
        title="سند قبض / إيصال تحصيل دفعة (80mm)"
        subtitle="تم خصم الدفعة من مديونية العميل وتحديث كشف الحساب"
        icon={<CheckCircle2 className="h-4 w-4" />}
        maxWidthClass="max-w-sm"
        footer={
          printableVoucher && (
            <div className="w-full flex flex-col sm:flex-row gap-2 text-xs">
              <button
                type="button"
                onClick={() => printThermalVoucher80mm(printableVoucher)}
                className="flex-1 py-2.5 px-3 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-all"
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
                className="py-2.5 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <MessageCircle className="h-4 w-4" />
                <span>واتساب</span>
              </button>
            </div>
          )
        }
      >
        {printableVoucher && (
          <div className="rounded-2xl border-2 border-dashed border-[#475569] bg-[#FFFDF9] p-4 font-sans text-[var(--md-sys-color-on-surface)] space-y-2.5 text-xs">
            <div className="text-center border-b border-dashed border-[#94A3B8] pb-2.5">
              <div className="text-sm font-extrabold">{storeName}</div>
              <div className="text-[11px] font-medium text-[#64748B]">{actTheme.titleAr}</div>
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full border border-[var(--md-sys-color-on-surface)] text-[11px] font-bold">
                إيصال استلام نقدية / دفعة آجل
              </span>
            </div>

            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span className="text-[#64748B]">رقم السند:</span>
                <strong className="font-mono tabular-nums">{printableVoucher.voucherNumber}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">التاريخ والوقت:</span>
                <strong className="font-mono tabular-nums">
                  {printableVoucher.date} · {printableVoucher.time}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">العميل / الجهة:</span>
                <strong>{printableVoucher.customerName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">طريقة السداد:</span>
                <strong>{printableVoucher.paymentMethod}</strong>
              </div>
            </div>

            <div className="rounded-xl bg-[#F1F5F9] p-2.5 border border-[#CBD5E1] space-y-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="font-semibold text-[#475569]">الرصيد السابق قبل الدفعة:</span>
                <span className="font-mono tabular-nums font-semibold">
                  {formatCurrency(printableVoucher.previousBalance, currency, dialect)}
                </span>
              </div>
              <div className="flex justify-between text-xs font-bold text-[var(--md-sys-color-on-primary-container)] pt-1 border-t border-[#E5E7EB]">
                <span>المبلغ المحصل الآن:</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(printableVoucher.paidAmount, currency, dialect)}
                </span>
              </div>
              <div className="flex justify-between text-xs font-bold text-[var(--md-sys-color-on-error-container)] pt-1 border-t border-[#E5E7EB]">
                <span>الرصيد المتبقي بذمة العميل:</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(printableVoucher.remainingBalance, currency, dialect)}
                </span>
              </div>
            </div>

            <div className="text-[11px] text-[#475569] pt-1">
              <strong>البيان:</strong> {printableVoucher.notes}
            </div>
          </div>
        )}
      </ModalShell>

      {/* SideDrawer: Wholesale Customer Statement of Account (كشف حساب عميل آجل تفصيلي) */}
      <SideDrawer
        isOpen={Boolean(statementCustomer)}
        onClose={() => setStatementCustomer(null)}
        title={
          statementCustomer
            ? `كشف حساب: ${statementCustomer.businessName}`
            : 'كشف حساب عميل آجل'
        }
        subtitle={
          statementCustomer
            ? `المسؤول: ${statementCustomer.contactPerson} · هاتف: ${statementCustomer.phone} · خصم التعاقد: ${statementCustomer.discountRate}%`
            : undefined
        }
        icon={<FileSpreadsheet className="h-4 w-4" />}
        widthClass="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setStatementCustomer(null)}
              className="h-9 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-semibold cursor-pointer whitespace-nowrap shrink-0 text-xs transition-colors"
            >
              إغلاق
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 text-xs transition-all"
            >
              <Printer className="h-4 w-4" />
              <span>طباعة كشف الحساب</span>
            </button>
          </>
        }
      >
        {statementCustomer && (
          <div className="space-y-4 text-xs">
            <Md3KpiGrid columnsClass="grid-cols-1 sm:grid-cols-3">
              <MetricCell
                label="الحد الائتماني المسموح"
                value={formatCurrency(statementCustomer.creditLimit, currency, dialect)}
              />
              <MetricCell
                label="آخر معاملة مسجلة"
                value={statementCustomer.lastOrderDate}
              />
              <MetricCell
                label="المديونية المستحقة عليه"
                value={formatCurrency(statementCustomer.balanceDue, currency, dialect)}
                tone="obsidian"
              />
            </Md3KpiGrid>

            <div className="md3-table-wrap bg-[var(--md-sys-color-surface-container-lowest)] max-h-[60vh] overflow-y-auto">
              <table className="md3-table is-compact">
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th>رقم المستند</th>
                    <th>البيان والحركة</th>
                    <th>مدين (مسحوبات)</th>
                    <th>دائن (محصل)</th>
                    <th className="text-center">إيصال</th>
                  </tr>
                </thead>
                <tbody>
                  {customerLedger
                    .filter((e) => e.customerId === statementCustomer.id)
                    .map((entry) => (
                      <tr key={entry.id}>
                        <td className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">{entry.date}</td>
                        <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                          {entry.refNumber}
                        </td>
                        <td className="font-medium text-[var(--md-sys-color-on-surface)]">{entry.description}</td>
                        <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">
                          {entry.debit > 0 ? `+${entry.debit.toFixed(0)} ج.م` : '—'}
                        </td>
                        <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                          {entry.credit > 0 ? `-${entry.credit.toFixed(0)} ج.م` : '—'}
                        </td>
                        <td className="text-center">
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
                              className="px-2.5 py-1 rounded-full bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 hover:bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] hover:text-white border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Printer className="h-3 w-3" />
                              <span>إيصال 80mm</span>
                            </button>
                          ) : (
                            <span className="text-[var(--md-sys-color-outline)]">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  {customerLedger.filter((e) => e.customerId === statementCustomer.id).length ===
                    0 && (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-[var(--md-sys-color-on-surface-variant)] font-medium">
                        لا توجد حركات مسجلة بعد — أي فاتورة آجل أو تحصيل نقدي يظهر هنا بالتفصيل
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </SideDrawer>
    </div>
  );
};
