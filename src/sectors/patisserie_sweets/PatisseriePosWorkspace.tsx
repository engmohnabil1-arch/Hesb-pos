import React, { useMemo, useState } from 'react';
import { Cake, Package, Plus, Scale } from 'lucide-react';
import type { Currency, Dialect, Product, QuickItemInput, UserRole } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { roundMoney, roundQuantity } from '../../utils/money';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../../components/pos/screens/ProductTileGrid';
import { TouchNumpad } from '../../components/pos/TouchNumpad';
import { PatisserieStudioHub } from '../../components/PatisserieStudioHub';

export interface PatisseriePosWorkspaceProps {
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
  canViewProfits: boolean;
  onAddQuickItemToCart: (params: QuickItemInput) => void;
  onApplyBakeryHappyHourDiscount: (discPct: number) => void;
}

type PatisserieTab = 'catalog_scale' | 'quick_scale_numpad' | 'studio_hub';

const TARE_BOX_OPTIONS = [
  { id: 'none', label: 'بدون خصم علبة (صافي)', tareGrams: 0, extraPrice: 0 },
  { id: 'box-250', label: 'علبة ربع (-45 جم)', tareGrams: 45, extraPrice: 0 },
  { id: 'box-500', label: 'علبة نص (-70 جم)', tareGrams: 70, extraPrice: 0 },
  { id: 'box-1000', label: 'علبة 1 كجم (-110 جم)', tareGrams: 110, extraPrice: 0 },
  { id: 'box-vip', label: 'علبة صاج هدايا VIP (-220 جم +65ج)', tareGrams: 220, extraPrice: 65 },
];

const QUICK_GRAM_PRESETS = [
  { label: '250 جم (ربع)', value: '250' },
  { label: '500 جم (نص)', value: '500' },
  { label: '750 جم', value: '750' },
  { label: '1000 جم (كيلو)', value: '1000' },
  { label: '1500 جم', value: '1500' },
  { label: '2000 جم (2 كجم)', value: '2000' },
];

export const PatisseriePosWorkspace: React.FC<PatisseriePosWorkspaceProps> = ({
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
  canViewProfits,
  onAddQuickItemToCart,
  onApplyBakeryHappyHourDiscount,
}) => {
  const [activeTab, setActiveTab] = useState<PatisserieTab>('catalog_scale');

  const weightedProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          p.unit.includes('كيلو') ||
          p.unit.includes('جرام') ||
          p.category === 'specialty_beans' ||
          p.category === 'cold_signature'
      ),
    [products]
  );

  const [selectedProductId, setSelectedProductId] = useState<string>(
    () => weightedProducts[0]?.id || products[0]?.id || ''
  );
  const activeWeightedProduct =
    weightedProducts.find((p) => p.id === selectedProductId) ||
    weightedProducts[0] ||
    products[0];

  const [grossGramsInput, setGrossGramsInput] = useState<string>('500');
  const [selectedTareId, setSelectedTareId] = useState<string>('none');

  const selectedTare =
    TARE_BOX_OPTIONS.find((t) => t.id === selectedTareId) || TARE_BOX_OPTIONS[0];

  const grossGrams = Math.max(0, Number(grossGramsInput) || 0);
  const netGrams = Math.max(0, grossGrams - selectedTare.tareGrams);
  const calculatedScalePrice = activeWeightedProduct
    ? Math.round(
        ((activeWeightedProduct.price * (netGrams / 1000)) + selectedTare.extraPrice) * 100
      ) / 100
    : 0;

  const handleAddWeightedItem = (gramsOverride?: number) => {
    if (!activeWeightedProduct) return;
    const gGross = gramsOverride ?? grossGrams;
    const gNet = Math.max(0, gGross - selectedTare.tareGrams);
    if (gNet <= 0) return;
    const price =
      Math.round(
        ((activeWeightedProduct.price * (gNet / 1000)) + selectedTare.extraPrice) * 100
      ) / 100;
    const unitLower = activeWeightedProduct.unit.toLowerCase();
    const isGramUnit =
      !unitLower.includes('كيلو') &&
      !unitLower.includes('كجم') &&
      !unitLower.includes('kg') &&
      (unitLower.includes('جرام') || unitLower.includes('جم'));
    const qtyInStockUnit = roundQuantity(isGramUnit ? gNet : gNet / 1000);
    const effectiveUnitPrice =
      qtyInStockUnit > 0 ? roundMoney(price / qtyInStockUnit) : activeWeightedProduct.price;
    onAddQuickItemToCart({
      nameAr: `${activeWeightedProduct.nameAr} (${gNet} جم صافي)`,
      price,
      unit: `${gNet} جم صافي`,
      notes:
        selectedTare.tareGrams > 0
          ? `وزن قائم ${gGross} جم − فارغ ${selectedTare.label}`
          : `وزن مباشر ${gNet} جم`,
      source: {
        productId: activeWeightedProduct.id,
        quantity: qtyInStockUnit,
        unitPrice: effectiveUnitPrice,
      },
    });
  };

  const tabBtnClass = (tab: PatisserieTab) =>
    `pos-touch-target shrink-0 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
      activeTab === tab
        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)] shadow-sm'
        : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-low)]'
    }`;

  return (
    <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
      {/* Primary Patisserie Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('catalog_scale')}
            className={tabBtnClass('catalog_scale')}
          >
            <Package className="h-4 w-4 shrink-0" />
            <span>الأصناف والبيع السريع</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('quick_scale_numpad')}
            className={tabBtnClass('quick_scale_numpad')}
          >
            <Scale className="h-4 w-4 shrink-0" />
            <span>الميزان التلقائي (Auto-Tare)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('studio_hub')}
            className={tabBtnClass('studio_hub')}
          >
            <Cake className="h-4 w-4 shrink-0" />
            <span>علب المشكل وحجز التورت والصواني</span>
          </button>
        </div>
      </div>

      {/* Tab 1: Quick Scale Strip + Full Sweets Grid */}
      {activeTab === 'catalog_scale' && (
        <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
          {activeWeightedProduct && (
            <div className="shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                <Scale className="h-4 w-4 text-[var(--md-sys-color-primary)] shrink-0" />
                <span>وزن سريع:</span>
                <select
                  value={activeWeightedProduct.id}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  aria-label="اختيار صنف للوزن السريع"
                  className="pos-touch-target-sm h-9 max-w-[230px] rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-2.5 text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                >
                  {weightedProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nameAr} ({formatCurrency(p.price, currency, dialect)}/كجم)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: 'ربع (250ج)', grams: 250 },
                  { label: 'نص (500ج)', grams: 500 },
                  { label: 'كيلو (1000ج)', grams: 1000 },
                ].map((preset) => (
                  <button
                    key={preset.grams}
                    type="button"
                    onClick={() => handleAddWeightedItem(preset.grams)}
                    className="pos-touch-target-sm h-9 px-3 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-primary-container)]/50 hover:bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-extrabold cursor-pointer transition-colors"
                  >
                    + {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setActiveTab('quick_scale_numpad')}
                  className="pos-touch-target-sm h-9 px-3 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-extrabold cursor-pointer flex items-center gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>ميزان بالجرام</span>
                </button>
              </div>
            </div>
          )}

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
        </div>
      )}

      {/* Tab 2: Dedicated Auto-Tare Scale + Touch Numpad */}
      {activeTab === 'quick_scale_numpad' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pe-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-4 space-y-3">
              <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                <Scale className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
                <span>1. اختر الصنف ونوع العلبة (Auto-Tare)</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {weightedProducts.map((prod) => {
                  const isSelected = activeWeightedProduct?.id === prod.id;
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => setSelectedProductId(prod.id)}
                      className={`pos-touch-target rounded-xl border p-3 text-right transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)]'
                          : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                      }`}
                    >
                      <div className="text-xs font-extrabold line-clamp-2">{prod.nameAr}</div>
                      <div className="mt-1 font-mono tabular-nums text-[11px] font-bold opacity-85">
                        {formatCurrency(prod.price, currency, dialect)} / كيلو
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-[var(--md-sys-color-outline-variant)] space-y-2">
                <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                  خصم وزن العلبة الفارغة تلقائياً:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TARE_BOX_OPTIONS.map((box) => (
                    <button
                      key={box.id}
                      type="button"
                      onClick={() => setSelectedTareId(box.id)}
                      className={`pos-touch-target-sm h-10 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                        selectedTareId === box.id
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                      }`}
                    >
                      {box.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[var(--md-sys-color-primary-container)]/50 border border-[var(--md-sys-color-primary)]/30 p-3 grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                    الوزن القائم
                  </div>
                  <div className="font-mono font-black text-sm text-[var(--md-sys-color-on-surface)]">
                    {grossGrams} جم
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                    الوزن الصافي
                  </div>
                  <div className="font-mono font-black text-sm text-[var(--md-sys-color-primary)]">
                    {netGrams} جم
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                    السعر المحسوب
                  </div>
                  <div className="font-mono font-black text-sm text-[var(--md-sys-color-primary)]">
                    {formatCurrency(calculatedScalePrice, currency, dialect)}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <TouchNumpad
                title="2. الوزن القائم على الميزان بالجرام"
                unitLabel="جرام"
                allowDecimal={false}
                value={grossGramsInput}
                onChange={setGrossGramsInput}
                presets={QUICK_GRAM_PRESETS}
                onConfirm={() => handleAddWeightedItem()}
                confirmLabel={`إضافة ${netGrams} جم صافي (${formatCurrency(
                  calculatedScalePrice,
                  currency,
                  dialect
                )})`}
              />
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Full Patisserie Studio Hub directly inside primary POS */}
      {activeTab === 'studio_hub' && (
        <div className="flex-1 min-h-0 overflow-y-auto pe-1">
          <PatisserieStudioHub
            storeName={storeName}
            products={products}
            businessType="patisserie_sweets"
            salonGenderMode={salonGenderMode}
            canViewProfits={userRole !== 'cashier' || canViewProfits}
            onAddQuickItemToCart={onAddQuickItemToCart}
            onApplyBakeryHappyHourDiscount={onApplyBakeryHappyHourDiscount}
          />
        </div>
      )}
    </div>
  );
};
