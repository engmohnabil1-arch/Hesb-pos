import React, { useState } from 'react';
import {
  Truck,
  Star,
  Phone,
  Mail,
  Plus,
  Building2,
  Clock,
  FilePlus2,
  PackagePlus,
  Receipt,
  CheckCircle2,
  Trash2,
  Printer,
  TrendingUp,
  AlertCircle,
  FileSpreadsheet,
  RotateCcw,
  MessageCircle,
} from 'lucide-react';
import { Supplier, Product, Currency, Dialect, BusinessActivityMode } from '../types';
import { formatCurrency } from '../utils/formatters';
import { getActivityThemeConfig } from './AppLogo';
import { isDemoTransactionsClearedFor, isResetInProgress } from '../services/resetService';
import {
  getSectorScopedHubStorageKey,
  readEncryptedOrPlainHubState,
  readSectorScopedHubState,
  writeSectorScopedHubState,
} from '../utils/sectorHubSync';
import {
  getSavedPrinterConfig,
  printHtmlDocumentViaIframe,
  wrapThermalDocumentHtml,
} from '../utils/directPrinter';
import {
  PageHeader,
  MetricCell,
  Md3KpiGrid,
  Md3DataTableShell,
  StatusIndicator,
  EmptyStateView,
  ModalShell,
  SideDrawer,
} from './ui/SaasPrimitives';

export interface ThermalSupplierVoucherData {
  voucherNumber: string;
  date: string;
  time: string;
  supplierName: string;
  contactPerson: string;
  phone: string;
  previousBalance: number;
  paidAmount: number;
  remainingBalance: number;
  paymentMethod: string;
  notes: string;
}

export interface SupplierLedgerEntry {
  id: string;
  supplierId: string;
  date: string;
  refNumber: string;
  type: 'grn_invoice' | 'payment' | 'purchase_return' | 'refund';
  description: string;
  debit: number; // Reduces supplier balance (Payment or Return)
  credit: number; // Increases supplier balance (Credit Purchase)
}

export interface PurchaseOrderLine {
  productId: string;
  productName: string;
  unit: string;
  quantity: number;
  unitCost: number;
  expiryDate?: string;
}

export interface PurchaseInvoiceGRN {
  id: string;
  grnNumber: string;
  supplierId: string;
  supplierName: string;
  date: string;
  invoiceRef: string;
  items: PurchaseOrderLine[];
  totalAmount: number;
  paidAmount: number;
  creditAmount: number;
  notes?: string;
}

interface SuppliersViewProps {
  suppliers: Supplier[];
  products?: Product[];
  currency: Currency;
  dialect: Dialect;
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
  storeName?: string;
  onAddSupplier: (supplier: Supplier) => void;
  onPaySupplier: (
    supplierId: string,
    amount: number,
    paymentMethodLabel?: string
  ) => { ok: boolean; errorMessage?: string } | void;
  onReturnSupplierPurchase?: (
    supplierId: string,
    returnAmount: number,
    productId?: string,
    quantity?: number
  ) => { ok: boolean; errorMessage?: string } | void;
  onReceivePurchaseOrder?: (
    supplierId: string,
    totalAmount: number,
    paidAmount: number,
    items: { productId: string; quantity: number; unitCost: number; expiryDate?: string }[],
    paymentMethodLabel?: string
  ) => { ok: boolean; errorMessage?: string } | void;
  onReturnPurchaseOrder?: (
    supplierId: string,
    returnAmount: number,
    items: { productId: string; quantity: number }[]
  ) => { ok: boolean; errorMessage?: string } | void;
}

export const SuppliersView: React.FC<SuppliersViewProps> = ({
  suppliers,
  products = [],
  currency,
  dialect,
  businessType = 'restaurant_cafe',
  salonGenderMode,
  storeName = 'حِسبة POS & ERP',
  onAddSupplier,
  onPaySupplier,
  onReturnSupplierPurchase,
  onReceivePurchaseOrder,
  onReturnPurchaseOrder,
}) => {
  const actTheme = getActivityThemeConfig(businessType);
  const [activeTab, setActiveTab] = useState<'suppliers' | 'grn'>('suppliers');
  const [tableDensity, setTableDensity] = useState<'standard' | 'compact'>('standard');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showGrnModal, setShowGrnModal] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [statementSupplier, setStatementSupplier] = useState<Supplier | null>(null);
  const [selectedSupplierForPayment, setSelectedSupplierForPayment] = useState<Supplier | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number>(5000);
  const [supplierPaymentMethod, setSupplierPaymentMethod] = useState<string>('نقدي من الخزينة');
  const [printableSupplierVoucher, setPrintableSupplierVoucher] =
    useState<ThermalSupplierVoucherData | null>(null);
  const [supplierError, setSupplierError] = useState<string | null>(null);

  // New Supplier Form
  const [newName, setNewName] = useState('');
  const [newPerson, setNewPerson] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newOrigins, setNewOrigins] = useState(
    businessType === 'electrical_hardware'
      ? 'كابلات السويدي، قواطع شنايدر، لقم ومفاتيح فينوس، إضاءة ليد'
      : businessType === 'bookstore_stationary'
      ? 'كتب المعاصر والأضواء، ورق تصوير A4، أدوات مكتبية وأقلام'
      : businessType === 'perfumery'
      ? 'زيوت عطرية سويسرية وفرنسية (Givaudan & Luzi)، زجاجات كريستال، دهن عود وبخور'
      : businessType === 'gym_fitness'
      ? 'مكملات غذائية أصلية، أجهزة كارديو، مستلزمات جيم'
      : businessType === 'retail_fashion'
      ? 'ملابس كاجوال، جينز، أحذية وشنط، إكسسوارات'
      : businessType === 'coffee_mill_only'
      ? 'دقيق مخبوزات فاخر، زبدة نيوزيلندي، خميرة، عبوات وتغليف'
      : businessType === 'produce_market'
      ? 'خضروات طازجة يومية، فواكه موسمية ومستوردة، ورقيات، تمور فاخرة'
      : businessType === 'beauty_salon'
      ? 'بروتين برازيلي أصلي، صبغات لوريال، سيروم وشامبو عناية، مستلزمات كوافير وحلاقة'
      : businessType === 'supermarket'
      ? 'مواد غذائية جافة، ألبان وأجبان، مجمدات، منظفات'
      : 'لحوم ودواجن، ألبان وأجبان، عبوات تغليف'
  );

  // Purchase Return Form State (مرتجع مشتريات للمورد)
  const [returnSupplierId, setReturnSupplierId] = useState<string>(suppliers[0]?.id || '');
  const [returnProductId, setReturnProductId] = useState<string>(products[0]?.id || '');
  const [returnQty, setReturnQty] = useState<number>(2);
  const [returnUnitCost, setReturnUnitCost] = useState<number>(products[0]?.cost || 120);
  const [returnReason, setReturnReason] = useState<string>('مرتجع بضاعة غير مطابقة للمواصفات / قريبة الصلاحية');

  const buildInitialGrnList = (
    targetBusinessType: BusinessActivityMode,
    targetSalonGender?: string
  ): PurchaseInvoiceGRN[] => {
    const saved = readSectorScopedHubState<PurchaseInvoiceGRN[] | null>(
      'hisba_supplier_grn_v2',
      targetBusinessType,
      null,
      targetSalonGender
    );
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(targetBusinessType, targetSalonGender)) return [];
    const firstProd = products[0];
    const defaultQty = 20;
    const defaultCost = firstProd?.cost || 50;
    const defaultTotal = defaultQty * defaultCost;
    return [
      {
        id: 'grn-101',
        grnNumber: 'GRN-2026-089',
        supplierId: suppliers[0]?.id || 'sup-1',
        supplierName: suppliers[0]?.name || 'المورد الرئيسي المعتمد',
        date: new Date().toISOString().split('T')[0],
        invoiceRef: 'INV-SUP-4410',
        items: [
          {
            productId: firstProd?.id || 'prod-1',
            productName: firstProd?.nameEg || 'صنف توريد أساسي',
            unit: firstProd?.unit || 'وحدة',
            quantity: defaultQty,
            unitCost: defaultCost,
            expiryDate: '2027-03-15',
          },
        ],
        totalAmount: defaultTotal,
        paidAmount: Math.round(defaultTotal * 0.7),
        creditAmount: defaultTotal - Math.round(defaultTotal * 0.7),
        notes: 'توريد مطابق للمواصفات القياسية — تم الفحص والاستلام بالمخزن الرئيسي',
      },
    ];
  };

  const buildInitialLedgerEntries = (
    targetBusinessType: BusinessActivityMode,
    targetSalonGender?: string
  ): SupplierLedgerEntry[] => {
    const saved = readSectorScopedHubState<SupplierLedgerEntry[] | null>(
      'hisba_supplier_ledger_v2',
      targetBusinessType,
      null,
      targetSalonGender
    );
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(targetBusinessType, targetSalonGender)) return [];
    return [
      {
        id: 'sled-1',
        supplierId: suppliers[0]?.id || 'sup-1',
        date: '2026-09-18',
        refNumber: 'GRN-2026-089',
        type: 'grn_invoice',
        description: 'فاتورة توريد بضاعة وأصناف معتمدة للفرع',
        debit: 0,
        credit: 4500,
      },
      {
        id: 'sled-2',
        supplierId: suppliers[0]?.id || 'sup-1',
        date: '2026-09-18',
        refNumber: 'PV-2026-302',
        type: 'payment',
        description: 'دفعة نقدية عند الاستلام',
        debit: 3000,
        credit: 0,
      },
    ];
  };

  // Purchase Invoices / GRN History State (Persisted per businessType & salonGenderMode)
  const [grnList, setGrnList] = useState<PurchaseInvoiceGRN[]>(() =>
    buildInitialGrnList(businessType, salonGenderMode)
  );

  const [ledgerEntries, setLedgerEntries] = useState<SupplierLedgerEntry[]>(() =>
    buildInitialLedgerEntries(businessType, salonGenderMode)
  );

  React.useEffect(() => {
    setGrnList(buildInitialGrnList(businessType, salonGenderMode));
    setLedgerEntries(buildInitialLedgerEntries(businessType, salonGenderMode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessType, salonGenderMode]);

  React.useEffect(() => {
    if (isResetInProgress()) return;
    writeSectorScopedHubState(
      'hisba_supplier_grn_v2',
      businessType,
      grnList,
      salonGenderMode
    );
    writeSectorScopedHubState(
      'hisba_supplier_ledger_v2',
      businessType,
      ledgerEntries,
      salonGenderMode
    );
  }, [grnList, ledgerEntries, businessType, salonGenderMode]);

  React.useEffect(() => {
    const grnKey = getSectorScopedHubStorageKey(
      'hisba_supplier_grn_v2',
      businessType,
      salonGenderMode
    );
    const ledgerKey = getSectorScopedHubStorageKey(
      'hisba_supplier_ledger_v2',
      businessType,
      salonGenderMode
    );
    const onHubsUpdated = () => {
      const nextGrns = readEncryptedOrPlainHubState<PurchaseInvoiceGRN[] | null>(grnKey, null);
      if (Array.isArray(nextGrns)) setGrnList(nextGrns);
      const nextLedger = readEncryptedOrPlainHubState<SupplierLedgerEntry[] | null>(ledgerKey, null);
      if (Array.isArray(nextLedger)) setLedgerEntries(nextLedger);
    };
    window.addEventListener('hesba-hubs-updated', onHubsUpdated);
    return () => window.removeEventListener('hesba-hubs-updated', onHubsUpdated);
  }, [businessType, salonGenderMode]);

  // New GRN Form State
  const [selectedGrnSupplierId, setSelectedGrnSupplierId] = useState<string>(
    suppliers[0]?.id || ''
  );
  const [grnInvoiceRef, setGrnInvoiceRef] = useState<string>(
    `SUP-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [grnLines, setGrnLines] = useState<PurchaseOrderLine[]>([
    {
      productId: products[0]?.id || '',
      productName: products[0]?.nameEg || 'اختر الصنف',
      unit: products[0]?.unit || 'وحدة',
      quantity: 10,
      unitCost: products[0]?.cost || 50,
      expiryDate: '2027-06-01',
    },
  ]);
  const [grnPaidAmount, setGrnPaidAmount] = useState<number>(0);
  const [grnPaymentMethod, setGrnPaymentMethod] = useState<string>('الخزينة الرئيسية');
  const [grnNotes, setGrnNotes] = useState<string>('');
  const [previewGrn, setPreviewGrn] = useState<PurchaseInvoiceGRN | null>(null);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName) return;
    const sup: Supplier = {
      id: `sup-${Date.now()}`,
      name: newName,
      contactPerson: newPerson,
      phone: newPhone,
      email: newEmail,
      originCountries: newOrigins.split('،').map((s) => s.trim()),
      rating: 5.0,
      balanceDue: 0,
      totalPurchases: 0,
      lastDelivery: new Date().toISOString().split('T')[0],
      status: 'active',
    };
    onAddSupplier(sup);
    setShowAddModal(false);
    setNewName('');
    setNewPerson('');
    setNewPhone('');
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplierForPayment || paymentAmount <= 0) return;
    const prevBal = selectedSupplierForPayment.balanceDue;
    const paid = Number(paymentAmount);
    const remBal = Math.max(0, Number((prevBal - paid).toFixed(2)));
    const voucherNo = `PV-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const todayStr = new Date().toISOString().split('T')[0];
    const timeStr = new Date().toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const res = onPaySupplier(selectedSupplierForPayment.id, paid, supplierPaymentMethod);
    if (res && res.ok === false) {
      setSupplierError(res.errorMessage || 'تعذر تسجيل سداد المورد.');
      return;
    }
    setSupplierError(null);
    setLedgerEntries((prev) => [
      {
        id: `sled-${Date.now()}`,
        supplierId: selectedSupplierForPayment.id,
        date: todayStr,
        refNumber: voucherNo,
        type: 'payment',
        description: `سداد دفعة للمورد (${supplierPaymentMethod})`,
        debit: paid,
        credit: 0,
      },
      ...prev,
    ]);

    setPrintableSupplierVoucher({
      voucherNumber: voucherNo,
      date: todayStr,
      time: timeStr,
      supplierName: selectedSupplierForPayment.name,
      contactPerson: selectedSupplierForPayment.contactPerson,
      phone: selectedSupplierForPayment.phone,
      previousBalance: prevBal,
      paidAmount: paid,
      remainingBalance: remBal,
      paymentMethod: supplierPaymentMethod,
      notes: 'سداد دفعة من حساب المديونية المستحقة للمورد',
    });

    setSelectedSupplierForPayment(null);
  };

  const printSupplierVoucher80mm = (v: ThermalSupplierVoucherData) => {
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
      `    <div class="badge-outline" style="margin-top:4px;">سند صرف نقدية لمورد</div>`,
      `  </div>`,
      `  <div class="hr"></div>`,
      `  <div class="row"><span>رقم السند:</span><span dir="ltr">${esc(v.voucherNumber)}</span></div>`,
      `  <div class="row"><span>التاريخ والوقت:</span><span dir="ltr">${esc(v.date)} - ${esc(v.time)}</span></div>`,
      `  <div class="row"><span>شركة المورد:</span><span>${esc(v.supplierName)}</span></div>`,
      `  <div class="row"><span>مندوب المورد:</span><span>${esc(v.contactPerson || '—')}${v.phone ? ` (${esc(v.phone)})` : ''}</span></div>`,
      `  <div class="row"><span>طريقة الصرف:</span><span>${esc(v.paymentMethod)}</span></div>`,
      `  <div class="box">`,
      `    <div class="row"><span>الرصيد السابق للمورد:</span><span dir="ltr">${v.previousBalance.toFixed(2)} ج.م</span></div>`,
      `    <div class="total-box"><span>المبلغ المنصرف الآن:</span><span dir="ltr">${v.paidAmount.toFixed(2)} ج.م</span></div>`,
      `    <div class="row"><span>الرصيد المتبقي للمورد:</span><span dir="ltr">${v.remainingBalance.toFixed(2)} ج.م</span></div>`,
      `  </div>`,
      `  <div class="row"><span>البيان:</span><span>${esc(v.notes)}</span></div>`,
      `  <div class="row" style="margin-top:10px;"><span>توقيع المستلم (المورد):</span><span>..................</span></div>`,
      `  <div class="hr"></div>`,
      `  <div class="center sub">سند صرف رسمي معتمد من منظومة حِسبة POS &amp; ERP</div>`,
      `  <div class="cutter-feed-space" aria-hidden="true"></div>`,
      `</div>`,
    ].join('\n');
    const html = wrapThermalDocumentHtml(
      bodyHtml,
      `سند صرف نقدية لمورد - ${v.voucherNumber}`,
      '80mm'
    );
    const printerCfg = getSavedPrinterConfig();
    printHtmlDocumentViaIframe(html, {
      paperWidth: '80mm',
      printerName: printerCfg.cashierPrinterName || undefined,
    });
  };

  const handleReturnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetSup = suppliers.find((s) => s.id === returnSupplierId) || suppliers[0];
    const targetProd = products.find((p) => p.id === returnProductId) || products[0];
    if (!targetSup || !targetProd || returnQty <= 0) return;

    if (returnQty > targetProd.stock) {
      setSupplierError(
        `الكمية المرتجعة (${returnQty}) تتجاوز الرصيد المتاح بالمخزن للصنف "${targetProd.nameEg}" (${targetProd.stock} ${targetProd.unit}).`
      );
      return;
    }

    const totalReturnVal = Number((returnQty * returnUnitCost).toFixed(2));

    let res: { ok: boolean; errorMessage?: string } | void = undefined;
    if (onReturnPurchaseOrder) {
      res = onReturnPurchaseOrder(targetSup.id, totalReturnVal, [
        { productId: targetProd.id, quantity: returnQty },
      ]);
    } else if (onReturnSupplierPurchase) {
      res = onReturnSupplierPurchase(targetSup.id, totalReturnVal, targetProd.id, returnQty);
    }

    if (res && res.ok === false) {
      setSupplierError(res.errorMessage || 'تعذر اعتماد مرتجع المشتريات.');
      return;
    }

    setSupplierError(null);
    const year = new Date().getFullYear();
    const retPrefix = `RET-${year}-`;
    let maxRetSeq = 0;
    for (const entry of ledgerEntries) {
      if (typeof entry.refNumber === 'string' && entry.refNumber.startsWith(retPrefix)) {
        const parsed = parseInt(entry.refNumber.slice(retPrefix.length), 10);
        if (Number.isFinite(parsed) && parsed > maxRetSeq) maxRetSeq = parsed;
      }
    }
    const nextRetNumber = `${retPrefix}${String(maxRetSeq + 1).padStart(3, '0')}`;

    setLedgerEntries((prev) => [
      {
        id: `sled-ret-${Date.now()}`,
        supplierId: targetSup.id,
        date: new Date().toISOString().split('T')[0],
        refNumber: nextRetNumber,
        // ACCOUNTING (audit L-06): a purchase return is a credit from the supplier, so the ledger
        // must read it as money owed back (type 'refund') rather than as another payable.
        type: 'refund',
        description: `مرتجع مشتريات: ${returnQty} ${targetProd.unit} × ${targetProd.nameEg} (${returnReason})`,
        debit: totalReturnVal,
        credit: 0,
      },
      ...prev,
    ]);

    setShowReturnModal(false);
    setStatementSupplier(targetSup);
  };

  const handleAddGrnLine = () => {
    const firstProd = products[0];
    setGrnLines((prev) => [
      ...prev,
      {
        productId: firstProd?.id || '',
        productName: firstProd?.nameEg || '',
        unit: firstProd?.unit || 'وحدة',
        quantity: 5,
        unitCost: firstProd?.cost || 40,
        expiryDate: '2027-06-01',
      },
    ]);
  };

  const handleRemoveGrnLine = (index: number) => {
    if (grnLines.length <= 1) return;
    setGrnLines((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleUpdateGrnLineProduct = (index: number, productId: string) => {
    const found = products.find((p) => p.id === productId);
    setGrnLines((prev) =>
      prev.map((line, idx) =>
        idx === index
          ? {
              ...line,
              productId,
              productName: found?.nameEg || '',
              unit: found?.unit || 'وحدة',
              unitCost: found?.cost || line.unitCost,
            }
          : line
      )
    );
  };

  const grnTotalAmount = grnLines.reduce(
    (sum, line) => sum + line.quantity * line.unitCost,
    0
  );
  const grnCreditAmount = Math.max(0, grnTotalAmount - grnPaidAmount);

  const handleConfirmGrnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetSupplier =
      suppliers.find((s) => s.id === selectedGrnSupplierId) || suppliers[0];
    if (!targetSupplier || grnLines.length === 0) return;

    if (grnPaidAmount > grnTotalAmount) {
      setSupplierError('لا يمكن أن يتجاوز المبلغ المسدد نقداً إجمالي قيمة فاتورة المشتريات.');
      return;
    }

    if (onReceivePurchaseOrder) {
      const res = onReceivePurchaseOrder(
        targetSupplier.id,
        grnTotalAmount,
        grnPaidAmount,
        grnLines.map((l) => ({
          productId: l.productId,
          quantity: l.quantity,
          unitCost: l.unitCost,
          expiryDate: l.expiryDate || undefined,
        })),
        grnPaidAmount > 0 ? grnPaymentMethod : undefined
      );
      if (res && res.ok === false) {
        setSupplierError(res.errorMessage || 'تعذر اعتماد إذن الاستلام وتحديث المخزون.');
        return;
      }
    }

    setSupplierError(null);
    const year = new Date().getFullYear();
    const grnPrefix = `GRN-${year}-`;
    let maxGrnSeq = 99;
    for (const g of grnList) {
      if (typeof g.grnNumber === 'string' && g.grnNumber.startsWith(grnPrefix)) {
        const parsed = parseInt(g.grnNumber.slice(grnPrefix.length), 10);
        if (Number.isFinite(parsed) && parsed > maxGrnSeq) maxGrnSeq = parsed;
      }
    }
    const nextGrnNumber = `${grnPrefix}${String(maxGrnSeq + 1).padStart(3, '0')}`;

    const newGrn: PurchaseInvoiceGRN = {
      id: `grn-${Date.now()}`,
      grnNumber: nextGrnNumber,
      supplierId: targetSupplier.id,
      supplierName: targetSupplier.name,
      date: new Date().toISOString().split('T')[0],
      invoiceRef: grnInvoiceRef || `SUP-${Date.now().toString().slice(-4)}`,
      items: grnLines,
      totalAmount: grnTotalAmount,
      paidAmount: grnPaidAmount,
      creditAmount: grnCreditAmount,
      notes: grnNotes || 'تم الفحص والاستلام وإضافة الكميات لرصيد المخزن آلياً',
    };

    setGrnList((prev) => [newGrn, ...prev]);

    const newEntries: SupplierLedgerEntry[] = [
      {
        id: `sled-grn-${Date.now()}`,
        supplierId: targetSupplier.id,
        date: newGrn.date,
        refNumber: newGrn.grnNumber,
        type: 'grn_invoice',
        description: `فاتورة مشتريات (${newGrn.invoiceRef}) — ${grnLines.length} أصناف`,
        debit: 0,
        credit: grnTotalAmount,
      },
    ];
    if (grnPaidAmount > 0) {
      newEntries.unshift({
        id: `sled-pay-${Date.now() + 1}`,
        supplierId: targetSupplier.id,
        date: newGrn.date,
        refNumber: `PV-${newGrn.grnNumber.slice(-3)}`,
        type: 'payment',
        description: `سداد نقدي فوري مع إذن الاستلام (${newGrn.grnNumber})`,
        debit: grnPaidAmount,
        credit: 0,
      });
    }
    setLedgerEntries((prev) => [...newEntries, ...prev]);

    setShowGrnModal(false);
    setActiveTab('grn');
    setGrnNotes('');
    setGrnInvoiceRef(`SUP-${Math.floor(1000 + Math.random() * 9000)}`);
  };

  // Summary metrics
  const totalSupplierDebt = suppliers.reduce((s, sup) => s + sup.balanceDue, 0);
  const totalSupplierPurchases = suppliers.reduce(
    (s, sup) => s + sup.totalPurchases,
    0
  );

  return (
    <div className="space-y-5">
      {/* Top Executive PageHeader & Actions */}
      <PageHeader
        title="إدارة الموردين وفواتير المشتريات وأذون الإضافة المخزنية"
        subtitle="دورة المشتريات الكاملة: استلام البضائع بالمخزن، تحديث متوسط التكلفة، ومتابعة حسابات الموردين الآجلة"
        icon={<Truck className="h-5 w-5" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSupplierError(null);
                setSelectedGrnSupplierId(suppliers[0]?.id || '');
                setGrnPaidAmount(0);
                setShowGrnModal(true);
              }}
              className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] px-4 py-2 text-xs font-bold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PackagePlus className="h-4 w-4" />
              <span>فاتورة مشتريات / إذن استلام</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSupplierError(null);
                setReturnSupplierId(suppliers[0]?.id || '');
                setReturnProductId(products[0]?.id || '');
                setReturnUnitCost(products[0]?.cost || 100);
                setShowReturnModal(true);
              }}
              className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>مرتجع مشتريات</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 px-4 py-2 text-xs font-bold text-[var(--md-sys-color-on-primary)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>مورد جديد</span>
            </button>
          </div>
        }
      />

      {supplierError && (
        <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-bold text-xs flex items-center justify-between gap-3">
          <span>{supplierError}</span>
          <button
            type="button"
            onClick={() => setSupplierError(null)}
            className="text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] hover:text-[var(--md-sys-color-on-error-container)] dark:hover:text-[var(--md-sys-color-on-error-container)] font-extrabold px-2 cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="md3-segmented overflow-x-auto no-scrollbar max-w-full">
        <button
          type="button"
          onClick={() => setActiveTab('suppliers')}
          className={activeTab === 'suppliers' ? 'is-active' : ''}
        >
          <Building2 className="h-3.5 w-3.5" />
          <span className="tabular-nums">سجل الموردين ({suppliers.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('grn')}
          className={activeTab === 'grn' ? 'is-active' : ''}
        >
          <Receipt className="h-3.5 w-3.5" />
          <span className="tabular-nums">فواتير المشتريات وأذون الاستلام ({grnList.length})</span>
        </button>
      </div>

      {/* Unified Supplier KPI Strip */}
      <Md3KpiGrid columnsClass="grid-cols-1 sm:grid-cols-3">
        <MetricCell
          label="إجمالي مسحوبات المشتريات"
          value={formatCurrency(totalSupplierPurchases, currency, dialect)}
          footnote="تراكمي المشتريات المعتمدة"
          icon={<TrendingUp className="h-4 w-4" />}
        />

        <MetricCell
          label="إجمالي مديونيات الموردين (آجل مستحق)"
          value={formatCurrency(totalSupplierDebt, currency, dialect)}
          footnote="رصيد مستحق السداد للموردين"
          tone="obsidian"
          icon={<AlertCircle className="h-4 w-4" />}
        />

        <MetricCell
          label="أذون الإضافة المخزنية المعتمدة"
          value={`${grnList.length} إذن استلام`}
          footnote="أذون مراجعة ومطابقة للمخزن"
          tone="success"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </Md3KpiGrid>

      {activeTab === 'suppliers' ? (
        /* Suppliers Grid */
        suppliers.length === 0 ? (
          <EmptyStateView
            icon={<Truck className="h-5 w-5" />}
            title="لا يوجد موردون مسجلون حالياً"
            description="أضف مورداً جديداً لبدء تسجيل أذون الاستلام وحساب المديونيات."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {suppliers.map((sup) => (
              <div
                key={sup.id}
                className="md3-card-interactive p-4 flex flex-col justify-between gap-3.5"
              >
                <div>
                  {/* Tier 1: Identity & Rating */}
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-[var(--md-sys-color-outline-variant)] mb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] shrink-0">
                        <Building2 className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm line-clamp-1">
                          {sup.name}
                        </h3>
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium truncate">
                          المسؤول: {sup.contactPerson}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 text-[var(--md-sys-color-on-surface)] text-xs font-semibold shrink-0">
                      <Star className="h-3.5 w-3.5 fill-[var(--hesba-warn)] text-[var(--hesba-warn)]" />
                      <span className="font-mono tabular-nums">{sup.rating.toFixed(1)}</span>
                    </div>
                  </div>

                  {/* Tier 2: Origin countries & Contact metadata */}
                  <div className="mb-3">
                    <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium block mb-1">
                      الأصناف والتوريدات المعتمدة
                    </span>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface)] font-semibold leading-relaxed">
                      {sup.originCountries.join(' · ')}
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)] py-2.5 border-t border-[var(--md-sys-color-outline-variant)]">
                    <div className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                      <span dir="ltr" className="font-mono tabular-nums text-[11px] font-medium">
                        {sup.phone}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                      <span className="text-[11px] truncate">{sup.email}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[var(--md-sys-color-on-surface-variant)] text-[11px]">
                      <Clock className="h-3 w-3 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                      <span className="font-mono tabular-nums">آخر توريد: {sup.lastDelivery}</span>
                    </div>
                  </div>
                </div>

                {/* Tier 3: Financial Status & Actions */}
                <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--md-sys-color-on-surface-variant)] font-medium">إجمالي المشتريات</span>
                    <span className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)] font-bold">
                      {formatCurrency(sup.totalPurchases, currency, dialect)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[var(--md-sys-color-on-surface-variant)]">الرصيد المستحق له</span>
                    <div className="flex items-center gap-2">
                      <StatusIndicator
                        label={sup.balanceDue > 0 ? 'مديونية آجلة' : 'خالص السداد'}
                        tone={sup.balanceDue > 0 ? 'warning' : 'success'}
                      />
                      <span
                        className={`font-mono tabular-nums text-sm font-bold ${
                          sup.balanceDue > 0 ? 'text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]' : 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'
                        }`}
                      >
                        {formatCurrency(sup.balanceDue, currency, dialect)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGrnSupplierId(sup.id);
                        setShowGrnModal(true);
                      }}
                      className="rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] py-2 text-[11px] font-semibold transition-colors flex items-center justify-center gap-1 border border-[var(--md-sys-color-outline-variant)] cursor-pointer whitespace-nowrap"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      <span>توريد</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setStatementSupplier(sup)}
                      className="rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] py-2 text-[11px] font-semibold transition-colors flex items-center justify-center gap-1 border border-[var(--md-sys-color-outline-variant)] cursor-pointer whitespace-nowrap"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      <span>كشف حساب</span>
                    </button>

                    {sup.balanceDue > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSupplierForPayment(sup);
                          setPaymentAmount(Math.min(5000, sup.balanceDue));
                        }}
                        className="rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] py-2 text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap"
                      >
                        سداد دفعة
                      </button>
                    ) : (
                      <div className="rounded-full bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-center text-[11px] text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] py-2 font-semibold">
                        خالص
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* GRN / Purchase Invoices Table */
        <Md3DataTableShell
          title="دفتر فواتير المشتريات وأذون الإضافة المخزنية"
          meta={`${grnList.length} إذن`}
          density={tableDensity}
          onToggleDensity={() =>
            setTableDensity((d) => (d === 'standard' ? 'compact' : 'standard'))
          }
        >
          {grnList.length === 0 ? (
            <div className="p-4">
              <EmptyStateView
                icon={<Receipt className="h-5 w-5" />}
                title="لا توجد فواتير مشتريات مسجلة"
                description="قم بتسجيل فاتورة مشتريات / إذن استلام جديد لإضافة الكميات إلى المخزن."
              />
            </div>
          ) : (
            <table
              className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}
            >
              <thead>
                <tr>
                  <th>رقم إذن الاستلام</th>
                  <th>المورد</th>
                  <th>مرجع فاتورة المورد</th>
                  <th>التاريخ</th>
                  <th>الأصناف المستلمة</th>
                  <th>إجمالي الفاتورة</th>
                  <th>المدفوع نقداً</th>
                  <th>المتبقي آجل</th>
                  <th>إجراء</th>
                </tr>
              </thead>
              <tbody>
                {grnList.map((grn) => (
                  <tr key={grn.id}>
                    <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                      {grn.grnNumber}
                    </td>
                    <td className="font-semibold text-[var(--md-sys-color-on-surface)]">
                      {grn.supplierName}
                    </td>
                    <td className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                      {grn.invoiceRef}
                    </td>
                    <td className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">{grn.date}</td>
                    <td>
                      <div className="space-y-0.5 text-[11px] font-medium text-[var(--md-sys-color-on-surface)]">
                        {grn.items.map((it, idx) => (
                          <div key={idx} className="font-mono tabular-nums">
                            {it.quantity} {it.unit} · <span className="font-sans">{it.productName}</span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                      {formatCurrency(grn.totalAmount, currency, dialect)}
                    </td>
                    <td className="font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                      {formatCurrency(grn.paidAmount, currency, dialect)}
                    </td>
                    <td className="font-mono tabular-nums font-semibold text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]">
                      {formatCurrency(grn.creditAmount, currency, dialect)}
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => setPreviewGrn(grn)}
                        className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-semibold text-[11px] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>عرض / طباعة</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Md3DataTableShell>
      )}

      {/* Modal: New Purchase Order */}
      <ModalShell
        isOpen={showGrnModal}
        onClose={() => setShowGrnModal(false)}
        title="تسجيل فاتورة مشتريات وإذن إضافة مخزني"
        subtitle="يتم تغذية أرصدة المخزن وتحديث كشف حساب المورد المالي فور الحفظ"
        icon={<PackagePlus className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleConfirmGrnSubmit} className="space-y-4 text-xs">
          {supplierError && (
            <div className="p-3 rounded-2xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-bold text-xs">
              {supplierError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
                المورد:
              </label>
              <select
                value={selectedGrnSupplierId}
                onChange={(e) => setSelectedGrnSupplierId(e.target.value)}
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-2.5 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (مديونية حالية: {s.balanceDue} ج.م)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
                رقم فاتورة المورد الورقية:
              </label>
              <input
                type="text"
                value={grnInvoiceRef}
                onChange={(e) => setGrnInvoiceRef(e.target.value)}
                placeholder="مثال: INV-2026-991"
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-2.5 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                required
              />
            </div>
          </div>

          {/* Line Items Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[var(--md-sys-color-on-surface)] font-bold">
                الأصناف المستلمة بالمخزن:
              </label>
              <button
                type="button"
                onClick={handleAddGrnLine}
                className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] font-semibold text-[11px] flex items-center gap-1 transition-all cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة بند للفاتورة</span>
              </button>
            </div>

            <div className="md3-table-wrap">
              <table className="md3-table is-compact">
                <thead>
                  <tr>
                    <th>الصنف</th>
                    <th className="w-24">الكمية المستلمة</th>
                    <th className="w-28">تكلفة الوحدة (ج.م)</th>
                    <th className="w-32">تاريخ الصلاحية</th>
                    <th className="w-24">الإجمالي</th>
                    <th className="w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {grnLines.map((line, index) => (
                    <tr key={index}>
                      <td>
                        <select
                          value={line.productId}
                          onChange={(e) =>
                            handleUpdateGrnLineProduct(index, e.target.value)
                          }
                          className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-2 text-[var(--md-sys-color-on-surface)] font-medium focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        >
                          {products.map((prod) => (
                            <option key={prod.id} value={prod.id}>
                              {prod.nameEg} (الرصيد: {prod.stock} {prod.unit})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          type="number"
                          min="1"
                          value={line.quantity}
                          onChange={(e) => {
                            const val = Math.max(1, Number(e.target.value));
                            setGrnLines((prev) =>
                              prev.map((l, i) =>
                                i === index ? { ...l, quantity: val } : l
                              )
                            );
                          }}
                          className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-2 font-mono tabular-nums font-bold text-center text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="1"
                          step="0.5"
                          value={line.unitCost}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value));
                            setGrnLines((prev) =>
                              prev.map((l, i) =>
                                i === index ? { ...l, unitCost: val } : l
                              )
                            );
                          }}
                          className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-2 font-mono tabular-nums font-bold text-center text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </td>
                      <td>
                        <input
                          type="date"
                          value={line.expiryDate || ''}
                          onChange={(e) => {
                            setGrnLines((prev) =>
                              prev.map((l, i) =>
                                i === index
                                  ? { ...l, expiryDate: e.target.value }
                                  : l
                              )
                            );
                          }}
                          className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-1.5 font-mono tabular-nums text-[11px] text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </td>
                      <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                        {(line.quantity * line.unitCost).toFixed(0)} ج.م
                      </td>
                      <td className="text-center">
                        {grnLines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveGrnLine(index)}
                            className="text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] hover:text-[var(--md-sys-color-on-error-container)] dark:hover:text-[var(--md-sys-color-on-error-container)] p-1 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Financial Settlement Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[var(--md-sys-color-surface-container-low)] p-4 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
            <div>
              <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium block">
                إجمالي قيمة الفاتورة
              </span>
              <span className="text-lg font-bold text-[var(--md-sys-color-on-surface)] font-mono tabular-nums">
                {formatCurrency(grnTotalAmount, currency, dialect)}
              </span>
            </div>

            <div>
              <label className="text-[11px] text-[var(--md-sys-color-on-surface)] font-semibold block mb-1">
                المبلغ المسدد نقداً الآن (ج.م):
              </label>
              <input
                type="number"
                min="0"
                max={grnTotalAmount}
                value={grnPaidAmount}
                onChange={(e) =>
                  setGrnPaidAmount(
                    Math.min(grnTotalAmount, Math.max(0, Number(e.target.value)))
                  )
                }
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] p-2 font-mono tabular-nums font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <span className="text-[11px] text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--hesba-warn)] font-medium block">
                المتبقي آجل (يُضاف لمديونية المورد)
              </span>
              <span className="text-lg font-bold text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] font-mono tabular-nums">
                {formatCurrency(grnCreditAmount, currency, dialect)}
              </span>
            </div>
          </div>

          {grnPaidAmount > 0 && (
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
                جهة صرف الدفعة المقدمة ({formatCurrency(grnPaidAmount, currency, dialect)}):
              </label>
              <select
                value={grnPaymentMethod}
                onChange={(e) => setGrnPaymentMethod(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                <option value="الخزينة الرئيسية">الخزينة الرئيسية (كاش)</option>
                <option value="تحويل بنكي / شيك">تحويل بنكي / شيك</option>
                <option value="تحويل إنستا باي (InstaPay)">تحويل إنستا باي (InstaPay)</option>
                <option value="محفظة فودافون كاش">محفظة فودافون كاش</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
              ملاحظات الفحص والاستلام:
            </label>
            <input
              type="text"
              value={grnNotes}
              onChange={(e) => setGrnNotes(e.target.value)}
              placeholder="مثال: البضاعة مطابقة للمواصفات وتم تخزينها في ثلاجة الفرع الرئيسي..."
              className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-2.5 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowGrnModal(false)}
              className="px-5 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-semibold cursor-pointer transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>اعتماد إذن الإضافة وتغذية المخزن</span>
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Modal: Preview / Print GRN */}
      <ModalShell
        isOpen={Boolean(previewGrn)}
        onClose={() => setPreviewGrn(null)}
        title={previewGrn ? `إذن إضافة مخزني معتمد — ${previewGrn.grnNumber}` : ''}
        subtitle={previewGrn ? `المورد: ${previewGrn.supplierName} · مرجع: ${previewGrn.invoiceRef}` : ''}
        icon={<Receipt className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />}
        maxWidthClass="max-w-lg"
      >
        {previewGrn && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2.5 bg-[var(--md-sys-color-surface-container-low)] p-3.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
              <div>
                <span className="text-[var(--md-sys-color-on-surface-variant)] block">المورد</span>
                <strong className="text-[var(--md-sys-color-on-surface)]">{previewGrn.supplierName}</strong>
              </div>
              <div>
                <span className="text-[var(--md-sys-color-on-surface-variant)] block">تاريخ الاستلام</span>
                <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                  {previewGrn.date}
                </strong>
              </div>
              <div>
                <span className="text-[var(--md-sys-color-on-surface-variant)] block">مرجع فاتورة المورد</span>
                <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                  {previewGrn.invoiceRef}
                </strong>
              </div>
              <div>
                <span className="text-[var(--md-sys-color-on-surface-variant)] block">حالة السداد</span>
                <StatusIndicator
                  label={previewGrn.creditAmount === 0 ? 'مسددة بالكامل' : 'مسددة جزئياً (آجل)'}
                  tone={previewGrn.creditAmount === 0 ? 'success' : 'warning'}
                />
              </div>
            </div>

            <div className="md3-table-wrap">
              <table className="md3-table is-compact">
                <thead>
                  <tr>
                    <th>الصنف</th>
                    <th>الكمية</th>
                    <th>سعر الوحدة</th>
                    <th>الإجمالي</th>
                  </tr>
                </thead>
                <tbody>
                  {previewGrn.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="font-semibold text-[var(--md-sys-color-on-surface)]">
                        {it.productName}
                      </td>
                      <td className="font-mono tabular-nums">
                        {it.quantity} {it.unit}
                      </td>
                      <td className="font-mono tabular-nums">{it.unitCost} ج.م</td>
                      <td className="font-mono tabular-nums font-bold">
                        {(it.quantity * it.unitCost).toFixed(0)} ج.م
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-[var(--md-sys-color-surface-container-low)] p-3.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] space-y-1.5">
              <div className="flex justify-between font-semibold">
                <span>إجمالي الفاتورة:</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(previewGrn.totalAmount, currency, dialect)}
                </span>
              </div>
              <div className="flex justify-between text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-semibold">
                <span>المسدد نقداً:</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(previewGrn.paidAmount, currency, dialect)}
                </span>
              </div>
              <div className="flex justify-between text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--hesba-warn)] font-bold pt-1 border-t border-[var(--md-sys-color-outline-variant)]">
                <span>المتبقي آجل لحساب المورد:</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(previewGrn.creditAmount, currency, dialect)}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--md-sys-color-outline-variant)]">
              <button
                type="button"
                onClick={() => setPreviewGrn(null)}
                className="px-5 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-semibold cursor-pointer transition-colors"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-semibold flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة إذن الإضافة</span>
              </button>
            </div>
          </div>
        )}
      </ModalShell>

      {/* Modal: New Supplier */}
      <ModalShell
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="إضافة مورد جديد"
        subtitle="تسجيل بيانات شركة التوريد وفتح حساب مالي في الدليل"
        icon={<Truck className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)]" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
              اسم شركة المورد:
            </label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="مثال: شركة وادي النيل للتوريدات"
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                اسم المسؤول:
              </label>
              <input
                type="text"
                value={newPerson}
                onChange={(e) => setNewPerson(e.target.value)}
                placeholder="أ/ إبراهيم"
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                رقم الموبايل:
              </label>
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="0100..."
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
              البريد الإلكتروني:
            </label>
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="supplier@company.com"
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
              الخامات / الأصناف الموردة:
            </label>
            <input
              type="text"
              value={newOrigins}
              onChange={(e) => setNewOrigins(e.target.value)}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-5 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold hover:bg-[var(--md-sys-color-surface-container)] cursor-pointer transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold cursor-pointer transition-all"
            >
              حفظ المورد
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Modal: Pay Supplier */}
      <ModalShell
        isOpen={Boolean(selectedSupplierForPayment)}
        onClose={() => setSelectedSupplierForPayment(null)}
        title="سداد دفعة للمورد"
        subtitle={selectedSupplierForPayment ? selectedSupplierForPayment.name : ''}
        icon={<Receipt className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)]" />}
        maxWidthClass="max-w-sm"
      >
        {selectedSupplierForPayment && (
          <div className="space-y-4 text-xs">
            <div className="bg-[var(--md-sys-color-surface-container-low)] p-3.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
              <div className="font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                {selectedSupplierForPayment.name}
              </div>
              <div className="text-[var(--md-sys-color-on-surface-variant)]">
                المبلغ المتبقي له:{' '}
                <strong className="text-[var(--md-sys-color-on-surface)] font-mono tabular-nums">
                  {formatCurrency(selectedSupplierForPayment.balanceDue, currency, dialect)}
                </strong>
              </div>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-3">
              <div>
                <label className="block text-[var(--md-sys-color-on-surface)] mb-1 font-bold">
                  المبلغ المراد سداده الآن (ج.م):
                </label>
                <input
                  type="number"
                  min="1"
                  max={selectedSupplierForPayment.balanceDue}
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(Number(e.target.value))}
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums text-sm font-bold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  required
                />
              </div>

              <div>
                <label className="block text-[var(--md-sys-color-on-surface)] mb-1 font-bold">
                  طريقة الصرف والسداد:
                </label>
                <select
                  value={supplierPaymentMethod}
                  onChange={(e) => setSupplierPaymentMethod(e.target.value)}
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                >
                  <option value="نقدي من الخزينة">نقدي من الخزينة</option>
                  <option value="تحويل إنستا باي (InstaPay)">إنستا باي (InstaPay)</option>
                  <option value="محفظة فودافون كاش">فودافون كاش</option>
                  <option value="تحويل بنكي / شيك">تحويل بنكي / شيك</option>
                </select>
              </div>

              <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedSupplierForPayment(null)}
                  className="px-5 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold hover:bg-[var(--md-sys-color-surface-container)] cursor-pointer transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-[var(--md-sys-color-primary)] text-white font-bold hover:bg-[var(--md-sys-color-primary)] flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>تأكيد السداد وإصدار سند 80mm</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </ModalShell>

      {/* Modal: Official 80mm Supplier Payment Voucher (سند صرف نقدية لمورد) */}
      <ModalShell
        isOpen={Boolean(printableSupplierVoucher)}
        onClose={() => setPrintableSupplierVoucher(null)}
        title="سند صرف نقدية لمورد (80mm)"
        subtitle="تم خصم الدفعة من مديونية المورد وتحديث كشف الحساب"
        icon={<CheckCircle2 className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)]" />}
        maxWidthClass="max-w-sm"
      >
        {printableSupplierVoucher && (
          <div className="space-y-4 text-xs">
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#FFFDF9] p-4 font-sans text-[var(--md-sys-color-on-surface)] space-y-2.5">
              <div className="text-center border-b border-dashed border-[#CBD5E1] pb-2.5">
                <div className="text-sm font-extrabold">{storeName}</div>
                <div className="text-[11px] font-medium text-[#64748B]">{actTheme.titleAr}</div>
                <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-lg border border-[var(--md-sys-color-on-surface)] text-[11px] font-bold">
                  سند صرف دفعة لمورد
                </span>
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">رقم السند:</span>
                  <strong className="font-mono tabular-nums">{printableSupplierVoucher.voucherNumber}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">التاريخ والوقت:</span>
                  <strong className="font-mono tabular-nums">
                    {printableSupplierVoucher.date} · {printableSupplierVoucher.time}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">شركة المورد:</span>
                  <strong>{printableSupplierVoucher.supplierName}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">طريقة الصرف:</span>
                  <strong>{printableSupplierVoucher.paymentMethod}</strong>
                </div>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-[#E5E7EB] space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="font-semibold text-[#64748B]">الرصيد السابق للمورد:</span>
                  <span className="font-mono tabular-nums font-semibold">
                    {formatCurrency(printableSupplierVoucher.previousBalance, currency, dialect)}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-bold text-[var(--md-sys-color-on-primary-container)] pt-1.5 border-t border-[#E5E7EB]">
                  <span>المبلغ المسدد الآن:</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(printableSupplierVoucher.paidAmount, currency, dialect)}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-bold text-[var(--hesba-warn)] pt-1.5 border-t border-[#E5E7EB]">
                  <span>الرصيد المتبقي للمورد:</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(printableSupplierVoucher.remainingBalance, currency, dialect)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => printSupplierVoucher80mm(printableSupplierVoucher)}
                className="flex-1 py-2.5 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة سند صرف 80mm</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const cleanPhone = (printableSupplierVoucher.phone || '').replace(/\D/g, '');
                  const intlPhone = cleanPhone.startsWith('0')
                    ? `2${cleanPhone}`
                    : cleanPhone || '';
                  const msg = encodeURIComponent(
                    `إشعار سداد دفعة مورد — ${storeName}\nرقم السند: ${printableSupplierVoucher.voucherNumber}\nالمورد: ${printableSupplierVoucher.supplierName}\nالرصيد السابق: ${printableSupplierVoucher.previousBalance} ج.م\nالمبلغ المسدد: ${printableSupplierVoucher.paidAmount} ج.م (${printableSupplierVoucher.paymentMethod})\nالمتبقي: ${printableSupplierVoucher.remainingBalance} ج.م`
                  );
                  const link = document.createElement('a');
                  link.href = intlPhone
                    ? `https://wa.me/${intlPhone}?text=${msg}`
                    : `https://wa.me/?text=${msg}`;
                  link.target = '_blank';
                  link.rel = 'noopener noreferrer';
                  link.click();
                }}
                className="py-2.5 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <MessageCircle className="h-4 w-4" />
                <span>واتساب للمورد</span>
              </button>
            </div>
          </div>
        )}
      </ModalShell>

      {/* Modal: Purchase Return / Debit Note (إشعار مرتجع مشتريات للمورد) */}
      <ModalShell
        isOpen={showReturnModal}
        onClose={() => setShowReturnModal(false)}
        title="إذن مرتجع مشتريات للمورد (Debit Note)"
        subtitle="خصم الكمية المرتجعة من المخزون وتخفيض رصيد المورد"
        icon={<RotateCcw className="h-4 w-4 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleReturnSubmit} className="space-y-3 text-xs">
          {supplierError && (
            <div className="p-3 rounded-2xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-bold text-xs">
              {supplierError}
            </div>
          )}
          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">المورد:</label>
            <select
              value={returnSupplierId}
              onChange={(e) => setReturnSupplierId(e.target.value)}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (الرصيد المستحق له: {s.balanceDue} ج.م)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">الصنف المرتجع من المخزن:</label>
            <select
              value={returnProductId}
              onChange={(e) => {
                const pid = e.target.value;
                setReturnProductId(pid);
                const found = products.find((p) => p.id === pid);
                if (found) setReturnUnitCost(found.cost);
              }}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameEg} (المتوفر: {p.stock} {p.unit})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">الكمية المرتجعة:</label>
              <input
                type="number"
                min="1"
                required
                value={returnQty}
                onChange={(e) => setReturnQty(Math.max(1, Number(e.target.value)))}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">تكلفة الوحدة (ج.م):</label>
              <input
                type="number"
                min="1"
                step="any"
                required
                value={returnUnitCost}
                onChange={(e) => setReturnUnitCost(Math.max(0, Number(e.target.value)))}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">سبب الإرجاع للمورد:</label>
            <input
              type="text"
              required
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">إجمالي قيمة المرتجع (يُخصم من مديونية المورد):</span>
            <span className="font-mono tabular-nums font-extrabold text-base text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] shrink-0">
              -{formatCurrency(returnQty * returnUnitCost, currency, dialect)}
            </span>
          </div>

          <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowReturnModal(false)}
              className="h-10 px-5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold hover:bg-[var(--md-sys-color-surface-container)] cursor-pointer transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-full bg-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error)] text-white font-bold cursor-pointer transition-colors"
            >
              اعتماد المرتجع وخصمه من المخزن
            </button>
          </div>
        </form>
      </ModalShell>

      {/* SideDrawer: Supplier Statement of Account (كشف حساب مورد تفصيلي) */}
      <SideDrawer
        isOpen={Boolean(statementSupplier)}
        onClose={() => setStatementSupplier(null)}
        title={statementSupplier ? `كشف حساب مورد — ${statementSupplier.name}` : ''}
        subtitle={
          statementSupplier
            ? `المسؤول: ${statementSupplier.contactPerson} · هاتف: ${statementSupplier.phone}`
            : ''
        }
        icon={<FileSpreadsheet className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />}
        widthClass="max-w-2xl"
        footer={
          <div className="flex justify-end gap-2 text-xs">
            <button
              type="button"
              onClick={() => setStatementSupplier(null)}
              className="h-9 px-5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold hover:bg-[var(--md-sys-color-surface-container)] cursor-pointer transition-colors"
            >
              إغلاق
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <Printer className="h-4 w-4" />
              <span>طباعة كشف الحساب</span>
            </button>
          </div>
        }
      >
        {statementSupplier && (
          <div className="space-y-4 text-xs">
            <Md3KpiGrid columnsClass="grid-cols-1 sm:grid-cols-3">
              <MetricCell
                label="إجمالي التوريدات"
                value={formatCurrency(statementSupplier.totalPurchases, currency, dialect)}
              />
              <MetricCell
                label="إجمالي المسدد والمرتجع"
                value={formatCurrency(
                  Math.max(0, statementSupplier.totalPurchases - statementSupplier.balanceDue),
                  currency,
                  dialect
                )}
                tone="success"
              />
              <MetricCell
                label="الرصيد المستحق حالياً"
                value={formatCurrency(statementSupplier.balanceDue, currency, dialect)}
                tone={statementSupplier.balanceDue > 0 ? 'warning' : 'default'}
              />
            </Md3KpiGrid>

            <div className="md3-table-wrap max-h-[55vh] overflow-y-auto">
              <table className="md3-table is-compact">
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th>رقم المستند</th>
                    <th>البيان والحركة</th>
                    <th>مدين (سداد/مرتجع)</th>
                    <th>دائن (مشتريات)</th>
                  </tr>
                </thead>
                <tbody>
                  {ledgerEntries
                    .filter((e) => e.supplierId === statementSupplier.id)
                    .map((entry) => (
                      <tr key={entry.id}>
                        <td className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">{entry.date}</td>
                        <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                          {entry.refNumber}
                        </td>
                        <td className="font-medium text-[var(--md-sys-color-on-surface)]">{entry.description}</td>
                        <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                          {entry.debit > 0 ? `-${entry.debit.toFixed(0)} ج.م` : '—'}
                        </td>
                        <td className="font-mono tabular-nums font-bold text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]">
                          {entry.credit > 0 ? `+${entry.credit.toFixed(0)} ج.م` : '—'}
                        </td>
                      </tr>
                    ))}
                  {ledgerEntries.filter((e) => e.supplierId === statementSupplier.id).length ===
                    0 && (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-[var(--md-sys-color-on-surface-variant)] font-medium">
                        رصيد افتتاحي مرحّل — جميع الحركات الجديدة تظهر هنا فور تسجيلها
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
