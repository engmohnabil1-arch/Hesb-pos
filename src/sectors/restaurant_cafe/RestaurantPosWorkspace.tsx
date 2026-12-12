import React, { useState } from 'react';
import { Flame, LayoutGrid, UtensilsCrossed } from 'lucide-react';
import type { CafeTable, Currency, Dialect, Product } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../../components/pos/screens/ProductTileGrid';

export interface RestaurantPosWorkspaceProps {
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
    options?: { notes?: string }
  ) => void;
  isOutOfStock: (product: Product) => boolean;
  tables: CafeTable[];
  selectedTableId: string;
  onSelectTableId: (tableId: string) => void;
}

type RestaurantTab = 'menu_kitchen' | 'tables_quick';

const KITCHEN_MODIFIERS = [
  'بدون إضافات',
  'سبايسي حار',
  'بدون بصل/ثوم',
  'صوص زيادة جانبي',
  'تسوية Well Done',
  'تقديم أطفال بدون شطة',
];

export const RestaurantPosWorkspace: React.FC<RestaurantPosWorkspaceProps> = ({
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
  onAddProductWithOptions,
  isOutOfStock,
  tables,
  selectedTableId,
  onSelectTableId,
}) => {
  const [activeTab, setActiveTab] = useState<RestaurantTab>('menu_kitchen');
  const [activeKitchenNote, setActiveKitchenNote] = useState<string>('بدون إضافات');

  const occupiedTablesCount = tables.filter((t) => t.status !== 'available').length;

  const tabBtnClass = (tab: RestaurantTab) =>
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
            onClick={() => setActiveTab('menu_kitchen')}
            className={tabBtnClass('menu_kitchen')}
          >
            <UtensilsCrossed className="h-4 w-4 shrink-0" />
            <span>منيو المطعم ومعدّلات المطبخ</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tables_quick')}
            className={tabBtnClass('tables_quick')}
          >
            <LayoutGrid className="h-4 w-4 shrink-0" />
            <span>
              الطاولات السريعة ({occupiedTablesCount}/{tables.length} مشغول)
            </span>
          </button>
        </div>
      </div>

      {activeTab === 'menu_kitchen' && (
        <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
          <div className="shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-2 flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-1 ms-1">
              <Flame className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
              <span>توجيه المطبخ للطلب القادم:</span>
            </span>
            {KITCHEN_MODIFIERS.map((mod) => (
              <button
                key={mod}
                type="button"
                onClick={() => setActiveKitchenNote(mod)}
                className={`pos-touch-target-sm h-9 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                  activeKitchenNote === mod
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                    : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                }`}
              >
                {mod}
              </button>
            ))}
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
            onActivateProduct={(prod) => {
              if (activeKitchenNote !== 'بدون إضافات') {
                onAddProductWithOptions(prod, 1, { notes: activeKitchenNote });
              } else {
                onActivateProduct(prod, 1);
              }
            }}
            isOutOfStock={isOutOfStock}
          />
        </div>
      )}

      {activeTab === 'tables_quick' && (
        <div className="flex-1 min-h-0 overflow-y-auto pe-1">
          {tables.length === 0 ? (
            <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-6 text-center text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
              لا توجد طاولات مسجلة حالياً.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {tables.map((tbl) => {
                const isSelected = tbl.id === selectedTableId;
                const isOccupied = tbl.status !== 'available';
                return (
                  <button
                    key={tbl.id}
                    type="button"
                    onClick={() => {
                      onSelectTableId(tbl.id);
                      setActiveTab('menu_kitchen');
                    }}
                    className={`pos-touch-target rounded-2xl border p-3.5 text-right cursor-pointer transition-colors space-y-1.5 ${
                      isSelected
                        ? 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)]'
                        : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-low)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black">طاولة {tbl.tableNumber}</span>
                      <span
                        className={`text-[10px] font-extrabold ${
                          isOccupied
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {tbl.status === 'available'
                          ? 'متاحة'
                          : tbl.billRequested || tbl.activeOrder?.billRequested
                          ? 'طلب حساب'
                          : tbl.status === 'reserved'
                          ? 'محجوزة'
                          : 'مشغولة'}
                      </span>
                    </div>
                    <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                      {tbl.section} • السعة: {tbl.capacity} أفراد
                    </div>
                    {tbl.activeOrder?.subtotal ? (
                      <div className="font-mono tabular-nums text-xs font-black text-[var(--md-sys-color-primary)]">
                        {formatCurrency(tbl.activeOrder.subtotal, currency, dialect)}
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
