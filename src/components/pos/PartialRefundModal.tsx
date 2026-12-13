// Partial refund & instant item exchange (المرتجع الجزئي والاستبدال الفوري).
// Extracted verbatim from PosView.tsx (Phase 7, step 35): the modal JSX and its
// eleven refund-form fields moved together; PosView still owns the open flag,
// the audit log, the stock callbacks and the exchange-credit opener, all
// injected under their original names so the JSX body is unchanged.
// Loaded on demand (React.lazy) from PosView so the POS main chunk stays lean.
import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Printer, RotateCcw, Search, X } from 'lucide-react';
import type { AuditLogEntry, Branch, Currency, Dialect, Order, Product, UserRole } from '../../types';
import { getCartItemDisplayTitle, getCartItemUnitPrice } from '../../types';
import { printReturnSlip80mm } from '../../utils/printer';
import { formatCurrency } from '../../utils/formatters';
import { calculateInstantExchangeDiff, calculatePartialRefundTotals, calculateProportionalRefundAmount, calculateRemainingRefundAmount, multiplyMoney, roundQuantity, sumMoney } from '../../utils/money';
import { getVisibleInvoicesForRole } from '../../services/invoiceService';

/** The invoice a store-credit refund was issued for, as seen by the POS. */
export interface ExchangeCreditSourceOrder {
  id: string;
  orderNumber: string;
}

export interface PartialRefundModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  lastOrder?: Order | null;
  userRole: UserRole;
  cashierName: string;
  products: Product[];
  currentBranch: Branch;
  currency: Currency;
  dialect: Dialect;
  activityRefundReasons: string[];
  outOfStock86Map: Record<string, boolean>;
  emitAuditLog?: (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => void;
  onUpdateOrderPaymentMethod?: (orderId: string, newPaymentMethod: 'cash' | 'card' | 'instapay') => boolean | void;
  onApplyPartialRefundRestock?: (params: {
    order: Order;
    returnedLines: { product: Product; quantity: number; lineIndex?: number }[];
    restock: boolean;
    refundReason: string;
    totalRefundAmount: number;
    refundMode?: 'cash' | 'store_credit';
    refundTender?: 'original_tender' | 'cash_drawer';
  }) => { ok: boolean; errorMessage?: string } | void;
  onApplyInstantExchangeStock?: (params: {
    order: Order;
    returnedLines: { product: Product; quantity: number; lineIndex?: number }[];
    restockReturned: boolean;
    replacementProduct: Product;
    replacementQty: number;
    netPriceDiff: number;
  }) => { ok: boolean; errorMessage?: string } | void;
  onOpenExchangeCreditFromRefund: (params: {
    order: ExchangeCreditSourceOrder;
    amount: number;
  }) => { ok: boolean; errorMessage?: string };
  onActiveComboBadge: (badge: string) => void;
  initialRefundOrderId?: string;
}

// Partial Refund & Instant Exchange State (المرتجع الجزئي والاستبدال الفوري)
export function PartialRefundModal(props: PartialRefundModalProps) {
  const {
    isOpen: isPartialRefundOpen,
    orders,
    lastOrder,
    userRole,
    cashierName,
    products,
    currentBranch,
    currency,
    dialect,
    activityRefundReasons,
    outOfStock86Map,
    emitAuditLog,
    onUpdateOrderPaymentMethod,
    onApplyPartialRefundRestock,
    onApplyInstantExchangeStock,
  } = props;
  const onClose = props.onClose;
  const openExchangeCreditFromRefund = props.onOpenExchangeCreditFromRefund;
  const setActiveComboBadge = props.onActiveComboBadge;

  // Partial Refund & Instant Exchange State
  const [refundQuantities, setRefundQuantities] = useState<Record<number, number>>({});
  const [refundCondition, setRefundCondition] = useState<'restock' | 'waste'>('restock');
  const [refundSuccessMsg, setRefundSuccessMsg] = useState<string>('');
  const [refundErrorMsg, setRefundErrorMsg] = useState<string>('');
  const [refundOrderSearch, setRefundOrderSearch] = useState<string>('');
  const [refundPaymentFilter, setRefundPaymentFilter] = useState<string>('all');
  const [selectedRefundOrderId, setSelectedRefundOrderId] = useState<string>('');
  const [exchangeProductId, setExchangeProductId] = useState<string>('');
  const [exchangeQty, setExchangeQty] = useState<number>(1);
  const [refundReason, setRefundReason] = useState<string>('');
  const [refundTenderChoice, setRefundTenderChoice] = useState<'original_tender' | 'cash_drawer'>(
    'original_tender'
  );


  // Opening the modal from PosView previously reset these fields before the
  // manager-override gate; mirror that here on every (re)open.
  useEffect(() => {
    if (isPartialRefundOpen) {
      setRefundQuantities({ 0: 1 });
      setRefundSuccessMsg('');
      setRefundOrderSearch('');
      setSelectedRefundOrderId(props.initialRefundOrderId || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPartialRefundOpen]);

  if (!isPartialRefundOpen) return null;

  return (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-5"
    onClick={() => onClose()}
    dir="rtl"
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label="نظام المرتجع الجزئي والاستبدال الفوري"
      className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-2xl text-xs overflow-hidden"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Pinned Top Header */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[var(--md-sys-color-surface-container-low)] border-b border-[var(--md-sys-color-outline-variant)] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
            <RotateCcw className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)] truncate">
              نظام المرتجع الجزئي والاستبدال الفوري (F9)
            </h3>
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium truncate">
              اختر الصنف والكمية المراد إرجاعها لاسترداد قيمتها نقداً أو استبدالها بصنف آخر
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label="إغلاق"
          onClick={() => onClose()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] hover:text-white border border-[var(--md-sys-color-outline-variant)] font-bold text-xs transition cursor-pointer shrink-0"
        >
          <X className="h-4 w-4 stroke-[2.5]" />
          <span>إغلاق</span>
        </button>
      </div>

      {(() => {
        const allAvailableOrders = getVisibleInvoicesForRole(
          orders.length > 0 ? orders : lastOrder ? [lastOrder] : [],
          userRole,
          cashierName
        );
        const filteredRefundOrders = allAvailableOrders.filter((orderItem) => {
          if (refundPaymentFilter !== 'all' && orderItem.paymentMethod !== refundPaymentFilter) {
            return false;
          }
          if (!refundOrderSearch.trim()) return true;
          const query = refundOrderSearch.trim().toLowerCase();
          return (
            orderItem.orderNumber.toLowerCase().includes(query) ||
            orderItem.timestamp.toLowerCase().includes(query) ||
            (orderItem.customerName && orderItem.customerName.toLowerCase().includes(query)) ||
            (orderItem.customerPhone && orderItem.customerPhone.includes(query)) ||
            (orderItem.deliveryDetails?.customerPhone &&
              orderItem.deliveryDetails.customerPhone.includes(query))
          );
        });
        const targetRefundOrder =
          allAvailableOrders.find((orderItem) => orderItem.id === selectedRefundOrderId) ||
          filteredRefundOrders[0] ||
          allAvailableOrders[0] ||
          null;

        if (!targetRefundOrder) {
          return (
            <>
              <div className="py-12 px-4 text-center text-[var(--md-sys-color-on-surface-variant)] font-bold flex-1">
                لا توجد فواتير مسجلة حتى الآن لإجراء مرتجع أو استبدال عليها.
              </div>
              <div className="border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-5 py-3 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => onClose()}
                  className="px-5 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs cursor-pointer"
                >
                  إغلاق النافذة
                </button>
              </div>
            </>
          );
        }

        const getMaxReturnableForLine = (idx: number) => {
          if (targetRefundOrder.status === 'refunded') return 0;
          const item = targetRefundOrder.items[idx];
          if (!item) return 0;
          const alreadyReturned = Math.max(
            0,
            targetRefundOrder.partialReturnedQuantities?.[String(idx)] || 0
          );
          return Math.max(0, roundQuantity(item.quantity - alreadyReturned));
        };
        const isOrderFullyReturned =
          targetRefundOrder.status === 'refunded' ||
          targetRefundOrder.items.every((_, idx) => getMaxReturnableForLine(idx) <= 0);

        const orderItemsRawSubtotal = sumMoney(
          targetRefundOrder.items.map((it) =>
            multiplyMoney(getCartItemUnitPrice(it), it.quantity)
          )
        );
        const returnedRawVal = calculatePartialRefundTotals(
          targetRefundOrder.items.map((cartItem, idx) => ({
            unitPrice: getCartItemUnitPrice(cartItem),
            quantity: Math.min(getMaxReturnableForLine(idx), refundQuantities[idx] || 0),
          }))
        );
        // ACCOUNTING (audit M-14): every return on the same invoice shares out what is still
        // un-refunded, weighted by the raw value of the items that are STILL on the invoice.
        // Using the first-return formula again would have paid back more than was collected.
        const totalRefundVal = calculateRemainingRefundAmount({
          orderTotal: targetRefundOrder.total,
          deliveryFee: targetRefundOrder.deliveryDetails?.deliveryFee || 0,
          itemsRawSubtotal: orderItemsRawSubtotal,
          alreadyRefundedAmount: targetRefundOrder.partialRefundAmount || 0,
          returnedRawAmount: returnedRawVal,
          remainingRawAmount: calculatePartialRefundTotals(
            targetRefundOrder.items.map((it, idx) => ({
              unitPrice: getCartItemUnitPrice(it),
              quantity: getMaxReturnableForLine(idx),
            }))
          ),
        });

        const returnedLinesForPrint = targetRefundOrder.items
          .map((cartItem, idx) => ({
            name: getCartItemDisplayTitle(cartItem),
            qty: Math.min(getMaxReturnableForLine(idx), refundQuantities[idx] || 0),
            price: getCartItemUnitPrice(cartItem),
          }))
          .filter((line) => line.qty > 0);

        return (
          <>
            {/* Scrollable Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
              {refundErrorMsg && (
                <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/40 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] font-bold flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]" />
                  <span>{refundErrorMsg}</span>
                </div>
              )}
              {refundSuccessMsg && (
                <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/40 border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)] font-bold flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]" />
                  <span>{refundSuccessMsg}</span>
                </div>
              )}
              {isOrderFullyReturned && (
                <div className="p-3 rounded-2xl bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/40 border border-[var(--md-sys-color-on-tertiary-container)] dark:border-[var(--md-sys-color-on-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] font-bold text-xs">
                  تم استرجاع هذه الفاتورة بالكامل مسبقاً — لا توجد كميات متبقية للمرتجع أو الاستبدال.
                </div>
              )}

              {/* Multi-Invoice Search & Payment Method Filter */}
              <div className="bg-[var(--md-sys-color-surface-container-low)] p-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="relative sm:col-span-2">
                    <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                    <input
                      type="text"
                      aria-label="بحث برقم البون أو الوقت أو العميل"
                      value={refundOrderSearch}
                      onChange={(e) => setRefundOrderSearch(e.target.value)}
                      placeholder="ابحث برقم البون (مثال: 104) أو الوقت أو اسم/هاتف العميل..."
                      className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] pr-8 pl-3 py-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] placeholder-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                  <select
                    aria-label="تصفية الفواتير حسب طريقة الدفع"
                    value={refundPaymentFilter}
                    onChange={(e) => setRefundPaymentFilter(e.target.value)}
                    className="rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  >
                    <option value="all">كل طرق الدفع ({allAvailableOrders.length})</option>
                    <option value="cash">فواتير نقدي (كاش)</option>
                    <option value="card">فواتير فيزا / بطاقة</option>
                    <option value="instapay">فواتير إنستا باي / محفظة</option>
                    <option value="credit">فواتير آجل</option>
                  </select>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <select
                    aria-label="اختيار الفاتورة المرجعية للمرتجع"
                    value={targetRefundOrder.id}
                    onChange={(e) => {
                      setSelectedRefundOrderId(e.target.value);
                      setRefundQuantities({});
                      setRefundTenderChoice('original_tender');
                      setRefundSuccessMsg('');
                      setRefundErrorMsg('');
                    }}
                    className="flex-1 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  >
                    {filteredRefundOrders.slice(0, 40).map((ord) => (
                      <option key={ord.id} value={ord.id}>
                        {ord.orderNumber} — {ord.timestamp} — ({ord.total.toFixed(0)} ج.م ·{' '}
                        {ord.paymentMethod === 'cash'
                          ? 'كاش'
                          : ord.paymentMethod === 'card'
                          ? 'فيزا'
                          : ord.paymentMethod === 'instapay'
                          ? 'إنستا باي'
                          : 'آجل'}
                        ){ord.status === 'refunded' ? ' [مرتجع بالكامل]' : ''}
                        {ord.customerName ? ` - ${ord.customerName}` : ''}
                      </option>
                    ))}
                  </select>

                  {/* 1-Click Select Full Invoice for Complete Return */}
                  <button
                    type="button"
                    disabled={isOrderFullyReturned}
                    onClick={() => {
                      const allMap: Record<number, number> = {};
                      targetRefundOrder.items.forEach((_, idx) => {
                        const rem = getMaxReturnableForLine(idx);
                        if (rem > 0) allMap[idx] = rem;
                      });
                      setRefundQuantities(allMap);
                      setRefundErrorMsg('');
                    }}
                    className="px-4 py-2 rounded-full bg-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error)] disabled:opacity-40 text-white font-bold text-[11px] whitespace-nowrap transition cursor-pointer"
                  >
                    تحديد المتبقي بالكامل (مرتجع كلي)
                  </button>
                </div>
              </div>

              {/* Invoice Header & Quick Payment Method Correction */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--md-sys-color-surface-container-low)] p-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
                <div>
                  <span className="text-[var(--md-sys-color-on-surface-variant)]">رقم الفاتورة المرجعية: </span>
                  <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)] text-sm">
                    {targetRefundOrder.orderNumber}
                  </strong>
                  <span className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] mr-2 tabular-nums">
                    ({targetRefundOrder.timestamp})
                  </span>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                    إجمالي الفاتورة:{' '}
                    <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                      {formatCurrency(targetRefundOrder.total, currency, dialect)}
                    </strong>
                  </div>
                </div>

                {/* Modify Payment Method of Past Invoice */}
                <div className="flex items-center gap-1.5 bg-[var(--md-sys-color-surface-container-lowest)] px-2.5 py-1.5 rounded-full border border-[var(--md-sys-color-outline-variant)]">
                  <span className="text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                    تعديل طريقة دفع البون:
                  </span>
                  {(['cash', 'card', 'instapay'] as const).map((pm) => {
                    const isCurrentPm = targetRefundOrder.paymentMethod === pm;
                    const pmLabel =
                      pm === 'cash' ? 'كاش' : pm === 'card' ? 'فيزا' : 'إنستا باي';
                    return (
                      <button
                        key={pm}
                        type="button"
                        onClick={() => {
                          if (isCurrentPm) return;
                          const didUpdate = onUpdateOrderPaymentMethod
                            ? onUpdateOrderPaymentMethod(targetRefundOrder.id, pm) !== false
                            : false;
                          if (!didUpdate) {
                            setRefundSuccessMsg(
                              '⚠️ غير مصرح لك بتعديل طريقة دفع الفاتورة — يتطلب صلاحية مدير الفرع أو المالك.'
                            );
                            return;
                          }
                          if (emitAuditLog) {
                            emitAuditLog({
                              actionType: 'reprint_receipt',
                              title: `تعديل طريقة دفع الفاتورة (${targetRefundOrder.orderNumber}) إلى ${pmLabel}`,
                              details: `قيمة الفاتورة: ${targetRefundOrder.total.toFixed(2)} ج.م`,
                              reason: 'تصحيح طريقة الدفع على الفاتورة',
                              cashierName,
                              approvedBy: userRole === 'admin' ? 'المالك' : 'مدير الفرع',
                              orderNumber: targetRefundOrder.orderNumber,
                            });
                          }
                          setRefundSuccessMsg(
                            `تم تعديل طريقة دفع الفاتورة (${targetRefundOrder.orderNumber}) إلى (${pmLabel}) وتحديث تقارير الوردية!`
                          );
                        }}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all cursor-pointer ${
                          isCurrentPm
                            ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                            : 'bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)]'
                        }`}
                      >
                        {pmLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Activity-Specific Return Reason Selector & Condition */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[var(--md-sys-color-surface-container-low)] p-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
                <div>
                  <label htmlFor="pos-refund-reason-select" className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                    سبب المرتجع أو الاستبدال:
                  </label>
                  <select
                    id="pos-refund-reason-select"
                    value={refundReason || activityRefundReasons[0]}
                    onChange={(e) => setRefundReason(e.target.value)}
                    className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] p-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  >
                    {activityRefundReasons.map((rsn, idx) => (
                      <option key={idx} value={rsn}>
                        {rsn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                    حالة الأصناف المرتجعة للمخزن:
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRefundCondition('restock')}
                      className={`py-2 px-2 rounded-full font-bold text-[11px] border cursor-pointer ${
                        refundCondition === 'restock'
                          ? 'bg-[var(--md-sys-color-primary)] text-white border-[var(--md-sys-color-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                      }`}
                    >
                      إعادة للمخزن السليم
                    </button>
                    <button
                      type="button"
                      onClick={() => setRefundCondition('waste')}
                      className={`py-2 px-2 rounded-full font-bold text-[11px] border cursor-pointer ${
                        refundCondition === 'waste'
                          ? 'bg-[var(--md-sys-color-error)] text-white border-[var(--md-sys-color-error)]'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                      }`}
                    >
                      تسجيل كـ تالف / هالك
                    </button>
                  </div>
                </div>
              </div>

              {/* Items Table */}
              <div className="md3-table-wrap">
                <table className="md3-table">
                  <thead>
                    <tr>
                      <th>الصنف في الفاتورة</th>
                      <th className="text-center">المباع</th>
                      <th className="text-center">السعر</th>
                      <th className="text-center">الكمية المرتجعة</th>
                      <th className="text-center">قيمة المرتجع</th>
                    </tr>
                  </thead>
                  <tbody>
                    {targetRefundOrder.items.map((item, idx) => {
                      const maxReturnable = getMaxReturnableForLine(idx);
                      const alreadyReturned = Math.max(
                        0,
                        targetRefundOrder.partialReturnedQuantities?.[String(idx)] || 0
                      );
                      const rQty = Math.min(maxReturnable, refundQuantities[idx] || 0);
                      const uPrice = getCartItemUnitPrice(item);
                      const dTitle = getCartItemDisplayTitle(item);
                      return (
                        <tr key={idx} className={rQty > 0 ? 'bg-[var(--md-sys-color-error-container)]/40 dark:bg-[var(--md-sys-color-error-container)]/30' : ''}>
                          <td className="p-2.5 font-bold text-[var(--md-sys-color-on-surface)]">
                            <div>{dTitle}</div>
                            {alreadyReturned > 0 && (
                              <div className="text-[10px] font-semibold text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]">
                                مسترجع سابقاً: {alreadyReturned} · المتبقي: {maxReturnable}
                              </div>
                            )}
                          </td>
                          <td className="p-2.5 text-center font-mono font-bold tabular-nums">
                            {item.quantity}
                          </td>
                          <td className="p-2.5 text-center font-mono tabular-nums">
                            {uPrice.toFixed(2)} ج.م
                          </td>
                          <td className="p-2.5 text-center">
                            <div className="inline-flex items-center gap-1.5 bg-[var(--md-sys-color-surface-container)] rounded-full p-1 border border-[var(--md-sys-color-outline-variant)]">
                              <button
                                type="button"
                                disabled={rQty <= 0}
                                aria-label={`إنقاص الكمية المرتجعة لصنف ${dTitle}`}
                                onClick={() =>
                                  setRefundQuantities((prev) => ({
                                    ...prev,
                                    [idx]: Math.max(0, (prev[idx] || 0) - 1),
                                  }))
                                }
                                className="h-6 w-6 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container-high)] disabled:opacity-40 text-[var(--md-sys-color-on-surface)] font-bold cursor-pointer"
                              >
                                -
                              </button>
                              <span className="w-8 text-center font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                                {rQty}
                              </span>
                              <button
                                type="button"
                                disabled={maxReturnable <= 0 || rQty >= maxReturnable}
                                aria-label={`زيادة الكمية المرتجعة لصنف ${dTitle}`}
                                onClick={() =>
                                  setRefundQuantities((prev) => ({
                                    ...prev,
                                    [idx]: Math.min(
                                      maxReturnable,
                                      (prev[idx] || 0) + 1
                                    ),
                                  }))
                                }
                                className="h-6 w-6 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] disabled:opacity-40 text-white font-bold cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </td>
                          <td className="p-2.5 text-center font-mono font-bold tabular-nums text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]">
                            {(rQty * uPrice).toFixed(2)} ج.م
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Direct 1-Step Item Swap / Exchange Calculator */}
              <div className="rounded-2xl border border-[var(--md-sys-color-primary)]/70 dark:border-[var(--md-sys-color-primary)]/60 bg-[var(--md-sys-color-primary-container)]/40 dark:bg-[var(--md-sys-color-primary-container)]/25 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)] text-xs">
                    استبدال مباشر بصنف بديل (مع حساب فرق السعر تلقائياً):
                  </span>
                  <span className="text-[10px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                    اختر الصنف البديل لإتمام الاستبدال فوراً
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <select
                      aria-label="اختيار الصنف البديل الجديد"
                      value={exchangeProductId}
                      onChange={(e) => setExchangeProductId(e.target.value)}
                      className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    >
                      <option value="">— اختر الصنف البديل الجديد من القائمة —</option>
                      {products
                        .filter((p) => (p.trackStock === false || p.stock > 0) && !outOfStock86Map[p.id])
                        .map((prod) => (
                          <option key={prod.id} value={prod.id}>
                            {prod.nameEg} — ({prod.price.toFixed(2)} ج.م){' '}
                            {prod.trackStock === false ? '[خدمة]' : `[المتاح: ${prod.stock}]`}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="pos-exchange-qty" className="text-[11px] font-bold text-[var(--md-sys-color-on-surface)] shrink-0">
                      الكمية:
                    </label>
                    <input
                      id="pos-exchange-qty"
                      type="number"
                      min="1"
                      value={exchangeQty}
                      onChange={(e) => setExchangeQty(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 py-2 text-center font-mono font-bold tabular-nums text-xs text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                </div>

                {(() => {
                  const replacementProd = products.find((p) => p.id === exchangeProductId);
                  if (!replacementProd) return null;
                  const fallbackFirstItemVal = targetRefundOrder.items[0]
                    ? calculateProportionalRefundAmount({
                        orderTotal: targetRefundOrder.total,
                        deliveryFee: targetRefundOrder.deliveryDetails?.deliveryFee || 0,
                        itemsRawSubtotal: sumMoney(
                          targetRefundOrder.items.map((it) =>
                            multiplyMoney(getCartItemUnitPrice(it), it.quantity)
                          )
                        ),
                        returnedRawAmount: multiplyMoney(
                          getCartItemUnitPrice(targetRefundOrder.items[0]),
                          1
                        ),
                      })
                    : 0;
                  const effectiveRefundVal =
                    totalRefundVal > 0 ? totalRefundVal : fallbackFirstItemVal;
                  const { replacementTotal, netDifference: netDiff } =
                    calculateInstantExchangeDiff(
                      replacementProd.price,
                      exchangeQty,
                      effectiveRefundVal
                    );

                  return (
                    <div className="p-3 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5 text-[11px]">
                        <div>
                          قيمة المرتجع:{' '}
                          <strong className="font-mono tabular-nums text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]">
                            {effectiveRefundVal.toFixed(2)} ج.م
                          </strong>{' '}
                          | قيمة البديل ({replacementProd.nameEg} ×{exchangeQty}):{' '}
                          <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                            {replacementTotal.toFixed(2)} ج.م
                          </strong>
                        </div>
                        <div className="font-bold text-xs tabular-nums">
                          {netDiff > 0 ? (
                            <span className="text-[var(--md-sys-color-on-surface)]">
                              المطلوب تحصيله من العميل (فرق سعر): +{netDiff.toFixed(2)} ج.م
                            </span>
                          ) : netDiff < 0 ? (
                            <span className="text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]">
                              المطلوب رده للعميل من الدرج: {Math.abs(netDiff).toFixed(2)} ج.م
                            </span>
                          ) : (
                            <span className="text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]">
                              استبدال متكافئ (فرق السعر = 0.00 ج.م)
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isOrderFullyReturned}
                        onClick={() => {
                          setRefundErrorMsg('');
                          const firstAvailableIdx = targetRefundOrder.items.findIndex(
                            (_, i) => getMaxReturnableForLine(i) > 0
                          );
                          const returnedLines = targetRefundOrder.items
                            .map((cartItem, idx) => {
                              const maxRem = getMaxReturnableForLine(idx);
                              const selectedQty = Math.min(
                                maxRem,
                                refundQuantities[idx] ||
                                  (idx === firstAvailableIdx && totalRefundVal <= 0 ? Math.min(1, maxRem) : 0)
                              );
                              return {
                                product: cartItem.product,
                                quantity: selectedQty,
                                lineIndex: idx,
                              };
                            })
                            .filter((line) => line.quantity > 0);
                          if (returnedLines.length === 0) {
                            setRefundErrorMsg('لا توجد كمية متاحة للاستبدال في هذه الفاتورة.');
                            return;
                          }
                          if (replacementProd.stock < exchangeQty) {
                            setRefundErrorMsg(
                              `الرصيد المتاح للصنف البديل "${replacementProd.nameEg}" (${replacementProd.stock}) لا يكفي الكمية المطلوبة (${exchangeQty}).`
                            );
                            return;
                          }
                          const exchangeResult = onApplyInstantExchangeStock?.({
                            order: targetRefundOrder,
                            returnedLines,
                            restockReturned: refundCondition === 'restock',
                            replacementProduct: replacementProd,
                            replacementQty: exchangeQty,
                            netPriceDiff: netDiff,
                          });
                          if (exchangeResult && exchangeResult.ok === false) {
                            setRefundErrorMsg(
                              exchangeResult.errorMessage || 'تعذر تنفيذ الاستبدال الفوري.'
                            );
                            return;
                          }
                          if (emitAuditLog) {
                            emitAuditLog({
                              actionType: 'refund_order',
                              title: `استبدال فوري على فاتورة (${targetRefundOrder.orderNumber})`,
                              details: `البديل: ${replacementProd.nameEg} (×${exchangeQty}) | فرق السعر: ${netDiff.toFixed(
                                2
                              )} ج.م`,
                              reason: 'استبدال مباشر مع العميل',
                              cashierName,
                              approvedBy: 'الكاشير / المدير',
                              orderNumber: targetRefundOrder.orderNumber,
                              amountImpact: Math.abs(netDiff),
                            });
                          }
                          setRefundQuantities({});
                          setExchangeProductId('');
                          setRefundSuccessMsg(
                            `تم استبدال الصنف بـ (${replacementProd.nameEg} ×${exchangeQty}) وتحديث المخزون تلقائياً! (${
                              netDiff > 0
                                ? `تم تحصيل فرق ${netDiff.toFixed(2)} ج.م`
                                : netDiff < 0
                                ? `تم رد فرق ${Math.abs(netDiff).toFixed(2)} ج.م للعميل`
                                : 'بدون فرق سعر'
                            })`
                          );
                        }}
                        className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] disabled:opacity-40 text-white font-bold text-xs shrink-0 cursor-pointer"
                      >
                        إتمام الاستبدال الفوري
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>

            <div className="border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
              <div className="flex items-center justify-between sm:block">
                <span className="text-[var(--md-sys-color-on-surface-variant)] font-bold text-[11px] block">
                  إجمالي قيمة الأصناف المرتجعة:
                </span>
                <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]">
                  {formatCurrency(totalRefundVal, currency, dialect)}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {targetRefundOrder.paymentMethod !== 'cash' &&
                  targetRefundOrder.paymentMethod !== 'credit' && (
                    <div className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-lowest)] p-1 rounded-full border border-[var(--md-sys-color-outline-variant)]">
                      <button
                        type="button"
                        onClick={() => setRefundTenderChoice('original_tender')}
                        className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold transition cursor-pointer ${
                          refundTenderChoice === 'original_tender'
                            ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                            : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                        }`}
                      >
                        الاسترداد على وسيلة الدفع الأصلية
                      </button>
                      <button
                        type="button"
                        onClick={() => setRefundTenderChoice('cash_drawer')}
                        className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold transition cursor-pointer ${
                          refundTenderChoice === 'cash_drawer'
                            ? 'bg-[var(--md-sys-color-error)] text-white'
                            : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                        }`}
                      >
                        رد نقدي من درج الكاشير
                      </button>
                    </div>
                  )}
                <button
                  type="button"
                  onClick={() => {
                    if (totalRefundVal <= 0) {
                      const firstAvail = targetRefundOrder.items.findIndex(
                        (_, i) => getMaxReturnableForLine(i) > 0
                      );
                      if (firstAvail >= 0) {
                        setRefundQuantities({
                          [firstAvail]: Math.min(1, getMaxReturnableForLine(firstAvail)),
                        });
                      } else {
                        setRefundErrorMsg('لا توجد أصناف متبقية متاحة للطباعة.');
                      }
                      return;
                    }
                    printReturnSlip80mm({
                      branchName: currentBranch.name,
                      originalOrderNumber: targetRefundOrder.orderNumber,
                      cashierName,
                      modeLabel: 'إشعار مرتجع رسمي للعميل',
                      reason: refundReason || activityRefundReasons[0],
                      returnedLines: returnedLinesForPrint.map((line) => ({
                        name: line.name,
                        quantity: line.qty,
                        unitPrice: line.price,
                      })),
                      totalReturned: totalRefundVal,
                    });
                  }}
                  className="px-3.5 py-2.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold text-xs flex items-center gap-1.5 border border-[var(--md-sys-color-outline-variant)] transition cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>طباعة إشعار مرتجع</span>
                </button>

                <button
                  type="button"
                  disabled={isOrderFullyReturned}
                  onClick={() => {
                    setRefundErrorMsg('');
                    if (totalRefundVal <= 0) {
                      const firstAvail = targetRefundOrder.items.findIndex(
                        (_, i) => getMaxReturnableForLine(i) > 0
                      );
                      if (firstAvail >= 0) {
                        setRefundQuantities({
                          [firstAvail]: Math.min(1, getMaxReturnableForLine(firstAvail)),
                        });
                      } else {
                        setRefundErrorMsg('لا توجد أصناف متبقية متاحة للاسترداد.');
                      }
                      return;
                    }
                    const returnedLines = targetRefundOrder.items
                      .map((cartItem, idx) => ({
                        product: cartItem.product,
                        quantity: Math.min(getMaxReturnableForLine(idx), refundQuantities[idx] || 0),
                        lineIndex: idx,
                      }))
                      .filter((line) => line.quantity > 0);
                    if (returnedLines.length === 0) {
                      setRefundErrorMsg('حدد كمية صالحة للإرجاع أولاً.');
                      return;
                    }
                    const refundResult = onApplyPartialRefundRestock?.({
                      order: targetRefundOrder,
                      returnedLines,
                      restock: refundCondition === 'restock',
                      refundReason: refundReason || activityRefundReasons[0],
                      totalRefundAmount: totalRefundVal,
                      refundMode: 'cash',
                      refundTender: refundTenderChoice,
                    });
                    if (refundResult && refundResult.ok === false) {
                      setRefundErrorMsg(
                        refundResult.errorMessage || 'تعذر تنفيذ الاسترداد.'
                      );
                      return;
                    }
                    if (emitAuditLog) {
                      emitAuditLog({
                        actionType: 'refund_order',
                        title: `مرتجع جزئي (${
                          targetRefundOrder.paymentMethod === 'cash' ||
                          refundTenderChoice === 'cash_drawer'
                            ? 'نقدي من الدرج'
                            : 'على وسيلة الدفع'
                        }) من فاتورة (${targetRefundOrder.orderNumber})`,
                        details: `قيمة المرتجع: ${totalRefundVal.toFixed(
                          2
                        )} ج.م — الحالة: ${
                          refundCondition === 'restock'
                            ? 'إعادة للمخزن'
                            : 'هالك'
                        }`,
                        reason: 'مرتجع جزئي بناءً على طلب العميل',
                        cashierName,
                        approvedBy: 'المدير / الكاشير',
                        orderNumber: targetRefundOrder.orderNumber,
                        amountImpact: totalRefundVal,
                        isWaste: refundCondition === 'waste',
                      });
                    }
                    setRefundQuantities({});
                    setRefundSuccessMsg(
                      `تم اعتماد المرتجع الجزئي من فاتورة (${targetRefundOrder.orderNumber}) بقيمة ${totalRefundVal.toFixed(
                        2
                      )} ج.م وتحديث الرصيد المخزني بنجاح!`
                    );
                  }}
                  className="px-4 py-2.5 rounded-full bg-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error)] disabled:opacity-40 text-white font-bold text-xs transition cursor-pointer"
                >
                  {targetRefundOrder.paymentMethod === 'cash' ||
                  targetRefundOrder.paymentMethod === 'credit' ||
                  refundTenderChoice === 'cash_drawer'
                    ? 'استرداد نقدي للعميل'
                    : 'استرداد على وسيلة الدفع'}
                </button>

                <button
                  type="button"
                  disabled={isOrderFullyReturned}
                  onClick={() => {
                    setRefundErrorMsg('');
                    if (totalRefundVal <= 0) {
                      const firstAvail = targetRefundOrder.items.findIndex(
                        (_, i) => getMaxReturnableForLine(i) > 0
                      );
                      if (firstAvail >= 0) {
                        setRefundQuantities({
                          [firstAvail]: Math.min(1, getMaxReturnableForLine(firstAvail)),
                        });
                      } else {
                        setRefundErrorMsg('لا توجد أصناف متبقية متاحة لتحويلها لرصيد استبدال.');
                      }
                      return;
                    }
                    const returnedLines = targetRefundOrder.items
                      .map((cartItem, idx) => ({
                        product: cartItem.product,
                        quantity: Math.min(getMaxReturnableForLine(idx), refundQuantities[idx] || 0),
                        lineIndex: idx,
                      }))
                      .filter((line) => line.quantity > 0);
                    if (returnedLines.length === 0) {
                      setRefundErrorMsg('حدد كمية صالحة للإرجاع أولاً.');
                      return;
                    }
                    const creditResult = onApplyPartialRefundRestock?.({
                      order: targetRefundOrder,
                      returnedLines,
                      restock: refundCondition === 'restock',
                      refundReason: refundReason || activityRefundReasons[0],
                      totalRefundAmount: totalRefundVal,
                      refundMode: 'store_credit',
                    });
                    if (creditResult && creditResult.ok === false) {
                      setRefundErrorMsg(
                        creditResult.errorMessage || 'تعذر تحويل المرتجع إلى رصيد استبدال.'
                      );
                      return;
                    }
                    // SECURITY (audit M-01): credit is opened against the refunded invoice
                    // (amount capped by what that invoice could still refund) instead of
                    // writing a bare number into localStorage.
                    const openedCredit = openExchangeCreditFromRefund({
                      order: targetRefundOrder,
                      amount: totalRefundVal,
                    });
                    if (!openedCredit.ok) {
                      setRefundErrorMsg(
                        openedCredit.errorMessage || 'تعذر فتح رصيد الاستبدال لهذه الفاتورة.'
                      );
                      return;
                    }
                    setActiveComboBadge(
                      `رصيد استبدال من فاتورة ${targetRefundOrder.orderNumber} (-${totalRefundVal.toFixed(
                        0
                      )} ج.م)`
                    );
                    setRefundQuantities({});
                    onClose();
                  }}
                  className="px-4 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 disabled:opacity-40 text-[var(--md-sys-color-on-primary)] font-bold text-xs transition cursor-pointer"
                >
                  تحويل لرصيد استبدال بالفاتورة
                </button>

                <button
                  type="button"
                  onClick={() => onClose()}
                  className="px-3.5 py-2.5 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] font-bold text-xs transition cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </>
        );
      })()}
    </div>
  </div>
  );
}
