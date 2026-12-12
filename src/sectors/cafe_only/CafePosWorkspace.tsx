import React, { useMemo, useState } from 'react';
import { Coffee, Scale, Sparkles } from 'lucide-react';
import type { Currency, Dialect, Product } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../../components/pos/screens/ProductTileGrid';
import { TouchNumpad } from '../../components/pos/TouchNumpad';

export interface CafePosWorkspaceProps {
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
}

type CafeTab = 'barista_quick' | 'beans_roastery';

const SUGAR_OPTIONS = ['بدون سكر', 'ع الريحة', 'مظبوط', 'زيادة'];
const MILK_OPTIONS = ['عادي', 'حليب شوفان', 'اكسترا شوت', 'آيس مثلج'];
const GRIND_OPTIONS = ['حبوب كاملة', 'تركي ناعم جداً', 'إسبريسو', 'فرنش برس / فلتر'];

export const CafePosWorkspace: React.FC<CafePosWorkspaceProps> = ({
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
}) => {
  const [activeTab, setActiveTab] = useState<CafeTab>('barista_quick');
  const [sugarLevel, setSugarLevel] = useState<string>('مظبوط');
  const [milkOption, setMilkOption] = useState<string>('عادي');

  const beanProducts = useMemo(
    () =>
      products.filter(
        (p) => p.category === 'specialty_beans' || p.unit.includes('كيلو') || p.unit.includes('وزن')
      ),
    [products]
  );

  const [selectedBeanId, setSelectedBeanId] = useState<string>(
    () => beanProducts[0]?.id || products[0]?.id || ''
  );
  const activeBean =
    beanProducts.find((p) => p.id === selectedBeanId) || beanProducts[0] || products[0];
  const [beanGramsInput, setBeanGramsInput] = useState<string>('250');
  const [grindDegree, setGrindDegree] = useState<string>('تركي ناعم جداً');

  const beanGramsNum = Math.max(0, Number(beanGramsInput) || 0);
  const beanWeightKg = Math.round((beanGramsNum / 1000) * 1000) / 1000;
  const computedBeanPrice = activeBean
    ? Math.round(activeBean.price * beanWeightKg * 100) / 100
    : 0;

  const handleDrinkTap = (prod: Product) => {
    const isDrink = prod.category === 'espresso_drinks' || prod.category === 'cold_signature';
    if (!isDrink) {
      onActivateProduct(prod, 1);
      return;
    }
    const notes = [
      `سكر ${sugarLevel}`,
      milkOption !== 'عادي' ? milkOption : null,
    ]
      .filter(Boolean)
      .join(' · ');
    onAddProductWithOptions(prod, 1, { notes });
  };

  const tabBtnClass = (tab: CafeTab) =>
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
            onClick={() => setActiveTab('barista_quick')}
            className={tabBtnClass('barista_quick')}
          >
            <Coffee className="h-4 w-4 shrink-0" />
            <span>كاونتر الباريستا والمشروبات</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('beans_roastery')}
            className={tabBtnClass('beans_roastery')}
          >
            <Scale className="h-4 w-4 shrink-0" />
            <span>بيع البن بالوزن والطحن</span>
          </button>
        </div>
      </div>

      {activeTab === 'barista_quick' && (
        <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
          <div className="shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)]" />
                <span>السكر:</span>
              </span>
              {SUGAR_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSugarLevel(opt)}
                  className={`pos-touch-target-sm h-9 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    sugarLevel === opt
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                التحضير:
              </span>
              {MILK_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setMilkOption(opt)}
                  className={`pos-touch-target-sm h-9 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    milkOption === opt
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                  }`}
                >
                  {opt}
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
            onActivateProduct={handleDrinkTap}
            isOutOfStock={isOutOfStock}
          />
        </div>
      )}

      {activeTab === 'beans_roastery' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pe-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-4 space-y-3">
              <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                1. اختر التوليفة ودرجة الطحن
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(beanProducts.length > 0 ? beanProducts : products).map((prod) => {
                  const selected = activeBean?.id === prod.id;
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => setSelectedBeanId(prod.id)}
                      className={`pos-touch-target rounded-xl border p-3 text-right cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)]'
                          : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
                      }`}
                    >
                      <div className="text-xs font-extrabold line-clamp-2">{prod.nameAr}</div>
                      <div className="mt-1 font-mono tabular-nums text-[11px] font-bold opacity-85">
                        {formatCurrency(prod.price, currency, dialect)} / كجم
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-[var(--md-sys-color-outline-variant)] space-y-2">
                <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                  درجة طحن المطحنة:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {GRIND_OPTIONS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGrindDegree(g)}
                      className={`pos-touch-target-sm h-9 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                        grindDegree === g
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <TouchNumpad
                title="2. وزن البن المطلوب بالجرام"
                unitLabel="جرام"
                allowDecimal={false}
                value={beanGramsInput}
                onChange={setBeanGramsInput}
                presets={[
                  { label: '100 جم (ثمن)', value: '100' },
                  { label: '250 جم (ربع)', value: '250' },
                  { label: '500 جم (نص)', value: '500' },
                  { label: '1000 جم (كيلو)', value: '1000' },
                ]}
                onConfirm={() => {
                  if (!activeBean || beanWeightKg <= 0) return;
                  onAddProductWithOptions(activeBean, beanWeightKg, {
                    notes: `${beanGramsNum} جم · ${grindDegree}`,
                  });
                }}
                confirmLabel={`إضافة ${beanGramsNum} جم (${formatCurrency(
                  computedBeanPrice,
                  currency,
                  dialect
                )})`}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
