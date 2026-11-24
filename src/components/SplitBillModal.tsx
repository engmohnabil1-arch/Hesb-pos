import React, { useState, useEffect } from 'react';
import {
  Split,
  Check,
  Plus,
  Minus,
  Banknote,
  CreditCard,
  Smartphone,
  Printer,
  X,
  AlertTriangle,
  Users,
} from 'lucide-react';
import {
  CartItem,
  Currency,
  Dialect,
  getCartItemDisplayTitle,
  getCartItemLineKey,
  getCartItemUnitPrice,
} from '../types';
import { formatCurrency } from '../utils/formatters';
import { calculateSplitItemsInvoiceTotals } from '../services/posService';
import { calculateCashChange, roundMoney } from '../utils/money';

interface SplitBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  taxRatePercent: number;
  discountPercent: number;
  currency: Currency;
  dialect: Dialect;
  /** Cashback already redeemed on the whole bill — shared with this part. */
  cashbackDiscount?: number;
  taxPricingMode?: 'tax_inclusive' | 'tax_exclusive';
  serviceChargePercent?: number;
  enableServiceCharge?: boolean;
  deliveryFee?: number;
  onConfirmSplitPayment: (params: {
    paidItems: CartItem[];
    paymentMethod: 'cash' | 'card' | 'instapay';
    paidAmount: number;
    changeAmount: number;
  }) => void;
}

export const SplitBillModal: React.FC<SplitBillModalProps> = ({
  isOpen,
  onClose,
  cart,
  taxRatePercent,
  discountPercent,
  currency,
  dialect,
  cashbackDiscount = 0,
  taxPricingMode = 'tax_exclusive',
  serviceChargePercent = 0,
  enableServiceCharge = false,
  deliveryFee = 0,
  onConfirmSplitPayment,
}) => {
  const [splitTab, setSplitTab] = useState<'by_items' | 'equal_shares'>('by_items');
  // Map of productId -> quantity selected to pay now
  const [selectedQtyMap, setSelectedQtyMap] = useState<Record<string, number>>({});
  const [equalPersons, setEqualPersons] = useState<number>(2);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'instapay'>('cash');
  const [cashTendered, setCashTendered] = useState<string>('');

  useEffect(() => {
    if (isOpen && cart.length > 0) {
      // Pre-select 1 unit of the first item as a helpful starting point
      const initialMap: Record<string, number> = {};
      cart.forEach((item, idx) => {
        initialMap[getCartItemLineKey(item)] = idx === 0 ? Math.min(1, item.quantity) : 0;
      });
      setSelectedQtyMap(initialMap);
      setCashTendered('');
      setPaymentMethod('cash');
    }
  }, [isOpen, cart]);

  if (!isOpen) return null;

  const toggleItemSelection = (item: CartItem) => {
    const key = getCartItemLineKey(item);
    setSelectedQtyMap((prev) => {
      const current = prev[key] || 0;
      return {
        ...prev,
        [key]: current > 0 ? 0 : item.quantity,
      };
    });
  };

  const adjustSelectedQty = (item: CartItem, delta: number) => {
    const key = getCartItemLineKey(item);
    setSelectedQtyMap((prev) => {
      const current = prev[key] || 0;
      const next = Math.max(0, Math.min(item.quantity, Number((current + delta).toFixed(2))));
      return {
        ...prev,
        [key]: next,
      };
    });
  };

  // Build list of items being paid in this partial split
  const selectedSplitItems: CartItem[] = cart
    .map((item) => {
      const selQty = selectedQtyMap[getCartItemLineKey(item)] || 0;
      if (selQty <= 0) return null;
      return {
        ...item,
        quantity: selQty,
      };
    })
    .filter(Boolean) as CartItem[];

  // The split part runs through the very same totals engine as the whole
  // invoice — a float calculation here used to show the customer a total
  // that differed from the invoice by a few piastres.
  const fullTotals = calculateSplitItemsInvoiceTotals({
    paidItems: cart,
    discountPercent,
    taxRatePercent,
    taxPricingMode,
    cashbackDiscount,
    serviceChargePercent,
    enableServiceCharge,
    deliveryFee,
  });
  const fullTotal = fullTotals.total;
  const fullSubtotal = fullTotals.subtotal;

  // The cashback and the service charge of the whole bill are shared with the
  // part that is being paid now, proportionally to its share of the cart.
  const partSubtotal = selectedSplitItems.reduce(
    (sum, item) => sum + getCartItemUnitPrice(item) * item.quantity,
    0
  );
  const partShare = fullSubtotal > 0 ? partSubtotal / fullSubtotal : 0;
  const partCashback = roundMoney(cashbackDiscount * partShare);
  const partServiceCharge = roundMoney(fullTotals.serviceChargeAmount * partShare);
  const partDeliveryFee = roundMoney(deliveryFee * partShare);

  const partialTotals = calculateSplitItemsInvoiceTotals({
    paidItems: selectedSplitItems,
    discountPercent,
    taxRatePercent,
    taxPricingMode,
    cashbackDiscount: partCashback,
    serviceChargePercent,
    enableServiceCharge,
    deliveryFee: partDeliveryFee,
  });
  const partialSubtotal = partialTotals.subtotal;
  const partialTotal = partialTotals.total;

  // Remaining in cart after this split
  const remainingTotal = Math.max(0, roundMoney(fullTotal - partialTotal));

  // Cash validation — the same helper the POS uses, so the shortfall is
  // calculated in cents and never with a float comparison.
  const hasCashInput = cashTendered.trim() !== '';
  const parsedCash = hasCashInput ? parseFloat(cashTendered) : partialTotal;
  const cashBreakdown = calculateCashChange(
    partialTotal,
    hasCashInput && !Number.isNaN(parsedCash) ? parsedCash : null
  );
  const isCashUnderpaid = paymentMethod === 'cash' && cashBreakdown.isUnderpaid;
  const cashShortfall = cashBreakdown.shortfall;
  const cashChange = paymentMethod === 'cash' && !isCashUnderpaid ? cashBreakdown.change : 0;

  const canConfirm =
    selectedSplitItems.length > 0 &&
    partialTotal > 0 &&
    (paymentMethod !== 'cash' || !isCashUnderpaid);

  const handleConfirm = () => {
    if (!canConfirm) return;
    onConfirmSplitPayment({
      paidItems: selectedSplitItems,
      paymentMethod,
      paidAmount: paymentMethod === 'cash' ? parsedCash : partialTotal,
      changeAmount: paymentMethod === 'cash' ? cashChange : 0,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تقسيم الفاتورة بالأصناف أو بالتساوي"
        className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl space-y-4 my-auto text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Split className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                تقسيم الفاتورة بالأصناف أو بالتساوي (Split Bill)
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">
                حدد الأصناف والكميات التي سيدفعها العميل الأول في بون مستقل وتبقى باقي الأصناف مفتوحة
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => setSplitTab('by_items')}
            className={`py-2 px-3 rounded-md font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              splitTab === 'by_items'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Split className="h-3.5 w-3.5" />
            <span>تقسيم بالأصناف والكميات (بون جزئي)</span>
          </button>
          <button
            type="button"
            onClick={() => setSplitTab('equal_shares')}
            className={`py-2 px-3 rounded-md font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              splitTab === 'equal_shares'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>حاسبة التقسيم بالتساوي على الأفراد</span>
          </button>
        </div>

        {splitTab === 'equal_shares' ? (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-900">اختر عدد الأفراد المشتركين في الفاتورة:</span>
              <div className="flex items-center gap-1.5">
                {[2, 3, 4, 5, 6, 8].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setEqualPersons(num)}
                    className={`h-8 w-8 rounded-lg font-mono tabular-nums font-bold transition-colors cursor-pointer ${
                      equalPersons === num
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
              <div className="rounded-lg bg-white border border-slate-200 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">إجمالي الفاتورة الكلي</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {formatCurrency(fullTotal, currency, dialect)}
                </div>
              </div>
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3.5">
                <div className="text-[11px] font-semibold text-emerald-900">
                  نصيب كل فرد (<span className="font-mono tabular-nums">{equalPersons}</span> أفراد)
                </div>
                <div className="text-lg font-bold font-mono tabular-nums text-emerald-800 mt-1">
                  {formatCurrency(fullTotal / equalPersons, currency, dialect)}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Item & Quantity Selector */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 px-1">
                <span>حدد الأصناف والكمية المراد محاسبتها الآن:</span>
                <button
                  type="button"
                  onClick={() => {
                    const allMap: Record<string, number> = {};
                    cart.forEach((i) => {
                      allMap[getCartItemLineKey(i)] = i.quantity;
                    });
                    setSelectedQtyMap(allMap);
                  }}
                  className="text-emerald-700 hover:underline font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  تحديد الكل
                </button>
              </div>

              {cart.map((item) => {
                const lineKey = getCartItemLineKey(item);
                const unitPrice = getCartItemUnitPrice(item);
                const selectedQty = selectedQtyMap[lineKey] || 0;
                const isSelected = selectedQty > 0;
                return (
                  <div
                    key={lineKey}
                    className={`p-3 rounded-lg border flex items-center justify-between gap-3 transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/50 border-emerald-300'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleItemSelection(item)}
                      className="flex items-center gap-2.5 text-right flex-1 min-w-0 cursor-pointer"
                    >
                      <div
                        className={`h-5 w-5 rounded-md flex items-center justify-center border shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">
                          {getCartItemDisplayTitle(item)}
                        </div>
                        <div className="text-[10px] font-medium text-slate-500">
                          الكمية الكلية:{' '}
                          <span className="font-mono tabular-nums">
                            {item.quantity} × {unitPrice}
                          </span>{' '}
                          ج.م
                        </div>
                      </div>
                    </button>

                    {/* Quantity Stepper for Partial Item Split */}
                    <div className="flex items-center gap-1.5 bg-white rounded-lg border border-slate-200 p-1 shrink-0">
                      <button
                        type="button"
                        aria-label="تقليل الكمية"
                        onClick={() => adjustSelectedQty(item, -1)}
                        className="h-6 w-6 rounded-md bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-800 cursor-pointer transition-colors"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="min-w-[44px] text-center font-mono font-bold text-slate-900 tabular-nums">
                        {selectedQty} / {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="زيادة الكمية"
                        onClick={() => adjustSelectedQty(item, 1)}
                        className="h-6 w-6 rounded-md bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="font-mono font-bold text-slate-900 min-w-[64px] text-left tabular-nums">
                      {formatCurrency(unitPrice * selectedQty, currency, dialect)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Partial Totals Summary */}
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex justify-between text-slate-600 font-medium">
                <span>مجموع الأصناف المحددة (<span className="font-mono tabular-nums">{selectedSplitItems.length}</span> صنف):</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {formatCurrency(partialSubtotal, currency, dialect)}
                </span>
              </div>
              {partialTotals.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>خصم نسبي (<span className="font-mono tabular-nums">{discountPercent}%</span>):</span>
                  <span className="font-mono tabular-nums">
                    -{formatCurrency(partialTotals.discountAmount, currency, dialect)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-slate-600 font-medium">
                <span>ضريبة القيمة المضافة (<span className="font-mono tabular-nums">{taxRatePercent}%</span>):</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  +{formatCurrency(partialTotals.taxAmount, currency, dialect)}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 text-sm block">
                    المطلوب تحصيله لهذا البون الجزئي:
                  </span>
                  <span className="text-[10px] font-medium text-slate-500">
                    يتبقى في الفاتورة الأصلية بعد الدفع:{' '}
                    <strong className="font-mono tabular-nums text-slate-800">
                      {formatCurrency(remainingTotal, currency, dialect)}
                    </strong>
                  </span>
                </div>
                <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
                  {formatCurrency(partialTotal, currency, dialect)}
                </span>
              </div>
            </div>

            {/* Payment Method */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  paymentMethod === 'cash'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Banknote className="h-4 w-4" />
                <span>كاش</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  paymentMethod === 'card'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <CreditCard className="h-4 w-4" />
                <span>فيزا / كارت</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('instapay')}
                className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  paymentMethod === 'instapay'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Smartphone className="h-4 w-4" />
                <span>إنستا باي</span>
              </button>
            </div>

            {paymentMethod === 'cash' && partialTotal > 0 && (
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">المبلغ المستلم نقداً:</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCashTendered(partialTotal.toFixed(2))}
                    className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    بالظبط ({partialTotal.toFixed(0)} ج)
                  </button>
                  <input
                    type="number"
                    step="any"
                    aria-label="المبلغ المستلم نقداً"
                    placeholder={partialTotal.toFixed(0)}
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                    className="w-24 rounded-lg bg-white border border-slate-300 px-2 py-1 text-center font-mono tabular-nums font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>
            )}

            {isCashUnderpaid && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-300 text-rose-700 font-semibold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  المبلغ المدفوع أقل من قيمة الأصناف المحددة بـ{' '}
                  <span className="font-mono tabular-nums">{cashShortfall.toFixed(2)}</span> ج.م
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleConfirm}
              disabled={!canConfirm}
              className={`w-full py-2.5 px-4 rounded-lg font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                canConfirm
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                  : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
              }`}
            >
              <Printer className="h-4 w-4" />
              <span>
                {selectedSplitItems.length === 0
                  ? 'اختر صنفاً واحداً على الأقل للتقسيم'
                  : `تحصيل وطباعة بون الأصناف المحددة (${formatCurrency(partialTotal, currency, dialect)})`}
              </span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
