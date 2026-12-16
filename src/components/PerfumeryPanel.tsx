import React, { useState } from 'react';
import {
  FlaskConical,
  Users,
  Search,
  Printer,
  X,
  Plus,
  MessageCircle,
} from 'lucide-react';
import {
  printHtmlDocumentViaIframe,
  wrapThermalDocumentHtml,
} from '../utils/directPrinter';
import {
  ModalShell,
  StatusIndicator,
  EmptyStateView,
} from './ui/SaasPrimitives';
import type {
  BusinessActivityMode,
  CustomPerfumeFormula,
  Product,
  QuickItemInput,
} from '../types';
import { roundMoney, roundQuantity } from '../utils/money';
import {
  getSectorScopedHubStorageKey,
  readEncryptedOrPlainHubState,
  readSectorScopedHubState,
  writeSectorScopedHubState,
} from '../utils/sectorHubSync';
import { isDemoTransactionsClearedFor, isResetInProgress } from '../services/resetService';
import { INITIAL_PERFUME_OIL_DRUMS, getRelativeDateIso } from './sectorHubSeedData';
import type { PerfumeRawOilDrum } from './sectorHubSeedData';

const PERFUME_FORMULAS_STORAGE_KEY = 'hisba_perfume_formulas_v1';
const PERFUME_OIL_DRUMS_STORAGE_KEY = 'hisba_perfume_oil_drums_v1';

interface PerfumeryPanelProps {
  storeName: string;
  products?: Product[];
  businessType: BusinessActivityMode;
  salonGenderMode?: string;
  canViewCustomerDatabase: boolean;
  isCashier: boolean;
  deductionToast: string | null;
  setDeductionToast: React.Dispatch<React.SetStateAction<string | null>>;
  onAddQuickItemToCart: (item: QuickItemInput) => void;
}

export const PerfumeryPanel: React.FC<PerfumeryPanelProps> = ({
  storeName,
  products = [],
  businessType,
  salonGenderMode,
  canViewCustomerDatabase,
  isCashier,
  deductionToast,
  setDeductionToast,
  onAddQuickItemToCart,
}) => {
  const resolveCatalogOilSource = (oilGrams: number, totalPrice: number) => {
    const oilProduct =
      products.find((p) => p.sku === 'PRF-OIL-GRAM') ||
      products.find(
        (p) =>
          p.trackStock !== false &&
          (p.unit.includes('جرام زيت') || p.unit.includes('10 جرام') || p.nameAr.includes('زيت عطري'))
      );
    if (!oilProduct || oilGrams <= 0) return undefined;
    const divisor = oilProduct.unit.includes('10') ? 10 : 1;
    const stockQty = roundQuantity(Math.max(0.1, oilGrams / divisor));
    return {
      productId: oilProduct.id,
      quantity: stockQty,
      unitPrice: roundMoney(totalPrice / stockQty),
    };
  };

  const loadScopedOilDrums = (
    targetBusinessType: BusinessActivityMode,
    targetSalonGender?: string
  ): PerfumeRawOilDrum[] => {
    const saved = readSectorScopedHubState<PerfumeRawOilDrum[] | null>(
      PERFUME_OIL_DRUMS_STORAGE_KEY,
      targetBusinessType,
      null,
      targetSalonGender
    );
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(targetBusinessType, targetSalonGender)) return [];
    return INITIAL_PERFUME_OIL_DRUMS;
  };

  // Perfumery & Custom Fragrance Mixing Lab States
  const [oilDrums, setOilDrums] = useState<PerfumeRawOilDrum[]>(() =>
    loadScopedOilDrums(businessType, salonGenderMode)
  );

  const saveOilDrums = (next: PerfumeRawOilDrum[]) => {
    setOilDrums(next);
    if (isResetInProgress()) return;
    writeSectorScopedHubState(
      PERFUME_OIL_DRUMS_STORAGE_KEY,
      businessType,
      next,
      salonGenderMode
    );
  };

  const [scentFamilyFilter, setScentFamilyFilter] = useState<string>('all');
  const [isMixTwoOils, setIsMixTwoOils] = useState<boolean>(false);
  const [primaryOilName, setPrimaryOilName] = useState('ديور سوفاج إكسترا (Sauvage Elixir)');
  const [secondaryOilName, setSecondaryOilName] = useState('بكرات روج 540 (Baccarat Rouge 540)');
  const [primaryOilRatioPct, setPrimaryOilRatioPct] = useState<number>(60); // 60% Primary / 40% Secondary
  const [bottleSizeMl, setBottleSizeMl] = useState<number>(50);
  const [bottlePackagingTier, setBottlePackagingTier] = useState<
    'refill_customer' | 'standard_spray' | 'crystal_gold' | 'vip_gift_box'
  >('standard_spray');
  const [concentrationPct, setConcentrationPct] = useState<number>(35);
  const [oilGramPrice, setOilGramPrice] = useState<string>('12');
  const [secondaryOilGramPrice, setSecondaryOilGramPrice] = useState<string>('15');
  const [manualPrimaryGrams, setManualPrimaryGrams] = useState<number | null>(null);
  const [manualSecondaryGrams, setManualSecondaryGrams] = useState<number | null>(null);
  const [emptyBottlePrice, setEmptyBottlePrice] = useState<number>(30);
  const [macerationHours] = useState<number>(48);
  const [perfumeCustName, setPerfumeCustName] = useState('');
  const [perfumeCustPhone, setPerfumeCustPhone] = useState('');
  const [formulaSearch, setFormulaSearch] = useState('');
  const [isOilDrumModalOpen, setIsOilDrumModalOpen] = useState(false);
  const [isCustomerArchiveModalOpen, setIsCustomerArchiveModalOpen] = useState(false);

  const loadScopedPerfumeFormulas = (
    targetBusinessType: BusinessActivityMode,
    targetSalonGender?: string
  ): CustomPerfumeFormula[] => {
    const saved = readSectorScopedHubState<CustomPerfumeFormula[] | null>(
      PERFUME_FORMULAS_STORAGE_KEY,
      targetBusinessType,
      null,
      targetSalonGender
    );
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(targetBusinessType, targetSalonGender)) return [];
    return [
      {
        id: 'prf-1',
        formulaCode: 'PRF-101',
        customerName: 'أ/ طارق المنشاوي',
        customerPhone: '01002233445',
        primaryOilName: 'ديور سوفاج إكسترا (Sauvage Elixir)',
        secondaryOilName: 'بلو دي شانيل (Bleu de Chanel)',
        bottleSizeMl: 50,
        concentrationPct: 35,
        oilGrams: 18,
        fixativeDrops: 5,
        pricePaid: 265,
        createdAt: getRelativeDateIso(-12),
      },
      {
        id: 'prf-2',
        formulaCode: 'PRF-102',
        customerName: 'أ/ نرمين سامي',
        customerPhone: '01115566778',
        primaryOilName: 'بكرات روج 540 (Baccarat Rouge)',
        secondaryOilName: 'فانيليا مدغشقر ومسك أبيض',
        bottleSizeMl: 50,
        concentrationPct: 45,
        oilGrams: 22,
        fixativeDrops: 6,
        pricePaid: 325,
        createdAt: getRelativeDateIso(-5),
      },
    ];
  };

  const [savedFormulas, setSavedFormulas] = useState<CustomPerfumeFormula[]>(() =>
    loadScopedPerfumeFormulas(businessType, salonGenderMode)
  );

  const savePerfumeFormulas = (next: CustomPerfumeFormula[]) => {
    setSavedFormulas(next);
    if (isResetInProgress()) return;
    writeSectorScopedHubState(
      PERFUME_FORMULAS_STORAGE_KEY,
      businessType,
      next,
      salonGenderMode
    );
  };

  // Print 50mm x 30mm Custom Perfume Bottle Sticker
  const handlePrintPerfumeSticker = (formula: {
    formulaCode: string;
    primaryOilName: string;
    secondaryOilName?: string;
    bottleSizeMl: number;
    concentrationPct: number;
    oilGrams: number;
    customerName?: string;
  }) => {
    const esc = (raw: string) =>
      String(raw || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const blendLabel =
      formula.secondaryOilName && !formula.secondaryOilName.includes('بدون')
        ? `${formula.primaryOilName} × ${formula.secondaryOilName}`
        : formula.primaryOilName;

    const stickerBody = [
      `<div class="receipt-page" style="border: 1.5px solid #000; border-radius: 4px; text-align: center;">`,
      `  <div class="sub-bold">${esc(storeName || 'دار العود والعطور الملكية')}</div>`,
      `  <div class="title" style="font-size: 11px; margin: 2px 0;">${esc(blendLabel)}</div>`,
      `  <div class="sub" dir="ltr">${formula.bottleSizeMl}ml · Extrait ${formula.concentrationPct}% (${formula.oilGrams}g Oil)</div>`,
      `  <div class="sub-bold">كود: ${esc(formula.formulaCode)}${formula.customerName ? ` · ${esc(formula.customerName)}` : ''}</div>`,
      `</div>`,
    ].join('\n');

    const html = wrapThermalDocumentHtml(
      stickerBody,
      `استيكر زجاجة عطر - ${formula.formulaCode}`,
      '50mm 30mm'
    );
    printHtmlDocumentViaIframe(html);
    setDeductionToast(
      `تم إرسال استيكر الزجاجة (${formula.formulaCode} · ${formula.bottleSizeMl}ml · ${formula.concentrationPct}%) للطباعة`
    );
    setTimeout(() => setDeductionToast(null), 4000);
  };

  const renderPerfumery = () => {
  const defaultTotalOilGrams =
    bottleSizeMl === 12 || bottleSizeMl === 6 || bottleSizeMl === 3
      ? bottleSizeMl
      : Math.round((bottleSizeMl * concentrationPct) / 100);

  const defaultPrimaryGrams = isMixTwoOils
    ? Math.round((defaultTotalOilGrams * primaryOilRatioPct) / 100)
    : defaultTotalOilGrams;
  const defaultSecondaryGrams = isMixTwoOils
    ? Math.max(1, defaultTotalOilGrams - defaultPrimaryGrams)
    : 0;

  const primaryGrams =
    manualPrimaryGrams !== null ? manualPrimaryGrams : defaultPrimaryGrams;
  const secondaryGrams = isMixTwoOils
    ? manualSecondaryGrams !== null
      ? manualSecondaryGrams
      : defaultSecondaryGrams
    : 0;
  const computedOilGrams = primaryGrams + secondaryGrams;

  const alcoholMl =
    bottleSizeMl <= 12 ? 0 : Math.max(0, bottleSizeMl - computedOilGrams);
  const fixativeDrops =
    bottleSizeMl <= 12 ? 0 : bottleSizeMl >= 100 ? 8 : bottleSizeMl >= 50 ? 5 : 3;

  const primaryRate = parseFloat(oilGramPrice) || 12;
  const secondaryRate = parseFloat(secondaryOilGramPrice) || 15;

  const primaryOilCost = Math.round(primaryGrams * primaryRate);
  const secondaryOilCost = isMixTwoOils
    ? Math.round(secondaryGrams * secondaryRate)
    : 0;

  const effectiveBottleCost =
    bottlePackagingTier === 'refill_customer' ? 0 : emptyBottlePrice;

  const totalBottlePrice =
    primaryOilCost + secondaryOilCost + effectiveBottleCost;

  const fullBlendTitle = isMixTwoOils
    ? `ميكس (${primaryOilName} ${primaryGrams}g + ${secondaryOilName} ${secondaryGrams}g)`
    : `${primaryOilName} (${primaryGrams}g)`;

  const filteredOilsForSelect =
    scentFamilyFilter === 'all'
      ? oilDrums
      : oilDrums.filter(
          (o) =>
            o.family === scentFamilyFilter || o.season === scentFamilyFilter
        );

  const filteredFormulas = savedFormulas.filter((f) => {
    const q = formulaSearch.trim().toLowerCase();
    if (!q) return canViewCustomerDatabase;
    if (!canViewCustomerDatabase && q.length < 4) return false;
    return (
      f.customerName.toLowerCase().includes(q) ||
      f.customerPhone.includes(q) ||
      f.primaryOilName.toLowerCase().includes(q) ||
      f.formulaCode.toLowerCase().includes(q)
    );
  });

  const applyPackagingPreset = (
    tier: 'refill_customer' | 'standard_spray' | 'crystal_gold' | 'vip_gift_box',
    sizeMl: number
  ) => {
    setBottlePackagingTier(tier);
    if (tier === 'refill_customer') {
      setEmptyBottlePrice(0);
    } else if (tier === 'standard_spray') {
      setEmptyBottlePrice(sizeMl >= 100 ? 45 : sizeMl >= 50 ? 30 : 20);
    } else if (tier === 'crystal_gold') {
      setEmptyBottlePrice(sizeMl >= 100 ? 85 : sizeMl >= 50 ? 60 : 40);
    } else if (tier === 'vip_gift_box') {
      setEmptyBottlePrice(sizeMl >= 100 ? 140 : sizeMl >= 50 ? 95 : 70);
    }
  };

  return (
    <div className="md3-card p-4 sm:p-5 space-y-4">
      {/* Top Bar: Clean Mode Switcher (Single Perfume vs 2-Perfume Mix) + Quick Modals */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[var(--md-sys-color-outline-variant)]">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="h-9 w-9 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
            <FlaskConical className="h-4 w-4" />
          </div>
          <span className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
            تركيب زجاجة عطر فورية
          </span>

          {/* Single vs 2-Perfume Mix Toggle */}
          <div className="md3-segmented">
            <button
              type="button"
              onClick={() => {
                setIsMixTwoOils(false);
                setManualPrimaryGrams(null);
                setManualSecondaryGrams(null);
              }}
              data-active={!isMixTwoOils ? 'true' : 'false'}
              className="whitespace-nowrap shrink-0 cursor-pointer"
            >
              عطر منفرد (صنف واحد)
            </button>
            <button
              type="button"
              onClick={() => {
                setIsMixTwoOils(true);
                setManualPrimaryGrams(null);
                setManualSecondaryGrams(null);
                const foundSec = oilDrums.find((d) => d.oilName === secondaryOilName);
                if (foundSec) {
                  setSecondaryOilGramPrice(String(foundSec.gramSellPrice));
                }
              }}
              data-active={isMixTwoOils ? 'true' : 'false'}
              className="whitespace-nowrap shrink-0 cursor-pointer"
            >
              ميكس عطرين (حساب كل صنف بسعره)
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setIsCustomerArchiveModalOpen(true)}
            className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Users className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
            <span className="font-mono tabular-nums">
              {canViewCustomerDatabase
                ? `تركيبات العملاء (${savedFormulas.length})`
                : 'استرجاع تركيبة عميل'}
            </span>
          </button>

          {/* Raw Oil Drums Inventory & Cost Pricing is STRICTLY for Admin/Management */}
          {!isCashier && (
            <button
              type="button"
              onClick={() => setIsOilDrumModalOpen(true)}
              className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <FlaskConical className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
              <span className="font-mono tabular-nums">
                جرد وتسعير الزيوت الخام ({oilDrums.length})
              </span>
            </button>
          )}
        </div>
      </div>

      {deductionToast && (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-3.5 py-2.5 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-2">
          <span>{deductionToast}</span>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={() => setDeductionToast(null)}
            className="p-1.5 rounded-full text-emerald-700 dark:text-emerald-300 hover:text-emerald-950 dark:hover:text-emerald-100 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Row 1: Bottle Size + Concentration + Bottle Type */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
            حجم الزجاجة / التولة:
          </label>
          <select
            value={bottleSizeMl}
            onChange={(e) => {
              const sz = parseInt(e.target.value, 10);
              setBottleSizeMl(sz);
              setManualPrimaryGrams(null);
              setManualSecondaryGrams(null);
              applyPackagingPreset(bottlePackagingTier, sz);
            }}
            className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
          >
            <option value={30}>زجاجة 30 مل</option>
            <option value={50}>زجاجة 50 مل</option>
            <option value={100}>زجاجة 100 مل</option>
            <option value={12}>تولة 12 جرام (زيت صافي)</option>
            <option value={6}>نصف تولة 6 جرام</option>
            <option value={3}>ربع تولة 3 جرام</option>
          </select>
        </div>

        <div className="sm:col-span-3">
          <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
            درجة التركيز:
          </label>
          <select
            value={concentrationPct}
            onChange={(e) => {
              setConcentrationPct(parseInt(e.target.value, 10));
              setManualPrimaryGrams(null);
              setManualSecondaryGrams(null);
            }}
            disabled={bottleSizeMl <= 12}
            className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] disabled:opacity-60 focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
          >
            <option value={20}>تركيز 20% خفيف</option>
            <option value={30}>تركيز 30% قياسي</option>
            <option value={35}>تركيز 35% إكسترا ثابت</option>
            <option value={45}>تركيز 45% ملكي ثقيل</option>
          </select>
        </div>

        <div className="sm:col-span-4">
          <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
            نوع الزجاجة:
          </label>
          <div className="md3-segmented w-full h-10">
            {[
              { id: 'refill_customer' as const, label: 'إعادة ملء' },
              { id: 'standard_spray' as const, label: 'عادية' },
              { id: 'crystal_gold' as const, label: 'كريستال' },
              { id: 'vip_gift_box' as const, label: 'هدايا VIP' },
            ].map((pkg) => (
              <button
                key={pkg.id}
                type="button"
                onClick={() => applyPackagingPreset(pkg.id, bottleSizeMl)}
                data-active={bottlePackagingTier === pkg.id ? 'true' : 'false'}
                className="flex-1 text-[11px] text-center whitespace-nowrap cursor-pointer"
              >
                {pkg.label}
              </button>
            ))}
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
            سعر الزجاجة (ج.م):
          </label>
          <input
            type="number"
            min="0"
            disabled={bottlePackagingTier === 'refill_customer' || isCashier}
            value={effectiveBottleCost}
            onChange={(e) => setEmptyBottlePrice(parseFloat(e.target.value) || 0)}
            title={isCashier ? 'السعر محدد من الإدارة' : 'تعديل سعر الزجاجة'}
            className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] disabled:opacity-75 focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
          />
        </div>
      </div>

      {/* Row 2: Perfume Oil Selection & Independent Gram Pricing */}
      {!isMixTwoOils ? (
        /* SINGLE PERFUME MODE */
        <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-6">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                اختر الزيت العطري:
              </label>
              <div className="flex items-center gap-1">
                {['all', 'رجالي', 'حريمي', 'شرقي وعود'].map((fam) => (
                  <button
                    key={fam}
                    type="button"
                    onClick={() => setScentFamilyFilter(fam)}
                    className={`h-6 px-2.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      scentFamilyFilter === fam
                        ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                        : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                    }`}
                  >
                    {fam === 'all' ? 'الكل' : fam}
                  </button>
                ))}
              </div>
            </div>
            <select
              value={primaryOilName}
              onChange={(e) => {
                const val = e.target.value;
                setPrimaryOilName(val);
                const found = oilDrums.find((d) => d.oilName === val);
                if (found) setOilGramPrice(String(found.gramSellPrice));
              }}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            >
              {filteredOilsForSelect.map((o) => (
                <option key={o.id} value={o.oilName}>
                  {o.oilName} — ({o.gramSellPrice} ج/جرام
                  {!isCashier ? ` · متبقي ${o.remainingGrams}g` : ''})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
              وزن الزيت (جرام):
            </label>
            <input
              type="number"
              min="1"
              value={primaryGrams}
              onChange={(e) =>
                setManualPrimaryGrams(Math.max(1, parseInt(e.target.value, 10) || 1))
              }
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
              سعر الجرام (ج.م):
            </label>
            <input
              type="number"
              min="1"
              disabled={isCashier}
              value={oilGramPrice}
              onChange={(e) => setOilGramPrice(e.target.value)}
              title={isCashier ? 'سعر الجرام محدد من الإدارة' : 'تعديل سعر الجرام'}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] disabled:bg-[var(--md-sys-color-surface-container)] disabled:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="sm:col-span-2">
            <div className="h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 flex flex-col items-center justify-center">
              <div className="text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)]">حساب الزيت</div>
              <div className="font-mono tabular-nums text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                {primaryOilCost} ج.م
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* TWO-PERFUME MIX MODE (Independent Grams & Price per Gram for Oil 1 and Oil 2!) */
        <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3.5 space-y-3">
          {/* Quick Ratio Split Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--md-sys-color-outline-variant)]">
            <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] font-mono tabular-nums">
              تقسيم جرامات الميكس (إجمالي {computedOilGrams} جرام زيت)
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { pct: 50, label: '50% / 50% بالتساوي' },
                { pct: 60, label: '60% أول / 40% ثاني' },
                { pct: 70, label: '70% أول / 30% ثاني' },
                { pct: 80, label: '80% أول / 20% ثاني' },
              ].map((r) => (
                <button
                  key={r.pct}
                  type="button"
                  onClick={() => {
                    setPrimaryOilRatioPct(r.pct);
                    setManualPrimaryGrams(null);
                    setManualSecondaryGrams(null);
                  }}
                  className={`h-8 px-3 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    primaryOilRatioPct === r.pct &&
                    manualPrimaryGrams === null &&
                    manualSecondaryGrams === null
                      ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                      : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Two Side-by-Side Perfume Panels */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Panel 1: First Perfume */}
            <div className="md3-card p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                  01. العطر الأول (الأساسي)
                </span>
                <span className="font-mono tabular-nums text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                  {primaryGrams}g × {primaryRate} ج = {primaryOilCost} ج.م
                </span>
              </div>

              <select
                value={primaryOilName}
                onChange={(e) => {
                  const val = e.target.value;
                  setPrimaryOilName(val);
                  const found = oilDrums.find((d) => d.oilName === val);
                  if (found) setOilGramPrice(String(found.gramSellPrice));
                }}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                {oilDrums.map((o) => (
                  <option key={o.id} value={o.oilName}>
                    {o.oilName} ({o.gramSellPrice} ج/جرام)
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                    جرامات العطر الأول:
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={primaryGrams}
                    onChange={(e) =>
                      setManualPrimaryGrams(
                        Math.max(1, parseInt(e.target.value, 10) || 1)
                      )
                    }
                    className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                    سعر جرام العطر الأول (ج.م):
                  </label>
                  <input
                    type="number"
                    min="1"
                    disabled={isCashier}
                    value={oilGramPrice}
                    onChange={(e) => setOilGramPrice(e.target.value)}
                    title={isCashier ? 'سعر الجرام محدد من الإدارة' : 'تعديل سعر الجرام'}
                    className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] disabled:bg-[var(--md-sys-color-surface-container)] disabled:text-[var(--md-sys-color-on-surface-variant)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>
              </div>
            </div>

            {/* Panel 2: Second Perfume */}
            <div className="md3-card p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                  02. العطر الثاني (المضاف للميكس)
                </span>
                <span className="font-mono tabular-nums text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                  {secondaryGrams}g × {secondaryRate} ج = {secondaryOilCost} ج.م
                </span>
              </div>

              <select
                value={secondaryOilName}
                onChange={(e) => {
                  const val = e.target.value;
                  setSecondaryOilName(val);
                  const found = oilDrums.find((d) => d.oilName === val);
                  if (found) setSecondaryOilGramPrice(String(found.gramSellPrice));
                }}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                {oilDrums.map((o) => (
                  <option key={o.id} value={o.oilName}>
                    {o.oilName} ({o.gramSellPrice} ج/جرام)
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                    جرامات العطر الثاني:
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={secondaryGrams}
                    onChange={(e) =>
                      setManualSecondaryGrams(
                        Math.max(1, parseInt(e.target.value, 10) || 1)
                      )
                    }
                    className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                    سعر جرام العطر الثاني (ج.م):
                  </label>
                  <input
                    type="number"
                    min="1"
                    disabled={isCashier}
                    value={secondaryOilGramPrice}
                    onChange={(e) => setSecondaryOilGramPrice(e.target.value)}
                    title={isCashier ? 'سعر الجرام محدد من الإدارة' : 'تعديل سعر الجرام'}
                    className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] disabled:bg-[var(--md-sys-color-surface-container)] disabled:text-[var(--md-sys-color-on-surface-variant)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Row 3: Optional Customer Name/Phone + Summary + Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
        {/* Recipe & Price Summary */}
        <div className="flex items-center gap-3 flex-wrap text-xs">
          <div className="h-10 px-4 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] font-bold flex items-center gap-2.5">
            <span>إجمالي الزجاجة</span>
            <span className="font-mono tabular-nums text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
              {totalBottlePrice} ج.م
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
            {isMixTwoOils ? (
              <span>
                عطر 1 ({primaryOilCost}ج) + عطر 2 ({secondaryOilCost}ج) + زجاجة ({effectiveBottleCost}ج)
              </span>
            ) : (
              <span>
                زيت {primaryGrams}g ({primaryOilCost}ج) + زجاجة ({effectiveBottleCost}ج)
              </span>
            )}
            {bottleSizeMl > 12 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  كحول {alcoholMl}ml · مثبت {fixativeDrops} نقط
                </span>
              </>
            )}
          </div>
        </div>

        {/* Optional Customer Save Inputs + Add to Cart */}
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="text"
            value={perfumeCustName}
            onChange={(e) => setPerfumeCustName(e.target.value)}
            placeholder="اسم العميل (اختياري)"
            className="w-36 h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
          />
          <input
            type="tel"
            dir="ltr"
            value={perfumeCustPhone}
            onChange={(e) => setPerfumeCustPhone(e.target.value)}
            placeholder="موبايل العميل"
            className="w-32 h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-center font-mono tabular-nums text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
          />

          <button
            type="button"
            onClick={() =>
              handlePrintPerfumeSticker({
                formulaCode: `PRF-${Math.floor(100 + Math.random() * 899)}`,
                primaryOilName,
                secondaryOilName: isMixTwoOils ? secondaryOilName : undefined,
                bottleSizeMl,
                concentrationPct,
                oilGrams: computedOilGrams,
                customerName: perfumeCustName || undefined,
              })
            }
            className="h-10 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border border-[var(--md-sys-color-outline-variant)] transition-colors"
            title="طباعة استيكر الزجاجة"
          >
            <Printer className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
            <span>استيكر</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const code = `PRF-${Math.floor(100 + Math.random() * 899)}`;
              const macText =
                macerationHours > 0
                  ? `تعتيق ${macerationHours} ساعة`
                  : 'جاهز فوراً';

              // Automatically deduct oil grams from both raw aluminum drums!
              const nextDrums = oilDrums.map((drum) => {
                let deduct = 0;
                if (drum.oilName === primaryOilName) deduct += primaryGrams;
                if (isMixTwoOils && drum.oilName === secondaryOilName) {
                  deduct += secondaryGrams;
                }
                if (deduct > 0) {
                  return {
                    ...drum,
                    remainingGrams: Math.max(0, drum.remainingGrams - deduct),
                  };
                }
                return drum;
              });
              saveOilDrums(nextDrums);
              setDeductionToast(
                isMixTwoOils
                  ? `تم خصم (${primaryGrams}g من الصنف الأول + ${secondaryGrams}g من الصنف الثاني) وإضافة الزجاجة للفاتورة.`
                  : `تم خصم (${primaryGrams}g زيت خام) وإضافة الزجاجة للفاتورة.`
              );

              if (perfumeCustName.trim() || perfumeCustPhone.trim()) {
                const newRec: CustomPerfumeFormula = {
                  id: `prf-${Date.now()}`,
                  formulaCode: code,
                  customerName: perfumeCustName.trim() || 'عميل مميز',
                  customerPhone: perfumeCustPhone.trim() || '—',
                  primaryOilName,
                  secondaryOilName: isMixTwoOils ? secondaryOilName : undefined,
                  oilRatioPct: isMixTwoOils ? primaryOilRatioPct : 100,
                  bottleSizeMl,
                  isRefillOnly: bottlePackagingTier === 'refill_customer',
                  concentrationPct,
                  oilGrams: computedOilGrams,
                  primaryOilGrams: primaryGrams,
                  secondaryOilGrams: secondaryGrams,
                  alcoholMl,
                  fixativeDrops,
                  macerationNote: macText,
                  pricePaid: totalBottlePrice,
                  createdAt: getRelativeDateIso(0),
                };
                savePerfumeFormulas([newRec, ...savedFormulas]);
              }

              const breakdownNote = isMixTwoOils
                ? `${primaryOilName} (${primaryGrams}g×${primaryRate}ج) + ${secondaryOilName} (${secondaryGrams}g×${secondaryRate}ج) + زجاجة ${effectiveBottleCost}ج`
                : `${primaryGrams}g زيت (${primaryRate}ج/g) + زجاجة ${effectiveBottleCost}ج`;

              const oilSource = resolveCatalogOilSource(computedOilGrams, totalBottlePrice);
              onAddQuickItemToCart({
                nameAr: `${
                  bottlePackagingTier === 'refill_customer'
                    ? 'إعادة ملء'
                    : 'تركيب'
                } ${fullBlendTitle} (${bottleSizeMl} مل)`,
                price: totalBottlePrice,
                unit: `${computedOilGrams} جرام زيت · تركيز ${concentrationPct}%`,
                notes: `كود: ${code} | ${breakdownNote}`,
                customerName: perfumeCustName.trim() || undefined,
                customerPhone: perfumeCustPhone.trim() || undefined,
                ...(oilSource ? { source: oilSource } : {}),
              });
            }}
            className="h-10 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة للفاتورة</span>
          </button>
        </div>
      </div>

      {/* MODAL: Customer Scent Archive (Opened on demand so POS stays clean!) */}
      <ModalShell
        isOpen={isCustomerArchiveModalOpen}
        onClose={() => setIsCustomerArchiveModalOpen(false)}
        title={
          canViewCustomerDatabase
            ? `سجل تركيبات العملاء المحفوظة (${savedFormulas.length})`
            : 'البحث واسترجاع تركيبة عميل'
        }
        subtitle="استرجاع تركيبات العطور المحفوظة وإرسال تذكيرات إعادة الملء واتساب أو طباعة الاستيكر"
        icon={<Users className="h-4 w-4" />}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-3.5">
          <div className="relative">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
            <input
              type="text"
              value={formulaSearch}
              onChange={(e) => setFormulaSearch(e.target.value)}
              placeholder="ابحث برقم موبايل العميل أو كود التركيبة..."
              className="w-full h-10 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] pr-10 pl-4 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          {!canViewCustomerDatabase && formulaSearch.trim().length < 4 ? (
            <EmptyStateView
              icon={<Search className="h-5 w-5" />}
              title="أدخل رقم الموبايل أو كود التركيبة"
              description="أدخل 4 أرقام على الأقل من موبايل العميل أو كود التركيبة لاسترجاع بيانات العطر المحفوظة."
            />
          ) : filteredFormulas.length === 0 ? (
            <EmptyStateView
              icon={<FlaskConical className="h-5 w-5" />}
              title="لا توجد تركيبات مطابقة للبحث"
              description="تأكد من كود التركيبة أو رقم الموبايل، أو احفظ تركيبة جديدة مع بيانات العميل عند الإضافة للفاتورة."
            />
          ) : (
            <div className="divide-y divide-[var(--md-sys-color-outline-variant)] border border-[var(--md-sys-color-outline-variant)] rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] overflow-hidden">
              {filteredFormulas.map((f) => (
                <div
                  key={f.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--md-sys-color-surface-container-low)] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)] truncate">
                        {f.customerName}
                      </span>
                      <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">·</span>
                      <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]" dir="ltr">
                        {f.customerPhone}
                      </span>
                      <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">·</span>
                      <span className="font-mono tabular-nums text-[11px] font-bold text-[var(--md-sys-color-on-surface)]">
                        {f.formulaCode}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                      {f.primaryOilName}
                      {f.secondaryOilName ? ` + ${f.secondaryOilName}` : ''}
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mt-0.5 font-mono tabular-nums">
                      زجاجة {f.bottleSizeMl} مل · تركيز {f.concentrationPct}% ({f.oilGrams}g زيت) ·{' '}
                      <span className="text-[var(--md-sys-color-on-surface)] font-extrabold">{f.pricePaid} ج.م</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label="إرسال رسالة واتساب للعميل"
                      onClick={() => {
                        const clean = f.customerPhone.replace(/\D/g, '');
                        const intl = clean.startsWith('2') ? clean : `2${clean}`;
                        const msg = [
                          `أهلاً بك يا *${f.customerName}* في *${storeName || 'دار العطور الملكية'}* 🌸✨`,
                          `تركيبتك الخاصة المفضلة لدينا جاهزة للتحضير:`,
                          `🔹 *العطر:* ${f.primaryOilName}${f.secondaryOilName ? ` + ${f.secondaryOilName}` : ''}`,
                          `🔹 *كود التركيبة:* ${f.formulaCode} (${f.bottleSizeMl} مل - تركيز ${f.concentrationPct}%)`,
                          `🎁 أحضر زجاجتك الفارغة معك واحصل على *إعادة الملء (Refill)* بدون دفع ثمن الزجاجة!`,
                        ].join('\n');
                        window.open(
                          `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`,
                          '_blank'
                        );
                      }}
                      className="h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-[var(--md-sys-color-outline-variant)] text-emerald-700 dark:text-emerald-400 flex items-center justify-center cursor-pointer transition-colors"
                      title="إرسال رسالة واتساب للعميل"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      aria-label="طباعة استيكر الزجاجة"
                      onClick={() => handlePrintPerfumeSticker(f)}
                      className="h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center cursor-pointer transition-colors"
                      title="طباعة استيكر الزجاجة"
                    >
                      <Printer className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const oilSource = resolveCatalogOilSource(f.oilGrams, f.pricePaid);
                        onAddQuickItemToCart({
                          nameAr: `إعادة تركيب (${f.formulaCode}) — ${f.primaryOilName} (${f.bottleSizeMl} مل)`,
                          price: f.pricePaid,
                          unit: `${f.oilGrams} جرام زيت · تركيز ${f.concentrationPct}%`,
                          notes: `تركيبة العميل المحفوظة ${f.formulaCode} (${f.oilGrams}g زيت خام)`,
                          customerName: f.customerName,
                          customerPhone: f.customerPhone,
                          ...(oilSource ? { source: oilSource } : {}),
                        });
                        setIsCustomerArchiveModalOpen(false);
                      }}
                      className="h-9 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all"
                    >
                      إضافة للفاتورة
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </ModalShell>

      {/* MODAL: Raw Oil Aluminum Drums Gram Inventory Tracker */}
      <ModalShell
        isOpen={isOilDrumModalOpen}
        onClose={() => setIsOilDrumModalOpen(false)}
        title="جرد عبوات الزيوت العطرية الخام الألومنيوم بالجرام"
        subtitle="متابعة الوزن المتبقي بالجرام في كل عبوة وسعر التكلفة والبيع للجرام"
        icon={<FlaskConical className="h-4 w-4" />}
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-2.5">
          {oilDrums.map((drum) => {
            const pctLeft = Math.round(
              (drum.remainingGrams / drum.drumCapacityGrams) * 100
            );
            const isLow = drum.remainingGrams <= 100;
            return (
              <div
                key={drum.id}
                className={`md3-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isLow ? 'border-rose-200 dark:border-rose-800/60 bg-rose-50/40 dark:bg-rose-950/30' : ''
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                      {drum.oilName}
                    </span>
                    <StatusIndicator
                      tone={isLow ? 'danger' : 'success'}
                      label={isLow ? 'رصيد منخفض' : 'متاح'}
                    />
                    <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">·</span>
                    <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                      {drum.house}
                    </span>
                    <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">·</span>
                    <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                      {drum.family} · {drum.season}
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                    النوتة العطرية: {drum.topNotes} · تكلفة الجرام:{' '}
                    <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                      {drum.gramCostPrice} ج
                    </strong>{' '}
                    · بيع الجرام:{' '}
                    <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {drum.gramSellPrice} ج
                    </strong>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-left">
                    <div className="font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                      متبقي: {drum.remainingGrams}g / {drum.drumCapacityGrams}g ({pctLeft}%)
                    </div>
                    <div className="w-36 h-1.5 bg-[var(--md-sys-color-surface-container-high)] rounded-full overflow-hidden mt-1.5">
                      <div
                        className={`h-full ${
                          isLow ? 'bg-rose-600 dark:bg-rose-400' : 'bg-[var(--md-sys-color-primary)]'
                        }`}
                        style={{ width: `${Math.min(100, pctLeft)}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const next = oilDrums.map((d) =>
                        d.id === drum.id
                          ? {
                              ...d,
                              remainingGrams: d.remainingGrams + 250,
                              drumCapacityGrams: Math.max(
                                d.drumCapacityGrams,
                                d.remainingGrams + 250
                              ),
                            }
                          : d
                      );
                      saveOilDrums(next);
                    }}
                    className="h-9 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all"
                    title="تزويد رصيد العبوة بـ 250 جرام خام جديد"
                  >
                    تزويد 250g
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </ModalShell>
    </div>
  );
  };

  return <>{renderPerfumery()}</>;
};
