import React, { useMemo, useState } from 'react';
import { Flame, Package, Percent, Scale } from 'lucide-react';
import type { Currency, Dialect, Product, UserRole } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../../components/pos/screens/ProductTileGrid';
import { TouchNumpad } from '../../components/pos/TouchNumpad';
import { PatisserieStudioHub } from '../../components/PatisserieStudioHub';

export interface BakeryPosWorkspaceProps {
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
  onAddProductWithOptions: (
    product: Product,
    customQty?: number,
    options?: { notes?: string }
  ) => void;
  isOutOfStock: (product: Product) => boolean;
  salonGenderMode: 'men_barber' | 'women_salon';
  userRole: UserRole;
  canViewProfits: boolean;
  onAddQuickItemToCart: (params: {
    nameAr: string;
    price: number;
    unit?: string;
    notes?: string;
    customerName?: string;
    customerPhone?: string;
  }) => void;
  onApplyBakeryHappyHourDiscount: (discPct: number) => void;
}

type BakeryTab = 'oven_counter' | 'weight_scale' | 'trays_hub';

export const BakeryPosWorkspace: React.FC<BakeryPosWorkspaceProps> = ({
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
  onAddProductWithOptions,
  isOutOfStock,
  salonGenderMode,
  userRole,
  canViewProfits,
  onAddQuickItemToCart,
  onApplyBakeryHappyHourDiscount,
}) => {
  const [activeTab, setActiveTab] = useState<BakeryTab>('oven_counter');
  const [hotNote, setHotNote] = useState<string>('ساخن من الفرن');

  const weightedBakeryProducts = useMemo(
    () =>
      products.filter(
        (p) => p.unit.includes('كيلو') || p.unit.includes('وزن')
      ),
    [products]
  );

  const [selectedWeightId, setSelectedWeightId] = useState<string>(
    () => weightedBakeryProducts[0]?.id || products[0]?.id || ''
  );
  const activeWeighted =
    weightedBakeryProducts.find((p) => p.id === selectedWeightId) ||
    weightedBakeryProducts[0] ||
    products[0];

  const [gramsInput, setGramsInput] = useState<string>('500');
  const gramsNum = Math.max(0, Number(gramsInput) || 0);
  const weightKg = Math.round((gramsNum / 1000) * 1000) / 1000;
  const computedPrice = activeWeighted
    ? Math.round(activeWeighted.price * weightKg * 100) / 100
    : 0;

  const tabBtnClass = (tab: BakeryTab) =>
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
            onClick={() => setActiveTab('oven_counter')}
            className={tabBtnClass('oven_counter')}
          >
            <Package className="h-4 w-4 shrink-0" />
            <span>كاونتر المخبوزات الساخنة</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('weight_scale')}
            className={tabBtnClass('weight_scale')}
          >
            <Scale className="h-4 w-4 shrink-0" />
            <span>الساليزون والكحك بالوزن</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('trays_hub')}
            className={tabBtnClass('trays_hub')}
          >
            <Flame className="h-4 w-4 shrink-0" />
            <span>الصواني وخصم الساعات السعيدة</span>
          </button>
        </div>
      </div>

      {activeTab === 'oven_counter' && (
        <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
          <div className="shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-1">
                <Flame className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
                <span>تحضير الفرن:</span>
              </span>
              {['ساخن من الفرن', 'تسخين إضافي', 'تغليف علبة هدايا'].map((note) => (
                <button
                  key={note}
                  type="button"
                  onClick={() => setHotNote(note)}
                  className={`pos-touch-target-sm h-9 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    hotNote === note
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                  }`}
                >
                  {note}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1">
                <Percent className="h-3.5 w-3.5" />
                <span>خصم آخر اليوم:</span>
              </span>
              {[0, 15, 25, 40].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => onApplyBakeryHappyHourDiscount(pct)}
                  className="pos-touch-target-sm h-9 px-2.5 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-primary-container)]/50 hover:bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] font-mono tabular-nums text-xs font-extrabold cursor-pointer"
                >
                  {pct === 0 ? 'إلغاء' : `-${pct}%`}
                </button>
              ))}
            </div>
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
            onActivateProduct={(prod) =>
              onAddProductWithOptions(prod, 1, { notes: hotNote })
            }
            isOutOfStock={isOutOfStock}
          />
        </div>
      )}

      {activeTab === 'weight_scale' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pe-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-4 space-y-3">
              <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                1. اختر الصنف الموزون (ساليزون / كحك / بسكويت)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(weightedBakeryProducts.length > 0 ? weightedBakeryProducts : products).map(
                  (prod) => {
                    const selected = activeWeighted?.id === prod.id;
                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => setSelectedWeightId(prod.id)}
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
                  }
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <TouchNumpad
                title="2. الوزن المطلوب بالجرام"
                unitLabel="جرام"
                allowDecimal={false}
                value={gramsInput}
                onChange={setGramsInput}
                presets={[
                  { label: '250 جم', value: '250' },
                  { label: '500 جم', value: '500' },
                  { label: '750 جم', value: '750' },
                  { label: '1000 جم', value: '1000' },
                  { label: '2000 جم', value: '2000' },
                ]}
                onConfirm={() => {
                  if (!activeWeighted || weightKg <= 0) return;
                  onAddProductWithOptions(activeWeighted, weightKg, {
                    notes: `${gramsNum} جم (${hotNote})`,
                  });
                }}
                confirmLabel={`إضافة ${gramsNum} جم (${formatCurrency(
                  computedPrice,
                  currency,
                  dialect
                )})`}
              />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'trays_hub' && (
        <div className="flex-1 min-h-0 overflow-y-auto pe-1">
          <PatisserieStudioHub
            storeName={storeName}
            products={products}
            businessType="coffee_mill_only"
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
