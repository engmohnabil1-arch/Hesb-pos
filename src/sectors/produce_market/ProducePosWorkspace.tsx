import React, { useEffect, useMemo, useState } from 'react';
import { Package, Scale, Trash2 } from 'lucide-react';
import type { Currency, Dialect, Product, UserRole } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../../components/pos/screens/ProductTileGrid';
import { TouchNumpad } from '../../components/pos/TouchNumpad';
import { ProducePanel, type ProduceSpoilageRow } from '../../components/ProducePanel';
import {
  readSectorScopedHubState,
  writeSectorScopedHubState,
} from '../../utils/sectorHubSync';

const PRODUCE_SPOILAGE_STORAGE_KEY = 'hisba_produce_spoilage_v1';

export interface ProducePosWorkspaceProps {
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
  onAddQuickItemToCart: (params: {
    nameAr: string;
    price: number;
    unit?: string;
    notes?: string;
  }) => void;
  isOutOfStock: (product: Product) => boolean;
  userRole: UserRole;
  salonGenderMode: 'men_barber' | 'women_salon';
}

type ProduceTab = 'quick_scale' | 'precision_scale' | 'spoilage_crates';

const TAP_WEIGHT_MODES = [
  { label: 'كيلو (1.0)', kg: 1 },
  { label: 'ربع (0.25)', kg: 0.25 },
  { label: 'نص (0.5)', kg: 0.5 },
  { label: '2 كيلو', kg: 2 },
  { label: '5 كيلو', kg: 5 },
];

export const ProducePosWorkspace: React.FC<ProducePosWorkspaceProps> = ({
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
  onAddQuickItemToCart,
  isOutOfStock,
  userRole,
  salonGenderMode,
}) => {
  const isAdmin = userRole !== 'cashier';
  const [activeTab, setActiveTab] = useState<ProduceTab>('quick_scale');
  const [tapWeightKg, setTapWeightKg] = useState<number>(1);
  const [prepOption, setPrepOption] = useState<string>('وزن صافي');

  const weightedProduce = useMemo(
    () =>
      products.filter(
        (p) => p.unit.includes('كيلو') || p.unit.includes('وزن') || p.category !== 'gear'
      ),
    [products]
  );

  const [selectedProduceId, setSelectedProduceId] = useState<string>(
    () => weightedProduce[0]?.id || products[0]?.id || ''
  );
  const activeProduce =
    weightedProduce.find((p) => p.id === selectedProduceId) ||
    weightedProduce[0] ||
    products[0];

  const [gramsInput, setGramsInput] = useState<string>('1000');
  const [targetMoneyInput, setTargetMoneyInput] = useState<string>('');

  const [produceSpoilageList, setProduceSpoilageList] = useState<ProduceSpoilageRow[]>(() =>
    readSectorScopedHubState<ProduceSpoilageRow[]>(
      PRODUCE_SPOILAGE_STORAGE_KEY,
      'produce_market',
      [],
      salonGenderMode
    )
  );
  const [newSpoilageItem, setNewSpoilageItem] = useState('طماطم بلدي — فرز تالف نهاية اليوم');
  const [newSpoilageKg, setNewSpoilageKg] = useState('4.5');
  const [newSpoilageReason, setNewSpoilageReason] = useState('تالف رطوبة / رص أقفاص');

  useEffect(() => {
    writeSectorScopedHubState(
      PRODUCE_SPOILAGE_STORAGE_KEY,
      'produce_market',
      produceSpoilageList,
      salonGenderMode
    );
  }, [produceSpoilageList, salonGenderMode]);

  const gramsNum = Math.max(0, Number(gramsInput) || 0);
  const targetMoneyNum = Math.max(0, Number(targetMoneyInput) || 0);
  const effectiveWeightKg =
    targetMoneyNum > 0 && activeProduce && activeProduce.price > 0
      ? Math.round((targetMoneyNum / activeProduce.price) * 1000) / 1000
      : Math.round((gramsNum / 1000) * 1000) / 1000;
  const computedPrice =
    activeProduce && effectiveWeightKg > 0
      ? Math.max(1, Math.round(activeProduce.price * effectiveWeightKg * 100) / 100)
      : 0;

  const handleTapTile = (prod: Product) => {
    const isByWeight = prod.unit.includes('كيلو') || prod.unit.includes('وزن');
    const qty = isByWeight ? tapWeightKg : 1;
    const notes = isByWeight
      ? `${qty} كجم${prepOption !== 'وزن صافي' ? ` · ${prepOption}` : ''}`
      : undefined;
    onAddProductWithOptions(prod, qty, notes ? { notes } : undefined);
  };

  const tabBtnClass = (tab: ProduceTab) =>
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
            onClick={() => setActiveTab('quick_scale')}
            className={tabBtnClass('quick_scale')}
          >
            <Package className="h-4 w-4 shrink-0" />
            <span>الأصناف وأوزان اللمس</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('precision_scale')}
            className={tabBtnClass('precision_scale')}
          >
            <Scale className="h-4 w-4 shrink-0" />
            <span>الميزان بالجرام والمبلغ</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('spoilage_crates')}
            className={tabBtnClass('spoilage_crates')}
          >
            <Trash2 className="h-4 w-4 shrink-0" />
            <span>تالف الأقفاص وبورصة الأسعار</span>
          </button>
        </div>
      </div>

      {activeTab === 'quick_scale' && (
        <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
          <div className="shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] ms-1">
                وزن الضغطة السريعة:
              </span>
              {TAP_WEIGHT_MODES.map((m) => (
                <button
                  key={m.kg}
                  type="button"
                  onClick={() => setTapWeightKg(m.kg)}
                  className={`pos-touch-target-sm h-9 px-3 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors ${
                    tapWeightKg === m.kg
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <select
              value={prepOption}
              onChange={(e) => setPrepOption(e.target.value)}
              aria-label="حالة التجهيز"
              className="pos-touch-target-sm h-9 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-2.5 text-xs font-bold text-[var(--md-sys-color-on-surface)]"
            >
              <option value="وزن صافي">وزن صافي</option>
              <option value="غسيل وتنظيف">غسيل وتنظيف</option>
              <option value="تقوير وتجهيز">تقوير وتجهيز</option>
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
            onActivateProduct={handleTapTile}
            isOutOfStock={isOutOfStock}
          />
        </div>
      )}

      {activeTab === 'precision_scale' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pe-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-4 space-y-3">
              <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                1. اختر الصنف أو أدخل مبلغاً لتحويله إلى وزن
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {weightedProduce.map((prod) => {
                  const selected = activeProduce?.id === prod.id;
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => setSelectedProduceId(prod.id)}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--md-sys-color-outline-variant)]">
                <div>
                  <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                    أو بيع بمبلغ محدد (اختياري — يحول إلى وزن):
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={targetMoneyInput}
                    onChange={(e) => setTargetMoneyInput(e.target.value)}
                    placeholder="مثال: 50 جنيهاً…"
                    className="pos-touch-target-sm w-full h-10 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3 text-center font-mono tabular-nums text-sm font-extrabold text-[var(--md-sys-color-on-surface)]"
                  />
                </div>
                <div className="rounded-xl bg-[var(--md-sys-color-primary-container)]/50 border border-[var(--md-sys-color-primary)]/30 p-3 flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    الوزن: <span className="font-mono font-black">{effectiveWeightKg} كجم</span>
                  </span>
                  <span className="font-mono tabular-nums text-base font-black text-[var(--md-sys-color-primary)]">
                    {formatCurrency(computedPrice, currency, dialect)}
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <TouchNumpad
                title="2. الوزن على الميزان بالجرام"
                unitLabel="جرام"
                allowDecimal={false}
                value={gramsInput}
                onChange={(v) => {
                  setTargetMoneyInput('');
                  setGramsInput(v);
                }}
                presets={[
                  { label: '250 جم', value: '250' },
                  { label: '500 جم', value: '500' },
                  { label: '1000 جم (1 ك)', value: '1000' },
                  { label: '1500 جم', value: '1500' },
                  { label: '2000 جم (2 ك)', value: '2000' },
                  { label: '3000 جم (3 ك)', value: '3000' },
                ]}
                onConfirm={() => {
                  if (!activeProduce || effectiveWeightKg <= 0) return;
                  onAddProductWithOptions(activeProduce, effectiveWeightKg, {
                    notes: `${Math.round(effectiveWeightKg * 1000)} جم`,
                  });
                }}
                confirmLabel={`إضافة ${effectiveWeightKg} كجم (${formatCurrency(
                  computedPrice,
                  currency,
                  dialect
                )})`}
              />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'spoilage_crates' && (
        <div className="flex-1 min-h-0 overflow-y-auto pe-1">
          <ProducePanel
            isAdmin={isAdmin}
            onAddQuickItemToCart={onAddQuickItemToCart}
            produceSpoilageList={produceSpoilageList}
            setProduceSpoilageList={setProduceSpoilageList}
            newSpoilageItem={newSpoilageItem}
            setNewSpoilageItem={setNewSpoilageItem}
            newSpoilageKg={newSpoilageKg}
            setNewSpoilageKg={setNewSpoilageKg}
            newSpoilageReason={newSpoilageReason}
            setNewSpoilageReason={setNewSpoilageReason}
          />
        </div>
      )}
    </div>
  );
};
