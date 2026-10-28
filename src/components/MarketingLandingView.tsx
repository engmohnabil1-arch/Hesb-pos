import React, { useState, useEffect, useRef } from 'react';
import { BusinessActivityMode, AppDedicatedMode } from '../types';
import { LandingSectorScreensPreview } from './LandingSectorScreensPreview';
import { downloadStandaloneDeliveryAggregatorBridge } from '../utils/standaloneKeygenBuilder';

interface MarketingLandingViewProps {
  onCloseToApp?: () => void;
  onClose?: () => void;
  onLaunchDedicatedApp?: (mode: AppDedicatedMode | null) => void;
  onLaunchDemo?: (mode?: AppDedicatedMode | null) => void;
  onSelectPreviewActivity?: (activity: BusinessActivityMode) => void;
  currentBusinessType?: BusinessActivityMode;
}

interface HardwareEcosystemItem {
  id: string;
  name: string;
  desc: string;
  latency: string;
  icon: string;
}

interface SectorVerticalItem {
  id: BusinessActivityMode;
  code: string;
  name: string;
  en: string;
  icon: string;
  hex: string;
  borderClass: string;
  bgBadgeClass: string;
  accent: string;
  count: string;
  summary: string;
  highlights: string[];
  subModes?: {
    label: string;
    hex: string;
    icon: string;
    borderClass: string;
  }[];
}

const HARDWARE_ITEMS: HardwareEcosystemItem[] = [
  {
    id: 'printer',
    name: 'طابعة حرارية 80mm (USB / LAN)',
    desc: 'طباعة فورية بجودة احترافية، دعم ESC/POS كامل وتوجيه ذكي لطابعات المطبخ الشبكية بدون تعليق.',
    latency: '12ms',
    icon: '🖨️',
  },
  {
    id: 'drawer',
    name: 'درج نقدية معدني مؤمّن',
    desc: 'فتح تلقائي مشفّر مع طباعة الفاتورة أو بباسورد المدير، مع تسجيل كل عملية فتح في سجل الرقابة.',
    latency: 'مزامن',
    icon: '🗄️',
  },
  {
    id: 'scanner',
    name: 'قارئ باركود ليزر 2D / QR',
    desc: 'قراءة 360° فائقة السرعة للأصناف وكروت العضوية والفواتير الضريبية في أجزاء من الثانية.',
    latency: '0.08s',
    icon: '🔍',
  },
  {
    id: 'scale',
    name: 'ميزان باركود ذكي + خصم الفارغ (Tare)',
    desc: 'وزن حي + فك شفرة باركود الميزان (13 رقم) + خصم وزن العلبة الفارغة لحظياً بدقة 1 جرام.',
    latency: '±1g',
    icon: '⚖️',
  },
  {
    id: 'display',
    name: 'شاشة عميل ثانوية وشاشة مطبخ KDS',
    desc: 'عرض الفاتورة للعميل لحظياً مع QR الدفع، وشاشة مطبخ رقمية فورية بالصوت والألوان بدون ورق.',
    latency: '60fps',
    icon: '🖥️',
  },
  {
    id: 'relay',
    name: 'بوابات الجيم الذكية وأجهزة البصمة',
    desc: 'تحكم مباشر في بوابات الدخول (Turnstile) بالكارت أو الـ QR وربط أجهزة بصمة الحضور ZKTeco.',
    latency: 'Relay',
    icon: '🔐',
  },
];

const SECTORS_LIST: SectorVerticalItem[] = [
  {
    id: 'restaurant_cafe',
    code: 'RST',
    name: 'مطعم ومشويات وتيك أواي',
    en: 'Restaurant & Grill',
    icon: '🔥',
    hex: '#f59e0b',
    borderClass: 'border-amber-500/35 hover:border-amber-400/80',
    bgBadgeClass: 'bg-amber-500',
    accent: 'from-amber-500/15 to-orange-500/5',
    count: '847 منشأة',
    summary:
      'إدارة الصالة والطاولات، شاشة مطبخ رقمية (KDS)، حسابات الطيارين والدليفري، وخصم الريسبي بالجرام.',
    highlights: [
      'خريطة طاولات تفاعلية + دمج ونقل الطاولات وتقسيم الشيك (Split Bill)',
      'شاشة مطبخ (KDS) لحظية مع تنبيه صوتي ومؤقت تحضير لكل أوردر',
      'معادلات تصنيع (BOM) تخصم اللحم والخبز والصوصات بالجرام تلقائياً',
      'منيو طاولات رقمي (QR Menu) مدمج مجاناً بدون أي اشتراك',
    ],
  },
  {
    id: 'cafe_only',
    code: 'CAF',
    name: 'كافيه ومحمصة بن وإسبريسو',
    en: 'Café & Roastery',
    icon: '☕',
    hex: '#a16207',
    borderClass: 'border-yellow-700/40 hover:border-yellow-500/80',
    bgBadgeClass: 'bg-yellow-700',
    accent: 'from-yellow-700/20 to-amber-900/10',
    count: '623 منشأة',
    summary:
      'شاشة باريستا سريعة للمشروبات والإضافات + بيع البن بالوزن والجرام والتحويج ومعمل دفعات التحميص.',
    highlights: [
      'أزرار أوزان سريعة للبن (125g ثمن، 250g ربع، 500g نصف، كيلو) + درجة الطحن والتحويج',
      'شاشة باريستا لاختيار السكر والحليب والصوصات والإسبريسو شوت بلمسة واحدة',
      'معمل تحميص لحساب الفاقد وتكلفة الكيلو الصافي بعد التحميص',
      'تقفيل وردية أعمى وإرسال التقرير اليومي على واتساب المالك',
    ],
  },
  {
    id: 'patisserie_sweets',
    code: 'SWT',
    name: 'حلواني وباتيسري وتورت',
    en: 'Pâtisserie & Sweets',
    icon: '🎂',
    hex: '#e11d48',
    borderClass: 'border-rose-600/35 hover:border-rose-400/80',
    bgBadgeClass: 'bg-rose-600',
    accent: 'from-rose-600/15 to-pink-600/5',
    count: '412 منشأة',
    summary:
      'خصم وزن العلبة الفارغة (Tare)، مُركّب علب المشكل وكحك العيد، واستوديو حجوزات التورت وتأمين الاستاند.',
    highlights: [
      'خصم وزن العلبة الفارغة تلقائياً على الميزان + البيع بالمبلغ النقدي المباشر',
      'مُركّب علب المشكل الشرقي وبوكسات المواسم مع خصم كل صنف بالجرام',
      'استوديو حجوزات التورت الخاصة (الأدوار، الحشو، الإهداء، العربون)',
      'دفتر تأمين استاندات الأفراح وصواني التقديم القابلة للاسترداد',
    ],
  },
  {
    id: 'coffee_mill_only',
    code: 'MIL',
    name: 'مخبوزات وبيكري وفرن',
    en: 'Bakery & Oven',
    icon: '🥖',
    hex: '#d97706',
    borderClass: 'border-amber-600/35 hover:border-amber-400/80',
    bgBadgeClass: 'bg-amber-600',
    accent: 'from-amber-600/15 to-yellow-600/5',
    count: '389 منشأة',
    summary:
      'متابعة طرحات الفرن الساخنة، البيع بالقطعة أو الوزن، حساب استهلاك الدقيق والزبدة، وتسوية البايت.',
    highlights: [
      'متابعة دفعات الخَبز وطرحات الفرن الساخنة وإضافتها للفاترينة فوراً',
      'بيع سريع للمخبوزات (كرواسون، باتيه، فينو، فطائر، ونواعم بالوزن)',
      'تسوية البايت والراكد آخر اليوم (تحويل لخصم 50% أو تسجيل هالك)',
      'إدارة توريدات المخبوزات الصباحية للكافيهات والمطاعم والفنادق بالآجل',
    ],
  },
  {
    id: 'supermarket',
    code: 'MKT',
    name: 'سوبر ماركت وبقالة',
    en: 'Supermarket',
    icon: '🛒',
    hex: '#10b981',
    borderClass: 'border-emerald-500/35 hover:border-emerald-400/80',
    bgBadgeClass: 'bg-emerald-500',
    accent: 'from-emerald-500/15 to-green-500/5',
    count: '1,240 منشأة',
    summary:
      'كاشير باركود فائق السرعة، دعم باركود ميزان الأجبان واللحوم، تعليق الفواتير، وتنبيهات الصلاحية.',
    highlights: [
      'مسح باركود فائق السرعة + فك شفرة باركود الميزان الإلكتروني (13 رقم) آلياً',
      'تعليق أكثر من فاتورة عميل (Hold Cart) واسترجاعها بضغطة زر لمنع الزحام',
      'رادار تواريخ الصلاحية وتنبيهات النواقص وأذون استلام الموردين (GRN)',
      'استيراد وتصدير آلاف الأصناف والأسعار من شيت Excel في ثوانٍ',
    ],
  },
  {
    id: 'retail_fashion',
    code: 'FAS',
    name: 'محل ملابس وأحذية',
    en: 'Fashion & Footwear',
    icon: '👗',
    hex: '#8b5cf6',
    borderClass: 'border-violet-500/35 hover:border-violet-400/80',
    bgBadgeClass: 'bg-violet-500',
    accent: 'from-violet-500/15 to-purple-500/5',
    count: '534 منشأة',
    summary:
      'مصفوفة مقاسات وألوان لكل موديل، طباعة استيكر الباركود الحراري، وسياسة الاستبدال 14 يوماً.',
    highlights: [
      'اختيار سريع للمقاس (S, M, L, XL, XXL / مقاسات الأحذية) واللون في الفاتورة',
      'طباعة استيكر الباركود الحراري للموديلات شاملاً المقاس واللون والسعر',
      'طباعة سياسة الاستبدال (14 يوماً) وإصدار بون هدية بدون إظهار السعر',
      'إدارة الاستبدال والمرتجع الجزئي بباسورد المدير مع ضبط رصيد المقاس آلياً',
    ],
  },
  {
    id: 'gym_fitness',
    code: 'GYM',
    name: 'جيم ونادي صحي',
    en: 'Gym & Fitness Club',
    icon: '💪',
    hex: '#84cc16',
    borderClass: 'border-lime-500/35 hover:border-lime-400/80',
    bgBadgeClass: 'bg-lime-500',
    accent: 'from-lime-500/15 to-green-600/5',
    count: '298 نادي',
    summary:
      'ربط بوابات الدخول الإلكترونية (Turnstile)، كروت عضوية QR، تجميد الاشتراكات (Freeze)، ورادار التجديد.',
    highlights: [
      'فتح بوابة الدخول (Turnstile) تلقائياً للمشترك الساري ورفض المنتهي بالصوت',
      'إصدار كارت عضوية QR وإرساله على واتساب المشترك فور التسجيل',
      'تجميد الاشتراك المؤقت (Freeze) وحساب الأيام المتبقية آلياً',
      'رادار صباحي يفرز الاشتراكات المنتهية ويرسل تذكير واتساب بضغطة زر',
    ],
  },
  {
    id: 'electrical_hardware',
    code: 'ELC',
    name: 'أدوات كهربائية وعدد',
    en: 'Electrical & Hardware',
    icon: '🔧',
    hex: '#3b82f6',
    borderClass: 'border-blue-500/35 hover:border-blue-400/80',
    bgBadgeClass: 'bg-blue-500',
    accent: 'from-blue-500/15 to-cyan-500/5',
    count: '267 متجر',
    summary:
      'البيع بالمتر المقطوع أو اللفة أو القطعة، طباعة شهادة الضمان الرسمية، وتسعير خاص للفنيين والمقاولين.',
    highlights: [
      'حاسبة بيع الكابلات والخراطيم بالمتر أو اللفة مع خصم الأمتار من المخزن',
      'طباعة شهادة الضمان الرسمية (سنة / سنتين / 5 سنوات) تحت كل صنف في الفاتورة',
      'أزرار خصم فورية للكهربائية والفنيين والمقاولين + حسابات الآجل',
      'سجل إلكتروني لشهادات الضمان برقم الفاتورة وموبايل العميل',
    ],
  },
  {
    id: 'bookstore_stationary',
    code: 'BKS',
    name: 'مكتبة وطباعة وتصوير',
    en: 'Bookstore & Print',
    icon: '📚',
    hex: '#0ea5e9',
    borderClass: 'border-sky-500/35 hover:border-sky-400/80',
    bgBadgeClass: 'bg-sky-500',
    accent: 'from-sky-500/15 to-blue-500/5',
    count: '345 مكتبة',
    summary:
      'دمج حاسبة خدمات التصوير والطباعة والتغليف مع كاشير الباركود للكتب والقرطاسية في فاتورة واحدة.',
    highlights: [
      'حاسبة تصوير وطباعة فورية (عدد الورق × النسخ × السعر + التغليف)',
      'خصم تلقائي لعدد الورق المصور من رصيد رزم الورق المفتوحة بالماكينات',
      'كاشير باركود سريع للكتب الخارجية والأدوات المكتبية والشنط',
      'إدارة حسابات المدرسين والسناتر التعليمية وتوريد الملازم بالآجل',
    ],
  },
  {
    id: 'perfumery',
    code: 'PRF',
    name: 'برفانات وعطور تركيب',
    en: 'Perfumery & Oud',
    icon: '🌸',
    hex: '#7c3aed',
    borderClass: 'border-purple-600/35 hover:border-purple-400/80',
    bgBadgeClass: 'bg-purple-600',
    accent: 'from-purple-600/15 to-fuchsia-600/5',
    count: '189 متجر',
    summary:
      'معمل تركيب العطور بالمللي والجرام، خصم الزيت الخام والكحول وزجاجة الفارغ تلقائياً، وأرشيف خلطات العملاء.',
    highlights: [
      'معادلة تركيب ذكية تخصم جرامات الزيت العطري + المللي كحول + الزجاجة الفارغة معاً',
      'تحديد درجة التركيز (Eau de Parfum / Elixir) وحجم الزجاجة (30 / 50 / 100 مل)',
      'أرشيف بصمة العميل العطرية برقم الموبايل لإعادة تركيب نفس الخلطة في ثوانٍ',
      'بيع دهن العود والمسك بالتولة وربع التولة والجرام بدقة عالية',
    ],
  },
  {
    id: 'produce_market',
    code: 'VEG',
    name: 'خضار وفاكهة طازجة',
    en: 'Fresh Produce',
    icon: '🥬',
    hex: '#22c55e',
    borderClass: 'border-green-500/35 hover:border-green-400/80',
    bgBadgeClass: 'bg-green-500',
    accent: 'from-green-500/15 to-emerald-500/5',
    count: '412 فرع',
    summary:
      'شاشة لمس مصورة بدون باركود معقد، أزرار أوزان سريعة، البيع بالمبلغ النقدي المباشر، وتسوية الهالك اليومي.',
    highlights: [
      'البيع بالمبلغ المباشر (بـ 50 جنيه طماطم مثلاً يحسب النظام الوزن آلياً)',
      'ربط مباشر بميزان الكاشير الإلكتروني أو باركود الميزان المطبوع',
      'لوحة تحديث بورصة أسعار الخضار والفاكهة الصباحية في ثوانٍ',
      'تسجيل الهالك والفرز الثاني آخر اليوم لحساب صافي الربح الحقيقي',
    ],
  },
  {
    id: 'beauty_salon',
    code: 'SAL',
    name: 'صالون تجميل (رجالي / حريمي)',
    en: 'Barber & Beauty Salon',
    icon: '✂️',
    hex: '#f43f5e',
    borderClass: 'border-rose-500/35 hover:border-rose-400/80',
    bgBadgeClass: 'bg-rose-500',
    accent: 'from-slate-600/20 via-rose-500/10 to-pink-500/5',
    count: '276 صالون',
    summary:
      'وضع مزدوج مخصص: صالون رجالي وباربر شوب (✂️) أو بيوتي سنتر وكوافير حريمي (💄) مع إدارة عمولات الموظفين.',
    highlights: [
      'تبديل ذكي بين واجهة الصالون الرجالي والبيوتي سنتر الحريمي بكامل الخصائص والعمولات',
      'ربط كل خدمة بالكوافير أو الحلاق أو المتخصصة وحساب العمولة اليومية تلقائياً',
      'إدارة حجوزات المواعيد وباقات العريس والعروسة بالعربون والدفعات',
      'خصم مستحضرات العناية والصبغات والأمبولات من المخزن مع كل جلسة',
    ],
    subModes: [
      {
        label: 'صالون حلاقة رجالي',
        hex: '#475569',
        icon: '✂️',
        borderClass: 'border-slate-500/40 bg-slate-800/70 text-slate-200',
      },
      {
        label: 'بيوتي سنتر وكوافير حريمي',
        hex: '#f43f5e',
        icon: '💄',
        borderClass: 'border-rose-500/40 bg-rose-950/60 text-rose-200',
      },
    ],
  },
];

export const MarketingLandingView: React.FC<MarketingLandingViewProps> = ({
  onCloseToApp,
  onClose,
  onLaunchDedicatedApp,
  onLaunchDemo,
  onSelectPreviewActivity,
  currentBusinessType = 'restaurant_cafe',
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedSectorModal, setSelectedSectorModal] = useState<SectorVerticalItem | null>(null);
  const [previewSectorId, setPreviewSectorId] = useState<BusinessActivityMode>(
    currentBusinessType === 'general_commercial' ? 'gym_fitness' : currentBusinessType
  );
  const [showLiveScreensSection, setShowLiveScreensSection] = useState(true);

  // Interactive ROI Calculator State
  const [calcDevices, setCalcDevices] = useState<number>(2);
  const [calcMonthlyFee, setCalcMonthlyFee] = useState<number>(950);
  const [calcYears, setCalcYears] = useState<number>(3);

  const heroRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    setMobileMenuOpen(false);
  };

  const handleEnterSystem = (activity?: BusinessActivityMode, mode?: AppDedicatedMode | null) => {
    if (activity && onSelectPreviewActivity) {
      onSelectPreviewActivity(activity);
    }
    if (onLaunchDemo) {
      onLaunchDemo(mode);
      return;
    }
    if (onLaunchDedicatedApp && mode !== undefined) {
      onLaunchDedicatedApp(mode);
      return;
    }
    if (onClose) {
      onClose();
      return;
    }
    if (onCloseToApp) {
      onCloseToApp();
    }
  };

  const activePreviewSector =
    SECTORS_LIST.find((s) => s.id === previewSectorId) || SECTORS_LIST[0];

  const cloudTotalCost = calcDevices * calcMonthlyFee * 12 * calcYears;
  const hisbaOneTimeEstimate = calcDevices * 4500;
  const netSavings = Math.max(0, cloudTotalCost - hisbaOneTimeEstimate);

  return (
    <div
      dir="rtl"
      className="hisba-luxury-landing min-h-screen bg-[#020617] text-white selection:bg-[#d4af37]/30 selection:text-[#facc15] overflow-x-hidden"
      style={{ fontFamily: 'Cairo, "IBM Plex Sans Arabic", Tajawal, system-ui, sans-serif' }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
        html { scroll-behavior: smooth; }
        .hisba-luxury-landing * {
          -webkit-font-smoothing: antialiased;
          box-sizing: border-box;
          overflow-wrap: break-word;
          word-break: break-word;
        }
        @keyframes pulseGold {
          0%, 100% { opacity: 0.65; }
          50% { opacity: 1; box-shadow: 0 0 16px #d4af37; }
        }
        .islamic-grid {
          background-image: 
            radial-gradient(circle at 1px 1px, rgba(212,175,55,0.12) 1px, transparent 0),
            linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px);
          background-size: 48px 48px, 48px 48px, 48px 48px;
        }
      `}</style>

      {/* HEADER — Explicitly styled with dark background so no button is ever hidden or clipped */}
      <header
        className={`hisba-luxury-header fixed top-0 inset-x-0 z-[100] transition-all duration-300 border-b ${
          scrolled
            ? 'bg-[#020617]/95 backdrop-blur-2xl border-white/10 py-3 shadow-2xl'
            : 'bg-[#020617]/85 backdrop-blur-xl border-white/[0.06] py-4'
        }`}
        style={{ backgroundColor: scrolled ? 'rgba(2, 6, 23, 0.95)' : 'rgba(2, 6, 23, 0.88)' }}
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          {/* Brand Logo */}
          <div className="flex items-center gap-6 min-w-0">
            <div className="flex items-center gap-3 shrink-0">
              <div className="relative w-11 h-11 rounded-xl bg-gradient-to-br from-[#facc15] to-[#d4af37] p-[1.5px] shrink-0">
                <div className="w-full h-full rounded-[10.5px] bg-[#020617] flex items-center justify-center relative">
                  <svg width="24" height="24" viewBox="0 0 32 32" className="text-[#d4af37]">
                    <g fill="none" stroke="currentColor" strokeWidth="1.4">
                      <path
                        d="M16 2 L20.5 11.5 L30 16 L20.5 20.5 L16 30 L11.5 20.5 L2 16 L11.5 11.5 Z"
                        opacity="0.9"
                      />
                      <circle cx="16" cy="16" r="3.5" fill="currentColor" stroke="none" />
                    </g>
                  </svg>
                </div>
              </div>
              <div className="leading-snug">
                <div className="text-xl font-black text-white whitespace-nowrap">حِسبة</div>
                <div className="text-[10px] tracking-[0.05em] text-[#d4af37] font-bold whitespace-nowrap">
                  كل شغلك محسوب
                </div>
              </div>
            </div>

            {/* Navigation Links */}
            <nav
              className="hisba-luxury-nav hidden xl:flex items-center gap-6 text-[13.5px] font-bold text-white/75"
              style={{ backgroundColor: 'transparent' }}
            >
              {[
                { label: 'الهاردوير', id: 'ecosystem' },
                { label: 'الأنشطة (12 قطاع)', id: 'activities' },
                { label: 'شاشات النظام', id: 'live-screens' },
                { label: 'الضرائب والدفع', id: 'compliance' },
                { label: 'كاشير وإدارة الطلبات', id: 'roadmap-proposals' },
                { label: 'حاسبة التوفير', id: 'calculator' },
                { label: 'الباقات', id: 'pricing' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className="hover:text-[#facc15] transition-colors py-2 px-1 whitespace-nowrap cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden 2xl:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.05] border border-white/10">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981] animate-pulse shrink-0" />
              <span className="text-xs font-bold text-white/80 whitespace-nowrap">
                يعمل أوفلاين 100% بدون نت
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleEnterSystem()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-5 min-h-[40px] py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs sm:text-[13px] font-bold transition-all text-center shrink-0 cursor-pointer"
            >
              <span>دخول المنظومة الحية</span>
              <span className="text-[#facc15] text-sm">←</span>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('contact')}
              className="hidden sm:inline-flex items-center justify-center px-4 sm:px-5 min-h-[40px] py-1.5 rounded-full bg-gradient-to-b from-[#fde68a] to-[#d4af37] hover:from-[#fef08a] hover:to-[#eab308] text-[#020617] text-xs sm:text-[13px] font-black shadow-[0_6px_20px_rgba(212,175,55,0.3)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>اطلب عرض تجريبي</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="xl:hidden w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="القائمة"
            >
              <div className="w-4 h-3 flex flex-col justify-between">
                <span
                  className={`block h-[2px] bg-white transition-all ${
                    mobileMenuOpen ? 'rotate-45 translate-y-[5px]' : ''
                  }`}
                />
                <span
                  className={`block h-[2px] bg-white transition-all ${
                    mobileMenuOpen ? 'opacity-0' : ''
                  }`}
                />
                <span
                  className={`block h-[2px] bg-white transition-all ${
                    mobileMenuOpen ? '-rotate-45 -translate-y-[5px]' : ''
                  }`}
                />
              </div>
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="xl:hidden mt-3 mx-4 p-5 rounded-2xl bg-[#0f172a] border border-white/15 shadow-2xl">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-sm font-bold">
              {[
                { label: 'منظومة الهاردوير', id: 'ecosystem' },
                { label: '12 نشاط تجاري', id: 'activities' },
                { label: 'شاشات النظام الحية', id: 'live-screens' },
                { label: 'الفاتورة الضريبية والدفع', id: 'compliance' },
                { label: 'كاشير وإدارة الطلبات', id: 'roadmap-proposals' },
                { label: 'حاسبة التوفير', id: 'calculator' },
                { label: 'الباقات والأسعار', id: 'pricing' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className="text-right text-white/90 hover:text-[#facc15] bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 rounded-xl px-3.5 py-2.5 transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => handleEnterSystem()}
                className="flex-1 min-h-[46px] py-2.5 px-4 rounded-full bg-white/10 border border-white/20 text-white font-bold text-sm cursor-pointer"
              >
                دخول المنظومة الحية (تجربة مباشرة)
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('contact')}
                className="flex-1 min-h-[46px] py-2.5 px-4 rounded-full bg-[#d4af37] text-black font-black text-sm cursor-pointer"
              >
                اطلب عرض تجريبي
              </button>
            </div>
          </div>
        )}
      </header>

      {/* HERO SECTION */}
      <section ref={heroRef} className="relative pt-[115px] sm:pt-[135px] pb-[80px] overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute inset-0 bg-[#020617]" />
          <div className="absolute inset-0 islamic-grid opacity-[0.35]" />
          <div className="absolute top-[-15%] left-[10%] w-[700px] h-[550px] bg-[#d4af37]/[0.08] blur-[140px] rounded-full" />
          <div className="absolute bottom-[-10%] right-[5%] w-[600px] h-[500px] bg-emerald-500/[0.06] blur-[130px] rounded-full" />
        </div>

        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Hero Text & CTA Column (7 Cols) */}
            <div className="lg:col-span-7 relative z-10">
              <div className="inline-flex flex-wrap items-center gap-2 sm:gap-2.5 px-3.5 sm:px-4 py-2 rounded-2xl sm:rounded-full bg-[#0f172a] border border-[#d4af37]/30 shadow-lg mb-6 max-w-full">
                <span className="flex items-center gap-2 shrink-0">
                  <span className="w-2 h-2 rounded-full bg-[#d4af37] shadow-[0_0_8px_#d4af37] animate-[pulseGold_2s_infinite]" />
                  <span className="text-xs font-black tracking-wider text-[#facc15]">
                    منظومة حِسبة لإدارة الأنشطة التجارية
                  </span>
                </span>
                <span className="hidden sm:inline-block w-px h-3.5 bg-white/15" />
                <span className="text-[11px] sm:text-xs font-bold text-white/80 break-words">
                  12 نشاطاً تجارياً • أوفلاين 100% بدون إنترنت • مصر والخليج
                </span>
              </div>

              {/* Generous Arabic line-height so no letters are ever clipped */}
              <h1 className="text-3xl sm:text-5xl lg:text-[56px] font-black leading-[1.3] tracking-tight text-white">
                <span className="block text-white py-0.5">حِسبة — كل شغلك محسوب</span>
                <span className="block text-[#facc15] py-1">
                  نظام نقاط البيع وإدارة الأعمال المتكامل
                </span>
                <span className="block mt-1 text-xl sm:text-3xl lg:text-[34px] font-bold text-white/70 leading-[1.4]">
                  كل تفصيلة في محلك ومخزنك وفواتيرك... محسوبة بالقرش
                </span>
              </h1>

              <p className="mt-5 text-base sm:text-lg leading-[1.9] text-white/70 max-w-[620px]">
                <span className="text-white font-bold">
                  منظومة POS + ERP + إدارة هاردوير ومخازن متكاملة.
                </span>{' '}
                تعمل أوفلاين 100% بدون إنترنت بترخيص سيريال الجهاز مدى الحياة، مع دعم الفاتورة
                الإلكترونية المصرية (ETA) والسعودية (ZATCA) وتعدد الفروع.
              </p>

              {/* Hero Action Buttons — Fully responsive & zero text clipping */}
              <div className="mt-8 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleEnterSystem()}
                  className="group min-h-[50px] px-6 sm:px-7 py-3 rounded-2xl sm:rounded-full bg-gradient-to-b from-[#fde68a] to-[#d4af37] hover:from-[#fef08a] hover:to-[#eab308] text-[#020617] text-sm sm:text-[15px] font-black flex items-center justify-center gap-2.5 shadow-[0_12px_30px_rgba(212,175,55,0.3)] transition-all hover:-translate-y-0.5 text-center cursor-pointer"
                >
                  <span>تجربة المنظومة الحية الآن</span>
                  <span className="w-6 h-6 rounded-full bg-[#020617] text-[#facc15] flex items-center justify-center text-xs shrink-0">
                    ←
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection('activities')}
                  className="min-h-[50px] px-5 sm:px-6 py-3 rounded-2xl sm:rounded-full bg-[#0f172a] hover:bg-[#1e293b] border border-[#d4af37]/40 text-sm sm:text-[14.5px] font-bold text-[#fde68a] transition-colors text-center cursor-pointer"
                >
                  استعراض الـ 12 نشاط بالألوان
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection('calculator')}
                  className="min-h-[50px] px-5 sm:px-6 py-3 rounded-2xl sm:rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-sm sm:text-[14.5px] font-bold text-white/90 transition-colors text-center cursor-pointer"
                >
                  حاسبة التوفير والأسعار
                </button>
              </div>

              {/* Quick Direct Role Launchers */}
              <div className="mt-6 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-white/50 font-bold ml-1">دخول مباشر:</span>
                <button
                  type="button"
                  onClick={() => handleEnterSystem(currentBusinessType, 'pos')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-bold transition cursor-pointer"
                >
                  🛒 شاشة الكاشير (POS)
                </button>
                <button
                  type="button"
                  onClick={() => handleEnterSystem(currentBusinessType, 'admin')}
                  className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-bold transition cursor-pointer"
                >
                  📊 لوحة تحكم المالك (Admin)
                </button>
                <button
                  type="button"
                  onClick={() => handleEnterSystem('restaurant_cafe', 'kds')}
                  className="px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 font-bold transition cursor-pointer"
                >
                  👨‍🍳 شاشة المطبخ (KDS)
                </button>
              </div>

              {/* Key Stats Bar */}
              <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-white/10 pt-7">
                {[
                  { value: '+5,000', label: 'منشأة تعمل بالنظام' },
                  { value: '12 قطاع', label: 'هوية لونية متخصصة' },
                  { value: '0 ج.م', label: 'اشتراك شهري (مدى الحياة)' },
                  { value: '100%', label: 'يعمل بدون إنترنت' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl bg-[#0f172a]/80 border border-white/[0.07] p-3.5"
                  >
                    <div className="text-xl sm:text-2xl font-black text-[#facc15] tabular-nums">
                      {stat.value}
                    </div>
                    <div className="mt-1 text-xs text-white/60 font-bold">{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Hero Right Column (5 Cols) — Clean, Non-Overlapping Terminal & Hardware Showcase */}
            <div className="lg:col-span-5 relative">
              <div className="relative rounded-[28px] bg-gradient-to-b from-[#0f172a] to-[#020617] border border-[#d4af37]/30 p-5 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)] space-y-4">
                {/* Top Terminal Card */}
                <div className="rounded-2xl bg-[#020617] border border-white/10 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981]" />
                      <span className="text-xs font-bold tracking-wider text-white/80">
                        نقطة بيع نشطة ومعتمدة
                      </span>
                    </div>
                    <span className="text-xs text-[#d4af37] font-bold bg-[#d4af37]/10 px-2.5 py-1 rounded-lg border border-[#d4af37]/25">
                      رخصة دائمة مدى الحياة ✓
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3 flex flex-col items-center justify-center text-center gap-1">
                      <span className="text-2xl">🧾</span>
                      <span className="text-xs font-bold text-white/80">فاتورة فورية</span>
                      <span className="text-[10px] text-emerald-400 font-bold">معتمدة ضريبياً</span>
                    </div>
                    <div className="sm:col-span-2 rounded-xl bg-gradient-to-br from-[#d4af37]/20 to-[#d4af37]/5 border border-[#d4af37]/30 p-3.5 flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-xl bg-[#d4af37] text-black flex items-center justify-center font-black text-lg shrink-0">
                        ﷽
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-white">حِسبة — كل شغلك محسوب</div>
                        <div className="text-xs text-[#fde68a] font-bold mt-0.5">
                          كاشير • إدارة أرباح • جرد مخازن
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Encryption Status Bar */}
                  <div className="rounded-xl bg-[#0f172a] border border-white/10 p-3 flex items-center justify-between gap-3">
                    <span className="text-xs font-bold text-white/70 shrink-0">سرية الحسابات والأرباح:</span>
                    <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full w-full bg-gradient-to-r from-emerald-400 via-[#d4af37] to-[#facc15]" />
                    </div>
                    <span className="text-xs font-bold text-emerald-400 shrink-0">
                      محمية ومؤمنة 100% ✓
                    </span>
                  </div>
                </div>

                {/* Middle 2-Column Hardware Status Cards (Zero Overlap!) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Cash Drawer Card */}
                  <div className="rounded-2xl bg-[#1e293b]/80 border border-white/10 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white/90">🗄️ درج النقدية المؤمّن</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                        مزامن
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <div className="h-8 rounded-lg bg-[#020617]/70 border border-white/10 flex items-center justify-center text-[10px] font-mono text-white/60">
                        نقدي
                      </div>
                      <div className="h-8 rounded-lg bg-[#d4af37]/20 border border-[#d4af37]/30 flex items-center justify-center text-[10px] font-bold text-[#fde68a]">
                        عهدة
                      </div>
                      <div className="h-8 rounded-lg bg-[#020617]/70 border border-white/10 flex items-center justify-center text-[10px] font-mono text-white/60">
                        فيزا
                      </div>
                    </div>
                  </div>

                  {/* Thermal Printer Card */}
                  <div className="rounded-2xl bg-[#1e293b]/80 border border-white/10 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white/90">🖨️ طابعة 80mm</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                        LIVE 12ms
                      </span>
                    </div>
                    <div className="h-8 rounded-lg bg-white text-[#020617] px-3 flex items-center justify-between text-xs font-mono font-black">
                      <span>ESC/POS READY</span>
                      <span>▓▓▓▓</span>
                    </div>
                  </div>
                </div>

                {/* Laser Scanner & Scale Row */}
                <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#d4af37]/20 border border-[#d4af37]/40 text-[#facc15] flex items-center justify-center text-lg shrink-0">
                      ⚖️
                    </div>
                    <div>
                      <div className="text-xs sm:text-sm font-bold text-white">
                        قارئ ليزر 2D + ميزان باركود (13 رقم)
                      </div>
                      <div className="text-[11px] text-white/60">
                        استجابة 0.08 ثانية • خصم الفارغ (Tare) تلقائياً
                      </div>
                    </div>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#d4af37] shadow-[0_0_10px_#d4af37] animate-pulse shrink-0" />
                </div>

                {/* Bottom Status Pill Bar */}
                <div className="rounded-2xl bg-[#020617] border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { k: 'POS', c: 'bg-emerald-400' },
                      { k: 'ERP', c: 'bg-[#d4af37]' },
                      { k: 'KDS', c: 'bg-sky-400' },
                    ].map((item) => (
                      <span
                        key={item.k}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-bold text-white/90"
                      >
                        <span className={`w-2 h-2 rounded-full ${item.c}`} />
                        <span>{item.k}</span>
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-emerald-400">مشفر • أوفلاين 100%</span>
                    <span className="w-6 h-6 rounded-full bg-[#d4af37] text-black flex items-center justify-center font-black text-xs">
                      ✓
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1: HARDWARE ECOSYSTEM */}
      <section id="ecosystem" className="relative py-[85px] border-t border-white/[0.08] overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-[#0f172a]/50 to-[#020617] pointer-events-none" />

        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6 mb-12">
            <div>
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/30 text-[#facc15] text-xs font-bold tracking-wider mb-4">
                <span className="w-2 h-2 rounded-full bg-[#facc15] animate-pulse" />
                <span>أجهزة ومعدات الكاشير المتوافقة</span>
              </div>
              <h2 className="text-2xl sm:text-4xl font-black leading-[1.35] text-white">
                منظومة أجهزة كاشير متوافقة بلا تعقيد
              </h2>
            </div>
            <p className="max-w-[460px] text-sm sm:text-base leading-[1.8] text-white/65">
              تعمل المنظومة فوراً مع كافة الطابعات الحرارية، موازين الباركود، وقارئات الليزر، وأدراج النقدية. توصيل وتشغيل مباشر بدون برامج تعريف معقدة.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {HARDWARE_ITEMS.map((item) => (
              <div
                key={item.id}
                className="group rounded-3xl bg-[#0f172a] border border-white/10 hover:border-[#d4af37]/50 p-6 transition-all duration-300 hover:-translate-y-1 shadow-lg flex flex-col justify-between overflow-hidden break-words max-w-full"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-14 h-14 rounded-2xl bg-white/[0.06] border border-white/15 flex items-center justify-center text-2xl shrink-0">
                      {item.icon}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-white/[0.06] border border-white/15 text-[#fde68a]">
                        {item.latency}
                      </span>
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981]" />
                    </div>
                  </div>

                  <h3 className="mt-5 text-lg font-black text-white group-hover:text-[#fde68a] transition-colors leading-[1.4]">
                    {item.name}
                  </h3>
                  <p className="mt-2 text-sm leading-[1.8] text-white/65">{item.desc}</p>
                </div>

                <div className="mt-5 pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs text-white/60 font-bold">
                  <span>توصيل فوري مباشر</span>
                  <span className="text-emerald-400">متوافق 100% ✓</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2: 12 BUSINESS VERTICALS (LUXURY COLOR IDENTITY) */}
      <section id="activities" className="relative py-[90px] border-t border-white/[0.08] overflow-hidden">
        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-[780px] mx-auto mb-14">
            <div className="inline-flex px-4 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-xs tracking-wider text-[#fde68a] font-bold mb-4">
              12 قطاعاً تجارياً • تفصيل دقيق لكل مهنة ونشاط
            </div>
            <h2 className="text-3xl sm:text-5xl font-black leading-[1.35] text-white">
              نظام واحد يُتقن 12 نشاطاً تجارياً باحتراف مطلق
            </h2>
            <p className="mt-4 text-sm sm:text-base leading-[1.85] text-white/65">
              شاشات بيع مصممة بأعلى معايير السهولة والسرعة، تلبي تفاصيل عملك اليومية بدقة بالغة. اضغط على أي نشاط لتجربة كاشير ومخازن نشاطك مباشرة.
            </p>
          </div>

          {/* Balanced 3-Column Grid — Zero Cramped Cards or Clipped Buttons */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {SECTORS_LIST.map((sector) => {
              const isSelected = currentBusinessType === sector.id;
              return (
                <div
                  key={sector.code}
                  onClick={() => setSelectedSectorModal(sector)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelectedSectorModal(sector);
                  }}
                  className={`group relative rounded-3xl border-2 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl bg-[#0f172a] p-4 sm:p-6 flex flex-col justify-between cursor-pointer overflow-hidden break-words max-w-full ${sector.borderClass}`}
                >
                  <div className="min-w-0">
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className="w-13 h-13 rounded-2xl bg-white/[0.06] border flex items-center justify-center text-2xl shrink-0"
                          style={{ borderColor: `${sector.hex}66` }}
                        >
                          {sector.icon}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <h3 className="text-base sm:text-[17px] font-black text-white leading-[1.35] break-words">
                              {sector.name}
                            </h3>
                            {isSelected && (
                              <span className="text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full bg-[#d4af37]/20 border border-[#d4af37]/40 text-[#facc15] font-bold shrink-0">
                                النشاط الحالي
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-white/70 font-medium mt-1 flex flex-wrap items-center gap-1.5 break-words">
                            <span className="text-slate-300">{sector.en}</span>
                            <span className="w-1 h-1 rounded-full bg-white/25 shrink-0" />
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-400 shrink-0">
                              <span>واجهة بيع مجهزة ✓</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Sector Summary */}
                    <p className="mt-4 text-xs sm:text-sm leading-[1.8] text-white/75 break-words">{sector.summary}</p>

                    {/* Beauty Salon Sub-Modes (12-A Men #475569 / 12-B Women #f43f5e) */}
                    {sector.subModes && (
                      <div className="mt-3.5 flex flex-wrap gap-2">
                        {sector.subModes.map((sub) => (
                          <span
                            key={sub.label}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] sm:text-xs font-bold break-words ${sub.borderClass}`}
                          >
                            <span>{sub.icon}</span>
                            <span>{sub.label}</span>
                            <span
                              className="w-2 h-2 rounded-full animate-pulse shrink-0"
                              style={{
                                backgroundColor: sub.hex,
                                boxShadow: `0 0 8px ${sub.hex}`,
                              }}
                            />
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Top 2 Highlights */}
                    <div className="mt-4 space-y-1.5 border-t border-white/[0.07] pt-3.5">
                      {sector.highlights.slice(0, 2).map((hl) => (
                        <div
                          key={hl}
                          className="flex items-start gap-2 text-xs text-white/70 leading-relaxed"
                        >
                          <span
                            className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                            style={{ backgroundColor: sector.hex }}
                          />
                          <span className="break-words">{hl}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Card Footer Buttons — Responsive & Zero Clipping */}
                  <div className="mt-6 pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full animate-pulse shrink-0"
                        style={{
                          backgroundColor: sector.hex,
                          boxShadow: `0 0 10px ${sector.hex}`,
                        }}
                      />
                      <span className="text-xs font-bold text-white/70">
                        {sector.count}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewSectorId(sector.id);
                          setShowLiveScreensSection(true);
                          scrollToSection('live-screens');
                        }}
                        className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/15 text-[11px] sm:text-xs font-bold text-white/90 transition cursor-pointer text-center"
                      >
                        معاينة الشاشات
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEnterSystem(sector.id);
                        }}
                        className="px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] sm:text-xs font-black text-white transition flex items-center gap-1 cursor-pointer text-center"
                        style={{ borderColor: `${sector.hex}66` }}
                      >
                        <span>تجربة النشاط</span>
                        <span style={{ color: sector.hex }}>←</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 3: LIVE INTERACTIVE SECTOR SCREENS PREVIEW (POS + HUB/KDS + ADMIN) */}
      <section
        id="live-screens"
        className="relative py-[85px] border-t border-white/[0.08] bg-[#0f172a]/40 overflow-hidden"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div>
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold mb-3">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>معاينة حية لشاشات النظام</span>
              </div>
              <h2 className="text-2xl sm:text-4xl font-black text-white leading-[1.35]">
                استعرض شاشات الكاشير والتشغيل والإدارة لكل قطاع
              </h2>
              <p className="mt-2 text-sm sm:text-base text-white/65">
                اختر أي نشاط من الـ 12 قطاع بالأسفل لمعاينة شاشة الكاشير (POS) وشاشة التشغيل
                المتخصصة وتقارير المالك قبل الدخول للنظام الحي.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowLiveScreensSection(!showLiveScreensSection)}
              className="self-start lg:self-auto px-5 py-2.5 min-h-[44px] rounded-full bg-[#0f172a] hover:bg-[#1e293b] border border-[#d4af37]/40 text-[#fde68a] text-xs sm:text-sm font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              {showLiveScreensSection ? 'إخفاء نافذة المعاينة' : 'إظهار نافذة المعاينة التفاعلية'}
            </button>
          </div>

          {/* 12 Sector Quick Switcher Pills */}
          <div className="flex flex-wrap items-center gap-2 mb-6">
            {SECTORS_LIST.map((sec) => {
              const active = previewSectorId === sec.id;
              return (
                <button
                  key={sec.code}
                  type="button"
                  onClick={() => {
                    setPreviewSectorId(sec.id);
                    setShowLiveScreensSection(true);
                  }}
                  className={`px-3 sm:px-3.5 py-2 min-h-[38px] rounded-xl border text-xs font-bold flex items-center gap-2 transition cursor-pointer max-w-full ${
                    active
                      ? 'bg-white text-[#020617] border-white shadow-md font-black'
                      : 'bg-[#0f172a] text-white/80 border-white/15 hover:border-white/35'
                  }`}
                >
                  <span className="shrink-0">{sec.icon}</span>
                  <span className="truncate">{sec.name}</span>
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: sec.hex }}
                  />
                </button>
              );
            })}
          </div>

          {showLiveScreensSection && (
            <LandingSectorScreensPreview
              sectorId={activePreviewSector.id}
              sectorTitle={activePreviewSector.name}
              onLaunchLiveSector={(sectorId) => handleEnterSystem(sectorId)}
            />
          )}
        </div>
      </section>

      {/* SECTION 4: EGYPT & GCC TAX COMPLIANCE + ELECTRONIC PAYMENTS (ADDED SUGGESTION) */}
      <section id="compliance" className="relative py-[90px] border-t border-white/[0.08] overflow-hidden">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-[780px] mx-auto mb-14">
            <div className="inline-flex px-4 py-1.5 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/30 text-xs text-[#fde68a] font-bold mb-4">
              التوافق الضريبي والمدفوعات الإلكترونية • مصر والخليج العربي
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-white leading-[1.35]">
              جاهز للعمل المباشر في السوق المصري والسعودي والخليجي
            </h2>
            <p className="mt-3 text-sm sm:text-base text-white/65 leading-[1.8]">
              توافق كامل مع متطلبات مصلحة الضرائب المصرية وهيئة الزكاة والضريبة والجمارك السعودية، وطرق الدفع والتحصيل الحديثة.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                badge: 'مصر • منظومة الفاتورة',
                icon: '🇪🇬',
                title: 'الفاتورة الإلكترونية والرمز الضريبي',
                desc: 'طباعة رمز QR الضريبي المعتمد، تسلسل فواتير مؤمن ضد التلاعب، ودعم ضريبة القيمة المضافة 14% مع نسب خدمة الصالة.',
                border: 'border-amber-500/35',
              },
              {
                badge: 'السعودية • هيئة الزكاة (فاتورة)',
                icon: '🇸🇦',
                title: 'الفاتورة الضريبية والمبسطة (ZATCA)',
                desc: 'طباعة الباركود المشفر المعتمد شاملاً اسم المنشأة والرقم الضريبي والإجمالي مع ضريبة 15% وأرشفة فواتير مطابقة تماماً للمرحلة الثانية.',
                border: 'border-emerald-500/35',
              },
              {
                badge: 'المدفوعات والمحافظ',
                icon: '💳',
                title: 'بوابات الدفع الإلكتروني والفيزا',
                desc: 'دعم كامل لـ إنستا باي InstaPay وفوري والمحافظ الإلكترونية في مصر، ومدى MADA وSTC Pay وApple Pay والتقسيط في الخليج.',
                border: 'border-sky-500/35',
              },
              {
                badge: 'تطبيقات التوصيل',
                icon: '🛵',
                title: 'تكامل منصات الدليفري والولاء',
                desc: 'فصل حسابات وعمولات Talabat وHungerStation وMrsool وCareem في التقارير، مع نظام نقاط ولاء ورسائل واتساب للعملاء.',
                border: 'border-purple-500/35',
              },
            ].map((item) => (
              <div
                key={item.title}
                className={`rounded-3xl bg-[#0f172a] border ${item.border} p-6 flex flex-col justify-between overflow-hidden break-words max-w-full`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="text-3xl">{item.icon}</span>
                    <span className="px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-xs font-bold text-[#fde68a]">
                      {item.badge}
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-white leading-[1.4]">{item.title}</h3>
                  <p className="mt-2.5 text-sm text-white/65 leading-[1.8]">{item.desc}</p>
                </div>
                <div className="mt-5 pt-3 border-t border-white/[0.07] text-xs font-bold text-emerald-400">
                  ✓ مدمج داخل المنظومة
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5: INTERACTIVE ROI CALCULATOR & COMPARISON TABLE (ADDED SUGGESTION) */}
      <section
        id="calculator"
        className="relative py-[90px] border-t border-white/[0.08] bg-[#0f172a]/50 overflow-hidden"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Interactive Savings Calculator (6 Cols) */}
            <div className="lg:col-span-6 rounded-3xl bg-[#0f172a] border border-[#d4af37]/35 p-6 sm:p-8 shadow-2xl space-y-6">
              <div>
                <div className="inline-flex px-3.5 py-1 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/30 text-xs font-bold text-[#facc15] mb-3">
                  حاسبة توفير الأرباح • وفر آلاف الجنيهات والريالات
                </div>
                <h3 className="text-2xl sm:text-3xl font-black text-white leading-[1.35]">
                  احسب كم ستوفر مع ترخيص «حِسبة» مدى الحياة
                </h3>
                <p className="mt-2 text-sm text-white/65 leading-[1.7]">
                  قارن بين استنزاف الاشتراكات الشهرية في الأنظمة السحابية وبين امتلاك منظومة حِسبة
                  للأبد بدون رسوم شهرية.
                </p>
              </div>

              {/* Controls */}
              <div className="space-y-5">
                {/* Number of Devices/Branches */}
                <div>
                  <div className="flex justify-between text-sm font-bold mb-2">
                    <span className="text-white/80">عدد نقاط الكاشير / الفروع:</span>
                    <span className="text-[#facc15] font-mono">{calcDevices} جهاز</span>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 5, 10].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setCalcDevices(num)}
                        className={`py-2.5 rounded-xl font-mono text-xs sm:text-sm font-black border transition cursor-pointer ${
                          calcDevices === num
                            ? 'bg-[#d4af37] text-black border-[#d4af37]'
                            : 'bg-[#020617] text-white/75 border-white/15 hover:border-white/35'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Monthly Cloud Subscription Fee */}
                <div>
                  <div className="flex justify-between text-sm font-bold mb-2">
                    <span className="text-white/80">متوسط الاشتراك الشهري للأنظمة الأخرى:</span>
                    <span className="text-[#facc15] font-mono">{calcMonthlyFee} ج.م / شهر</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[600, 950, 1500, 2200].map((fee) => (
                      <button
                        key={fee}
                        type="button"
                        onClick={() => setCalcMonthlyFee(fee)}
                        className={`py-2.5 rounded-xl font-mono text-xs sm:text-sm font-black border transition cursor-pointer ${
                          calcMonthlyFee === fee
                            ? 'bg-[#d4af37] text-black border-[#d4af37]'
                            : 'bg-[#020617] text-white/75 border-white/15 hover:border-white/35'
                        }`}
                      >
                        {fee} ج.م
                      </button>
                    ))}
                  </div>
                </div>

                {/* Years of Operation */}
                <div>
                  <div className="flex justify-between text-sm font-bold mb-2">
                    <span className="text-white/80">مدة التشغيل المحسوبة:</span>
                    <span className="text-[#facc15] font-mono">{calcYears} سنوات</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[1, 2, 3, 5].map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setCalcYears(yr)}
                        className={`py-2.5 rounded-xl font-mono text-xs sm:text-sm font-black border transition cursor-pointer ${
                          calcYears === yr
                            ? 'bg-[#d4af37] text-black border-[#d4af37]'
                            : 'bg-[#020617] text-white/75 border-white/15 hover:border-white/35'
                        }`}
                      >
                        {yr} {yr === 1 ? 'سنة' : 'سنوات'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Result Box */}
              <div className="rounded-2xl bg-[#020617] border border-white/10 p-5 space-y-4">
                <div className="grid grid-cols-2 gap-4 border-b border-white/10 pb-4">
                  <div>
                    <div className="text-xs text-white/55 font-bold">
                      تكلفة الأنظمة ذات الاشتراك الشهري:
                    </div>
                    <div className="text-lg sm:text-xl font-black text-rose-400 font-mono mt-1 tabular-nums">
                      {cloudTotalCost.toLocaleString('ar-EG')} ج.م
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-white/55 font-bold">
                      الاشتراك الشهري في «حِسبة»:
                    </div>
                    <div className="text-lg sm:text-xl font-black text-emerald-400 font-mono mt-1">
                      0 ج.م (مدى الحياة)
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#fde68a]">
                      صافي التوفير المقدر لمنشأتك:
                    </div>
                    <div className="text-2xl sm:text-3xl font-black text-[#facc15] font-mono tabular-nums mt-0.5">
                      +{netSavings.toLocaleString('ar-EG')} ج.م
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => scrollToSection('pricing')}
                    className="px-5 py-2.5 min-h-[44px] rounded-full bg-gradient-to-b from-[#fde68a] to-[#d4af37] text-black text-xs sm:text-sm font-black whitespace-nowrap cursor-pointer"
                  >
                    اختر باقتك الآن ←
                  </button>
                </div>
              </div>
            </div>

            {/* Side-by-Side Comparison Table (6 Cols) */}
            <div className="lg:col-span-6 rounded-3xl bg-[#0f172a] border border-white/10 p-6 sm:p-8 space-y-5">
              <div>
                <div className="inline-flex px-3.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300 mb-3">
                  مقارنة حاسمة • لماذا يفضل أصحاب المشاريع حِسبة؟
                </div>
                <h3 className="text-2xl sm:text-3xl font-black text-white leading-[1.35]">
                  لماذا يتفوق «حِسبة» على الأنظمة السحابية التقليدية؟
                </h3>
              </div>

              <div className="space-y-3">
                {[
                  {
                    feature: 'العمل أثناء انقطاع الإنترنت',
                    hisba: 'يعمل أوفلاين 100% بسرعة فائقة',
                    others: 'يتوقف الكاشير وتتعطل المبيعات',
                  },
                  {
                    feature: 'نظام الدفع والترخيص',
                    hisba: 'تدفع مرة واحدة وتملك للأبد',
                    others: 'اشتراك شهري وسنوي مستمر',
                  },
                  {
                    feature: 'سرية البيانات والأرباح',
                    hisba: 'محفوظة على جهازك بأعلى سرية ومخفية تماماً عن الكاشير',
                    others: 'مرفوعة بالكامل على سيرفرات خارجية',
                  },
                  {
                    feature: 'تخصيص الـ 12 قطاع تجاري',
                    hisba: 'محرك هندسي مخصص لكل نشاط بالجرام والمقاس',
                    others: 'قالب بيع عام يفتقد تفاصيل المهنة',
                  },
                  {
                    feature: 'الدعم الفني والتعديلات',
                    hisba: 'مباشر مع م. محمد نبيل في نفس اليوم',
                    others: 'تذاكر دعم بطيئة ورسوم إضافية',
                  },
                ].map((row) => (
                  <div
                    key={row.feature}
                    className="rounded-2xl bg-[#020617] border border-white/[0.08] p-4 space-y-2"
                  >
                    <div className="text-sm font-black text-white">{row.feature}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-2 text-emerald-300 font-bold">
                        ✓ حِسبة: {row.hisba}
                      </div>
                      <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 px-3 py-2 text-rose-300 font-medium">
                        ✕ غيره: {row.others}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6: TRANSPARENT PRICING & PACKAGES (ADDED SUGGESTION) */}
      <section id="pricing" className="relative py-[90px] border-t border-white/[0.08] overflow-hidden">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-[760px] mx-auto mb-14">
            <div className="inline-flex px-4 py-1.5 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/30 text-xs font-bold text-[#facc15] mb-4">
              LIFETIME LICENSING • باقات التعاقد والترخيص
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-white leading-[1.35]">
              تشتري مرة واحدة — تملك النظام للأبد بدون اشتراك شهري
            </h2>
            <p className="mt-3 text-sm sm:text-base text-white/65">
              جميع الباقات تشمل تفعيل سيريال الجهاز مدى الحياة، التدريب الكامل، والدعم الفني المباشر.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {[
              {
                name: 'باقة الكاشير الأساسي (POS Starter)',
                tag: 'للمحلات الناشئة ونقطة البيع الواحدة',
                badge: 'ترخيص مدى الحياة',
                popular: false,
                features: [
                  'شاشة كاشير POS أوفلاين 100% فائقة السرعة',
                  'دعم الطابعة الحرارية 80mm ودرج النقدية وقارئ الباركود',
                  'جرد المخزون الأساسي وتنبيهات النواقص',
                  'تقفيل الوردية الأعمى وتقرير واتساب اليومي للمالك',
                ],
                mode: 'pos' as AppDedicatedMode,
              },
              {
                name: 'باقة المحترف المتكاملة (POS + ERP + KDS)',
                tag: 'الأكثر طلباً للمطاعم والكافيهات والسوبر ماركت والـ 12 قطاع',
                badge: 'الأكثر مبيعاً ★',
                popular: true,
                features: [
                  'جميع مميزات الكاشير + لوحة تحكم المالك والأرباح الصافية',
                  'شاشة المطبخ الرقمية (KDS) ومنيو الطاولات التفاعلي (QR Menu)',
                  'معادلات التصنيع والريسبي (BOM) وربط الميزان الإلكتروني',
                  'الفاتورة الضريبية (ETA / ZATCA) وربط أجهزة بصمة الحضور',
                  'ربط الكاشير بالمطبخ والإدارة على الشبكة المحلية بدون إنترنت',
                ],
                mode: null,
              },
              {
                name: 'باقة الفروع والمؤسسات (Enterprise Cloud)',
                tag: 'للسلاسل التجارية وتعدد الفروع والمخازن المركزية',
                badge: 'VIP للمؤسسات',
                popular: false,
                features: [
                  'ربط ومزامنة سحابية لحظية بين جميع الفروع والمخزن المركزي',
                  'صلاحيات مدير فرع مقابل مدير عام وتقارير مجمعة',
                  'تحكم عن بُعد في تفعيل أو إيقاف أجهزة الكاشير بالكود',
                  'تخصيص برمجي كامل حسب دورة عمل مؤسستك مع م. محمد نبيل',
                ],
                mode: 'admin' as AppDedicatedMode,
              },
            ].map((pkg) => (
              <div
                key={pkg.name}
                className={`rounded-3xl p-7 flex flex-col justify-between border-2 transition-all overflow-hidden break-words max-w-full ${
                  pkg.popular
                    ? 'bg-gradient-to-b from-[#1e293b] to-[#0f172a] border-[#d4af37] shadow-[0_20px_60px_rgba(212,175,55,0.2)]'
                    : 'bg-[#0f172a] border-white/10'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-black ${
                        pkg.popular
                          ? 'bg-[#d4af37] text-black'
                          : 'bg-white/10 text-white/80 border border-white/15'
                      }`}
                    >
                      {pkg.badge}
                    </span>
                    <span className="text-xs font-bold text-emerald-400">رخصة دائمة مدى الحياة ✓</span>
                  </div>

                  <h3 className="text-xl font-black text-white leading-[1.4]">{pkg.name}</h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-white/60 leading-[1.7]">{pkg.tag}</p>

                  <div className="mt-6 space-y-3 border-t border-white/10 pt-5">
                    {pkg.features.map((feat) => (
                      <div key={feat} className="flex items-start gap-2.5 text-sm text-white/85">
                        <span className="text-[#facc15] font-black mt-0.5 shrink-0">✓</span>
                        <span className="leading-[1.6]">{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-8 pt-5 border-t border-white/10 flex flex-col gap-2.5">
                  <a
                    href={`https://wa.me/201151586158?text=${encodeURIComponent(
                      `مرحباً م. محمد نبيل، أريد الاستفسار والتعاقد على: ${pkg.name}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-full min-h-[46px] py-2.5 px-3.5 sm:px-4 rounded-full text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition text-center break-words ${
                      pkg.popular
                        ? 'bg-gradient-to-b from-[#fde68a] to-[#d4af37] text-black shadow-lg'
                        : 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300'
                    }`}
                  >
                    <span>اطلب عرض سعر عبر واتساب</span>
                    <span>↗</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => handleEnterSystem(currentBusinessType, pkg.mode)}
                    className="w-full min-h-[44px] py-2 px-3 sm:px-4 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs sm:text-sm font-bold text-white/90 transition cursor-pointer text-center break-words"
                  >
                    جرب هذه الباقة عملياً الآن ←
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 7: WHY HISBA */}
      <section id="why" className="relative py-[90px] border-t border-white/[0.08] bg-[#0f172a]/40 overflow-hidden">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 text-xs tracking-wider font-bold text-[#d4af37] mb-4">
                <span className="w-8 h-px bg-[#d4af37]" />
                <span>WHY HISBA • فلسفة النظام</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black leading-[1.35] text-white">
                حِسبة — كل شغلك محسوب بالقرش والدقيقة
              </h2>
              <p className="mt-4 text-sm sm:text-base leading-[1.85] text-white/65">
                ثلاثة مبادئ تجعل منظومة «حِسبة» مختلفة عن أي نظام تقليدي. نحن نؤمن أن عملك أمانة وتعبك يستحق الأمان، ومع حِسبة: كل مبيعاتك، مخازنك، وأرباحك محسوبة بدقة متناهية.
              </p>

              <div className="mt-8 p-5 rounded-2xl bg-[#020617] border border-white/10 flex items-start gap-4">
                <div className="w-11 h-11 rounded-full bg-[#d4af37] text-black flex items-center justify-center font-black text-lg shrink-0">
                  ﷽
                </div>
                <div>
                  <div className="text-sm font-black text-white">
                    مستوحى من مفهوم الحِسبة في التراث
                  </div>
                  <div className="mt-1 text-xs sm:text-sm leading-[1.7] text-white/60">
                    نظام رقابة وضبط السوق بالعدل. كل قرش محسوب، كل حركة مسجلة في سجل الرقابة الجنائي،
                    بلا تلاعب.
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              {[
                {
                  n: '01',
                  title: 'أوفلاين 100% لا يحتاج إنترنت',
                  desc: 'يعمل أثناء انقطاع الشبكة بكامل طاقته. قاعدة بيانات محلية فائقة السرعة والأمان، مع مزامنة سحابية وشبكية اختيارية بين الكاشير والمطبخ والإدارة.',
                  badge: 'يعمل بدون إنترنت',
                  border: 'border-emerald-500/30',
                },
                {
                  n: '02',
                  title: 'رخصة تملك دائمة مدى الحياة',
                  desc: 'رخصة تملك كاملة لجهازك. لا اشتراكات شهرية تستنزف أرباحك؛ تشتري مرة واحدة وتملك النظام للأبد.',
                  badge: 'رخصة تملك دائمة',
                  border: 'border-[#d4af37]/35',
                },
                {
                  n: '03',
                  title: 'دعم فني هندسي مباشر وسريع',
                  desc: 'تتواصل مع المهندس محمد نبيل مباشرة، ليس رداً آلياً ولا وسيطاً. نفهم نشاطك ونقدم الحلول والمتابعة في نفس اليوم.',
                  badge: 'دعم فني مباشر',
                  border: 'border-violet-500/30',
                },
              ].map((card) => (
                <div
                  key={card.n}
                  className={`rounded-3xl bg-[#0f172a] border ${card.border} p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl font-black font-mono text-[#facc15]">{card.n}</span>
                      <span className="px-3 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-bold text-white/70">
                        {card.badge}
                      </span>
                    </div>
                    <h3 className="text-lg sm:text-xl font-black text-white leading-[1.4]">
                      {card.title}
                    </h3>
                    <p className="text-sm leading-[1.8] text-white/65">{card.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION: كاشير وإدارة - ربط ماكينات وتطبيقات الطلبات الخارجية (جاهز، هنقرستيشن، طلبات) */}
      <section id="roadmap-proposals" className="relative py-[90px] border-t border-white/[0.08] bg-[#090d16] overflow-hidden">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 text-xs tracking-wider font-bold text-[#d4af37] mb-4">
              <span className="w-8 h-px bg-[#d4af37]" />
              <span>CASHIER & ERP INTEGRATION • كاشير وإدارة متكاملة</span>
              <span className="w-8 h-px bg-[#d4af37]" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-white">
              كاشير وإدارة: وحدة الربط المباشر لماكينات وتطبيقات الطلبات (طلبات، جاهز، هنقرستيشن)
            </h2>
            <p className="mt-4 text-base text-white/70 leading-[1.8]">
              حل جذري لمعاناة أصحاب ومديري المطاعم والكافيهات: إلغاء الحاجة لإعادة كتابة إيصالات رول الورق يدوياً في الكاشير! أوردر التوصيل الخارجي يدخل مباشرة في حسابات الكاشير، ويُرسل فوراً لشاشة المطبخ KDS ويحدّث تقارير الأرباح والمخزون في ثانية واحدة.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-6 flex flex-col justify-between gap-3 hover:border-amber-500/40 transition overflow-hidden break-words max-w-full">
              <div>
                <div className="w-12 h-12 rounded-xl bg-amber-500/20 text-amber-400 font-black flex items-center justify-center text-xl mb-4">
                  🌐
                </div>
                <h3 className="text-lg font-black text-white">1. ربط API السحابي ومزامنة الويب هوك</h3>
                <p className="mt-2 text-sm text-white/65 leading-[1.7]">
                  استقبال الأوردرات فورياً من منصات التوصيل (Talabat, Hungerstation, Jahez, Mrsool) عبر Webhooks لتظهر في كاشير حِسبة وشاشة المطبخ تلقائياً بمجرد قبول الطلب على التابلت.
                </p>
              </div>
              <div className="pt-3 border-t border-white/[0.08] text-xs font-bold text-amber-300">
                ✓ أوتوماتيكي بالكامل لحظياً
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-6 flex flex-col justify-between gap-3 hover:border-emerald-500/40 transition overflow-hidden break-words max-w-full">
              <div>
                <div className="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-400 font-black flex items-center justify-center text-xl mb-4">
                  📷
                </div>
                <h3 className="text-lg font-black text-white">2. مسح باركود وإيصال ماكينة التوصيل</h3>
                <p className="mt-2 text-sm text-white/65 leading-[1.7]">
                  مسح الـ QR Code أو الباركود المطبوع على إيصال ماكينة التوصيل الخارجية بكاميرا الكاشير أو قارئ الليزر 2D لإدخال الأصناف والإضافات فوراً بثانية واحدة بدون خطأ يدوي.
                </p>
              </div>
              <div className="pt-3 border-t border-white/[0.08] text-xs font-bold text-emerald-300">
                ✓ استجابة فائقة السرعة بلمسة واحدة
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-6 flex flex-col justify-between gap-3 hover:border-purple-500/40 transition overflow-hidden break-words max-w-full">
              <div>
                <div className="w-12 h-12 rounded-xl bg-purple-500/20 text-purple-400 font-black flex items-center justify-center text-xl mb-4">
                  📱
                </div>
                <h3 className="text-lg font-black text-white">3. جسر إشعارات تابلت التوصيل المحلي</h3>
                <p className="mt-2 text-sm text-white/65 leading-[1.7]">
                  تطبيق مصغر يعمل على تابلت التوصيل، يلتقط إشعار الأوردر فور وصوله ويرسله مباشرة عبر الشبكة المحلية (LAN) لكاشير وإدارة حِسبة، محققاً استجابة فورية حتى بدون نت خارجي.
                </p>
              </div>
              <div className="pt-3 border-t border-white/[0.08] text-xs font-bold text-purple-300">
                ✓ يعمل على الشبكة المحلية بدون نت
              </div>
            </div>
          </div>

          {/* Quick Download Strip for Aggregator Bridge in Marketing Site */}
          <div className="mt-10 p-6 rounded-3xl bg-gradient-to-r from-[#0f172a] via-[#1e293b] to-[#0f172a] border border-[#d4af37]/35 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
            <div className="space-y-1 text-right">
              <div className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                <span className="text-[#facc15]">✨</span>
                <span>تثبيت وتشغيل أداة الربط المباشر لماكينات الطلبات في مطعمك:</span>
              </div>
              <p className="text-xs sm:text-sm text-white/70 leading-relaxed">
                متوفرة الآن كأداة تشغيل مستقلة وكود جاهز ضمن ملفات شاشة المطور في «منظومة حِسبة — كل شغلك محسوب».
              </p>
            </div>

            <button
              type="button"
              onClick={() => downloadStandaloneDeliveryAggregatorBridge()}
              className="px-6 py-3 rounded-full bg-gradient-to-b from-[#fde68a] to-[#d4af37] text-black font-black text-xs sm:text-sm flex items-center gap-2 shrink-0 cursor-pointer shadow-lg hover:brightness-110 transition whitespace-nowrap"
            >
              <span>تحميل ملف أداة الجسر المستقل</span>
              <span>↓</span>
            </button>
          </div>
        </div>
      </section>

      {/* FOOTER / CONTACT */}
      <footer
        id="contact"
        className="relative bg-[#020617] border-t border-white/10 overflow-hidden"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-16 grid lg:grid-cols-12 gap-8 items-center border-b border-white/10">
            <div className="lg:col-span-7">
              <h3 className="text-2xl sm:text-4xl font-black leading-[1.35] text-white">
                جاهز تخلي كل شغلك محسوب؟
              </h3>
              <p className="mt-3 text-sm sm:text-base text-white/65 max-w-[540px] leading-[1.8]">
                عرض تجريبي حي في منشأتك خلال 24 ساعة. نجهز الهاردوير، ندرب فريقك، ونضمن التشغيل
                أوفلاين من أول يوم.
              </p>
            </div>

            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3">
              <a
                href="tel:01151586158"
                className="min-h-[52px] px-5 sm:px-6 py-3 rounded-2xl sm:rounded-full bg-gradient-to-b from-[#facc15] to-[#d4af37] text-black font-black text-xs sm:text-sm md:text-base flex items-center justify-center gap-2.5 sm:gap-3 shadow-lg transition hover:-translate-y-0.5 text-center break-words"
              >
                <span className="w-7 h-7 rounded-full bg-black text-[#facc15] flex items-center justify-center text-sm shrink-0">
                  ☎
                </span>
                <span>اتصل الآن: 01151586158</span>
              </a>

              <a
                href="https://wa.me/201151586158?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%20%D9%85.%20%D9%85%D8%AD%D9%85%D8%AF%20%D9%86%D8%A8%D9%8A%D9%84%D8%8C%20%D8%A3%D8%B1%D9%8A%D8%AF%20%D8%AD%D8%AC%D8%B2%20%D8%B9%D8%B1%D8%B6%20%D8%AA%D8%AC%D8%B1%D9%8A%D8%A8%D9%8A%20%D9%84%D9%85%D9%86%D8%B8%D9%88%D9%85%D8%A9%20%D8%AD%D9%90%D8%B3%D8%A8%D8%A9%20POS"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[52px] px-5 sm:px-6 py-3 rounded-2xl sm:rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 flex items-center justify-center gap-2 sm:gap-2.5 text-xs sm:text-sm font-black text-emerald-300 transition text-center break-words"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981] animate-pulse shrink-0" />
                <span>تواصل واتساب مباشر • م. محمد نبيل</span>
              </a>
            </div>
          </div>

          <div className="py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-center text-[#d4af37] font-bold">
                ﷽
              </div>
              <div>
                <div className="text-sm font-black text-white">منظومة حِسبة — كل شغلك محسوب</div>
                <div className="text-xs text-white/50">
                  © 2026 • إعداد وتطوير م. محمد نبيل • القاهرة، مصر والخليج العربي
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-white/60 font-bold">
              <span>• يعمل أوفلاين 100% بدون نت</span>
              <span>• رخصة تملك دائمة مدى الحياة</span>
              <span>• مطابق للفاتورة الضريبية والإلكترونية</span>
            </div>
          </div>
        </div>
      </footer>

      {/* SECTOR DETAIL MODAL WHEN CLICKING ANY OF THE 12 CARDS */}
      {selectedSectorModal && (
        <div
          className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelectedSectorModal(null)}
        >
          <div
            className={`relative w-full max-w-[620px] rounded-3xl bg-[#0f172a] border-2 p-6 sm:p-7 shadow-2xl my-auto ${selectedSectorModal.borderClass}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className="w-14 h-14 rounded-2xl bg-white/[0.06] border flex items-center justify-center text-3xl shrink-0"
                  style={{ borderColor: `${selectedSectorModal.hex}66` }}
                >
                  {selectedSectorModal.icon}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xl font-black text-white leading-[1.35]">
                      {selectedSectorModal.name}
                    </h3>
                    <span
                      className="w-2.5 h-2.5 rounded-full animate-pulse shrink-0"
                      style={{
                        backgroundColor: selectedSectorModal.hex,
                        boxShadow: `0 0 10px ${selectedSectorModal.hex}`,
                      }}
                    />
                  </div>
                  <div className="text-xs text-white/70 font-medium mt-1">
                    {selectedSectorModal.en} • قطاع تجاري معتمد • {selectedSectorModal.count}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSectorModal(null)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white shrink-0 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="mt-4 text-sm leading-[1.8] text-white/80">
              {selectedSectorModal.summary}
            </p>

            <div className="mt-4 space-y-2.5 bg-[#020617] border border-white/10 rounded-2xl p-4">
              <div className="text-xs font-black text-[#facc15] mb-2">
                أهم إمكانيات القطاع المتخصصة:
              </div>
              {selectedSectorModal.highlights.map((item) => (
                <div key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-white/85">
                  <span
                    className="w-2 h-2 rounded-full mt-2 shrink-0"
                    style={{ backgroundColor: selectedSectorModal.hex }}
                  />
                  <span className="leading-[1.6]">{item}</span>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedSectorModal(null)}
                className="px-4 min-h-[40px] py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white/80 text-xs font-bold cursor-pointer text-center"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = selectedSectorModal.id;
                  setSelectedSectorModal(null);
                  handleEnterSystem(targetId, 'pos');
                }}
                className="px-4 min-h-[40px] py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold cursor-pointer text-center break-words"
              >
                فتح كاشير {selectedSectorModal.name}
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = selectedSectorModal.id;
                  setSelectedSectorModal(null);
                  handleEnterSystem(targetId);
                }}
                className="px-5 min-h-[40px] py-2 rounded-xl bg-gradient-to-b from-[#fde68a] to-[#d4af37] text-black text-xs sm:text-sm font-black shadow-lg cursor-pointer text-center break-words"
              >
                تجربة المنظومة الكاملة لهذا النشاط ←
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MarketingLandingView;
