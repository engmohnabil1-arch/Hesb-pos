import React, { useMemo, useState } from 'react';
import { Calculator, FlaskConical, Package } from 'lucide-react';
import type { Currency, Dialect, Product, QuickItemInput, UserRole } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { multiplyMoney } from '../../utils/money';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../../components/pos/screens/ProductTileGrid';
import { PerfumeryPanel } from '../../components/PerfumeryPanel';
import { TouchNumpad } from '../../components/pos/TouchNumpad';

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
  onActivateProduct: (product: Product, customQty?: number) => void;
  isOutOfStock: (product: Product) => boolean;
  salonGenderMode: 'men_barber' | 'women_salon';
  userRole: UserRole;
  canViewCustomerDatabase: boolean;
  onAddQuickItemToCart: (params: QuickItemInput) => void;
}

type PerfumeryTab = 'perfume_lab' | 'bottles_bakhoor' | 'quick_qty';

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
  const [selectedItemId, setSelectedItemId] = useState<string>(() => products[0]?.id || '');
  const [qtyInput, setQtyInput] = useState<string>('3');

  const selectedItem = useMemo(
    () => products.find((p) => p.id === selectedItemId) || products[0] || null,
    [products, selectedItemId]
  );
  const qtyNum = Math.max(0.01, Number.parseFloat(qtyInput) || 0);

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
          <button
            type="button"
            onClick={() => setActiveTab('quick_qty')}
            className={tabBtnClass('quick_qty')}
          >
            <Calculator className="h-4 w-4 shrink-0" />
            <span>كميات الزجاجات والتولات باللمس</span>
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
            products={products}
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

      {activeTab === 'quick_qty' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pe-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-3 space-y-2.5">
              <h3 className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                1. اختر الزجاجة أو العود أو الزيت العطري:
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {products.map((prod) => {
                  const selected = selectedItem?.id === prod.id;
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => setSelectedItemId(prod.id)}
                      className={`pos-touch-target rounded-xl border p-3 text-right cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)]'
                          : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
                      }`}
                    >
                      <div className="text-xs font-extrabold line-clamp-2">{prod.nameAr}</div>
                      <div className="mt-1 font-mono tabular-nums text-[11px] font-bold opacity-85">
                        {formatCurrency(prod.price, currency, dialect)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5">
              <TouchNumpad
                title="2. أدخل الوزن / العدد"
                unitLabel={selectedItem?.unit || 'جرام / زجاجة'}
                allowDecimal
                value={qtyInput}
                onChange={setQtyInput}
                presets={[
                  { label: '1', value: '1' },
                  { label: '3', value: '3' },
                  { label: '6', value: '6' },
                  { label: '12 (تولة)', value: '12' },
                  { label: '50', value: '50' },
                ]}
                onConfirm={() => {
                  if (!selectedItem || qtyNum <= 0 || isOutOfStock(selectedItem)) return;
                  onActivateProduct(selectedItem, qtyNum);
                }}
                confirmLabel={
                  selectedItem
                    ? `إضافة ×${qtyNum} (${formatCurrency(
                        multiplyMoney(selectedItem.price, qtyNum),
                        currency,
                        dialect
                      )})`
                    : 'إضافة للفاتورة'
                }
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
