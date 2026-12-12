import React, { useState } from 'react';
import { Dumbbell, Package, QrCode, ShoppingBag } from 'lucide-react';
import type { Currency, Dialect, Product, UserRole } from '../../types';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../../components/pos/screens/ProductTileGrid';
import { GymPanel } from '../../components/GymPanel';

export interface GymPosWorkspaceProps {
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

type GymTab = 'members_gate' | 'plans_supplements';

export const GymPosWorkspace: React.FC<GymPosWorkspaceProps> = ({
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
  // Primary default for gym reception: Subscriptions, Check-In & Turnstile Gate
  const [activeTab, setActiveTab] = useState<GymTab>('members_gate');
  const [deductionToast, setDeductionToast] = useState<string | null>(null);

  const tabBtnClass = (tab: GymTab) =>
    `pos-touch-target shrink-0 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
      activeTab === tab
        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)] shadow-sm'
        : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-low)]'
    }`;

  return (
    <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
      {/* Primary Gym Reception Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('members_gate')}
            className={tabBtnClass('members_gate')}
          >
            <QrCode className="h-4 w-4 shrink-0" />
            <span>الأعضاء وبوابة الدخول والاشتراكات</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('plans_supplements')}
            className={tabBtnClass('plans_supplements')}
          >
            <ShoppingBag className="h-4 w-4 shrink-0" />
            <span>باقات الاشتراك والمكملات والبروتين بار ({products.length})</span>
          </button>
        </div>

        <div className="hidden xl:flex items-center gap-1.5 text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] px-2">
          <Dumbbell className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)]" />
          <span>استقبال النادي — اشتراكات + بوابة + مكملات</span>
        </div>
      </div>

      {deductionToast && (
        <div className="shrink-0 rounded-xl border border-[var(--md-sys-color-primary)]/40 bg-[var(--md-sys-color-primary-container)] px-3 py-2 text-xs font-extrabold text-[var(--md-sys-color-on-primary-container)]">
          {deductionToast}
        </div>
      )}

      {/* Tab 1 (Default): Full Gym Subscriptions & Turnstile Gate Management */}
      {activeTab === 'members_gate' && (
        <div className="flex-1 min-h-0 overflow-y-auto pe-1">
          <GymPanel
            storeName={storeName}
            businessType="gym_fitness"
            deductionToast={deductionToast}
            setDeductionToast={setDeductionToast}
            salonGenderMode={salonGenderMode}
            isCashier={userRole === 'cashier'}
            isAdmin={userRole !== 'cashier'}
            canViewCustomerDatabase={canViewCustomerDatabase}
            onAddQuickItemToCart={onAddQuickItemToCart}
          />
        </div>
      )}

      {/* Tab 2: Quick Sale of Plans, PT Packages, Day Passes & Protein Bar */}
      {activeTab === 'plans_supplements' && (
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
