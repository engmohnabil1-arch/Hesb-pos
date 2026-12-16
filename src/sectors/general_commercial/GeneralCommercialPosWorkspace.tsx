import React, { useMemo, useState } from 'react';
import { Calculator, Layers, ShieldCheck, Store } from 'lucide-react';
import type { Currency, Dialect, Product, QuickItemInput } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { multiplyMoney } from '../../utils/money';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../../components/pos/screens/ProductTileGrid';
import { GeneralCommercialPanel } from '../../components/GeneralCommercialPanel';
import { TouchNumpad } from '../../components/pos/TouchNumpad';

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
  onAddQuickItemToCart: (params: QuickItemInput) => void;
}

type PriceTier = 'retail' | 'semi_wholesale' | 'wholesale';
type GeneralTab = 'tiered_catalog' | 'bulk_qty' | 'warranty_quick';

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
  const [selectedBulkId, setSelectedBulkId] = useState<string>(
    () => products[0]?.id || ''
  );
  const [bulkQtyInput, setBulkQtyInput] = useState<string>('12');

  const bulkProduct = useMemo(
    () => products.find((p) => p.id === selectedBulkId) || products[0] || null,
    [products, selectedBulkId]
  );
  const bulkQtyNum = Math.max(0.01, Number.parseFloat(bulkQtyInput) || 0);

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
            onClick={() => setActiveTab('bulk_qty')}
            className={tabBtnClass('bulk_qty')}
          >
            <Calculator className="h-4 w-4 shrink-0" />
            <span>كمية جملة سريعة باللمس</span>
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

      {activeTab === 'bulk_qty' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pe-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                  1. اختر الصنف لإدخال كمية التوريد / الجملة:
                </h3>
                <span className="text-[11px] font-bold text-[var(--md-sys-color-primary)]">
                  {priceTier === 'wholesale'
                    ? 'فئة: جملة'
                    : priceTier === 'semi_wholesale'
                    ? 'فئة: نص جملة'
                    : 'فئة: قطاعي'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {products.map((prod) => {
                  const selected = bulkProduct?.id === prod.id;
                  const unitPrice = resolveTierPrice(prod, priceTier);
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => setSelectedBulkId(prod.id)}
                      className={`pos-touch-target rounded-xl border p-3 text-right cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)]'
                          : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
                      }`}
                    >
                      <div className="text-xs font-extrabold line-clamp-2">{prod.nameAr}</div>
                      <div className="mt-1 flex items-center justify-between text-[11px] font-bold opacity-85 font-mono tabular-nums">
                        <span>{prod.trackStock === false ? 'خدمة' : `متاح: ${prod.stock}`}</span>
                        <span>{formatCurrency(unitPrice, currency, dialect)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5">
              <TouchNumpad
                title="2. أدخل الكمية المطلوبة"
                unitLabel={bulkProduct?.unit || 'قطعة / وحدة'}
                allowDecimal
                value={bulkQtyInput}
                onChange={setBulkQtyInput}
                presets={[
                  { label: '1', value: '1' },
                  { label: '6', value: '6' },
                  { label: '12 (دستة)', value: '12' },
                  { label: '24 (كرتونة)', value: '24' },
                  { label: '50', value: '50' },
                ]}
                onConfirm={() => {
                  if (!bulkProduct || bulkQtyNum <= 0 || isOutOfStock(bulkProduct)) return;
                  const unitPrice = resolveTierPrice(bulkProduct, priceTier);
                  const tierLabel =
                    priceTier === 'wholesale'
                      ? 'سعر جملة'
                      : priceTier === 'semi_wholesale'
                      ? 'نص جملة'
                      : null;
                  const warrantyLabel = warrantyMonths > 0 ? `ضمان ${warrantyMonths} شهر` : null;
                  const notes = [tierLabel, warrantyLabel].filter(Boolean).join(' · ');
                  onAddProductWithOptions(bulkProduct, bulkQtyNum, {
                    appliedUnitPrice: priceTier === 'retail' ? undefined : unitPrice,
                    notes: notes || undefined,
                  });
                }}
                confirmLabel={
                  bulkProduct
                    ? `إضافة ×${bulkQtyNum} (${formatCurrency(
                        multiplyMoney(resolveTierPrice(bulkProduct, priceTier), bulkQtyNum),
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
