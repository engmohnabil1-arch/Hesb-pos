import React, { useState } from 'react';
import {
  Receipt,
  Plus,
  DollarSign,
  PieChart,
  CheckCircle,
  Building,
  Wrench,
  Coffee,
  Package,
  Zap,
  X,
  Wallet,
  Landmark,
  Smartphone,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeftRight,
  Printer,
  FileText,
  ShieldCheck,
  FileSpreadsheet,
  Edit3,
  Trash2,
} from 'lucide-react';
import { Expense, Currency, Dialect, Branch, Order, BusinessActivityMode } from '../types';
import { formatCurrency } from '../utils/formatters';
import { isDemoTransactionsClearedFor } from '../services/resetService';

export interface TreasuryVoucher {
  id: string;
  voucherNumber: string;
  type: 'receipt' | 'payment' | 'transfer';
  vaultId: 'cashier_drawer' | 'main_safe' | 'bank_account' | 'digital_wallet';
  targetVaultId?: 'cashier_drawer' | 'main_safe' | 'bank_account' | 'digital_wallet';
  amount: number;
  partyName: string;
  description: string;
  date: string;
  createdBy: string;
}

interface ExpensesViewProps {
  expenses: Expense[];
  orders?: Order[];
  branches: Branch[];
  currentBranch: Branch;
  currency: Currency;
  dialect: Dialect;
  businessType?: BusinessActivityMode;
  openingFloat?: number;
  onAddExpense: (expense: Expense) => void;
  onEditExpense?: (
    expenseId: string,
    newAmount: number,
    newTitle?: string,
    editReason?: string,
    approvedByLabel?: string
  ) => void;
  onDeleteExpense?: (
    expenseId: string,
    cancelReason?: string,
    approvedByLabel?: string
  ) => void;
}

const INITIAL_TREASURY_VOUCHERS: TreasuryVoucher[] = [
  {
    id: 'tv-101',
    voucherNumber: 'RV-2026-801',
    type: 'receipt',
    vaultId: 'main_safe',
    amount: 25000,
    partyName: 'رأس مال تشغيلي — إيداع خزينة رئيسية',
    description: 'رصيد افتتاحي معتمد للخزينة النقدية الرئيسية بالفرع',
    date: '2026-09-25 10:00 ص',
    createdBy: 'المدير العام',
  },
  {
    id: 'tv-102',
    voucherNumber: 'RV-2026-802',
    type: 'receipt',
    vaultId: 'bank_account',
    amount: 42000,
    partyName: 'تحصيلات شركات وتعاقدات بنكية',
    description: 'إيداع بنكي وحصيلة ماكينات الفيزا المعتمدة',
    date: '2026-09-26 02:30 م',
    createdBy: 'الإدارة المالية',
  },
  {
    id: 'tv-103',
    voucherNumber: 'RV-2026-803',
    type: 'receipt',
    vaultId: 'digital_wallet',
    amount: 8500,
    partyName: 'تحويلات إنستا باي وفودافون كاش',
    description: 'رصيد المحافظ الإلكترونية وحساب InstaPay التجاري',
    date: '2026-09-27 06:15 م',
    createdBy: 'الإدارة المالية',
  },
  {
    id: 'tv-104',
    voucherNumber: 'TRF-2026-804',
    type: 'transfer',
    vaultId: 'main_safe',
    targetVaultId: 'bank_account',
    amount: 5000,
    partyName: 'إيداع نقدي بالبنك من الخزنة الرئيسية',
    description: 'توريد نقدية من خزنة المحل إلى الحساب البنكي التجاري',
    date: '2026-09-28 11:20 ص',
    createdBy: 'المدير العام',
  },
];

export const ExpensesView: React.FC<ExpensesViewProps> = ({
  expenses,
  orders = [],
  currentBranch,
  currency,
  dialect,
  businessType = 'restaurant_cafe',
  openingFloat = 1500,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
}) => {
  const [activeFinanceTab, setActiveFinanceTab] = useState<'treasury' | 'expenses'>('treasury');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');

  // Inline Edit Expense Modal / Row State
  const [editingExp, setEditingExp] = useState<Expense | null>(null);
  const [editExpTitle, setEditExpTitle] = useState<string>('');
  const [editExpAmount, setEditExpAmount] = useState<string>('');
  const [editExpReason, setEditExpReason] = useState<string>('تصحيح مبلغ المصروف بواسطة الإدارة');

  // Treasury Vouchers State (Persisted in localStorage)
  const [vouchers, setVouchers] = useState<TreasuryVoucher[]>(() => {
    try {
      const saved = localStorage.getItem('hisba_treasury_vouchers_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_e) {}
    if (isDemoTransactionsClearedFor(businessType)) return [];
    return INITIAL_TREASURY_VOUCHERS;
  });

  const saveVouchers = (updated: TreasuryVoucher[]) => {
    setVouchers(updated);
    try {
      localStorage.setItem('hisba_treasury_vouchers_v1', JSON.stringify(updated));
    } catch (_e) {}
  };

  // Voucher Modal State
  const [voucherModalType, setVoucherModalType] = useState<'receipt' | 'payment' | 'transfer' | null>(null);
  const [voucherVault, setVoucherVault] = useState<TreasuryVoucher['vaultId']>('main_safe');
  const [voucherTargetVault, setVoucherTargetVault] = useState<TreasuryVoucher['vaultId']>('bank_account');
  const [voucherAmount, setVoucherAmount] = useState<number>(1000);
  const [voucherParty, setVoucherParty] = useState<string>('');
  const [voucherDesc, setVoucherDesc] = useState<string>('');
  const [printableVoucher, setPrintableVoucher] = useState<TreasuryVoucher | null>(null);

  // Expense Form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<any>('raw_materials');
  const [amount, setAmount] = useState<number>(1000);
  const [paidTo, setPaidTo] = useState('');
  const [receiptNumber, setReceiptNumber] = useState(
    `EXP-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [approvedBy] = useState('إدارة الفرع والمالك');

  const totalExpenseAmount = expenses.reduce((sum, e) => sum + e.amount, 0);

  // Live Vault Balance Calculations (Strictly excluding refunded orders & accounting for split/credit payments)
  const validVaultOrders = orders.filter((o) => o.status !== 'refunded');

  const posCashSales = validVaultOrders.reduce((s, o) => {
    if (o.paymentMethod === 'cash') return s + o.total;
    if (o.paymentMethod === 'split') return s + (o.splitCashAmount ?? o.total / 2);
    if (o.paymentMethod === 'credit') return s + (o.paidAmount ?? 0);
    return s;
  }, 0);

  const posCardSales = validVaultOrders.reduce((s, o) => {
    if (o.paymentMethod === 'card' || o.paymentMethod === 'apple_pay') return s + o.total;
    if (o.paymentMethod === 'split') return s + (o.splitCardAmount ?? o.total / 2);
    return s;
  }, 0);

  const posWalletSales = validVaultOrders
    .filter(
      (o) =>
        o.paymentMethod === 'instapay' ||
        o.paymentMethod === 'mobile_wallet' ||
        o.paymentMethod === 'vodafone_cash' ||
        o.paymentMethod === 'fawry'
    )
    .reduce((s, o) => s + o.total, 0);

  const calcVaultNetVouchers = (vId: TreasuryVoucher['vaultId']) => {
    return vouchers.reduce((acc, v) => {
      if (v.type === 'receipt' && v.vaultId === vId) return acc + v.amount;
      if (v.type === 'payment' && v.vaultId === vId) return acc - v.amount;
      if (v.type === 'transfer') {
        if (v.vaultId === vId) return acc - v.amount;
        if (v.targetVaultId === vId) return acc + v.amount;
      }
      return acc;
    }, 0);
  };

  const drawerExpensesAmount = expenses
    .filter(
      (e) =>
        e.paymentMethod === 'كاش من الدرج' ||
        e.id.startsWith('exp-drawer-') ||
        e.id.startsWith('exp-close-')
    )
    .reduce((sum, e) => sum + e.amount, 0);
  const safeExpensesAmount = Math.max(0, totalExpenseAmount - drawerExpensesAmount);

  const cashierDrawerBalance =
    openingFloat + posCashSales + calcVaultNetVouchers('cashier_drawer') - drawerExpensesAmount;
  const mainSafeBalance =
    calcVaultNetVouchers('main_safe') - safeExpensesAmount;
  const bankAccountBalance =
    posCardSales + calcVaultNetVouchers('bank_account');
  const digitalWalletBalance =
    posWalletSales + calcVaultNetVouchers('digital_wallet');

  const totalCompanyLiquidity =
    cashierDrawerBalance + mainSafeBalance + bankAccountBalance + digitalWalletBalance;

  const vaultLabels: Record<TreasuryVoucher['vaultId'], { name: string; sub: string; icon: any; color: string }> = {
    cashier_drawer: {
      name: 'درج نقدية الكاشير (الوردية)',
      sub: 'عهدة الفكة + مبيعات الكاش المباشرة',
      icon: Wallet,
      color: 'text-amber-700 bg-amber-50 border-amber-200',
    },
    main_safe: {
      name: 'الخزينة النقدية الرئيسية (الإدارة)',
      sub: 'خزنة المحل الرئيسية بعد خصم المصروفات',
      icon: ShieldCheck,
      color: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    },
    bank_account: {
      name: 'الحساب البنكي وماكينات الفيزا',
      sub: 'حساب البنك التجاري + فيزا نقاط البيع',
      icon: Landmark,
      color: 'text-sky-700 bg-sky-50 border-sky-200',
    },
    digital_wallet: {
      name: 'المحافظ الإلكترونية و InstaPay',
      sub: 'فودافون كاش + إنستا باي التجاري',
      icon: Smartphone,
      color: 'text-purple-700 bg-purple-50 border-purple-200',
    },
  };

  const categoryLabels: Record<string, { label: string; icon: any }> = {
    raw_materials: { label: 'خامات أساسية وبضاعة', icon: Coffee },
    packaging: { label: 'أكياس وتغليف وعبوات', icon: Package },
    maintenance: { label: 'صيانة وإصلاحات', icon: Wrench },
    rent: { label: 'إيجار الفرع والمخزن', icon: Building },
    salaries: { label: 'مرتبات ويوميات وسلف', icon: DollarSign },
    utilities: { label: 'كهرباء ومياه وإنترنت', icon: Zap },
    marketing: { label: 'تسويق وإعلانات ومطبوعات', icon: PieChart },
  };

  const normalizeExpenseCategory = (cat: string) =>
    cat === 'green_beans' ? 'raw_materials' : cat;

  const filteredExpenses = expenses.filter((e) =>
    selectedCategoryFilter === 'all'
      ? true
      : normalizeExpenseCategory(e.category) === selectedCategoryFilter
  );

  const handleExportFinanceCsv = () => {
    let csv = '\uFEFF';
    if (activeFinanceTab === 'treasury') {
      csv += 'رقم السند,نوع الحركة,الخزينة,الجهة / الطرف,البيان,المبلغ,التاريخ\n';
      vouchers.forEach((v) => {
        const typeAr =
          v.type === 'receipt'
            ? 'سند قبض'
            : v.type === 'payment'
            ? 'سند صرف'
            : 'تحويل داخلي';
        const vaultAr = vaultLabels[v.vaultId]?.name || v.vaultId;
        csv += `"${v.voucherNumber}","${typeAr}","${vaultAr}","${v.partyName}","${v.description}","${v.amount}","${v.date}"\n`;
      });
    } else {
      csv += 'رقم السند,بيان المصروف,البند,المبلغ,المستلم,الاعتماد,التاريخ\n';
      expenses.forEach((ex) => {
        const catAr =
          categoryLabels[normalizeExpenseCategory(ex.category)]?.label || ex.category;
        csv += `"${ex.receiptNumber}","${ex.title}","${catAr}","${ex.amount}","${ex.paidTo}","${ex.approvedBy}","${ex.date}"\n`;
      });
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `hesba_${activeFinanceTab}_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSubmitExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || amount <= 0) return;
    const newExp: Expense = {
      id: `exp-${Date.now()}`,
      title,
      category,
      amount: Number(amount),
      date: new Date().toISOString().split('T')[0],
      branch: currentBranch.name,
      paidTo: paidTo || 'جهة الخدمة',
      receiptNumber,
      approvedBy,
    };
    onAddExpense(newExp);
    setShowAddModal(false);
    setTitle('');
    setPaidTo('');
    setReceiptNumber(`EXP-${Math.floor(1000 + Math.random() * 9000)}`);
  };

  const handleCreateVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voucherModalType || voucherAmount <= 0) return;

    const prefix =
      voucherModalType === 'receipt'
        ? 'RV'
        : voucherModalType === 'payment'
        ? 'PV'
        : 'TRF';

    const newVoucher: TreasuryVoucher = {
      id: `tv-${Date.now()}`,
      voucherNumber: `${prefix}-2026-${Math.floor(100 + Math.random() * 900)}`,
      type: voucherModalType,
      vaultId: voucherVault,
      targetVaultId: voucherModalType === 'transfer' ? voucherTargetVault : undefined,
      amount: Number(voucherAmount),
      partyName:
        voucherParty.trim() ||
        (voucherModalType === 'transfer'
          ? `تحويل من ${vaultLabels[voucherVault].name} إلى ${vaultLabels[voucherTargetVault].name}`
          : 'حركة خزينة معتمدة'),
      description: voucherDesc.trim() || 'قيد مالي معتمد في دفتر الخزينة والبنوك',
      date:
        new Date().toLocaleDateString('ar-EG') +
        ' · ' +
        new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      createdBy: 'المدير العام (الإدارة)',
    };

    saveVouchers([newVoucher, ...vouchers]);
    setVoucherModalType(null);
    setVoucherParty('');
    setVoucherDesc('');
    setPrintableVoucher(newVoucher);
  };

  return (
    <div className="space-y-5">
      {/* Top Executive Switcher Bar */}
      <div className="rounded-2xl border border-[#E4E4DF] bg-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1 bg-[#F4F4F2] p-1 rounded-xl border border-[#E4E4DF] overflow-x-auto no-scrollbar scroll-smooth flex-nowrap sm:flex-wrap w-full sm:w-fit">
          <button
            type="button"
            onClick={() => setActiveFinanceTab('treasury')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeFinanceTab === 'treasury'
                ? 'bg-[#0B0F14] text-white'
                : 'text-[#525A65] hover:text-[#0B0F14]'
            }`}
          >
            <Landmark className="h-4 w-4" />
            <span>الخزينة المركزية والبنوك وسندات القبض والصرف</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveFinanceTab('expenses')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeFinanceTab === 'expenses'
                ? 'bg-[#0B0F14] text-white'
                : 'text-[#525A65] hover:text-[#0B0F14]'
            }`}
          >
            <Receipt className="h-4 w-4" />
            <span className="tabular-nums">سجل المصروفات التشغيلية ({expenses.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap sm:flex-wrap pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => {
              setVoucherModalType('receipt');
              setVoucherVault('main_safe');
            }}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <ArrowDownLeft className="h-4 w-4" />
            <span>سند قبض / إيداع</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setVoucherModalType('payment');
              setVoucherVault('main_safe');
            }}
            className="flex items-center gap-1.5 rounded-lg bg-white hover:bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <ArrowUpRight className="h-4 w-4" />
            <span>سند صرف نقدية</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setVoucherModalType('transfer');
              setVoucherVault('cashier_drawer');
              setVoucherTargetVault('main_safe');
            }}
            className="flex items-center gap-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <ArrowLeftRight className="h-4 w-4" />
            <span>تحويل بين الخزنة والبنك</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 rounded-xl bg-[#0B0F14] hover:bg-[#161F29] px-3.5 py-2 text-xs font-bold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>تسجيل مصروف تشغيلي</span>
          </button>

          <button
            type="button"
            onClick={handleExportFinanceCsv}
            className="flex items-center gap-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            <span>تصدير Excel</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          TAB 1: CENTRAL TREASURY, BANKS & E-WALLETS
      ===================================================================== */}
      {activeFinanceTab === 'treasury' && (
        <div className="space-y-5">
          {/* Obsidian Carbon Liquidity Cockpit */}
          <div className="rounded-2xl border border-white/10 bg-[#0B0F14] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-semibold text-slate-300 block">
                إجمالي السيولة النقدية والبنكية المتاحة الآن في المؤسسة · {currentBranch.name}
              </span>
              <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
                {formatCurrency(totalCompanyLiquidity, currency, dialect)}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                يتم التحديث تلقائياً مع كل فاتورة كاشير، تحصيل عملاء، مصروفات، أو سندات خزينة
              </p>
            </div>

            <div className="flex items-center gap-5 text-xs bg-[#131A22] border border-white/10 rounded-xl px-4 py-3 shrink-0">
              <div>
                <span className="block text-[11px] font-medium text-slate-400">مبيعات الكاشير (نقدي)</span>
                <span className="font-mono tabular-nums font-bold text-emerald-400 text-sm">
                  +{formatCurrency(posCashSales, currency, dialect)}
                </span>
              </div>
              <span className="text-white/15" aria-hidden="true">|</span>
              <div>
                <span className="block text-[11px] font-medium text-slate-400">إجمالي المصروفات المخصومة</span>
                <span className="font-mono tabular-nums font-bold text-rose-400 text-sm">
                  -{formatCurrency(totalExpenseAmount, currency, dialect)}
                </span>
              </div>
            </div>
          </div>

          {/* 4 Live Financial Vault Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                id: 'cashier_drawer' as const,
                balance: cashierDrawerBalance,
                meta: `شامل عهدة الفكة (${openingFloat} ج.م)`,
              },
              {
                id: 'main_safe' as const,
                balance: mainSafeBalance,
                meta: `مخصوم منها المصروفات (${totalExpenseAmount} ج.م)`,
              },
              {
                id: 'bank_account' as const,
                balance: bankAccountBalance,
                meta: `شامل مبيعات الفيزا (${posCardSales} ج.م)`,
              },
              {
                id: 'digital_wallet' as const,
                balance: digitalWalletBalance,
                meta: `شامل مبيعات المحافظ (${posWalletSales} ج.م)`,
              },
            ].map((vault) => {
              const cfg = vaultLabels[vault.id];
              const Icon = cfg.icon;
              return (
                <div
                  key={vault.id}
                  className="rounded-2xl border border-[#E4E4DF] bg-white p-4 sm:p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#0B0F14]">{cfg.name}</h3>
                      <p className="text-[11px] text-[#525A65] mt-0.5">{cfg.sub}</p>
                    </div>
                    <div className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${cfg.color}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[#E4E4DF]">
                    <div className="text-xl font-bold font-mono tabular-nums text-[#0B0F14]">
                      {formatCurrency(vault.balance, currency, dialect)}
                    </div>
                    <div className="text-[11px] text-[#525A65] font-medium font-mono tabular-nums mt-1">
                      {vault.meta}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Unified Treasury Vouchers Ledger */}
          <div className="rounded-2xl border border-[#E4E4DF] bg-white overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#E4E4DF] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0B0F14] flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#525A65]" />
                  <span className="tabular-nums">دفتر سندات القبض والصرف والتحويلات المالية ({vouchers.length})</span>
                </h3>
                <p className="text-xs text-[#525A65] mt-0.5">
                  سجل محاسبي موثق لكل حركة إيداع أو سحب أو تغذية بين الخزائن والبنوك مع إمكانية طباعة السند الرسمي
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-[#E4E4DF] text-[#525A65] bg-[#F9F9F7] font-bold">
                    <th className="p-3.5">رقم السند</th>
                    <th className="p-3.5">نوع الحركة</th>
                    <th className="p-3.5">الخزينة / الحساب</th>
                    <th className="p-3.5">الجهة / البيان</th>
                    <th className="p-3.5">المبلغ</th>
                    <th className="p-3.5">التاريخ والوقت</th>
                    <th className="p-3.5">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4DF] text-[#0B0F14]">
                  {vouchers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-xs text-slate-500">
                        لا توجد سندات قبض أو صرف أو تحويلات مسجلة حتى الآن.
                      </td>
                    </tr>
                  ) : (
                    vouchers.map((v) => {
                      const sourceName = vaultLabels[v.vaultId]?.name || v.vaultId;
                      const targetName = v.targetVaultId ? vaultLabels[v.targetVaultId]?.name : '';
                      return (
                        <tr key={v.id} className="hover:bg-slate-50 transition-colors">
                          <td className="p-3.5 font-mono tabular-nums font-bold text-slate-900">
                            {v.voucherNumber}
                          </td>
                          <td className="p-3.5 font-semibold">
                            {v.type === 'receipt' && (
                              <span className="text-emerald-700">سند قبض / إيداع</span>
                            )}
                            {v.type === 'payment' && (
                              <span className="text-rose-700">سند صرف / سحب</span>
                            )}
                            {v.type === 'transfer' && (
                              <span className="text-sky-700">تحويل سيولة داخلي</span>
                            )}
                          </td>
                          <td className="p-3.5 text-slate-700 font-medium">
                            {v.type === 'transfer'
                              ? `من: ${sourceName} ← إلى: ${targetName}`
                              : sourceName}
                          </td>
                          <td className="p-3.5">
                            <div className="font-semibold text-slate-900">{v.partyName}</div>
                            <div className="text-[11px] text-slate-500">{v.description}</div>
                          </td>
                          <td
                            className={`p-3.5 font-mono tabular-nums font-bold text-sm ${
                              v.type === 'receipt'
                                ? 'text-emerald-700'
                                : v.type === 'payment'
                                ? 'text-rose-700'
                                : 'text-sky-700'
                            }`}
                          >
                            {v.type === 'receipt' ? '+' : v.type === 'payment' ? '-' : ''}
                            {formatCurrency(v.amount, currency, dialect)}
                          </td>
                          <td className="p-3.5 font-mono tabular-nums text-[11px] text-slate-500">
                            {v.date}
                          </td>
                          <td className="p-3.5">
                            <button
                              type="button"
                              onClick={() => setPrintableVoucher(v)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold text-[11px] whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              <span>طباعة السند</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: OPERATIONAL EXPENSES LEDGER
      ===================================================================== */}
      {activeFinanceTab === 'expenses' && (
        <div className="space-y-5">
          {/* Category breakdown visual */}
          <div className="rounded-2xl border border-[#E4E4DF] bg-white p-4">
            <h3 className="text-xs font-bold text-[#0B0F14] mb-2.5">
              تصفية المصروفات حسب البند:
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {Object.entries(categoryLabels).map(([key, cfg]) => {
                const catSum = expenses
                  .filter((e) => normalizeExpenseCategory(e.category) === key)
                  .reduce((s, e) => s + e.amount, 0);
                const Icon = cfg.icon;
                const active = selectedCategoryFilter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      setSelectedCategoryFilter(active ? 'all' : key)
                    }
                    className={`text-right p-3 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between ${
                      active
                        ? 'border-[#0B0F14] bg-[#0B0F14] text-white'
                        : 'border-[#E4E4DF] bg-[#F9F9F7] hover:bg-[#F4F4F2] text-[#0B0F14]'
                    }`}
                  >
                    <div className={`flex items-start gap-1.5 text-[11px] mb-1.5 ${active ? 'text-slate-300' : 'text-[#525A65]'}`}>
                      <Icon className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span className="font-semibold leading-snug">{cfg.label}</span>
                    </div>
                    <div className={`font-bold text-xs font-mono tabular-nums ${active ? 'text-emerald-400' : 'text-[#0B0F14]'}`}>
                      {formatCurrency(catSum, currency, dialect)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Expenses Table */}
          <div className="overflow-x-auto rounded-2xl border border-[#E4E4DF] bg-white">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-[#E4E4DF] text-[#525A65] bg-[#F9F9F7] font-bold">
                  <th className="p-3.5">بيان المصروف</th>
                  <th className="p-3.5">نوع البند</th>
                  <th className="p-3.5">المبلغ المدفوع</th>
                  <th className="p-3.5">المستلم</th>
                  <th className="p-3.5">رقم السند</th>
                  <th className="p-3.5">اعتماد الإدارة</th>
                  <th className="p-3.5">التاريخ</th>
                  <th className="p-3.5 text-center">تصحيح / إلغاء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4DF] text-[#0B0F14]">
                {filteredExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-xs text-slate-500">
                      لا توجد مصروفات مسجلة في هذا التصنيف حتى الآن.
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((exp) => {
                    const cfg = categoryLabels[normalizeExpenseCategory(exp.category)] || {
                      label: exp.category,
                    };
                    const isFromDrawer =
                      exp.paymentMethod === 'كاش من الدرج' ||
                      exp.id.startsWith('exp-drawer-') ||
                      exp.id.startsWith('exp-close-');
                    return (
                      <tr key={exp.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3.5 font-semibold text-slate-900 max-w-xs">
                          <div>{exp.title}</div>
                          {isFromDrawer && (
                            <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold">
                              <Wallet className="h-3 w-3" />
                              <span>مخصوم من درج الكاشير</span>
                            </span>
                          )}
                          {exp.isEdited && exp.originalAmount !== undefined && (
                            <div className="mt-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-semibold">
                              تم تصحيح المبلغ (كان <span className="font-mono tabular-nums">{exp.originalAmount}</span> ج.م ← أصبح <span className="font-mono tabular-nums">{exp.amount}</span> ج.م)
                              {exp.editReason ? ` · السبب: ${exp.editReason}` : ''}
                            </div>
                          )}
                        </td>
                        <td className="p-3.5">
                          <span className="text-[11px] font-semibold text-slate-700">
                            {cfg.label}
                          </span>
                        </td>
                        <td className="p-3.5 font-bold font-mono tabular-nums text-rose-700">
                          -{formatCurrency(exp.amount, currency, dialect)}
                        </td>
                        <td className="p-3.5 text-slate-800">{exp.paidTo || '—'}</td>
                        <td className="p-3.5 font-mono tabular-nums text-slate-600 text-[11px]">
                          {exp.receiptNumber || '—'}
                        </td>
                        <td className="p-3.5 text-slate-600">
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-800 font-semibold">
                            <CheckCircle className="h-3 w-3" />
                            {exp.approvedBy}
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-600 font-mono tabular-nums text-[11px]">
                          {exp.date}
                        </td>
                        <td className="p-3.5 text-center">
                          <div className="inline-flex items-center gap-1.5">
                            {onEditExpense && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingExp(exp);
                                  setEditExpTitle(exp.title);
                                  setEditExpAmount(String(exp.amount));
                                  setEditExpReason(exp.editReason || 'تصحيح خطأ في إدخال المبلغ');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                                title="تعديل وتصحيح مبلغ المصروف (يعدّل الدرج والخزينة آلياً)"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                <span>تصحيح</span>
                              </button>
                            )}
                            {onDeleteExpense && (
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteExpense(
                                    exp.id,
                                    'حذف وإلغاء المصروف من شاشة الإدارة',
                                    'إدارة الفرع / الأونر'
                                  );
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-semibold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                                title="إلغاء المصروف واسترداد قيمته للدرج أو الخزينة"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>إلغاء</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Modal: Edit / Correct Expense Amount */}
          {editingExp && onEditExpense && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
              onClick={() => setEditingExp(null)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="تصحيح مبلغ أو بيان مصروف مسجل"
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-xs space-y-4 max-h-[90vh] overflow-y-auto"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Edit3 className="h-4 w-4 text-slate-700" />
                    <span>تصحيح مبلغ أو بيان مصروف مسجل</span>
                  </h3>
                  <button
                    type="button"
                    aria-label="إغلاق"
                    onClick={() => setEditingExp(null)}
                    className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 font-medium text-[11px]">
                  المبلغ المسجل حالياً:{' '}
                  <strong className="font-mono tabular-nums font-bold">{editingExp.amount} ج.م</strong> — أي تعديل سيُحدث الخزينة ورصيد درج الكاشير وتقارير الأرباح آلياً.
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      المبلغ الصحيح بعد التعديل (ج.م):
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={editExpAmount}
                      onChange={(e) => setEditExpAmount(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-300 p-2.5 text-slate-900 font-mono tabular-nums font-bold text-sm focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      بيان المصروف:
                    </label>
                    <input
                      type="text"
                      value={editExpTitle}
                      onChange={(e) => setEditExpTitle(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-medium focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      سبب التصحيح:
                    </label>
                    <input
                      type="text"
                      value={editExpReason}
                      onChange={(e) => setEditExpReason(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-medium focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setEditingExp(null)}
                      className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const parsed = parseFloat(editExpAmount);
                        if (isNaN(parsed) || parsed <= 0) return;
                        onEditExpense(
                          editingExp.id,
                          parsed,
                          editExpTitle,
                          editExpReason,
                          'إدارة الفرع / الأونر'
                        );
                        setEditingExp(null);
                      }}
                      className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                    >
                      حفظ التصحيح وتحديث الرصيد
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal: Create Treasury Voucher (Receipt / Payment / Internal Transfer) */}
      {voucherModalType && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
          onClick={() => setVoucherModalType(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إصدار سند خزينة"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-xs space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                {voucherModalType === 'receipt'
                  ? 'إصدار سند قبض نقدية / إيداع خزينة (RV)'
                  : voucherModalType === 'payment'
                  ? 'إصدار سند صرف نقدية / مسحوبات (PV)'
                  : 'تحويل سيولة بين الخزائن والبنوك (TRF)'}
              </h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setVoucherModalType(null)}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateVoucher} className="space-y-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {voucherModalType === 'transfer'
                    ? 'التحويل من خزينة / حساب:'
                    : 'الخزينة أو الحساب المالي:'}
                </label>
                <select
                  value={voucherVault}
                  onChange={(e) => setVoucherVault(e.target.value as any)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-semibold focus:outline-none focus:border-slate-900"
                >
                  <option value="main_safe">الخزينة النقدية الرئيسية (الإدارة)</option>
                  <option value="cashier_drawer">درج نقدية الكاشير (الوردية)</option>
                  <option value="bank_account">الحساب البنكي التجاري / الفيزا</option>
                  <option value="digital_wallet">المحفظة الإلكترونية / InstaPay</option>
                </select>
              </div>

              {voucherModalType === 'transfer' && (
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    إلى خزينة / حساب (المستلم):
                  </label>
                  <select
                    value={voucherTargetVault}
                    onChange={(e) => setVoucherTargetVault(e.target.value as any)}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-semibold focus:outline-none focus:border-slate-900"
                  >
                    <option value="main_safe">الخزينة النقدية الرئيسية (الإدارة)</option>
                    <option value="bank_account">الحساب البنكي التجاري / الفيزا</option>
                    <option value="digital_wallet">المحفظة الإلكترونية / InstaPay</option>
                    <option value="cashier_drawer">درج نقدية الكاشير (تغذية فكة)</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  المبلغ (ج.م):
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={voucherAmount}
                  onChange={(e) => setVoucherAmount(Number(e.target.value))}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono tabular-nums font-bold text-sm focus:outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {voucherModalType === 'receipt'
                    ? 'مستلم من السيد / الجهة:'
                    : voucherModalType === 'payment'
                    ? 'يصرف للسيد / الجهة:'
                    : 'عنوان التحويل الداخلي:'}
                </label>
                <input
                  type="text"
                  required={voucherModalType !== 'transfer'}
                  placeholder="مثال: توريد إيراد الوردية الصباحية / دفعة إيجار"
                  value={voucherParty}
                  onChange={(e) => setVoucherParty(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  البيان والتفاصيل المحاسبية:
                </label>
                <input
                  type="text"
                  placeholder="وذلك قيمة..."
                  value={voucherDesc}
                  onChange={(e) => setVoucherDesc(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setVoucherModalType(null)}
                  className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                >
                  اعتماد وحفظ السند
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Printable Official Treasury Voucher */}
      {printableVoucher && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
          onClick={() => setPrintableVoucher(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="معاينة وطباعة السند المالي"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl text-xs space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-1">
              <div className="text-xs font-semibold text-slate-600">
                نظام حِسبة المالي — {currentBranch.name}
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {printableVoucher.type === 'receipt'
                  ? 'سند قبض نقدية / شيكات (Receipt Voucher)'
                  : printableVoucher.type === 'payment'
                  ? 'سند صرف نقدية معتمد (Payment Voucher)'
                  : 'إذن تحويل سيولة بين الخزائن (Transfer Slip)'}
              </h3>
              <div className="font-mono tabular-nums text-slate-500">
                رقم السند: {printableVoucher.voucherNumber} · التاريخ: {printableVoucher.date}
              </div>
            </div>

            <div className="bg-slate-50 rounded-lg border border-slate-200 p-4 space-y-2.5">
              <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                <span className="text-slate-600 font-semibold">المبلغ المعتمد:</span>
                <span className="font-mono tabular-nums font-bold text-lg text-slate-900">
                  {formatCurrency(printableVoucher.amount, currency, dialect)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 font-semibold">الخزينة / الحساب:</span>
                <span className="font-semibold text-slate-900">
                  {vaultLabels[printableVoucher.vaultId]?.name}
                </span>
              </div>
              {printableVoucher.targetVaultId && (
                <div className="flex justify-between">
                  <span className="text-slate-600 font-semibold">إلى حساب:</span>
                  <span className="font-semibold text-slate-900">
                    {vaultLabels[printableVoucher.targetVaultId]?.name}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-600 font-semibold">الطرف / الجهة:</span>
                <span className="font-semibold text-slate-900">{printableVoucher.partyName}</span>
              </div>
              <div className="pt-1 border-t border-slate-200">
                <span className="text-slate-600 font-semibold block mb-0.5">البيان:</span>
                <p className="text-slate-800">{printableVoucher.description}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 text-center text-[11px] text-slate-600">
              <div className="border-t border-slate-300 pt-1 font-semibold">أمين الخزينة</div>
              <div className="border-t border-slate-300 pt-1 font-semibold">المستلم</div>
              <div className="border-t border-slate-300 pt-1 font-semibold">اعتماد المدير</div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setPrintableVoucher(null)}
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
                <span>طباعة السند الرسمي</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: New Expense */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
          onClick={() => setShowAddModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تسجيل إيصال صرف مصروفات جديدة"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-xs space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Receipt className="h-4 w-4 text-slate-800" />
                <span>تسجيل إيصال صرف مصروفات جديدة</span>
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

            <form onSubmit={handleSubmitExpense} className="space-y-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  بيان المصروف:
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: شراء خامات أو صيانة دورية"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">بند الصرف:</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                  >
                    <option value="raw_materials">خامات أساسية وبضاعة</option>
                    <option value="packaging">أكياس وتغليف وعبوات</option>
                    <option value="maintenance">صيانة وإصلاحات</option>
                    <option value="rent">إيجار الفرع والمخزن</option>
                    <option value="salaries">مرتبات ويوميات وسلف</option>
                    <option value="utilities">كهرباء ومياه وإنترنت</option>
                    <option value="marketing">تسويق وإعلانات</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    المبلغ (ج.م):
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">المستلم:</label>
                  <input
                    type="text"
                    value={paidTo}
                    onChange={(e) => setPaidTo(e.target.value)}
                    placeholder="اسم الشركة أو الفني"
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    رقم الإيصال:
                  </label>
                  <input
                    type="text"
                    value={receiptNumber}
                    onChange={(e) => setReceiptNumber(e.target.value)}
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
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
                >
                  حفظ المصروف وخصمه من الخزينة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
