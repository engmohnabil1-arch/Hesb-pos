// General commercial panel split out of GeneralCommercialHub (phase 4 batch 3, step 3).
// JSX is byte-identical to the MODE 0 block; only the residence moved.
// Props are exactly what the block used: products + onAddQuickItemToCart.
import React from 'react';
import { ShieldAlert } from 'lucide-react';
import type { Product, QuickItemInput } from '../types';

export interface GeneralCommercialPanelProps {
  products: Product[];
  onAddQuickItemToCart: (item: QuickItemInput) => void;
}

export const GeneralCommercialPanel: React.FC<GeneralCommercialPanelProps> = ({
  products,
  onAddQuickItemToCart,
}) => (
        <div className="md3-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <span>تشغيل تجاري عام — الضمان والاستلام والتوصيل</span>
            </div>
            <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              إضافة سريعة لأي صنف للسلة مع ملاحظة ضمان/استلام
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {products.slice(0, 6).map((prod) => (
              <button
                key={prod.id}
                type="button"
                onClick={() =>
                  onAddQuickItemToCart({
                    nameAr: prod.nameAr,
                    price: prod.price,
                    unit: prod.unit || 'قطعة',
                    notes: 'شامل ضمان الوكيل سنة — معاينة واستلام بالمحل',
                    // AUDIT H-09: these are real catalog units, not a service.
                    source: { productId: prod.id, quantity: 1, unitPrice: prod.price },
                  })
                }
                className="px-3 py-2 rounded-xl text-xs font-bold border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] hover:border-[var(--md-sys-color-primary)] transition-colors cursor-pointer"
              >
                {prod.nameAr} — {prod.price} ج
              </button>
            ))}
          </div>
        </div>
);
