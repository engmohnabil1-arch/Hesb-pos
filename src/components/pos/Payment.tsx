import React from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Coins,
  CreditCard,
  FileWarning,
  Lock,
  Smartphone,
  Split,
  X,
} from 'lucide-react';
import {
  Currency,
  Dialect,
  OrderType,
  PaymentMethod,
  UserRole,
} from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { formatDisplayNumber } from '../../utils/arabicNumerals';

export interface PaymentProps {
  hasCartItems: boolean;
  totalItemsCount: number;
  subtotal: number;
  safeDiscountPercent: number;
  percentageDiscountAmount: number;
  effectiveCashbackDiscount: number;
  taxRatePercent: number;
  taxAmount: number;
  orderType: OrderType;
  deliveryFee: number;
  invoiceTotal: number;
  activeComboBadge: string;
  onDismissComboBadge: () => void;
  paymentMethod: PaymentMethod;
  onChangePaymentMethod: (method: PaymentMethod) => void;
  showMorePaymentMethods: boolean;
  onToggleMorePaymentMethods: () => void;
  cashTendered: string;
  onChangeCashTendered: (value: string) => void;
  hasCashInput: boolean;
  parsedCashTendered: number;
  isCashUnderpaid: boolean;
  cashShortfall: number;
  cashChange: number;
  splitCashInput: string;
  onChangeSplitCashInput: (value: string) => void;
  isSplitValid: boolean;
  calculatedSplitCard: number;
  creditPaidNowInput: string;
  onChangeCreditPaidNowInput: (value: string) => void;
  creditRemainingDebt: number;
  isCreditCustomerValid: boolean;
  userRole: UserRole;
  currency: Currency;
  dialect: Dialect;
  isEnglish: boolean;
  onFastCash: () => void;
  onFastCard: () => void;
  onCheckout: () => void;
  /** Rejection coming from the atomic sale engine (stock, tender, licence). */
  paymentError?: string;
}

export const Payment: React.FC<PaymentProps> = ({
  hasCartItems,
  totalItemsCount,
  subtotal,
  safeDiscountPercent,
  percentageDiscountAmount,
  effectiveCashbackDiscount,
  taxRatePercent,
  taxAmount,
  orderType,
  deliveryFee,
  invoiceTotal,
  activeComboBadge,
  onDismissComboBadge,
  paymentMethod,
  onChangePaymentMethod,
  showMorePaymentMethods,
  onToggleMorePaymentMethods,
  cashTendered,
  onChangeCashTendered,
  hasCashInput,
  parsedCashTendered,
  isCashUnderpaid,
  cashShortfall,
  cashChange,
  splitCashInput,
  onChangeSplitCashInput,
  isSplitValid,
  calculatedSplitCard,
  creditPaidNowInput,
  onChangeCreditPaidNowInput,
  creditRemainingDebt,
  isCreditCustomerValid,
  userRole,
  currency,
  dialect,
  isEnglish,
  onFastCash,
  onFastCard,
  onCheckout,
  paymentError,
}) => {
  const isCashExactOrEmpty = !hasCashInput || Math.abs(parsedCashTendered - invoiceTotal) < 0.01;
  const isWalletOrOtherMethod =
    paymentMethod !== 'cash' &&
    paymentMethod !== 'card' &&
    paymentMethod !== 'split' &&
    paymentMethod !== 'credit';

  return (
    <div
      className="shrink-0 flex flex-col gap-2 pt-2 border-t border-slate-200 pr-0.5
                 lg:max-h-[58%] lg:min-h-0 lg:overflow-hidden
                 lg:bg-white/95 lg:backdrop-blur-sm lg:-mx-3 lg:px-3 lg:pb-3
                 lg:shadow-[0_-8px_24px_-12px_rgba(11,15,20,0.18)]"
    >
      {/* Financial Breakdown + Prominent Oversized Total */}
      <div className="bg-slate-50 rounded-xl p-2 sm:p-2.5 border border-slate-200 space-y-1 text-xs overflow-y-auto lg:min-h-0 lg:shrink">
        {activeComboBadge && (
          <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-3 py-1.5 text-xs font-bold">
            <span>{activeComboBadge}</span>
            <button
              type="button"
              onClick={onDismissComboBadge}
              className="text-amber-700 hover:text-amber-950 cursor-pointer"
              aria-label="إزالة الشارة"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="flex justify-between text-slate-600 text-xs font-semibold px-1">
          <span>
            {isEnglish
              ? `Subtotal (${totalItemsCount})`
              : `المجموع الفرعي (${totalItemsCount} قطعة)`}
          </span>
          <span className="font-mono font-bold text-slate-900 tabular-nums">
            {formatCurrency(subtotal, currency, dialect)}
          </span>
        </div>

        {safeDiscountPercent > 0 && (
          <div className="flex justify-between text-emerald-700 text-xs font-bold px-1">
            <span>
              {isEnglish ? `Discount (${safeDiscountPercent}%)` : `الخصم (${safeDiscountPercent}%)`}
            </span>
            <span className="font-mono tabular-nums">
              -{formatCurrency(percentageDiscountAmount, currency, dialect)}
            </span>
          </div>
        )}

        {effectiveCashbackDiscount > 0 && (
          <div className="flex justify-between text-emerald-800 text-xs font-bold bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
            <span>{isEnglish ? 'Loyalty Cashback' : 'خصم نقاط الولاء'}</span>
            <span className="font-mono tabular-nums">
              -{formatCurrency(effectiveCashbackDiscount, currency, dialect)}
            </span>
          </div>
        )}

        <div className="flex justify-between text-slate-600 text-xs font-semibold px-1">
          <span>
            {isEnglish
              ? `VAT (${taxRatePercent}%)`
              : `الضريبة (${formatDisplayNumber(taxRatePercent, dialect)}%)`}
          </span>
          <span className="font-mono font-bold text-slate-900 tabular-nums">
            +{formatCurrency(taxAmount, currency, dialect)}
          </span>
        </div>

        {orderType === 'delivery' && (
          <div className="flex justify-between text-sky-700 text-xs font-bold px-1">
            <span>{isEnglish ? 'Delivery Fee' : 'رسوم التوصيل'}</span>
            <span className="font-mono tabular-nums">
              +{formatCurrency(deliveryFee, currency, dialect)}
            </span>
          </div>
        )}

      </div>

      {/* THE FIXED TOTAL BAR — the amount never scrolls out of the cashier's sight */}
      <div className="shrink-0">
        <div className="flex justify-between items-center px-3 py-2 sm:py-2.5 rounded-xl bg-slate-900 text-white shadow-[0_10px_24px_-14px_rgba(11,15,20,0.65)]">
          <div>
            <span className="text-xs font-bold text-slate-200 block">
              {isEnglish ? 'Total Due' : 'الإجمالي المطلوب'}
            </span>
            <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1 mt-0.5">
              <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />
              <span>{isEnglish ? 'VAT & Discounts Included' : 'شامل الضريبة والخصومات'}</span>
            </span>
          </div>
          <div className="text-left">
            <span className="text-xl sm:text-2xl xl:text-3xl font-extrabold font-mono tabular-nums text-white tracking-tight">
              {formatCurrency(invoiceTotal, currency, dialect)}
            </span>
          </div>
        </div>
      </div>

      {/* Cash Tendered & Change Calculator */}
      {hasCartItems && (
        <div
          className={`p-2 rounded-xl border transition-colors ${
            isCashUnderpaid
              ? 'bg-rose-50 border-rose-300'
              : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <span className="text-[11px] sm:text-xs text-slate-800 font-bold flex items-center gap-1 shrink-0">
              <Banknote className="h-3.5 w-3.5 text-emerald-600" />
              <span>{isEnglish ? 'Cash Tendered:' : 'المستلم نقداً:'}</span>
            </span>
            <div className="flex items-center gap-1 flex-wrap justify-end">
              <button
                type="button"
                onClick={() => onChangeCashTendered(invoiceTotal.toFixed(2))}
                className={`h-11 px-3 rounded-lg font-bold text-xs transition-colors cursor-pointer ${
                  isCashExactOrEmpty
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-800 hover:bg-emerald-50'
                }`}
              >
                {isEnglish
                  ? 'Exact'
                  : `بالظبط (${formatDisplayNumber(invoiceTotal, dialect)}ج)`}
              </button>
              {[50, 100, 200, 500, 1000]
                .filter((billAmount) => billAmount >= invoiceTotal)
                .slice(0, 3)
                .map((billAmount) => (
                  <button
                    key={billAmount}
                    type="button"
                    onClick={() => onChangeCashTendered(String(billAmount))}
                    className={`h-11 px-3 rounded-lg font-mono font-bold text-xs transition-colors cursor-pointer ${
                      cashTendered === String(billAmount)
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    {billAmount}ج
                  </button>
                ))}
              <input
                type="number"
                step="any"
                aria-label="المستلم نقداً"
                placeholder={formatDisplayNumber(invoiceTotal, dialect)}
                value={cashTendered}
                onChange={(event) => onChangeCashTendered(event.target.value)}
                className={`h-11 w-24 rounded-lg bg-white border px-2 text-center font-mono font-bold text-xs focus:outline-none ${
                  isCashUnderpaid
                    ? 'border-rose-400 text-rose-700'
                    : 'border-slate-300 text-slate-900 focus:border-emerald-600'
                }`}
              />
            </div>
          </div>

          {isCashUnderpaid && (
            <div className="mt-2 p-2.5 rounded-xl bg-rose-100/80 border border-rose-300 text-rose-900 flex items-center gap-2 text-xs font-bold">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>
                المبلغ أقل من الإجمالي — متبقي:{' '}
                <strong className="font-mono tabular-nums underline">
                  {formatDisplayNumber(cashShortfall, dialect, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ج.م
                </strong>
              </span>
            </div>
          )}

          {paymentError && (
            <div className="mt-2 p-2.5 rounded-xl bg-rose-100/80 border border-rose-300 text-rose-900 flex items-center gap-2 text-xs font-bold">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>{paymentError}</span>
            </div>
          )}

          {!isCashUnderpaid && hasCashInput && cashChange > 0 && (
            <div className="mt-2 flex items-center justify-between p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-xs">
              <span className="flex items-center gap-1.5">
                <Coins className="h-4 w-4 text-emerald-600" />
                <span>{isEnglish ? 'Change Due:' : 'الباقي للعميل من الدرج:'}</span>
              </span>
              <span className="font-mono text-base font-extrabold bg-white px-3 py-1 rounded-lg border border-emerald-200 text-emerald-700 tabular-nums">
                {formatCurrency(cashChange, currency, dialect)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Tall Primary One-Touch Checkout Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onFastCash}
          disabled={!hasCartItems || invoiceTotal <= 0 || isCashUnderpaid}
          title="تحصيل نقدي فوري وطباعة الفاتورة (F2)"
          className={`h-12 sm:h-14 rounded-xl flex items-center justify-between px-3 transition-all cursor-pointer ${
            !hasCartItems || invoiceTotal <= 0 || isCashUnderpaid
              ? 'bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                !hasCartItems || invoiceTotal <= 0 || isCashUnderpaid
                  ? 'bg-slate-200/70 text-slate-400'
                  : 'bg-white/15 text-white'
              }`}
            >
              <Banknote className="h-5 w-5" />
            </span>
            <div className="text-right leading-tight">
              <div className="font-extrabold text-sm sm:text-base">
                {isEnglish ? 'Cash (F2)' : 'كاش فوري (F2)'}
              </div>
              <div className="text-[11px] opacity-90 font-medium">
                {hasCashInput && cashChange > 0
                  ? `باقي ${formatDisplayNumber(cashChange, dialect, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ج`
                  : isEnglish
                  ? 'Pay & Print'
                  : 'تحصيل وطباعة'}
              </div>
            </div>
          </div>
          <div
            className={`font-mono font-extrabold text-sm tabular-nums px-2.5 py-1 rounded-lg ${
              !hasCartItems || invoiceTotal <= 0 || isCashUnderpaid
                ? 'bg-slate-200/60 text-slate-400'
                : 'bg-black/15 text-white'
            }`}
          >
            {formatCurrency(invoiceTotal, currency, dialect)}
          </div>
        </button>

        <button
          type="button"
          onClick={onFastCard}
          disabled={!hasCartItems || invoiceTotal <= 0}
          title="دفع إلكتروني بالبطاقة البنكية (F4)"
          className={`h-12 sm:h-14 rounded-xl flex items-center justify-between px-3 transition-all cursor-pointer ${
            !hasCartItems || invoiceTotal <= 0
              ? 'bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed'
              : 'bg-slate-900 hover:bg-slate-800 text-white shadow-sm'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                !hasCartItems || invoiceTotal <= 0
                  ? 'bg-slate-200/70 text-slate-400'
                  : 'bg-white/15 text-white'
              }`}
            >
              <CreditCard className="h-5 w-5" />
            </span>
            <div className="text-right leading-tight">
              <div className="font-extrabold text-sm sm:text-base">
                {isEnglish ? 'Card (F4)' : 'فيزا / شبكة (F4)'}
              </div>
              <div className="text-[11px] opacity-85 font-medium">
                {isEnglish ? 'Card Checkout' : 'سحب بنكي فوري'}
              </div>
            </div>
          </div>
          <div
            className={`font-mono font-extrabold text-sm tabular-nums px-2.5 py-1 rounded-lg ${
              !hasCartItems || invoiceTotal <= 0
                ? 'bg-slate-200/60 text-slate-400'
                : 'bg-white/15 text-white'
            }`}
          >
            {formatCurrency(invoiceTotal, currency, dialect)}
          </div>
        </button>
      </div>

      {/* Secondary Payment Methods */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => onChangePaymentMethod('instapay')}
            className={`h-9 px-2.5 rounded-xl text-[11px] sm:text-xs font-bold transition cursor-pointer shrink-0 flex items-center gap-1 border ${
              paymentMethod === 'instapay'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>انستاباي</span>
          </button>

          <button
            type="button"
            onClick={() => onChangePaymentMethod('split')}
            className={`h-9 px-2.5 rounded-xl text-[11px] sm:text-xs font-bold transition cursor-pointer shrink-0 flex items-center gap-1 border ${
              paymentMethod === 'split'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Split className="h-3.5 w-3.5" />
            <span>مختلط (كاش + فيزا)</span>
          </button>

          <button
            type="button"
            onClick={() => onChangePaymentMethod('credit')}
            className={`h-9 px-2.5 rounded-xl text-[11px] sm:text-xs font-bold transition cursor-pointer shrink-0 flex items-center gap-1 border ${
              paymentMethod === 'credit'
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <FileWarning className="h-3.5 w-3.5" />
            <span>آجل / ذمم</span>
          </button>

          <button
            type="button"
            onClick={onToggleMorePaymentMethods}
            className={`h-9 px-2.5 rounded-xl text-[11px] sm:text-xs font-bold transition cursor-pointer shrink-0 flex items-center gap-1 border ${
              showMorePaymentMethods
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span>محافظ أخرى</span>
            <span className="font-mono text-xs">{showMorePaymentMethods ? '−' : '+'}</span>
          </button>
        </div>

        {showMorePaymentMethods && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 mt-1">
            <div className="text-[11px] font-bold text-slate-600 flex items-center justify-between">
              <span>الخليج العربي والمملكة:</span>
              <span className="text-[10px] text-slate-400 font-medium">معتمدة</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'mada', label: 'بطاقة مدى' },
                  { id: 'stc_pay', label: 'STC Pay' },
                  { id: 'apple_pay', label: 'Apple Pay' },
                  { id: 'tabby', label: 'تابي تقسيط' },
                  { id: 'tamara', label: 'تمارا تقسيط' },
                ] as { id: PaymentMethod; label: string }[]
              ).map((methodOption) => {
                const active = paymentMethod === methodOption.id;
                return (
                  <button
                    key={methodOption.id}
                    type="button"
                    onClick={() => onChangePaymentMethod(methodOption.id)}
                    className={`h-10 flex items-center justify-center gap-1 px-2.5 rounded-xl text-xs font-bold border transition cursor-pointer text-center ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white border-slate-200 text-slate-800 hover:border-slate-400'
                    }`}
                  >
                    <span>{methodOption.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] font-bold text-slate-600 pt-2 border-t border-slate-200 flex items-center justify-between">
              <span>جمهورية مصر العربية:</span>
              <span className="text-[10px] text-slate-400 font-medium">محافظ إلكترونية</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'vodafone_cash', label: 'فودافون كاش' },
                  { id: 'fawry', label: 'فوري' },
                  { id: 'aman', label: 'أمان' },
                  { id: 'instapay', label: 'انستاباي' },
                ] as { id: PaymentMethod; label: string }[]
              ).map((methodOption) => {
                const active = paymentMethod === methodOption.id;
                return (
                  <button
                    key={methodOption.id}
                    type="button"
                    onClick={() => onChangePaymentMethod(methodOption.id)}
                    className={`h-10 flex items-center justify-center gap-1 px-2 rounded-xl text-xs font-bold border transition cursor-pointer text-center ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white border-slate-200 text-slate-800 hover:border-slate-400'
                    }`}
                  >
                    <span>{methodOption.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {paymentMethod === 'split' && hasCartItems && (
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="pos-split-cash-input" className="text-xs text-slate-800 font-bold">
              المدفوع كاش (ج.م):
            </label>
            <input
              id="pos-split-cash-input"
              type="number"
              min="1"
              max={invoiceTotal - 1}
              step="any"
              placeholder="مبلغ الكاش..."
              value={splitCashInput}
              onChange={(event) => onChangeSplitCashInput(event.target.value)}
              className="h-10 w-32 rounded-xl bg-white border border-slate-300 px-3 text-center font-mono font-bold tabular-nums text-slate-900 text-sm focus:outline-none focus:border-emerald-600"
            />
          </div>
          {isSplitValid ? (
            <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-slate-800 font-bold">
              <span>المتبقي على الفيزا تلقائياً:</span>
              <span className="font-mono font-extrabold text-sm text-emerald-700 tabular-nums">
                {formatCurrency(calculatedSplitCard, currency, dialect)}
              </span>
            </div>
          ) : (
            <p className="text-xs text-slate-500 font-medium">
              أدخل مبلغ الكاش (أقل من {formatDisplayNumber(invoiceTotal, dialect)} ج.م) وسيتم حساب الباقي على الفيزا.
            </p>
          )}

          <button
            type="button"
            onClick={onCheckout}
            disabled={!isSplitValid}
            className="w-full h-12 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition disabled:opacity-40 cursor-pointer"
          >
            تأكيد الدفع المختلط (كاش + فيزا)
          </button>
        </div>
      )}

      {paymentMethod === 'credit' && hasCartItems && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="pos-credit-paid-input" className="text-xs text-rose-900 font-bold">
              المدفوع نقداً الآن (إن وجد):
            </label>
            <input
              id="pos-credit-paid-input"
              type="number"
              min="0"
              max={invoiceTotal - 1}
              step="any"
              value={creditPaidNowInput}
              onChange={(event) => onChangeCreditPaidNowInput(event.target.value)}
              className="h-10 w-32 rounded-xl bg-white border border-rose-300 px-3 text-center font-mono font-bold tabular-nums text-slate-900 text-sm focus:outline-none focus:border-rose-500"
            />
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-rose-200 text-rose-900 font-bold">
            <span>المتبقي مديونية على العميل:</span>
            <span className="font-mono text-base font-extrabold text-rose-700 tabular-nums">
              {formatCurrency(creditRemainingDebt, currency, dialect)}
            </span>
          </div>
          {!isCreditCustomerValid && (
            <div className="text-xs text-amber-800 font-bold flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              <span>يجب إدخال اسم العميل ورقم هاتفه بالأعلى لتسجيل المديونية</span>
            </div>
          )}

          <button
            type="button"
            onClick={onCheckout}
            disabled={!isCreditCustomerValid}
            className="w-full h-12 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm transition disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
          >
            {userRole === 'cashier' && <Lock className="h-4 w-4" />}
            <span>
              اعتماد البيع الآجل {userRole === 'cashier' ? '(يتطلب باسورد المدير)' : ''}
            </span>
          </button>
        </div>
      )}

      {isWalletOrOtherMethod && hasCartItems && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-emerald-900 font-bold text-xs">طريقة الدفع المختارة:</span>
            <span className="font-mono text-emerald-700 font-bold text-xs whitespace-nowrap shrink-0">
              {paymentMethod.toUpperCase()}
            </span>
          </div>
          <button
            type="button"
            onClick={onCheckout}
            className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition cursor-pointer"
          >
            تأكيد الدفع ({paymentMethod}) وطباعة الفاتورة
          </button>
        </div>
      )}
    </div>
  );
};
