// Interactive variant & modifiers quick-picker (size options + add-ons).
// Extracted verbatim from PosView.tsx (Phase 7, step 34): the inline IIFE is now
// a component with an early-return guard; the confirm handler stays in PosView
// (it calls addToCart) and arrives as onConfirm.
// Loaded on demand (React.lazy) from PosView so the POS main chunk stays lean.
import React from 'react';
import { Plus, X } from 'lucide-react';
import type { Currency, Dialect, Product } from '../../types';
import { addMoney } from '../../utils/money';
import { formatCurrency } from '../../utils/formatters';

export interface VariantPickerModalProps {
  product: Product | null;
  selectedVariantIdState: string;
  onSelectVariant: React.Dispatch<React.SetStateAction<string>>;
  selectedModifiersState: Record<string, string[]>;
  onToggleModifiers: React.Dispatch<React.SetStateAction<Record<string, string[]>>>;
  onClose: () => void;
  onConfirm: () => void;
  currency: Currency;
  dialect: Dialect;
}

export function VariantPickerModal(props: VariantPickerModalProps) {
  const {
    product: variantPickerProduct,
    selectedVariantIdState,
    onSelectVariant,
    selectedModifiersState,
    onToggleModifiers,
    onClose,
    onConfirm,
    currency,
    dialect,
  } = props;

  if (!variantPickerProduct) return null;

  const activeVariant =
    variantPickerProduct.variants?.find((v) => v.id === selectedVariantIdState) ||
    variantPickerProduct.variants?.[0];
  const baseVarPrice = activeVariant ? activeVariant.price : variantPickerProduct.price;
  let modsSum = 0;
  (variantPickerProduct.modifiers || []).forEach((grp) => {
    const pickedIds = selectedModifiersState[grp.id] || [];
    grp.options.forEach((opt) => {
      if (pickedIds.includes(opt.id)) modsSum += opt.priceDelta || 0;
    });
  });
  const liveUnitTotal = addMoney(baseVarPrice, modsSum);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-5"
      onClick={() => onClose()}
      dir="rtl"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`اختيار حجم وإضافات ${variantPickerProduct.nameEg}`}
        className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)]">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)] truncate">
              {variantPickerProduct.nameEg}
            </h3>
            {variantPickerProduct.description && (
              <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 line-clamp-2">
                {variantPickerProduct.description}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={() => onClose()}
            className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error-container)]/50 border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-error)] dark:hover:text-[var(--md-sys-color-error)] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {variantPickerProduct.variants && variantPickerProduct.variants.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] block">
                اختر الحجم / الوزن / النوع:
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {variantPickerProduct.variants.map((vr) => {
                  const isSelected = (activeVariant?.id || '') === vr.id;
                  return (
                    <button
                      key={vr.id}
                      type="button"
                      onClick={() => onSelectVariant(vr.id)}
                      className={`p-2.5 rounded-2xl border text-right transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)]'
                      }`}
                    >
                      <div className="text-xs font-bold truncate">{vr.label}</div>
                      <div
                        className={`text-[11px] font-mono font-bold tabular-nums mt-1 ${
                          isSelected ? 'opacity-90' : 'text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]'
                        }`}
                      >
                        {formatCurrency(vr.price, currency, dialect)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {variantPickerProduct.modifiers && variantPickerProduct.modifiers.length > 0 && (
            <div className="space-y-3">
              {variantPickerProduct.modifiers.map((grp) => {
                const pickedIds = selectedModifiersState[grp.id] || [];
                const isSingle = grp.maxSelect === 1 || grp.required;
                return (
                  <div key={grp.id} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">{grp.name}</span>
                      {grp.required && (
                        <span className="text-[10px] font-bold text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/40 px-2 py-0.5 rounded-full border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)]/60">
                          اختيار مطلوب
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {grp.options.map((opt) => {
                        const isPicked = pickedIds.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              onToggleModifiers((prev) => {
                                const cur = prev[grp.id] || [];
                                if (isSingle) {
                                  return { ...prev, [grp.id]: [opt.id] };
                                }
                                const exists = cur.includes(opt.id);
                                const nextList = exists
                                  ? cur.filter((id) => id !== opt.id)
                                  : [...cur, opt.id];
                                return { ...prev, [grp.id]: nextList };
                              });
                            }}
                            className={`px-3 py-1.5 rounded-full border text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                              isPicked
                                ? 'bg-[var(--md-sys-color-primary)] text-white border-[var(--md-sys-color-primary)]'
                                : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)]'
                            }`}
                          >
                            <span>{opt.name}</span>
                            {opt.priceDelta > 0 && (
                              <span className="font-mono text-[10px] opacity-90">
                                +{opt.priceDelta}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] block">سعر الوحدة النهائي</span>
            <strong className="text-base font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
              {formatCurrency(liveUnitTotal, currency, dialect)}
            </strong>
          </div>
          <button
            type="button"
            onClick={onConfirm}
            className="px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-95 font-bold text-xs flex items-center gap-2 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة للفاتورة</span>
          </button>
        </div>
      </div>
    </div>
  );
}
