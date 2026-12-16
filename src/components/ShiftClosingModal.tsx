import React, { useState } from 'react';
import {
  X,
  Calculator,
  CheckCircle2,
  Banknote,
  CreditCard,
  Smartphone,
  Printer,
  LogOut,
  Wallet,
  Receipt,
  Plus,
  Trash2,
  AlertCircle,
  MessageCircle,
  Copy,
  Check,
  Edit3,
} from 'lucide-react';
import { Order, Currency, Dialect, ShiftZReport, Branch, UserRole, Expense } from '../types';
import { formatCurrency, formatWhatsappPhoneIntl, resolveOwnerWhatsappPhone } from '../utils/formatters';
import { verifyPinInput } from '../utils/securityEngine';
import { calculateShiftExpectedSummary, closeShiftSessionAndBuildZReport } from '../services/posService';
import { addMoney, roundMoney, subtractMoney, sumMoney } from '../utils/money';
import { printZReport80mm } from '../utils/printer';
import { StatusIndicator } from './ui/SaasPrimitives';

interface ShiftClosingModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  currentBranch: Branch;
  currency: Currency;
  dialect: Dialect;
  userRole: UserRole;
  cashierName: string;
  openingFloat: number;
  drawerPayoutsTotal?: number;
  shiftDrawerExpenses?: Expense[];
  onEditDrawerPayout?: (
    expenseId: string,
    newAmount: number,
    newTitle?: string,
    editReason?: string,
    approvedByLabel?: string
  ) => void;
  onDeleteDrawerPayout?: (
    expenseId: string,
    cancelReason?: string,
    approvedByLabel?: string
  ) => void;
  adminPin?: string;
  managerPin?: string;
  canPayoutDirectly?: boolean;
  blindShiftClosing?: boolean;
  zReports?: ShiftZReport[];
  ownerWhatsappPhone?: string;
  onRequireActivatedLicense?: () => boolean;
  onConfirmCloseShift: (report: ShiftZReport) => boolean | void;
  onFinalCashierShiftLogout?: () => void;
}

interface ShiftExpenseItem {
  id: string;
  amount: number;
  reason: string;
}

export const ShiftClosingModal: React.FC<ShiftClosingModalProps> = ({
  isOpen,
  onClose,
  orders,
  currentBranch,
  currency,
  dialect,
  userRole,
  cashierName,
  openingFloat,
  drawerPayoutsTotal = 0,
  shiftDrawerExpenses = [],
  onEditDrawerPayout,
  onDeleteDrawerPayout,
  adminPin = '',
  managerPin = '',
  canPayoutDirectly = false,
  zReports = [],
  ownerWhatsappPhone,
  onRequireActivatedLicense,
  onConfirmCloseShift,
  onFinalCashierShiftLogout,
}) => {
  // 1. Shift Expenses before closing (Supports quick entry + multiple items)
  const [expenseItems, setExpenseItems] = useState<ShiftExpenseItem[]>([]);
  const [draftExpenseAmount, setDraftExpenseAmount] = useState<string>('');
  const [draftExpenseReason, setDraftExpenseReason] = useState<string>('');
  const [noExpensesConfirmed, setNoExpensesConfirmed] = useState<boolean>(false);

  // State for correcting an already-synced drawer expense inside Shift Closing
  const [editingSyncedExpId, setEditingSyncedExpId] = useState<string | null>(null);
  const [syncedExpAction, setSyncedExpAction] = useState<'edit' | 'delete'>('edit');
  const [syncedExpNewAmount, setSyncedExpNewAmount] = useState<string>('');
  const [syncedExpReason, setSyncedExpReason] = useState<string>('خطأ كتابي في إدخال الرقم');
  const [syncedExpPin, setSyncedExpPin] = useState<string>('');
  const [syncedExpError, setSyncedExpError] = useState<string>('');

  // 2. Direct Payment Method Amounts Entered by Cashier (No paper denomination counting!)
  const [cashEntered, setCashEntered] = useState<string>('');
  const [visaEntered, setVisaEntered] = useState<string>('');
  const [instapayEntered, setInstapayEntered] = useState<string>('');

  // 3. Notes, Validation Error & Submission State
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState<string>('');
  const [submitted, setSubmitted] = useState(false);
  const [closedReport, setClosedReport] = useState<ShiftZReport | null>(null);
  const [copiedZWhatsapp, setCopiedZWhatsapp] = useState(false);
  const waTargetPhone = formatWhatsappPhoneIntl(resolveOwnerWhatsappPhone(ownerWhatsappPhone));

  if (!isOpen) return null;

  const isCashier = userRole === 'cashier';

  const handleAddExpenseItem = () => {
    setValidationError('');
    const amt = roundMoney(Math.max(0, parseFloat(draftExpenseAmount) || 0));
    if (amt <= 0) {
      setValidationError('يرجى كتابة مبلغ المصروف أولاً قبل الضغط على إضافة.');
      return;
    }
    if (!draftExpenseReason.trim()) {
      setValidationError('يرجى كتابة بيان/سبب المصروف (مثل: ثلج، لبن، أكياس، صيانة...).');
      return;
    }
    const reason = draftExpenseReason.trim();
    setExpenseItems((prev) => [
      ...prev,
      { id: `exp-${Date.now()}`, amount: amt, reason },
    ]);
    setDraftExpenseAmount('');
    setDraftExpenseReason('');
    setNoExpensesConfirmed(false);
  };

  const handleRemoveExpenseItem = (id: string) => {
    setExpenseItems((prev) => prev.filter((item) => item.id !== id));
  };

  const pendingDraftExpense = roundMoney(Math.max(0, parseFloat(draftExpenseAmount) || 0));
  const listedExpensesTotal = sumMoney(expenseItems.map((expense) => expense.amount));
  const parsedExtraExpenses = addMoney(listedExpensesTotal, pendingDraftExpense);
  const totalExpensesAndPayouts = addMoney(drawerPayoutsTotal, parsedExtraExpenses);

  const combinedExpensesSummary = [
    ...expenseItems.map((expense) => `${expense.reason} (${expense.amount} ج)`),
    ...(pendingDraftExpense > 0
      ? [`${draftExpenseReason.trim() || 'مصاريف نثرية'} (${pendingDraftExpense} ج)`]
      : []),
  ].join(' + ');

  const actualCash = roundMoney(Math.max(0, parseFloat(cashEntered) || 0));
  const actualVisa = roundMoney(Math.max(0, parseFloat(visaEntered) || 0));
  const actualInstapay = roundMoney(Math.max(0, parseFloat(instapayEntered) || 0));
  const totalEnteredByCashier = sumMoney([actualCash, actualVisa, actualInstapay]);

  const shiftSummary = calculateShiftExpectedSummary({
    orders,
    zReports,
    branchName: currentBranch.name,
    branchId: currentBranch.id,
    openingFloat,
    totalExpensesAndPayouts,
  });
  const { visaSales, instapaySales, expectedCashInDrawer } = shiftSummary;
  const totalDiffAll = subtractMoney(totalEnteredByCashier, shiftSummary.totalExpectedAllMethods);

  const handleCloseShift = () => {
    setValidationError('');

    if (pendingDraftExpense > 0 && !draftExpenseReason.trim()) {
      setValidationError(
        `كتبت مبلغ مصروف (${pendingDraftExpense} ج.م) بدون كتابة السبب! اكتب بيان المصروف أو امسح المبلغ.`
      );
      return;
    }

    const hasAnyExpensesRecorded =
      expenseItems.length > 0 || pendingDraftExpense > 0 || drawerPayoutsTotal > 0;
    if (!hasAnyExpensesRecorded && !noExpensesConfirmed) {
      setValidationError(
        'يجب أولاً تسجيل مصاريف الوردية الخارجة من الدرج، أو الضغط على زر «لا توجد مصاريف في هذه الوردية» في البند رقم (1).'
      );
      return;
    }

    if (cashEntered.trim() === '') {
      setValidationError(
        'لا يمكن تقفيل الوردية قبل كتابة المبلغ الكاش الفعلي الموجود في الدرج في البند رقم (2)!'
      );
      return;
    }

    if (onRequireActivatedLicense && !onRequireActivatedLicense()) {
      return;
    }

    const newReport = closeShiftSessionAndBuildZReport({
      orders,
      zReports,
      branchName: currentBranch.name,
      branchId: currentBranch.id,
      cashierName,
      openingFloat,
      totalExpensesAndPayouts,
      expensesSummary: combinedExpensesSummary,
      actualCashCounted: actualCash,
      actualVisaCounted: actualVisa,
      actualInstapayCounted: actualInstapay,
      notes,
    });

    const confirmed = onConfirmCloseShift(newReport);
    if (confirmed === false) {
      return;
    }
    setClosedReport(newReport);
    setSubmitted(true);
  };

  const resetAndClose = () => {
    setSubmitted(false);
    setClosedReport(null);
    setExpenseItems([]);
    setDraftExpenseAmount('');
    setDraftExpenseReason('');
    setNoExpensesConfirmed(false);
    setCashEntered('');
    setVisaEntered('');
    setInstapayEntered('');
    setNotes('');
    setValidationError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto"
      dir="rtl"
      onClick={() => {
        if (!submitted) resetAndClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تقفيل الوردية وتسليم الإيراد"
        className="w-full max-w-2xl rounded-3xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] shadow-2xl overflow-hidden text-[var(--md-sys-color-on-surface)] my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[var(--md-sys-color-surface-container-lowest)] px-5 py-4 flex items-center justify-between border-b border-[var(--md-sys-color-outline-variant)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
              <Calculator className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm sm:text-base text-[var(--md-sys-color-on-surface)] truncate">
                تقفيل الوردية وتسليم الإيراد
              </h3>
              <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                الكاشير: <span className="text-[var(--md-sys-color-on-surface)] font-bold">{cashierName}</span> ·{' '}
                {currentBranch.name}
              </p>
            </div>
          </div>
          {!submitted && (
            <button
              type="button"
              aria-label="إغلاق"
              onClick={resetAndClose}
              className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {submitted ? (
            <div className="py-5 text-center space-y-4">
              <div className="h-14 w-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h4 className="text-lg font-extrabold text-[var(--md-sys-color-on-surface)]">
                تم تسجيل تقفيل الوردية بنجاح
              </h4>

              {/* Summary of what the cashier entered */}
              <div className="max-w-md mx-auto md3-card p-4 text-right space-y-2 text-xs">
                <div className="font-extrabold text-[var(--md-sys-color-on-surface)] border-b border-[var(--md-sys-color-outline-variant)] pb-2">
                  بيان المبالغ التي تم تسليمها في الوردية:
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[var(--md-sys-color-on-surface-variant)] inline-flex items-center gap-1.5">
                    <Banknote className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span>المبلغ الكاش المسلَّم:</span>
                  </span>
                  <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                    {formatCurrency(actualCash, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[var(--md-sys-color-on-surface-variant)] inline-flex items-center gap-1.5">
                    <CreditCard className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                    <span>إجمالي إيصالات الفيزا:</span>
                  </span>
                  <strong className="font-mono tabular-nums text-sky-800 dark:text-sky-300">
                    {formatCurrency(actualVisa, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[var(--md-sys-color-on-surface-variant)] inline-flex items-center gap-1.5">
                    <Smartphone className="h-3.5 w-3.5 text-violet-700 dark:text-violet-400" />
                    <span>إجمالي إنستا باي والمحافظ:</span>
                  </span>
                  <strong className="font-mono tabular-nums text-violet-700 dark:text-violet-400">
                    {formatCurrency(actualInstapay, currency, dialect)}
                  </strong>
                </div>
                {totalExpensesAndPayouts > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-[var(--md-sys-color-on-surface-variant)] inline-flex items-center gap-1.5">
                      <Receipt className="h-3.5 w-3.5 text-rose-700 dark:text-rose-400" />
                      <span>إجمالي المصاريف والنثرية:</span>
                    </span>
                    <strong className="font-mono tabular-nums text-rose-700 dark:text-rose-400">
                      {formatCurrency(totalExpensesAndPayouts, currency, dialect)}
                    </strong>
                  </div>
                )}
                <div className="pt-2 border-t border-[var(--md-sys-color-outline-variant)] flex justify-between text-sm font-bold">
                  <span className="text-emerald-800 dark:text-emerald-300">إجمالي المسلَّم (كاش + فيزا + محافظ):</span>
                  <span className="font-mono tabular-nums text-emerald-800 dark:text-emerald-300">
                    {formatCurrency(totalEnteredByCashier, currency, dialect)}
                  </span>
                </div>
              </div>

              {/* Local Offline Backup Reassurance */}
              <div className="max-w-md mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 p-3 text-right flex items-center gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <strong>تم تأمين البيانات محلياً:</strong> تم حفظ لقطة مؤمنة داخل الخزنة المحلية وتنزيل نسخة احتياطية (.json) على جهازك للأمان التام بدون نت.
                </div>
              </div>

              {/* Owner Instant Preview if Admin is the one closing */}
              {!isCashier && (
                <div className="max-w-md mx-auto p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-xs space-y-1.5">
                  <div className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                    نتيجة المطابقة الفورية (تظهر للمدير فقط):
                  </div>
                  {Math.abs(totalDiffAll) < 0.01 ? (
                    <div className="text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                      الوردية مطابقة ومظبوطة 100%
                    </div>
                  ) : totalDiffAll < 0 ? (
                    <div className="text-rose-700 dark:text-rose-400 font-bold text-sm">
                      يوجد عجز إجمالي قدره:{' '}
                      <span className="font-mono tabular-nums">
                        {formatCurrency(Math.abs(totalDiffAll), currency, dialect)}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[var(--md-sys-color-on-surface)] font-bold text-sm">
                      توجد زيادة إجمالية قدرها:{' '}
                      <span className="font-mono tabular-nums">
                        {formatCurrency(totalDiffAll, currency, dialect)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* 1-Click Send Z-Report to Owner's WhatsApp */}
              <div className="max-w-md mx-auto rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 p-3.5 text-right space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                    <MessageCircle className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    <span>إرسال ملخص تقفيل الوردية لواتساب المالك:</span>
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <a
                    href={`https://wa.me/${waTargetPhone}?text=${encodeURIComponent(
                      [
                        `🔒 *تقرير تقفيل الوردية — ${currentBranch.name}*`,
                        `👤 الكاشير: ${cashierName}`,
                        `📅 التوقيت: ${new Date().toLocaleString('ar-EG')}`,
                        `━━━━━━━━━━━━━━━━`,
                        `💵 الكاش المسلَّم بالدرج: *${formatCurrency(actualCash, currency, dialect)}*`,
                        `💳 إجمالي الفيزا: *${formatCurrency(actualVisa, currency, dialect)}*`,
                        `📱 إنستا باي والمحافظ: *${formatCurrency(actualInstapay, currency, dialect)}*`,
                        `🧾 مصاريف ونثرية الوردية: *${formatCurrency(totalExpensesAndPayouts, currency, dialect)}*`,
                        `💰 إجمالي المسلَّم: *${formatCurrency(totalEnteredByCashier, currency, dialect)}*`,
                        !isCashier
                          ? `📊 حالة المطابقة: *${
                              Math.abs(totalDiffAll) < 0.01
                                ? '✅ مطابقة 100%'
                                : totalDiffAll < 0
                                ? `⚠️ عجز (${formatCurrency(Math.abs(totalDiffAll), currency, dialect)})`
                                : `➕ زيادة (${formatCurrency(totalDiffAll, currency, dialect)})`
                            }*`
                          : '✅ *تم جرد وتسليم العهدة وإغلاق الوردية*',
                        notes ? `📝 ملاحظات: ${notes}` : '',
                        `✨ *نظام حِسبة — كل شغلك محسوب*`,
                      ]
                        .filter(Boolean)
                        .join('\n')
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-semibold text-xs flex items-center justify-center gap-1.5 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>إرسال لواتساب المالك</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      const msg = [
                        `🔒 *تقرير تقفيل الوردية — ${currentBranch.name}*`,
                        `👤 الكاشير: ${cashierName}`,
                        `💵 الكاش المسلَّم: ${formatCurrency(actualCash, currency, dialect)}`,
                        `💳 الفيزا: ${formatCurrency(actualVisa, currency, dialect)}`,
                        `📱 إنستا باي: ${formatCurrency(actualInstapay, currency, dialect)}`,
                        `🧾 المصاريف: ${formatCurrency(totalExpensesAndPayouts, currency, dialect)}`,
                        `💰 إجمالي المسلَّم: ${formatCurrency(totalEnteredByCashier, currency, dialect)}`,
                      ].join('\n');
                      navigator.clipboard?.writeText(msg);
                      setCopiedZWhatsapp(true);
                      setTimeout(() => setCopiedZWhatsapp(false), 2500);
                    }}
                    className="py-2.5 px-3 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedZWhatsapp ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>تم نسخ التقرير</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>نسخ نص التقرير</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (closedReport) {
                      printZReport80mm(closedReport);
                    }
                  }}
                  className="px-5 py-2.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-semibold text-xs flex items-center gap-2 border border-[var(--md-sys-color-outline-variant)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Printer className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>طباعة إيصال التسليم</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetAndClose();
                    if (isCashier && onFinalCashierShiftLogout) {
                      onFinalCashierShiftLogout();
                    }
                  }}
                  className="px-6 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] border border-[var(--md-sys-color-primary)] font-semibold text-xs flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-opacity"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{isCashier ? 'إنهاء الوردية والخروج' : 'تم وإغلاق'}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* STEP 1: Expenses & Petty Cash Before Closing */}
              <div className="md3-card bg-[var(--md-sys-color-surface-container-lowest)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Wallet className="h-4 w-4 text-rose-700 dark:text-rose-400" />
                    <h4 className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                      1. سجل المصاريف الخارجة من الدرج (إجباري قبل التقفيل)
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    {totalExpensesAndPayouts > 0 ? (
                      <StatusIndicator
                        tone="danger"
                        label={`إجمالي المصاريف: ${formatCurrency(totalExpensesAndPayouts, currency, dialect)}`}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setNoExpensesConfirmed(!noExpensesConfirmed);
                          setValidationError('');
                        }}
                        className={`h-9 rounded-full px-3.5 text-[11px] font-bold border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                          noExpensesConfirmed
                            ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                            : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>
                          {noExpensesConfirmed
                            ? 'تم التأكيد: لا توجد مصاريف (0 ج.م)'
                            : 'اضغط هنا إذا لم توجد مصاريف بالوردية'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                  <div className="sm:col-span-4">
                    <label
                      htmlFor="shift-draft-expense-amount"
                      className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1"
                    >
                      مبلغ المصروف (ج.م):
                    </label>
                    <input
                      id="shift-draft-expense-amount"
                      type="number"
                      min={0}
                      step="any"
                      value={draftExpenseAmount}
                      onChange={(e) => setDraftExpenseAmount(e.target.value)}
                      placeholder="مثال: 150"
                      className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-sm font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400 focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label
                      htmlFor="shift-draft-expense-reason"
                      className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1"
                    >
                      بيان المصاريف (لبن، ثلج، أكياس، صيانة...):
                    </label>
                    <input
                      id="shift-draft-expense-reason"
                      type="text"
                      value={draftExpenseReason}
                      onChange={(e) => setDraftExpenseReason(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddExpenseItem();
                        }
                      }}
                      placeholder="اكتب سبب الصرف..."
                      className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddExpenseItem}
                      className="w-full h-10 flex items-center justify-center gap-1 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 px-3 text-xs font-bold text-[var(--md-sys-color-on-primary)] border border-[var(--md-sys-color-primary)] transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>إضافة</span>
                    </button>
                  </div>
                </div>

                {/* Previously Recorded & Synced Shift Drawer Expenses (with Instant Correction) */}
                {shiftDrawerExpenses.length > 0 && (
                  <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold text-[var(--md-sys-color-on-surface)] border-b border-[var(--md-sys-color-outline-variant)] pb-1.5">
                      <span>
                        مصاريف مسجلة مسبقاً من الدرج ومسمّعة في الإدارة (<span className="font-mono tabular-nums">{shiftDrawerExpenses.length}</span>):
                      </span>
                      <span className="text-[10px] text-amber-800 dark:text-amber-300 font-semibold">
                        لو غلطت في رقم اضغط «تصحيح المبلغ» لتعديله قبل التقفيل
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {shiftDrawerExpenses.map((exp) => {
                        const isEditingThis = editingSyncedExpId === exp.id;
                        return (
                          <div
                            key={exp.id}
                            className="rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] p-2.5 text-xs space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="font-semibold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5 flex-wrap">
                                <span>{exp.title}</span>
                                {exp.isEdited && exp.originalAmount !== undefined && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 text-[10px] font-semibold">
                                    مصحح (كان <span className="font-mono tabular-nums">{exp.originalAmount}</span> ج)
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400 bg-[var(--md-sys-color-surface-container-low)] px-2.5 py-0.5 rounded-full border border-rose-200 dark:border-rose-800/60">
                                  {exp.amount} ج.م
                                </span>
                                {onEditDrawerPayout && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isEditingThis && syncedExpAction === 'edit') {
                                        setEditingSyncedExpId(null);
                                        return;
                                      }
                                      setEditingSyncedExpId(exp.id);
                                      setSyncedExpAction('edit');
                                      setSyncedExpNewAmount(String(exp.amount));
                                      setSyncedExpReason('خطأ كتابي في إدخال الرقم');
                                      setSyncedExpPin('');
                                      setSyncedExpError('');
                                    }}
                                    className="px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/50 hover:bg-amber-600 text-amber-900 dark:text-amber-200 hover:text-white font-semibold text-[10px] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <Edit3 className="h-3 w-3" />
                                    <span>تصحيح المبلغ</span>
                                  </button>
                                )}
                                {onDeleteDrawerPayout && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isEditingThis && syncedExpAction === 'delete') {
                                        setEditingSyncedExpId(null);
                                        return;
                                      }
                                      setEditingSyncedExpId(exp.id);
                                      setSyncedExpAction('delete');
                                      setSyncedExpReason('إدخال مصروف بالخطأ');
                                      setSyncedExpPin('');
                                      setSyncedExpError('');
                                    }}
                                    className="px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-600 text-rose-700 dark:text-rose-300 hover:text-white font-semibold text-[10px] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    <span>إلغاء</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {isEditingThis && (
                              <div className="pt-2 border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] rounded-xl p-2.5 space-y-2">
                                {syncedExpAction === 'edit' ? (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div>
                                      <label className="block text-[10px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-0.5">
                                        المبلغ الصحيح (بدلاً من <span className="font-mono tabular-nums">{exp.amount}</span> ج):
                                      </label>
                                      <input
                                        type="number"
                                        min="1"
                                        step="any"
                                        aria-label="المبلغ الصحيح"
                                        value={syncedExpNewAmount}
                                        onChange={(e) => setSyncedExpNewAmount(e.target.value)}
                                        className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 py-1 font-mono tabular-nums font-bold text-xs text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-0.5">
                                        سبب التصحيح:
                                      </label>
                                      <input
                                        type="text"
                                        aria-label="سبب التصحيح"
                                        value={syncedExpReason}
                                        onChange={(e) => setSyncedExpReason(e.target.value)}
                                        className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 py-1 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                                      />
                                    </div>
                                  </div>
                                ) : (
                                  <div>
                                    <label className="block text-[10px] font-semibold text-rose-800 dark:text-rose-300 mb-0.5">
                                      سبب إلغاء المصروف واسترداده للدرج:
                                    </label>
                                    <input
                                      type="text"
                                      aria-label="سبب إلغاء المصروف"
                                      value={syncedExpReason}
                                      onChange={(e) => setSyncedExpReason(e.target.value)}
                                      className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 py-1 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                                    />
                                  </div>
                                )}

                                {!canPayoutDirectly && (
                                  <div>
                                    <label className="block text-[10px] font-semibold text-[var(--md-sys-color-on-surface)] mb-0.5">
                                      باسورد مدير الفرع أو المالك لاعتماد التصحيح:
                                    </label>
                                    <input
                                      type="password"
                                      aria-label="باسورد مدير الفرع أو المالك"
                                      maxLength={6}
                                      placeholder="••••"
                                      value={syncedExpPin}
                                      onChange={(e) =>
                                        setSyncedExpPin(e.target.value.replace(/\D/g, ''))
                                      }
                                      className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 py-1 text-center font-mono text-xs tracking-widest text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                                    />
                                  </div>
                                )}

                                {syncedExpError && (
                                  <div className="text-[10px] font-semibold text-rose-700 dark:text-rose-400">
                                    {syncedExpError}
                                  </div>
                                )}

                                <div className="flex justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditingSyncedExpId(null)}
                                    className="px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] font-semibold text-[10px] cursor-pointer transition-colors"
                                  >
                                    تراجع
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const pinOk =
                                        canPayoutDirectly ||
                                        verifyPinInput(syncedExpPin, adminPin, 'admin') ||
                                        verifyPinInput(syncedExpPin, managerPin, 'manager');
                                      if (!pinOk) {
                                        setSyncedExpError('باسورد المدير أو المالك غير صحيح!');
                                        return;
                                      }
                                      const approver =
                                        userRole === 'admin'
                                          ? 'مالك النشاط'
                                          : canPayoutDirectly
                                          ? `مباشر (${cashierName})`
                                          : 'مدير الفرع / المالك (PIN)';
                                      if (syncedExpAction === 'edit' && onEditDrawerPayout) {
                                        const newAmt = parseFloat(syncedExpNewAmount);
                                        if (isNaN(newAmt) || newAmt <= 0) {
                                          setSyncedExpError('أدخل مبلغاً صحيحاً أكبر من صفر');
                                          return;
                                        }
                                        onEditDrawerPayout(
                                          exp.id,
                                          newAmt,
                                          exp.title,
                                          syncedExpReason,
                                          approver
                                        );
                                      } else if (
                                        syncedExpAction === 'delete' &&
                                        onDeleteDrawerPayout
                                      ) {
                                        onDeleteDrawerPayout(exp.id, syncedExpReason, approver);
                                      }
                                      setEditingSyncedExpId(null);
                                    }}
                                    className="px-3 py-1 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-semibold text-[10px] whitespace-nowrap shrink-0 cursor-pointer transition-opacity"
                                  >
                                    اعتماد وتحديث الدرج والإدارة
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* List of newly added shift closing expenses */}
                {expenseItems.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {expenseItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-rose-200 dark:border-rose-800/60 px-3 py-1 text-xs"
                      >
                        <span className="font-semibold text-[var(--md-sys-color-on-surface)]">{item.reason}:</span>
                        <span className="font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400">
                          {item.amount} ج
                        </span>
                        <button
                          type="button"
                          aria-label="تعديل هذا المصروف"
                          onClick={() => {
                            setDraftExpenseAmount(String(item.amount));
                            setDraftExpenseReason(item.reason);
                            handleRemoveExpenseItem(item.id);
                          }}
                          className="text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-200 cursor-pointer"
                          title="تعديل هذا المصروف"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="حذف هذا المصروف"
                          onClick={() => handleRemoveExpenseItem(item.id)}
                          className="text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-700 dark:hover:text-rose-400 cursor-pointer"
                          title="حذف هذا المصروف"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* STEP 2: Breakdown of Delivered Money by Payment Method */}
              <div className="md3-card bg-[var(--md-sys-color-surface-container-lowest)] p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Receipt className="h-4 w-4 text-[var(--md-sys-color-on-surface)]" />
                    <h4 className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                      2. اكتب المبالغ الموجودة معك حسب وسيلة الدفع
                    </h4>
                  </div>
                  <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-semibold">
                    عهدة بداية الوردية:{' '}
                    <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                      {formatCurrency(openingFloat, currency, dialect)}
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Cash in Drawer */}
                  <div className="md3-card bg-[var(--md-sys-color-surface-container-low)] p-3.5 space-y-1.5 border-emerald-300 dark:border-emerald-800/60">
                    <label
                      htmlFor="shift-actual-cash-input"
                      className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800 dark:text-emerald-300"
                    >
                      <Banknote className="h-4 w-4 shrink-0" />
                      <span>المبلغ الكاش (في الدرج)</span>
                    </label>
                    <p className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
                      اكتب إجمالي النقدية الكاش الموجودة معك الآن
                    </p>
                    <input
                      id="shift-actual-cash-input"
                      type="number"
                      min={0}
                      step="any"
                      value={cashEntered}
                      onChange={(e) => {
                        setCashEntered(e.target.value);
                        setValidationError('');
                      }}
                      placeholder="الكاش الفعلي (إجباري)"
                      className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-emerald-400 dark:border-emerald-700 px-3 text-base font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>

                  {/* Visa / Card Machine Total */}
                  <div className="md3-card bg-[var(--md-sys-color-surface-container-low)] p-3.5 space-y-1.5">
                    <label
                      htmlFor="shift-actual-visa-input"
                      className="flex items-center gap-1.5 text-xs font-extrabold text-sky-800 dark:text-sky-400"
                    >
                      <CreditCard className="h-4 w-4 shrink-0" />
                      <span>إجمالي الفيزا (الكارت)</span>
                    </label>
                    <p className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
                      إجمالي إيصالات ماكينة الفيزا / فوري
                    </p>
                    <input
                      id="shift-actual-visa-input"
                      type="number"
                      min={0}
                      step="any"
                      value={visaEntered}
                      onChange={(e) => setVisaEntered(e.target.value)}
                      placeholder="مثال: 1500"
                      className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-base font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>

                  {/* InstaPay & E-Wallets Total */}
                  <div className="md3-card bg-[var(--md-sys-color-surface-container-low)] p-3.5 space-y-1.5">
                    <label
                      htmlFor="shift-actual-instapay-input"
                      className="flex items-center gap-1.5 text-xs font-extrabold text-violet-700 dark:text-violet-400"
                    >
                      <Smartphone className="h-4 w-4 shrink-0" />
                      <span>إنستا باي / المحافظ</span>
                    </label>
                    <p className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
                      إجمالي تحويلات إنستا باي وفودافون كاش
                    </p>
                    <input
                      id="shift-actual-instapay-input"
                      type="number"
                      min={0}
                      step="any"
                      value={instapayEntered}
                      onChange={(e) => setInstapayEntered(e.target.value)}
                      placeholder="مثال: 1000"
                      className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-base font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                </div>
              </div>

              {/* STEP 3: Automatic Summary of Entered Amounts + Notes */}
              <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] p-4 sm:p-5 space-y-3 border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                      إجمالي المبالغ المدخلة للتسليم (كاش + فيزا + إنستا باي)
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
                      كاش:{' '}
                      <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                        {actualCash.toLocaleString('ar-EG')}
                      </span>{' '}
                      ج · فيزا:{' '}
                      <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                        {actualVisa.toLocaleString('ar-EG')}
                      </span>{' '}
                      ج · محافظ/إنستا:{' '}
                      <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                        {actualInstapay.toLocaleString('ar-EG')}
                      </span>{' '}
                      ج
                      {totalExpensesAndPayouts > 0 && (
                        <>
                          {' '}· مصاريف:{' '}
                          <span className="font-mono tabular-nums font-bold text-rose-600 dark:text-rose-300">
                            {totalExpensesAndPayouts.toLocaleString('ar-EG')}
                          </span>{' '}
                          ج
                        </>
                      )}
                    </div>
                  </div>
                  <div className="text-2xl font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(totalEnteredByCashier, currency, dialect)}
                  </div>
                </div>

                {/* If Owner is viewing directly, show live comparison */}
                {!isCashier && (
                  <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] grid grid-cols-3 gap-2.5 text-[11px]">
                    <div className="rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-2.5">
                      <span className="text-[var(--md-sys-color-on-surface-variant)] block">الكاش المطلوب بالدرج:</span>
                      <strong className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 block mt-0.5">
                        {formatCurrency(expectedCashInDrawer, currency, dialect)}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-2.5">
                      <span className="text-[var(--md-sys-color-on-surface-variant)] block">الفيزا المسجلة بالسيستم:</span>
                      <strong className="font-mono tabular-nums text-sky-600 dark:text-sky-300 block mt-0.5">
                        {formatCurrency(visaSales, currency, dialect)}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-2.5">
                      <span className="text-[var(--md-sys-color-on-surface-variant)] block">إنستا باي والمحافظ بالسيستم:</span>
                      <strong className="font-mono tabular-nums text-violet-600 dark:text-violet-300 block mt-0.5">
                        {formatCurrency(instapaySales, currency, dialect)}
                      </strong>
                    </div>
                  </div>
                )}

                <div>
                  <input
                    type="text"
                    aria-label="ملاحظات إضافية عند تسليم الوردية"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="ملاحظات إضافية عند تسليم الوردية (اختياري)..."
                    className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-xs font-semibold text-[var(--md-sys-color-on-surface)] placeholder-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {validationError && (
                <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 p-3.5 text-xs font-bold text-rose-800 dark:text-rose-200 flex items-center gap-2.5">
                  <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>{validationError}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--md-sys-color-outline-variant)]">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="h-10 px-5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleCloseShift}
                  className="h-10 px-6 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-opacity"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>تأكيد المبالغ وتقفيل الوردية</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
