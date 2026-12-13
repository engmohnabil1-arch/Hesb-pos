// Produce market panel split out of GeneralCommercialHub (phase 4 batch 3, step 6).
// JSX moved byte-identical. The five quick-scale states moved with it (used nowhere
// else). Spoilage list state stays in the parent hub (sync effects live there) and
// is passed in as props together with its setter and the three entry-field states.
import React, { useMemo, useState } from 'react';
import { Scale, Plus } from 'lucide-react';
import type { Product, QuickItemInput } from '../types';
import { roundMoney, roundQuantity } from '../utils/money';

export interface ProduceSpoilageRow {
  id: string;
  item: string;
  weightKg: number;
  reason: string;
  time: string;
}

export interface ProducePanelProps {
  isAdmin: boolean;
  products?: Product[];
  onAddQuickItemToCart: (item: QuickItemInput) => void;
  produceSpoilageList: ProduceSpoilageRow[];
  setProduceSpoilageList: React.Dispatch<React.SetStateAction<ProduceSpoilageRow[]>>;
  newSpoilageItem: string;
  setNewSpoilageItem: React.Dispatch<React.SetStateAction<string>>;
  newSpoilageKg: string;
  setNewSpoilageKg: React.Dispatch<React.SetStateAction<string>>;
  newSpoilageReason: string;
  setNewSpoilageReason: React.Dispatch<React.SetStateAction<string>>;
}

const FALLBACK_PRODUCE_PRESETS = [
  { name: 'طماطم بلدي صعيدي درجة أولى', price: 20, keywords: ['طماطم'] },
  { name: 'بطاطس تحمير رملية فاخرة', price: 25, keywords: ['بطاطس'] },
  { name: 'خيار صوب بلدي طازج', price: 22, keywords: ['خيار'] },
  { name: 'بصل أحمر وأبيض ناشف', price: 30, keywords: ['بصل'] },
  { name: 'فلفل ألوان أحمر وأصفر طازج', price: 50, keywords: ['فلفل'] },
  { name: 'كوسة وباذنجان عروس للمحشي', price: 45, keywords: ['محشي', 'كوسة'] },
  { name: 'مانجو عويس إسماعيلاوي فاخر', price: 85, keywords: ['مانجو'] },
  { name: 'موز بلدي طازج درجة أولى', price: 30, keywords: ['موز'] },
  { name: 'فراولة بلدي طازجة للمائدة', price: 40, keywords: ['فراولة'] },
  { name: 'تفاح سكري مستورد فاخر', price: 75, keywords: ['تفاح'] },
];

export const ProducePanel: React.FC<ProducePanelProps> = ({
  isAdmin,
  products = [],
  onAddQuickItemToCart,
  produceSpoilageList,
  setProduceSpoilageList,
  newSpoilageItem,
  setNewSpoilageItem,
  newSpoilageKg,
  setNewSpoilageKg,
  newSpoilageReason,
  setNewSpoilageReason,
}) => {
  const weightedCatalog = useMemo(
    () => products.filter((p) => p.trackStock !== false),
    [products]
  );

  const presetChoices = useMemo(() => {
    if (weightedCatalog.length > 0) {
      return weightedCatalog.map((prod) => ({
        productId: prod.id as string | undefined,
        name: prod.nameAr,
        price: prod.price,
      }));
    }
    return FALLBACK_PRODUCE_PRESETS.map((preset) => ({
      productId: undefined as string | undefined,
      name: preset.name,
      price: preset.price,
    }));
  }, [weightedCatalog]);

  const [selectedProductId, setSelectedProductId] = useState<string | undefined>(
    () => weightedCatalog[0]?.id
  );
  const [produceSelectedItem, setProduceSelectedItem] = useState(
    () => weightedCatalog[0]?.nameAr || 'طماطم بلدي صعيدي درجة أولى'
  );
  const [produceKiloPrice, setProduceKiloPrice] = useState<string>(() =>
    String(weightedCatalog[0]?.price ?? 20)
  );
  const [produceWeightGrams, setProduceWeightGrams] = useState<number>(1000);
  const [produceTargetAmount, setProduceTargetAmount] = useState<string>('');
  const [produceCuttingOption, setProduceCuttingOption] = useState<string>('بدون تجهيز (وزن صافي)');

  const matchedCatalogProduct = useMemo(() => {
    if (selectedProductId) {
      const exact = weightedCatalog.find((p) => p.id === selectedProductId);
      if (exact && exact.nameAr === produceSelectedItem) return exact;
    }
    const clean = produceSelectedItem.trim().toLowerCase();
    if (!clean) return undefined;
    return weightedCatalog.find((p) => {
      const target = `${p.nameAr} ${p.nameEg}`.toLowerCase();
      return target === clean || target.includes(clean);
    });
  }, [selectedProductId, produceSelectedItem, weightedCatalog]);

  return (
        <div className="md3-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <Scale className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                  حاسبة الميزان الرقمي السريع وبورصة أسعار الخضار والفاكهة
                </h4>
                <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  بيع بالوزن الحر أو بالمبلغ مباشرة مع خيارات التجهيز والتقطيع
                </p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              ميزان الكاشير السريع · يقبل الكسور والأوزان الدقيقة
            </span>
          </div>

          {/* Quick Produce Items Preset Buttons */}
          <div className="flex flex-wrap gap-1.5">
            {presetChoices.map((item) => {
              const active =
                (item.productId && selectedProductId === item.productId) ||
                produceSelectedItem === item.name;
              return (
                <button
                  key={item.productId || item.name}
                  type="button"
                  onClick={() => {
                    setSelectedProductId(item.productId);
                    setProduceSelectedItem(item.name);
                    setProduceKiloPrice(String(item.price));
                    setProduceTargetAmount('');
                  }}
                  className={`h-8 px-3 rounded-full text-[11px] font-bold transition-all cursor-pointer border whitespace-nowrap shrink-0 font-mono tabular-nums ${
                    active
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                  }`}
                >
                  {item.name} ({item.price} ج/ك)
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                الصنف الطازج (خضار / فاكهة)
              </label>
              <input
                type="text"
                value={produceSelectedItem}
                onChange={(e) => {
                  setSelectedProductId(undefined);
                  setProduceSelectedItem(e.target.value);
                }}
                className="w-full h-10 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                سعر الكيلو اليوم (ج.م)
              </label>
              <input
                type="number"
                value={produceKiloPrice}
                onChange={(e) => {
                  setProduceKiloPrice(e.target.value);
                  setProduceTargetAmount('');
                }}
                className="w-full h-10 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                الوزن بالجرام (1000 جرام = 1 كيلو)
              </label>
              <input
                type="number"
                step="50"
                value={produceWeightGrams}
                onChange={(e) => {
                  setProduceWeightGrams(Math.max(50, parseInt(e.target.value, 10) || 0));
                  setProduceTargetAmount('');
                }}
                className="w-full h-10 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                أو بيع بالمبلغ مباشرة («عايز بـ كام جنيه؟»)
              </label>
              <input
                type="number"
                placeholder="مثال: 25 جنيه..."
                value={produceTargetAmount}
                onChange={(e) => {
                  const val = e.target.value;
                  setProduceTargetAmount(val);
                  const money = parseFloat(val);
                  const kPrice = parseFloat(produceKiloPrice) || 1;
                  if (money > 0 && kPrice > 0) {
                    const calcGrams = Math.round((money / kPrice) * 1000);
                    setProduceWeightGrams(calcGrams);
                  }
                }}
                className="w-full h-10 px-3 rounded-2xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 text-xs font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Quick Weight Preset Buttons + Cleaning/Cutting Option */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] ml-1">أوزان سريعة:</span>
              {[
                { label: 'ربع كيلو (250 جم)', grams: 250 },
                { label: 'نصف كيلو (500 جم)', grams: 500 },
                { label: 'كيلو إلا ربع (750 جم)', grams: 750 },
                { label: '1 كيلو', grams: 1000 },
                { label: '1.5 كيلو', grams: 1500 },
                { label: '2 كيلو', grams: 2000 },
                { label: '3 كيلو', grams: 3000 },
                { label: '5 كيلو (شنطة توفير)', grams: 5000 },
              ].map((w) => (
                <button
                  key={w.grams}
                  type="button"
                  onClick={() => {
                    setProduceWeightGrams(w.grams);
                    setProduceTargetAmount('');
                  }}
                  className={`h-8 px-3 rounded-full text-[11px] font-bold transition-all cursor-pointer border whitespace-nowrap shrink-0 font-mono tabular-nums ${
                    produceWeightGrams === w.grams && !produceTargetAmount
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">تجهيز:</span>
              <select
                value={produceCuttingOption}
                onChange={(e) => setProduceCuttingOption(e.target.value)}
                className="h-9 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                <option value="بدون تجهيز (وزن صافي)">بدون تجهيز (وزن صافي)</option>
                <option value="تقوير وتنظيف للمحشي (+10 ج)">تقوير وتنظيف للمحشي (+10 ج)</option>
                <option value="تقطيع وتقشير جاهز للطبخ (+10 ج)">تقطيع وتقشير جاهز للطبخ (+10 ج)</option>
                <option value="تغليف أطباق فوم واسترتش (+5 ج)">تغليف أطباق فوم واسترتش (+5 ج)</option>
              </select>
            </div>
          </div>

          {/* Calculated Summary & Add to POS Button */}
          {(() => {
            const kPrice = parseFloat(produceKiloPrice) || 0;
            const extraPrep =
              produceCuttingOption.includes('+10')
                ? 10
                : produceCuttingOption.includes('+5')
                ? 5
                : 0;
            const basePrice = produceTargetAmount
              ? parseFloat(produceTargetAmount) || 0
              : Math.round(((produceWeightGrams / 1000) * kPrice) * 100) / 100;
            const finalPrice = Math.round((basePrice + extraPrep) * 100) / 100;
            const weightLabel =
              produceWeightGrams >= 1000
                ? `${(produceWeightGrams / 1000).toFixed(2).replace(/\.00$/, '')} كجم (${produceWeightGrams} جم)`
                : `${produceWeightGrams} جرام`;

            return (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--md-sys-color-surface-container-low)] p-3.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                  <span>
                    الوزن الصافي:{' '}
                    <strong className="text-[var(--md-sys-color-on-surface)]">{weightLabel}</strong>
                  </span>
                  <span aria-hidden="true" className="opacity-40">·</span>
                  <span>
                    سعر الكيلو: <strong className="text-[var(--md-sys-color-on-surface)]">{kPrice} ج.م</strong>
                  </span>
                  {extraPrep > 0 && (
                    <>
                      <span aria-hidden="true" className="opacity-40">·</span>
                      <span className="text-amber-700 dark:text-amber-300">
                        تجهيز (+{extraPrep} ج.م)
                      </span>
                    </>
                  )}
                  <span aria-hidden="true" className="opacity-40">·</span>
                  <span className="text-emerald-700 dark:text-emerald-400 text-sm font-extrabold">
                    الإجمالي: {finalPrice} ج.م
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const weightKg = roundQuantity(Math.max(0.05, produceWeightGrams / 1000));
                    onAddQuickItemToCart({
                      nameAr: `${produceSelectedItem} — ${weightLabel}${
                        extraPrep > 0 ? ` (${produceCuttingOption})` : ''
                      }`,
                      price: finalPrice,
                      unit: 'وزن',
                      notes: `وزن الميزان: ${weightLabel} × ${kPrice} ج/كجم | ${produceCuttingOption}`,
                      ...(matchedCatalogProduct
                        ? {
                            source: {
                              productId: matchedCatalogProduct.id,
                              quantity: weightKg,
                              unitPrice: roundMoney(finalPrice / weightKg),
                            },
                          }
                        : {}),
                    });
                  }}
                  className="h-10 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 font-mono tabular-nums"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة الصنف بالوزن ({finalPrice} ج.م)</span>
                </button>
              </div>
            );
          })()}

          {/* Admin Spoilage & Tare Quick Tracker */}
          {isAdmin && (
            <div className="pt-3.5 border-t border-[var(--md-sys-color-outline-variant)] flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                <span className="font-extrabold text-[var(--md-sys-color-on-surface)]">
                  سجل فرز الهالك والتوالف اليومي:
                </span>
                {produceSpoilageList.map((sp) => (
                  <span key={sp.id} className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    {sp.item} ({sp.weightKg} كجم · {sp.reason})
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={newSpoilageItem}
                  onChange={(e) => setNewSpoilageItem(e.target.value)}
                  placeholder="الصنف..."
                  className="w-28 h-9 px-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <input
                  type="number"
                  value={newSpoilageKg}
                  onChange={(e) => setNewSpoilageKg(e.target.value)}
                  placeholder="كجم"
                  className="w-16 h-9 px-2 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-extrabold text-center text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <input
                  type="text"
                  value={newSpoilageReason}
                  onChange={(e) => setNewSpoilageReason(e.target.value)}
                  placeholder="السبب (فرز تاني / تالف)"
                  className="w-36 h-9 px-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const kg = parseFloat(newSpoilageKg) || 0;
                    if (!newSpoilageItem.trim() || kg <= 0) return;
                    setProduceSpoilageList((prev) => [
                      ...prev,
                      {
                        id: `sp-${Date.now()}`,
                        item: newSpoilageItem.trim(),
                        weightKg: kg,
                        reason: newSpoilageReason.trim() || 'فرز يومي',
                        time: new Date().toLocaleTimeString('ar-EG', {
                          hour: '2-digit',
                          minute: '2-digit',
                        }),
                      },
                    ]);
                  }}
                  className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-[11px] cursor-pointer whitespace-nowrap shrink-0 transition-all"
                >
                  + تسجيل فرز/هالك
                </button>
              </div>
            </div>
          )}
        </div>
  );
};
