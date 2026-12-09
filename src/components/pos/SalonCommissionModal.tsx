// Salon daily chair / specialist commission settlement (تصفية يومية وعمولات).
// Extracted verbatim from PosView.tsx (Phase 7, step 33). The chairs lists are
// also used by the stylist quick-picker, so they stay in PosView and are
// passed in; the open flag and commission percent are injected props.
// Loaded on demand (React.lazy) from PosView so the POS main chunk stays lean.
import React from 'react';
import { Coins, Scissors, X } from 'lucide-react';
import type { CartItem, Order } from '../../types';
import { getCartItemUnitPrice } from '../../types';

export interface SalonChairInfo {
  id: string;
  label: string;
  role: string;
  badge: string;
}

export interface SalonCommissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  salonGenderMode: 'men_barber' | 'women_salon';
  menBarberChairs: SalonChairInfo[];
  womenStylistChairs: SalonChairInfo[];
  orders: Order[];
  cart: CartItem[];
  salonCommissionPercent: number;
  onSalonCommissionPercentChange: (value: number) => void;
}

export function SalonCommissionModal(props: SalonCommissionModalProps) {
  const {
    isOpen: isSalonCommissionModalOpen,
    salonGenderMode,
    menBarberChairs,
    womenStylistChairs,
    orders,
    cart,
    salonCommissionPercent,
    onSalonCommissionPercentChange,
  } = props;
  const onClose = props.onClose;
  const setSalonCommissionPercent = onSalonCommissionPercentChange;

  if (!isSalonCommissionModalOpen) return null;

  return (
  <div
    className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    onClick={() => onClose()}
    dir="rtl"
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label="تصفية يومية وعمولات الكراسي والمختصين"
      className="bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] rounded-3xl border border-[var(--md-sys-color-outline-variant)] shadow-2xl w-full max-w-3xl overflow-hidden my-auto"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="bg-[var(--md-sys-color-surface-container-low)] border-b border-[var(--md-sys-color-outline-variant)] px-5 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center">
            <Coins className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)]">
              تصفية يومية وعمولات الكراسي والمختصين
            </h3>
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
              يحسب إيراد كل حلاق / مختصة اليوم ونسبة العمولة المستحقة له قبل تقفيل الشيفت
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label="إغلاق"
          onClick={() => onClose()}
          className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-5 space-y-4">
        {/* Commission Rate Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--md-sys-color-surface-container-low)] p-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
          <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
            نسبة عمولة الحلاق / المختصة من إيراد الكرسي:
          </span>
          <div className="flex items-center gap-1.5">
            {[25, 30, 35, 40, 50].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => setSalonCommissionPercent(pct)}
                className={`px-3 py-1 rounded-full text-xs font-mono font-bold transition-colors cursor-pointer ${
                  salonCommissionPercent === pct
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                    : 'bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>

        {/* Staff Breakdown Table */}
        <div className="space-y-2">
          {(() => {
            const activeStaffList =
              salonGenderMode === 'women_salon'
                ? womenStylistChairs
                : menBarberChairs;

            return activeStaffList.map((chair) => {
              let servicesCount = 0;
              let totalRevenue = 0;

              (orders || []).forEach((ord) => {
                if (ord.status === 'refunded') return;
                ord.items.forEach((it) => {
                  if (it.notes?.includes(chair.id) || it.notes?.includes(chair.label)) {
                    servicesCount += it.quantity;
                    totalRevenue += getCartItemUnitPrice(it) * it.quantity;
                  }
                });
              });

              // Also include current active cart items for immediate preview if needed
              cart.forEach((it) => {
                if (it.notes?.includes(chair.id) || it.notes?.includes(chair.label)) {
                  servicesCount += it.quantity;
                  totalRevenue += getCartItemUnitPrice(it) * it.quantity;
                }
              });

              const commissionAmount = Math.round(
                (totalRevenue * salonCommissionPercent) / 100
              );
              const shopNet = totalRevenue - commissionAmount;

              return (
                <div
                  key={chair.id}
                  className="p-3.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                      <Scissors className="h-4 w-4" />
                    </span>
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                        {chair.id}
                      </h4>
                      <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                        التخصص: {chair.role} · عدد الخدمات المنفذة: <span className="font-mono tabular-nums font-bold">{servicesCount}</span> خدمة
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 w-full sm:w-auto text-center">
                    <div className="px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)]">
                      <span className="text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)] block">
                        إجمالي الكرسي
                      </span>
                      <span className="text-xs font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                        {totalRevenue.toFixed(0)} ج.م
                      </span>
                    </div>
                    <div className="px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/40 border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)]/60">
                      <span className="text-[10px] font-bold text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] block">
                        عمولة المختص ({salonCommissionPercent}%)
                      </span>
                      <span className="text-xs font-mono tabular-nums font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)]">
                        {commissionAmount.toFixed(0)} ج.م
                      </span>
                    </div>
                    <div className="px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)]">
                      <span className="text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)] block">
                        صافي الصالون
                      </span>
                      <span className="text-xs font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                        {shopNet.toFixed(0)} ج.م
                      </span>
                    </div>
                  </div>
                </div>
              );
            });
          })()}
        </div>
      </div>
    </div>
  </div>
  );
}
