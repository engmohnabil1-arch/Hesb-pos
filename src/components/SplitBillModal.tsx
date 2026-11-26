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
  AlertTriangle,
  Users,
} from 'lucide-react';
import { ModalShell, MetricCell } from './ui/SaasPrimitives';
import {
  CartItem,
  Currency,
  Dialect,
  getCartItemDisplayTitle,
  getCartItemLineKey,
  getCartItemUnitPrice,
} from '../types';
import { formatCurrency } from '../utils/formatters';
import {
  calculateCashChange,
  calculateInvoiceTotals,
  multiplyMoney,
  roundMoney,
  roundQuantity,
  subtractMoney,
  sumMoney,
} from '../utils/money';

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
      const next = Math.max(0, Math.min(item.quantity, roundQuantity(current + delta)));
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

  // Full cart total (for equal split reference)
  const fullSubtotal = sumMoney(
    cart.map((i) => multiplyMoney(getCartItemUnitPrice(i), i.quantity))
  );
  const fullTaxExemptSubtotal = sumMoney(
    cart
      .filter((i) => i.product.isTaxExempt)
      .map((i) => multiplyMoney(getCartItemUnitPrice(i), i.quantity))
  );
  const fullTotals = calculateInvoiceTotals({
    subtotal: fullSubtotal,
    taxExemptSubtotal: fullTaxExemptSubtotal,
    discountPercent,
    taxRatePercent,
  });
  const fullTotal = fullTotals.total;

  // Partial split calculations
  const partialSubtotal = sumMoney(
    selectedSplitItems.map((i) => multiplyMoney(getCartItemUnitPrice(i), i.quantity))
  );
  const partialTaxExemptSubtotal = sumMoney(
    selectedSplitItems
      .filter((i) => i.product.isTaxExempt)
      .map((i) => multiplyMoney(getCartItemUnitPrice(i), i.quantity))
  );
  const partialTotals = calculateInvoiceTotals({
    subtotal: partialSubtotal,
    taxExemptSubtotal: partialTaxExemptSubtotal,
    discountPercent,
    taxRatePercent,
  });
  const partialDiscount = partialTotals.discountAmount;
  const partialTax = partialTotals.taxAmount;
  const partialTotal = partialTotals.total;

  // Remaining in cart after this split
  const remainingTotal = Math.max(0, subtractMoney(fullTotal, partialTotal));

  // Cash validation
  const hasCashInput = cashTendered.trim() !== '';
  const parsedCashInput = hasCashInput ? parseFloat(cashTendered) : null;
  const cashBreakdown = calculateCashChange(
    partialTotal,
    hasCashInput
      ? Number.isFinite(parsedCashInput as number)
        ? (parsedCashInput as number)
        : 0
      : null
  );
  const parsedCash = cashBreakdown.tendered;
  const isCashUnderpaid = paymentMethod === 'cash' && cashBreakdown.isUnderpaid;
  const cashShortfall = cashBreakdown.shortfall;
  const cashChange = paymentMethod === 'cash' ? cashBreakdown.change : 0;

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
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="تقسيم الفاتورة بالأصناف أو بالتساوي (Split Bill)"
      subtitle="حدد الأصناف والكميات التي سيدفعها العميل الأول في بون مستقل وتبقى باقي الأصناف مفتوحة"
      icon={<Split className="h-4 w-4" />}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4 text-xs">
        {/* Mode Switcher */}
        <div className="md3-segmented grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setSplitTab('by_items')}
            className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              splitTab === 'by_items'
                ? 'is-active'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Split className="h-3.5 w-3.5" />
            <span>تقسيم بالأصناف والكميات (بون جزئي)</span>
          </button>
          <button
            type="button"
            onClick={() => setSplitTab('equal_shares')}
            className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              splitTab === 'equal_shares'
                ? 'is-active'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>حاسبة التقسيم بالتساوي على الأفراد</span>
          </button>
        </div>

        {splitTab === 'equal_shares' ? (
          <div className="rounded-2xl bg-[#F8FAFC] border border-[#E5E7EB] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#0F172A]">اختر عدد الأفراد المشتركين في الفاتورة:</span>
              <div className="flex items-center gap-1.5">
                {[2, 3, 4, 5, 6, 8].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setEqualPersons(num)}
                    className={`h-9 w-9 rounded-xl font-mono tabular-nums font-bold transition-colors cursor-pointer ${
                      equalPersons === num
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-white border border-[#E5E7EB] text-[#0F172A] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5E7EB] overflow-hidden grid grid-cols-2 divide-x divide-x-reverse divide-[#E5E7EB]">
              <MetricCell
                label="إجمالي الفاتورة الكلي"
                value={formatCurrency(fullTotal, currency, dialect)}
              />
              <MetricCell
                tone="success"
                label={`نصيب كل فرد (${equalPersons} أفراد)`}
                value={formatCurrency(roundMoney(fullTotal / equalPersons), currency, dialect)}
              />
            </div>
          </div>
        ) : (
          <>
            {/* Item & Quantity Selector */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#64748B] px-1">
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
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/50 border-emerald-300'
                        : 'bg-[#F8FAFC] border-[#E5E7EB]'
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
                            : 'bg-white border-[#CBD5E1]'
                        }`}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-[#0F172A] truncate">
                          {getCartItemDisplayTitle(item)}
                        </div>
                        <div className="text-[10px] font-medium text-[#64748B]">
                          الكمية الكلية:{' '}
                          <span className="font-mono tabular-nums">
                            {item.quantity} × {unitPrice}
                          </span>{' '}
                          ج.م
                        </div>
                      </div>
                    </button>

                    {/* Quantity Stepper for Partial Item Split */}
                    <div className="flex items-center gap-1.5 bg-white rounded-xl border border-[#E5E7EB] p-1 shrink-0">
                      <button
                        type="button"
                        aria-label="تقليل الكمية"
                        onClick={() => adjustSelectedQty(item, -1)}
                        className="h-7 w-7 rounded-lg bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center text-[#0F172A] cursor-pointer transition-colors"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="min-w-[44px] text-center font-mono font-bold text-[#0F172A] tabular-nums">
                        {selectedQty} / {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="زيادة الكمية"
                        onClick={() => adjustSelectedQty(item, 1)}
                        className="h-7 w-7 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="font-mono font-bold text-[#0F172A] min-w-[64px] text-left tabular-nums">
                      {formatCurrency(multiplyMoney(unitPrice, selectedQty), currency, dialect)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Partial Totals Summary */}
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] space-y-1.5">
              <div className="flex justify-between text-[#475569] font-medium">
                <span>مجموع الأصناف المحددة (<span className="font-mono tabular-nums">{selectedSplitItems.length}</span> صنف):</span>
                <span className="font-mono font-bold text-[#0F172A] tabular-nums">
                  {formatCurrency(partialSubtotal, currency, dialect)}
                </span>
              </div>
              {partialDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>خصم نسبي (<span className="font-mono tabular-nums">{discountPercent}%</span>):</span>
                  <span className="font-mono tabular-nums">
                    -{formatCurrency(partialDiscount, currency, dialect)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#475569] font-medium">
                <span>ضريبة القيمة المضافة (<span className="font-mono tabular-nums">{taxRatePercent}%</span>):</span>
                <span className="font-mono font-bold text-[#0F172A] tabular-nums">
                  +{formatCurrency(partialTax, currency, dialect)}
                </span>
              </div>
              <div className="pt-2 border-t border-[#E5E7EB] flex items-center justify-between">
                <div>
                  <span className="font-extrabold text-[#0F172A] text-sm block">
                    المطلوب تحصيله لهذا البون الجزئي
                  </span>
                  <span className="text-[10px] font-medium text-[#64748B]">
                    يتبقى في الفاتورة الأصلية بعد الدفع:{' '}
                    <strong className="font-mono tabular-nums text-[#0F172A]">
                      {formatCurrency(remainingTotal, currency, dialect)}
                    </strong>
                  </span>
                </div>
                <span className="text-lg font-extrabold font-mono tabular-nums text-[#0F172A]">
                  {formatCurrency(partialTotal, currency, dialect)}
                </span>
              </div>
            </div>

            {/* Payment Method */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`h-10 px-3 rounded-xl font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  paymentMethod === 'cash'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white border-[#E5E7EB] text-[#475569] hover:bg-[#F8FAFC]'
                }`}
              >
                <Banknote className="h-4 w-4" />
                <span>كاش</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`h-10 px-3 rounded-xl font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  paymentMethod === 'card'
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white border-[#E5E7EB] text-[#475569] hover:bg-[#F8FAFC]'
                }`}
              >
                <CreditCard className="h-4 w-4" />
                <span>فيزا / كارت</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('instapay')}
                className={`h-10 px-3 rounded-xl font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  paymentMethod === 'instapay'
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white border-[#E5E7EB] text-[#475569] hover:bg-[#F8FAFC]'
                }`}
              >
                <Smartphone className="h-4 w-4" />
                <span>إنستا باي</span>
              </button>
            </div>

            {paymentMethod === 'cash' && partialTotal > 0 && (
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] flex items-center justify-between gap-2">
                <span className="font-semibold text-[#0F172A]">المبلغ المستلم نقداً:</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCashTendered(partialTotal.toFixed(2))}
                    className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
                    className="w-28 h-9 rounded-xl bg-white border border-[#E5E7EB] px-2.5 text-center font-mono tabular-nums font-bold text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                  />
                </div>
              </div>
            )}

            {isCashUnderpaid && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 font-semibold flex items-center gap-2">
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
              className={`w-full h-11 px-4 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                canConfirm
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                  : 'bg-[#F1F5F9] text-[#94A3B8] border border-[#E5E7EB] cursor-not-allowed'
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
    </ModalShell>
  );
};
