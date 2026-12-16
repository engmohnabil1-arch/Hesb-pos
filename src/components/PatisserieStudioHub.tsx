import React, { useState } from 'react';
import {
  Scale,
  Cake,
  RefreshCw,
  Gift,
  IceCream,
  Printer,
  Plus,
  CheckCircle2,
  Clock,
  ShieldCheck,
  PackageCheck,
  Trash2,
  X,
} from 'lucide-react';
import { StatusIndicator, EmptyStateView } from './ui/SaasPrimitives';
import { BusinessActivityMode, Product, QuickItemInput } from '../types';
import { roundMoney, roundQuantity } from '../utils/money';
import { isDemoTransactionsClearedFor, isResetInProgress } from '../services/resetService';
import {
  getSavedPrinterConfig,
  printHtmlDocumentViaIframe,
  wrapThermalDocumentHtml,
} from '../utils/directPrinter';
import {
  getSectorScopedHubStorageKey,
  readEncryptedOrPlainHubState,
  readSectorScopedHubState,
  writeSectorScopedHubState,
} from '../utils/sectorHubSync';

export type PatisserieCustomOrderItem = QuickItemInput;

interface PatisserieStudioHubProps {
  storeName: string;
  products: Product[];
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
  canViewProfits?: boolean;
  onAddQuickItemToCart: (item: PatisserieCustomOrderItem) => void;
  onApplyBakeryHappyHourDiscount?: (discountPct: number) => void;
}

interface CakeReservationRecord {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  deliveryDateTime: string;
  cakeSizeLabel: string;
  cakeFlavorLabel: string;
  inscriptionText: string;
  hasPhotoSheet: boolean;
  partyAddons: string[];
  totalCakePrice: number;
  depositPaid: number;
  remainingBalance: number;
  standId?: string;
  standName?: string;
  standDepositAmount: number;
  standReturned: boolean;
  status: 'in_production' | 'ready' | 'delivered';
}

interface MixedBoxLineItem {
  id: string;
  tierId?: string;
  tierName: string;
  pricePerKg: number;
  grams: number;
  linePrice: number;
}

interface UpcyclingLogRecord {
  id: string;
  timestamp: string;
  sourceName: string;
  sourceWeightGrams: number;
  outputProductName: string;
  outputUnitsCount: number;
  extraIngredientsCost: number;
  unitSellPrice: number;
  netRecoveredValue: number;
}

interface TrayReceiveLogRecord {
  id: string;
  timestamp: string;
  trayTypeName: string;
  traysCount: number;
  netKgPerTray: number;
  totalNetKg: number;
  moistureAllowanceGrams: number;
}

const PACKAGING_TARE_OPTIONS = [
  { id: 'tare-250', label: 'علبة ربع كيلو كرتون', tareGrams: 45, boxExtraPrice: 0 },
  { id: 'tare-500', label: 'علبة نص كيلو كرتون', tareGrams: 70, boxExtraPrice: 0 },
  { id: 'tare-1000', label: 'علبة 1 كيلو مضلعة', tareGrams: 110, boxExtraPrice: 0 },
  { id: 'tare-1500', label: 'علبة 1.5 كيلو لوكس', tareGrams: 150, boxExtraPrice: 0 },
  { id: 'tare-2000-vip', label: 'علبة صاج / قطيفة هدايا VIP (2 كجم)', tareGrams: 220, boxExtraPrice: 65 },
];

const ORIENTAL_PRICE_TIERS = [
  { id: 'tier-plain', name: 'شرقي سمن بلدي سادة وكريمة (بسبوسة / كنافة قشطة / جلاش)', pricePerKg: 260 },
  { id: 'tier-nuts', name: 'شرقي مكسرات مشكلة (بسبوسة بندق / كنافة لوز وكاجو / رموش)', pricePerKg: 380 },
  { id: 'tier-pistachio', name: 'شرقي فستق حلبي ملكي (بقلاوة تركي / أساور وبورمة فستق)', pricePerKg: 660 },
  { id: 'tier-chocolate', name: 'شوكولاتة بلجيكي وسويسري بالبندق والبرالين', pricePerKg: 880 },
  { id: 'tier-kahk', name: 'مشكل كحك وبيتي فور وغريبة بالسمن البلدي', pricePerKg: 320 },
];

const ORIENTAL_TIER_CATALOG_MAPPING: Record<
  string,
  { skus: string[]; keywords: string[]; label: string }
> = {
  'tier-plain': {
    skus: ['SWT-BASBOUSA-NUTS'],
    keywords: ['بسبوسة', 'كنافة'],
    label: 'شرقي سمن بلدي',
  },
  'tier-nuts': {
    skus: ['SWT-KUNAFA-PISTACHIO', 'SWT-BASBOUSA-NUTS'],
    keywords: ['كنافة', 'بسبوسة', 'مكسرات'],
    label: 'شرقي مكسرات',
  },
  'tier-pistachio': {
    skus: ['SWT-BAKLAWA-TURK', 'SWT-KUNAFA-PISTACHIO'],
    keywords: ['بقلاوة', 'فستق'],
    label: 'شرقي فستق حلبي',
  },
  'tier-chocolate': {
    skus: ['SWT-CHOC-BELGIAN-KG'],
    keywords: ['شوكولاتة بلجيكي'],
    label: 'شوكولاتة بلجيكي',
  },
  'tier-kahk': {
    skus: ['SWT-KAHK-EID-2KG', 'MILL-BISCUITS-KAHK-KG'],
    keywords: ['كحك', 'بيتي فور'],
    label: 'كحك وبيتي فور',
  },
};

const gramsToProductStockQty = (grams: number, product: Product): number => {
  const unitLower = (product.unit || '').toLowerCase();
  if (unitLower.includes('2 كجم') || unitLower.includes('2 كيلو')) {
    return roundQuantity(Math.max(0.01, grams / 2000));
  }
  if (unitLower.includes('1.5 كجم') || unitLower.includes('1.5 كيلو')) {
    return roundQuantity(Math.max(0.01, grams / 1500));
  }
  const isGramOnly =
    !unitLower.includes('كيلو') &&
    !unitLower.includes('كجم') &&
    !unitLower.includes('kg') &&
    (unitLower.includes('جرام') || unitLower.includes('جم'));
  return roundQuantity(isGramOnly ? grams : Math.max(0.01, grams / 1000));
};

const COUNTER_STAFF_LIST = [
  'أحمد حسن (ثلاجة الشرقي)',
  'مصطفى كمال (ثلاجة التورت والغربي)',
  'محمود سامي (ركن الشوكولاتة والسبوع)',
  'كريم عاشور (كاشير وميزان مباشر)',
];

const CAKE_SIZES = [
  { id: 'sz-20', label: 'مقاس 20 سم (6 - 8 أفراد)', basePrice: 390 },
  { id: 'sz-24', label: 'مقاس 24 سم (10 - 12 فرد)', basePrice: 520 },
  { id: 'sz-28', label: 'مقاس 28 سم عائلي (14 - 16 فرد)', basePrice: 680 },
  { id: 'sz-rect', label: 'مستطيل حفلات 30×40 سم (22 فرد)', basePrice: 950 },
  { id: 'sz-2tier', label: 'تورتة خطوبة دورين ملكي (30 فرد)', basePrice: 1650 },
  { id: 'sz-3tier', label: 'تورتة زفاف 3 أدوار على استاند (50 فرد)', basePrice: 2950 },
];

const CAKE_FLAVORS = [
  'نصف شوكولاتة فادج نوتيلا + نصف فانيليا ومانجو وفراولة',
  'فورسيزون ملكي (نوتيلا + لوتس + بستاشيو + كراميل)',
  'شوكولاتة بلجيكي دبل كرانش وبندق مكرمل',
  'ريد فيلفيت وكريم تشيز وتوت بري',
  'وايت شوكليت وفستق حلبي وتوت أحمر',
];

const STAND_DEPOSIT_OPTIONS = [
  { id: 'NONE', label: 'بدون استاند خارجي (قاعدة كرتون ذهبية عادية)', deposit: 0 },
  { id: 'STD-ACR-3', label: 'استاند أفراح أكريليك 3 أدوار مضيء (كود STD-01)', deposit: 600 },
  { id: 'STD-GLD-5', label: 'استاند زفاف معدن ذهبي ملكي 5 أدوار (كود STD-02)', deposit: 1200 },
  { id: 'TRY-CRYSTAL', label: 'صينية تقديم شرقي وشوكولاتة كريستال/استانلس (كود TRY-09)', deposit: 500 },
];

const UPCYCLING_RECIPES = [
  {
    id: 'up-trifle',
    sourceName: 'كسر وبواقي كيك فانيليا وشوكولاتة وجاتوه سليم',
    outputName: 'كاس ترايفل سعادة بالمانجو والنوتيلا / ديسباسيتو',
    gramsPerUnit: 120,
    extraCostPerUnit: 18,
    sellPricePerUnit: 95,
  },
  {
    id: 'up-cakepops',
    sourceName: 'أطراف وكسر أسبونج كيك وتورت',
    outputName: 'علبة كرات شوكولاتة بلجيكي (Cake Pops - 6 قطع)',
    gramsPerUnit: 180,
    extraCostPerUnit: 22,
    sellPricePerUnit: 110,
  },
  {
    id: 'up-omali',
    sourceName: 'كسر ملفيه ورقائق وكرواسون زبدة',
    outputName: 'طاجن فخار أم علي بالقشطة البلدي والمكسرات',
    gramsPerUnit: 110,
    extraCostPerUnit: 20,
    sellPricePerUnit: 95,
  },
  {
    id: 'up-madalaa',
    sourceName: 'أطراف صاجات كنافة وبسبوسة طازجة',
    outputName: 'كاس كنافة نابلسية بالمانجو والنوتيلا / مدلعة',
    gramsPerUnit: 140,
    extraCostPerUnit: 24,
    sellPricePerUnit: 105,
  },
];

export const PatisserieStudioHub: React.FC<PatisserieStudioHubProps> = ({
  storeName,
  products = [],
  businessType = 'patisserie_sweets',
  salonGenderMode,
  canViewProfits = false,
  onAddQuickItemToCart,
  onApplyBakeryHappyHourDiscount,
}) => {
  const findCatalogProduct = (
    skus: string[],
    keywords: string[],
    excludeSkus: string[] = []
  ): Product | undefined => {
    const excluded = new Set(excludeSkus);
    for (const sku of skus) {
      if (excluded.has(sku)) continue;
      const bySku = products.find((p) => p.sku === sku);
      if (bySku) return bySku;
    }
    return products.find((p) => {
      if (excluded.has(p.sku)) return false;
      const hay = `${p.nameAr} ${p.nameEg}`.toLowerCase();
      return keywords.some((kw) => hay.includes(kw.toLowerCase()));
    });
  };
  const [activeTab, setActiveTab] = useState<
    'scale_mixed' | 'custom_cakes' | 'tray_upcycle' | 'sebou_seasons' | 'gelato_bakery'
  >('scale_mixed');
  const [isCollapsed, setIsCollapsed] = useState<boolean>(true);
  const [toastMsg, setToastMsg] = useState<string>('');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  // ============================================================================
  // TAB 1: AUTO-TARE SCALE & MULTI-TIER MIXED BOX BUILDER
  // ============================================================================
  const [selectedTareId, setSelectedTareId] = useState<string>('tare-1000');
  const [selectedTierId, setSelectedTierId] = useState<string>('tier-pistachio');
  const [inputMode, setInputMode] = useState<'weight_grams' | 'fixed_egp'>('weight_grams');
  const [grossWeightGramsInput, setGrossWeightGramsInput] = useState<string>('610');
  const [fixedEgpInput, setFixedEgpInput] = useState<string>('200');
  const [selectedSalesperson, setSelectedSalesperson] = useState<string>(COUNTER_STAFF_LIST[0]);
  const [mixedBoxLines, setMixedBoxLines] = useState<MixedBoxLineItem[]>([
    {
      id: 'mbl-1',
      tierId: 'tier-pistachio',
      tierName: 'شرقي فستق حلبي ملكي (بقلاوة تركي / أساور وبورمة فستق)',
      pricePerKg: 660,
      grams: 500,
      linePrice: 330,
    },
    {
      id: 'mbl-2',
      tierId: 'tier-plain',
      tierName: 'شرقي سمن بلدي سادة وكريمة (بسبوسة / كنافة قشطة / جلاش)',
      pricePerKg: 260,
      grams: 500,
      linePrice: 130,
    },
  ]);

  const currentTareObj =
    PACKAGING_TARE_OPTIONS.find((t) => t.id === selectedTareId) || PACKAGING_TARE_OPTIONS[2];
  const currentTierObj =
    ORIENTAL_PRICE_TIERS.find((t) => t.id === selectedTierId) || ORIENTAL_PRICE_TIERS[0];

  const rawGrossGrams = Math.max(0, parseFloat(grossWeightGramsInput) || 0);
  const netWeightGramsAfterTare =
    inputMode === 'weight_grams'
      ? Math.max(0, rawGrossGrams - currentTareObj.tareGrams)
      : Math.round(((parseFloat(fixedEgpInput) || 0) / currentTierObj.pricePerKg) * 1000);

  const singleLineCalculatedPrice =
    inputMode === 'fixed_egp'
      ? Math.max(0, parseFloat(fixedEgpInput) || 0)
      : Math.round((netWeightGramsAfterTare / 1000) * currentTierObj.pricePerKg);

  const handleAddLineToMixedBox = () => {
    if (netWeightGramsAfterTare <= 0) return;
    const newLine: MixedBoxLineItem = {
      id: `mbl-${Date.now()}`,
      tierId: currentTierObj.id,
      tierName: currentTierObj.name,
      pricePerKg: currentTierObj.pricePerKg,
      grams: netWeightGramsAfterTare,
      linePrice: singleLineCalculatedPrice,
    };
    setMixedBoxLines((prev) => [...prev, newLine]);
    showToast(`تم إضافة ${netWeightGramsAfterTare} جرام صافي إلى العلبة المشكلة`);
  };

  const totalMixedGrams = mixedBoxLines.reduce((s, l) => s + l.grams, 0);
  const totalMixedPrice =
    mixedBoxLines.reduce((s, l) => s + l.linePrice, 0) + currentTareObj.boxExtraPrice;

  const handlePushMixedBoxToCart = () => {
    if (mixedBoxLines.length === 0) return;
    const breakdownText = mixedBoxLines
      .map((l) => `${l.grams}جم ${l.tierName.split('(')[0].trim()} (${l.linePrice}ج)`)
      .join(' + ');

    const bomComponents = mixedBoxLines.flatMap((line) => {
      if (line.grams <= 0) return [];
      const tierObj = ORIENTAL_PRICE_TIERS.find(
        (t) => t.id === line.tierId || t.name === line.tierName
      );
      const mapping = (tierObj && ORIENTAL_TIER_CATALOG_MAPPING[tierObj.id]) ?? {
        skus: [],
        keywords: [line.tierName.split('(')[0].trim()],
        label: line.tierName.split('(')[0].trim(),
      };
      const matchedTierProd = findCatalogProduct(mapping.skus, mapping.keywords);
      if (!matchedTierProd) return [];
      return [
        {
          productId: matchedTierProd.id,
          quantity: gramsToProductStockQty(line.grams, matchedTierProd),
          label: `${line.grams}جم ${mapping.label}`,
        },
      ];
    });

    const fallbackBox =
      bomComponents.length === 0
        ? findCatalogProduct(
            ['SWT-BOX-ROYAL-15KG', 'MILL-SALIZON-KG'],
            ['علبة حلويات شرقية مشكل', 'مشكل لوكس', 'حلويات شرقية']
          )
        : undefined;
    const fallbackQty = fallbackBox ? gramsToProductStockQty(totalMixedGrams, fallbackBox) : 0;

    onAddQuickItemToCart({
      nameAr: `علبة شرقي مشكل مخصصة بالميزان (${(totalMixedGrams / 1000).toFixed(3)} كجم صافي)`,
      price: totalMixedPrice,
      unit: `${currentTareObj.label} (خصم فارغ ${currentTareObj.tareGrams}جم)`,
      notes: `مكونات العلبة: ${breakdownText} • خصم وزن العلبة الفارغة (${currentTareObj.tareGrams} جم) تلقائياً • تجهيز: ${selectedSalesperson}`,
      ...(bomComponents.length > 0
        ? {
            components: bomComponents,
            partialCostEstimated: bomComponents.length < mixedBoxLines.length,
          }
        : fallbackBox && fallbackQty > 0
        ? {
            source: {
              productId: fallbackBox.id,
              quantity: fallbackQty,
              unitPrice: roundMoney(totalMixedPrice / fallbackQty),
            },
          }
        : {}),
    });
    showToast('تم إرسال العلبة المشكلة الصافية إلى الفاتورة بنجاح');
  };

  const handlePushSingleWeighedItemToCart = () => {
    if (netWeightGramsAfterTare <= 0) return;
    const mapping = ORIENTAL_TIER_CATALOG_MAPPING[currentTierObj.id] ?? {
      skus: [],
      keywords: [currentTierObj.name],
      label: currentTierObj.name,
    };
    const matchedProd = findCatalogProduct(mapping.skus, mapping.keywords);
    const totalPrice = singleLineCalculatedPrice + currentTareObj.boxExtraPrice;
    const stockQty = matchedProd ? gramsToProductStockQty(netWeightGramsAfterTare, matchedProd) : 0;
    onAddQuickItemToCart({
      nameAr: `${currentTierObj.name} (${netWeightGramsAfterTare} جرام صافي)`,
      price: totalPrice,
      unit: `وزن صافي بعد خصم ${currentTareObj.tareGrams}جم فارغ`,
      notes: `الوزن القائم على الميزان: ${
        netWeightGramsAfterTare + currentTareObj.tareGrams
      } جم - خصم فارغ (${currentTareObj.label}: ${
        currentTareObj.tareGrams
      } جم) = صافي ${netWeightGramsAfterTare} جم • تجهيز: ${selectedSalesperson}`,
      ...(matchedProd && stockQty > 0
        ? {
            source: {
              productId: matchedProd.id,
              quantity: stockQty,
              unitPrice: roundMoney(totalPrice / stockQty),
            },
          }
        : {}),
    });
    showToast('تم إضافة الوزن الصافي للفاتورة بعد خصم وزن العلبة الفارغة');
  };

  // ============================================================================
  // TAB 2: CUSTOM CAKES & REFUNDABLE STAND DEPOSIT TRACKER
  // ============================================================================
  const [cakeCustomerName, setCakeCustomerName] = useState<string>('');
  const [cakeCustomerPhone, setCakeCustomerPhone] = useState<string>('');
  const [cakeDeliveryDate, setCakeDeliveryDate] = useState<string>('غداً 07:00 مساءً');
  const [selectedCakeSizeId, setSelectedCakeSizeId] = useState<string>('sz-24');
  const [selectedCakeFlavor, setSelectedCakeFlavor] = useState<string>(CAKE_FLAVORS[0]);
  const [cakeInscription, setCakeInscription] = useState<string>('Happy Birthday ');
  const [hasEdiblePhoto, setHasEdiblePhoto] = useState<boolean>(false);
  const [selectedPartyAddons] = useState<string[]>([
    'شموع شرار ذهبية (25 ج)',
  ]);
  const [selectedStandId, setSelectedStandId] = useState<string>('NONE');
  const [customCakeDepositInput, setCustomCakeDepositInput] = useState<string>('300');

  const getInitialDemoCakes = (): CakeReservationRecord[] => [
    {
      id: 'ck-101',
      orderCode: 'CAKE-901',
      customerName: 'د. طارق المنشاوي',
      customerPhone: '01002233445',
      deliveryDateTime: 'اليوم 08:00 مساءً',
      cakeSizeLabel: 'تورتة خطوبة دورين ملكي (30 فرد)',
      cakeFlavorLabel: 'فورسيزون ملكي (نوتيلا + لوتس + بستاشيو + كراميل)',
      inscriptionText: 'Congratulations Omar & Farida 💍',
      hasPhotoSheet: false,
      partyAddons: ['شموع شرار ذهبية (25 ج)', 'سكين تورتة أكريليك (20 ج)'],
      totalCakePrice: 1695,
      depositPaid: 700,
      remainingBalance: 995,
      standId: 'STD-ACR-3',
      standName: 'استاند أفراح أكريليك 3 أدوار مضيء (كود STD-01)',
      standDepositAmount: 600,
      standReturned: false,
      status: 'ready',
    },
    {
      id: 'ck-102',
      orderCode: 'CAKE-902',
      customerName: 'مدام نرمين سامي',
      customerPhone: '01115566778',
      deliveryDateTime: 'غداً 06:30 مساءً',
      cakeSizeLabel: 'مقاس 28 سم عائلي (14 - 16 فرد)',
      cakeFlavorLabel: 'نصف شوكولاتة فادج نوتيلا + نصف فانيليا ومانجو وفراولة',
      inscriptionText: 'Happy Birthday Youssef 7 Years 🎂',
      hasPhotoSheet: true,
      partyAddons: ['شمعة رقم ذهبي (20 ج)'],
      totalCakePrice: 785,
      depositPaid: 300,
      remainingBalance: 485,
      standId: 'NONE',
      standName: 'بدون استاند خارجي',
      standDepositAmount: 0,
      standReturned: true,
      status: 'in_production',
    },
  ];

  const [cakeReservations, setCakeReservations] = useState<CakeReservationRecord[]>(() => {
    const saved = readSectorScopedHubState<CakeReservationRecord[] | null>(
      'hisba_patisserie_cake_orders_v1',
      businessType,
      null,
      salonGenderMode
    );
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(businessType, salonGenderMode)) return [];
    return getInitialDemoCakes();
  });

  const saveCakeReservations = (next: CakeReservationRecord[]) => {
    setCakeReservations(next);
    if (isResetInProgress()) return;
    writeSectorScopedHubState(
      'hisba_patisserie_cake_orders_v1',
      businessType,
      next,
      salonGenderMode
    );
  };

  // PHASE 4: feed the GL deposit liability (2120) at the moment the deposit is collected.
  // The stand refundable security is recorded as its OWN deposit row (never revenue), keyed by
  // the cake id so re-runs cannot double-book. Status flows: received -> applied on delivery.
  const recordCakeDepositInLedger = (rec: CakeReservationRecord) => {
    if (isResetInProgress()) return;
    const existing = readSectorScopedHubState<Array<{ id: string }>>(
      'hisba_customer_deposits_v1',
      businessType,
      [],
      salonGenderMode
    );
    const rows = Array.isArray(existing) ? existing : [];
    const todayIso = new Date().toISOString().split('T')[0];
    const additions: Array<Record<string, unknown>> = [];
    if (rec.depositPaid > 0 && !rows.some((r) => r.id === 'dep-' + rec.id)) {
      additions.push({
        id: 'dep-' + rec.id,
        reference: 'DEP-' + rec.orderCode,
        description: 'عربون حجز تورتة ' + rec.orderCode + ' — ' + rec.customerName,
        amount: rec.depositPaid,
        date: todayIso,
        status: 'received',
      });
    }
    if (rec.standDepositAmount > 0 && !rows.some((r) => r.id === 'dep-stand-' + rec.id)) {
      additions.push({
        id: 'dep-stand-' + rec.id,
        reference: 'DEP-STAND-' + rec.orderCode,
        description: 'تأمين استاند مسترد حجز ' + rec.orderCode + ' — ' + rec.customerName,
        amount: rec.standDepositAmount,
        date: todayIso,
        status: 'received',
      });
    }
    if (additions.length === 0) return;
    writeSectorScopedHubState(
      'hisba_customer_deposits_v1',
      businessType,
      [...additions, ...rows],
      salonGenderMode
    );
  };

  // PHASE 4: advance a deposit row in the GL: received -> applied (delivery) or
  // received -> refunded (stand security returned). Idempotent per transition.
  const advanceCakeDepositInLedger = (
    cakeId: string,
    kind: 'cake' | 'stand',
    nextStatus: 'applied' | 'refunded'
  ) => {
    if (isResetInProgress()) return;
    const targetId = (kind === 'stand' ? 'dep-stand-' : 'dep-') + cakeId;
    const existing = readSectorScopedHubState<Array<{ id: string; status?: string }>>(
      'hisba_customer_deposits_v1',
      businessType,
      [],
      salonGenderMode
    );
    const rows = Array.isArray(existing) ? existing : [];
    const idx = rows.findIndex((r) => r.id === targetId);
    if (idx < 0 || rows[idx].status !== 'received') return;
    const updated = rows.map((r, i) => (i === idx ? { ...r, status: nextStatus } : r));
    writeSectorScopedHubState(
      'hisba_customer_deposits_v1',
      businessType,
      updated,
      salonGenderMode
    );
  };

  React.useEffect(() => {
    const cakeKey = getSectorScopedHubStorageKey(
      'hisba_patisserie_cake_orders_v1',
      businessType,
      salonGenderMode
    );
    const loadCakes = () => {
      const next = readEncryptedOrPlainHubState<CakeReservationRecord[] | null>(cakeKey, null);
      if (Array.isArray(next)) {
        setCakeReservations(next);
      } else {
        setCakeReservations(
          isDemoTransactionsClearedFor(businessType, salonGenderMode) ? [] : getInitialDemoCakes()
        );
      }
    };
    loadCakes();
    window.addEventListener('hesba-hubs-updated', loadCakes);
    return () => window.removeEventListener('hesba-hubs-updated', loadCakes);
  }, [businessType, salonGenderMode]);

  const currentCakeSizeObj =
    CAKE_SIZES.find((s) => s.id === selectedCakeSizeId) || CAKE_SIZES[1];
  const currentStandObj =
    STAND_DEPOSIT_OPTIONS.find((s) => s.id === selectedStandId) || STAND_DEPOSIT_OPTIONS[0];

  const addonsTotalCost = selectedPartyAddons.reduce((sum, item) => {
    const match = item.match(/\((\d+)/);
    return sum + (match ? parseInt(match[1], 10) : 0);
  }, 0);

  const calculatedTotalCakePrice =
    currentCakeSizeObj.basePrice + (hasEdiblePhoto ? 85 : 0) + addonsTotalCost;
  const parsedCakeDeposit = Math.min(
    calculatedTotalCakePrice,
    Math.max(0, parseFloat(customCakeDepositInput) || 0)
  );
  const calculatedCakeRemaining = Math.max(0, calculatedTotalCakePrice - parsedCakeDeposit);

  const printCustomCakeTicket80mm = (rec: CakeReservationRecord) => {
    const esc = (raw: string) =>
      String(raw || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const cfg = getSavedPrinterConfig();
    const paperWidth: '80mm' | '58mm' = cfg.paperWidth === '58mm' ? '58mm' : '80mm';
    const isElectronEnv =
      typeof window !== 'undefined' && Boolean(window.electronAPI?.isElectron);

    const customerBody = [
      `<div class="receipt-page customer-page">`,
      `  <div class="center">`,
      `    <div class="title">${esc(storeName)}</div>`,
      `    <div class="badge-outline">إيصال حجز تورتة وعربون عميل (${esc(rec.orderCode)})</div>`,
      `  </div>`,
      `  <div class="hr"></div>`,
      `  <div class="row"><span>العميل:</span><span>${esc(rec.customerName)} (${esc(rec.customerPhone)})</span></div>`,
      `  <div class="row"><span>موعد الاستلام:</span><span dir="ltr">${esc(rec.deliveryDateTime)}</span></div>`,
      `  <div class="row"><span>المقاس:</span><span>${esc(rec.cakeSizeLabel)}</span></div>`,
      `  <div class="row"><span>الحشو:</span><span>${esc(rec.cakeFlavorLabel)}</span></div>`,
      `  <div class="row"><span>الكتابة:</span><span>${esc(rec.inscriptionText)}</span></div>`,
      `  <div class="hr"></div>`,
      `  <div class="row"><span>إجمالي التورتة والملحقات:</span><span dir="ltr">${rec.totalCakePrice} ج.م</span></div>`,
      `  <div class="row"><span>العربون المدفوع:</span><span dir="ltr">${rec.depositPaid} ج.م</span></div>`,
      `  <div class="total-box"><span>المتبقي عند الاستلام:</span><span dir="ltr">${rec.remainingBalance} ج.م</span></div>`,
      rec.standDepositAmount > 0
        ? `  <div class="row"><span>تأمين عهدة مسترد (${esc(rec.standName || '')}):</span><span dir="ltr">+${rec.standDepositAmount} ج.م</span></div>`
        : '',
      `  <div class="cutter-feed-space" aria-hidden="true"></div>`,
      `</div>`,
    ]
      .filter(Boolean)
      .join('\n');

    const buildBakeryBody = (withPageBreak: boolean) =>
      [
        `<div class="receipt-page ${withPageBreak ? 'kitchen-page page-break' : 'kitchen-page'}">`,
        `  <div class="solid-banner">أمر تشغيل معمل التورت (${esc(rec.orderCode)})</div>`,
        `  <div class="hr"></div>`,
        `  <div class="row"><span>تاريخ التسليم:</span><span dir="ltr">${esc(rec.deliveryDateTime)}</span></div>`,
        `  <div class="row"><span>المقاس:</span><span>${esc(rec.cakeSizeLabel)}</span></div>`,
        `  <div class="row"><span>الحشو:</span><span>${esc(rec.cakeFlavorLabel)}</span></div>`,
        `  <div class="box"><div class="center sub-bold">عبارة الكتابة:</div><div class="center title" style="margin-top:2px;">«${esc(rec.inscriptionText)}»</div></div>`,
        `  <div class="row"><span>صورة شيت سكر:</span><span>${rec.hasPhotoSheet ? 'نعم (مرفق صورة)' : 'لا'}</span></div>`,
        `  <div class="row"><span>الاستاند:</span><span>${esc(rec.standName || 'قاعدة عادية')}</span></div>`,
        `  <div class="cutter-feed-space" aria-hidden="true"></div>`,
        `</div>`,
      ].join('\n');

    const cashierPrinter = cfg.cashierPrinterName || undefined;
    const kitchenPrinter =
      cfg.kitchenPrinterEnabled &&
      cfg.kitchenPrinterMode === 'windows_printer' &&
      cfg.kitchenPrinterName
        ? cfg.kitchenPrinterName
        : cashierPrinter;

    if (isElectronEnv || cfg.separateBrowserSlips !== false) {
      const customerDoc = wrapThermalDocumentHtml(
        customerBody,
        `إيصال حجز تورتة - ${rec.orderCode}`,
        paperWidth
      );
      const bakeryDoc = wrapThermalDocumentHtml(
        buildBakeryBody(false),
        `أمر تشغيل معمل - ${rec.orderCode}`,
        paperWidth
      );
      printHtmlDocumentViaIframe(customerDoc, {
        paperWidth,
        printerName: cashierPrinter,
        onAfterPrint: () => {
          setTimeout(() => {
            printHtmlDocumentViaIframe(bakeryDoc, {
              paperWidth,
              printerName: kitchenPrinter,
            });
          }, 160);
        },
      });
      return;
    }

    const combinedDoc = wrapThermalDocumentHtml(
      `${customerBody}\n${buildBakeryBody(true)}`,
      `إيصال حجز تورتة وأمر تشغيل المعمل - ${rec.orderCode}`,
      paperWidth
    );
    printHtmlDocumentViaIframe(combinedDoc, {
      paperWidth,
      printerName: cashierPrinter,
    });
  };

  const handleCreateCakeReservation = (sendToPosCart: boolean) => {
    const newRec: CakeReservationRecord = {
      id: `ck-${Date.now()}`,
      orderCode: `CAKE-${Math.floor(100 + Math.random() * 900)}`,
      customerName: cakeCustomerName.trim() || 'عميل حجز تورتة',
      customerPhone: cakeCustomerPhone.trim() || '01000000000',
      deliveryDateTime: cakeDeliveryDate,
      cakeSizeLabel: currentCakeSizeObj.label,
      cakeFlavorLabel: selectedCakeFlavor,
      inscriptionText: cakeInscription.trim() || 'بدون كتابة',
      hasPhotoSheet: hasEdiblePhoto,
      partyAddons: selectedPartyAddons,
      totalCakePrice: calculatedTotalCakePrice,
      depositPaid: parsedCakeDeposit,
      remainingBalance: calculatedCakeRemaining,
      standId: currentStandObj.id,
      standName: currentStandObj.label,
      standDepositAmount: currentStandObj.deposit,
      standReturned: currentStandObj.deposit === 0,
      status: 'in_production',
    };
    saveCakeReservations([newRec, ...cakeReservations]);
    recordCakeDepositInLedger(newRec);

    if (sendToPosCart) {
      const amountToCollectNow = parsedCakeDeposit + currentStandObj.deposit;
      onAddQuickItemToCart({
        nameAr: `عربون حجز ${currentCakeSizeObj.label} (${newRec.orderCode})`,
        price: amountToCollectNow,
        unit:
          currentStandObj.deposit > 0
            ? `شامل ${currentStandObj.deposit}ج تأمين استاند مسترد`
            : `عربون حجز (متبقي ${calculatedCakeRemaining}ج)`,
        notes: `الحشو: ${selectedCakeFlavor} • الكتابة: «${newRec.inscriptionText}» • الاستلام: ${cakeDeliveryDate} • إجمالي التورتة: ${calculatedTotalCakePrice}ج (المدفوع عربون: ${parsedCakeDeposit}ج + تأمين عهدة مسترد: ${currentStandObj.deposit}ج | المتبقي عند الاستلام: ${calculatedCakeRemaining}ج)`,
        customerName: newRec.customerName,
        customerPhone: newRec.customerPhone,
      });
    }
    showToast(`تم تسجيل حجز التورتة (${newRec.orderCode}) وأمر تشغيل المعمل بنجاح`);
  };

  // ============================================================================
  // TAB 3: FACTORY TRAY RECEIVER & RE-WORK / UPCYCLING ENGINE
  // ============================================================================
  const [selectedTrayName, setSelectedTrayName] = useState<string>(
    'صاج بسبوسة سمن بلدي بالبندق'
  );
  const [traysCountInput, setTraysCountInput] = useState<string>('3');
  const [netKgPerTrayInput, setNetKgPerTrayInput] = useState<string>('4.200');
  const [trayLogs, setTrayLogs] = useState<TrayReceiveLogRecord[]>([
    {
      id: 'tr-1',
      timestamp: 'اليوم 08:30 ص',
      trayTypeName: 'صاج بسبوسة سمن بلدي بالبندق',
      traysCount: 4,
      netKgPerTray: 4.25,
      totalNetKg: 17.0,
      moistureAllowanceGrams: 425,
    },
    {
      id: 'tr-2',
      timestamp: 'اليوم 09:00 ص',
      trayTypeName: 'صاج كنافة أساور وبورمة فستق حلبي',
      traysCount: 2,
      netKgPerTray: 3.8,
      totalNetKg: 7.6,
      moistureAllowanceGrams: 190,
    },
  ]);

  const [selectedUpcycleId, setSelectedUpcycleId] = useState<string>('up-trifle');
  const [upcycleSourceGramsInput, setUpcycleSourceGramsInput] = useState<string>('1200');
  const [, setUpcycleLogs] = useState<UpcyclingLogRecord[]>([
    {
      id: 'up-log-1',
      timestamp: 'اليوم 11:15 ص',
      sourceName: 'كسر وبواقي كيك فانيليا وشوكولاتة وجاتوه سليم',
      sourceWeightGrams: 1440,
      outputProductName: 'كاس ترايفل سعادة بالمانجو والنوتيلا / ديسباسيتو',
      outputUnitsCount: 12,
      extraIngredientsCost: 216,
      unitSellPrice: 95,
      netRecoveredValue: 924,
    },
  ]);

  const currentUpcycleRecipe =
    UPCYCLING_RECIPES.find((r) => r.id === selectedUpcycleId) || UPCYCLING_RECIPES[0];
  const parsedUpcycleGrams = Math.max(0, parseFloat(upcycleSourceGramsInput) || 0);
  const producedUpcycleUnits = Math.max(
    1,
    Math.floor(parsedUpcycleGrams / currentUpcycleRecipe.gramsPerUnit)
  );
  const totalExtraCost = producedUpcycleUnits * currentUpcycleRecipe.extraCostPerUnit;
  const totalRevenueFromUpcycle = producedUpcycleUnits * currentUpcycleRecipe.sellPricePerUnit;
  const netRecoveredProfit = totalRevenueFromUpcycle - totalExtraCost;

  const handleRecordTrayReceipt = () => {
    const count = Math.max(1, parseInt(traysCountInput, 10) || 1);
    const kgPerTray = Math.max(0.5, parseFloat(netKgPerTrayInput) || 4.0);
    const totalKg = Number((count * kgPerTray).toFixed(3));
    const allowanceGrams = Math.round(totalKg * 1000 * 0.025); // 2.5% natural syrup moisture loss allowance
    const newTray: TrayReceiveLogRecord = {
      id: `tr-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      trayTypeName: selectedTrayName,
      traysCount: count,
      netKgPerTray: kgPerTray,
      totalNetKg: totalKg,
      moistureAllowanceGrams: allowanceGrams,
    };
    setTrayLogs((prev) => [newTray, ...prev]);
    showToast(
      `تم استلام ${count} صاج (${totalKg} كجم صافي) مع اعتماد ${allowanceGrams} جم سماحية تبخير شربات طبيعية`
    );
  };

  const handleExecuteUpcycling = (addToCartNow: boolean) => {
    const newLog: UpcyclingLogRecord = {
      id: `up-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      sourceName: currentUpcycleRecipe.sourceName,
      sourceWeightGrams: parsedUpcycleGrams,
      outputProductName: currentUpcycleRecipe.outputName,
      outputUnitsCount: producedUpcycleUnits,
      extraIngredientsCost: totalExtraCost,
      unitSellPrice: currentUpcycleRecipe.sellPricePerUnit,
      netRecoveredValue: netRecoveredProfit,
    };
    setUpcycleLogs((prev) => [newLog, ...prev]);
    if (addToCartNow) {
      const matchedOutput = findCatalogProduct(
        ['SWT-TRIFLE-OMALI', 'MILL-CINNABON-BEEHIVE'],
        ['ترايفل', 'أم علي']
      );
      onAddQuickItemToCart({
        nameAr: currentUpcycleRecipe.outputName,
        price: currentUpcycleRecipe.sellPricePerUnit,
        unit: 'كاس / طاجن طازج (إنتاج المعمل)',
        notes: `إنتاج تدوير طازج بالمعمل — صافي ربح مسترد: ${netRecoveredProfit} ج.م`,
        ...(matchedOutput
          ? {
              source: {
                productId: matchedOutput.id,
                quantity: 1,
                unitPrice: currentUpcycleRecipe.sellPricePerUnit,
              },
            }
          : {}),
      });
    }
    showToast(
      `تم تحويل ${parsedUpcycleGrams} جم بواقي إلى ${producedUpcycleUnits}× (${currentUpcycleRecipe.outputName}) بصافي ربح مسترد +${netRecoveredProfit} ج.م`
    );
  };

  // ============================================================================
  // TAB 4: SEBOU' BONBONNIERE & SEASONAL KAHK / MAWLID ASSORTMENT BUILDER
  // ============================================================================
  const [sebouBabyName, setSebouBabyName] = useState<string>('المولود: زين');
  const [sebouGenderTheme, setSebouGenderTheme] = useState<string>(
    'مولود ولد (شريط لبني وذهبي)'
  );
  const [sebouBoxStyle, setSebouBoxStyle] = useState<{ label: string; unitBoxCost: number }>({
    label: 'بونبونيرة أكريليك كريستال بالشمعة',
    unitBoxCost: 35,
  });
  const [sebouFilling, setSebouFilling] = useState<{ label: string; unitFillCost: number }>({
    label: '3 قطع شوكولاتة بلجيكي + لوز وملبن ملبس وحمص',
    unitFillCost: 50,
  });
  const [sebouQtyInput, setSebouQtyInput] = useState<string>('50');

  const parsedSebouQty = Math.max(1, parseInt(sebouQtyInput, 10) || 1);
  const singleSebouPrice = sebouBoxStyle.unitBoxCost + sebouFilling.unitFillCost;
  const totalSebouOrderPrice = singleSebouPrice * parsedSebouQty;

  // Seasonal Box Builder (Kahk / Mawlid)
  const [seasonBoxTitle, setSeasonBoxTitle] = useState<string>(
    'علبة كحك العيد الملكية بالسمن البلدي (تشكيل مخصص)'
  );
  const [kahkPlainPacks, setKahkPlainPacks] = useState<number>(2);
  const [kahkMalbanPacks, setKahkMalbanPacks] = useState<number>(2);
  const [petitFourPacks, setPetitFourPacks] = useState<number>(2);
  const [ghorayebaPacks, setGhorayebaPacks] = useState<number>(1);
  const [biscuitPacks, setBiscuitPacks] = useState<number>(1);

  const totalSeasonPacks =
    kahkPlainPacks + kahkMalbanPacks + petitFourPacks + ghorayebaPacks + biscuitPacks;
  const totalSeasonWeightKg = Number((totalSeasonPacks * 0.25).toFixed(2));
  const calculatedSeasonBoxPrice =
    kahkPlainPacks * 75 +
    kahkMalbanPacks * 75 +
    petitFourPacks * 90 +
    ghorayebaPacks * 85 +
    biscuitPacks * 65;

  // ============================================================================
  // TAB 5: GELATO SCOOP BUILDER & AFTER-10PM BAKERY HAPPY HOUR
  // ============================================================================
  const [gelatoServing, setGelatoServing] = useState<{
    label: string;
    scoops: number;
    basePrice: number;
  }>({
    label: 'بولتين جلاتو إيطالي (170 جم)',
    scoops: 2,
    basePrice: 115,
  });
  const [gelatoConeType, setGelatoConeType] = useState<{ label: string; extra: number }>({
    label: 'بسكويت وافل مخبوز طازج بالفرع',
    extra: 15,
  });
  const [selectedGelatoFlavors, setSelectedGelatoFlavors] = useState<string[]>([
    'مانجو عويس طبيعي',
    'فستق حلبي إيطالي (+20ج)',
  ]);
  const [bakeryHappyHourPct, setBakeryHappyHourPct] = useState<number>(0);

  const gelatoFlavorPremium = selectedGelatoFlavors.reduce((acc, flv) => {
    if (flv.includes('+20')) return acc + 20;
    if (flv.includes('+15')) return acc + 15;
    return acc;
  }, 0);
  const finalGelatoPrice = gelatoServing.basePrice + gelatoConeType.extra + gelatoFlavorPremium;

  return (
    <div className="md3-card p-3.5 sm:p-4 space-y-3">
      {/* Compact 1-Row POS Studio Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] shrink-0 ml-1.5 flex items-center gap-2">
            <span className="h-8 w-8 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
              <Cake className="h-4 w-4" />
            </span>
            <span>أدوات الحلواني</span>
          </span>
          <div className="md3-segmented overflow-x-auto no-scrollbar">
            {[
              {
                id: 'scale_mixed' as const,
                label: 'علبة مشكل وخصم الفارغ',
              },
              {
                id: 'custom_cakes' as const,
                label: `حجز تورتة وتأمين استاند (${cakeReservations.length})`,
              },
              {
                id: 'sebou_seasons' as const,
                label: 'السبوع وكحك المواسم',
              },
              {
                id: 'gelato_bakery' as const,
                label: 'الجلاتو وخصم السهرة',
              },
              {
                id: 'tray_upcycle' as const,
                label: 'استلام الصاجات وتدوير الكسر',
              },
            ].map((t) => {
              const isOpenAndActive = !isCollapsed && activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-active={isOpenAndActive ? 'true' : 'false'}
                  onClick={() => {
                    if (!isCollapsed && activeTab === t.id) {
                      setIsCollapsed(true);
                    } else {
                      setActiveTab(t.id);
                      setIsCollapsed(false);
                    }
                  }}
                  className={`whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    isOpenAndActive ? 'is-active' : ''
                  }`}
                >
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Actions: Counter Salesperson Selector + Close Tool Button */}
        <div className="flex items-center gap-2 shrink-0">
          <select
            value={selectedSalesperson}
            onChange={(e) => setSelectedSalesperson(e.target.value)}
            className="h-9 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3.5 text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)] focus:outline-none"
            title="البائع المسؤول عن التجهيز والوزن على الرخامة"
          >
            {COUNTER_STAFF_LIST.map((st) => (
              <option key={st} value={st}>
                البائع: {st}
              </option>
            ))}
          </select>

          {!isCollapsed && (
            <button
              type="button"
              onClick={() => setIsCollapsed(true)}
              className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all"
            >
              <X className="h-3.5 w-3.5" />
              <span>إغلاق</span>
            </button>
          )}
        </div>
      </div>

      {toastMsg && (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200 px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between gap-2">
          <span>{toastMsg}</span>
          <StatusIndicator tone="success" label="تم التنفيذ" icon={<CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />} />
        </div>
      )}

      {!isCollapsed && (
        <>
          <div className="border-t border-[var(--md-sys-color-outline-variant)] pt-3" />

          {/* ================================================================
              1. SCALE, AUTO-TARE & MULTI-TIER MIXED BOX BUILDER
             ================================================================ */}
          {activeTab === 'scale_mixed' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 pt-1">
              {/* Right Column: Auto-Tare & Weight / EGP Calculator (7 cols) */}
              <div className="lg:col-span-7 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                    <Scale className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                    <span>1. اختيار العلبة وخصم وزن الفارغ تلقائياً (Auto-Tare)</span>
                  </div>
                  <select
                    value={selectedSalesperson}
                    onChange={(e) => setSelectedSalesperson(e.target.value)}
                    className="h-9 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3.5 text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  >
                    {COUNTER_STAFF_LIST.map((st) => (
                      <option key={st} value={st}>
                        البائع: {st}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Packaging Box Tare Selector */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {PACKAGING_TARE_OPTIONS.map((pk) => {
                    const isSel = selectedTareId === pk.id;
                    return (
                      <button
                        key={pk.id}
                        type="button"
                        onClick={() => setSelectedTareId(pk.id)}
                        className={`p-2.5 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between ${
                          isSel
                            ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                            : 'bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                        }`}
                      >
                        <div className="text-[11px] font-bold leading-snug">{pk.label}</div>
                        <div
                          className={`text-[10px] font-mono tabular-nums font-semibold mt-1.5 ${
                            isSel ? 'text-emerald-200 dark:text-emerald-300' : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          خصم فارغ: -{pk.tareGrams} جم
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Oriental Tier Selector */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] block">
                    2. الفئة السعرية للصنف الموزون (سادة / مكسرات / فستق حلبي / شوكولاتة):
                  </label>
                  <select
                    value={selectedTierId}
                    onChange={(e) => setSelectedTierId(e.target.value)}
                    className="w-full h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  >
                    {ORIENTAL_PRICE_TIERS.map((tier) => (
                      <option key={tier.id} value={tier.id}>
                        {tier.name} — ({tier.pricePerKg} ج.م / للكيلو الصافي)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Weight on Scale vs Fixed EGP Amount */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] rounded-2xl p-3.5">
                  <div className="flex flex-col justify-between gap-2.5">
                    <div className="md3-segmented">
                      <button
                        type="button"
                        data-active={inputMode === 'weight_grams' ? 'true' : 'false'}
                        onClick={() => setInputMode('weight_grams')}
                        className={`flex-1 whitespace-nowrap shrink-0 cursor-pointer ${
                          inputMode === 'weight_grams' ? 'is-active' : ''
                        }`}
                      >
                        بالوزن القائم (جرام)
                      </button>
                      <button
                        type="button"
                        data-active={inputMode === 'fixed_egp' ? 'true' : 'false'}
                        onClick={() => setInputMode('fixed_egp')}
                        className={`flex-1 whitespace-nowrap shrink-0 cursor-pointer ${
                          inputMode === 'fixed_egp' ? 'is-active' : ''
                        }`}
                      >
                        بمبلغ مقطوع (ج.م)
                      </button>
                    </div>

                    {inputMode === 'weight_grams' ? (
                      <div className="space-y-2">
                        <input
                          type="number"
                          value={grossWeightGramsInput}
                          onChange={(e) => setGrossWeightGramsInput(e.target.value)}
                          className="w-full h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3 text-sm font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                          placeholder="الوزن بالعلبة عالميزان بالجرام..."
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { lbl: 'ربع صافي', g: 250 + currentTareObj.tareGrams },
                            { lbl: 'نص صافي', g: 500 + currentTareObj.tareGrams },
                            { lbl: 'كيلو إلا ربع', g: 750 + currentTareObj.tareGrams },
                            { lbl: '1 كيلو صافي', g: 1000 + currentTareObj.tareGrams },
                          ].map((q) => (
                            <button
                              key={q.lbl}
                              type="button"
                              onClick={() => setGrossWeightGramsInput(String(q.g))}
                              className="px-2.5 py-1 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[10px] font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                            >
                              {q.lbl} ({q.g} جم)
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <input
                          type="number"
                          value={fixedEgpInput}
                          onChange={(e) => setFixedEgpInput(e.target.value)}
                          className="w-full h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3 text-sm font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                          placeholder="المبلغ المطلوب بالجنيه..."
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {[100, 150, 200, 300, 500].map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => setFixedEgpInput(String(amt))}
                              className="px-2.5 py-1 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[10px] font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                            >
                              بـ {amt} ج
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Live Net Weight & Price Readout */}
                  <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] p-3.5 flex flex-col justify-between gap-2.5">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">الوزن الصافي (خصم <span className="font-mono tabular-nums">{currentTareObj.tareGrams}</span> جم):</span>
                        <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] text-xs">
                          {netWeightGramsAfterTare} جم صافي
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs border-t border-[var(--md-sys-color-outline-variant)] pt-2">
                        <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">السعر الصافي:</span>
                        <span className="font-mono tabular-nums font-extrabold text-emerald-600 dark:text-emerald-400 text-base">
                          {singleLineCalculatedPrice} ج.م
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={handlePushSingleWeighedItemToCart}
                        className="h-9 px-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        + بيع مباشر للفاتورة
                      </button>
                      <button
                        type="button"
                        onClick={handleAddLineToMixedBox}
                        className="h-9 px-2.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-90 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        + أضف لعلبة المشكل
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Left Column: Cumulative Mixed Box Builder (5 cols) */}
              <div className="lg:col-span-5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 flex flex-col justify-between space-y-3">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                      تجميع علبة شرقي مشكل متعددة الفئات
                    </span>
                    {mixedBoxLines.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setMixedBoxLines([])}
                        className="text-[11px] font-semibold text-rose-700 dark:text-rose-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        تفريغ العلبة
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                    {mixedBoxLines.length === 0 ? (
                      <EmptyStateView
                        icon={<Scale className="h-5 w-5" />}
                        title="العلبة المشكلة فارغة"
                        description="اختر الصنف والوزن من الميزان على اليمين ثم أضف لعلبة المشكل"
                      />
                    ) : (
                      mixedBoxLines.map((line) => (
                        <div
                          key={line.id}
                          className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-[var(--md-sys-color-on-surface)] truncate text-[11px]">
                              {line.tierName}
                            </div>
                            <div className="text-[10px] font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                              {line.grams} جم صافي × {line.pricePerKg} ج/كجم
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                              {line.linePrice} ج.م
                            </span>
                            <button
                              type="button"
                              aria-label="حذف الصنف"
                              onClick={() =>
                                setMixedBoxLines((prev) => prev.filter((x) => x.id !== line.id))
                              }
                              className="text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="border-t border-[var(--md-sys-color-outline-variant)] pt-3 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    <span>
                      صافي العلبة: <span className="font-mono tabular-nums">{(totalMixedGrams / 1000).toFixed(3)}</span> كجم (فارغ{' '}
                      <span className="font-mono tabular-nums">{currentTareObj.tareGrams}</span> جم)
                    </span>
                    <span className="font-mono tabular-nums text-sm text-emerald-700 dark:text-emerald-400">{totalMixedPrice} ج.م</span>
                  </div>
                  <button
                    type="button"
                    onClick={handlePushMixedBoxToCart}
                    disabled={mixedBoxLines.length === 0}
                    className="w-full h-10 px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>إدراج علبة المشكل في الفاتورة (<span className="font-mono tabular-nums">{totalMixedPrice}</span> ج.م)</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              2. CUSTOM CAKES & REFUNDABLE STAND DEPOSIT TRACKER
             ================================================================ */}
          {activeTab === 'custom_cakes' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 pt-1">
              {/* Right Form: Custom Cake & Stand Deposit Builder (7 cols) */}
              <div className="lg:col-span-7 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3">
                <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                  <Cake className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>حجز تورتة مناسبات + فصل تأمين الاستاند المسترد عن المبيعات</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={cakeCustomerName}
                    onChange={(e) => setCakeCustomerName(e.target.value)}
                    placeholder="اسم العميل صاحب الحجز..."
                    className="h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                  <input
                    type="tel"
                    value={cakeCustomerPhone}
                    onChange={(e) => setCakeCustomerPhone(e.target.value)}
                    placeholder="رقم موبايل العميل..."
                    className="h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                  <input
                    type="text"
                    value={cakeDeliveryDate}
                    onChange={(e) => setCakeDeliveryDate(e.target.value)}
                    placeholder="موعد وساعة الاستلام..."
                    className="h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] block mb-1">
                      مقاس التورتة / عدد الأدوار:
                    </label>
                    <select
                      value={selectedCakeSizeId}
                      onChange={(e) => setSelectedCakeSizeId(e.target.value)}
                      className="w-full h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    >
                      {CAKE_SIZES.map((sz) => (
                        <option key={sz.id} value={sz.id}>
                          {sz.label} — ({sz.basePrice} ج.م)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] block mb-1">
                      الحشو الداخلي والنكهات:
                    </label>
                    <select
                      value={selectedCakeFlavor}
                      onChange={(e) => setSelectedCakeFlavor(e.target.value)}
                      className="w-full h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    >
                      {CAKE_FLAVORS.map((flv) => (
                        <option key={flv} value={flv}>
                          {flv}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                  <div className="sm:col-span-7">
                    <label className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] block mb-1">
                      عبارة الكتابة على التورتة بالشوكولاتة:
                    </label>
                    <input
                      type="text"
                      value={cakeInscription}
                      onChange={(e) => setCakeInscription(e.target.value)}
                      placeholder="مثال: Happy Birthday Karma..."
                      className="w-full h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <label className="h-10 flex items-center gap-2 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasEdiblePhoto}
                        onChange={(e) => setHasEdiblePhoto(e.target.checked)}
                        className="rounded accent-[var(--md-sys-color-primary)]"
                      />
                      <span>طباعة صورة شيت سكر (+85 ج)</span>
                    </label>
                  </div>
                </div>

                {/* Refundable Stand / Tray Deposit Selector */}
                <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                      <span>
                        تأمين عُهدة الاستاندات والصواني المسترد (أمانات عملاء):
                      </span>
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                    <div className="sm:col-span-8">
                      <select
                        value={selectedStandId}
                        onChange={(e) => setSelectedStandId(e.target.value)}
                        className="w-full h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                      >
                        {STAND_DEPOSIT_OPTIONS.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.label} {st.deposit > 0 ? `(تأمين مسترد: ${st.deposit} ج.م)` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-4 h-10 flex items-center justify-between bg-[var(--md-sys-color-surface-container-low)] rounded-2xl border border-[var(--md-sys-color-outline-variant)] px-3 text-xs">
                      <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">عربون التورتة:</span>
                      <input
                        type="number"
                        value={customCakeDepositInput}
                        onChange={(e) => setCustomCakeDepositInput(e.target.value)}
                        className="w-20 text-left font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 bg-transparent focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Summary & Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--md-sys-color-outline-variant)]">
                  <div className="text-xs flex flex-wrap items-center gap-2 text-[var(--md-sys-color-on-surface-variant)]">
                    <span>
                      إجمالي التورتة:{' '}
                      <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                        {calculatedTotalCakePrice} ج
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                      عربون مدفوع:{' '}
                      <strong className="font-mono tabular-nums">{parsedCakeDeposit} ج</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-rose-700 dark:text-rose-400 font-semibold">
                      متبقي للاستلام:{' '}
                      <strong className="font-mono tabular-nums">{calculatedCakeRemaining} ج</strong>
                    </span>
                    {currentStandObj.deposit > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                          تأمين استاند: <span className="font-mono tabular-nums">{currentStandObj.deposit}</span> ج
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCreateCakeReservation(true)}
                    className="h-10 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>
                      تسجيل الحجز وتحصيل العربون (<span className="font-mono tabular-nums">{parsedCakeDeposit + currentStandObj.deposit}</span> ج.م)
                    </span>
                  </button>
                </div>
              </div>

              {/* Left Column: Active Cake Reservations & Out-on-Loan Stands Tracker (5 cols) */}
              <div className="lg:col-span-5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                    سجل حجوزات التورت وعُهد الاستاندات (<span className="font-mono tabular-nums">{cakeReservations.length}</span>)
                  </span>
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
                  {cakeReservations.length === 0 ? (
                    <EmptyStateView
                      icon={<Cake className="h-5 w-5" />}
                      title="لا توجد حجوزات تورت حالياً"
                      description="سجّل حجز تورتة جديدة من النموذج المجاور لمتابعة العربون وعُهدة الاستاندات"
                    />
                  ) : (
                    cakeReservations.map((rec) => (
                      <div
                        key={rec.id}
                        className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-3 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                            <span className="font-mono tabular-nums">{rec.orderCode}</span> — {rec.customerName}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums font-medium text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                            {rec.deliveryDateTime}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                          {rec.cakeSizeLabel} · «{rec.inscriptionText}»
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] pt-2 border-t border-[var(--md-sys-color-outline-variant)] font-mono tabular-nums">
                          <span className="text-[var(--md-sys-color-on-surface-variant)]">
                            الإجمالي: <b className="text-[var(--md-sys-color-on-surface)]">{rec.totalCakePrice} ج</b> · عربون: <b className="text-[var(--md-sys-color-on-surface)]">{rec.depositPaid} ج</b>{' '}
                            · متبقي:{' '}
                            <b className="text-rose-700 dark:text-rose-400">{rec.remainingBalance} ج</b>
                          </span>
                          {rec.standDepositAmount > 0 && (
                            <StatusIndicator
                              tone={rec.standReturned ? 'success' : 'warning'}
                              label={
                                rec.standReturned
                                  ? 'تم رد الاستاند والتأمين'
                                  : `عهدة استاند: ${rec.standDepositAmount} ج`
                              }
                            />
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => printCustomCakeTicket80mm(rec)}
                            className="h-8 px-3 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-all"
                          >
                            <Printer className="h-3 w-3" />
                            <span>طباعة إيصال وأمر الشيف</span>
                          </button>

                          {rec.remainingBalance > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const matchedPartyCandles =
                                  rec.partyAddons.length > 0
                                    ? findCatalogProduct(
                                        ['SWT-PARTY-CANDLES'],
                                        ['باكدج احتفال', 'شمعة', 'شموع']
                                      )
                                    : undefined;
                                onAddQuickItemToCart({
                                  nameAr: `تحصيل متبقي تسليم تورتة (${rec.orderCode} - ${rec.customerName})`,
                                  price: rec.remainingBalance,
                                  unit: 'تسليم نهائي للعميل',
                                  notes: `تسليم حجز ${rec.orderCode} — كان مدفوع عربون ${rec.depositPaid}ج من إجمالي ${rec.totalCakePrice}ج`,
                                  customerName: rec.customerName,
                                  customerPhone: rec.customerPhone,
                                  ...(matchedPartyCandles
                                    ? {
                                        components: [
                                          {
                                            productId: matchedPartyCandles.id,
                                            quantity: 1,
                                            label: rec.partyAddons.join(' + '),
                                          },
                                        ],
                                        partialCostEstimated: true,
                                      }
                                    : {}),
                                });
                                saveCakeReservations(
                                  cakeReservations.map((x) =>
                                    x.id === rec.id
                                      ? { ...x, remainingBalance: 0, status: 'delivered' }
                                      : x
                                  )
                                );
                                advanceCakeDepositInLedger(rec.id, 'cake', 'applied');
                                showToast(`تم إدراج المتبقي (${rec.remainingBalance} ج.م) في الفاتورة`);
                              }}
                              className="h-8 px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                            >
                              تحصيل المتبقي (<span className="font-mono tabular-nums">{rec.remainingBalance}</span> ج)
                            </button>
                          )}

                          {rec.standDepositAmount > 0 && !rec.standReturned && (
                            <button
                              type="button"
                              onClick={() => {
                                saveCakeReservations(
                                  cakeReservations.map((x) =>
                                    x.id === rec.id ? { ...x, standReturned: true } : x
                                  )
                                );
                                advanceCakeDepositInLedger(rec.id, 'stand', 'refunded');
                                showToast(
                                  `تم استلام (${rec.standName}) سليم ورد مبلغ التأمين (${rec.standDepositAmount} ج.م) من حساب الأمانات`
                                );
                              }}
                              className="h-8 px-3 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                            >
                              استلام الاستاند ورد التأمين (<span className="font-mono tabular-nums">{rec.standDepositAmount}</span> ج)
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              3. FACTORY TRAY CONVERSION & UPCYCLING / RE-WORK ENGINE
             ================================================================ */}
          {activeTab === 'tray_upcycle' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 pt-1">
              {/* Right Column: Factory Tray Receiver with Syrup Moisture Allowance (6 cols) */}
              <div className="lg:col-span-6 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3">
                <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                  <PackageCheck className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>
                    1. استلام صاجات الشرقي من المعمل (تحويل الصاج لكيلو + سماحية تبخير <span className="font-mono tabular-nums">2.5%</span>)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    value={selectedTrayName}
                    onChange={(e) => setSelectedTrayName(e.target.value)}
                    className="sm:col-span-3 h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  >
                    <option value="صاج بسبوسة سمن بلدي بالبندق">
                      صاج بسبوسة سمن بلدي بالبندق (متوسط 4.25 كجم)
                    </option>
                    <option value="صاج كنافة أساور وبورمة فستق حلبي">
                      صاج كنافة أساور وبورمة فستق حلبي (متوسط 3.80 كجم)
                    </option>
                    <option value="صاج بقلاوة تركي مورقة بالمكسرات">
                      صاج بقلاوة تركي مورقة بالمكسرات (متوسط 4.00 كجم)
                    </option>
                    <option value="صاج رموش الست وصوابع زينب">
                      صاج رموش الست وصوابع زينب (متوسط 4.50 كجم)
                    </option>
                  </select>

                  <div>
                    <label className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] block mb-1">
                      عدد الصاجات المستلمة:
                    </label>
                    <input
                      type="number"
                      value={traysCountInput}
                      onChange={(e) => setTraysCountInput(e.target.value)}
                      className="w-full h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] block mb-1">
                      وزن الصاج الصافي (كجم):
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      value={netKgPerTrayInput}
                      onChange={(e) => setNetKgPerTrayInput(e.target.value)}
                      className="w-full h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={handleRecordTrayReceipt}
                      className="w-full h-10 px-3 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      + استلام في ثلاجة الفرع
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {trayLogs.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                          <span className="font-mono tabular-nums">{t.traysCount}×</span> {t.trayTypeName}
                        </span>
                        <span className="text-[var(--md-sys-color-on-surface-variant)] mr-2 font-mono tabular-nums">({t.timestamp})</span>
                      </div>
                      <div className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                        صافي {t.totalNetKg} كجم · سماحية: {t.moistureAllowanceGrams} جم
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Left Column: Upcycling / Re-work Engine (6 cols) */}
              <div className="lg:col-span-6 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3">
                <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  <span>
                    2. محرك إعادة التدوير والتصنيع الداخلي (تحويل الكسر لكاسات وطواجن رابحة)
                  </span>
                </div>

                <div className="space-y-3">
                  <select
                    value={selectedUpcycleId}
                    onChange={(e) => setSelectedUpcycleId(e.target.value)}
                    className="w-full h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  >
                    {UPCYCLING_RECIPES.map((r) => (
                      <option key={r.id} value={r.id}>
                        تحويل ({r.sourceName}) إلى ({r.outputName} - يباع بـ {r.sellPricePerUnit} ج)
                      </option>
                    ))}
                  </select>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                    <div className="sm:col-span-5">
                      <label className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] block mb-1">
                        وزن الكسر المتاح (جرام):
                      </label>
                      <input
                        type="number"
                        value={upcycleSourceGramsInput}
                        onChange={(e) => setUpcycleSourceGramsInput(e.target.value)}
                        className="w-full h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                      />
                    </div>
                    <div className="sm:col-span-7 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] p-3 text-[11px] space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">ينتج عدد عبوات جاهزة:</span>
                        <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                          {producedUpcycleUnits} كاس / طاجن
                        </span>
                      </div>
                      {canViewProfits && (
                        <div className="flex justify-between border-t border-[var(--md-sys-color-outline-variant)] pt-1.5">
                          <span className="text-[var(--md-sys-color-on-surface-variant)]">
                            صافي الربح المسترد (تكلفة إضافية <span className="font-mono tabular-nums">{totalExtraCost}</span> ج):
                          </span>
                          <span className="font-mono tabular-nums font-bold text-emerald-400">
                            +{netRecoveredProfit} ج.م
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleExecuteUpcycling(false)}
                      className="flex-1 h-10 px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      اعتماد أمر التدوير وإضافته (<span className="font-mono tabular-nums">{producedUpcycleUnits}</span> قطعة)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExecuteUpcycling(true)}
                      className="h-10 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      + بيع كاس الآن للفاتورة
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              4. SEBOU' BONBONNIERE & SEASONAL KAHK / MAWLID ASSORTMENT
             ================================================================ */}
          {activeTab === 'sebou_seasons' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 pt-1">
              {/* Right Column: Sebou' & Wedding Bonbonniere Assembler (6 cols) */}
              <div className="lg:col-span-6 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3">
                <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                  <Gift className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>1. تجميع بوكسات وبونبونيرات السبوع والأفراح والشوكولاتة</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={sebouBabyName}
                    onChange={(e) => setSebouBabyName(e.target.value)}
                    placeholder="اسم المولود / العروسين على الكارت..."
                    className="h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                  <select
                    value={sebouGenderTheme}
                    onChange={(e) => setSebouGenderTheme(e.target.value)}
                    className="h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  >
                    <option value="مولود ولد (شريط لبني وذهبي)">
                      مولود ولد (شريط لبني وذهبي)
                    </option>
                    <option value="مولودة بنت (شريط روز وذهبي)">
                      مولودة بنت (شريط روز وذهبي)
                    </option>
                    <option value="خطوبة وزفاف (أبيض وذهبي)">
                      خطوبة وزفاف (أبيض وذهبي)
                    </option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <select
                    value={sebouBoxStyle.label}
                    onChange={(e) => {
                      const val = e.target.value;
                      const cost = val.includes('كريستال') ? 35 : val.includes('قطيفة') ? 45 : 20;
                      setSebouBoxStyle({ label: val, unitBoxCost: cost });
                    }}
                    className="h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  >
                    <option value="بونبونيرة أكريليك كريستال بالشمعة">
                      بونبونيرة أكريليك كريستال بالشمعة (35 ج)
                    </option>
                    <option value="علبة قطيفة ملكي محفورة بالاسم">
                      علبة قطيفة ملكي محفورة بالاسم (45 ج)
                    </option>
                    <option value="علبة سبوع ديزني مطبوعة + كيس أورجانزا">
                      علبة سبوع ديزني + أورجانزا (20 ج)
                    </option>
                  </select>

                  <select
                    value={sebouFilling.label}
                    onChange={(e) => {
                      const val = e.target.value;
                      const cost = val.includes('5 قطع') ? 75 : 50;
                      setSebouFilling({ label: val, unitFillCost: cost });
                    }}
                    className="h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  >
                    <option value="3 قطع شوكولاتة بلجيكي + لوز وملبن ملبس وحمص">
                      3 قطع شوكولاتة بلجيكي + لوز وملبن ملبس (50 ج)
                    </option>
                    <option value="5 قطع شوكولاتة سويسري بالبندق + بندق ولوز ملبس">
                      5 قطع شوكولاتة بالبندق + بندق ملبس فاخر (75 ج)
                    </option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] rounded-2xl p-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">العدد المطلوب:</span>
                    <input
                      type="number"
                      value={sebouQtyInput}
                      onChange={(e) => setSebouQtyInput(e.target.value)}
                      className="w-20 h-9 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-2 text-xs font-mono tabular-nums font-bold text-center text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                    <span className="text-xs font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                      × {singleSebouPrice} ج ={' '}
                      <strong className="text-[var(--md-sys-color-on-surface)]">
                        {totalSebouOrderPrice} ج.م
                      </strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAddQuickItemToCart({
                        nameAr: `طلبية سبوع / مناسبات (${parsedSebouQty}× ${sebouBoxStyle.label})`,
                        price: totalSebouOrderPrice,
                        unit: `${parsedSebouQty} علبة مجمعة (${singleSebouPrice}ج للواحدة)`,
                        notes: `${sebouGenderTheme} • الكارت: (${sebouBabyName}) • الحشو: ${sebouFilling.label}`,
                      });
                      showToast(`تم إضافة طلبية السبوع (${parsedSebouQty} علبة) للفاتورة`);
                    }}
                    className="h-9 px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    + إضافة للفاتورة
                  </button>
                </div>
              </div>

              {/* Left Column: Seasonal Kahk El-Eid & Mawlid Box Assembler (6 cols) */}
              <div className="lg:col-span-6 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3">
                <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                  <Gift className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>
                    2. تجميع علب المواسم (كحك العيد بالسمن البلدي / حلاوة المولد)
                  </span>
                </div>

                <input
                  type="text"
                  value={seasonBoxTitle}
                  onChange={(e) => setSeasonBoxTitle(e.target.value)}
                  className="w-full h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-center">
                  {[
                    { lbl: 'باكت كحك سادة', val: kahkPlainPacks, set: setKahkPlainPacks },
                    { lbl: 'باكت كحك ملبن/عجمية', val: kahkMalbanPacks, set: setKahkMalbanPacks },
                    { lbl: 'باكت بيتي فور لوكس', val: petitFourPacks, set: setPetitFourPacks },
                    { lbl: 'باكت غريبة فستق', val: ghorayebaPacks, set: setGhorayebaPacks },
                    { lbl: 'باكت بسكويت نشادر', val: biscuitPacks, set: setBiscuitPacks },
                  ].map((pk) => (
                    <div
                      key={pk.lbl}
                      className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-2.5 flex flex-col justify-between space-y-2"
                    >
                      <div className="text-[10px] font-semibold text-[var(--md-sys-color-on-surface-variant)] leading-snug">
                        {pk.lbl}
                      </div>
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => pk.set(Math.max(0, pk.val - 1))}
                          className="h-7 w-7 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold text-[var(--md-sys-color-on-surface)] cursor-pointer transition-colors"
                        >
                          -
                        </button>
                        <span className="font-mono tabular-nums text-xs font-bold text-[var(--md-sys-color-on-surface)] min-w-[16px]">{pk.val}</span>
                        <button
                          type="button"
                          onClick={() => pk.set(pk.val + 1)}
                          className="h-7 w-7 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold cursor-pointer transition-all"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] rounded-2xl p-3">
                  <div className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                    إجمالي العلبة: <b className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">{totalSeasonPacks}</b> باكت (<span className="font-mono tabular-nums">{totalSeasonWeightKg}</span> كجم
                    صافي) ={' '}
                    <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {calculatedSeasonBoxPrice} ج.م
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (totalSeasonPacks <= 0) return;
                      const fallbackSeasonalBox = findCatalogProduct(
                        ['SWT-KAHK-EID-2KG', 'MILL-BISCUITS-KAHK-KG'],
                        ['كحك', 'بيتي فور', 'بسكويت']
                      );
                      const packSpecs = [
                        {
                          packs: kahkPlainPacks,
                          label: 'كحك سادة',
                          skus: ['SWT-KAHK-PLAIN-KG'],
                          keywords: ['كحك سادة'],
                        },
                        {
                          packs: kahkMalbanPacks,
                          label: 'كحك ملبن/عجمية',
                          skus: ['SWT-KAHK-MALBAN-KG'],
                          keywords: ['كحك ملبن', 'عجمية'],
                        },
                        {
                          packs: petitFourPacks,
                          label: 'بيتي فور لوكس',
                          skus: ['SWT-PETIT-FOUR-KG', 'MILL-PETIT-FOUR-KG'],
                          keywords: ['بيتي فور'],
                        },
                        {
                          packs: ghorayebaPacks,
                          label: 'غريبة فستق',
                          skus: ['SWT-GHORAYEBA-KG', 'MILL-GHORAYEBA-KG'],
                          keywords: ['غريبة'],
                        },
                        {
                          packs: biscuitPacks,
                          label: 'بسكويت نشادر',
                          skus: ['SWT-BISCUIT-KG', 'MILL-BISCUITS-KAHK-KG'],
                          keywords: ['بسكويت'],
                        },
                      ];
                      const seasonalComponents = packSpecs.flatMap((spec) => {
                        if (spec.packs <= 0) return [];
                        const dedicated = findCatalogProduct(
                          spec.skus,
                          spec.keywords,
                          ['SWT-KAHK-EID-2KG']
                        );
                        const resolved = dedicated || fallbackSeasonalBox;
                        if (!resolved) return [];
                        return [
                          {
                            productId: resolved.id,
                            quantity: gramsToProductStockQty(spec.packs * 250, resolved),
                            label: `${spec.packs}× ${spec.label}`,
                          },
                        ];
                      });
                      onAddQuickItemToCart({
                        nameAr: `${seasonBoxTitle} (${totalSeasonWeightKg} كجم - ${totalSeasonPacks} باكت)`,
                        price: calculatedSeasonBoxPrice,
                        unit: `علبة موسمية مجمعة (${totalSeasonPacks} باكت)`,
                        notes: `المكونات: ${kahkPlainPacks} كحك سادة + ${kahkMalbanPacks} كحك ملبن + ${petitFourPacks} بيتي فور + ${ghorayebaPacks} غريبة + ${biscuitPacks} بسكويت`,
                        ...(seasonalComponents.length > 0
                          ? { components: seasonalComponents }
                          : {}),
                      });
                      showToast('تم إضافة العلبة الموسمية المجمعة للفاتورة وخصم الباكتات');
                    }}
                    className="h-9 px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    + إدراج العلبة بالفاتورة
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              5. GELATO SCOOP BUILDER & AFTER-10PM BAKERY HAPPY HOUR
             ================================================================ */}
          {activeTab === 'gelato_bakery' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 pt-1">
              {/* Right Column: Gelato Scoop & Thermal Box Builder (7 cols) */}
              <div className="lg:col-span-7 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3">
                <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                  <IceCream className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>
                    1. ركن الآيس كريم والجلاتو الإيطالي (خصم البولة <span className="font-mono tabular-nums">85</span> جم من حوض الثلاجة)
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { label: 'بولة واحدة (85 جم)', scoops: 1, basePrice: 65 },
                    { label: 'بولتين جلاتو (170 جم)', scoops: 2, basePrice: 115 },
                    { label: '3 بولات جامبو (255 جم)', scoops: 3, basePrice: 160 },
                    { label: 'علبة فوم حراري 1 كيلو', scoops: 12, basePrice: 480 },
                  ].map((srv) => (
                    <button
                      key={srv.label}
                      type="button"
                      onClick={() => setGelatoServing(srv)}
                      className={`p-2.5 rounded-2xl border text-right transition-all cursor-pointer ${
                        gelatoServing.label === srv.label
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                      }`}
                    >
                      <div className="text-[11px] font-bold">{srv.label}</div>
                      <div className={`text-[10px] font-mono tabular-nums font-semibold mt-1 ${
                        gelatoServing.label === srv.label ? 'text-emerald-200 dark:text-emerald-300' : 'text-[var(--md-sys-color-on-surface-variant)]'
                      }`}>
                        {srv.basePrice} ج.م
                      </div>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    'مانجو عويس طبيعي',
                    'فانيليا مدغشقر',
                    'شوكولاتة بلجيكي دارك',
                    'فراولة وتشيز كيك',
                    'فستق حلبي إيطالي (+20ج)',
                    'لوتس كراميل (+15ج)',
                  ].map((flv) => {
                    const active = selectedGelatoFlavors.includes(flv);
                    return (
                      <button
                        key={flv}
                        type="button"
                        onClick={() =>
                          setSelectedGelatoFlavors((prev) =>
                            prev.includes(flv) ? prev.filter((x) => x !== flv) : [...prev, flv]
                          )
                        }
                        className={`h-8 px-3 rounded-full text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                        }`}
                      >
                        {active ? 'محدد: ' : '+ '}
                        {flv}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setGelatoConeType({ label: 'بسكويت وافل مخبوز طازج بالفرع', extra: 15 })
                      }
                      className={`h-9 px-3.5 rounded-full text-[11px] font-semibold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        gelatoConeType.extra > 0
                          ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
                      }`}
                    >
                      بسكويت وافل طازج (+15 ج)
                    </button>
                    <button
                      type="button"
                      onClick={() => setGelatoConeType({ label: 'كوباية ومعلقة', extra: 0 })}
                      className={`h-9 px-3.5 rounded-full text-[11px] font-semibold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        gelatoConeType.extra === 0
                          ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
                      }`}
                    >
                      كوباية عادية (0 ج)
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const matchedGelato = findCatalogProduct(
                        ['SWT-GELATO-SCOOP'],
                        ['جلاتو', 'آيس كريم']
                      );
                      const scoopsCount = Math.max(1, gelatoServing.scoops);
                      onAddQuickItemToCart({
                        nameAr: `${gelatoServing.label} — ${gelatoConeType.label}`,
                        price: finalGelatoPrice,
                        unit: `خصم ${gelatoServing.scoops * 85} جم من حوض الجلاتو`,
                        notes: `النكهات: ${selectedGelatoFlavors.join(' + ')}`,
                        ...(matchedGelato
                          ? {
                              source: {
                                productId: matchedGelato.id,
                                quantity: scoopsCount,
                                unitPrice: roundMoney(finalGelatoPrice / scoopsCount),
                              },
                            }
                          : {}),
                      });
                      showToast('تم إضافة طلب الجلاتو للفاتورة وخصم الجرامات من الحوض');
                    }}
                    className="h-9 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    + إضافة للفاتورة (<span className="font-mono tabular-nums">{finalGelatoPrice}</span> ج.م)
                  </button>
                </div>
              </div>

              {/* Left Column: After-10PM Bakery Happy Hour Discount (5 cols) */}
              <div className="lg:col-span-5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                    <span>
                      2. التسعير المسائي للمخبوزات الطازجة (Happy Hour)
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    المخبوزات الطازجة (كرواسون، باتيه، دانيش، ساليزون) صلاحيتها يوم واحد؛ فعّل خصم
                    آخر السهرة لتصريف إنتاج اليوم بالكامل بـ <strong className="text-[var(--md-sys-color-on-surface)]">صفر هالك</strong>.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { pct: 0, lbl: 'السعر العادي (0%)' },
                    { pct: 30, lbl: 'خصم السهرة 30%' },
                    { pct: 50, lbl: 'تصفية الليل 50%' },
                  ].map((opt) => (
                    <button
                      key={opt.pct}
                      type="button"
                      onClick={() => {
                        setBakeryHappyHourPct(opt.pct);
                        if (onApplyBakeryHappyHourDiscount) {
                          onApplyBakeryHappyHourDiscount(opt.pct);
                        }
                        showToast(
                          opt.pct > 0
                            ? `تم تفعيل خصم المخبوزات المسائي (${opt.pct}%) على الفاتورة الحالية`
                            : 'تمت العودة للسعر الصباحي العادي للمخبوزات'
                        );
                      }}
                      className={`h-10 px-2 rounded-full border text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        bakeryHappyHourPct === opt.pct
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                      }`}
                    >
                      {opt.lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
