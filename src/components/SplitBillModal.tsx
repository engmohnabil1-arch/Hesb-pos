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
import { CartItem, Currency, Dialect } from '../types';
import { formatCurrency } from '../utils/formatters';

interface SplitBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  taxRatePercent: number;
  discountPercent: number;
  currency: Currency;
  dialect: Dialect;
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
        initialMap[item.product.id] = idx === 0 ? Math.min(1, item.quantity) : 0;
      });
      setSelectedQtyMap(initialMap);
      setCashTendered('');
      setPaymentMethod('cash');
    }
  }, [isOpen, cart]);

  if (!isOpen) return null;

  const toggleItemSelection = (item: CartItem) => {
    setSelectedQtyMap((prev) => {
      const current = prev[item.product.id] || 0;
      return {
        ...prev,
        [item.product.id]: current > 0 ? 0 : item.quantity,
      };
    });
  };

  const adjustSelectedQty = (item: CartItem, delta: number) => {
    setSelectedQtyMap((prev) => {
      const current = prev[item.product.id] || 0;
      const next = Math.max(0, Math.min(item.quantity, Number((current + delta).toFixed(2))));
      return {
        ...prev,
        [item.product.id]: next,
      };
    });
  };

  // Build list of items being paid in this partial split
  const selectedSplitItems: CartItem[] = cart
    .map((item) => {
      const selQty = selectedQtyMap[item.product.id] || 0;
      if (selQty <= 0) return null;
      return {
        ...item,
        quantity: selQty,
      };
    })
    .filter(Boolean) as CartItem[];

  // Full cart total (for equal split reference)
  const fullSubtotal = cart.reduce((s, i) => s + i.product.price * i.quantity, 0);
  const fullDiscount = (fullSubtotal * Math.min(100, Math.max(0, discountPercent))) / 100;
  const fullTaxable = Math.max(0, fullSubtotal - fullDiscount);
  const fullTax = (fullTaxable * Math.max(0, taxRatePercent)) / 100;
  const fullTotal = Number((fullTaxable + fullTax).toFixed(2));

  // Partial split calculations
  const partialRawSubtotal = selectedSplitItems.reduce(
    (s, i) => s + i.product.price * i.quantity,
    0
  );
  const partialSubtotal = Number(partialRawSubtotal.toFixed(2));
  const partialDiscount = Number(
    ((partialSubtotal * Math.min(100, Math.max(0, discountPercent))) / 100).toFixed(2)
  );
  const partialTaxable = Math.max(0, partialSubtotal - partialDiscount);
  const partialTax = Number(((partialTaxable * Math.max(0, taxRatePercent)) / 100).toFixed(2));
  const partialTotal = Number((partialTaxable + partialTax).toFixed(2));

  // Remaining in cart after this split
  const remainingTotal = Math.max(0, Number((fullTotal - partialTotal).toFixed(2)));

  // Cash validation
  const hasCashInput = cashTendered.trim() !== '';
  const parsedCash = hasCashInput ? parseFloat(cashTendered) : partialTotal;
  const isCashUnderpaid =
    paymentMethod === 'cash' &&
    hasCashInput &&
    (isNaN(parsedCash) || parsedCash < partialTotal - 0.01);
  const cashShortfall = isCashUnderpaid
    ? Number((partialTotal - (isNaN(parsedCash) ? 0 : parsedCash)).toFixed(2))
    : 0;
  const cashChange =
    paymentMethod === 'cash' && !isCashUnderpaid && hasCashInput
      ? Math.max(0, Number((parsedCash - partialTotal).toFixed(2)))
      : 0;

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl space-y-4 my-auto text-xs">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
              <Split className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900">
                تقسيم الفاتورة بالأصناف أو بالتساوي (Split Bill)
              </h3>
              <p className="text-[11px] text-slate-500 font-semibold">
                حدد الأصناف والكميات التي سيدفعها العميل الأول في بون مستقل وتبقى باقي الأصناف مفتوحة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-2xl border border-slate-200">
          <button
            type="button"
            onClick={() => setSplitTab('by_items')}
            className={`py-2 px-3 rounded-xl font-black flex items-center justify-center gap-1.5 transition-all ${
              splitTab === 'by_items'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Split className="h-3.5 w-3.5" />
            <span>تقسيم بالأصناف والكميات (بون جزئي)</span>
          </button>
          <button
            type="button"
            onClick={() => setSplitTab('equal_shares')}
            className={`py-2 px-3 rounded-xl font-black flex items-center justify-center gap-1.5 transition-all ${
              splitTab === 'equal_shares'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>حاسبة التقسيم بالتساوي على الأفراد</span>
          </button>
        </div>

        {splitTab === 'equal_shares' ? (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-black text-slate-900">اختر عدد الأفراد المشتركين في الفاتورة:</span>
              <div className="flex items-center gap-1.5">
                {[2, 3, 4, 5, 6, 8].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setEqualPersons(num)}
                    className={`h-8 w-8 rounded-xl font-mono font-black transition ${
                      equalPersons === num
                        ? 'bg-amber-500 text-white'
                        : 'bg-white border border-slate-200 text-slate-800'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
              <div className="rounded-2xl bg-white border border-slate-200 p-3.5">
                <div className="text-[11px] font-bold text-slate-500">إجمالي الفاتورة الكلي</div>
                <div className="text-lg font-black font-mono tabular-nums text-slate-900 mt-1">
                  {formatCurrency(fullTotal, currency, dialect)}
                </div>
              </div>
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5">
                <div className="text-[11px] font-black text-amber-900">
                  نصيب كل فرد ({equalPersons} أفراد)
                </div>
                <div className="text-lg font-black font-mono tabular-nums text-[#0F4C5C] mt-1">
                  {formatCurrency(fullTotal / equalPersons, currency, dialect)}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Item & Quantity Selector */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 px-1">
                <span>حدد الأصناف والكمية المراد محاسبتها الآن:</span>
                <button
                  type="button"
                  onClick={() => {
                    const allMap: Record<string, number> = {};
                    cart.forEach((i) => {
                      allMap[i.product.id] = i.quantity;
                    });
                    setSelectedQtyMap(allMap);
                  }}
                  className="text-amber-700 hover:underline font-black"
                >
                  تحديد الكل
                </button>
              </div>

              {cart.map((item) => {
                const selectedQty = selectedQtyMap[item.product.id] || 0;
                const isSelected = selectedQty > 0;
                return (
                  <div
                    key={item.product.id}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-3 transition-all ${
                      isSelected
                        ? 'bg-amber-50/50 border-amber-300'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleItemSelection(item)}
                      className="flex items-center gap-2.5 text-right flex-1 min-w-0"
                    >
                      <div
                        className={`h-5 w-5 rounded-lg flex items-center justify-center border shrink-0 ${
                          isSelected
                            ? 'bg-amber-500 border-amber-500 text-white'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </div>
                      <div className="min-w-0">
                        <div className="font-black text-slate-900 truncate">
                          {item.product.nameEg}
                        </div>
                        <div className="text-[10px] font-bold text-slate-500 font-mono tabular-nums">
                          الكمية الكلية: {item.quantity} × {item.product.price} ج.م
                        </div>
                      </div>
                    </button>

                    {/* Quantity Stepper for Partial Item Split */}
                    <div className="flex items-center gap-1.5 bg-white rounded-xl border border-slate-200 p-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => adjustSelectedQty(item, -1)}
                        className="h-6 w-6 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-800"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="min-w-[44px] text-center font-mono font-black text-slate-900 tabular-nums">
                        {selectedQty} / {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustSelectedQty(item, 1)}
                        className="h-6 w-6 rounded-lg bg-amber-500 text-white flex items-center justify-center"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="font-mono font-black text-slate-900 min-w-[64px] text-left tabular-nums">
                      {formatCurrency(item.product.price * selectedQty, currency, dialect)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Partial Totals Summary */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex justify-between text-slate-600 font-bold">
                <span>مجموع الأصناف المحددة ({selectedSplitItems.length} صنف):</span>
                <span className="font-mono font-black text-slate-900 tabular-nums">
                  {formatCurrency(partialSubtotal, currency, dialect)}
                </span>
              </div>
              {partialDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-black">
                  <span>خصم نسبي ({discountPercent}%):</span>
                  <span className="font-mono tabular-nums">
                    -{formatCurrency(partialDiscount, currency, dialect)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-slate-600 font-bold">
                <span>ضريبة القيمة المضافة ({taxRatePercent}%):</span>
                <span className="font-mono font-black text-slate-900 tabular-nums">
                  +{formatCurrency(partialTax, currency, dialect)}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                <div>
                  <span className="font-black text-slate-900 text-sm block">
                    المطلوب تحصيله لهذا البون الجزئي:
                  </span>
                  <span className="text-[10px] font-bold text-slate-500">
                    يتبقى في الفاتورة الأصلية بعد الدفع:{' '}
                    <strong className="font-mono text-slate-800">
                      {formatCurrency(remainingTotal, currency, dialect)}
                    </strong>
                  </span>
                </div>
                <span className="text-lg font-black font-mono tabular-nums text-[#0F4C5C]">
                  {formatCurrency(partialTotal, currency, dialect)}
                </span>
              </div>
            </div>

            {/* Payment Method */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`py-2 rounded-xl font-black flex items-center justify-center gap-1.5 border ${
                  paymentMethod === 'cash'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <Banknote className="h-4 w-4" />
                <span>كاش</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`py-2 rounded-xl font-black flex items-center justify-center gap-1.5 border ${
                  paymentMethod === 'card'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <CreditCard className="h-4 w-4" />
                <span>فيزا / كارت</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('instapay')}
                className={`py-2 rounded-xl font-black flex items-center justify-center gap-1.5 border ${
                  paymentMethod === 'instapay'
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <Smartphone className="h-4 w-4" />
                <span>إنستا باي</span>
              </button>
            </div>

            {paymentMethod === 'cash' && partialTotal > 0 && (
              <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                <span className="font-black text-slate-800">المبلغ المستلم نقداً:</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCashTendered(partialTotal.toFixed(2))}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white font-black text-[10px]"
                  >
                    بالظبط ({partialTotal.toFixed(0)}ج)
                  </button>
                  <input
                    type="number"
                    step="any"
                    placeholder={partialTotal.toFixed(0)}
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                    className="w-24 rounded-lg bg-white border border-slate-200 px-2 py-1 text-center font-mono font-black"
                  />
                </div>
              </div>
            )}

            {isCashUnderpaid && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 font-bold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>المبلغ المدفوع أقل من قيمة الأصناف المحددة بـ {cashShortfall.toFixed(2)} ج.م</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleConfirm}
              disabled={!canConfirm}
              className={`w-full py-3 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
                canConfirm
                  ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-md'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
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
