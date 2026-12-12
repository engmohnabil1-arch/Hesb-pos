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

export interface PaymentProps {
  hasCartItems: boolean;
  totalItemsCount: number;
  subtotal: number;
  safeDiscountPercent: number;
  percentageDiscountAmount: number;
  effectiveCashbackDiscount: number;
  exchangeCreditDiscount?: number;
  exchangeCreditSourceOrder?: string;
  onClearExchangeCredit?: () => void;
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
}

export const Payment: React.FC<PaymentProps> = ({
  hasCartItems,
  totalItemsCount,
  subtotal,
  safeDiscountPercent,
  percentageDiscountAmount,
  effectiveCashbackDiscount,
  exchangeCreditDiscount = 0,
  exchangeCreditSourceOrder,
  onClearExchangeCredit,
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
}) => {
  const isCashExactOrEmpty = !hasCashInput || Math.abs(parsedCashTendered - invoiceTotal) < 0.01;
  const canSettleZeroTotalWithExchange = hasCartItems && invoiceTotal === 0 && exchangeCreditDiscount > 0;
  const isWalletOrOtherMethod =
    paymentMethod !== 'cash' &&
    paymentMethod !== 'card' &&
    paymentMethod !== 'split' &&
    paymentMethod !== 'credit';

  return (
    <div className="shrink-0 flex flex-col min-h-0 max-h-[46vh] border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)]">
      {/* Scrollable Secondary Breakdown & Payment Options (Never pushes Sticky Pay Footer off-screen) */}
      <div className="flex-1 min-h-0 overflow-y-auto pt-2.5 pb-2 space-y-2 pr-0.5">
        {/* Financial Breakdown Ledger */}
        <div className="bg-[var(--md-sys-color-surface-container-low)] rounded-2xl p-2.5 border border-[var(--md-sys-color-outline-variant)] space-y-1.5 text-xs">
          {activeComboBadge && (
            <div className="flex items-center justify-between gap-2 bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/40 border border-[var(--md-sys-color-on-tertiary-container)] dark:border-[var(--md-sys-color-on-tertiary-container)]/60 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] rounded-xl px-2.5 py-1.5 text-xs font-bold">
              <span>{activeComboBadge}</span>
              <button
                type="button"
                onClick={onDismissComboBadge}
                className="text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] hover:opacity-80 cursor-pointer"
                aria-label="إزالة الشارة"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)] text-xs font-semibold px-0.5">
            <span>
              {isEnglish
                ? `Subtotal (${totalItemsCount})`
                : `المجموع الفرعي (${totalItemsCount} قطعة)`}
            </span>
            <span className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
              {formatCurrency(subtotal, currency, dialect)}
            </span>
          </div>

          {safeDiscountPercent > 0 && (
            <div className="flex justify-between text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] text-xs font-bold px-0.5">
              <span>
                {isEnglish ? `Discount (${safeDiscountPercent}%)` : `الخصم (${safeDiscountPercent}%)`}
              </span>
              <span className="font-mono tabular-nums">
                -{formatCurrency(percentageDiscountAmount, currency, dialect)}
              </span>
            </div>
          )}

          {effectiveCashbackDiscount > 0 && (
            <div className="flex justify-between text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)] text-xs font-bold bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/40 px-2.5 py-1 rounded-xl border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)]/60">
              <span>{isEnglish ? 'Loyalty Cashback' : 'خصم نقاط الولاء'}</span>
              <span className="font-mono tabular-nums">
                -{formatCurrency(effectiveCashbackDiscount, currency, dialect)}
              </span>
            </div>
          )}

          {exchangeCreditDiscount > 0 && (
            <div className="flex items-center justify-between gap-2 text-[var(--md-sys-color-on-surface-variant)] dark:text-[var(--md-sys-color-on-surface-variant)] text-xs font-bold bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/40 px-2.5 py-1 rounded-xl border border-[var(--md-sys-color-outline-variant)] dark:border-[var(--md-sys-color-outline-variant)]/60">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="truncate">
                  {isEnglish
                    ? 'Exchange Store Credit'
                    : `رصيد استبدال${exchangeCreditSourceOrder ? ` (${exchangeCreditSourceOrder})` : ''}`}
                </span>
                {onClearExchangeCredit && (
                  <button
                    type="button"
                    onClick={onClearExchangeCredit}
                    className="text-[var(--md-sys-color-on-surface-variant)] dark:text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-error)] cursor-pointer shrink-0"
                    title="إلغاء رصيد الاستبدال"
                    aria-label="إلغاء رصيد الاستبدال"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <span className="font-mono tabular-nums shrink-0">
                -{formatCurrency(exchangeCreditDiscount, currency, dialect)}
              </span>
            </div>
          )}

          <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)] text-xs font-semibold px-0.5">
            <span>{isEnglish ? `VAT (${taxRatePercent}%)` : `الضريبة (${taxRatePercent}%)`}</span>
            <span className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
              +{formatCurrency(taxAmount, currency, dialect)}
            </span>
          </div>

          {orderType === 'delivery' && (
            <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)] dark:text-[var(--md-sys-color-on-surface-variant)] text-xs font-bold px-0.5">
              <span>{isEnglish ? 'Delivery Fee' : 'رسوم التوصيل'}</span>
              <span className="font-mono tabular-nums">
                +{formatCurrency(deliveryFee, currency, dialect)}
              </span>
            </div>
          )}
        </div>

        {/* Cash Tendered & Change Calculator */}
        {hasCartItems && (
          <div
            className={`p-2.5 rounded-2xl border transition-colors ${
              isCashUnderpaid
                ? 'bg-[var(--md-sys-color-error-container)] border-[var(--md-sys-color-error)]'
                : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)]'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5 flex-wrap">
              <span className="text-[11px] sm:text-xs text-[var(--md-sys-color-on-surface)] font-bold flex items-center gap-1.5 shrink-0">
                <Banknote className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]" />
                <span>{isEnglish ? 'Cash Tendered:' : 'المستلم نقداً:'}</span>
              </span>
              <div className="flex items-center gap-1 flex-wrap justify-end">
                <button
                  type="button"
                  onClick={() => onChangeCashTendered(invoiceTotal.toFixed(2))}
                  className={`h-8 px-2.5 rounded-full font-bold text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                    isCashExactOrEmpty
                      ? 'bg-[var(--md-sys-color-primary)] text-white'
                      : 'bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-primary-container)] dark:hover:bg-[var(--md-sys-color-primary-container)]/40'
                  }`}
                >
                  {isEnglish ? 'Exact' : `بالظبط (${invoiceTotal.toFixed(0)}ج)`}
                </button>
                {[50, 100, 200, 500, 1000]
                  .filter((billAmount) => billAmount >= invoiceTotal)
                  .slice(0, 3)
                  .map((billAmount) => (
                    <button
                      key={billAmount}
                      type="button"
                      onClick={() => onChangeCashTendered(String(billAmount))}
                      className={`h-8 px-2.5 rounded-full font-mono font-bold text-[11px] transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                        cashTendered === String(billAmount)
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                      }`}
                    >
                      {billAmount}ج
                    </button>
                  ))}
                <input
                  type="number"
                  step="any"
                  aria-label="المستلم نقداً"
                  placeholder={invoiceTotal.toFixed(0)}
                  value={cashTendered}
                  onChange={(event) => onChangeCashTendered(event.target.value)}
                  className={`h-8 w-20 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border px-2 text-center font-mono font-bold text-xs tabular-nums focus:outline-none ${
                    isCashUnderpaid
                      ? 'border-[var(--md-sys-color-error)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]'
                      : 'border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] focus:border-[var(--md-sys-color-primary)]'
                  }`}
                />
              </div>
            </div>

            {isCashUnderpaid && (
              <div className="mt-2 p-2 rounded-xl bg-[var(--md-sys-color-error-container)]/80 dark:bg-[var(--md-sys-color-error-container)]/60 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] flex items-center gap-2 text-xs font-bold">
                <AlertTriangle className="h-4 w-4 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] shrink-0" />
                <span>
                  المبلغ أقل من الإجمالي — متبقي:{' '}
                  <strong className="font-mono tabular-nums underline">
                    {cashShortfall.toFixed(2)} ج.م
                  </strong>
                </span>
              </div>
            )}

            {!isCashUnderpaid && hasCashInput && cashChange > 0 && (
              <div className="mt-2 flex items-center justify-between p-2 rounded-xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/40 border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)] font-bold text-xs">
                <span className="flex items-center gap-1.5">
                  <Coins className="h-4 w-4 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]" />
                  <span>{isEnglish ? 'Change Due:' : 'الباقي للعميل من الدرج:'}</span>
                </span>
                <span className="font-mono text-sm font-extrabold bg-[var(--md-sys-color-surface-container-lowest)] px-2.5 py-0.5 rounded-full border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] tabular-nums">
                  {formatCurrency(cashChange, currency, dialect)}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Secondary Payment Methods */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 touch-pan-x no-scrollbar">
            <button
              type="button"
              onClick={() => onChangePaymentMethod('instapay')}
              className={`h-9 px-3 rounded-full text-[11px] sm:text-xs font-bold transition cursor-pointer shrink-0 whitespace-nowrap flex items-center gap-1 border ${
                paymentMethod === 'instapay'
                  ? 'bg-[var(--md-sys-color-primary)] text-white border-[var(--md-sys-color-primary)]'
                  : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>انستاباي</span>
            </button>

            <button
              type="button"
              onClick={() => onChangePaymentMethod('split')}
              className={`h-9 px-3 rounded-full text-[11px] sm:text-xs font-bold transition cursor-pointer shrink-0 whitespace-nowrap flex items-center gap-1 border ${
                paymentMethod === 'split'
                  ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                  : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
              }`}
            >
              <Split className="h-3.5 w-3.5" />
              <span>مختلط (كاش + فيزا)</span>
            </button>

            <button
              type="button"
              onClick={() => onChangePaymentMethod('credit')}
              className={`h-9 px-3 rounded-full text-[11px] sm:text-xs font-bold transition cursor-pointer shrink-0 whitespace-nowrap flex items-center gap-1 border ${
                paymentMethod === 'credit'
                  ? 'bg-[var(--md-sys-color-error)] text-white border-[var(--md-sys-color-error)]'
                  : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
              }`}
            >
              <FileWarning className="h-3.5 w-3.5" />
              <span>آجل / ذمم</span>
            </button>

            <button
              type="button"
              onClick={onToggleMorePaymentMethods}
              className={`h-9 px-3 rounded-full text-[11px] sm:text-xs font-bold transition cursor-pointer shrink-0 whitespace-nowrap flex items-center gap-1 border ${
                showMorePaymentMethods
                  ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-transparent'
                  : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
              }`}
            >
              <span>محافظ أخرى</span>
              <span className="font-mono text-xs">{showMorePaymentMethods ? '−' : '+'}</span>
            </button>
          </div>

          {showMorePaymentMethods && (
            <div className="p-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-2 mt-1">
              <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-between">
                <span>الخليج العربي والمملكة:</span>
                <span className="text-[10px] opacity-75 font-medium">معتمدة</span>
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
                      className={`h-9 flex items-center justify-center gap-1 px-2.5 rounded-full text-xs font-bold border transition cursor-pointer text-center whitespace-nowrap ${
                        active
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:border-[var(--md-sys-color-primary)]'
                      }`}
                    >
                      <span>{methodOption.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] pt-2 border-t border-[var(--md-sys-color-outline-variant)] flex items-center justify-between">
                <span>جمهورية مصر العربية:</span>
                <span className="text-[10px] opacity-75 font-medium">محافظ إلكترونية</span>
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
                      className={`h-9 flex items-center justify-center gap-1 px-2 rounded-full text-xs font-bold border transition cursor-pointer text-center whitespace-nowrap ${
                        active
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:border-[var(--md-sys-color-primary)]'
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
          <div className="p-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="pos-split-cash-input" className="text-xs text-[var(--md-sys-color-on-surface)] font-bold">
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
                className="h-9 w-32 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-center font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)] text-sm focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            {isSplitValid ? (
              <div className="flex items-center justify-between pt-1.5 border-t border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-bold">
                <span>المتبقي على الفيزا تلقائياً:</span>
                <span className="font-mono font-extrabold text-sm text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] tabular-nums">
                  {formatCurrency(calculatedSplitCard, currency, dialect)}
                </span>
              </div>
            ) : (
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
                أدخل مبلغ الكاش (أقل من {invoiceTotal.toFixed(0)} ج.م) وسيتم حساب الباقي على الفيزا.
              </p>
            )}
          </div>
        )}

        {paymentMethod === 'credit' && hasCartItems && (
          <div className="p-2.5 rounded-2xl bg-[var(--md-sys-color-error-container)]/60 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)] space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="pos-credit-paid-input" className="text-xs text-[var(--md-sys-color-on-error-container)] font-bold">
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
                className="h-9 w-32 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)] px-3 text-center font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)] text-sm focus:outline-none focus:border-[var(--md-sys-color-error)]"
              />
            </div>
            <div className="flex items-center justify-between pt-1.5 border-t border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error-container)] font-bold">
              <span>المتبقي مديونية على العميل:</span>
              <span className="font-mono text-sm font-extrabold tabular-nums">
                {formatCurrency(creditRemainingDebt, currency, dialect)}
              </span>
            </div>
            {!isCreditCustomerValid && (
              <div className="text-xs text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] font-bold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] shrink-0" />
                <span>يجب إدخال اسم العميل ورقم هاتفه بالأعلى لتسجيل المديونية</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ALWAYS-PINNED STICKY FOOTER: Total Due + Primary M3 Touch Checkout Buttons */}
      <div className="shrink-0 sticky bottom-0 z-20 bg-[var(--md-sys-color-surface-container-lowest)] pt-2.5 border-t border-[var(--md-sys-color-outline-variant)] space-y-2">
        {/* Prominent M3 Tonal Container Total Anchor */}
        <div className="flex justify-between items-center px-3.5 py-2.5 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
          <div>
            <span className="text-xs font-bold block">
              {isEnglish ? 'Total Due' : 'الإجمالي المطلوب'}
            </span>
            <span className="text-[10px] opacity-85 font-semibold flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 shrink-0" />
              <span>{isEnglish ? 'VAT & Discounts Included' : 'شامل الضريبة والخصومات'}</span>
            </span>
          </div>
          <div className="text-left">
            <span className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums tracking-tight">
              {formatCurrency(invoiceTotal, currency, dialect)}
            </span>
          </div>
        </div>

        {/* Sticky Primary Checkout Action Buttons */}
        {hasCartItems && paymentMethod === 'split' ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCheckout}
              disabled={!isSplitValid}
              className="flex-1 h-10 rounded-2xl bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-extrabold text-sm transition disabled:opacity-40 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap px-3"
            >
              <Split className="h-4 w-4 shrink-0" />
              <span>تأكيد الدفع المختلط (كاش + فيزا)</span>
            </button>
            <button
              type="button"
              onClick={() => onChangePaymentMethod('cash')}
              className="h-10 px-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] font-bold text-xs border border-[var(--md-sys-color-outline-variant)] cursor-pointer whitespace-nowrap shrink-0"
            >
              كاش/فيزا
            </button>
          </div>
        ) : hasCartItems && paymentMethod === 'credit' ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCheckout}
              disabled={!isCreditCustomerValid}
              className="flex-1 h-10 rounded-2xl bg-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error)] text-white font-extrabold text-sm transition disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap px-3"
            >
              {userRole === 'cashier' && <Lock className="h-4 w-4 shrink-0" />}
              <span>
                اعتماد البيع الآجل {userRole === 'cashier' ? '(باسورد المدير)' : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onChangePaymentMethod('cash')}
              className="h-10 px-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] font-bold text-xs border border-[var(--md-sys-color-outline-variant)] cursor-pointer whitespace-nowrap shrink-0"
            >
              كاش/فيزا
            </button>
          </div>
        ) : hasCartItems && isWalletOrOtherMethod ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCheckout}
              className="flex-1 h-10 rounded-2xl bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-extrabold text-sm transition cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap px-3"
            >
              <Smartphone className="h-4 w-4 shrink-0" />
              <span>تأكيد الدفع ({paymentMethod}) وطباعة الفاتورة</span>
            </button>
            <button
              type="button"
              onClick={() => onChangePaymentMethod('cash')}
              className="h-10 px-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] font-bold text-xs border border-[var(--md-sys-color-outline-variant)] cursor-pointer whitespace-nowrap shrink-0"
            >
              كاش/فيزا
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onFastCash}
              disabled={!hasCartItems || (invoiceTotal <= 0 && !canSettleZeroTotalWithExchange) || isCashUnderpaid}
              title="تحصيل نقدي فوري وطباعة الفاتورة (F2)"
              className={`pos-touch-btn min-h-[56px] flex items-center justify-between px-3 transition-all cursor-pointer ${
                !hasCartItems || (invoiceTotal <= 0 && !canSettleZeroTotalWithExchange) || isCashUnderpaid
                  ? 'bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-outline)] cursor-not-allowed'
                  : 'bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white shadow-sm'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                    !hasCartItems || (invoiceTotal <= 0 && !canSettleZeroTotalWithExchange) || isCashUnderpaid
                      ? 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-outline)]'
                      : 'bg-white/15 text-white'
                  }`}
                >
                  <Banknote className="h-4 w-4" />
                </span>
                <div className="text-right leading-tight min-w-0">
                  <div className="font-extrabold text-sm truncate">
                    {canSettleZeroTotalWithExchange
                      ? isEnglish
                        ? 'Complete Exchange (F2)'
                        : 'إتمام الاستبدال (F2)'
                      : isEnglish
                      ? 'Cash (F2)'
                      : 'كاش فوري (F2)'}
                  </div>
                  <div className="text-[11px] opacity-90 font-medium truncate">
                    {canSettleZeroTotalWithExchange
                      ? 'رصيد الاستبدال يغطي الفاتورة'
                      : hasCashInput && cashChange > 0
                      ? `باقي ${cashChange.toFixed(2)} ج`
                      : isEnglish
                      ? 'Pay & Print'
                      : 'تحصيل وطباعة'}
                  </div>
                </div>
              </div>
              <div
                className={`font-mono font-extrabold text-xs sm:text-sm tabular-nums px-2.5 py-1 rounded-full shrink-0 ${
                  !hasCartItems || (invoiceTotal <= 0 && !canSettleZeroTotalWithExchange) || isCashUnderpaid
                    ? 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-outline)]'
                    : 'bg-black/20 text-white'
                }`}
              >
                {formatCurrency(invoiceTotal, currency, dialect)}
              </div>
            </button>

            <button
              type="button"
              onClick={onFastCard}
              disabled={!hasCartItems || (invoiceTotal <= 0 && !canSettleZeroTotalWithExchange)}
              title="دفع إلكتروني بالبطاقة البنكية (F4)"
              className={`pos-touch-btn min-h-[56px] flex items-center justify-between px-3 transition-all cursor-pointer ${
                !hasCartItems || (invoiceTotal <= 0 && !canSettleZeroTotalWithExchange)
                  ? 'bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-outline)] cursor-not-allowed'
                  : 'bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] shadow-sm'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                    !hasCartItems || (invoiceTotal <= 0 && !canSettleZeroTotalWithExchange)
                      ? 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-outline)]'
                      : 'bg-white/15'
                  }`}
                >
                  <CreditCard className="h-4 w-4" />
                </span>
                <div className="text-right leading-tight min-w-0">
                  <div className="font-extrabold text-sm truncate">
                    {isEnglish ? 'Card (F4)' : 'فيزا / شبكة (F4)'}
                  </div>
                  <div className="text-[11px] opacity-85 font-medium truncate">
                    {isEnglish ? 'Card Checkout' : 'سحب بنكي فوري'}
                  </div>
                </div>
              </div>
              <div
                className={`font-mono font-extrabold text-xs sm:text-sm tabular-nums px-2.5 py-1 rounded-full shrink-0 ${
                  !hasCartItems || (invoiceTotal <= 0 && !canSettleZeroTotalWithExchange)
                    ? 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-outline)]'
                    : 'bg-black/20'
                }`}
              >
                {formatCurrency(invoiceTotal, currency, dialect)}
              </div>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
