// Drawer payout modal (petty-cash out + today's drawer-expense ledger with PIN-gated
// edit/reversal). Extracted verbatim from PosView.tsx (Phase 7, step 30): the modal
// JSX and its submit handler moved together; all state stays owned by PosView and is
// passed in, and the PIN checks + approver labels are the original expressions.
// Loaded on demand (React.lazy) from PosView so the POS main chunk stays lean.
import React, { useEffect, useState } from 'react';
import { CheckCircle2, Edit3, Plus, Trash2, Wallet, X } from 'lucide-react';
import type { AuditLogEntry, Currency, Dialect, Expense, UserRole } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { verifyPinInput } from '../../utils/securityEngine';

export interface DrawerPayoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  shiftDrawerExpenses: Expense[];
  currency: Currency;
  dialect: Dialect;
  canPayoutDirectly: boolean;
  userRole: UserRole;
  cashierName: string;
  adminPin: string;
  managerPin: string;
  emitAuditLog?: (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => void;
  onRecordDrawerPayout?: (title: string, amount: number, paidTo: string, reason: string) => void;
  onAddDrawerPayout?: (amount: number, reason: string, paidTo?: string, approvedByLabel?: string) => void;
  onEditDrawerPayout?: (
    expenseId: string,
    newAmount: number,
    newTitle: string,
    reason: string,
    approvedByLabel: string,
  ) => void;
  onDeleteDrawerPayout?: (expenseId: string, reason: string, approvedByLabel: string) => void;
}

export function DrawerPayoutModal(props: DrawerPayoutModalProps) {
  const {
    isOpen: isPayoutModalOpen,
    shiftDrawerExpenses,
    currency,
    dialect,
    canPayoutDirectly,
    userRole,
    cashierName,
    adminPin,
    managerPin,
    emitAuditLog,
    onRecordDrawerPayout,
    onAddDrawerPayout,
    onEditDrawerPayout,
    onDeleteDrawerPayout,
  } = props;

  // Petty Cash / Drawer Payout Modal State
  const [payoutTitle, setPayoutTitle] = useState('');
  const [payoutAmount, setPayoutAmount] = useState<string>('');
  const [payoutPaidTo, setPayoutPaidTo] = useState('');
  const [payoutPin, setPayoutPin] = useState('');
  const [payoutError, setPayoutError] = useState('');
  const [payoutSuccessMsg, setPayoutSuccessMsg] = useState('');

  // Drawer Expense Correction / Cancellation State (لو الكاشير غلط في المبلغ بعد ما سمع في الإدارة)
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [editExpenseMode, setEditExpenseMode] = useState<'edit' | 'delete'>('edit');
  const [editExpenseAmount, setEditExpenseAmount] = useState<string>('');
  const [editExpenseTitle, setEditExpenseTitle] = useState<string>('');
  const [editExpenseReason, setEditExpenseReason] = useState<string>('خطأ كتابي في إدخال الرقم');
  const [editExpensePin, setEditExpensePin] = useState<string>('');
  const [editExpenseError, setEditExpenseError] = useState<string>('');

  const closeModal = () => {
    props.onClose();
    setEditingExpenseId(null);
    setPayoutSuccessMsg('');
  };

  // The open button in PosView previously cleared payoutError before opening;
  // mirror that here so every (re)open starts with a clean error slot.
  useEffect(() => {
    if (isPayoutModalOpen) setPayoutError('');
  }, [isPayoutModalOpen]);

const handlePayoutSubmit = (e: React.FormEvent) => {
  e.preventDefault();
  const amt = parseFloat(payoutAmount);
  if (!payoutTitle.trim() || isNaN(amt) || amt <= 0) {
    setPayoutError('يرجى كتابة بيان المصروف ومبلغ صحيح أكبر من صفر');
    return;
  }
  const isValidPayoutPin =
    verifyPinInput(payoutPin, adminPin, 'admin') ||
    verifyPinInput(payoutPin, managerPin, 'manager');
  if (!canPayoutDirectly && !isValidPayoutPin) {
    setPayoutError('باسورد مدير الفرع غير صحيح! لا يمكن سحب نقدية من الدرج بدون موافقة المدير');
    return;
  }
  const payoutApproverLabel =
    userRole === 'admin'
      ? 'مالك النشاط (بشكل مباشر)'
      : userRole === 'manager' && canPayoutDirectly
      ? 'مدير الفرع المناوب (بشكل مباشر)'
      : userRole === 'cashier' && canPayoutDirectly
      ? `صلاحية كاشير مفعلة (${cashierName})`
      : verifyPinInput(payoutPin, adminPin, 'admin')
      ? 'مالك النشاط (PIN المالك)'
      : 'مدير الفرع المناوب (PIN المدير)';
  if (onRecordDrawerPayout) {
    onRecordDrawerPayout(
      payoutTitle.trim(),
      amt,
      payoutPaidTo.trim() || 'مشتريات سريعة للبار',
      'صرف نثرية من درج الكاشير بموافقة المدير'
    );
  } else if (onAddDrawerPayout) {
    onAddDrawerPayout(
      amt,
      payoutTitle.trim(),
      payoutPaidTo.trim() || 'مشتريات سريعة للفرع',
      payoutApproverLabel
    );
  }
  if (emitAuditLog) {
    emitAuditLog({
      actionType: 'drawer_payout',
      title: `صرف نثرية من الدرج: ${payoutTitle.trim()}`,
      details: `المستلم: ${payoutPaidTo.trim() || 'مشتريات طارئة'}`,
      reason: 'بموافقة المدير (PIN)',
      cashierName,
      approvedBy: payoutApproverLabel,
      amountImpact: amt,
    });
  }
  setPayoutTitle('');
  setPayoutAmount('');
  setPayoutPaidTo('');
  setPayoutPin('');
  setPayoutError('');
  setPayoutSuccessMsg(
    `تم تسجيل مصروف (${payoutTitle.trim()}) بقيمة ${amt} ج.م وخصمه من الدرج بنجاح. يمكنك مراجعته أو تصحيح مبلغه من السجل بالأسفل.`
  );
};

  if (!isPayoutModalOpen) return null;

  return (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
    onClick={() => {
      closeModal();
      setEditingExpenseId(null);
      setPayoutSuccessMsg('');
    }}
    dir="rtl"
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label="مصروفات الدرج اليومية وتصحيح المبالغ المسجلة"
      className="w-full max-w-xl max-h-[92vh] flex flex-col rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-2xl text-xs overflow-hidden my-auto"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 bg-[var(--md-sys-color-surface-container-low)] border-b border-[var(--md-sys-color-outline-variant)] shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-[var(--md-sys-color-on-surface)] text-sm">
              مصروفات الدرج اليومية وتصحيح المبالغ المسجلة
            </h3>
            <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
              سجّل مصروفات اليوم من الدرج، أو صحّح أي مبلغ أُدخل بالخطأ حتى بعد تسميعه في الإدارة
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label="إغلاق"
          onClick={() => {
            closeModal();
            setEditingExpenseId(null);
            setPayoutSuccessMsg('');
          }}
          className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center transition cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-5 space-y-5 overflow-y-auto flex-1">
        {payoutSuccessMsg && (
          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/40 border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)] font-bold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] shrink-0" />
              <span>{payoutSuccessMsg}</span>
            </div>
            <button
              type="button"
              aria-label="إغلاق التنبيه"
              onClick={() => setPayoutSuccessMsg('')}
              className="text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] hover:opacity-80 p-1 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* 1. Form to Add New Drawer Expense */}
        <form
          onSubmit={handlePayoutSubmit}
          className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-[var(--md-sys-color-on-surface)] text-xs flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]" />
              <span>تسجيل مصروف جديد خارج من الدرج الآن:</span>
            </h4>
            <span className="text-[10px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
              يُخصم آلياً من نقدية الدرج ويسمّع في الإدارة
            </span>
          </div>

          <div>
            <label htmlFor="pos-payout-title" className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
              بيان المصروف (صرفت في إيه؟):
            </label>
            <input
              id="pos-payout-title"
              type="text"
              required
              placeholder="مثال: شراء ثلج للبار / لبن طازج / أكياس سفري / صيانة"
              value={payoutTitle}
              onChange={(e) => setPayoutTitle(e.target.value)}
              className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] font-bold focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="pos-payout-amount" className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                المبلغ المسحوب (ج.م):
              </label>
              <input
                id="pos-payout-amount"
                type="number"
                min="1"
                step="any"
                required
                placeholder="150"
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] font-mono font-bold tabular-nums text-sm focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label htmlFor="pos-payout-paid-to" className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                المستلم / المورد (اختياري):
              </label>
              <input
                id="pos-payout-paid-to"
                type="text"
                placeholder="اسم المستلم أو المورد"
                value={payoutPaidTo}
                onChange={(e) => setPayoutPaidTo(e.target.value)}
                className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] font-bold focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
          </div>

          {!canPayoutDirectly && (
            <div>
              <label htmlFor="pos-payout-pin" className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                باسورد مدير الفرع أو المالك لاعتماد السحب من الدرج (PIN):
              </label>
              <input
                id="pos-payout-pin"
                type="password"
                maxLength={6}
                required
                placeholder="••••"
                value={payoutPin}
                onChange={(e) => setPayoutPin(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-on-tertiary-container)]/70 px-3 py-2 text-center font-mono text-base tracking-widest text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
          )}

          {payoutError && (
            <div className="p-2.5 rounded-xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/40 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] font-bold">
              {payoutError}
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold transition cursor-pointer"
            >
              + تأكيد الصرف وخصمه من الدرج
            </button>
          </div>
        </form>

        {/* 2. Live Ledger of Today's Recorded Drawer Expenses with Edit/Correction & Reversal */}
        <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--md-sys-color-outline-variant)] pb-2.5">
            <div>
              <h4 className="font-bold text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm flex items-center gap-1.5 tabular-nums">
                <span>سجل مصروفات الدرج المسجلة اليوم ({shiftDrawerExpenses.length})</span>
              </h4>
              <p className="text-[10px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                لو غلطت في رقم بعد ما سمع في الإدارة، اضغط «تصحيح المبلغ» أو «إلغاء واسترداد للدرج» وهيعدّل الدرج والإدارة معاً فوراً
              </p>
            </div>
            <div className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/40 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] font-bold font-mono tabular-nums text-xs">
              الإجمالي: {formatCurrency(shiftDrawerExpenses.reduce((s, e) => s + e.amount, 0), currency, dialect)}
            </div>
          </div>

          {shiftDrawerExpenses.length === 0 ? (
            <div className="py-6 text-center text-[var(--md-sys-color-on-surface-variant)] font-bold text-xs bg-[var(--md-sys-color-surface-container-lowest)] rounded-xl border border-dashed border-[var(--md-sys-color-outline-variant)]">
              لا توجد مصروفات مسجلة من درج الكاشير حتى الآن في هذه الوردية.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-0.5">
              {shiftDrawerExpenses.map((exp) => {
                const isBeingEdited = editingExpenseId === exp.id;
                const cleanDisplayTitle = exp.title.replace(/^نثرية من درج الكاشير:\s*/, '');
                return (
                  <div
                    key={exp.id}
                    className={`rounded-2xl border p-3 transition-all ${
                      isBeingEdited
                        ? 'border-[var(--md-sys-color-on-tertiary-container)] bg-[var(--md-sys-color-tertiary-container)]/40 dark:bg-[var(--md-sys-color-tertiary-container)]/30'
                        : 'border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="font-bold text-[var(--md-sys-color-on-surface)] text-xs flex items-center gap-1.5 flex-wrap">
                          <span>{exp.title}</span>
                          {exp.isEdited && exp.originalAmount !== undefined && (
                            <span className="px-2 py-0.5 rounded-full bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/50 border border-[var(--md-sys-color-on-tertiary-container)] dark:border-[var(--md-sys-color-on-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] text-[10px] font-bold tabular-nums">
                              تم تصحيحه (كان {exp.originalAmount} ج.م)
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                          {exp.paidTo ? `المستلم: ${exp.paidTo} · ` : ''}
                          الاعتماد: {exp.approvedBy}
                          {exp.lastEditedAt ? ` · آخر تعديل: ${exp.lastEditedAt}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                        <span className="font-mono font-bold tabular-nums text-sm text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] bg-[var(--md-sys-color-surface-container-low)] px-2.5 py-1 rounded-xl border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60">
                          {formatCurrency(exp.amount, currency, dialect)}
                        </span>

                        <button
                          type="button"
                          onClick={() => {
                            if (isBeingEdited && editExpenseMode === 'edit') {
                              setEditingExpenseId(null);
                              return;
                            }
                            setEditingExpenseId(exp.id);
                            setEditExpenseMode('edit');
                            setEditExpenseAmount(String(exp.amount));
                            setEditExpenseTitle(cleanDisplayTitle);
                            setEditExpenseReason('خطأ كتابي في إدخال الرقم');
                            setEditExpensePin('');
                            setEditExpenseError('');
                          }}
                          className="px-2.5 py-1.5 rounded-full bg-[var(--hesba-warn)]/15 hover:bg-[var(--hesba-warn)] text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] hover:text-white border border-[var(--md-sys-color-on-tertiary-container)]/50 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
                          title="تصحيح المبلغ إذا تم إدخاله بالخطأ"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>تصحيح المبلغ</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (isBeingEdited && editExpenseMode === 'delete') {
                              setEditingExpenseId(null);
                              return;
                            }
                            setEditingExpenseId(exp.id);
                            setEditExpenseMode('delete');
                            setEditExpenseReason('تم تسجيل المصروف مرتين بالخطأ');
                            setEditExpensePin('');
                            setEditExpenseError('');
                          }}
                          className="px-2.5 py-1.5 rounded-full bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/40 hover:bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] hover:text-white border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
                          title="إلغاء المصروف واسترداد قيمته لدرج الكاشير"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>إلغاء</span>
                        </button>
                      </div>
                    </div>

                    {/* Inline Correction / Cancellation Box */}
                    {isBeingEdited && (
                      <div className="mt-3 pt-3 border-t border-[var(--md-sys-color-on-tertiary-container)]/60 dark:border-[var(--md-sys-color-on-tertiary-container)]/60 space-y-2.5 bg-[var(--md-sys-color-surface-container-low)] rounded-xl p-3 border">
                        {editExpenseMode === 'edit' ? (
                          <>
                            <div className="flex items-center justify-between text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] font-bold text-[11px]">
                              <span className="tabular-nums">
                                تصحيح مبلغ المصروف (المسجل حالياً: {exp.amount} ج.م)
                              </span>
                              <span className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
                                سيتم تعديل الدرج وتقرير الإدارة تلقائياً
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <label htmlFor="pos-edit-expense-amount" className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                                  المبلغ الصحيح الفعلي (ج.م):
                                </label>
                                <input
                                  id="pos-edit-expense-amount"
                                  type="number"
                                  min="1"
                                  step="any"
                                  value={editExpenseAmount}
                                  onChange={(e) => setEditExpenseAmount(e.target.value)}
                                  className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border-2 border-[var(--md-sys-color-on-tertiary-container)] px-3 py-1.5 font-mono font-bold tabular-nums text-sm text-[var(--md-sys-color-on-surface)] focus:outline-none"
                                />
                              </div>
                              <div>
                                <label htmlFor="pos-edit-expense-title" className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                                  البيان الصحيح:
                                </label>
                                <input
                                  id="pos-edit-expense-title"
                                  type="text"
                                  value={editExpenseTitle}
                                  onChange={(e) => setEditExpenseTitle(e.target.value)}
                                  className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-1.5 font-bold text-xs text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                                />
                              </div>
                            </div>

                            <div>
                              <label htmlFor="pos-edit-expense-reason" className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                                سبب التصحيح (يُحفظ في سجل الرقابة):
                              </label>
                              <div className="flex flex-wrap gap-1 mb-1.5">
                                {[
                                  'خطأ كتابي في إدخال الرقم',
                                  'تعديل قيمة فاتورة المورد',
                                  'إرجاع جزء من المشتريات للدرج',
                                ].map((rChip) => (
                                  <button
                                    key={rChip}
                                    type="button"
                                    onClick={() => setEditExpenseReason(rChip)}
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                                      editExpenseReason === rChip
                                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-transparent'
                                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-high)]'
                                    }`}
                                  >
                                    {rChip}
                                  </button>
                                ))}
                              </div>
                              <input
                                id="pos-edit-expense-reason"
                                type="text"
                                value={editExpenseReason}
                                onChange={(e) => setEditExpenseReason(e.target.value)}
                                placeholder="اكتب سبب تعديل المبلغ..."
                                className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-1.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                              />
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] font-bold text-[11px] tabular-nums">
                              إلغاء هذا المصروف ({exp.amount} ج.م) واسترداد مبلغه لرصيد الدرج وإلغاؤه من الإدارة:
                            </div>
                            <div>
                              <label htmlFor="pos-delete-expense-reason" className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                                سبب الإلغاء:
                              </label>
                              <div className="flex flex-wrap gap-1 mb-1.5">
                                {[
                                  'تم تسجيل المصروف مرتين بالخطأ',
                                  'إلغاء عملية الشراء وإعادة الكاش للدرج',
                                  'إدخال مصروف بالخطأ',
                                ].map((rChip) => (
                                  <button
                                    key={rChip}
                                    type="button"
                                    onClick={() => setEditExpenseReason(rChip)}
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                                      editExpenseReason === rChip
                                        ? 'bg-[var(--md-sys-color-error)] text-white border-[var(--md-sys-color-error)]'
                                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-high)]'
                                    }`}
                                  >
                                    {rChip}
                                  </button>
                                ))}
                              </div>
                              <input
                                id="pos-delete-expense-reason"
                                type="text"
                                value={editExpenseReason}
                                onChange={(e) => setEditExpenseReason(e.target.value)}
                                className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-1.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                              />
                            </div>
                          </>
                        )}

                        {!canPayoutDirectly && (
                          <div>
                            <label htmlFor="pos-edit-expense-pin" className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                              باسورد مدير الفرع أو المالك لاعتماد التصحيح:
                            </label>
                            <input
                              id="pos-edit-expense-pin"
                              type="password"
                              maxLength={6}
                              placeholder="••••"
                              value={editExpensePin}
                              onChange={(e) =>
                                setEditExpensePin(e.target.value.replace(/\D/g, ''))
                              }
                              className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-on-tertiary-container)]/70 px-3 py-1.5 text-center font-mono text-sm tracking-widest text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                            />
                          </div>
                        )}

                        {editExpenseError && (
                          <div className="p-2 rounded-xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/40 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] font-bold text-[11px]">
                            {editExpenseError}
                          </div>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingExpenseId(null)}
                            className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] font-bold text-[11px] cursor-pointer"
                          >
                            تراجع
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const isPinOk =
                                canPayoutDirectly ||
                                verifyPinInput(editExpensePin, adminPin, 'admin') ||
                                verifyPinInput(editExpensePin, managerPin, 'manager');
                              if (!isPinOk) {
                                setEditExpenseError(
                                  'باسورد المدير أو المالك غير صحيح لاعتماد تعديل المصروف!'
                                );
                                return;
                              }
                              const approverLbl =
                                userRole === 'admin'
                                  ? 'مالك النشاط (بشكل مباشر)'
                                  : userRole === 'manager' && canPayoutDirectly
                                  ? 'مدير الفرع المناوب (بشكل مباشر)'
                                  : canPayoutDirectly
                                  ? `صلاحية كاشير مفعلة (${cashierName})`
                                  : verifyPinInput(editExpensePin, adminPin, 'admin')
                                  ? 'مالك النشاط (PIN المالك)'
                                  : 'مدير الفرع المناوب (PIN المدير)';

                              if (editExpenseMode === 'edit') {
                                const parsedNewAmt = parseFloat(editExpenseAmount);
                                if (isNaN(parsedNewAmt) || parsedNewAmt <= 0) {
                                  setEditExpenseError(
                                    'يرجى إدخال المبلغ الصحيح أكبر من صفر!'
                                  );
                                  return;
                                }
                                const nextTitle = editExpenseTitle.trim()
                                  ? `نثرية من درج الكاشير: ${editExpenseTitle.trim()}`
                                  : exp.title;
                                if (onEditDrawerPayout) {
                                  onEditDrawerPayout(
                                    exp.id,
                                    parsedNewAmt,
                                    nextTitle,
                                    editExpenseReason,
                                    approverLbl
                                  );
                                }
                                setPayoutSuccessMsg(
                                  `تم تصحيح مبلغ المصروف من ${exp.amount} ج.م إلى ${parsedNewAmt} ج.م وتحديث رصيد الدرج والإدارة فوراً!`
                                );
                              } else {
                                if (onDeleteDrawerPayout) {
                                  onDeleteDrawerPayout(
                                    exp.id,
                                    editExpenseReason,
                                    approverLbl
                                  );
                                }
                                setPayoutSuccessMsg(
                                  `تم إلغاء المصروف (${exp.amount} ج.م) واسترداد المبلغ لرصيد درج الكاشير وإلغاؤه من الإدارة!`
                                );
                              }
                              setEditingExpenseId(null);
                            }}
                            className={`px-4 py-1.5 rounded-full text-white font-bold text-[11px] cursor-pointer ${
                              editExpenseMode === 'edit'
                                ? 'bg-[var(--hesba-warn)] hover:bg-[var(--md-sys-color-tertiary-container)]'
                                : 'bg-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error)]'
                            }`}
                          >
                            {editExpenseMode === 'edit'
                              ? 'اعتماد التصحيح وتحديث الدرج والإدارة'
                              : 'تأكيد الإلغاء واسترداد المبلغ للدرج'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="px-5 py-3 bg-[var(--md-sys-color-surface-container-low)] border-t border-[var(--md-sys-color-outline-variant)] flex justify-end shrink-0">
        <button
          type="button"
          onClick={() => {
            closeModal();
            setEditingExpenseId(null);
            setPayoutSuccessMsg('');
          }}
          className="px-5 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs cursor-pointer"
        >
          إغلاق النافذة
        </button>
      </div>
    </div>
  </div>
  );
}
