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
import {
  Expense,
  Currency,
  Dialect,
  Branch,
  Order,
  BusinessActivityMode,
  ShiftZReport,
} from '../types';
import { formatCurrency } from '../utils/formatters';
import { isDemoTransactionsClearedFor, isResetInProgress } from '../services/resetService';
import {
  getSectorScopedHubStorageKey,
  readEncryptedOrPlainHubState,
  readSectorScopedHubState,
  writeSectorScopedHubState,
} from '../utils/sectorHubSync';
import { calculateShiftExpectedSummary } from '../services/posService';
import {
  TreasuryVaultId,
  getExpenseVaultId,
  getLastClosedShiftTimestampMs,
  getOpenShiftDrawerExpenses,
  getOrderCardCollection,
  getOrderCashCollection,
  getOrderWalletCollection,
  isOrderCountableSale,
} from '../utils/accountingEngine';
import { addMoney, subtractMoney, sumMoney } from '../utils/money';
import { downloadCsvFile } from '../utils/csv';
import {
  PageHeader,
  Md3KpiGrid,
  Md3DataTableShell,
  StatusIndicator,
  EmptyStateView,
  ModalShell,
} from './ui/SaasPrimitives';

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
  createdAtIso?: string;
  createdBy: string;
  branch?: string;
}

interface ExpensesViewProps {
  expenses: Expense[];
  orders?: Order[];
  zReports?: ShiftZReport[];
  branches: Branch[];
  currentBranch: Branch;
  currency: Currency;
  dialect: Dialect;
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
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
  onRequireActivatedLicense?: () => boolean;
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
  zReports = [],
  branches = [],
  currentBranch,
  currency,
  dialect,
  businessType = 'restaurant_cafe',
  salonGenderMode,
  openingFloat = 1500,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
  onRequireActivatedLicense,
}) => {
  const [branchScope, setBranchScope] = useState<'current_branch' | 'all_branches'>('current_branch');
  const [activeFinanceTab, setActiveFinanceTab] = useState<'treasury' | 'expenses'>('treasury');
  const [tableDensity, setTableDensity] = useState<'standard' | 'compact'>('standard');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');

  // Inline Edit Expense Modal / Row State
  const [editingExp, setEditingExp] = useState<Expense | null>(null);
  const [editExpTitle, setEditExpTitle] = useState<string>('');
  const [editExpAmount, setEditExpAmount] = useState<string>('');
  const [editExpReason, setEditExpReason] = useState<string>('تصحيح مبلغ المصروف بواسطة الإدارة');

  // Treasury Vouchers State (Sector-scoped & persisted in localStorage)
  const [vouchers, setVouchers] = useState<TreasuryVoucher[]>(() => {
    const saved = readSectorScopedHubState<TreasuryVoucher[] | null>(
      'hisba_treasury_vouchers_v1',
      businessType,
      null,
      salonGenderMode
    );
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(businessType, salonGenderMode)) return [];
    return INITIAL_TREASURY_VOUCHERS;
  });

  React.useEffect(() => {
    const saved = readSectorScopedHubState<TreasuryVoucher[] | null>(
      'hisba_treasury_vouchers_v1',
      businessType,
      null,
      salonGenderMode
    );
    if (Array.isArray(saved)) {
      setVouchers(saved);
    } else {
      setVouchers(
        isDemoTransactionsClearedFor(businessType, salonGenderMode)
          ? []
          : INITIAL_TREASURY_VOUCHERS
      );
    }
  }, [businessType, salonGenderMode]);

  const saveVouchers = (updated: TreasuryVoucher[]) => {
    setVouchers(updated);
    if (isResetInProgress()) return;
    writeSectorScopedHubState(
      'hisba_treasury_vouchers_v1',
      businessType,
      updated,
      salonGenderMode
    );
  };

  React.useEffect(() => {
    const vouchersKey = getSectorScopedHubStorageKey(
      'hisba_treasury_vouchers_v1',
      businessType,
      salonGenderMode
    );
    const onHubsUpdated = () => {
      const nextVouchers = readEncryptedOrPlainHubState<TreasuryVoucher[] | null>(
        vouchersKey,
        null
      );
      if (Array.isArray(nextVouchers)) setVouchers(nextVouchers);
    };
    window.addEventListener('hesba-hubs-updated', onHubsUpdated);
    return () => window.removeEventListener('hesba-hubs-updated', onHubsUpdated);
  }, [businessType, salonGenderMode]);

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
  const [category, setCategory] = useState<string>('raw_materials');
  const [expenseVaultId, setExpenseVaultId] = useState<TreasuryVaultId>('main_safe');
  const [amount, setAmount] = useState<number>(1000);
  const [paidTo, setPaidTo] = useState('');
  const [receiptNumber, setReceiptNumber] = useState(
    `EXP-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [approvedBy] = useState('إدارة الفرع والمالك');

  // Audit M-09: unbranched records were counted for every branch. They now only count for the
  // selected branch when the store really has a single branch.
  const hasSingleBranch = branches.length <= 1;
  const scopedExpenses = React.useMemo(
    () =>
      branchScope === 'all_branches'
        ? expenses
        : expenses.filter(
            (e) => e.branch === currentBranch.name || (!e.branch && hasSingleBranch)
          ),
    [expenses, branchScope, currentBranch.name, hasSingleBranch]
  );
  const scopedOrders = React.useMemo(
    () =>
      branchScope === 'all_branches'
        ? orders
        : orders.filter(
            (o) => o.branch === currentBranch.name || (!o.branch && hasSingleBranch)
          ),
    [orders, branchScope, currentBranch.name, hasSingleBranch]
  );
  const scopedZReports = React.useMemo(
    () =>
      branchScope === 'all_branches'
        ? zReports
        : zReports.filter(
            (z) => z.branch === currentBranch.name || (!z.branch && hasSingleBranch)
          ),
    [zReports, branchScope, currentBranch.name, hasSingleBranch]
  );
  const scopedVouchers = React.useMemo(
    () =>
      branchScope === 'all_branches'
        ? vouchers
        : vouchers.filter(
            (v) => v.branch === currentBranch.name || (!v.branch && hasSingleBranch)
          ),
    [vouchers, branchScope, currentBranch.name, hasSingleBranch]
  );

  const totalExpenseAmount = sumMoney(scopedExpenses.map((e) => e.amount || 0));

  // Live Vault Balance Calculations:
  // 1) Cashier Drawer = strictly scoped to current open shift + open-shift drawer vouchers
  const activeScopeBranchFilter = branchScope === 'all_branches' ? '' : currentBranch.name;
  const lastClosedShiftMs = getLastClosedShiftTimestampMs(
    scopedZReports,
    activeScopeBranchFilter
  );
  const openShiftDrawerExpenses = getOpenShiftDrawerExpenses(
    scopedExpenses,
    scopedZReports,
    activeScopeBranchFilter
  );
  const openShiftDrawerExpensesSum = sumMoney(openShiftDrawerExpenses.map((e) => e.amount || 0));
  const openShiftSummary = calculateShiftExpectedSummary({
    orders: scopedOrders,
    zReports: scopedZReports,
    branchName: activeScopeBranchFilter,
    openingFloat,
    totalExpensesAndPayouts: openShiftDrawerExpensesSum,
  });

  // 2) Cash, Bank & Digital Wallet = strictly excluding external delivery aggregators, refunded invoices & refund credit notes
  const validVaultOrders = scopedOrders.filter(isOrderCountableSale);
  const posCashSales = sumMoney(validVaultOrders.map((o) => getOrderCashCollection(o)));
  const posCardSales = sumMoney(validVaultOrders.map((o) => getOrderCardCollection(o)));
  const posWalletSales = sumMoney(validVaultOrders.map((o) => getOrderWalletCollection(o)));

  const calcVaultNetVouchersFromList = (
    vId: TreasuryVoucher['vaultId'],
    list: readonly TreasuryVoucher[]
  ) => {
    return list.reduce((acc, v) => {
      if (v.type === 'receipt' && v.vaultId === vId) return addMoney(acc, v.amount);
      if (v.type === 'payment' && v.vaultId === vId) return subtractMoney(acc, v.amount);
      if (v.type === 'transfer') {
        if (v.vaultId === vId) return subtractMoney(acc, v.amount);
        if (v.targetVaultId === vId) return addMoney(acc, v.amount);
      }
      return acc;
    }, 0);
  };
  const calcVaultNetVouchers = (vId: TreasuryVoucher['vaultId']) =>
    calcVaultNetVouchersFromList(vId, scopedVouchers);

  const openShiftDrawerVouchers = scopedVouchers.filter((v) => {
    if (v.vaultId !== 'cashier_drawer' && v.targetVaultId !== 'cashier_drawer') return false;
    if (lastClosedShiftMs <= 0) return true;
    if (v.createdAtIso) {
      const isoTs = Date.parse(v.createdAtIso);
      if (Number.isFinite(isoTs)) return isoTs > lastClosedShiftMs;
    }
    const match = /^tv-(?:[a-z]+-)?(\d{10,})/i.exec(String(v.id || ''));
    if (match) {
      return Number(match[1]) > lastClosedShiftMs;
    }
    return false;
  });

  // Legacy closed Z-reports that predate automatic tv-z-* treasury receipt vouchers still transfer net shift cash to main safe
  const legacyClosedShiftsCash = sumMoney(
    scopedZReports
      .filter((z) => !scopedVouchers.some((v) => v.id === `tv-z-${z.id}`))
      .map((z) => Math.max(0, subtractMoney(z.actualCashCounted || 0, z.openingCash || 0)))
  );

  const safeExpensesAmount = sumMoney(
    scopedExpenses
      .filter((e) => getExpenseVaultId(e) === 'main_safe')
      .map((e) => e.amount || 0)
  );
  const bankExpensesAmount = sumMoney(
    scopedExpenses
      .filter((e) => getExpenseVaultId(e) === 'bank_account')
      .map((e) => e.amount || 0)
  );
  const walletExpensesAmount = sumMoney(
    scopedExpenses
      .filter((e) => getExpenseVaultId(e) === 'digital_wallet')
      .map((e) => e.amount || 0)
  );

  const cashierDrawerBalance = addMoney(
    openShiftSummary.expectedCashInDrawer,
    calcVaultNetVouchersFromList('cashier_drawer', openShiftDrawerVouchers)
  );
  const mainSafeBalance = subtractMoney(
    addMoney(legacyClosedShiftsCash, calcVaultNetVouchers('main_safe')),
    safeExpensesAmount
  );
  const bankAccountBalance = subtractMoney(
    addMoney(posCardSales, calcVaultNetVouchers('bank_account')),
    bankExpensesAmount
  );
  const digitalWalletBalance = subtractMoney(
    addMoney(posWalletSales, calcVaultNetVouchers('digital_wallet')),
    walletExpensesAmount
  );

  const totalCompanyLiquidity = sumMoney([
    cashierDrawerBalance,
    mainSafeBalance,
    bankAccountBalance,
    digitalWalletBalance,
  ]);

  const vaultLabels: Record<TreasuryVoucher['vaultId'], { name: string; sub: string; icon: any; color: string }> = {
    cashier_drawer: {
      name: 'درج نقدية الكاشير (الوردية)',
      sub: 'عهدة الفكة + مبيعات الكاش المباشرة',
      icon: Wallet,
      color: 'text-[var(--hesba-warn)] bg-[var(--md-sys-color-secondary-container)] border-[var(--md-sys-color-secondary-container)]',
    },
    main_safe: {
      name: 'الخزينة النقدية الرئيسية (الإدارة)',
      sub: 'خزنة المحل الرئيسية بعد خصم المصروفات',
      icon: ShieldCheck,
      color: 'text-[var(--md-sys-color-on-primary-container)] bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary-container)]',
    },
    bank_account: {
      name: 'الحساب البنكي وماكينات الفيزا',
      sub: 'حساب البنك التجاري + فيزا نقاط البيع',
      icon: Landmark,
      color: 'text-[var(--md-sys-color-on-secondary-container)] bg-[var(--md-sys-color-secondary-container)] border-[var(--md-sys-color-secondary-container)]',
    },
    digital_wallet: {
      name: 'المحافظ الإلكترونية و InstaPay',
      sub: 'فودافون كاش + إنستا باي التجاري',
      icon: Smartphone,
      color: 'text-[var(--md-sys-color-on-secondary-container)] bg-[var(--md-sys-color-secondary-container)] border-[var(--md-sys-color-secondary-container)]',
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

  const filteredExpenses = scopedExpenses.filter((e) =>
    selectedCategoryFilter === 'all'
      ? true
      : normalizeExpenseCategory(e.category) === selectedCategoryFilter
  );

  const handleExportFinanceCsv = () => {
    const todayIso = new Date().toISOString().split('T')[0];
    if (activeFinanceTab === 'treasury') {
      const headers = ['رقم السند', 'نوع الحركة', 'الخزينة', 'الجهة / الطرف', 'البيان', 'المبلغ', 'التاريخ'];
      const rows = scopedVouchers.map((v) => {
        const typeAr =
          v.type === 'receipt'
            ? 'سند قبض'
            : v.type === 'payment'
            ? 'سند صرف'
            : 'تحويل داخلي';
        const vaultAr = vaultLabels[v.vaultId]?.name || v.vaultId;
        return [v.voucherNumber, typeAr, vaultAr, v.partyName, v.description, v.amount, v.date];
      });
      downloadCsvFile(`hesba_${activeFinanceTab}_${todayIso}.csv`, headers, rows);
    } else {
      const headers = ['رقم السند', 'بيان المصروف', 'البند', 'المبلغ', 'المستلم', 'الاعتماد', 'التاريخ'];
      const rows = scopedExpenses.map((ex) => {
        const catAr =
          categoryLabels[normalizeExpenseCategory(ex.category)]?.label || ex.category;
        return [
          ex.receiptNumber,
          ex.title,
          catAr,
          ex.amount,
          ex.paidTo,
          ex.approvedBy,
          ex.date,
        ];
      });
      downloadCsvFile(`hesba_${activeFinanceTab}_${todayIso}.csv`, headers, rows);
    }
  };

  const handleSubmitExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || amount <= 0) return;
    const now = new Date();
    const paymentMethodByVault: Record<TreasuryVaultId, string> = {
      cashier_drawer: 'كاش من الدرج',
      main_safe: 'الخزينة الرئيسية',
      bank_account: 'تحويل بنكي / فيزا',
      digital_wallet: 'محفظة إلكترونية / إنستا باي',
    };
    const newExp: Expense = {
      id: expenseVaultId === 'cashier_drawer' ? `exp-drawer-${Date.now()}` : `exp-${Date.now()}`,
      title,
      category,
      amount: Number(amount),
      date: now.toISOString().split('T')[0],
      createdAtIso: now.toISOString(),
      branch: currentBranch.name,
      paidTo: paidTo || 'جهة الخدمة',
      paymentMethod: paymentMethodByVault[expenseVaultId],
      vaultId: expenseVaultId,
      receiptNumber,
      approvedBy,
    };
    onAddExpense(newExp);
    setShowAddModal(false);
    setTitle('');
    setPaidTo('');
    setExpenseVaultId('main_safe');
    setReceiptNumber(`EXP-${Math.floor(1000 + Math.random() * 9000)}`);
  };

  const handleCreateVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    if (onRequireActivatedLicense && !onRequireActivatedLicense()) return;
    if (!voucherModalType || voucherAmount <= 0) return;

    const prefix =
      voucherModalType === 'receipt'
        ? 'RV'
        : voucherModalType === 'payment'
        ? 'PV'
        : 'TRF';

    const now = new Date();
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
        now.toLocaleDateString('ar-EG') +
        ' · ' +
        now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      createdAtIso: now.toISOString(),
      createdBy: 'المدير العام (الإدارة)',
      branch: currentBranch.name,
    };

    saveVouchers([newVoucher, ...vouchers]);
    setVoucherModalType(null);
    setVoucherParty('');
    setVoucherDesc('');
    setPrintableVoucher(newVoucher);
  };

  return (
    <div className="space-y-5">
      {/* Top Executive PageHeader & Switcher */}
      <PageHeader
        title="الخزينة المركزية والبنوك والمصروفات"
        subtitle={`مراقبة السيولة الحية عبر الدرج، الخزينة الرئيسية، البنوك والمحافظ · ${
          branchScope === 'all_branches' ? `كل الفروع (${branches.length || 1})` : currentBranch.name
        }`}
        icon={<Landmark className="h-5 w-5" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {branches.length > 1 && (
              <select
                value={branchScope}
                onChange={(e) => setBranchScope(e.target.value as 'current_branch' | 'all_branches')}
                className="h-9 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none"
              >
                <option value="current_branch">الفرع الحالي ({currentBranch.name})</option>
                <option value="all_branches">كل الفروع ({branches.length})</option>
              </select>
            )}
            <button
              type="button"
              onClick={() => {
                setVoucherModalType('receipt');
                setVoucherVault('main_safe');
              }}
              className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] px-4 py-2 text-xs font-bold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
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
              className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error)]/40 border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 px-4 py-2 text-xs font-semibold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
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
              className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] px-4 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="h-4 w-4" />
              <span>تحويل بين الخزنة والبنك</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 px-4 py-2 text-xs font-bold text-[var(--md-sys-color-on-primary)] whitespace-nowrap shrink-0 transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>تسجيل مصروف تشغيلي</span>
            </button>

            <button
              type="button"
              onClick={handleExportFinanceCsv}
              className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] px-4 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
              <span>تصدير Excel</span>
            </button>
          </div>
        }
      />

      <div className="md3-segmented overflow-x-auto no-scrollbar max-w-full">
        <button
          type="button"
          onClick={() => setActiveFinanceTab('treasury')}
          className={activeFinanceTab === 'treasury' ? 'is-active' : ''}
        >
          <Landmark className="h-4 w-4" />
          <span>الخزينة المركزية والبنوك وسندات القبض والصرف</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveFinanceTab('expenses')}
          className={activeFinanceTab === 'expenses' ? 'is-active' : ''}
        >
          <Receipt className="h-4 w-4" />
          <span className="tabular-nums">سجل المصروفات التشغيلية ({scopedExpenses.length})</span>
        </button>
      </div>

      {/* =====================================================================
          TAB 1: CENTRAL TREASURY, BANKS & E-WALLETS
      ===================================================================== */}
      {activeFinanceTab === 'treasury' && (
        <div className="space-y-5">
          {/* MD3 Liquidity Summary Card */}
          <div className="rounded-2xl border border-[#2B2F34] bg-[#131518] dark:bg-[#111417] text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-semibold text-slate-300 block">
                إجمالي السيولة النقدية والبنكية المتاحة الآن في المؤسسة ·{' '}
                {branchScope === 'all_branches' ? `كل الفروع (${branches.length || 1})` : currentBranch.name}
              </span>
              <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[var(--md-sys-color-on-primary-container)] mt-1">
                {formatCurrency(totalCompanyLiquidity, currency, dialect)}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                يتم التحديث تلقائياً مع كل فاتورة كاشير، تحصيل عملاء، مصروفات، أو سندات خزينة
              </p>
            </div>

            <div className="flex items-center gap-5 text-xs bg-[#1B1E22] border border-white/10 rounded-2xl px-4 py-3 shrink-0">
              <div>
                <span className="block text-[11px] font-medium text-slate-400">مبيعات الكاشير (نقدي)</span>
                <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-primary-container)] text-sm">
                  +{formatCurrency(posCashSales, currency, dialect)}
                </span>
              </div>
              <span className="text-white/15" aria-hidden="true">|</span>
              <div>
                <span className="block text-[11px] font-medium text-slate-400">إجمالي المصروفات المخصومة</span>
                <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-error-container)] text-sm">
                  -{formatCurrency(totalExpenseAmount, currency, dialect)}
                </span>
              </div>
            </div>
          </div>

          {/* 4 Live Financial Vault Cells (M3 KPI Strip) */}
          <Md3KpiGrid columnsClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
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
                  className="bg-[var(--md-sys-color-surface-container-lowest)] p-4 flex flex-col justify-between gap-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">{cfg.name}</h3>
                      <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">{cfg.sub}</p>
                    </div>
                    <div className={`h-9 w-9 rounded-2xl border flex items-center justify-center shrink-0 ${cfg.color}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]">
                    <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                      {formatCurrency(vault.balance, currency, dialect)}
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium font-mono tabular-nums mt-1">
                      {vault.meta}
                    </div>
                  </div>
                </div>
              );
            })}
          </Md3KpiGrid>

          {/* Unified Treasury Vouchers Ledger */}
          <Md3DataTableShell
            title="دفتر سندات القبض والصرف والتحويلات المالية"
            meta={`${scopedVouchers.length} سند`}
            density={tableDensity}
            onToggleDensity={() =>
              setTableDensity((d) => (d === 'standard' ? 'compact' : 'standard'))
            }
          >
            {scopedVouchers.length === 0 ? (
              <div className="p-4">
                <EmptyStateView
                  icon={<FileText className="h-5 w-5" />}
                  title="لا توجد سندات خزينة مسجلة"
                  description="ابدأ بإصدار سند قبض أو صرف نقدية أو تحويل سيولة بين الخزينة والبنك."
                />
              </div>
            ) : (
              <table
                className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}
              >
                <thead>
                  <tr>
                    <th>رقم السند</th>
                    <th>نوع الحركة</th>
                    <th>الخزينة / الحساب</th>
                    <th>الجهة / البيان</th>
                    <th>المبلغ</th>
                    <th>التاريخ والوقت</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedVouchers.map((v) => {
                    const sourceName = vaultLabels[v.vaultId]?.name || v.vaultId;
                    const targetName = v.targetVaultId ? vaultLabels[v.targetVaultId]?.name : '';
                    return (
                      <tr key={v.id}>
                        <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                          {v.voucherNumber}
                        </td>
                        <td>
                          {v.type === 'receipt' && (
                            <StatusIndicator label="سند قبض / إيداع" tone="success" />
                          )}
                          {v.type === 'payment' && (
                            <StatusIndicator label="سند صرف / سحب" tone="danger" />
                          )}
                          {v.type === 'transfer' && (
                            <StatusIndicator label="تحويل سيولة داخلي" tone="info" />
                          )}
                        </td>
                        <td className="text-[var(--md-sys-color-on-surface-variant)] font-medium">
                          {v.type === 'transfer'
                            ? `من: ${sourceName} ← إلى: ${targetName}`
                            : sourceName}
                        </td>
                        <td>
                          <div className="font-semibold text-[var(--md-sys-color-on-surface)]">{v.partyName}</div>
                          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">{v.description}</div>
                        </td>
                        <td
                          className={`font-mono tabular-nums font-bold text-sm ${
                            v.type === 'receipt'
                              ? 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'
                              : v.type === 'payment'
                              ? 'text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]'
                              : 'text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)]'
                          }`}
                        >
                          {v.type === 'receipt' ? '+' : v.type === 'payment' ? '-' : ''}
                          {formatCurrency(v.amount, currency, dialect)}
                        </td>
                        <td className="font-mono tabular-nums text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                          {v.date}
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => setPrintableVoucher(v)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-semibold text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>طباعة السند</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Md3DataTableShell>
        </div>
      )}

      {/* =====================================================================
          TAB 2: OPERATIONAL EXPENSES LEDGER
      ===================================================================== */}
      {activeFinanceTab === 'expenses' && (
        <div className="space-y-5">
          {/* Category breakdown visual */}
          <div className="md3-card p-4">
            <h3 className="text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-3">
              تصفية المصروفات حسب البند:
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {Object.entries(categoryLabels).map(([key, cfg]) => {
                const catSum = scopedExpenses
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
                    className={`text-right p-3 rounded-2xl border transition-colors cursor-pointer flex flex-col justify-between ${
                      active
                        ? 'border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                        : 'border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]'
                    }`}
                  >
                    <div className={`flex items-start gap-1.5 text-[11px] mb-1.5 ${active ? 'opacity-90' : 'text-[var(--md-sys-color-on-surface-variant)]'}`}>
                      <Icon className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span className="font-semibold leading-snug">{cfg.label}</span>
                    </div>
                    <div className={`font-bold text-xs font-mono tabular-nums ${active ? '' : 'text-[var(--md-sys-color-on-surface)]'}`}>
                      {formatCurrency(catSum, currency, dialect)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Expenses Table */}
          <Md3DataTableShell
            title="سجل المصروفات التشغيلية"
            meta={`${filteredExpenses.length} مصروف`}
            density={tableDensity}
            onToggleDensity={() =>
              setTableDensity((d) => (d === 'standard' ? 'compact' : 'standard'))
            }
          >
            {filteredExpenses.length === 0 ? (
              <div className="p-4">
                <EmptyStateView
                  icon={<Receipt className="h-5 w-5" />}
                  title="لا توجد مصروفات مسجلة في هذا التصنيف"
                  description="يمكنك تسجيل مصروف تشغيلي جديد من زر تسجيل مصروف تشغيلي بالأعلى."
                />
              </div>
            ) : (
              <table
                className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}
              >
                <thead>
                  <tr>
                    <th>بيان المصروف</th>
                    <th>نوع البند</th>
                    <th>المبلغ المدفوع</th>
                    <th>المستلم</th>
                    <th>رقم السند</th>
                    <th>اعتماد الإدارة</th>
                    <th>التاريخ</th>
                    <th className="text-center">تصحيح / إلغاء</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExpenses.map((exp) => {
                    const cfg = categoryLabels[normalizeExpenseCategory(exp.category)] || {
                      label: exp.category,
                    };
                    const isFromDrawer =
                      exp.paymentMethod === 'كاش من الدرج' ||
                      exp.id.startsWith('exp-drawer-') ||
                      exp.id.startsWith('exp-close-');
                    return (
                      <tr key={exp.id}>
                        <td className="font-semibold text-[var(--md-sys-color-on-surface)] max-w-xs">
                          <div>{exp.title}</div>
                          {isFromDrawer && (
                            <div className="mt-1">
                              <StatusIndicator
                                label="مخصوم من درج الكاشير"
                                tone="success"
                                icon={<Wallet className="h-3 w-3" />}
                              />
                            </div>
                          )}
                          {exp.isEdited && exp.originalAmount !== undefined && (
                            <div className="mt-1 px-2 py-0.5 rounded-lg bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/30 border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)] text-[10px] font-semibold">
                              تم تصحيح المبلغ (كان <span className="font-mono tabular-nums">{exp.originalAmount}</span> ج.م ← أصبح <span className="font-mono tabular-nums">{exp.amount}</span> ج.م)
                              {exp.editReason ? ` · السبب: ${exp.editReason}` : ''}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                            {cfg.label}
                          </span>
                        </td>
                        <td className="font-bold font-mono tabular-nums text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">
                          -{formatCurrency(exp.amount, currency, dialect)}
                        </td>
                        <td className="text-[var(--md-sys-color-on-surface)]">{exp.paidTo || '—'}</td>
                        <td className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)] text-[11px]">
                          {exp.receiptNumber || '—'}
                        </td>
                        <td>
                          <StatusIndicator
                            label={exp.approvedBy}
                            tone="success"
                            icon={<CheckCircle className="h-3 w-3" />}
                          />
                        </td>
                        <td className="text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums text-[11px]">
                          {exp.date}
                        </td>
                        <td className="text-center">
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
                                className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-semibold text-[11px] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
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
                                className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 font-semibold text-[11px] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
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
                  })}
                </tbody>
              </table>
            )}
          </Md3DataTableShell>

          {/* Modal: Edit / Correct Expense Amount */}
          <ModalShell
            isOpen={Boolean(editingExp && onEditExpense)}
            onClose={() => setEditingExp(null)}
            title="تصحيح مبلغ أو بيان مصروف مسجل"
            subtitle="تحديث القيمة المحاسبية ينعكس تلقائياً على رصيد الخزينة والأرباح"
            icon={<Edit3 className="h-4 w-4" />}
            maxWidthClass="max-w-md"
          >
            {editingExp && onEditExpense && (
              <div className="space-y-4 text-xs">
                <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/30 border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)] font-medium text-[11px]">
                  المبلغ المسجل حالياً:{' '}
                  <strong className="font-mono tabular-nums font-bold">{editingExp.amount} ج.م</strong> — أي تعديل سيُحدث الخزينة ورصيد درج الكاشير وتقارير الأرباح آلياً.
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1.5">
                      المبلغ الصحيح بعد التعديل (ج.م):
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={editExpAmount}
                      onChange={(e) => setEditExpAmount(e.target.value)}
                      className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums font-bold text-sm focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1.5">
                      بيان المصروف:
                    </label>
                    <input
                      type="text"
                      value={editExpTitle}
                      onChange={(e) => setEditExpTitle(e.target.value)}
                      className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] font-medium focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1.5">
                      سبب التصحيح:
                    </label>
                    <input
                      type="text"
                      value={editExpReason}
                      onChange={(e) => setEditExpReason(e.target.value)}
                      className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] font-medium focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
                    <button
                      type="button"
                      onClick={() => setEditingExp(null)}
                      className="h-10 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold cursor-pointer"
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
                      className="h-10 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold cursor-pointer"
                    >
                      حفظ التصحيح وتحديث الرصيد
                    </button>
                  </div>
                </div>
              </div>
            )}
          </ModalShell>
        </div>
      )}

      {/* Modal: Create Treasury Voucher (Receipt / Payment / Internal Transfer) */}
      <ModalShell
        isOpen={Boolean(voucherModalType)}
        onClose={() => setVoucherModalType(null)}
        title={
          voucherModalType === 'receipt'
            ? 'إصدار سند قبض نقدية / إيداع خزينة (RV)'
            : voucherModalType === 'payment'
            ? 'إصدار سند صرف نقدية / مسحوبات (PV)'
            : 'تحويل سيولة بين الخزائن والبنوك (TRF)'
        }
        subtitle="تقييد حركة السيولة مباشرة في دفتر الخزينة المركزية والبنوك"
        icon={<Landmark className="h-4 w-4" />}
        maxWidthClass="max-w-md"
      >
        {voucherModalType && (
          <form onSubmit={handleCreateVoucher} className="space-y-3 text-xs">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1.5">
                {voucherModalType === 'transfer'
                  ? 'التحويل من خزينة / حساب:'
                  : 'الخزينة أو الحساب المالي:'}
              </label>
              <select
                value={voucherVault}
                onChange={(e) => setVoucherVault(e.target.value as any)}
                className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                <option value="main_safe">الخزينة النقدية الرئيسية (الإدارة)</option>
                <option value="cashier_drawer">درج نقدية الكاشير (الوردية)</option>
                <option value="bank_account">الحساب البنكي التجاري / الفيزا</option>
                <option value="digital_wallet">المحفظة الإلكترونية / InstaPay</option>
              </select>
            </div>

            {voucherModalType === 'transfer' && (
              <div>
                <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1.5">
                  إلى خزينة / حساب (المستلم):
                </label>
                <select
                  value={voucherTargetVault}
                  onChange={(e) => setVoucherTargetVault(e.target.value as any)}
                  className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                >
                  <option value="main_safe">الخزينة النقدية الرئيسية (الإدارة)</option>
                  <option value="bank_account">الحساب البنكي التجاري / الفيزا</option>
                  <option value="digital_wallet">المحفظة الإلكترونية / InstaPay</option>
                  <option value="cashier_drawer">درج نقدية الكاشير (تغذية فكة)</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1.5">
                المبلغ (ج.م):
              </label>
              <input
                type="number"
                required
                min="1"
                step="any"
                value={voucherAmount}
                onChange={(e) => setVoucherAmount(Number(e.target.value))}
                className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums font-bold text-sm focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1.5">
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
                className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1.5">
                البيان والتفاصيل المحاسبية:
              </label>
              <input
                type="text"
                placeholder="وذلك قيمة..."
                value={voucherDesc}
                onChange={(e) => setVoucherDesc(e.target.value)}
                className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVoucherModalType(null)}
                className="h-10 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="h-10 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold cursor-pointer"
              >
                اعتماد وحفظ السند
              </button>
            </div>
          </form>
        )}
      </ModalShell>

      {/* Modal: Printable Official Treasury Voucher */}
      <ModalShell
        isOpen={Boolean(printableVoucher)}
        onClose={() => setPrintableVoucher(null)}
        title={
          printableVoucher?.type === 'receipt'
            ? 'سند قبض نقدية / شيكات (Receipt Voucher)'
            : printableVoucher?.type === 'payment'
            ? 'سند صرف نقدية معتمد (Payment Voucher)'
            : 'إذن تحويل سيولة بين الخزائن (Transfer Slip)'
        }
        subtitle={
          printableVoucher
            ? `${currentBranch.name} · رقم السند: ${printableVoucher.voucherNumber}`
            : ''
        }
        icon={<Printer className="h-4 w-4" />}
        maxWidthClass="max-w-md"
      >
        {printableVoucher && (
          <div className="space-y-4 text-xs">
            <div className="text-center border-b border-dashed border-[var(--md-sys-color-outline-variant)] pb-3 space-y-1">
              <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                نظام حِسبة المالي — {currentBranch.name}
              </div>
              <div className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                رقم السند: {printableVoucher.voucherNumber} · التاريخ: {printableVoucher.date}
              </div>
            </div>

            <div className="bg-[var(--md-sys-color-surface-container-low)] rounded-2xl border border-[var(--md-sys-color-outline-variant)] p-4 space-y-2.5">
              <div className="flex justify-between items-center border-b border-[var(--md-sys-color-outline-variant)] pb-2">
                <span className="text-[var(--md-sys-color-on-surface-variant)] font-semibold">المبلغ المعتمد:</span>
                <span className="font-mono tabular-nums font-bold text-lg text-[var(--md-sys-color-on-surface)]">
                  {formatCurrency(printableVoucher.amount, currency, dialect)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--md-sys-color-on-surface-variant)] font-semibold">الخزينة / الحساب:</span>
                <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                  {vaultLabels[printableVoucher.vaultId]?.name}
                </span>
              </div>
              {printableVoucher.targetVaultId && (
                <div className="flex justify-between">
                  <span className="text-[var(--md-sys-color-on-surface-variant)] font-semibold">إلى حساب:</span>
                  <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                    {vaultLabels[printableVoucher.targetVaultId]?.name}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[var(--md-sys-color-on-surface-variant)] font-semibold">الطرف / الجهة:</span>
                <span className="font-semibold text-[var(--md-sys-color-on-surface)]">{printableVoucher.partyName}</span>
              </div>
              <div className="pt-1 border-t border-[var(--md-sys-color-outline-variant)]">
                <span className="text-[var(--md-sys-color-on-surface-variant)] font-semibold block mb-0.5">البيان:</span>
                <p className="text-[var(--md-sys-color-on-surface)]">{printableVoucher.description}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 text-center text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
              <div className="border-t border-[var(--md-sys-color-outline-variant)] pt-1 font-semibold">أمين الخزينة</div>
              <div className="border-t border-[var(--md-sys-color-outline-variant)] pt-1 font-semibold">المستلم</div>
              <div className="border-t border-[var(--md-sys-color-outline-variant)] pt-1 font-semibold">اعتماد المدير</div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--md-sys-color-outline-variant)]">
              <button
                type="button"
                onClick={() => setPrintableVoucher(null)}
                className="h-10 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="h-10 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة السند الرسمي</span>
              </button>
            </div>
          </div>
        )}
      </ModalShell>

      {/* Modal: New Expense */}
      <ModalShell
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="تسجيل إيصال صرف مصروفات جديدة"
        subtitle="إثبات المصروف التشغيلي وخصمه فوراً من رصيد الخزينة"
        icon={<Receipt className="h-4 w-4" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSubmitExpense} className="space-y-3 text-xs">
          <div>
            <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1.5">
              بيان المصروف:
            </label>
            <input
              type="text"
              required
              placeholder="مثال: شراء خامات أو صيانة دورية"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1.5">بند الصرف:</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
              <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1.5">
                المبلغ (ج.م):
              </label>
              <input
                type="number"
                required
                min="1"
                step="any"
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1.5">
              خزينة / مصدر الصرف:
            </label>
            <select
              value={expenseVaultId}
              onChange={(e) => setExpenseVaultId(e.target.value as TreasuryVaultId)}
              className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            >
              <option value="main_safe">الخزينة النقدية الرئيسية (الإدارة)</option>
              <option value="cashier_drawer">درج نقدية الكاشير (الوردية الحالية)</option>
              <option value="bank_account">الحساب البنكي التجاري / شيكات</option>
              <option value="digital_wallet">المحافظ الإلكترونية و InstaPay</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1.5">المستلم:</label>
              <input
                type="text"
                value={paidTo}
                onChange={(e) => setPaidTo(e.target.value)}
                placeholder="اسم الشركة أو الفني"
                className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1.5">
                رقم الإيصال:
              </label>
              <input
                type="text"
                value={receiptNumber}
                onChange={(e) => setReceiptNumber(e.target.value)}
                className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="h-10 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold cursor-pointer"
            >
              حفظ المصروف وخصمه من الخزينة
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
};
