// Live QR customer self-orders inbox (table QR orders awaiting the cashier).
// Extracted verbatim from PosView.tsx (Phase 7, step 32): the modal JSX and its
// approve/load handlers moved together; PosView still owns the open flag, the
// queue state, and the cart/order-type/tab setters (reached here through
// onLoadQrToCart).
// Loaded on demand (React.lazy) from PosView so the POS main chunk stays lean.
import React from 'react';
import { Bell, ChefHat, QrCode, ShoppingBag, X } from 'lucide-react';
import type { BOMRecipe, Branch, BusinessActivityMode, CafeTable, CartItem, Currency, Dialect, OrderType, Product } from '../../types';
import { getCartItemDisplayTitle, getCartItemUnitPrice } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { multiplyMoney } from '../../utils/money';
import { QrSelfOrderRequest, updateQrSelfOrderStatus, validateAndRepriceQrOrderItems } from '../../utils/qrOrderBridge';
import { validateOrderStockAvailability } from '../../services/inventoryService';

export interface QrOrdersInboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeQrQueue: QrSelfOrderRequest[];
  qrOrderAlertMessage: string | null;
  onQrAlert: (message: string | null) => void;
  currency: Currency;
  dialect: Dialect;
  products: Product[];
  currentBranch: Branch;
  recipes?: BOMRecipe[];
  tables?: CafeTable[];
  onHoldTableOrder?: (tableId: string, items: CartItem[], guestCount: number, customerName?: string) => void;
  businessType?: BusinessActivityMode;
  propSalonGenderMode?: 'men_barber' | 'women_salon' | 'both';
  onLoadQrToCart: (items: CartItem[], qr: QrSelfOrderRequest, qrId: string) => void;
}

export function QrOrdersInboxModal(props: QrOrdersInboxModalProps) {
  const {
    isOpen: isQrOrdersModalOpen,
    activeQrQueue,
    qrOrderAlertMessage,
    onQrAlert,
    currency,
    dialect,
    products,
    currentBranch,
    recipes,
    tables = [],
    onHoldTableOrder,
    businessType,
    propSalonGenderMode,
    onLoadQrToCart,
  } = props;
  const onClose = props.onClose;

  if (!isQrOrdersModalOpen) return null;

  return (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-5"
    onClick={() => onClose()}
    dir="rtl"
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label="طلبات QR الذاتية الواردة من العملاء"
      className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-2xl overflow-hidden"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-5 py-4 border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/50 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] flex items-center justify-center">
            <QrCode className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-extrabold">طلبات المنيو التفاعلي (QR) الواردة</h3>
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
              اعتماد فوري لإرسال البون للمطبخ والطاولة أو تحميله للكاشير للتحصيل
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label="إغلاق"
          onClick={() => onClose()}
          className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container)] flex items-center justify-center cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {qrOrderAlertMessage && (
          <div className="rounded-2xl bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-2">
            <span>{qrOrderAlertMessage}</span>
            <button
              type="button"
              onClick={() => onQrAlert(null)}
              className="underline cursor-pointer"
            >
              إخفاء
            </button>
          </div>
        )}
        {activeQrQueue.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--md-sys-color-on-surface-variant)] font-semibold">
            لا توجد طلبات QR جديدة أو قيد التحضير حالياً.
          </div>
        ) : (
          activeQrQueue.map((qr) => (
            <div
              key={qr.id}
              className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-extrabold text-xs px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
                    {qr.qrOrderNumber}
                  </span>
                  <span className="text-xs font-extrabold">
                    {qr.tableNumber ? qr.tableNumber : 'تيك أواي'}
                    {qr.customerName ? ` · ${qr.customerName}` : ''}
                  </span>
                  {qr.waiterCalled && (
                    <span className="px-2 py-0.5 rounded-full bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)] text-[10px] font-bold flex items-center gap-1">
                      <Bell className="h-3 w-3" />
                      نداء ويتر
                    </span>
                  )}
                  {qr.billRequested && (
                    <span className="px-2 py-0.5 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-surface-variant)] text-[10px] font-bold">
                      طلب الشيك
                    </span>
                  )}
                </div>
                <span className="font-mono font-extrabold text-sm text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]">
                  {formatCurrency(qr.total, currency, dialect)}
                </span>
              </div>

              {qr.items.length > 0 && (
                <div className="space-y-1 bg-[var(--md-sys-color-surface-container-lowest)] rounded-xl border border-[var(--md-sys-color-outline-variant)] p-2.5 text-xs">
                  {qr.items.map((it, idx) => (
                    <div key={idx} className="flex items-center justify-between">
                      <span className="font-semibold">
                        {it.quantity}× {getCartItemDisplayTitle(it)}
                      </span>
                      <span className="font-mono text-[var(--md-sys-color-on-surface-variant)]">
                        {formatCurrency(multiplyMoney(getCartItemUnitPrice(it), it.quantity), currency, dialect)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {qr.notes && (
                <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]">
                  ملاحظات: {qr.notes}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {qr.items.length > 0 && qr.status === 'pending_cashier' && onHoldTableOrder && tables.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const repriced = validateAndRepriceQrOrderItems({
                        items: qr.items,
                        catalogProducts: products,
                        branchId: currentBranch?.id,
                      });
                      if (!repriced.ok) {
                        onQrAlert(repriced.errorMessage || 'تعذر التحقق من أسعار أو أصناف طلب QR.');
                        return;
                      }
                      const stockCheck = validateOrderStockAvailability({
                        products,
                        items: repriced.verifiedItems,
                        recipes,
                        branchId: currentBranch?.id,
                      });
                      if (!stockCheck.ok) {
                        onQrAlert(stockCheck.errorMessage || 'الرصيد غير كافٍ لاعتماد طلب QR.');
                        return;
                      }
                      const matchedTable =
                        tables.find(
                          (t) =>
                            qr.tableNumber &&
                            (qr.tableNumber.includes(t.tableNumber) ||
                              t.tableNumber === qr.tableNumber)
                        ) ||
                        tables.find((t) => t.status === 'available') ||
                        tables[0];
                      if (matchedTable) {
                        onHoldTableOrder(
                          matchedTable.id,
                          repriced.verifiedItems,
                          2,
                          qr.customerName || qr.qrOrderNumber
                        );
                      }
                      updateQrSelfOrderStatus(qr.id, 'sent_to_kitchen', {
                        linkedOrderNumber:
                          matchedTable?.activeOrder?.orderNumber || qr.qrOrderNumber,
                        businessType,
                        salonGenderMode: propSalonGenderMode,
                      });
                    }}
                    className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ChefHat className="h-3.5 w-3.5" />
                    <span>اعتماد وإرسال للمطبخ والطاولة</span>
                  </button>
                )}

                {qr.items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const repriced = validateAndRepriceQrOrderItems({
                        items: qr.items,
                        catalogProducts: products,
                        branchId: currentBranch?.id,
                      });
                      if (!repriced.ok) {
                        onQrAlert(repriced.errorMessage || 'تعذر التحقق من أسعار أو أصناف طلب QR.');
                        return;
                      }
                      const stockCheck = validateOrderStockAvailability({
                        products,
                        items: repriced.verifiedItems,
                        recipes,
                        branchId: currentBranch?.id,
                      });
                      if (!stockCheck.ok) {
                        onQrAlert(stockCheck.errorMessage || 'الرصيد غير كافٍ لتحميل طلب QR في الكاشير.');
                        return;
                      }
                      onLoadQrToCart(repriced.verifiedItems, qr, qr.id);
                      onClose();

                    }}
                    className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>فتح في الكاشير للتحصيل</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    updateQrSelfOrderStatus(qr.id, qr.items.length === 0 ? 'completed' : 'cancelled', {
                      businessType,
                      salonGenderMode: propSalonGenderMode,
                    })
                  }
                  className="h-9 px-3 rounded-full border border-[var(--md-sys-color-outline-variant)] text-xs font-bold text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error-container)]/30 cursor-pointer"
                >
                  {qr.items.length === 0 ? 'تمت الاستجابة' : 'إلغاء الطلب'}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  </div>
  );
}
