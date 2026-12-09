import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Scale,
  Landmark,
  FileSpreadsheet,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Search,
  ChevronLeft,
  Layers,
  ListChecks,
} from 'lucide-react';
import {
  Branch,
  BusinessActivityMode,
  Currency,
  Dialect,
  Expense,
  Order,
  Product,
  ShiftZReport,
} from '../types';
import {
  buildGeneralLedgerSnapshot,
  ExternalAccountingInputs,
  getAccountLedgerEntries,
  JournalEntry,
} from '../utils/generalLedgerEngine';
import {
  readSectorScopedHubState,
  writeSectorScopedHubState,
} from '../utils/sectorHubSync';
import { resolveSalonGenderFromStorage } from '../services/resetService';
import { formatCurrency } from '../utils/formatters';
import { downloadCsvFile } from '../utils/csv';
import { roundMoney } from '../utils/money';
import {
  EmptyStateView,
  Md3DataTableShell,
  Md3KpiGrid,
  MetricCell,
  ModalShell,
  StatusIndicator,
} from './ui/SaasPrimitives';

export type GlSubView = 'journal' | 'trial_balance' | 'balance_sheet' | 'coa' | 'account_ledger';

interface GeneralLedgerViewProps {
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
  orders: Order[];
  expenses: Expense[];
  products: Product[];
  zReports?: ShiftZReport[];
  activeBranch?: Branch;
  branches?: Branch[];
  currency: Currency;
  dialect: Dialect;
  initialSubView?: GlSubView;
}

const SOURCE_LABELS: Record<JournalEntry['sourceType'], string> = {
  opening_inventory: 'قيد افتتاحي',
  pos_invoice: 'فاتورة مبيعات',
  refund_credit_note: 'مرتجع / إشعار دائن',
  operating_expense: 'مصروف تشغيلي',
  supplier_grn: 'توريد مشتريات GRN',
  supplier_payment: 'سداد مورد',
  wholesale_collection: 'تحصيل عميل آجل/جملة',
  wastage_voucher: 'إذن هالك مخزني',
  z_report_shift: 'تقفيل وردية Z-Report',
  customer_deposit: 'عربون عميل (التزام)',
  deferred_revenue: 'إيراد اشتراك مؤجل',
  service_commission: 'عمولة مختص مستحقة',
  manual_journal: 'قيد تسوية يدوي',
};

const CATEGORY_LABELS: Record<string, string> = {
  asset: 'الأصول (1000)',
  liability: 'الالتزامات (2000)',
  equity: 'حقوق الملكية (3000)',
  revenue: 'الإيرادات (4000)',
  cogs: 'تكلفة المبيعات (5000)',
  expense: 'المصروفات (6000)',
};

export const GeneralLedgerView: React.FC<GeneralLedgerViewProps> = ({
  businessType = 'restaurant_cafe',
  salonGenderMode,
  orders,
  expenses,
  products,
  zReports = [],
  activeBranch,
  branches = [],
  currency,
  dialect,
  initialSubView = 'journal',
}) => {
  const resolvedGender = salonGenderMode || resolveSalonGenderFromStorage();
  const [subView, setSubView] = useState<GlSubView>(initialSubView);
  const [branchFilter, setBranchFilter] = useState<'all' | string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAccountCode, setSelectedAccountCode] = useState<string>('1100');
  const [density, setDensity] = useState<'standard' | 'compact'>('standard');
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);

  // Sync subView when parent tab changes between GL/Trial Balance/Balance Sheet
  React.useEffect(() => {
    setSubView(initialSubView);
  }, [initialSubView]);

  const [manualEntries, setManualEntries] = useState<JournalEntry[]>(() => {
    const saved = readSectorScopedHubState<JournalEntry[]>(
      'hisba_manual_journals_v1',
      businessType,
      [],
      resolvedGender
    );
    return Array.isArray(saved) ? saved : [];
  });

  // Manual journal entry modal state
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualDesc, setManualDesc] = useState('');
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [manualDebitAcct, setManualDebitAcct] = useState('6900');
  const [manualCreditAcct, setManualCreditAcct] = useState('1110');
  const [manualAmount, setManualAmount] = useState('');
  const [manualError, setManualError] = useState('');

  const externalInputs: ExternalAccountingInputs = useMemo(() => {
    const grnList = readSectorScopedHubState<ExternalAccountingInputs['grnList']>(
      'hisba_supplier_grn_v2',
      businessType,
      [],
      resolvedGender
    );
    const supplierLedger = readSectorScopedHubState<ExternalAccountingInputs['supplierLedger']>(
      'hisba_supplier_ledger_v2',
      businessType,
      [],
      resolvedGender
    );
    const treasuryVouchers = readSectorScopedHubState<ExternalAccountingInputs['treasuryVouchers']>(
      'hisba_treasury_vouchers_v1',
      businessType,
      [],
      resolvedGender
    );
    const wastageHistory = readSectorScopedHubState<ExternalAccountingInputs['wastageHistory']>(
      'hisba_inventory_wastage_v2',
      businessType,
      [],
      resolvedGender
    );
    // PHASE 4: special entries (deposits / deferred subscriptions / specialist commissions).
    // The engine has supported these since Phase 1, but this screen never read them, so the
    // three liability accounts were always empty in production. Same sector-scoped pattern.
    const deposits = readSectorScopedHubState<ExternalAccountingInputs['deposits']>(
      'hisba_customer_deposits_v1',
      businessType,
      [],
      resolvedGender
    );
    const deferredSubscriptions = readSectorScopedHubState<ExternalAccountingInputs['deferredSubscriptions']>(
      'hisba_deferred_subscriptions_v1',
      businessType,
      [],
      resolvedGender
    );
    const serviceCommissions = readSectorScopedHubState<ExternalAccountingInputs['serviceCommissions']>(
      'hisba_service_commissions_v1',
      businessType,
      [],
      resolvedGender
    );
    return {
      grnList: Array.isArray(grnList) ? grnList : [],
      supplierLedger: Array.isArray(supplierLedger) ? supplierLedger : [],
      treasuryVouchers: Array.isArray(treasuryVouchers) ? treasuryVouchers : [],
      wastageHistory: Array.isArray(wastageHistory) ? wastageHistory : [],
      deposits: Array.isArray(deposits) ? deposits : [],
      deferredSubscriptions: Array.isArray(deferredSubscriptions) ? deferredSubscriptions : [],
      serviceCommissions: Array.isArray(serviceCommissions) ? serviceCommissions : [],
      manualEntries,
    };
  }, [businessType, resolvedGender, manualEntries]);

  const snapshot = useMemo(
    () =>
      buildGeneralLedgerSnapshot({
        businessType,
        orders,
        expenses,
        products,
        zReports,
        branchFilterName: branchFilter === 'all' ? undefined : branchFilter,
        externalInputs,
      }),
    [businessType, orders, expenses, products, zReports, branchFilter, externalInputs]
  );

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return snapshot.entries;
    return snapshot.entries.filter(
      (e) =>
        e.entryNumber.toLowerCase().includes(q) ||
        e.sourceRef.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.lines.some(
          (l) =>
            l.accountCode.includes(q) ||
            l.accountNameAr.toLowerCase().includes(q)
        )
    );
  }, [snapshot.entries, searchTerm]);

  const accountMovements = useMemo(
    () => getAccountLedgerEntries(snapshot, selectedAccountCode),
    [snapshot, selectedAccountCode]
  );
  const selectedAccountDef = snapshot.chartOfAccounts.find(
    (a) => a.code === selectedAccountCode
  );

  const handleOpenAccountStatement = (accountCode: string) => {
    setSelectedAccountCode(accountCode);
    setSubView('account_ledger');
  };

  const handleAddManualJournal = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = roundMoney(parseFloat(manualAmount));
    if (!manualDesc.trim()) {
      setManualError('يرجى كتابة بيان القيد المحاسبي');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setManualError('يرجى إدخال مبلغ صحيح أكبر من صفر');
      return;
    }
    if (manualDebitAcct === manualCreditAcct) {
      setManualError('يجب أن يختلف الحساب المدين عن الحساب الدائن');
      return;
    }
    const debitDef = snapshot.chartOfAccounts.find((a) => a.code === manualDebitAcct);
    const creditDef = snapshot.chartOfAccounts.find((a) => a.code === manualCreditAcct);
    const nextEntry: JournalEntry = {
      id: `je-man-${Date.now()}`,
      entryNumber: `JE-MAN-${String(manualEntries.length + 1).padStart(4, '0')}`,
      date: manualDate,
      timestampIso: new Date().toISOString(),
      branch: activeBranch?.name || 'الفرع الرئيسي',
      sourceType: 'manual_journal',
      sourceRef: `MAN-${Date.now().toString().slice(-4)}`,
      description: manualDesc.trim(),
      lines: [
        {
          accountCode: manualDebitAcct,
          accountNameAr: debitDef?.nameAr || manualDebitAcct,
          debit: amt,
          credit: 0,
          memo: manualDesc.trim(),
        },
        {
          accountCode: manualCreditAcct,
          accountNameAr: creditDef?.nameAr || manualCreditAcct,
          debit: 0,
          credit: amt,
          memo: manualDesc.trim(),
        },
      ],
      totalDebit: amt,
      totalCredit: amt,
      isBalanced: true,
    };
    const updated = [nextEntry, ...manualEntries];
    setManualEntries(updated);
    writeSectorScopedHubState('hisba_manual_journals_v1', businessType, updated, resolvedGender);
    setManualDesc('');
    setManualAmount('');
    setManualError('');
    setIsManualModalOpen(false);
  };

  const handleExportCsv = () => {
    if (subView === 'trial_balance') {
      downloadCsvFile(
        `trial_balance_${new Date().toISOString().split('T')[0]}.csv`,
        ['كود الحساب', 'اسم الحساب', 'التصنيف', 'حركة مدين', 'حركة دائن', 'رصيد مدين', 'رصيد دائن'],
        snapshot.trialBalance.map((r) => [
          r.accountCode,
          r.accountNameAr,
          CATEGORY_LABELS[r.category] || r.category,
          r.debitTurnover.toFixed(2),
          r.creditTurnover.toFixed(2),
          r.endingDebit.toFixed(2),
          r.endingCredit.toFixed(2),
        ])
      );
      return;
    }
    downloadCsvFile(
      `general_ledger_journals_${new Date().toISOString().split('T')[0]}.csv`,
      ['رقم القيد', 'التاريخ', 'النوع', 'المرجع', 'البيان', 'مدين', 'دائن', 'الحالة'],
      snapshot.entries.map((entry) => [
        entry.entryNumber,
        entry.date,
        SOURCE_LABELS[entry.sourceType],
        entry.sourceRef,
        entry.description,
        entry.totalDebit.toFixed(2),
        entry.totalCredit.toFixed(2),
        entry.isBalanced ? 'متزن' : 'غير متزن',
      ])
    );
  };

  return (
    <div className="space-y-4">
      {/* Header & Sub-Navigation */}
      <div className="md3-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="md3-segmented flex-wrap">
            {[
              { id: 'journal', label: 'القيود اليومية', icon: BookOpen },
              { id: 'trial_balance', label: 'ميزان المراجعة', icon: Scale },
              { id: 'balance_sheet', label: 'المركز المالي', icon: Landmark },
              { id: 'account_ledger', label: 'كشف حساب', icon: ListChecks },
              { id: 'coa', label: 'شجرة الحسابات', icon: Layers },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubView(tab.id as GlSubView)}
                  className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    subView === tab.id ? 'is-active' : ''
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {branches.length > 1 && (
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="h-9 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3.5 text-xs font-bold text-[var(--md-sys-color-on-surface)]"
            >
              <option value="all">كل الفروع (مركز مالي موحد)</option>
              {branches.map((b) => (
                <option key={b.id} value={b.name}>
                  فرع: {b.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsManualModalOpen(true)}
            className="h-9 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>قيد تسوية يدوي</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>تصدير CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <Md3KpiGrid columnsClass="grid-cols-2 md:grid-cols-4">
        <MetricCell
          label="إجمالي الأصول (Assets)"
          value={formatCurrency(snapshot.balanceSheet.totalAssets, currency, dialect)}
          footnote="نقدية، خزينة، ذمم، ومخزون"
          icon={<Landmark className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />}
        />
        <MetricCell
          label="إجمالي الالتزامات (Liabilities)"
          value={formatCurrency(snapshot.balanceSheet.totalLiabilities, currency, dialect)}
          tone="warning"
          footnote="موردين وضريبة قيمة مضافة مستحقة"
        />
        <MetricCell
          label="صافي الدخل التشغيلي (P&L)"
          value={formatCurrency(snapshot.incomeStatement.netOperatingIncome, currency, dialect)}
          tone={snapshot.incomeStatement.netOperatingIncome >= 0 ? 'obsidian' : 'danger'}
          footnote={`إجمالي القيود المرحّلة: ${snapshot.entries.length} قيد مزدوج`}
        />
        <MetricCell
          label="حالة توازن الأستاذ والميزانية"
          value={
            snapshot.isTrialBalanceBalanced && snapshot.balanceSheet.isBalanced
              ? 'متزن 100%'
              : `فرق: ${formatCurrency(snapshot.balanceSheet.imbalanceDifference, currency, dialect)}`
          }
          tone={snapshot.isTrialBalanceBalanced && snapshot.balanceSheet.isBalanced ? 'success' : 'danger'}
          icon={
            snapshot.isTrialBalanceBalanced && snapshot.balanceSheet.isBalanced ? (
              <CheckCircle2 className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]" />
            )
          }
          footnote={`مدين ${snapshot.totalTrialEndingDebit.toFixed(2)} = دائن ${snapshot.totalTrialEndingCredit.toFixed(2)}`}
        />
      </Md3KpiGrid>

      {/* 1. DOUBLE-ENTRY JOURNAL LIST */}
      {subView === 'journal' && (
        <div className="space-y-3">
          <div className="md3-card p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ابحث برقم القيد، الفاتورة، أو اسم/كود الحساب..."
                className="w-full h-9 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] pr-10 pl-4 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
              يظهر {filteredEntries.length} من أصل {snapshot.entries.length} قيداً آلياً
            </span>
          </div>

          {filteredEntries.length === 0 ? (
            <EmptyStateView
              icon={<BookOpen className="h-5 w-5" />}
              title="لا توجد قيود يومية مطابقة"
              description="تُرحّل القيود المزدوجة تلقائياً فور إتمام أول فاتورة مبيعات أو توريد مشتريات أو مصروف."
            />
          ) : (
            <div className="space-y-2.5">
              {filteredEntries.slice(0, 80).map((entry) => {
                const isExpanded = expandedEntryId === entry.id;
                return (
                  <div
                    key={entry.id}
                    className="md3-card overflow-hidden border border-[var(--md-sys-color-outline-variant)]"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedEntryId(isExpanded ? null : entry.id)}
                      className="w-full p-3.5 flex flex-wrap items-center justify-between gap-2 bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container-low)] text-right transition-colors cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                        <span className="px-2.5 py-1 rounded-full bg-[var(--md-sys-color-surface-container)] font-mono text-[11px] font-extrabold text-[var(--md-sys-color-on-surface)]">
                          {entry.entryNumber}
                        </span>
                        <span className="text-[11px] font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                          {SOURCE_LABELS[entry.sourceType]}
                        </span>
                        <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate max-w-md">
                          {entry.description}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-[11px] font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                          {entry.date} · {entry.sourceRef}
                        </span>
                        <span className="font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                          {formatCurrency(entry.totalDebit, currency, dialect)}
                        </span>
                        <StatusIndicator
                          tone={entry.isBalanced ? 'success' : 'danger'}
                          label={entry.isBalanced ? 'متزن' : 'غير متزن'}
                        />
                      </div>
                    </button>

                    {(isExpanded || filteredEntries.length <= 8) && (
                      <div className="border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3.5 py-2.5">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] border-b border-[var(--md-sys-color-outline-variant)]">
                              <th className="py-1.5 text-right font-bold">كود الحساب</th>
                              <th className="py-1.5 text-right font-bold">اسم الحساب</th>
                              <th className="py-1.5 text-right font-bold">البيان التفصيلي</th>
                              <th className="py-1.5 text-left font-bold">مدين (Dr)</th>
                              <th className="py-1.5 text-left font-bold">دائن (Cr)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--md-sys-color-outline-variant)]/50">
                            {entry.lines.map((line, idx) => (
                              <tr key={`${entry.id}-l-${idx}`}>
                                <td className="py-1.5 font-mono font-bold text-[var(--md-sys-color-primary)]">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenAccountStatement(line.accountCode)}
                                    className="hover:underline cursor-pointer"
                                  >
                                    {line.accountCode}
                                  </button>
                                </td>
                                <td className={`py-1.5 font-semibold ${line.credit > 0 ? 'pr-4 text-[var(--md-sys-color-on-surface-variant)]' : 'text-[var(--md-sys-color-on-surface)]'}`}>
                                  {line.credit > 0 ? `إلى حـ/ ${line.accountNameAr}` : `من حـ/ ${line.accountNameAr}`}
                                </td>
                                <td className="py-1.5 text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                                  {line.memo || '—'}
                                </td>
                                <td className="py-1.5 text-left font-mono tabular-nums font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                                  {line.debit > 0 ? line.debit.toFixed(2) : '—'}
                                </td>
                                <td className="py-1.5 text-left font-mono tabular-nums font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">
                                  {line.credit > 0 ? line.credit.toFixed(2) : '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. TRIAL BALANCE */}
      {subView === 'trial_balance' && (
        <Md3DataTableShell
          title="ميزان المراجعة بالأرصدة والمجاميع (Trial Balance)"
          meta={snapshot.isTrialBalanceBalanced ? 'متطابق حسابياً (مدين = دائن)' : 'يتطلب مراجعة فرق'}
          density={density}
          onToggleDensity={() => setDensity((d) => (d === 'compact' ? 'standard' : 'compact'))}
          footer={
            <div className="w-full flex flex-wrap items-center justify-between gap-3 font-mono tabular-nums text-xs font-extrabold">
              <span>إجمالي مجاميع الحركة: مدين {snapshot.totalTrialDebitTurnover.toFixed(2)} | دائن {snapshot.totalTrialCreditTurnover.toFixed(2)}</span>
              <span>إجمالي الأرصدة الختامية: مدين {snapshot.totalTrialEndingDebit.toFixed(2)} | دائن {snapshot.totalTrialEndingCredit.toFixed(2)}</span>
            </div>
          }
        >
          <table className={`md3-table ${density === 'compact' ? 'is-compact' : ''}`}>
            <thead>
              <tr>
                <th>الكود</th>
                <th>الحساب</th>
                <th>التصنيف</th>
                <th>مجموع مدين</th>
                <th>مجموع دائن</th>
                <th>رصيد مدين ختامي</th>
                <th>رصيد دائن ختامي</th>
                <th>كشف</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.trialBalance.map((row) => (
                <tr key={row.accountCode}>
                  <td className="font-mono font-extrabold text-[var(--md-sys-color-primary)]">
                    {row.accountCode}
                  </td>
                  <td className="font-bold text-[var(--md-sys-color-on-surface)]">{row.accountNameAr}</td>
                  <td className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                    {CATEGORY_LABELS[row.category] || row.category}
                  </td>
                  <td className="font-mono tabular-nums">{row.debitTurnover.toFixed(2)}</td>
                  <td className="font-mono tabular-nums">{row.creditTurnover.toFixed(2)}</td>
                  <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                    {row.endingDebit > 0 ? row.endingDebit.toFixed(2) : '—'}
                  </td>
                  <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">
                    {row.endingCredit > 0 ? row.endingCredit.toFixed(2) : '—'}
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => handleOpenAccountStatement(row.accountCode)}
                      className="text-xs font-bold text-[var(--md-sys-color-primary)] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>حركات</span>
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Md3DataTableShell>
      )}

      {/* 3. BALANCE SHEET */}
      {subView === 'balance_sheet' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Assets Column */}
          <div className="md3-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--md-sys-color-outline-variant)] pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                  الأصول (Assets)
                </h3>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  كما في تاريخ {snapshot.balanceSheet.asOfDate}
                </p>
              </div>
              <span className="font-mono tabular-nums text-base font-extrabold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                {formatCurrency(snapshot.balanceSheet.totalAssets, currency, dialect)}
              </span>
            </div>
            <div className="space-y-2">
              {snapshot.balanceSheet.assets.map((line) => (
                <div
                  key={line.accountCode}
                  className="flex items-center justify-between p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-xs"
                >
                  <button
                    type="button"
                    onClick={() => handleOpenAccountStatement(line.accountCode)}
                    className="font-bold text-[var(--md-sys-color-on-surface)] hover:underline text-right cursor-pointer"
                  >
                    <span className="font-mono text-[var(--md-sys-color-primary)] ml-2">{line.accountCode}</span>
                    {line.accountNameAr}
                  </button>
                  <span className="font-mono tabular-nums font-extrabold">
                    {formatCurrency(line.amount, currency, dialect)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Liabilities & Equity Column */}
          <div className="md3-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--md-sys-color-outline-variant)] pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                  الالتزامات وحقوق الملكية (Liabilities &amp; Equity)
                </h3>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  الأصول = الالتزامات + حقوق الملكية + صافي ربح الفترة
                </p>
              </div>
              <span className="font-mono tabular-nums text-base font-extrabold text-[var(--md-sys-color-on-surface)]">
                {formatCurrency(snapshot.balanceSheet.totalLiabilitiesAndEquity, currency, dialect)}
              </span>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-extrabold text-[var(--md-sys-color-on-surface-variant)]">
                الالتزامات المتداولة
              </div>
              {snapshot.balanceSheet.liabilities.length === 0 ? (
                <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] p-2">لا توجد التزامات مسجلة</div>
              ) : (
                snapshot.balanceSheet.liabilities.map((line) => (
                  <div
                    key={line.accountCode}
                    className="flex items-center justify-between p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenAccountStatement(line.accountCode)}
                      className="font-bold text-[var(--md-sys-color-on-surface)] hover:underline text-right cursor-pointer"
                    >
                      <span className="font-mono text-[var(--md-sys-color-primary)] ml-2">{line.accountCode}</span>
                      {line.accountNameAr}
                    </button>
                    <span className="font-mono tabular-nums font-extrabold">
                      {formatCurrency(line.amount, currency, dialect)}
                    </span>
                  </div>
                ))
              )}

              <div className="text-[11px] font-extrabold text-[var(--md-sys-color-on-surface-variant)] pt-2">
                حقوق الملكية وصافي الأرباح
              </div>
              {snapshot.balanceSheet.equity.map((line) => (
                <div
                  key={line.accountCode}
                  className="flex items-center justify-between p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-xs"
                >
                  <button
                    type="button"
                    onClick={() => handleOpenAccountStatement(line.accountCode)}
                    className="font-bold text-[var(--md-sys-color-on-surface)] hover:underline text-right cursor-pointer"
                  >
                    <span className="font-mono text-[var(--md-sys-color-primary)] ml-2">{line.accountCode}</span>
                    {line.accountNameAr}
                  </button>
                  <span className="font-mono tabular-nums font-extrabold">
                    {formatCurrency(line.amount, currency, dialect)}
                  </span>
                </div>
              ))}

              <div className="flex items-center justify-between p-3 rounded-2xl bg-[var(--md-sys-color-primary-container)]/70 dark:bg-[var(--md-sys-color-primary)]/30 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-xs">
                <span className="font-extrabold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                  صافي ربح / خسارة الفترة الحالية (من قائمة الدخل)
                </span>
                <span className="font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                  {formatCurrency(snapshot.balanceSheet.currentPeriodNetIncome, currency, dialect)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. ACCOUNT STATEMENT (T-ACCOUNT RUNNING LEDGER) */}
      {subView === 'account_ledger' && (
        <div className="space-y-3">
          <div className="md3-card p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                اختر الحساب:
              </span>
              <select
                value={selectedAccountCode}
                onChange={(e) => setSelectedAccountCode(e.target.value)}
                className="h-9 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3.5 text-xs font-bold text-[var(--md-sys-color-on-surface)]"
              >
                {snapshot.chartOfAccounts.map((acc) => (
                  <option key={acc.code} value={acc.code}>
                    {acc.code} — {acc.nameAr}
                  </option>
                ))}
              </select>
            </div>
            {selectedAccountDef && (
              <StatusIndicator
                tone="info"
                label={`الطبيعة المحاسبية: ${selectedAccountDef.normalBalance === 'debit' ? 'مدين (Debit)' : 'دائن (Credit)'}`}
              />
            )}
          </div>

          {accountMovements.length === 0 ? (
            <EmptyStateView
              icon={<ListChecks className="h-5 w-5" />}
              title="لا توجد حركات مسجلة على هذا الحساب بعد"
              description="اختر حساباً آخر من القائمة أعلاه لعرض كشف الحساب التفصيلي والرصيد التراكمي."
            />
          ) : (
            <Md3DataTableShell
              title={`كشف حساب: ${selectedAccountCode} — ${selectedAccountDef?.nameAr || ''}`}
              meta={`${accountMovements.length} حركة · الرصيد النهائي: ${formatCurrency(
                accountMovements[accountMovements.length - 1]?.runningBalance || 0,
                currency,
                dialect
              )}`}
            >
              <table className="md3-table is-compact">
                <thead>
                  <tr>
                    <th>رقم القيد</th>
                    <th>التاريخ</th>
                    <th>المرجع</th>
                    <th>البيان</th>
                    <th>مدين</th>
                    <th>دائن</th>
                    <th>الرصيد التراكمي</th>
                  </tr>
                </thead>
                <tbody>
                  {accountMovements.map((m, idx) => (
                    <tr key={`${m.entryId}-${idx}`}>
                      <td className="font-mono font-bold text-[var(--md-sys-color-primary)]">
                        {m.entryNumber}
                      </td>
                      <td className="font-mono tabular-nums text-[11px]">{m.date}</td>
                      <td className="font-mono text-[11px]">{m.sourceRef}</td>
                      <td className="font-medium text-[var(--md-sys-color-on-surface)]">{m.description}</td>
                      <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                        {m.debit > 0 ? m.debit.toFixed(2) : '—'}
                      </td>
                      <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">
                        {m.credit > 0 ? m.credit.toFixed(2) : '—'}
                      </td>
                      <td className="font-mono tabular-nums font-extrabold">
                        {m.runningBalance.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Md3DataTableShell>
          )}
        </div>
      )}

      {/* 5. CHART OF ACCOUNTS */}
      {subView === 'coa' && (
        <Md3DataTableShell
          title="دليل الحسابات القطاعي القياسي (Chart of Accounts)"
          meta={`${snapshot.chartOfAccounts.length} حساباً معتمداً`}
        >
          <table className="md3-table is-compact">
            <thead>
              <tr>
                <th>الكود</th>
                <th>اسم الحساب (عربي)</th>
                <th>الاسم (English)</th>
                <th>التصنيف</th>
                <th>الطبيعة</th>
                <th>إجراء</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.chartOfAccounts.map((acc) => (
                <tr key={acc.code}>
                  <td className="font-mono font-extrabold text-[var(--md-sys-color-primary)]">
                    {acc.code}
                  </td>
                  <td className="font-bold text-[var(--md-sys-color-on-surface)]">{acc.nameAr}</td>
                  <td className="font-mono text-[11px] text-[var(--md-sys-color-on-surface-variant)]" dir="ltr">
                    {acc.nameEn}
                  </td>
                  <td className="text-xs">{CATEGORY_LABELS[acc.category]}</td>
                  <td>
                    <StatusIndicator
                      tone={acc.normalBalance === 'debit' ? 'success' : 'info'}
                      label={acc.normalBalance === 'debit' ? 'مدين' : 'دائن'}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => handleOpenAccountStatement(acc.code)}
                      className="text-xs font-bold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
                    >
                      كشف الحساب
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Md3DataTableShell>
      )}

      {/* MANUAL BALANCED JOURNAL ENTRY MODAL */}
      <ModalShell
        isOpen={isManualModalOpen}
        onClose={() => setIsManualModalOpen(false)}
        title="إضافة قيد تسوية يدوي متزن (Manual Journal Entry)"
        subtitle="لإثبات رأس المال، تسويات جردية، إيداع بنكي، أو مصروفات غير مسجلة"
        icon={<BookOpen className="h-5 w-5" />}
      >
        <form onSubmit={handleAddManualJournal} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-bold mb-1">بيان القيد المحاسبي:</label>
            <input
              type="text"
              value={manualDesc}
              onChange={(e) => setManualDesc(e.target.value)}
              placeholder="مثال: إيداع نقدي من الخزينة إلى حساب البنك"
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 font-semibold"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">تاريخ القيد:</label>
              <input
                type="date"
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">المبلغ:</label>
              <input
                type="number"
                step="0.01"
                value={manualAmount}
                onChange={(e) => setManualAmount(e.target.value)}
                placeholder="0.00"
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono font-bold"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold mb-1">الحساب المدين (من حـ/):</label>
            <select
              value={manualDebitAcct}
              onChange={(e) => setManualDebitAcct(e.target.value)}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-bold"
            >
              {snapshot.chartOfAccounts.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.code} — {a.nameAr}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold mb-1">الحساب الدائن (إلى حـ/):</label>
            <select
              value={manualCreditAcct}
              onChange={(e) => setManualCreditAcct(e.target.value)}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-bold"
            >
              {snapshot.chartOfAccounts.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.code} — {a.nameAr}
                </option>
              ))}
            </select>
          </div>
          {manualError && (
            <div className="rounded-xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 p-2.5 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-bold">
              {manualError}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsManualModalOpen(false)}
              className="h-10 px-5 rounded-full bg-[var(--md-sys-color-surface-container)] font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold cursor-pointer"
            >
              ترحيل القيد للأستاذ العام
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
};
