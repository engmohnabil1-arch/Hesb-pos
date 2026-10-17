import React, { useState, useMemo } from 'react';
import {
  Flame,
  Sparkles,
  Gift,
  Award,
  Plus,
  Check,
  X,
  Users,
  Phone,
  Coins,
  Tag,
  Percent,
  ShoppingBag,
  Search,
} from 'lucide-react';
import {
  Product,
  CartItem,
  Currency,
  Dialect,
  BusinessActivityMode,
} from '../types';
import { formatCurrency } from '../utils/formatters';

export interface LoyaltyCustomerAccount {
  id: string;
  name: string;
  phone: string;
  points: number; // 10 points = 1 EGP cashback
  totalSpent: number;
  visitsCount: number;
  tier: 'platinum' | 'gold' | 'silver';
  favoriteItemName?: string;
}

export const INITIAL_LOYALTY_CUSTOMERS: LoyaltyCustomerAccount[] = [
  {
    id: 'loy-1',
    name: 'م. طارق عبد العزيز',
    phone: '01012345678',
    points: 850, // 85 EGP cashback
    totalSpent: 4250,
    visitsCount: 18,
    tier: 'platinum',
    favoriteItemName: 'سبانش لاتيه بارد',
  },
  {
    id: 'loy-2',
    name: 'د. سارة المنشاوي',
    phone: '01123456789',
    points: 520, // 52 EGP cashback
    totalSpent: 2600,
    visitsCount: 11,
    tier: 'gold',
    favoriteItemName: 'لاتيه فانيليا + كرواسون',
  },
  {
    id: 'loy-3',
    name: 'أستاذ كريم الشاذلي',
    phone: '01234567890',
    points: 340, // 34 EGP cashback
    totalSpent: 1700,
    visitsCount: 7,
    tier: 'gold',
    favoriteItemName: 'بن كولومبي سوبريمو',
  },
  {
    id: 'loy-4',
    name: 'أستاذة نهى جمال',
    phone: '01555667788',
    points: 190, // 19 EGP cashback
    totalSpent: 950,
    visitsCount: 4,
    tier: 'silver',
    favoriteItemName: 'تشيز كيك لوتس',
  },
];

interface ComboDealsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'combos' | 'timed_promos' | 'loyalty';
  products: Product[];
  currency: Currency;
  dialect: Dialect;
  businessType?: BusinessActivityMode;
  canViewCustomerDatabase?: boolean;
  loyaltyCustomers: LoyaltyCustomerAccount[];
  onAddLoyaltyCustomer: (customer: LoyaltyCustomerAccount) => void;
  onSelectLoyaltyCustomerForCart: (
    customer: LoyaltyCustomerAccount,
    redeemCashbackNow: boolean
  ) => void;
  onApplyComboToCart: (params: {
    comboTitle: string;
    items: CartItem[];
    discountPercent: number;
  }) => void;
  onApplyTimedPromoDiscount?: (params: {
    promoTitle: string;
    discountPercent: number;
  }) => void;
}

export interface TimedPromoCampaign {
  id: string;
  title: string;
  discountPercent: number;
  timeWindow: string;
  validUntil: string;
  isActive: boolean;
  targetLabel: string;
}

export const ComboDealsModal: React.FC<ComboDealsModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'combos',
  products,
  currency,
  dialect,
  businessType = 'restaurant_cafe',
  canViewCustomerDatabase = true,
  loyaltyCustomers,
  onAddLoyaltyCustomer,
  onSelectLoyaltyCustomerForCart,
  onApplyComboToCart,
  onApplyTimedPromoDiscount,
}) => {
  const [activeTab, setActiveTab] = useState<'combos' | 'timed_promos' | 'loyalty'>(initialTab);
  const [loyaltySearch, setLoyaltySearch] = useState('');
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustBonusPoints, setNewCustBonusPoints] = useState<number>(100);

  // Timed Promotions / Happy Hour Campaigns State
  const defaultTimedPromos = useMemo<TimedPromoCampaign[]>(() => {
    const isFashion = businessType === 'retail_fashion';
    const isSupermarket = businessType === 'supermarket';
    const isProduce = businessType === 'produce_market';
    const isSalon = businessType === 'beauty_salon';
    const isPerfumery = businessType === 'perfumery';
    const isElectrical = businessType === 'electrical_hardware';
    const isBookstore = businessType === 'bookstore_stationary';
    const isGym = businessType === 'gym_fitness' || businessType === 'general_commercial';
    const isRoastery = businessType === 'coffee_mill_only';

    return [
      {
        id: 'tp-1',
        title: isProduce
          ? 'عرض طازج مزرعة الصباح (خضار وفاكهة فرز أول)'
          : isSalon
          ? 'خصم الساعات الصباحية على باقات العناية والصبغة'
          : isPerfumery
          ? 'خصم خاص على تركيبات الإكسترايت والزيوت السويسرية'
          : isFashion
          ? 'خصم نهاية الأسبوع على جميع الموديلات'
          : isSupermarket
          ? 'عروض التوفير اليومية (ساعة الذروة)'
          : isElectrical
          ? 'خصم خاص لتوريدات التشطيبات والكميات'
          : isBookstore
          ? 'خصم موسم الدراسة والكتب الخارجية'
          : isGym
          ? 'خصم الاشتراك الصباحي وتجديد العضويات'
          : isRoastery
          ? 'عرض التحميص الطازج الصباحي'
          : 'عرض الساعات السعيدة (Happy Hour)',
        discountPercent: 15,
        timeWindow: 'يومياً من 10:00 ص إلى 04:00 م',
        validUntil: '2026-12-31',
        isActive: true,
        targetLabel: 'جميع أصناف الفاتورة',
      },
      {
        id: 'tp-2',
        title: isProduce
          ? 'مهرجان نهاية الأسبوع للخضار والفاكهة والكراتين'
          : isSalon
          ? 'عرض العروسة والصحبة (خصم باقات VIP والبروتين)'
          : isPerfumery
          ? 'مهرجان العطور الشرقية والفرنسية الأسبوعي'
          : isFashion
          ? 'تصفية الموسم (خصم إضافي فوري)'
          : isSupermarket
          ? 'مهرجان تحطيم الأسعار الأسبوعي'
          : isElectrical
          ? 'خصم نقدي خاص للمهندسين والمقاولين'
          : isBookstore
          ? 'خصم تصوير المذكرات والكميات للطلاب'
          : isGym
          ? 'عرض الصحاب (خصم باقات الـ VIP والـ PT)'
          : 'عرض نهاية الأسبوع (Weekend Promo)',
        discountPercent: 20,
        timeWindow: 'الخميس والجمعة طوال اليوم',
        validUntil: '2026-12-31',
        isActive: true,
        targetLabel: 'الفواتير النقدية والإلكترونية',
      },
    ];
  }, [businessType]);

  const [timedPromos, setTimedPromos] = useState<TimedPromoCampaign[]>(() => {
    try {
      const saved = localStorage.getItem(`hesba_timed_promos_${businessType}`);
      if (saved) return JSON.parse(saved);
    } catch (_e) {}
    return defaultTimedPromos;
  });

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(`hesba_timed_promos_${businessType}`);
      if (saved) {
        setTimedPromos(JSON.parse(saved));
      } else {
        setTimedPromos(defaultTimedPromos);
      }
    } catch (_e) {
      setTimedPromos(defaultTimedPromos);
    }
  }, [businessType, defaultTimedPromos]);

  const [newPromoTitle, setNewPromoTitle] = useState('');
  const [newPromoDisc, setNewPromoDisc] = useState<number>(10);
  const [newPromoWindow, setNewPromoWindow] = useState('طوال اليوم');
  const [newPromoValidUntil, setNewPromoValidUntil] = useState('2026-12-31');

  const handleAddTimedPromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPromoTitle.trim() || newPromoDisc <= 0) return;
    const created: TimedPromoCampaign = {
      id: `tp-${Date.now()}`,
      title: newPromoTitle.trim(),
      discountPercent: Math.min(90, Math.max(1, Number(newPromoDisc))),
      timeWindow: newPromoWindow.trim() || 'طوال اليوم',
      validUntil: newPromoValidUntil || '2026-12-31',
      isActive: true,
      targetLabel: 'جميع أصناف النشاط',
    };
    const next = [created, ...timedPromos];
    setTimedPromos(next);
    try {
      localStorage.setItem(`hesba_timed_promos_${businessType}`, JSON.stringify(next));
    } catch (_e) {}
    setNewPromoTitle('');
    setNewPromoDisc(10);
  };

  const handleToggleTimedPromo = (id: string) => {
    const next = timedPromos.map((p) =>
      p.id === id ? { ...p, isActive: !p.isActive } : p
    );
    setTimedPromos(next);
    try {
      localStorage.setItem(`hesba_timed_promos_${businessType}`, JSON.stringify(next));
    } catch (_e) {}
  };

  // Custom Combo Builder State
  const [customItem1Id, setCustomItem1Id] = useState<string>(products[0]?.id || '');
  const [customItem2Id, setCustomItem2Id] = useState<string>(products[1]?.id || products[0]?.id || '');
  const [customDealType, setCustomDealType] = useState<'bundle_20' | 'bogo_33' | 'happy_hour_15'>('bundle_20');

  React.useEffect(() => {
    if (products.length > 0) {
      if (!products.some((p) => p.id === customItem1Id)) {
        setCustomItem1Id(products[0].id);
      }
      if (!products.some((p) => p.id === customItem2Id)) {
        setCustomItem2Id(products[1]?.id || products[0].id);
      }
    }
  }, [products, customItem1Id, customItem2Id]);

  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Dynamically build smart combos from actual store products
  const smartCombos = useMemo(() => {
    if (products.length === 0) return [];
    const p0 = products[0];
    const p1 = products[1] || products[0];
    const p2 = products[2] || products[0];
    const p3 = products[3] || products[1] || products[0];

    const isFashion = businessType === 'retail_fashion';
    const isSupermarket = businessType === 'supermarket';
    const isProduce = businessType === 'produce_market';
    const isSalon = businessType === 'beauty_salon';
    const isPerfumery = businessType === 'perfumery';
    const isElectrical = businessType === 'electrical_hardware';
    const isBookstore = businessType === 'bookstore_stationary';
    const isGym = businessType === 'gym_fitness' || businessType === 'general_commercial';
    const isRoastery = businessType === 'coffee_mill_only';

    const list = [
      {
        id: 'combo-morning',
        badge: '🔥 الأكثر طلباً',
        title: isProduce
          ? 'شنطة خضار وفاكهة البيت الطازجة (صنفين بخصم خاص)'
          : isSalon
          ? 'باقة التجميل والعناية المتكاملة (خدمتين بخصم فوري)'
          : isPerfumery
          ? 'ثنائي العطور الفاخرة (زجاجتين بخصم خاص)'
          : isFashion
          ? 'باقة الإطلالة الكاملة (قطعتين بخصم خاص)'
          : isSupermarket
          ? 'عرض التوفير الأساسي للبيت'
          : isElectrical
          ? 'باقة تأسيس الكهرباء والتشطيب (صنفين بخصم خاص)'
          : isBookstore
          ? 'باقة الدراسة والمكتبة المتكاملة'
          : isGym
          ? 'باقة البطل (اشتراك + مكمل / جلسة InBody)'
          : isRoastery
          ? 'توليفة المزاج الملكي (بن فاخر + تحويجة)'
          : 'كومبو الصباح الملكي (مشروب + مخبوزات/صنف)',
        description: `اشترِ (${p0.nameEg}) مع (${(isFashion ? p1 : p2).nameEg}) بخصم باقة 20% فوري`,
        items: [
          { product: p0, quantity: 1, notes: 'ضمن عرض الباقة 🔥' },
          { product: isFashion ? p1 : p2, quantity: 1, notes: 'ضمن عرض الباقة 🔥' },
        ] as CartItem[],
        discountPercent: 20,
      },
      {
        id: 'combo-bogo',
        badge: '🎁 عرض 2 + 1 مجاناً (BOGO)',
        title: `عرض التوفير (2 + 1 مجاناً على ${p1.nameEg})`,
        description: `اشترِ وحدتين من (${p1.nameEg}) واحصل على الثالثة مجاناً (خصم يعادل 33%)`,
        items: [
          {
            product: p1,
            quantity: 3,
            notes: 'عرض BOGO (2 + 1 مجاناً) 🎁',
          },
        ] as CartItem[],
        discountPercent: 33,
      },
      {
        id: 'combo-vip-box',
        badge: '👑 باقة التوفير الكبرى',
        title: isProduce
          ? 'بوكس الفواكه والخضار الملكي للأسبوع (3 أصناف فرز أول)'
          : isSalon
          ? 'باقة العروسة / العريس الملكية VIP (3 جلسات وخدمات)'
          : isPerfumery
          ? 'بوكس الإهداء الملكي (3 عطور ومسك فاخر)'
          : isFashion
          ? 'بوكس الهدايا الملكي (3 قطع مختارة)'
          : isSupermarket
          ? 'كرتونة التوفير الشهرية (3 سلع أساسية)'
          : isElectrical
          ? 'باقة المقاول والتشطيب الشاملة (3 أصناف)'
          : isBookstore
          ? 'شنطة الأدوات المكتبية والمدرسية الشاملة (3 أصناف)'
          : isGym
          ? 'باقة اللياقة الشاملة VIP (3 خدمات/منتجات)'
          : isRoastery
          ? 'بوكس الضيافة والتحميص الملكي (3 أصناف)'
          : 'بوكس الضيافة والسهرة (3 أصناف مميزة)',
        description: `تشكيلة (${p0.nameEg} + ${p1.nameEg} + ${p3.nameEg}) بخصم باقة 25%`,
        items: [
          { product: p0, quantity: 1, notes: 'باقة التوفير 👑' },
          { product: p1, quantity: 1, notes: 'باقة التوفير 👑' },
          { product: p3, quantity: 1, notes: 'باقة التوفير 👑' },
        ] as CartItem[],
        discountPercent: 25,
      },
      {
        id: 'combo-happy-hour',
        badge: '⚡ عرض الخصم الفوري',
        title: `عرض خاص على (${p0.nameEg}) — وحدتين`,
        description: 'خصم ترويجي تلقائي 15% بدون الحاجة لباسورد المدير',
        items: [
          {
            product: p0,
            quantity: 2,
            notes: 'عرض خاص ⚡',
          },
        ] as CartItem[],
        discountPercent: 15,
      },
    ];

    return list.map((c) => {
      const originalTotal = c.items.reduce(
        (sum, it) => sum + it.product.price * it.quantity,
        0
      );
      const savings = Number(((originalTotal * c.discountPercent) / 100).toFixed(2));
      const netPrice = Number((originalTotal - savings).toFixed(2));
      return { ...c, originalTotal, savings, netPrice };
    });
  }, [products, businessType]);

  const filteredLoyalty = canViewCustomerDatabase
    ? loyaltyCustomers.filter(
        (c) =>
          c.name.toLowerCase().includes(loyaltySearch.toLowerCase()) ||
          c.phone.includes(loyaltySearch)
      )
    : loyaltySearch.trim().length >= 7
    ? loyaltyCustomers.filter((c) => c.phone.includes(loyaltySearch.trim()))
    : [];

  const handleCreateLoyaltyCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim() || !newCustPhone.trim()) return;
    const created: LoyaltyCustomerAccount = {
      id: `loy-${Date.now()}`,
      name: newCustName.trim(),
      phone: newCustPhone.trim(),
      points: Number(newCustBonusPoints) || 100,
      totalSpent: 0,
      visitsCount: 1,
      tier: newCustBonusPoints >= 500 ? 'gold' : 'silver',
    };
    onAddLoyaltyCustomer(created);
    setNewCustName('');
    setNewCustPhone('');
  };

  const handleApplyCustomCombo = () => {
    const prod1 = products.find((p) => p.id === customItem1Id);
    const prod2 = products.find((p) => p.id === customItem2Id);
    if (!prod1 || !prod2) return;

    const discountMap = {
      bundle_20: 20,
      bogo_33: 33,
      happy_hour_15: 15,
    };
    const labelMap = {
      bundle_20: 'كومبو مجمّع خاص (-20%)',
      bogo_33: 'عرض BOGO (2+1 مجاناً)',
      happy_hour_15: 'عرض Happy Hour (-15%)',
    };

    const items: CartItem[] =
      prod1.id === prod2.id
        ? [{ product: prod1, quantity: 2, notes: labelMap[customDealType] }]
        : [
            { product: prod1, quantity: 1, notes: labelMap[customDealType] },
            { product: prod2, quantity: 1, notes: labelMap[customDealType] },
          ];

    onApplyComboToCart({
      comboTitle: labelMap[customDealType],
      items,
      discountPercent: discountMap[customDealType],
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-5"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header (Always Pinned & High Contrast) */}
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 space-y-3 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-2xl bg-[#0F4C5C] flex items-center justify-center text-white shadow-xs shrink-0">
                {activeTab === 'combos' ? (
                  <Flame className="h-5 w-5" />
                ) : activeTab === 'timed_promos' ? (
                  <Percent className="h-5 w-5" />
                ) : (
                  <Award className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-black text-slate-900 truncate">
                  {activeTab === 'combos'
                    ? 'مركز عروض الكومبو والباقات الترويجية'
                    : activeTab === 'timed_promos'
                    ? 'العروض والخصومات المؤقتة (Happy Hour)'
                    : 'محفظة نقاط الولاء والكاش باك للعملاء'}
                </h2>
                <p className="text-[11px] text-slate-500 font-bold mt-0.5 truncate">
                  {activeTab === 'combos'
                    ? 'أضف باقات الكومبو وعروض 2+1 بضغطة واحدة مع تطبيق الخصم تلقائياً'
                    : activeTab === 'timed_promos'
                    ? 'حملات خصم مؤقتة لفترة محددة تُطبق مباشرة على الفاتورة'
                    : 'كل 10 نقاط ولاء = 1.00 ج.م رصيد كاش باك نقدي يُخصم مباشرةً'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white border border-rose-700 font-black text-xs shadow-sm transition cursor-pointer shrink-0"
              title="إغلاق شاشة العروض (Esc)"
            >
              <X className="h-4 w-4 stroke-[2.5]" />
              <span>إغلاق النافذة</span>
            </button>
          </div>

          {/* Switch Tabs Row */}
          <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200">
            <button
              type="button"
              onClick={() => setActiveTab('combos')}
              className={`px-2.5 py-2 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                activeTab === 'combos'
                  ? 'bg-[#0F4C5C] text-white shadow-2xs'
                  : 'text-slate-700 hover:bg-white/70 hover:text-slate-900'
              }`}
            >
              <Flame className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">باقات الكومبو</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('timed_promos')}
              className={`px-2.5 py-2 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                activeTab === 'timed_promos'
                  ? 'bg-[#0F4C5C] text-white shadow-2xs'
                  : 'text-slate-700 hover:bg-white/70 hover:text-slate-900'
              }`}
            >
              <Percent className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">العروض المؤقتة</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('loyalty')}
              className={`px-2.5 py-2 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                activeTab === 'loyalty'
                  ? 'bg-[#0F4C5C] text-white shadow-2xs'
                  : 'text-slate-700 hover:bg-white/70 hover:text-slate-900'
              }`}
            >
              <Coins className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {canViewCustomerDatabase
                  ? `نقاط الولاء (${loyaltyCustomers.length})`
                  : 'نقاط الولاء'}
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 space-y-4 flex-1 overflow-y-auto">
          {activeTab === 'combos' ? (
            <>
              {/* Pre-configured Smart Combo Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {smartCombos.map((combo) => (
                  <div
                    key={combo.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-amber-400 p-4 flex flex-col justify-between gap-3 transition-all shadow-2xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 font-black text-[11px]">
                          {combo.badge}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono font-black text-[11px]">
                          وفّر {formatCurrency(combo.savings, currency, dialect)} (-{combo.discountPercent}%)
                        </span>
                      </div>

                      <h3 className="font-black text-slate-900 text-sm">{combo.title}</h3>
                      <p className="text-xs text-slate-600 font-semibold leading-relaxed">
                        {combo.description}
                      </p>

                      {/* Included items pills */}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {combo.items.map((it, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1 text-[11px] font-bold text-slate-800"
                          >
                            <img
                              src={it.product.imageUrl}
                              alt={it.product.nameEg}
                              className="h-5 w-5 rounded-md object-cover"
                            />
                            <span>
                              {it.quantity}× {it.product.nameEg}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] text-slate-400 line-through font-mono block">
                          بدلاً من {formatCurrency(combo.originalTotal, currency, dialect)}
                        </span>
                        <span className="text-base font-black font-mono text-slate-900">
                          {formatCurrency(combo.netPrice, currency, dialect)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onApplyComboToCart({
                            comboTitle: combo.title,
                            items: combo.items,
                            discountPercent: combo.discountPercent,
                          });
                          onClose();
                        }}
                        className="px-4 py-2.5 rounded-xl bg-[#0F4C5C] hover:bg-red-700 text-white font-black text-xs flex items-center gap-1.5 shadow-xs transition active:scale-95"
                      >
                        <Plus className="h-4 w-4 stroke-[2.5]" />
                        <span>إضافة الكومبو للفاتورة</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Custom Quick Combo Builder */}
              <div className="rounded-2xl border border-amber-300 bg-amber-50/50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-amber-600" />
                    <h4 className="font-black text-xs sm:text-sm text-slate-900">
                      تكوين عرض كومبو مخصص سريع (أي صنفين من اختيار العميل)
                    </h4>
                  </div>
                  <span className="text-[11px] font-bold text-amber-800">
                    يُطبق تلقائياً في السلة
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-black text-slate-700 mb-1">
                      الصنف الأول:
                    </label>
                    <select
                      value={customItem1Id}
                      onChange={(e) => setCustomItem1Id(e.target.value)}
                      className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 font-bold text-slate-900 focus:outline-none focus:border-amber-500"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nameEg} ({p.price} ج.م)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black text-slate-700 mb-1">
                      الصنف الثاني:
                    </label>
                    <select
                      value={customItem2Id}
                      onChange={(e) => setCustomItem2Id(e.target.value)}
                      className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 font-bold text-slate-900 focus:outline-none focus:border-amber-500"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nameEg} ({p.price} ج.م)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black text-slate-700 mb-1">
                      نوع العرض الترويجي:
                    </label>
                    <select
                      value={customDealType}
                      onChange={(e: any) => setCustomDealType(e.target.value)}
                      className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 font-bold text-slate-900 focus:outline-none focus:border-amber-500"
                    >
                      <option value="bundle_20">🔥 خصم كومبو مجمّع (-20%)</option>
                      <option value="bogo_33">🎁 عرض BOGO (-33%)</option>
                      <option value="happy_hour_15">⚡ عرض Happy Hour (-15%)</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleApplyCustomCombo}
                    className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-xs transition"
                  >
                    <Check className="h-4 w-4 stroke-[2.5]" />
                    <span>تطبيق الكومبو المخصص في الفاتورة</span>
                  </button>
                </div>
              </div>
            </>
          ) : activeTab === 'timed_promos' ? (
            /* TAB 2: TIMED PROMOTIONS & HAPPY HOUR CAMPAIGNS */
            <div className="space-y-4">
              {/* Create New Timed Promotion Campaign */}
              <form
                onSubmit={handleAddTimedPromo}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Tag className="h-4 w-4 text-[#0F4C5C]" />
                    <h4 className="font-black text-slate-900">
                      إضافة عرض خصم مؤقت أو حملة ترويجية لفترة محددة
                    </h4>
                  </div>
                  <span className="text-[11px] font-bold text-slate-500">
                    يُحفظ تلقائياً للنشاط الحالي
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      اسم العرض المؤقت:
                    </label>
                    <input
                      type="text"
                      required
                      value={newPromoTitle}
                      onChange={(e) => setNewPromoTitle(e.target.value)}
                      placeholder="مثال: عرض الجمعة البيضاء / خصم الفترة الصباحية..."
                      className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 font-bold text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      نسبة الخصم (%):
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="90"
                      required
                      value={newPromoDisc}
                      onChange={(e) => setNewPromoDisc(Number(e.target.value))}
                      className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 font-mono font-black text-center text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      ساري حتى تاريخ:
                    </label>
                    <input
                      type="date"
                      value={newPromoValidUntil}
                      onChange={(e) => setNewPromoValidUntil(e.target.value)}
                      className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 font-mono text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
                  <div className="flex items-center gap-2 flex-1">
                    <span className="text-[11px] font-bold text-slate-600 shrink-0">
                      مواعيد السريان:
                    </span>
                    <input
                      type="text"
                      value={newPromoWindow}
                      onChange={(e) => setNewPromoWindow(e.target.value)}
                      placeholder="مثال: يومياً من 12 ظ إلى 5 م"
                      className="w-full max-w-xs rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-800"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#0F4C5C] hover:bg-[#0b3946] text-white font-black text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>حفظ العرض المؤقت</span>
                  </button>
                </div>
              </form>

              {/* Active Timed Promotions List */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {timedPromos.map((promo) => (
                  <div
                    key={promo.id}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition ${
                      promo.isActive
                        ? 'border-emerald-200 bg-emerald-50/30'
                        : 'border-slate-200 bg-slate-50 opacity-70'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black ${
                            promo.isActive
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {promo.isActive ? '⚡ عرض نشط حالياً' : 'موقوف مؤقتاً'}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 font-mono font-black text-xs">
                          خصم {promo.discountPercent}%
                        </span>
                      </div>

                      <h3 className="font-black text-slate-900 text-sm">{promo.title}</h3>
                      <div className="text-[11px] font-bold text-slate-600 flex flex-wrap items-center gap-2">
                        <span>⏰ {promo.timeWindow}</span>
                        <span>·</span>
                        <span className="font-mono">حتى: {promo.validUntil}</span>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-200/80 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleTimedPromo(promo.id)}
                        className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-[11px] cursor-pointer"
                      >
                        {promo.isActive ? 'إيقاف العرض' : 'تفعيل العرض'}
                      </button>

                      <button
                        type="button"
                        disabled={!promo.isActive}
                        onClick={() => {
                          if (onApplyTimedPromoDiscount) {
                            onApplyTimedPromoDiscount({
                              promoTitle: promo.title,
                              discountPercent: promo.discountPercent,
                            });
                          }
                          onClose();
                        }}
                        className="px-4 py-2 rounded-xl bg-[#0F4C5C] hover:bg-[#0b3946] disabled:opacity-40 text-white font-black text-xs flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>تطبيق خصم ({promo.discountPercent}%) بالفاتورة</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* TAB 2: UNIVERSAL LOYALTY & CASHBACK WALLET */
            <div className="space-y-4">
              {/* Top Search + Register New Loyalty Customer */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Gift className="h-4 w-4 text-[#0F4C5C]" />
                    <h4 className="font-black text-xs text-slate-900">
                      تسجيل عميل جديد في برنامج الولاء (هدية ترحيبية)
                    </h4>
                  </div>
                  <form onSubmit={handleCreateLoyaltyCustomer} className="space-y-2 text-xs">
                    <input
                      type="text"
                      required
                      placeholder="اسم العميل..."
                      value={newCustName}
                      onChange={(e) => setNewCustName(e.target.value)}
                      className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 font-bold text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="tel"
                        required
                        placeholder="رقم الموبايل..."
                        value={newCustPhone}
                        onChange={(e) => setNewCustPhone(e.target.value)}
                        className="rounded-xl bg-white border border-slate-200 px-3 py-2 font-mono font-bold text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                      />
                      <div className="flex items-center bg-white border border-slate-200 rounded-xl px-2.5">
                        <span className="text-[10px] font-bold text-slate-500 ml-1">نقاط هدية:</span>
                        <input
                          type="number"
                          min="0"
                          value={newCustBonusPoints}
                          onChange={(e) => setNewCustBonusPoints(Number(e.target.value))}
                          className="w-full font-mono font-black text-amber-700 text-center focus:outline-none"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 transition"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>تسجيل العميل وإضافة النقاط الترحيبية</span>
                    </button>
                  </form>
                </div>

                {/* Loyalty Directory List */}
                <div className="lg:col-span-7 space-y-2.5">
                  <div className="relative">
                    <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={loyaltySearch}
                      onChange={(e) => setLoyaltySearch(e.target.value)}
                      placeholder="ابحث برقم موبايل العميل أو الاسم لاستبدال نقاط الكاش باك..."
                      className="w-full rounded-xl bg-slate-50 border border-slate-200 pr-10 pl-4 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                    />
                  </div>

                  <div className="space-y-2 max-h-80 overflow-y-auto pr-0.5">
                    {!canViewCustomerDatabase && loyaltySearch.trim().length < 7 && (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center text-xs font-bold text-slate-600">
                        أدخل رقم موبايل العميل للاستعلام عن رصيد النقاط واستبدال الكاش باك
                      </div>
                    )}
                    {filteredLoyalty.map((cust) => {
                      const cashbackEgp = Number((cust.points / 10).toFixed(2));
                      return (
                        <div
                          key={cust.id}
                          className="rounded-2xl border border-slate-200 bg-white hover:border-amber-400 p-3.5 flex flex-wrap items-center justify-between gap-3 transition shadow-2xs"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`h-11 w-11 rounded-2xl flex flex-col items-center justify-center font-black text-[10px] border ${
                                cust.tier === 'platinum'
                                  ? 'bg-slate-900 text-amber-400 border-slate-800'
                                  : cust.tier === 'gold'
                                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              <span>
                                {cust.tier === 'platinum'
                                  ? '💎 VIP'
                                  : cust.tier === 'gold'
                                  ? '👑 ذهبي'
                                  : '⭐ فضي'}
                              </span>
                            </div>

                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-black text-slate-900 text-xs sm:text-sm">
                                  {cust.name}
                                </span>
                                <span className="font-mono text-xs font-bold text-slate-500">
                                  ({cust.phone})
                                </span>
                              </div>
                              <div className="flex items-center gap-3 text-[11px] font-bold text-slate-600 mt-0.5">
                                <span className="text-amber-700 font-black">
                                  الرصيد: {cust.points} نقطة
                                </span>
                                <span className="text-emerald-700 font-black">
                                  = {formatCurrency(cashbackEgp, currency, dialect)} كاش باك
                                </span>
                                <span>· الزيارات: {cust.visitsCount}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onSelectLoyaltyCustomerForCart(cust, false);
                                onClose();
                              }}
                              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-[11px] transition"
                            >
                              ربط وتجميع نقاط
                            </button>

                            {cashbackEgp > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectLoyaltyCustomerForCart(cust, true);
                                  onClose();
                                }}
                                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] flex items-center gap-1 shadow-xs transition"
                              >
                                <Coins className="h-3.5 w-3.5" />
                                <span>خصم الكاش باك ({cashbackEgp} ج.م)</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Bottom Footer with Explicit Close Button */}
        <div className="border-t border-slate-200 bg-slate-50 px-4 sm:px-6 py-3 flex items-center justify-between shrink-0">
          <span className="text-[11px] font-bold text-slate-500">
            يمكنك إغلاق النافذة في أي وقت بالضغط على زر الإغلاق أو خارج النافذة
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-black text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>إغلاق النافذة</span>
          </button>
        </div>
      </div>
    </div>
  );
};
