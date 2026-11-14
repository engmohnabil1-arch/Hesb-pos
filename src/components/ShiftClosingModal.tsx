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
import { formatCurrency } from '../utils/formatters';
import { printHtmlDocumentViaIframe } from '../utils/directPrinter';
import { formatHijriDate } from '../utils/taxAndEInvoicingEngine';
import { verifyPinInput } from '../utils/securityEngine';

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
  onConfirmCloseShift: (report: ShiftZReport) => void;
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
  adminPin = '1234',
  managerPin = '2222',
  canPayoutDirectly = false,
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
  const [copiedZWhatsapp, setCopiedZWhatsapp] = useState(false);
  const [ownerWaPhone] = useState<string>(() => {
    return localStorage.getItem('hisba_owner_whatsapp') || '201000000000';
  });

  if (!isOpen) return null;

  const isCashier = userRole === 'cashier';

  // Calculate Shift Expected Totals from System Orders (Used for Owner Report)
  const completedOrders = orders.filter((o) => o.status === 'completed');

  const cashSales = completedOrders.reduce((sum, o) => {
    if (o.paymentMethod === 'cash') return sum + o.total;
    if (o.paymentMethod === 'split') return sum + (o.splitCashAmount ?? o.total / 2);
    if (o.paymentMethod === 'credit') return sum + (o.paidAmount ?? 0);
    return sum;
  }, 0);

  const visaSales = completedOrders
    .filter(
      (o) =>
        o.paymentMethod === 'card' ||
        o.paymentMethod === 'fawry' ||
        o.paymentMethod === 'apple_pay' ||
        o.paymentMethod === 'split'
    )
    .reduce(
      (sum, o) =>
        sum + (o.paymentMethod === 'split' ? (o.splitCardAmount ?? o.total / 2) : o.total),
      0
    );

  const instapaySales = completedOrders
    .filter(
      (o) =>
        o.paymentMethod === 'instapay' ||
        o.paymentMethod === 'vodafone_cash' ||
        o.paymentMethod === 'mobile_wallet'
    )
    .reduce((sum, o) => sum + o.total, 0);

  const totalShiftSales = cashSales + visaSales + instapaySales;

  // Add expense item handler
  const handleAddExpenseItem = () => {
    setValidationError('');
    const amt = Math.max(0, parseFloat(draftExpenseAmount) || 0);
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
      { id: `exp-${Date.now()}-${Math.random()}`, amount: amt, reason },
    ]);
    setDraftExpenseAmount('');
    setDraftExpenseReason('');
    setNoExpensesConfirmed(false);
  };

  const handleRemoveExpenseItem = (id: string) => {
    setExpenseItems((prev) => prev.filter((item) => item.id !== id));
  };

  // Parsed Cashier Inputs (includes both added expense items + any un-added draft amount)
  const pendingDraftExpense = Math.max(0, parseFloat(draftExpenseAmount) || 0);
  const listedExpensesTotal = expenseItems.reduce((sum, i) => sum + i.amount, 0);
  const parsedExtraExpenses = listedExpensesTotal + pendingDraftExpense;
  const totalExpensesAndPayouts = drawerPayoutsTotal + parsedExtraExpenses;

  const combinedExpensesSummary = [
    ...expenseItems.map((i) => `${i.reason} (${i.amount} ج)`),
    ...(pendingDraftExpense > 0
      ? [`${draftExpenseReason.trim() || 'مصاريف نثرية'} (${pendingDraftExpense} ج)`]
      : []),
  ].join(' + ');

  const actualCash = Math.max(0, parseFloat(cashEntered) || 0);
  const actualVisa = Math.max(0, parseFloat(visaEntered) || 0);
  const actualInstapay = Math.max(0, parseFloat(instapayEntered) || 0);
  const totalEnteredByCashier = actualCash + actualVisa + actualInstapay;

  // Expected Amounts vs Cashier Entered Amounts
  const expectedCashInDrawer = openingFloat + cashSales - totalExpensesAndPayouts;
  const cashDiff = actualCash - expectedCashInDrawer;
  const visaDiff = actualVisa - visaSales;
  const instapayDiff = actualInstapay - instapaySales;

  const totalExpectedAll = expectedCashInDrawer + visaSales + instapaySales;
  const totalDiffAll = totalEnteredByCashier - totalExpectedAll;

  const handleCloseShift = () => {
    setValidationError('');

    // 1. Validate draft expense has a reason if amount > 0
    if (pendingDraftExpense > 0 && !draftExpenseReason.trim()) {
      setValidationError(
        `كتبت مبلغ مصروف (${pendingDraftExpense} ج.م) بدون كتابة السبب! اكتب بيان المصروف أو امسح المبلغ.`
      );
      return;
    }

    // 2. Validate that cashier either entered expenses OR confirmed "No Expenses"
    const hasAnyExpensesRecorded =
      expenseItems.length > 0 || pendingDraftExpense > 0 || drawerPayoutsTotal > 0;
    if (!hasAnyExpensesRecorded && !noExpensesConfirmed) {
      setValidationError(
        'يجب أولاً تسجيل مصاريف الوردية الخارجة من الدرج، أو الضغط على زر «لا توجد مصاريف في هذه الوردية» في البند رقم (1).'
      );
      return;
    }

    // 3. Validate that Cashier explicitly entered the Cash in Drawer!
    if (cashEntered.trim() === '') {
      setValidationError(
        'لا يمكن تقفيل الوردية قبل كتابة المبلغ الكاش الفعلي الموجود في الدرج في البند رقم (2)!'
      );
      return;
    }

    const newReport: ShiftZReport = {
      id: `z-${Date.now()}`,
      shiftNumber: `SH-${Math.floor(1000 + Math.random() * 9000)}`,
      date: new Date().toLocaleString('ar-EG', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
      branch: currentBranch.name,
      cashierName,
      openingCash: openingFloat,
      drawerPayouts: totalExpensesAndPayouts,
      extraExpensesTitle: combinedExpensesSummary || undefined,
      expectedCash: expectedCashInDrawer,
      actualCashCounted: actualCash,
      difference: cashDiff,
      visaTotal: visaSales,
      actualVisaCounted: actualVisa,
      visaDifference: visaDiff,
      instapayTotal: instapaySales,
      actualInstapayCounted: actualInstapay,
      instapayDifference: instapayDiff,
      totalExpectedAllMethods: totalExpectedAll,
      totalActualAllMethods: totalEnteredByCashier,
      totalDifferenceAllMethods: totalDiffAll,
      ordersCount: completedOrders.length,
      totalShiftSales,
      notes:
        notes.trim() ||
        (combinedExpensesSummary
          ? `مصاريف الوردية: ${combinedExpensesSummary}`
          : 'تقفيل وتسليم الوردية اليومية'),
    };

    onConfirmCloseShift(newReport);
    setSubmitted(true);
  };

  const resetAndClose = () => {
    setSubmitted(false);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
      dir="rtl"
      onClick={() => {
        if (!submitted) resetAndClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تقفيل الوردية وتسليم الإيراد"
        className="w-full max-w-2xl rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden text-slate-900 my-auto max-h-[94vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Header (No mention of "Blind" or "Secret") */}
        <div className="bg-slate-50 px-5 py-4 flex items-center justify-between border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900">
                تقفيل الوردية وتسليم الإيراد
              </h3>
              <p className="text-xs text-slate-600">
                الكاشير: <span className="text-slate-900 font-semibold">{cashierName}</span> ·{' '}
                {currentBranch.name}
              </p>
            </div>
          </div>
          {!submitted && (
            <button
              type="button"
              aria-label="إغلاق"
              onClick={resetAndClose}
              className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {submitted ? (
            <div className="py-5 text-center space-y-4">
              <div className="h-14 w-14 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h4 className="text-lg font-bold text-slate-900">
                تم تسجيل تقفيل الوردية بنجاح
              </h4>

              {/* Summary of what the cashier entered */}
              <div className="max-w-md mx-auto rounded-xl bg-slate-50 border border-slate-200 p-4 text-right space-y-2 text-xs">
                <div className="font-bold text-slate-900 border-b border-slate-200 pb-2">
                  بيان المبالغ التي تم تسليمها في الوردية:
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 inline-flex items-center gap-1.5">
                    <Banknote className="h-3.5 w-3.5 text-emerald-700" />
                    <span>المبلغ الكاش المسلَّم:</span>
                  </span>
                  <strong className="font-mono tabular-nums text-slate-900">
                    {formatCurrency(actualCash, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 inline-flex items-center gap-1.5">
                    <CreditCard className="h-3.5 w-3.5 text-sky-700" />
                    <span>إجمالي إيصالات الفيزا:</span>
                  </span>
                  <strong className="font-mono tabular-nums text-sky-800">
                    {formatCurrency(actualVisa, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 inline-flex items-center gap-1.5">
                    <Smartphone className="h-3.5 w-3.5 text-violet-700" />
                    <span>إجمالي إنستا باي والمحافظ:</span>
                  </span>
                  <strong className="font-mono tabular-nums text-violet-700">
                    {formatCurrency(actualInstapay, currency, dialect)}
                  </strong>
                </div>
                {totalExpensesAndPayouts > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600 inline-flex items-center gap-1.5">
                      <Receipt className="h-3.5 w-3.5 text-rose-700" />
                      <span>إجمالي المصاريف والنثرية:</span>
                    </span>
                    <strong className="font-mono tabular-nums text-rose-700">
                      {formatCurrency(totalExpensesAndPayouts, currency, dialect)}
                    </strong>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold">
                  <span className="text-emerald-800">إجمالي المسلَّم (كاش + فيزا + محافظ):</span>
                  <span className="font-mono tabular-nums text-emerald-800">
                    {formatCurrency(totalEnteredByCashier, currency, dialect)}
                  </span>
                </div>
              </div>

              {/* Local Offline Backup Reassurance */}
              <div className="max-w-md mx-auto rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-right flex items-center gap-2.5 text-xs text-emerald-900">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                <div>
                  <strong>تم تأمين البيانات محلياً:</strong> تم حفظ لقطة مؤمنة داخل الخزنة المحلية وتنزيل نسخة احتياطية (.json) على جهازك للأمان التام بدون نت.
                </div>
              </div>

              {/* Owner Instant Preview if Admin is the one closing */}
              {!isCashier && (
                <div className="max-w-md mx-auto p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                  <div className="font-semibold text-slate-600">
                    نتيجة المطابقة الفورية (تظهر للمدير فقط):
                  </div>
                  {Math.abs(totalDiffAll) < 0.01 ? (
                    <div className="text-emerald-800 font-bold text-sm">
                      الوردية مطابقة ومظبوطة 100%
                    </div>
                  ) : totalDiffAll < 0 ? (
                    <div className="text-rose-700 font-bold text-sm">
                      يوجد عجز إجمالي قدره:{' '}
                      <span className="font-mono tabular-nums">
                        {formatCurrency(Math.abs(totalDiffAll), currency, dialect)}
                      </span>
                    </div>
                  ) : (
                    <div className="text-slate-900 font-bold text-sm">
                      توجد زيادة إجمالية قدرها:{' '}
                      <span className="font-mono tabular-nums">
                        {formatCurrency(totalDiffAll, currency, dialect)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* 1-Click Send Z-Report to Owner's WhatsApp */}
              <div className="max-w-md mx-auto rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5 text-right space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                    <MessageCircle className="h-4 w-4 text-emerald-700" />
                    <span>إرسال ملخص تقفيل الوردية لواتساب المالك:</span>
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <a
                    href={`https://wa.me/${ownerWaPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
                      [
                        `🔒 *تقرير تقفيل الوردية (Z-Report) — ${currentBranch.name}*`,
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
                    className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>إرسال لواتساب المالك</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      const msg = [
                        `🔒 *تقرير تقفيل الوردية (Z-Report) — ${currentBranch.name}*`,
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
                    className="py-2.5 px-3 rounded-lg bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-900 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedZWhatsapp ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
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
                    const totalVat = completedOrders.reduce((sum, o) => sum + (o.taxAmount || 0), 0);
                    const totalService = completedOrders.reduce((sum, o) => sum + (o.serviceChargeAmount || 0), 0);
                    const totalExempt = completedOrders.reduce((sum, o) => sum + (o.taxExemptAmount || 0), 0);
                    const refundedOrders = orders.filter((o) => o.status === 'refunded');
                    const totalRefunds = refundedOrders.reduce((sum, o) => sum + o.total, 0);
                    const creditNotesCount = refundedOrders.filter((o) => o.creditNoteNumber).length;
                    const hijriDate = formatHijriDate(new Date(), 'ar');

                    const zHtml = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"/><style>@page{size:80mm auto;margin:0}body{width:76mm;margin:0 auto;padding:8px;font-family:Tahoma,Arial,sans-serif;font-size:12px;color:#000;background:#fff}h2{text-align:center;margin:0 0 4px;font-size:14px;font-weight:700}.sub{text-align:center;font-size:10px;color:#555;margin-bottom:6px}.sec{border-top:1px solid #000;padding-top:4px;margin-top:4px;font-size:11px;font-weight:bold;text-align:center;background:#f3f3f3}.r{display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dashed #ccc;font-size:11px}.rb{display:flex;justify-content:space-between;padding:3px 0;font-weight:700;border-bottom:1px solid #000;font-size:12px}</style></head><body><h2>تقرير Z اليومي لإغلاق الوردية</h2><div class="sub">مصلحة الضرائب وهيئة الزكاة — إشعار إغلاق معتمد</div><div class="r"><span>الفرع:</span><span>${currentBranch.name}</span></div><div class="r"><span>التاريخ الميلادي:</span><span>${new Date().toLocaleDateString('ar-EG')}</span></div><div class="r"><span>التقويم الهجري:</span><span>${hijriDate}</span></div><div class="r"><span>الكاشير:</span><span>${cashierName}</span></div><div class="r"><span>عدد الفواتير الصادرة:</span><span>${completedOrders.length} فاتورة</span></div><div class="sec">متحصلات وسائل الدفع</div><div class="r"><span>الكاش بالدرج:</span><span>${formatCurrency(actualCash, currency, dialect)}</span></div><div class="r"><span>فيزا وماكينات:</span><span>${formatCurrency(actualVisa, currency, dialect)}</span></div><div class="r"><span>إنستا باي ومحافظ:</span><span>${formatCurrency(actualInstapay, currency, dialect)}</span></div><div class="r"><span>المصاريف والنثرية:</span><span>-${formatCurrency(totalExpensesAndPayouts, currency, dialect)}</span></div><div class="sec">الوعاء الضريبي والخدمة</div><div class="r"><span>ضريبة القيمة المضافة:</span><span>${formatCurrency(totalVat, currency, dialect)}</span></div>${totalService > 0 ? `<div class="r"><span>خدمة صالة / مطاعم:</span><span>${formatCurrency(totalService, currency, dialect)}</span></div>` : ''}${totalExempt > 0 ? `<div class="r"><span>مبيعات معفاة (0%):</span><span>${formatCurrency(totalExempt, currency, dialect)}</span></div>` : ''}${refundedOrders.length > 0 ? `<div class="sec">المرتجعات والإشعارات الدائنة</div><div class="r"><span>فواتير مرتجعة (${refundedOrders.length}):</span><span>-${formatCurrency(totalRefunds, currency, dialect)}</span></div><div class="r"><span>إشعارات دائنة معتمدة:</span><span>${creditNotesCount} إشعار</span></div>` : ''}<div class="rb" style="font-size:13px;border-top:2px solid #000;margin-top:5px;padding-top:5px"><span>صافي تسليم الوردية:</span><span>${formatCurrency(totalEnteredByCashier, currency, dialect)}</span></div><div style="text-align:center;font-size:10px;margin-top:8px;border-top:1px dashed #aaa;padding-top:4px">تم التدقيق والإقفال الضريبي بنجاح</div></body></html>`;
                    printHtmlDocumentViaIframe(zHtml);
                  }}
                  className="px-5 py-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-900 font-semibold text-xs flex items-center gap-2 border border-slate-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Printer className="h-4 w-4 text-slate-700" />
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
                  className="px-6 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{isCashier ? 'إنهاء الوردية والخروج' : 'تم وإغلاق'}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* STEP 1: Expenses & Petty Cash Before Closing */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Wallet className="h-4 w-4 text-rose-700" />
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                      1. سجل المصاريف الخارجة من الدرج (إجباري قبل التقفيل)
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    {totalExpensesAndPayouts > 0 ? (
                      <span className="rounded-md bg-rose-50 border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
                        إجمالي المصاريف:{' '}
                        <span className="font-mono tabular-nums">
                          {formatCurrency(totalExpensesAndPayouts, currency, dialect)}
                        </span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setNoExpensesConfirmed(!noExpensesConfirmed);
                          setValidationError('');
                        }}
                        className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                          noExpensesConfirmed
                            ? 'bg-emerald-600 text-white border-emerald-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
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

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-4">
                    <label
                      htmlFor="shift-draft-expense-amount"
                      className="block text-[11px] font-semibold text-slate-700 mb-1"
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
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums font-bold text-rose-700 focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label
                      htmlFor="shift-draft-expense-reason"
                      className="block text-[11px] font-semibold text-slate-700 mb-1"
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
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddExpenseItem}
                      className="w-full flex items-center justify-center gap-1 rounded-lg bg-slate-900 hover:bg-slate-800 py-2 px-3 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>إضافة</span>
                    </button>
                  </div>
                </div>

                {/* Previously Recorded & Synced Shift Drawer Expenses (with Instant Correction) */}
                {shiftDrawerExpenses.length > 0 && (
                  <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold text-slate-800 border-b border-slate-100 pb-1.5">
                      <span>
                        مصاريف مسجلة مسبقاً من الدرج ومسمّعة في الإدارة (<span className="font-mono tabular-nums">{shiftDrawerExpenses.length}</span>):
                      </span>
                      <span className="text-[10px] text-amber-800 font-semibold">
                        لو غلطت في رقم اضغط «تصحيح المبلغ» لتعديله قبل التقفيل
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {shiftDrawerExpenses.map((exp) => {
                        const isEditingThis = editingSyncedExpId === exp.id;
                        return (
                          <div
                            key={exp.id}
                            className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-xs space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="font-semibold text-slate-900 flex items-center gap-1.5 flex-wrap">
                                <span>{exp.title}</span>
                                {exp.isEdited && exp.originalAmount !== undefined && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-semibold">
                                    مصحح (كان <span className="font-mono tabular-nums">{exp.originalAmount}</span> ج)
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono tabular-nums font-bold text-rose-700 bg-white px-2 py-0.5 rounded-md border border-rose-200">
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
                                    className="px-2 py-1 rounded-md bg-amber-100 hover:bg-amber-600 text-amber-900 hover:text-white font-semibold text-[10px] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                                    className="px-2 py-1 rounded-md bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white font-semibold text-[10px] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    <span>إلغاء</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {isEditingThis && (
                              <div className="pt-2 border-t border-slate-200 bg-white rounded-lg p-2.5 space-y-2">
                                {syncedExpAction === 'edit' ? (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div>
                                      <label className="block text-[10px] font-semibold text-slate-700 mb-0.5">
                                        المبلغ الصحيح (بدلاً من <span className="font-mono tabular-nums">{exp.amount}</span> ج):
                                      </label>
                                      <input
                                        type="number"
                                        min="1"
                                        step="any"
                                        aria-label="المبلغ الصحيح"
                                        value={syncedExpNewAmount}
                                        onChange={(e) => setSyncedExpNewAmount(e.target.value)}
                                        className="w-full rounded-lg bg-white border border-slate-300 px-2.5 py-1 font-mono tabular-nums font-bold text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-semibold text-slate-700 mb-0.5">
                                        سبب التصحيح:
                                      </label>
                                      <input
                                        type="text"
                                        aria-label="سبب التصحيح"
                                        value={syncedExpReason}
                                        onChange={(e) => setSyncedExpReason(e.target.value)}
                                        className="w-full rounded-lg bg-white border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
                                      />
                                    </div>
                                  </div>
                                ) : (
                                  <div>
                                    <label className="block text-[10px] font-semibold text-rose-800 mb-0.5">
                                      سبب إلغاء المصروف واسترداده للدرج:
                                    </label>
                                    <input
                                      type="text"
                                      aria-label="سبب إلغاء المصروف"
                                      value={syncedExpReason}
                                      onChange={(e) => setSyncedExpReason(e.target.value)}
                                      className="w-full rounded-lg bg-white border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
                                    />
                                  </div>
                                )}

                                {!canPayoutDirectly && (
                                  <div>
                                    <label className="block text-[10px] font-semibold text-slate-900 mb-0.5">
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
                                      className="w-full rounded-lg bg-white border border-slate-300 px-2.5 py-1 text-center font-mono text-xs tracking-widest focus:outline-none focus:border-slate-900"
                                    />
                                  </div>
                                )}

                                {syncedExpError && (
                                  <div className="text-[10px] font-semibold text-rose-700">
                                    {syncedExpError}
                                  </div>
                                )}

                                <div className="flex justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditingSyncedExpId(null)}
                                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-[10px] cursor-pointer transition-colors"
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
                                    className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[10px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
                        className="flex items-center gap-2 rounded-lg bg-white border border-rose-200 px-2.5 py-1 text-xs"
                      >
                        <span className="font-semibold text-slate-800">{item.reason}:</span>
                        <span className="font-mono tabular-nums font-bold text-rose-700">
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
                          className="text-amber-700 hover:text-amber-900 cursor-pointer"
                          title="تعديل هذا المصروف"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="حذف هذا المصروف"
                          onClick={() => handleRemoveExpenseItem(item.id)}
                          className="text-slate-500 hover:text-rose-700 cursor-pointer"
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
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Receipt className="h-4 w-4 text-slate-900" />
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                      2. اكتب المبالغ الموجودة معك حسب وسيلة الدفع
                    </h4>
                  </div>
                  <span className="text-[11px] text-slate-600 font-semibold">
                    عهدة بداية الوردية:{' '}
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatCurrency(openingFloat, currency, dialect)}
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Cash in Drawer */}
                  <div className="rounded-xl bg-white border border-emerald-200 p-3 space-y-1.5">
                    <label
                      htmlFor="shift-actual-cash-input"
                      className="flex items-center gap-1.5 text-xs font-bold text-emerald-800"
                    >
                      <Banknote className="h-4 w-4 shrink-0" />
                      <span>المبلغ الكاش (في الدرج)</span>
                    </label>
                    <p className="text-[10px] text-slate-600">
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
                      placeholder="اكتب الكاش الفعلي (إجباري)"
                      className="w-full rounded-lg bg-white border border-emerald-400 px-3 py-2 text-base font-mono tabular-nums font-bold text-slate-900 focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  {/* Visa / Card Machine Total */}
                  <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1.5">
                    <label
                      htmlFor="shift-actual-visa-input"
                      className="flex items-center gap-1.5 text-xs font-bold text-sky-800"
                    >
                      <CreditCard className="h-4 w-4 shrink-0" />
                      <span>إجمالي الفيزا (الكارت)</span>
                    </label>
                    <p className="text-[10px] text-slate-600">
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
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-base font-mono tabular-nums font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </div>

                  {/* InstaPay & E-Wallets Total */}
                  <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1.5">
                    <label
                      htmlFor="shift-actual-instapay-input"
                      className="flex items-center gap-1.5 text-xs font-bold text-violet-700"
                    >
                      <Smartphone className="h-4 w-4 shrink-0" />
                      <span>إنستا باي / المحافظ</span>
                    </label>
                    <p className="text-[10px] text-slate-600">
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
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-base font-mono tabular-nums font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* STEP 3: Automatic Summary of Entered Amounts + Notes */}
              <div className="rounded-xl bg-emerald-50/40 border border-emerald-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-emerald-900">
                      إجمالي المبالغ المدخلة للتسليم (كاش + فيزا + إنستا باي)
                    </div>
                    <div className="text-[11px] text-slate-700 mt-0.5">
                      كاش:{' '}
                      <span className="font-mono tabular-nums font-semibold">
                        {actualCash.toLocaleString('ar-EG')}
                      </span>{' '}
                      ج + فيزا:{' '}
                      <span className="font-mono tabular-nums font-semibold">
                        {actualVisa.toLocaleString('ar-EG')}
                      </span>{' '}
                      ج + محافظ/إنستا:{' '}
                      <span className="font-mono tabular-nums font-semibold">
                        {actualInstapay.toLocaleString('ar-EG')}
                      </span>{' '}
                      ج
                      {totalExpensesAndPayouts > 0 && (
                        <>
                          {' '}(بالإضافة لمصاريف:{' '}
                          <span className="font-mono tabular-nums font-semibold">
                            {totalExpensesAndPayouts.toLocaleString('ar-EG')}
                          </span>{' '}
                          ج)
                        </>
                      )}
                    </div>
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                    {formatCurrency(totalEnteredByCashier, currency, dialect)}
                  </div>
                </div>

                {/* If Owner is viewing directly, show live comparison */}
                {!isCashier && (
                  <div className="pt-2 border-t border-emerald-200/70 grid grid-cols-3 gap-2 text-[11px]">
                    <div className="rounded-lg bg-white border border-slate-200 p-2">
                      <span className="text-slate-600 block">الكاش المطلوب بالدرج:</span>
                      <strong className="font-mono tabular-nums text-emerald-800">
                        {formatCurrency(expectedCashInDrawer, currency, dialect)}
                      </strong>
                    </div>
                    <div className="rounded-lg bg-white border border-slate-200 p-2">
                      <span className="text-slate-600 block">الفيزا المسجلة بالسيستم:</span>
                      <strong className="font-mono tabular-nums text-sky-800">
                        {formatCurrency(visaSales, currency, dialect)}
                      </strong>
                    </div>
                    <div className="rounded-lg bg-white border border-slate-200 p-2">
                      <span className="text-slate-600 block">إنستا باي والمحافظ بالسيستم:</span>
                      <strong className="font-mono tabular-nums text-violet-700">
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
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              {validationError && (
                <div className="rounded-xl bg-rose-50 border border-rose-300 p-3.5 text-xs font-semibold text-rose-800 flex items-center gap-2.5">
                  <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
                  <span>{validationError}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="px-5 py-2.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleCloseShift}
                  className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
