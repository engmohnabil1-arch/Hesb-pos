import React, { useState } from 'react';
import { FlaskConical, Package } from 'lucide-react';
import type { Currency, Dialect, Product, UserRole } from '../../types';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../../components/pos/screens/ProductTileGrid';
import { PerfumeryPanel } from '../../components/PerfumeryPanel';

export interface PerfumeryPosWorkspaceProps {
  storeName: string;
  products: Product[];
  categories: ProductTileGridCategory[];
  favorites?: Product[];
  onToggleFavorite?: (product: Product) => void;
  bestSellerIds?: string[];
  currency: Currency;
  dialect: Dialect;
  selectedCategoryId?: string;
  onSelectCategory?: (categoryId: string) => void;
  onActivateProduct: (product: Product) => void;
  isOutOfStock: (product: Product) => boolean;
  salonGenderMode: 'men_barber' | 'women_salon';
  userRole: UserRole;
  canViewCustomerDatabase: boolean;
  onAddQuickItemToCart: (params: {
    nameAr: string;
    price: number;
    unit?: string;
    notes?: string;
    customerName?: string;
    customerPhone?: string;
  }) => void;
}

type PerfumeryTab = 'perfume_lab' | 'bottles_bakhoor';

export const PerfumeryPosWorkspace: React.FC<PerfumeryPosWorkspaceProps> = ({
  storeName,
  products,
  categories,
  favorites,
  onToggleFavorite,
  bestSellerIds,
  currency,
  dialect,
  selectedCategoryId,
  onSelectCategory,
  onActivateProduct,
  isOutOfStock,
  salonGenderMode,
  userRole,
  canViewCustomerDatabase,
  onAddQuickItemToCart,
}) => {
  const [activeTab, setActiveTab] = useState<PerfumeryTab>('perfume_lab');
  const [deductionToast, setDeductionToast] = useState<string | null>(null);

  const tabBtnClass = (tab: PerfumeryTab) =>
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
            onClick={() => setActiveTab('perfume_lab')}
            className={tabBtnClass('perfume_lab')}
          >
            <FlaskConical className="h-4 w-4 shrink-0" />
            <span>معمل تركيب العطور والزيوت</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bottles_bakhoor')}
            className={tabBtnClass('bottles_bakhoor')}
          >
            <Package className="h-4 w-4 shrink-0" />
            <span>الزجاجات والبخور وتولات العود ({products.length})</span>
          </button>
        </div>
      </div>

      {deductionToast && (
        <div className="shrink-0 rounded-xl border border-[var(--md-sys-color-primary)]/40 bg-[var(--md-sys-color-primary-container)] px-3 py-2 text-xs font-extrabold text-[var(--md-sys-color-on-primary-container)]">
          {deductionToast}
        </div>
      )}

      {activeTab === 'perfume_lab' && (
        <div className="flex-1 min-h-0 overflow-y-auto pe-1">
          <PerfumeryPanel
            storeName={storeName}
            businessType="perfumery"
            salonGenderMode={salonGenderMode}
            canViewCustomerDatabase={canViewCustomerDatabase}
            isCashier={userRole === 'cashier'}
            deductionToast={deductionToast}
            setDeductionToast={setDeductionToast}
            onAddQuickItemToCart={onAddQuickItemToCart}
          />
        </div>
      )}

      {activeTab === 'bottles_bakhoor' && (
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
          onActivateProduct={onActivateProduct}
          isOutOfStock={isOutOfStock}
        />
      )}
    </div>
  );
};
