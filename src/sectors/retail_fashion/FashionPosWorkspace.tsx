import React, { useMemo, useState } from 'react';
import { Grid3X3, Palette, Plus, Ruler, Shirt } from 'lucide-react';
import type { Currency, Dialect, Product } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../../components/pos/screens/ProductTileGrid';

export interface FashionPosWorkspaceProps {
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
    options?: {
      selectedSize?: string;
      selectedColor?: string;
      notes?: string;
    }
  ) => void;
  isOutOfStock: (product: Product) => boolean;
}

type FashionTab = 'size_color_matrix' | 'catalog_grid';

export const FashionPosWorkspace: React.FC<FashionPosWorkspaceProps> = ({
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
}) => {
  const [activeTab, setActiveTab] = useState<FashionTab>('size_color_matrix');
  const [selectedModelId, setSelectedModelId] = useState<string>(
    () => products[0]?.id || ''
  );

  const activeModel = useMemo(
    () => products.find((p) => p.id === selectedModelId) || products[0] || null,
    [products, selectedModelId]
  );

  const availableSizes = useMemo(
    () =>
      activeModel?.availableSizes && activeModel.availableSizes.length > 0
        ? activeModel.availableSizes
        : ['S', 'M', 'L', 'XL'],
    [activeModel]
  );

  const availableColors = useMemo(
    () =>
      activeModel?.availableColors && activeModel.availableColors.length > 0
        ? activeModel.availableColors
        : ['أسود', 'أبيض', 'كحلي'],
    [activeModel]
  );

  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');

  const resolvedSize = availableSizes.includes(selectedSize)
    ? selectedSize
    : availableSizes[0];
  const resolvedColor = availableColors.includes(selectedColor)
    ? selectedColor
    : availableColors[0];

  const handleAddVariant = (qty: number = 1) => {
    if (!activeModel || isOutOfStock(activeModel)) return;
    onAddProductWithOptions(activeModel, qty, {
      selectedSize: resolvedSize,
      selectedColor: resolvedColor,
      notes: `مقاس ${resolvedSize} · لون ${resolvedColor}`,
    });
  };

  const tabBtnClass = (tab: FashionTab) =>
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
            onClick={() => setActiveTab('size_color_matrix')}
            className={tabBtnClass('size_color_matrix')}
          >
            <Grid3X3 className="h-4 w-4 shrink-0" />
            <span>مصفوفة المقاس × اللون</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('catalog_grid')}
            className={tabBtnClass('catalog_grid')}
          >
            <Shirt className="h-4 w-4 shrink-0" />
            <span>شبكة الموديلات ({products.length})</span>
          </button>
        </div>
      </div>

      {activeTab === 'size_color_matrix' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pe-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-6 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-3.5 space-y-2.5">
              <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                1. اختر الموديل:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {products.map((prod) => {
                  const selected = activeModel?.id === prod.id;
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => {
                        setSelectedModelId(prod.id);
                        setSelectedSize('');
                        setSelectedColor('');
                      }}
                      className={`pos-touch-target rounded-xl border p-2.5 text-right cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)]'
                          : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
                      }`}
                    >
                      <div className="text-xs font-extrabold line-clamp-2">{prod.nameAr}</div>
                      <div className="mt-1 flex items-center justify-between text-[11px] font-bold opacity-85 font-mono tabular-nums">
                        <span>رصيد: {prod.stock}</span>
                        <span>{formatCurrency(prod.price, currency, dialect)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-4 space-y-4">
              {activeModel ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--md-sys-color-outline-variant)] pb-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-black text-[var(--md-sys-color-on-surface)]">
                        {activeModel.nameAr}
                      </h3>
                      <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] font-mono">
                        {activeModel.sku} · باركود: {activeModel.barcode || '—'}
                      </div>
                    </div>
                    <div className="font-mono tabular-nums text-base font-black text-[var(--md-sys-color-primary)]">
                      {formatCurrency(activeModel.price, currency, dialect)}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                      <Ruler className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
                      <span>2. اختر المقاس:</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {availableSizes.map((size) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => setSelectedSize(size)}
                          className={`pos-touch-target-sm min-w-[52px] h-11 px-3.5 rounded-xl border font-mono text-xs font-extrabold cursor-pointer transition-colors ${
                            resolvedSize === size
                              ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                              : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                      <Palette className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
                      <span>3. اختر اللون:</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {availableColors.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setSelectedColor(color)}
                          className={`pos-touch-target-sm h-11 px-3.5 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors ${
                            resolvedColor === color
                              ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                              : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                          }`}
                        >
                          {color}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--md-sys-color-outline-variant)] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isOutOfStock(activeModel)}
                      onClick={() => handleAddVariant(1)}
                      className="pos-touch-target flex-1 h-12 px-4 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-black cursor-pointer flex items-center justify-center gap-2 disabled:opacity-45"
                    >
                      <Plus className="h-4 w-4" />
                      <span>
                        إضافة قطعة ({resolvedSize} · {resolvedColor})
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={isOutOfStock(activeModel)}
                      onClick={() => handleAddVariant(2)}
                      className="pos-touch-target h-12 px-4 rounded-xl border border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-primary)] text-xs font-black cursor-pointer disabled:opacity-45"
                    >
                      + قطعتين
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'catalog_grid' && (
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
            setSelectedModelId(prod.id);
            setSelectedSize('');
            setSelectedColor('');
            setActiveTab('size_color_matrix');
          }}
          isOutOfStock={isOutOfStock}
        />
      )}
    </div>
  );
};
