import React, { useState } from 'react';
import {
  Truck,
  Star,
  Phone,
  Mail,
  Plus,
  Building2,
  Clock,
  X,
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
  type: 'grn_invoice' | 'payment' | 'purchase_return';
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
  storeName?: string;
  onAddSupplier: (supplier: Supplier) => void;
  onPaySupplier: (supplierId: string, amount: number) => void;
  onReturnSupplierPurchase?: (
    supplierId: string,
    returnAmount: number,
    productId?: string,
    quantity?: number
  ) => void;
  onReceivePurchaseOrder?: (
    supplierId: string,
    totalAmount: number,
    paidAmount: number,
    items: { productId: string; quantity: number; unitCost: number }[]
  ) => void;
  onReturnPurchaseOrder?: (
    supplierId: string,
    returnAmount: number,
    items: { productId: string; quantity: number }[]
  ) => void;
}

export const SuppliersView: React.FC<SuppliersViewProps> = ({
  suppliers,
  products = [],
  currency,
  dialect,
  businessType = 'restaurant_cafe',
  storeName = 'حِسبة POS & ERP',
  onAddSupplier,
  onPaySupplier,
  onReceivePurchaseOrder,
  onReturnPurchaseOrder,
}) => {
  const actTheme = getActivityThemeConfig(businessType);
  const [activeTab, setActiveTab] = useState<'suppliers' | 'grn'>('suppliers');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showGrnModal, setShowGrnModal] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [statementSupplier, setStatementSupplier] = useState<Supplier | null>(null);
  const [selectedSupplierForPayment, setSelectedSupplierForPayment] = useState<Supplier | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number>(5000);
  const [supplierPaymentMethod, setSupplierPaymentMethod] = useState<string>('نقدي من الخزينة');
  const [printableSupplierVoucher, setPrintableSupplierVoucher] =
    useState<ThermalSupplierVoucherData | null>(null);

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
      ? 'بن أخضر كولومبي وبرازيلي، حبهان جامبو، أكياس فالف'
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

  // Purchase Invoices / GRN History State (Persisted in localStorage per businessType)
  const [grnList, setGrnList] = useState<PurchaseInvoiceGRN[]>(() => {
    try {
      const saved = localStorage.getItem(`hisba_supplier_grn_v2_${businessType}`);
      if (saved) return JSON.parse(saved);
    } catch (_e) {}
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
  });

  const [ledgerEntries, setLedgerEntries] = useState<SupplierLedgerEntry[]>(() => {
    try {
      const saved = localStorage.getItem(`hisba_supplier_ledger_v2_${businessType}`);
      if (saved) return JSON.parse(saved);
    } catch (_e) {}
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
  });

  React.useEffect(() => {
    try {
      localStorage.setItem(`hisba_supplier_grn_v2_${businessType}`, JSON.stringify(grnList));
      localStorage.setItem(`hisba_supplier_ledger_v2_${businessType}`, JSON.stringify(ledgerEntries));
    } catch (_e) {}
  }, [grnList, ledgerEntries, businessType]);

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

    onPaySupplier(selectedSupplierForPayment.id, paid);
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
    const win = window.open('', '_blank', 'width=420,height=640');
    if (!win) {
      window.print();
      return;
    }
    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>سند صرف نقدية لمورد - ${v.voucherNumber}</title>
  <style>
    @page { size: 80mm auto; margin: 2mm; }
    * { box-sizing: border-box; font-family: 'Cairo', 'Tajawal', Tahoma, sans-serif; }
    body { margin: 0; padding: 6px; width: 76mm; color: #000; background: #fff; font-size: 12px; }
    .header { text-align: center; border-bottom: 2px dashed #000; padding-bottom: 6px; margin-bottom: 6px; }
    .store { font-size: 15px; font-weight: 900; }
    .sub { font-size: 11px; font-weight: 700; margin-top: 2px; }
    .badge { display: inline-block; border: 1.5px solid #000; padding: 2px 8px; border-radius: 4px; font-weight: 900; font-size: 12px; margin-top: 4px; }
    .row { display: flex; justify-content: space-between; margin: 4px 0; font-size: 11.5px; }
    .box { border: 1.5px solid #000; border-radius: 6px; padding: 6px; margin: 6px 0; }
    .big-row { display: flex; justify-content: space-between; font-size: 13.5px; font-weight: 900; border-top: 1px dashed #000; padding-top: 4px; margin-top: 4px; }
    .footer { text-align: center; font-size: 10px; border-top: 1.5px dashed #000; padding-top: 6px; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="header">
    <div class="store">${storeName}</div>
    <div class="sub">${actTheme.titleAr}</div>
    <div class="badge">سند صرف نقدية لمورد (Payment Voucher)</div>
  </div>
  <div class="row"><span>رقم السند:</span><strong style="font-family:monospace">${v.voucherNumber}</strong></div>
  <div class="row"><span>التاريخ والوقت:</span><strong style="font-family:monospace">${v.date} - ${v.time}</strong></div>
  <div class="row"><span>شركة المورد:</span><strong>${v.supplierName}</strong></div>
  <div class="row"><span>مندوب المورد:</span><strong>${v.contactPerson || '—'} (${v.phone || ''})</strong></div>
  <div class="row"><span>طريقة الصرف:</span><strong>${v.paymentMethod}</strong></div>
  <div class="box">
    <div class="row"><span>الرصيد السابق للمورد:</span><strong style="font-family:monospace">${v.previousBalance.toFixed(2)} ج.م</strong></div>
    <div class="big-row"><span>المبلغ المنصرف الآن:</span><strong style="font-family:monospace">${v.paidAmount.toFixed(2)} ج.م</strong></div>
    <div class="big-row"><span>الرصيد المتبقي للمورد:</span><strong style="font-family:monospace">${v.remainingBalance.toFixed(2)} ج.م</strong></div>
  </div>
  <div class="row"><span>البيان:</span><span>${v.notes}</span></div>
  <div class="row" style="margin-top:12px"><span>توقيع المستلم (المورد):</span><span>....................</span></div>
  <div class="footer">سند صرف رسمي معتمد من منظومة حِسبة POS & ERP</div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body>
</html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  const handleReturnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetSup = suppliers.find((s) => s.id === returnSupplierId) || suppliers[0];
    const targetProd = products.find((p) => p.id === returnProductId) || products[0];
    if (!targetSup || !targetProd || returnQty <= 0) return;

    const totalReturnVal = Number((returnQty * returnUnitCost).toFixed(2));

    if (onReturnPurchaseOrder) {
      onReturnPurchaseOrder(targetSup.id, totalReturnVal, [
        { productId: targetProd.id, quantity: returnQty },
      ]);
    } else {
      onPaySupplier(targetSup.id, totalReturnVal);
    }

    setLedgerEntries((prev) => [
      {
        id: `sled-ret-${Date.now()}`,
        supplierId: targetSup.id,
        date: new Date().toISOString().split('T')[0],
        refNumber: `RET-${Math.floor(1000 + Math.random() * 9000)}`,
        type: 'purchase_return',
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

    const newGrn: PurchaseInvoiceGRN = {
      id: `grn-${Date.now()}`,
      grnNumber: `GRN-2026-${100 + grnList.length}`,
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

    if (onReceivePurchaseOrder) {
      onReceivePurchaseOrder(
        targetSupplier.id,
        grnTotalAmount,
        grnPaidAmount,
        grnLines.map((l) => ({
          productId: l.productId,
          quantity: l.quantity,
          unitCost: l.unitCost,
        }))
      );
    }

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
      {/* Top Header & KPI Summary */}
      <div className="rounded-2xl border border-[#E4E4DF] bg-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#0B0F14] flex items-center gap-2">
            <Truck className="h-5 w-5 text-[#525A65]" />
            <span>إدارة الموردين وفواتير المشتريات وأذون الإضافة (GRN)</span>
          </h2>
          <p className="text-xs text-[#525A65] mt-0.5">
            دورة المشتريات الكاملة: استلام البضائع بالمخزن، تحديث متوسط التكلفة، ومتابعة حسابات الموردين الآجلة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sub-navigation Tabs */}
          <div className="flex items-center bg-[#F4F4F2] p-1 rounded-xl border border-[#E4E4DF]">
            <button
              type="button"
              onClick={() => setActiveTab('suppliers')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'suppliers'
                  ? 'bg-[#0B0F14] text-white'
                  : 'text-[#525A65] hover:text-[#0B0F14]'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span className="tabular-nums">سجل الموردين ({suppliers.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('grn')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'grn'
                  ? 'bg-[#0B0F14] text-white'
                  : 'text-[#525A65] hover:text-[#0B0F14]'
              }`}
            >
              <Receipt className="h-3.5 w-3.5" />
              <span className="tabular-nums">فواتير المشتريات وأذون الاستلام ({grnList.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectedGrnSupplierId(suppliers[0]?.id || '');
              setGrnPaidAmount(0);
              setShowGrnModal(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PackagePlus className="h-4 w-4" />
            <span>فاتورة مشتريات / إذن استلام</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setReturnSupplierId(suppliers[0]?.id || '');
              setReturnProductId(products[0]?.id || '');
              setReturnUnitCost(products[0]?.cost || 100);
              setShowReturnModal(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>مرتجع مشتريات</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 rounded-xl bg-[#0B0F14] hover:bg-[#161F29] px-3.5 py-2 text-xs font-bold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>مورد جديد</span>
          </button>
        </div>
      </div>

      {/* Unified Hairline-Divided Supplier KPI Ledger Strip */}
      <div className="rounded-2xl border border-[#E4E4DF] bg-white overflow-hidden grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#E4E4DF]">
        <div className="p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-[#525A65] block">
              إجمالي مسحوبات المشتريات
            </span>
            <span className="text-xl font-bold text-[#0B0F14] font-mono tabular-nums mt-1 block">
              {formatCurrency(totalSupplierPurchases, currency, dialect)}
            </span>
          </div>
          <div className="h-9 w-9 rounded-xl bg-[#F4F4F2] border border-[#E4E4DF] text-[#525A65] flex items-center justify-center shrink-0">
            <TrendingUp className="h-4 w-4" />
          </div>
        </div>

        <div className="p-4 flex items-center justify-between bg-[#0B0F14] text-white">
          <div>
            <span className="text-[11px] font-semibold text-slate-300 block">
              إجمالي مديونيات الموردين (آجل مستحق)
            </span>
            <span className="text-xl font-bold text-amber-400 font-mono tabular-nums mt-1 block">
              {formatCurrency(totalSupplierDebt, currency, dialect)}
            </span>
          </div>
          <div className="h-9 w-9 rounded-xl bg-[#131A22] border border-white/10 text-amber-400 flex items-center justify-center shrink-0">
            <AlertCircle className="h-4 w-4" />
          </div>
        </div>

        <div className="p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-[#525A65] block">
              أذون الإضافة المخزنية المعتمدة (GRN)
            </span>
            <span className="text-xl font-bold text-emerald-700 font-mono tabular-nums mt-1 block">
              {grnList.length} إذن استلام
            </span>
          </div>
          <div className="h-9 w-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="h-4 w-4" />
          </div>
        </div>
      </div>

      {activeTab === 'suppliers' ? (
        /* Suppliers Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {suppliers.map((sup) => (
            <div
              key={sup.id}
              className="rounded-2xl border border-[#E4E4DF] bg-white p-4 sm:p-5 hover:border-[#0B0F14]/35 transition-colors flex flex-col justify-between"
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                      <Building2 className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-xs sm:text-sm line-clamp-1">
                        {sup.name}
                      </h3>
                      <div className="text-[11px] text-slate-500 font-medium">
                        المسؤول: {sup.contactPerson}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 text-slate-900 text-xs font-semibold shrink-0">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    <span className="font-mono tabular-nums">{sup.rating.toFixed(1)}</span>
                  </div>
                </div>

                {/* Origin countries */}
                <div className="mb-3">
                  <span className="text-[11px] text-slate-500 font-medium block mb-1">
                    الأصناف والتوريدات المعتمدة
                  </span>
                  <div className="text-[11px] text-slate-800 font-semibold leading-relaxed">
                    {sup.originCountries.join(' · ')}
                  </div>
                </div>

                {/* Contact info */}
                <div className="space-y-1.5 text-xs text-slate-700 py-2.5 border-t border-slate-100 mb-3">
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    <span dir="ltr" className="font-mono tabular-nums text-[11px] font-medium">
                      {sup.phone}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    <span className="text-[11px] truncate">{sup.email}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-500 text-[11px]">
                    <Clock className="h-3 w-3 text-slate-400 shrink-0" />
                    <span className="font-mono tabular-nums">آخر توريد: {sup.lastDelivery}</span>
                  </div>
                </div>
              </div>

              {/* Financial Status & Action */}
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 font-medium">إجمالي المشتريات</span>
                  <span className="font-mono tabular-nums text-slate-900 font-bold">
                    {formatCurrency(sup.totalPurchases, currency, dialect)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700">الرصيد المستحق له</span>
                  <span
                    className={`font-mono tabular-nums text-sm font-bold ${
                      sup.balanceDue > 0 ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {formatCurrency(sup.balanceDue, currency, dialect)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGrnSupplierId(sup.id);
                      setShowGrnModal(true);
                    }}
                    className="rounded-lg bg-white hover:bg-slate-50 text-slate-800 py-2 text-[11px] font-semibold transition-colors flex items-center justify-center gap-1 border border-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" />
                    <span>توريد</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStatementSupplier(sup)}
                    className="rounded-lg bg-white hover:bg-slate-50 text-slate-800 py-2 text-[11px] font-semibold transition-colors flex items-center justify-center gap-1 border border-slate-200 cursor-pointer whitespace-nowrap"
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
                      className="rounded-lg bg-[#0B0F14] hover:bg-[#161F29] text-white py-2 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      سداد دفعة
                    </button>
                  ) : (
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 text-center text-[11px] text-emerald-800 py-2 font-semibold">
                      خالص
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* GRN / Purchase Invoices Table */
        <div className="rounded-2xl border border-[#E4E4DF] bg-white overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#E4E4DF] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0B0F14]">
                دفتر فواتير المشتريات وأذون الإضافة المخزنية (Goods Received Notes)
              </h3>
              <p className="text-xs text-[#525A65] mt-0.5">
                كل فاتورة مشتريات تغذي رصيد المخزن وتحدث حساب المورد المالي تلقائياً
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-[#E4E4DF] bg-[#F9F9F7] text-[#525A65] font-bold">
                  <th className="p-3.5">رقم إذن الاستلام</th>
                  <th className="p-3.5">المورد</th>
                  <th className="p-3.5">مرجع فاتورة المورد</th>
                  <th className="p-3.5">التاريخ</th>
                  <th className="p-3.5">الأصناف المستلمة</th>
                  <th className="p-3.5">إجمالي الفاتورة</th>
                  <th className="p-3.5">المدفوع نقداً</th>
                  <th className="p-3.5">المتبقي آجل</th>
                  <th className="p-3.5">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4DF]">
                {grnList.map((grn) => (
                  <tr key={grn.id} className="hover:bg-[#F9F9F7]">
                    <td className="p-3.5 font-mono tabular-nums font-bold text-slate-900">
                      {grn.grnNumber}
                    </td>
                    <td className="p-3.5 font-semibold text-slate-900">
                      {grn.supplierName}
                    </td>
                    <td className="p-3.5 font-mono tabular-nums text-slate-600">
                      {grn.invoiceRef}
                    </td>
                    <td className="p-3.5 font-mono tabular-nums text-slate-600">{grn.date}</td>
                    <td className="p-3.5">
                      <div className="space-y-0.5 text-[11px] font-medium text-slate-800">
                        {grn.items.map((it, idx) => (
                          <div key={idx} className="font-mono tabular-nums">
                            {it.quantity} {it.unit} · <span className="font-sans">{it.productName}</span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="p-3.5 font-mono tabular-nums font-bold text-slate-900">
                      {formatCurrency(grn.totalAmount, currency, dialect)}
                    </td>
                    <td className="p-3.5 font-mono tabular-nums font-semibold text-emerald-700">
                      {formatCurrency(grn.paidAmount, currency, dialect)}
                    </td>
                    <td className="p-3.5 font-mono tabular-nums font-semibold text-amber-700">
                      {formatCurrency(grn.creditAmount, currency, dialect)}
                    </td>
                    <td className="p-3.5">
                      <button
                        type="button"
                        onClick={() => setPreviewGrn(grn)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold text-[11px] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>عرض / طباعة</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: New Purchase Order / GRN */}
      {showGrnModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
          onClick={() => setShowGrnModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تسجيل فاتورة مشتريات وإذن إضافة مخزني"
            className="w-full max-w-3xl rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl text-xs space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <PackagePlus className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    تسجيل فاتورة مشتريات وإذن إضافة مخزني (GRN)
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    يتم تغذية أرصدة المخزن وتحديث كشف حساب المورد المالي فور الحفظ
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setShowGrnModal(false)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmGrnSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    المورد:
                  </label>
                  <select
                    value={selectedGrnSupplierId}
                    onChange={(e) => setSelectedGrnSupplierId(e.target.value)}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-semibold focus:outline-none focus:border-slate-900"
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} (مديونية حالية: {s.balanceDue} ج.م)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    رقم فاتورة المورد الورقية (Reference):
                  </label>
                  <input
                    type="text"
                    value={grnInvoiceRef}
                    onChange={(e) => setGrnInvoiceRef(e.target.value)}
                    placeholder="مثال: INV-2026-991"
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono tabular-nums font-semibold focus:outline-none focus:border-slate-900"
                    required
                  />
                </div>
              </div>

              {/* Line Items Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-slate-800 font-bold">
                    الأصناف المستلمة بالمخزن:
                  </label>
                  <button
                    type="button"
                    onClick={handleAddGrnLine}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-800 hover:bg-slate-900 hover:text-white font-semibold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>إضافة بند للفاتورة</span>
                  </button>
                </div>

                <div className="rounded-lg border border-slate-200 overflow-hidden">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <tr>
                        <th className="p-2.5">الصنف</th>
                        <th className="p-2.5 w-24">الكمية المستلمة</th>
                        <th className="p-2.5 w-28">تكلفة الوحدة (ج.م)</th>
                        <th className="p-2.5 w-32">تاريخ الصلاحية</th>
                        <th className="p-2.5 w-24">الإجمالي</th>
                        <th className="p-2.5 w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {grnLines.map((line, index) => (
                        <tr key={index}>
                          <td className="p-2">
                            <select
                              value={line.productId}
                              onChange={(e) =>
                                handleUpdateGrnLineProduct(index, e.target.value)
                              }
                              className="w-full rounded-md bg-slate-50 border border-slate-200 p-2 text-slate-900 font-medium focus:outline-none focus:border-slate-900"
                            >
                              {products.map((prod) => (
                                <option key={prod.id} value={prod.id}>
                                  {prod.nameEg} (الرصيد: {prod.stock} {prod.unit})
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2">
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
                              className="w-full rounded-md bg-slate-50 border border-slate-200 p-2 font-mono tabular-nums font-bold text-center focus:outline-none focus:border-slate-900"
                            />
                          </td>
                          <td className="p-2">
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
                              className="w-full rounded-md bg-slate-50 border border-slate-200 p-2 font-mono tabular-nums font-bold text-center focus:outline-none focus:border-slate-900"
                            />
                          </td>
                          <td className="p-2">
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
                              className="w-full rounded-md bg-slate-50 border border-slate-200 p-1.5 font-mono tabular-nums text-[11px] focus:outline-none focus:border-slate-900"
                            />
                          </td>
                          <td className="p-2 font-mono tabular-nums font-bold text-slate-900">
                            {(line.quantity * line.unitCost).toFixed(0)} ج.م
                          </td>
                          <td className="p-2 text-center">
                            {grnLines.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveGrnLine(index)}
                                className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-lg border border-slate-200">
                <div>
                  <span className="text-[11px] text-slate-500 font-medium block">
                    إجمالي قيمة الفاتورة
                  </span>
                  <span className="text-lg font-bold text-slate-900 font-mono tabular-nums">
                    {formatCurrency(grnTotalAmount, currency, dialect)}
                  </span>
                </div>

                <div>
                  <label className="text-[11px] text-slate-700 font-semibold block mb-1">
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
                    className="w-full rounded-lg bg-white border border-slate-300 p-2 font-mono tabular-nums font-bold text-emerald-700 focus:outline-none focus:border-slate-900"
                  />
                </div>

                <div>
                  <span className="text-[11px] text-amber-800 font-medium block">
                    المتبقي آجل (يُضاف لمديونية المورد)
                  </span>
                  <span className="text-lg font-bold text-amber-700 font-mono tabular-nums">
                    {formatCurrency(grnCreditAmount, currency, dialect)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  ملاحظات الفحص والاستلام:
                </label>
                <input
                  type="text"
                  value={grnNotes}
                  onChange={(e) => setGrnNotes(e.target.value)}
                  placeholder="مثال: البضاعة مطابقة للمواصفات وتم تخزينها في ثلاجة الفرع الرئيسي..."
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGrnModal(false)}
                  className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>اعتماد إذن الإضافة وتغذية المخزن</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Preview / Print GRN */}
      {previewGrn && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setPreviewGrn(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="معاينة إذن إضافة مخزني معتمد"
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl text-xs space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <span className="text-[11px] font-semibold text-emerald-700">
                  إذن إضافة مخزني معتمد (GRN)
                </span>
                <h3 className="text-base font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                  {previewGrn.grnNumber}
                </h3>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setPreviewGrn(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
              <div>
                <span className="text-slate-500 block">المورد</span>
                <strong className="text-slate-900">{previewGrn.supplierName}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">تاريخ الاستلام</span>
                <strong className="font-mono tabular-nums text-slate-900">
                  {previewGrn.date}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">مرجع فاتورة المورد</span>
                <strong className="font-mono tabular-nums text-slate-900">
                  {previewGrn.invoiceRef}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">حالة السداد</span>
                <strong className="text-emerald-700">
                  {previewGrn.creditAmount === 0 ? 'مسددة بالكامل' : 'مسددة جزئياً (آجل)'}
                </strong>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="p-2.5">الصنف</th>
                    <th className="p-2.5">الكمية</th>
                    <th className="p-2.5">سعر الوحدة</th>
                    <th className="p-2.5">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {previewGrn.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5 font-semibold text-slate-900">
                        {it.productName}
                      </td>
                      <td className="p-2.5 font-mono tabular-nums">
                        {it.quantity} {it.unit}
                      </td>
                      <td className="p-2.5 font-mono tabular-nums">{it.unitCost} ج.م</td>
                      <td className="p-2.5 font-mono tabular-nums font-bold">
                        {(it.quantity * it.unitCost).toFixed(0)} ج.م
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 space-y-1.5">
              <div className="flex justify-between font-semibold">
                <span>إجمالي الفاتورة:</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(previewGrn.totalAmount, currency, dialect)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>المسدد نقداً:</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(previewGrn.paidAmount, currency, dialect)}
                </span>
              </div>
              <div className="flex justify-between text-amber-800 font-bold pt-1 border-t border-slate-200">
                <span>المتبقي آجل لحساب المورد:</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(previewGrn.creditAmount, currency, dialect)}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setPreviewGrn(null)}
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
                <span>طباعة إذن الإضافة</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: New Supplier */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إضافة مورد جديد"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-xs space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Truck className="h-4 w-4 text-slate-700" />
                <span>إضافة مورد جديد</span>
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
                <label className="block text-slate-700 font-semibold mb-1">
                  اسم شركة المورد:
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="مثال: شركة وادي النيل للتوريدات"
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    اسم المسؤول:
                  </label>
                  <input
                    type="text"
                    value={newPerson}
                    onChange={(e) => setNewPerson(e.target.value)}
                    placeholder="أ/ إبراهيم"
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    رقم الموبايل:
                  </label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="0100..."
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  البريد الإلكتروني:
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="supplier@company.com"
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  الخامات / الأصناف الموردة:
                </label>
                <input
                  type="text"
                  value={newOrigins}
                  onChange={(e) => setNewOrigins(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                />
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
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
                >
                  حفظ المورد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Pay Supplier */}
      {selectedSupplierForPayment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setSelectedSupplierForPayment(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="سداد دفعة للمورد"
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-xs space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">سداد دفعة للمورد</h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setSelectedSupplierForPayment(null)}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div className="font-bold text-slate-900 mb-1">
                {selectedSupplierForPayment.name}
              </div>
              <div className="text-slate-600">
                المبلغ المتبقي له:{' '}
                <strong className="text-slate-900 font-mono tabular-nums">
                  {formatCurrency(selectedSupplierForPayment.balanceDue, currency, dialect)}
                </strong>
              </div>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-3">
              <div>
                <label className="block text-slate-700 mb-1 font-semibold">
                  المبلغ المراد سداده الآن (ج.م):
                </label>
                <input
                  type="number"
                  min="1"
                  max={selectedSupplierForPayment.balanceDue}
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(Number(e.target.value))}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono tabular-nums text-sm font-bold focus:outline-none focus:border-slate-900"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 mb-1 font-semibold">
                  طريقة الصرف والسداد:
                </label>
                <select
                  value={supplierPaymentMethod}
                  onChange={(e) => setSupplierPaymentMethod(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 text-slate-900 font-semibold focus:outline-none focus:border-slate-900"
                >
                  <option value="نقدي من الخزينة">نقدي من الخزينة</option>
                  <option value="تحويل إنستا باي (InstaPay)">إنستا باي (InstaPay)</option>
                  <option value="محفظة فودافون كاش">فودافون كاش</option>
                  <option value="تحويل بنكي / شيك">تحويل بنكي / شيك</option>
                </select>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedSupplierForPayment(null)}
                  className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>تأكيد السداد وإصدار سند 80mm</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Official 80mm Supplier Payment Voucher (سند صرف نقدية لمورد) */}
      {printableSupplierVoucher && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setPrintableSupplierVoucher(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="سند صرف نقدية لمورد"
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-xs space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    سند صرف نقدية لمورد (80mm)
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    تم خصم الدفعة من مديونية المورد وتحديث كشف الحساب
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setPrintableSupplierVoucher(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-lg border-2 border-dashed border-slate-700 bg-[#FFFDF9] p-4 font-sans text-slate-900 space-y-2.5">
              <div className="text-center border-b border-dashed border-slate-400 pb-2.5">
                <div className="text-sm font-bold">{storeName}</div>
                <div className="text-[11px] font-medium text-slate-500">{actTheme.titleAr}</div>
                <span className="inline-block mt-1 px-2.5 py-0.5 rounded border border-slate-900 text-[11px] font-bold">
                  سند صرف دفعة لمورد
                </span>
              </div>

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">رقم السند:</span>
                  <strong className="font-mono tabular-nums">{printableSupplierVoucher.voucherNumber}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">التاريخ والوقت:</span>
                  <strong className="font-mono tabular-nums">
                    {printableSupplierVoucher.date} · {printableSupplierVoucher.time}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">شركة المورد:</span>
                  <strong>{printableSupplierVoucher.supplierName}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">طريقة الصرف:</span>
                  <strong>{printableSupplierVoucher.paymentMethod}</strong>
                </div>
              </div>

              <div className="rounded-lg bg-slate-100 p-2.5 border border-slate-300 space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="font-semibold text-slate-600">الرصيد السابق للمورد:</span>
                  <span className="font-mono tabular-nums font-semibold">
                    {formatCurrency(printableSupplierVoucher.previousBalance, currency, dialect)}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-bold text-emerald-800 pt-1 border-t border-slate-200">
                  <span>المبلغ المسدد الآن:</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(printableSupplierVoucher.paidAmount, currency, dialect)}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-bold text-amber-800 pt-1 border-t border-slate-200">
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
                className="flex-1 py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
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
                className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageCircle className="h-4 w-4" />
                <span>واتساب للمورد</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Purchase Return / Debit Note (إشعار مرتجع مشتريات للمورد) */}
      {showReturnModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setShowReturnModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إذن مرتجع مشتريات للمورد"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-xs space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <RotateCcw className="h-5 w-5 text-rose-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  إذن مرتجع مشتريات للمورد (Debit Note)
                </h3>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setShowReturnModal(false)}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleReturnSubmit} className="space-y-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">المورد:</label>
                <select
                  value={returnSupplierId}
                  onChange={(e) => setReturnSupplierId(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-semibold focus:outline-none focus:border-slate-900"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (الرصيد المستحق له: {s.balanceDue} ج.م)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">الصنف المرتجع من المخزن:</label>
                <select
                  value={returnProductId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setReturnProductId(pid);
                    const found = products.find((p) => p.id === pid);
                    if (found) setReturnUnitCost(found.cost);
                  }}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-semibold focus:outline-none focus:border-slate-900"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nameEg} (المتوفر: {p.stock} {p.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">الكمية المرتجعة:</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={returnQty}
                    onChange={(e) => setReturnQty(Math.max(1, Number(e.target.value)))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 font-mono tabular-nums font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">تكلفة الوحدة (ج.م):</label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={returnUnitCost}
                    onChange={(e) => setReturnUnitCost(Math.max(0, Number(e.target.value)))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 font-mono tabular-nums font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">سبب الإرجاع للمورد:</label>
                <input
                  type="text"
                  required
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-between">
                <span className="font-semibold text-rose-900">إجمالي قيمة المرتجع (يُخصم من مديونية المورد):</span>
                <span className="font-mono tabular-nums font-bold text-base text-rose-700">
                  -{formatCurrency(returnQty * returnUnitCost, currency, dialect)}
                </span>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReturnModal(false)}
                  className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
                >
                  اعتماد المرتجع وخصمه من المخزن
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Supplier Statement of Account (كشف حساب مورد تفصيلي) */}
      {statementSupplier && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
          onClick={() => setStatementSupplier(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`كشف حساب مورد: ${statementSupplier.name}`}
            className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl text-xs space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-3 border-b border-slate-200">
              <div>
                <span className="text-[11px] font-semibold text-slate-500">
                  كشف حساب مورد رسمي (Supplier Ledger Statement)
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  {statementSupplier.name}
                </h3>
                <div className="text-[11px] text-slate-500 font-medium">
                  المسؤول: {statementSupplier.contactPerson} · هاتف: <span className="font-mono tabular-nums">{statementSupplier.phone}</span>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setStatementSupplier(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
              <div>
                <span className="text-slate-500 font-medium block">إجمالي التوريدات</span>
                <span className="font-mono tabular-nums font-bold text-sm text-slate-900">
                  {formatCurrency(statementSupplier.totalPurchases, currency, dialect)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 font-medium block">إجمالي المسدد والمرتجع</span>
                <span className="font-mono tabular-nums font-bold text-sm text-emerald-700">
                  {formatCurrency(
                    Math.max(0, statementSupplier.totalPurchases - statementSupplier.balanceDue),
                    currency,
                    dialect
                  )}
                </span>
              </div>
              <div>
                <span className="text-slate-500 font-medium block">الرصيد المستحق حالياً</span>
                <span className="font-mono tabular-nums font-bold text-base text-amber-700">
                  {formatCurrency(statementSupplier.balanceDue, currency, dialect)}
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
                    <th className="p-2.5">مدين (سداد/مرتجع)</th>
                    <th className="p-2.5">دائن (مشتريات)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {ledgerEntries
                    .filter((e) => e.supplierId === statementSupplier.id)
                    .map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50">
                        <td className="p-2.5 font-mono tabular-nums text-slate-600">{entry.date}</td>
                        <td className="p-2.5 font-mono tabular-nums font-bold text-slate-900">
                          {entry.refNumber}
                        </td>
                        <td className="p-2.5 font-medium text-slate-900">{entry.description}</td>
                        <td className="p-2.5 font-mono tabular-nums font-bold text-emerald-700">
                          {entry.debit > 0 ? `-${entry.debit.toFixed(0)} ج.م` : '—'}
                        </td>
                        <td className="p-2.5 font-mono tabular-nums font-bold text-amber-800">
                          {entry.credit > 0 ? `+${entry.credit.toFixed(0)} ج.م` : '—'}
                        </td>
                      </tr>
                    ))}
                  {ledgerEntries.filter((e) => e.supplierId === statementSupplier.id).length ===
                    0 && (
                    <tr>
                      <td colSpan={5} className="p-4 text-center text-slate-500 font-medium">
                        رصيد افتتاحي مرحّل — جميع الحركات الجديدة تظهر هنا فور تسجيلها
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setStatementSupplier(null)}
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
