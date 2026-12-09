// Cashier quick-tools menu + held-orders modal.
// Extracted verbatim from PosView.tsx (Phase 7, step 36): both JSX blocks
// moved unchanged (only the conditional wrapper lines dropped); PosView
// still owns the open flags, touch-mode/86/hub state, combo tab state and
// the held-orders list + restore handler, all injected so bodies are unchanged.
// Loaded on demand (React.lazy) from PosView so the POS main chunk stays lean.
import React from 'react';
import { Coins, Flame, Monitor, PauseCircle, PlayCircle, Plus, Printer, Receipt, SlidersHorizontal, Wallet, X } from 'lucide-react';
import type { BusinessActivityMode, Currency, Dialect, Order } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import type { HeldCartOrder } from './posViewTypes';

export interface CashierToolsMenuProps {
  isOpen: boolean;
  onClose: () => void;
  isTouchModeLarge: boolean;
  onToggleTouchMode: () => void;
  hasSpecialSectorHub: boolean;
  isSpecialHubOpen: boolean;
  onToggleSpecialHub: () => void;
  businessType?: BusinessActivityMode;
  onOpenComboLoyalty: (tab: 'combos' | 'timed_promos' | 'loyalty') => void;
  canManageProducts: boolean;
  is86ManageMode: boolean;
  onToggle86ManageMode: () => void;
  onOpenPayout: () => void;
  onOpenCds: () => void;
  lastOrder?: Order | null;
  onReprintOrder?: (order: Order) => void;
  onPreviewLastOrder?: (order: Order) => void;
  onOpenQuickAdd: () => void;
}

export interface HeldOrdersModalProps {
  isOpen: boolean;
  onClose: () => void;
  heldOrders: HeldCartOrder[];
  currency: Currency;
  dialect: Dialect;
  onRestoreHeldOrder: (held: HeldCartOrder) => void;
}

export function CashierToolsMenu(props: CashierToolsMenuProps) {
  const { isOpen: isMoreToolsOpen, onClose, isTouchModeLarge, hasSpecialSectorHub, isSpecialHubOpen, businessType, canManageProducts, is86ManageMode, lastOrder } = props;
  const setIsSpecialHubOpen = props.onToggleSpecialHub;
  const setIsComboLoyaltyOpen = (open: boolean) => { if (open) props.onOpenComboLoyalty('combos'); };
  const setComboLoyaltyInitialTab = (tab: 'combos' | 'timed_promos' | 'loyalty') => props.onOpenComboLoyalty(tab);
  const setIs86ManageMode = props.onToggle86ManageMode;
  const setIsPayoutModalOpen = (open: boolean) => { if (open) props.onOpenPayout(); };
  const setIsCdsOpen = (open: boolean) => { if (open) props.onOpenCds(); };
  const setEditingPosProduct = (_p: unknown) => {};
  const setIsQuickAddOpen = (open: boolean) => { if (open) props.onOpenQuickAdd(); };
  const onReprintOrder = props.onReprintOrder;
  const onPreviewLastOrder = props.onPreviewLastOrder;

  if (!isMoreToolsOpen) return null;

  return (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
          onClick={() => onClose()}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="أدوات وعمليات الكاشير السريعة"
            className="w-full max-w-sm rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] p-4 shadow-2xl space-y-2.5 text-right"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--md-sys-color-outline-variant)] pb-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                <SlidersHorizontal className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
                <span>أدوات وعمليات الكاشير</span>
              </div>
              <button
                type="button"
                onClick={() => onClose()}
                aria-label="إغلاق"
                className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-[70vh] overflow-y-auto">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  props.onToggleTouchMode();
                }}
                className={`w-full flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-xs font-bold transition cursor-pointer ${
                  isTouchModeLarge
                    ? 'bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/40 border-[var(--md-sys-color-on-tertiary-container)] dark:border-[var(--md-sys-color-on-tertiary-container)]/60 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]'
                    : 'bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <div className="h-9 w-9 rounded-xl bg-[var(--hesba-warn)] text-white flex items-center justify-center shrink-0">
                  <Monitor className="h-4 w-4" />
                </div>
                <div className="text-right">
                  <div className="font-bold">
                    {isTouchModeLarge ? 'إيقاف وضع اللمس الكبير' : 'تكبير بطاقات الأصناف للمس'}
                  </div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                    تكبير أزرار الأصناف للشاشات اللمسية
                  </div>
                </div>
              </button>

              {hasSpecialSectorHub && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    props.onToggleSpecialHub();
                  }}
                  className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
                >
                  <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center shrink-0">
                    <SlidersHorizontal className="h-4 w-4" />
                  </div>
                  <div className="text-right">
                    <div className="font-bold">
                      {isSpecialHubOpen ? 'إخفاء أدوات النشاط التخصصي' : 'عرض أدوات النشاط التخصصي'}
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                      الخدمات والأدوات المخصصة للنشاط الحالي
                    </div>
                  </div>
                </button>
              )}

              {businessType !== 'beauty_salon' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setComboLoyaltyInitialTab('combos');
                    setIsComboLoyaltyOpen(true);
                  }}
                  className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
                >
                  <div className="h-9 w-9 rounded-xl bg-[var(--hesba-warn)] text-white flex items-center justify-center shrink-0">
                    <Flame className="h-4 w-4" />
                  </div>
                  <div className="text-right">
                    <div className="font-bold">عروض الكومبو التلقائية</div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                      باقات وعروض الخصم التلقائي
                    </div>
                  </div>
                </button>
              )}

              {canManageProducts && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    props.onToggle86ManageMode();
                  }}
                  className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
                >
                  <div className="h-9 w-9 rounded-xl bg-[var(--hesba-warn)] text-white flex items-center justify-center shrink-0 font-mono font-bold text-xs tabular-nums">
                    86
                  </div>
                  <div className="text-right">
                    <div className="font-bold">
                      {is86ManageMode ? 'إنهاء وضع إيقاف الأصناف' : 'إيقاف صنف نفد اليوم مؤقتاً'}
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                      تعطيل أو إعادة تفعيل بيع صنف مؤقتاً
                    </div>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  setIsPayoutModalOpen(true);
                }}
                className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
              >
                <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/60 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] flex items-center justify-center shrink-0">
                  <Wallet className="h-4 w-4" />
                </div>
                <div className="text-right">
                  <div className="font-bold">صرف نثرية من الدرج</div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                    سحب مصروف نقدي أثناء الوردية
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  setComboLoyaltyInitialTab('loyalty');
                  setIsComboLoyaltyOpen(true);
                }}
                className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
              >
                <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/60 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] flex items-center justify-center shrink-0">
                  <Coins className="h-4 w-4" />
                </div>
                <div className="text-right">
                  <div className="font-bold">محفظة نقاط الولاء</div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                    استعلام واستبدال نقاط العملاء
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  setIsCdsOpen(true);
                }}
                className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
              >
                <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/60 text-[var(--md-sys-color-on-surface-variant)] dark:text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center shrink-0">
                  <Monitor className="h-4 w-4" />
                </div>
                <div className="text-right">
                  <div className="font-bold">شاشة عرض العميل (CDS)</div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                    عرض تفاصيل الطلب والـ QR للعميل
                  </div>
                </div>
              </button>

              {lastOrder && onPreviewLastOrder && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPreviewLastOrder(lastOrder);
                  }}
                  className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] dark:border-[var(--md-sys-color-outline-variant)]/60 bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/40 hover:bg-[var(--md-sys-color-secondary-container)] dark:hover:bg-[var(--md-sys-color-secondary-container)]/40 px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
                >
                  <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/60 text-[var(--md-sys-color-on-surface-variant)] dark:text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center shrink-0">
                    <Receipt className="h-4 w-4" />
                  </div>
                  <div className="text-right">
                    <div className="font-bold">
                      معاينة / واتساب آخر بون ({lastOrder.orderNumber})
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                      عرض تفاصيل البون أو إرساله واتساب للعميل
                    </div>
                  </div>
                </button>
              )}

              {lastOrder && onReprintOrder && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onReprintOrder(lastOrder);
                  }}
                  className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
                >
                  <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/60 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0">
                    <Printer className="h-4 w-4" />
                  </div>
                  <div className="text-right">
                    <div className="font-bold">
                      إعادة طباعة آخر بون ({lastOrder.orderNumber})
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                      طباعة نسخة مكررة بموافقة المدير
                    </div>
                  </div>
                </button>
              )}

              {canManageProducts && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setEditingPosProduct(null);
                    setIsQuickAddOpen(true);
                  }}
                  className="w-full flex items-center gap-3 rounded-2xl bg-[var(--md-sys-color-primary-container)] hover:opacity-95 border border-[var(--md-sys-color-primary)]/30 px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-primary-container)] transition cursor-pointer"
                >
                  <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center shrink-0">
                    <Plus className="h-4 w-4 stroke-[2.5]" />
                  </div>
                  <div className="text-right">
                    <div className="font-bold">إضافة صنف جديد للمنيو</div>
                    <div className="text-[11px] opacity-85 font-medium">
                      إضافة صنف أو باركود جديد مباشرة
                    </div>
                  </div>
                </button>
              )}
            </div>
          </div>
        </div>
  );
}

export function HeldOrdersModal(props: HeldOrdersModalProps) {
  const { isOpen: showHeldOrdersModal, onClose, heldOrders, currency, dialect } = props;
  const handleRestoreHeldOrder = props.onRestoreHeldOrder;

  if (!showHeldOrdersModal) return null;

  return (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
          onClick={() => onClose()}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="الفواتير المعلقة مؤقتاً"
            className="w-full max-w-md rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] p-5 shadow-2xl text-xs space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
              <div className="flex items-center gap-2">
                <PauseCircle className="h-4 w-4 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]" />
                <h3 className="font-extrabold text-[var(--md-sys-color-on-surface)] text-sm tabular-nums">
                  الفواتير المعلقة مؤقتاً ({heldOrders.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onClose()}
                aria-label="إغلاق"
                className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {heldOrders.length === 0 ? (
              <div className="py-8 text-center text-[var(--md-sys-color-on-surface-variant)] font-bold">
                لا توجد فواتير معلقة حالياً. يمكنك تعليق أي فاتورة من زر «تعليق البون» بالأسفل.
              </div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {heldOrders.map((h) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-[var(--md-sys-color-on-surface)] text-xs">{h.label}</div>
                      <div className="text-[10px] font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                        {h.time} · {h.items.length} أصناف · {formatCurrency(h.total, currency, dialect)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreHeldOrder(h)}
                      className="flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[var(--hesba-warn)] hover:bg-[var(--hesba-warn)] text-white font-bold text-xs cursor-pointer"
                    >
                      <PlayCircle className="h-3.5 w-3.5" />
                      <span>استرجاع</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
  );
}