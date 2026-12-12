import React, { useState } from 'react';
import { Layers, ShieldCheck, Store } from 'lucide-react';
import type { Currency, Dialect, Product } from '../../types';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../../components/pos/screens/ProductTileGrid';
import { GeneralCommercialPanel } from '../../components/GeneralCommercialPanel';

export interface GeneralCommercialPosWorkspaceProps {
  products: Product[];
  categories: ProductTileGridCategory[];
  favorites?: Product[];
  onToggleFavorite?: (product: Product) => void;
  bestSellerIds?: string[];
  currency: Currency;
  dialect: Dialect;
  selectedCategoryId?: string;
  onSelectCategory?: (categoryId: string) => void;
  onActivateProduct: (product: Product, customQty?: number) => void;
  onAddProductWithOptions: (
    product: Product,
    customQty?: number,
    options?: { notes?: string; appliedUnitPrice?: number }
  ) => void;
  isOutOfStock: (product: Product) => boolean;
  onAddQuickItemToCart: (params: {
    nameAr: string;
    price: number;
    unit?: string;
    notes?: string;
  }) => void;
}

type PriceTier = 'retail' | 'semi_wholesale' | 'wholesale';
type GeneralTab = 'tiered_catalog' | 'warranty_quick';

export const GeneralCommercialPosWorkspace: React.FC<GeneralCommercialPosWorkspaceProps> = ({
  products,
  categories,
  favorites,
  onToggleFavorite,
  bestSellerIds,
  currency,
  dialect,
  selectedCategoryId,
  onSelectCategory,
  onAddProductWithOptions,
  isOutOfStock,
  onAddQuickItemToCart,
}) => {
  const [activeTab, setActiveTab] = useState<GeneralTab>('tiered_catalog');
  const [priceTier, setPriceTier] = useState<PriceTier>('retail');
  const [warrantyMonths, setWarrantyMonths] = useState<number>(12);

  const resolveTierPrice = (prod: Product, tier: PriceTier): number => {
    if (tier === 'wholesale') {
      return prod.wholesalePrice && prod.wholesalePrice > 0
        ? prod.wholesalePrice
        : Math.round(prod.price * 0.85);
    }
    if (tier === 'semi_wholesale') {
      return prod.semiWholesalePrice && prod.semiWholesalePrice > 0
        ? prod.semiWholesalePrice
        : Math.round(prod.price * 0.92);
    }
    return prod.price;
  };

  const handleProductTap = (prod: Product) => {
    const unitPrice = resolveTierPrice(prod, priceTier);
    const tierLabel =
      priceTier === 'wholesale'
        ? 'سعر جملة'
        : priceTier === 'semi_wholesale'
        ? 'نص جملة'
        : null;
    const warrantyLabel = warrantyMonths > 0 ? `ضمان ${warrantyMonths} شهر` : null;
    const notes = [tierLabel, warrantyLabel].filter(Boolean).join(' · ');
    onAddProductWithOptions(prod, 1, {
      appliedUnitPrice: priceTier === 'retail' ? undefined : unitPrice,
      notes: notes || undefined,
    });
  };

  const tabBtnClass = (tab: GeneralTab) =>
    `pos-touch-target shrink-0 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
      activeTab === tab
        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)] shadow-sm'
        : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-low)]'
    }`;

  return (
    <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('tiered_catalog')}
            className={tabBtnClass('tiered_catalog')}
          >
            <Store className="h-4 w-4 shrink-0" />
            <span>البيع القطاعي / نص الجملة / الجملة</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('warranty_quick')}
            className={tabBtnClass('warranty_quick')}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>إضافة سريعة بالضمان والمعاينة</span>
          </button>
        </div>
      </div>

      {activeTab === 'tiered_catalog' && (
        <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
          <div className="shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-1">
                <Layers className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
                <span>فئة التسعير:</span>
              </span>
              {[
                { id: 'retail' as PriceTier, label: 'قطاعي' },
                { id: 'semi_wholesale' as PriceTier, label: 'نص جملة' },
                { id: 'wholesale' as PriceTier, label: 'جملة' },
              ].map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setPriceTier(tier.id)}
                  className={`pos-touch-target-sm h-9 px-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                    priceTier === tier.id
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                  }`}
                >
                  {tier.label}
                </button>
              ))}
            </div>

            <select
              value={warrantyMonths}
              onChange={(e) => setWarrantyMonths(Number(e.target.value) || 0)}
              aria-label="مدة الضمان"
              className="pos-touch-target-sm h-9 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-2.5 text-xs font-bold text-[var(--md-sys-color-on-surface)]"
            >
              <option value={0}>بدون ضمان</option>
              <option value={12}>ضمان الوكيل سنة</option>
              <option value={24}>ضمان الوكيل سنتين</option>
            </select>
          </div>

          <ProductTileGrid
            showSearch={false}
            favorites={favorites}
            onToggleFavorite={onToggleFavorite}
            bestSellerIds={bestSellerIds}
            products={products}
            categories={categories}
            currency={currency}
            dialect={dialect}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={onSelectCategory}
            onActivateProduct={handleProductTap}
            isOutOfStock={isOutOfStock}
          />
        </div>
      )}

      {activeTab === 'warranty_quick' && (
        <div className="flex-1 min-h-0 overflow-y-auto pe-1">
          <GeneralCommercialPanel
            products={products}
            onAddQuickItemToCart={onAddQuickItemToCart}
          />
        </div>
      )}
    </div>
  );
};
