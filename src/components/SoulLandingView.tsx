import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Menu,
  MessageCircle,
  Phone,
  Printer,
  Scale,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Store,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import type { BusinessActivityMode, AppDedicatedMode } from '../types';
import posTerminalImg from '../assets/images/pos_touch_terminal_1791308616413.jpg';
import printerImg from '../assets/images/thermal_receipt_printer_1791308629790.jpg';
import scannerImg from '../assets/images/barcode_scanner_pos_1791308645289.jpg';
import scaleImg from '../assets/images/cash_drawer_scale_1791308679016.jpg';
import heroBannerImg from '../assets/images/pos_hero_banner_1791029875685.jpg';

const WHATSAPP_NUMBER = '201151586158';
// نفس الرقم في مكان واحد بس — أي تعديل بيتطبق هنا على الرابط و على الرقم المعروض
const PHONE_DISPLAY = `0${WHATSAPP_NUMBER.slice(2)}`;
const SUPPORT_EMAIL = 'engmohnabil1@gmail.com';

const waLink = (text: string) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

// أرقام موحّدة عربي (١٢٣) زي باقي الصفحة — من غير خلط بين اللاتيني والعربي
const arNum = (value: number | string) =>
  String(value).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

const money = (value: number) => arNum(value.toLocaleString('en-US').replace(/,/g, '٬'));

// ---------------- صفحات الموقع المستقلّة: كل قسم ليه صفحته و رابطه ----------------
export type MarketingPageId = 'story' | 'features' | 'sectors' | 'try' | 'pricing' | 'faq';

interface MarketingPageMeta {
  file: string;
  label: string;
  h1: string;
  lede: string;
  blurb: string;
  sections: string[];
}

const MARKETING_PAGES: Record<MarketingPageId, MarketingPageMeta> = {
  story: {
    file: 'story.html',
    label: 'الحكاية',
    h1: 'حكاية حِسبة — سيستم كاشير عربي بدأ من كشكول ورق',
    lede: 'قبل أي كود وأي شاشة كان فيه كشكول وقلم جاف بيخلص في نص اليوم. الحكاية دي بتشرح لمين اتعمل النظام، وإيه اللي رفضنا نعمله عشان يفضل سهل.',
    blurb: 'ليه حِسبة اتعملت، ولمين.',
    sections: ['story'],
  },
  features: {
    file: 'features.html',
    label: 'المميزات',
    h1: 'مميزات سيستم الكاشير العربي حِسبة',
    lede: 'أوفلاين ١٠٠٪، مخازن، تقارير أرباح، وفاتورة محمية من التكرار. كل ميزة اتعملت عشان تحل وجع في المحل، مش عشان تزوّد قايمة.',
    blurb: 'الأوفلاين والمخازن والتقارير.',
    sections: ['features'],
  },
  sectors: {
    file: 'sectors.html',
    label: 'القطاعات',
    h1: '١٢ قطاع جاهز — كاشير للمطاعم والبقالة والملابس',
    lede: 'مش نفس الشاشة لكل حد: المطعم شغله طاولات وبون مطبخ، والبقالة باركود وصلاحية، والملابس مقاسات وألوان. اختار قطاع محلك وشوف اللي بيفرق.',
    blurb: 'اختار قطاع محلك.',
    sections: ['sectors'],
  },
  try: {
    file: 'try.html',
    label: 'جرّب الشاشة',
    h1: 'جرّب شاشة كاشير حِسبة من غير تسجيل',
    lede: 'شاشة بيع شغّالة ببيانات تجريبية: أصناف، كميات، خصم، وفاتورة مرقّمة. مش بتتسجل ولا بتتطبع، وبتشتغل من الموبايل.',
    blurb: 'شاشة الكاشير التفاعلية.',
    sections: ['try'],
  },
  pricing: {
    file: 'pricing.html',
    label: 'الباقات',
    h1: 'باقات حِسبة وطريقة التسعير',
    lede: 'السعر بنحدده بعد ما نعرف نشاطك وعدد الأجهزة، وإيه اللي داخل في كل باقة. مفيش رسوم على كل فاتورة ولا عقد مخفي.',
    blurb: 'الباقات واللي داخل فيها.',
    sections: ['pricing'],
  },
  faq: {
    file: 'faq.html',
    label: 'أسئلة وأجوبة',
    h1: 'أسئلة وأجوبة عن نظام الكاشير حِسبة',
    lede: 'الأسئلة اللي بتتكرر قبل الشراء: الرخصة، الأوفلاين، الدعم، والترقية. والإجابات مكتوبة صريحة من غير مبالغة.',
    blurb: 'إجابات الأسئلة المتكررة.',
    sections: ['faq'],
  },
};

const MARKETING_PAGE_LIST = Object.values(MARKETING_PAGES);

const NAV_ITEMS: { label: string; id: string }[] = [
  { label: 'الحكاية', id: 'story' },
  { label: 'المميزات', id: 'features' },
  { label: 'الشاشة', id: 'screen' },
  { label: 'جرّب', id: 'try' },
  { label: 'القطاعات', id: 'sectors' },
  { label: 'التجارب', id: 'proof' },
  { label: 'الباقات', id: 'pricing' },
  { label: 'أسئلة', id: 'faq' },
];

interface SoulLandingViewProps {
  currentBusinessType?: BusinessActivityMode;
  /** لو الصفحة مستقلة (story.html / pricing.html …) بنعرض قسمها بس */
  page?: MarketingPageId;
  onSelectPreviewActivity?: (activity: BusinessActivityMode) => void;
  onClose?: () => void;
  onLaunchDemo?: (mode?: AppDedicatedMode | null) => void;
}

interface SectorItem {
  id: BusinessActivityMode;
  name: string;
  note: string;
}

const SECTORS: SectorItem[] = [
  { id: 'restaurant_cafe', name: 'مطعم وكافيه', note: 'بون مطبخ، دليفري، وتقسيم فواتير الطاولات — حتى والمطبخ زحمة.' },
  { id: 'cafe_only', name: 'كافيه ومحمصة', note: 'حجم، إضافات، وتحميص — كل كوباية محسوبة بالمليم.' },
  { id: 'patisserie_sweets', name: 'حلويات ومخبوزات', note: 'طلبات مسبقة، عربون، ووزن بالكيلو من غير لخبطة.' },
  { id: 'coffee_mill_only', name: 'محمصة وبن', note: 'خلطات، وزن بالجرام، وأسعار بيع باللفة.' },
  { id: 'supermarket', name: 'بقالة وسوبر ماركت', note: 'باركود، ميزان، وتواريخ صلاحية قبل ما اللبن يبوظ.' },
  { id: 'retail_fashion', name: 'ملابس وأحذية', note: 'مقاسات، ألوان، واستبدال ١٤ يوم من غير ما تتلخبط.' },
  { id: 'gym_fitness', name: 'جيم ولياقة', note: 'اشتراكات، تجميد عضوية، وبوابات دخول بالكارت.' },
  { id: 'electrical_hardware', name: 'كهربا وسباكة', note: 'بيع بالمتر والقطعة، وتسعير خاص للفنيين.' },
  { id: 'bookstore_stationary', name: 'مكتبة وأدوات مكتبية', note: 'تصوير وطباعة، ورق، وأصناف بالمقاس.' },
  { id: 'perfumery', name: 'عطور وعطارة', note: 'تركيب بالمللي والجرام، وخصم الزجاجة والكحول.' },
  { id: 'produce_market', name: 'خضار وفاكهة', note: 'وزن حي، خصم العلبة الفارغة، وسعر يومي متغير.' },
  { id: 'beauty_salon', name: 'صالون تجميل', note: 'مواعيد، عمولات فنّيين، وباقات خدمات.' },
];

const FAQS: { q: string; a: string }[] = [
  {
    q: 'بيشتغل فعلاً من غير إنترنت؟',
    a: 'أيوه. قاعدة البيانات على جهازك نفسه، والفاتورة بتتطبع والصنف بيتخصم من المخزن حتى لو الراوتر مفصول. الإنترنت بيبقى مطلوب بس لمزامنة الفروع أو لرفع الفاتورة الضريبية.',
  },
  {
    q: 'لو النت قطع وسط البيع؟',
    a: 'مفيش حاجة بتقف. البيع بيكمل عادي، وأول ما الشبكة ترجع بيعمل مزامنة لوحده لكل اللي اتعمل في الفترة اللي فاتت.',
  },
  {
    q: 'الرخصة على الجهاز ولا على الحساب؟ ولو الجهاز اتغيّر؟',
    a: 'الرخصة مربوطة بسيريال الجهاز وبتتفعّل بكود، ومش محتاجة نت. لو غيّرت الجهاز بنقل الرخصة معاك — التفاصيل بتتحدد معاك وقت التعاقد.',
  },
  {
    q: 'الفاتورة الإلكترونية الضريبية شغالة؟',
    a: 'أيوه، فيه دعم لفاتورة مصر (ETA) والسعودية (ZATCA)، وبتتصدّر بالشكل اللي المصلحة بتطلبه.',
  },
  {
    q: 'بيدعم إيه من الهاردوير؟',
    a: 'طابعة حرارية 80mm (USB أو شبكة)، درج نقدية، قارئ باركود، ميزان باركود، شاشة عميل، وشاشة مطبخ. وبنركّبها معاك.',
  },
  {
    q: 'التدريب والدعم بعد الشراء؟',
    a: 'تدريب على شغلك انت مش على كتالوج، ودعم مباشر على واتساب مع اللي عمل النظام. مش روبوت ومش كول سنتر.',
  },
  {
    q: 'بياناتي فين وهل ليها نسخة احتياطية؟',
    a: 'بياناتك على جهازك، وفيه نسخة احتياطية بتتاخد بشكل دوري وتقدر تاخدها على فلاشة في أي وقت. مش حبيسة عند حد.',
  },
];

const VALUE_CARDS = [
  {
    icon: Zap,
    tag: 'سريع زي البرق',
    title: 'الكاشير بيبيع في ٣ ثواني حتى لو النت فاصل',
    desc: 'دوس، اطبع، خلص. النظام بيشتغل أوفلاين بالكامل، والفاتورة بتطلع حتى لو الراوتر نايم.',
  },
  {
    icon: ShieldCheck,
    tag: 'أمان الفاتورة',
    title: 'مفيش فاتورة هتتكرر مرتين تاني',
    desc: 'كل فاتورة ليها ختم وسيريال فريد — أي محاولة تكرار بتترفض فورًا وبتتسجل، والفاتورة موقّعة ومش قابلة للتعديل بعد طباعتها.',
  },
  {
    icon: Store,
    tag: 'متفصل عليك',
    title: '١٢ قطاع، كل واحد على مقاسه',
    desc: 'من بقالة السيدة لورشة في إمبابة: باركود، وزن، صلاحية، مقاسات، أو حتى عدد ساعات اشتراك.',
  },
];

// ---------------- محاكاة الكاشير (بيانات ثابتة — مبتتخزنش ولا بتتطبع) ----------------
type SimLine = { id: string; name: string; price: number; qty: number };

const SIM_PRODUCTS: { id: string; name: string; price: number }[] = [
  { id: 'koshari', name: 'كشري علبة كبيرة', price: 25 },
  { id: 'rice_pudding', name: 'رز بلبن', price: 15 },
  { id: 'pepsi', name: 'بيبسي', price: 15 },
  { id: 'water', name: 'مياه صغيرة', price: 5 },
  { id: 'salad', name: 'سلطة', price: 10 },
  { id: 'pickles', name: 'مخلل', price: 5 },
  { id: 'lentil_soup', name: 'شوربة عدس', price: 12 },
  { id: 'mint_tea', name: 'شاي بالنعناع', price: 8 },
  { id: 'fries', name: 'بطاطس مقلية', price: 20 },
  { id: 'orange_juice', name: 'عصير برتقال', price: 18 },
  { id: 'foul', name: 'فول مخصوص', price: 14 },
  { id: 'sandwich', name: 'شطايح', price: 9 },
];

const SIM_DISCOUNT_RATE = 0.1;

export const SoulLandingView: React.FC<SoulLandingViewProps> = ({
  onClose,
  onLaunchDemo,
  onSelectPreviewActivity,
  page,
}) => {
  const [activeSector, setActiveSector] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileNav, setMobileNav] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const pageMeta = page ? MARKETING_PAGES[page] : null;
  const visible = (id: string) => !page || MARKETING_PAGES[page].sections.includes(id);
  const pageHref = (id: string) => {
    const meta = MARKETING_PAGES[id as MarketingPageId];
    return meta ? `/${meta.file}` : `/#${id}`;
  };
  // في الصفحة المستقلة روابط التنقل بقت لينكات حقيقية، وفي الرئيسية بتفضل تمرير ناعم
  const navItems = NAV_ITEMS.map((item) => ({ ...item, href: page ? pageHref(item.id) : null }));

  const [calcDevices, setCalcDevices] = useState(2);
  const [calcMonthlyFee, setCalcMonthlyFee] = useState(950);
  const [calcYears, setCalcYears] = useState(3);

  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    []
  );

  const scrollToId = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setMobileNav(false);
  }, []);

  // الإجمالي = اشتراك نقطة كاشير واحد × عدد النقاط × 12 شهر × المدة
  const cloudTotalCost = useMemo(
    () => calcDevices * calcMonthlyFee * 12 * calcYears,
    [calcDevices, calcMonthlyFee, calcYears]
  );

  const activeSectorItem = SECTORS[activeSector];

  const pickSector = (index: number) => {
    setActiveSector(index);
    showToast(`قطاع ${SECTORS[index].name} — مفعّل، دوس على الزرار تحت عشان تفتحه`);
  };

  const trySector = (index: number) => {
    pickSector(index);
    if (onSelectPreviewActivity) onSelectPreviewActivity(SECTORS[index].id);
  };

  // محاكاة الكاشير — كل الحالة هنا في الذاكرة، مفيش أي كتابة على النظام الحقيقي
  const [simLines, setSimLines] = useState<SimLine[]>([
    { id: 'koshari', name: 'كشري علبة كبيرة', price: 25, qty: 1 },
    { id: 'pepsi', name: 'بيبسي', price: 15, qty: 1 },
  ]);
  const [simDiscount, setSimDiscount] = useState(false);
  const [simInvoiceNo, setSimInvoiceNo] = useState(1041);
  const [simReceipt, setSimReceipt] = useState<{ no: number; lines: SimLine[]; total: number } | null>(
    null
  );

  const simSubtotal = simLines.reduce((sum, line) => sum + line.price * line.qty, 0);
  const simDiscountValue = simDiscount ? Math.round(simSubtotal * SIM_DISCOUNT_RATE) : 0;
  const simTotal = simSubtotal - simDiscountValue;

  const addSimProduct = (product: { id: string; name: string; price: number }) => {
    setSimReceipt(null);
    setSimLines((prev) => {
      const existing = prev.find((line) => line.id === product.id);
      if (existing) {
        return prev.map((line) =>
          line.id === product.id ? { ...line, qty: line.qty + 1 } : line
        );
      }
      return [...prev, { id: product.id, name: product.name, price: product.price, qty: 1 }];
    });
  };

  const changeSimQty = (id: string, delta: number) => {
    setSimLines((prev) =>
      prev.flatMap((line) => {
        if (line.id !== id) return [line];
        const nextQty = line.qty + delta;
        return nextQty <= 0 ? [] : [{ ...line, qty: nextQty }];
      })
    );
  };

  const clearSimCart = () => {
    setSimLines([]);
    setSimDiscount(false);
  };

  const printSimInvoice = () => {
    if (!simLines.length) return;
    const no = simInvoiceNo;
    setSimReceipt({ no, lines: simLines, total: simTotal });
    setSimInvoiceNo((value) => value + 1);
    setSimLines([]);
    setSimDiscount(false);
    showToast(`فاتورة المعاينة رقم ${arNum(no)} — اتقفلت في العرض بس، مش متطبعة فعليًا`);
  };

  return (
    <div dir="rtl" className="hesba-soul min-h-screen bg-[var(--bg)] text-[var(--ink)] overflow-x-clip">
      <style>{`
        .hesba-soul {
          --bg: #F6F0E3;
          --bg2: #EFE7D6;
          --paper: #FFFDF7;
          --ink: #2B2117;
          --muted: #6B5D48;
          --line: #E2D6BE;
          --green: #0A4D2E;
          --green-light: #0F6B41;
          --terracotta: #C2571F;
          --terracotta-light: #E8A57A;
          --shadow: 0 10px 30px rgba(43, 33, 23, 0.07);
          font-family: 'Cairo', system-ui, -apple-system, sans-serif;
        }
        .hesba-soul .reem { font-family: 'Reem Kufi', 'Cairo', sans-serif; }
        .hesba-soul .hand {
          font-family: 'Aref Ruqaa', 'Cairo', serif;
          font-weight: 400;
        }
        .hesba-soul .paper-texture {
          background-image:
            radial-gradient(rgba(43, 33, 23, 0.045) 0.6px, transparent 0.6px),
            radial-gradient(rgba(43, 33, 23, 0.03) 0.6px, transparent 0.6px);
          background-size: 14px 14px, 22px 22px;
          background-position: 0 0, 7px 11px;
        }
        .hesba-soul .raise { box-shadow: var(--shadow); }
        /* لازم يفضل باين للمستخدم اللي بيمشي بالكيبورد */
        .hesba-soul a:focus-visible,
        .hesba-soul button:focus-visible,
        .hesba-soul [tabindex]:focus-visible {
          outline: 3px solid var(--terracotta);
          outline-offset: 2px;
          border-radius: 8px;
        }
        @keyframes soulSlideUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .hesba-soul .rise { animation: soulSlideUp 0.45s ease both; }
        @media (prefers-reduced-motion: reduce) {
          .hesba-soul .rise { animation: none; }
          .hesba-soul * { scroll-behavior: auto !important; }
        }
      `}</style>

      {/* ---------------- HEADER ---------------- */}
      <header
        className={`sticky top-0 z-40 border-b border-[var(--line)] transition-colors ${
          scrolled ? 'bg-[var(--bg)]/95 backdrop-blur-md shadow-[0_6px_20px_rgba(43,33,23,0.06)]' : 'bg-[var(--bg)]/85 backdrop-blur-sm'
        }`}
      >
        <div className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--green)] text-white flex items-center justify-center font-black text-xl reem shadow-sm shrink-0">
              حِ
            </div>
            <div className="leading-tight min-w-0">
              <div className="font-black text-[17px] tracking-tight">حِسبة</div>
              <div className="text-[11px] text-[var(--muted)] font-bold">HESBA POS • صنع في مصر</div>
            </div>
            <span className="hidden lg:inline-flex mr-2 px-2.5 py-1 rounded-full border border-[var(--line)] text-[11px] font-bold bg-[var(--paper)]">
              أوفلاين ١٠٠٪ • ١٢ قطاع
            </span>
          </div>

          <nav className="hidden xl:flex items-center gap-5 text-[13px] font-bold text-[var(--muted)]">
            {navItems.map((item) =>
              item.href ? (
                <a key={item.id} href={item.href} className="hover:text-[var(--ink)] transition-colors cursor-pointer">
                  {item.label}
                </a>
              ) : (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToId(item.id)}
                  className="hover:text-[var(--ink)] transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              )
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={waLink('مرحباً م. محمد نبيل، عايز أعرف تفاصيل منظومة حِسبة')}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex h-9 px-4 rounded-full bg-[var(--paper)] border border-[var(--line)] text-[13px] font-bold items-center hover:bg-white transition"
            >
              كلّمنا
            </a>
            <button
              type="button"
              onClick={() => scrollToId('try')}
              className="h-9 px-4 rounded-full bg-[var(--green)] text-white text-[13px] font-bold flex items-center gap-1.5 hover:bg-[var(--green-light)] transition cursor-pointer"
            >
              جرّب دلوقتي
              <ArrowLeft size={14} />
            </button>
            <button
              type="button"
              onClick={() => setMobileNav((v) => !v)}
              className="xl:hidden w-9 h-9 rounded-full border border-[var(--line)] bg-[var(--paper)] flex items-center justify-center cursor-pointer"
              aria-label={mobileNav ? 'إغلاق القائمة' : 'فتح القائمة'}
              aria-expanded={mobileNav}
              aria-controls="soul-mobile-nav"
            >
              {mobileNav ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </div>

        {mobileNav && (
          <div
            id="soul-mobile-nav"
            className="xl:hidden border-t border-[var(--line)] bg-[var(--paper)] px-5 py-3 grid grid-cols-2 gap-2 text-[13px] font-bold"
          >
            {navItems.map((item) =>
              item.href ? (
                <a key={item.id} href={item.href} className="text-right px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--line)] cursor-pointer">
                  {item.label}
                </a>
              ) : (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToId(item.id)}
                  className="text-right px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--line)] cursor-pointer"
                >
                  {item.label}
                </button>
              )
            )}
          </div>
        )}
      </header>

      {pageMeta && (
        <section className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 pt-8 pb-2">
          <nav aria-label="مسار التصفح" className="text-[11.5px] font-bold text-[var(--muted)]">
            <a href="/" className="hover:text-[var(--ink)] underline underline-offset-4">
              الرئيسية
            </a>
            <span className="mx-2 opacity-60">/</span>
            <span className="text-[var(--ink)]">{pageMeta.label}</span>
          </nav>
          <h1 className="mt-3 text-[26px] sm:text-[34px] font-extrabold leading-[1.25]">{pageMeta.h1}</h1>
          <p className="mt-3 text-[14px] leading-7 text-[var(--muted)] max-w-[72ch]">{pageMeta.lede}</p>
        </section>
      )}

      {!page && (
        <>
      {/* ---------------- HERO ---------------- */}
      <section className="relative mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 pt-10 lg:pt-16 pb-10 overflow-hidden">
        <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-8 lg:gap-10 items-start">
          <div className="rise">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--paper)] border border-[var(--line)] shadow-sm -rotate-1">
              <span className="w-2 h-2 rounded-full bg-[#2FB86B] animate-pulse" />
              <span className="text-[11px] font-bold">شغال حتى لو النت فاصل • معمول للمحل اللي تحت بيتك</span>
            </div>

            <h1 className="mt-6 text-[30px] sm:text-[40px] lg:text-[52px] font-extrabold leading-[1.15] tracking-tight">
              <span className="block">
                اتعمل عشان{' '}
                <span className="relative inline-block">
                  <span className="relative z-10">عم عبده</span>
                  <span className="absolute bottom-1 left-0 right-0 h-[10px] bg-[var(--terracotta-light)]/50 -rotate-1" />
                </span>{' '}
                ما يتلخبطش
              </span>
              <span className="block">
                في{' '}
                <span className="hand text-[var(--terracotta)] text-[34px] sm:text-[46px] lg:text-[58px] leading-none inline-block -rotate-1">
                  الحساب تاني
                </span>
              </span>
            </h1>

            {/* سطر الكلمات المفتاحية — ده اللي بيترتب على جوجل + بيفهم الزائر الجديد */}
            <p className="mt-4 text-[15px] sm:text-[16px] font-black text-[var(--green)] leading-7">
              سيستم كاشير و مخازن عربي للأندرويد والويندوز — يشتغل أوفلاين ١٠٠٪، فاتورة إلكترونية،
              تقارير أرباح، و ١٢ قطاع جاهز.
            </p>

            <p className="mt-3 text-[15px] lg:text-[17px] leading-8 text-[var(--muted)] max-w-[50ch] font-medium">
              كان بيحسب في كشكول صغير، والورقة بتضيع، والزبون بيمشي زعلان.
              <span className="text-[var(--ink)] font-bold"> حِسبة اتعملت عشان الكشكول ده يرتاح بقى.</span>{' '}
              كل تفصيلة في محلك ومخزنك وفواتيرك محسوبة بالقرش.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => scrollToId('try')}
                className="group h-[52px] px-7 rounded-full bg-[var(--green)] text-white font-black text-[15px] flex items-center gap-2 shadow-[0_8px_20px_rgba(10,77,46,0.25)] hover:-translate-y-0.5 transition-all cursor-pointer"
              >
                جرّب الكاشير بنفسك
                <span className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center group-hover:bg-white group-hover:text-[var(--green)] transition">
                  <ArrowLeft size={14} />
                </span>
              </button>
              <a
                href={waLink('مرحباً م. محمد نبيل، شفت موقع حِسبة وعايز أعرف السعر')}
                target="_blank"
                rel="noopener noreferrer"
                className="h-[52px] px-6 rounded-full bg-[var(--paper)] border border-dashed border-[var(--line)] text-[13px] font-bold flex items-center gap-2 hover:bg-white transition"
              >
                <MessageCircle size={16} className="text-[#25D366]" />
                اعرف السعر على واتساب
              </a>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11.5px] font-bold text-[var(--muted)] border-t border-dotted border-[var(--line)] pt-4 max-w-[520px]">
              <span className="px-2 py-1 rounded bg-[var(--paper)] border border-[var(--line)]">فاتورة موقّعة ومحمية من التكرار</span>
              <span>• ١٢ قطاع محميين</span>
              <span>• رخصة جهاز بدون نت</span>
            </div>

            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                className="mt-5 inline-flex items-center gap-1.5 text-[12px] font-bold text-[var(--muted)] hover:text-[var(--ink)] transition cursor-pointer"
              >
                <ArrowLeft size={13} className="rotate-180" />
                رجوع للمنظومة
              </button>
            ) : (
              onLaunchDemo && (
                <button
                  type="button"
                  onClick={() => onLaunchDemo(null)}
                  className="mt-5 inline-flex items-center gap-1.5 text-[12px] font-bold text-[var(--green)] hover:text-[var(--green-light)] transition cursor-pointer underline underline-offset-4"
                >
                  <ArrowLeft size={13} className="rotate-180" />
                  افتح المنظومة كاملة
                </button>
              )
            )}
          </div>

          {/* إطار ورقي لصورة الكاشير */}
          <div className="relative lg:sticky lg:top-[90px] rise">
            <div className="relative bg-[var(--paper)] rounded-[26px] border border-[var(--line)] p-3 shadow-[0_20px_60px_rgba(10,77,46,0.12)] rotate-[0.8deg] hover:rotate-0 transition-transform duration-500">
              <div className="absolute -top-3 right-10 w-[60px] h-[14px] rounded-full bg-[#C9C5BA]/80 shadow-sm rotate-[-8deg]" />
              <div className="rounded-[18px] overflow-hidden border border-[var(--line)] bg-[#F0E6CE]">
                <img
                  src={posTerminalImg}
                  alt="شاشة كاشير حِسبة على تابلت لمس على كاونتر محل (صورة توضيحية)"
                  className="w-full h-[300px] sm:h-[340px] object-cover"
                  width={900}
                  height={672}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                />
              </div>
              <div className="pt-3 pb-1 px-1 flex items-center justify-between gap-2">
                <div className="text-[11px] font-bold text-[var(--muted)]">
                  كاشير حِسبة على تابلت لمس — صورة توضيحية
                </div>
                <div className="text-[11px] font-bold px-2 py-1 rounded-full bg-[#E8F5E9] text-[#0a4d2e] border border-[#C8E6C9]">
                  أوفلاين ١٠٠٪
                </div>
              </div>
            </div>
            <div className="absolute -right-3 top-[55%] hidden lg:block">
              <div className="w-[124px] bg-[#FFF8E7] border border-[var(--line)] rounded-[12px] p-2 rotate-[4deg] shadow-sm">
                <div className="text-[11px] leading-5 font-bold">مفيش ورقة هتضيع تاني يا عم عبده!</div>
                <div className="hand text-[13px] text-[var(--terracotta)] mt-1">- محمد</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- STATS STRIP ---------------- */}
      <section className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 pb-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { icon: WifiOff, t: 'أوفلاين بالكامل', s: 'بدون نت ولا سيرفر' },
            { icon: Store, t: '١٢ قطاع', s: 'كل قطاع متفصل' },
            { icon: ShieldCheck, t: 'فاتورة محمية', s: 'موقّعة ومنع تكرار' },
            { icon: MessageCircle, t: 'دعم مباشر', s: 'مع صاحب النظام' },
          ].map((item) => (
            <div
              key={item.t}
              className="bg-[var(--paper)] border border-[var(--line)] rounded-2xl p-4 flex items-center gap-3 raise"
            >
              <div className="w-9 h-9 rounded-xl bg-[var(--bg2)] border border-[var(--line)] flex items-center justify-center shrink-0">
                <item.icon size={17} className="text-[var(--green)]" />
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-black truncate">{item.t}</div>
                <div className="text-[11px] text-[var(--muted)] font-bold truncate">{item.s}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

        </>
      )}

      {/* ---------------- STORY ---------------- */}
      {visible('story') && (
      <section id="story" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-10 lg:py-14">
        <div className="grid lg:grid-cols-[0.9fr_1.1fr] gap-8 items-center bg-[var(--paper)] border border-[var(--line)] rounded-[28px] p-5 sm:p-6 lg:p-10 shadow-[var(--shadow)] relative overflow-hidden">
          <div className="relative">
            <div className="aspect-[4/3] rounded-[18px] bg-[#F5E8C7] border border-[var(--line)] overflow-hidden relative">
              <img
                src={heroBannerImg}
                alt="كاشير ومحل مصري صغير أثناء البيع (صورة توضيحية)"
                className="w-full h-full object-cover"
                width={900}
                height={502}
                loading="lazy"
                decoding="async"
              />
            </div>
            <div className="absolute top-0 right-1/2 translate-x-1/2 w-[80px] h-[18px] bg-[#FFF1A8]/80 rotate-[-2deg] border border-[#E8D9B0]" />
            <div className="absolute -bottom-3 -left-2 bg-[var(--green)] text-white px-3 py-1.5 rounded-full text-[11px] font-bold -rotate-2">
              من الشارع المصري
            </div>
          </div>

          <div>
            <div className="inline-flex items-center gap-2 text-[12px] font-black tracking-widest text-[var(--terracotta)]">
              <span className="w-6 h-[2px] bg-[var(--terracotta)]" />
              حكاية حِسبة
            </div>
            <h2 className="mt-3 text-[26px] sm:text-[30px] lg:text-[36px] font-extrabold leading-[1.2]">
              أنا محمد، شفت محلات
              <br />
              بتخسر عشان{' '}
              <span className="hand text-[var(--terracotta)] text-[28px] lg:text-[40px]">حساب غلط</span>
            </h2>
            <div className="mt-5 space-y-4 text-[15px] leading-8">
              <p>
                كنت بنزل السيدة والحسين، أدخل محل كشري، ألاقيه بيكتب الفاتورة بإيده، وبعدين يرجع يعد تاني.
                مرة لقيت واحد خسر ٤٠٠ جنيه في يوم عشان نسي يكتب بيع.
              </p>
              <p className="bg-[#FFF1C7]/60 border-r-4 border-[var(--terracotta)] pr-4 py-2 rounded-l-[10px] font-bold">
                فقررت أعمل حِسبة. مش سيستم معقد، لأ. حاجة زي ابن المحل، فاهمك، وبيحسبها صح وانت بتشرب الشاي.
              </p>
              <p className="text-[var(--muted)]">
                ١٢ قطاع، كل قطاع ليه حكايته، بس كلهم ليهم نفس الروح: محل مصري بسيط عايز يكسب بالحلال من غير لخبطة.
              </p>
            </div>
            <div className="mt-6 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[var(--green)] text-white flex items-center justify-center font-black">م</div>
              <div>
                <div className="font-bold text-[13px]">محمد نبيل — مؤسس حِسبة</div>
                <div className="text-[12px] text-[var(--muted)]">صانع النظام، ومسؤول الدعم بنفسه</div>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* ---------------- FEATURES ---------------- */}
      {visible('features') && (
      <section id="features" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <h2 className="text-[24px] lg:text-[30px] font-extrabold leading-tight">
            مش مميزات.. دي حاجات
            <br />
            هتريح دماغك بجد
          </h2>
          <div className="hidden sm:flex items-center gap-2 text-[12px] font-bold text-[var(--muted)]">
            <span>جرّبها بنفسك</span>
            <span className="w-8 h-px bg-[var(--line)]" />
            <span className="hand text-[16px] text-[var(--terracotta)]">بسيطة زي كوباية الشاي</span>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {VALUE_CARDS.map((card, index) => (
            <div
              key={card.title}
              className="group relative bg-[var(--paper)] border border-[var(--line)] rounded-[20px] p-5 raise hover:shadow-[0_12px_40px_rgba(10,77,46,0.12)] transition-all"
              style={{ transform: `rotate(${index === 0 ? -1.2 : index === 1 ? 0.8 : -0.6}deg)` }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="w-10 h-10 rounded-xl bg-[var(--bg2)] border border-[var(--line)] flex items-center justify-center">
                  <card.icon size={19} className="text-[var(--green)]" />
                </div>
                <span className="text-[11px] font-black px-2.5 py-1 rounded-full bg-[var(--green)] text-white whitespace-nowrap">
                  {card.tag}
                </span>
              </div>
              <h3 className="mt-4 text-[17px] font-extrabold leading-[1.35]">{card.title}</h3>
              <p className="mt-2.5 text-[13px] leading-6 text-[var(--muted)] font-medium">{card.desc}</p>
              <button
                type="button"
                onClick={() => scrollToId('screen')}
                className="mt-4 flex items-center gap-2 text-[12px] font-bold text-[var(--green)] cursor-pointer"
              >
                شوف الشاشة
                <ArrowLeft size={13} className="group-hover:-translate-x-1 transition-transform" />
              </button>
              <div className="absolute -top-2 right-8 w-[50px] h-[12px] bg-[#FFF1A8]/70 rotate-3 border border-[#E8D9B0]/50" />
            </div>
          ))}
        </div>
      </section>
      )}

      {/* ---------------- SECTORS ---------------- */}
      {visible('sectors') && (
      <section id="sectors" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-8">
        <div className="bg-[var(--green)] rounded-[24px] p-5 lg:p-7 text-[#FFF8E7] relative overflow-hidden">
          <div className="absolute left-0 top-0 w-[300px] h-[300px] bg-[var(--terracotta)]/20 rounded-full blur-[50px] pointer-events-none" />
          <div className="relative">
            <div className="flex flex-wrap items-center gap-3 justify-between">
              <h2 className="text-[20px] lg:text-[24px] font-extrabold">١٢ قطاع — دوس على قطاعك</h2>
              <span className="text-[11px] text-white/75">دوس على قطاعك وشوف إزاي النظام بيتظبط عليه</span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {SECTORS.map((sector, index) => (
                <button
                  key={sector.id}
                  type="button"
                  onClick={() => pickSector(index)}
                  className={`px-3 py-1.5 rounded-full border text-[12px] font-bold transition cursor-pointer ${
                    activeSector === index
                      ? 'bg-white text-[#2B2117] border-white scale-105'
                      : 'border-white/20 hover:border-white/40 text-white/80 hover:bg-white/10'
                  }`}
                >
                  {sector.name}
                </button>
              ))}
            </div>

            <div className="mt-5 grid md:grid-cols-[auto_1fr] gap-3 items-center">
              <div className="text-[11px] text-white/75">
                قطاع نشط: <span className="text-white font-bold">{activeSectorItem.name}</span>
              </div>
              <div className="text-[13px] bg-white/10 border border-white/10 rounded-2xl px-4 py-2.5 font-medium leading-6">
                <span className="text-[#F2A26A] font-black">↳ </span>
                {activeSectorItem.note}
              </div>
            </div>

            <button
              type="button"
              onClick={() => trySector(activeSector)}
              className="mt-4 h-10 px-5 rounded-full bg-white text-[#2B2117] text-[12px] font-black inline-flex items-center gap-2 hover:bg-[#FFF8E7] transition cursor-pointer"
            >
              افتح المنظومة على قطاع «{activeSectorItem.name}»
              <ArrowLeft size={13} />
            </button>
          </div>
        </div>
      </section>
      )}

      {/* ---------------- SCREEN ---------------- */}
      {visible('screen') && (
      <section id="screen" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-10">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-8 items-center">
          <div className="relative order-2 lg:order-1">
            <div className="relative rounded-[24px] overflow-hidden border-[8px] border-[#2B2117] bg-[#2B2117] shadow-[0_24px_80px_rgba(0,0,0,0.25)] -rotate-[0.5deg]">
              <div className="h-[18px] bg-[#C49A5A] border-b border-[#2B2117] flex items-center px-3 gap-1">
                <span className="w-2 h-2 rounded-full bg-[#8B5E2F]" />
                <span className="w-2 h-2 rounded-full bg-[#8B5E2F]" />
                <span className="mr-auto text-[8px] font-black">كاونتر المحل • خشب زان</span>
              </div>
              <div className="bg-[#FFFEF9] p-3">
                <div className="flex gap-3">
                  <div className="flex-1">
                    <div className="flex items-center justify-between bg-[#0a4d2e] text-white rounded-lg px-3 py-2">
                      <span className="font-black text-[12px]">حِسبة - كاشير</span>
                      <span className="text-[10px] bg-white/15 px-2 py-0.5 rounded-full">وردية صباحية</span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {[
                        { n: 'كشري علبة كبيرة', p: '٢٥ج' },
                        { n: 'رز بلبن', p: '١٥ج' },
                        { n: 'بيبسي', p: '١٥ج' },
                        { n: 'مياه صغيرة', p: '٥ج' },
                        { n: 'سلطة', p: '١٠ج' },
                        { n: 'مخلل', p: '٥ج' },
                      ].map((item) => (
                        <div key={item.n} className="bg-white border border-[#E8D9B0] rounded-lg p-2 text-center">
                          <div className="text-[10px] font-bold">{item.n}</div>
                          <div className="text-[11px] font-black text-[#0a4d2e] mt-1">{item.p}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="w-[38%] bg-[#FFF8E7] border border-[#E8D9B0] rounded-[10px] p-2">
                    <div className="text-[10px] font-black border-b border-dashed border-[#2B2117] pb-1">الفاتورة الحالية</div>
                    <div className="mt-2 space-y-1.5 text-[10px]">
                      <div className="flex justify-between">
                        <span>كشري ×١</span>
                        <span>٢٥ج</span>
                      </div>
                      <div className="flex justify-between">
                        <span>بيبسي ×١</span>
                        <span>١٥ج</span>
                      </div>
                      <div className="flex justify-between font-black border-t border-dashed mt-2 pt-2">
                        <span>الإجمالي</span>
                        <span>٤٠ج</span>
                      </div>
                    </div>
                    <div className="mt-3 w-full h-8 rounded-full bg-[#0a4d2e] text-white text-[11px] font-black flex items-center justify-center">
                      اطبع و بيع
                    </div>
                    <div className="mt-2 text-[8px] text-center text-[#6B5D48]">الفاتورة محمية من التكرار</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="absolute -right-3 -bottom-3 bg-[var(--terracotta)] text-white px-3 py-1.5 rounded-full text-[11px] font-black -rotate-6 shadow">
              محاكاة توضيحية للشاشة
            </div>
          </div>

          <div className="order-1 lg:order-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFF1C7] border border-[#E8D9B0] text-[11px] font-bold">
              <Sparkles size={13} />
              شاشة تتفهم بالنظر، مش بالكتالوج
            </div>
            <h2 className="mt-4 text-[26px] sm:text-[28px] font-extrabold leading-[1.25]">
              مفيش قوائم بتلف،
              <br />
              ومفيش إنجليزي يلخبطك
            </h2>
            <p className="mt-3 text-[14px] leading-7 text-[var(--muted)]">
              كل زر ليه مكان ثابت، وكل سعر باين زي الشمس. حتى لو ابنك الصغير واقف على الكاشير، هيبيع.
              ولو حبيت تجرب بنفسك، تحت في قسم «جرّب» فيه شاشة كاشير شغّالة من غير تسجيل.
            </p>
            <div className="mt-5 space-y-3 text-[13px] font-bold">
              {[
                'خط كبير يتشاف حتى لو نظرك ضعيف',
                'ألوان هادية تريح العين وانت شغال ١٢ ساعة',
                'زر «اطبع و بيع» قد كف الإيد، متتوهش',
              ].map((item) => (
                <div key={item} className="flex gap-2 items-start">
                  <span className="w-5 h-5 rounded-full bg-[#E8F5E9] text-[#0a4d2e] flex items-center justify-center shrink-0 mt-0.5">
                    <Check size={11} />
                  </span>
                  {item}
                </div>
              ))}
            </div>

            {/* صور معدات توضيحية */}
            <div className="mt-6 grid grid-cols-3 gap-2">
              {[
                { src: printerImg, label: 'طابعة 80mm', icon: Printer },
                { src: scannerImg, label: 'قارئ باركود', icon: ScanLine },
                { src: scaleImg, label: 'ميزان ودرج', icon: Scale },
              ].map((item) => (
                <div key={item.label} className="bg-[var(--paper)] border border-[var(--line)] rounded-xl overflow-hidden">
                  <img
                    src={item.src}
                    alt={`${item.label} (صورة توضيحية)`}
                    className="w-full h-16 object-cover"
                    width={900}
                    height={672}
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="px-2 py-1.5 flex items-center gap-1 text-[11px] font-bold text-[var(--muted)]">
                    <item.icon size={11} />
                    <span className="truncate">{item.label}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* ---------------- TRY (محاكاة كاشير تفاعلية) ---------------- */}
      {visible('try') && (
      <section id="try" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-10">
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <h2 className="text-[22px] font-extrabold">جرّب الكاشير بنفسك</h2>
          <span className="hand text-[18px] text-[var(--terracotta)]">شاشة شغّالة بجد</span>
        </div>

        <p className="text-[13.5px] leading-7 text-[var(--muted)] max-w-[75ch]">
          دي نفس شاشة البيع اللي هيستخدمها الكاشير: دوس على أي صنف، غيّر الكميات، طبّق خصم، واقفل الفاتورة.
          <b className="text-[var(--ink)]"> كل حاجة هنا تجريبية</b> — مفيش تسجيل، مفيش رخصة، والفاتورة مش
          بتتطبع فعليًا ولا بتسجل في أي تقرير.
        </p>

        <div className="mt-4 mb-4 flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="px-2.5 py-1 rounded-full bg-[#FFF1C7] border border-[#E8D9B0]">
            عرض توضيحي • بيانات ثابتة
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#E8F5E9] border border-[#BFE3CC] text-[var(--green)]">
            من غير تسجيل ولا فيزا
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[var(--paper)] border border-[var(--line)]">
            شغّال على الموبايل
          </span>
        </div>

        <div className="rounded-[24px] border-[6px] border-[var(--green)] bg-[#FFFEF9] shadow-[0_24px_60px_rgba(10,77,46,0.18)] overflow-hidden">
          <div className="bg-[var(--green)] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-[13px]">حِسبة — شاشة الكاشير</span>
            <span className="text-[11px] bg-white/15 px-2 py-0.5 rounded-full">وردية صباحية • معاينة</span>
          </div>

          <div className="p-3 sm:p-4 grid lg:grid-cols-[1.1fr_0.9fr] gap-4">
            {/* الأصناف */}
            <div>
              <div className="flex items-center justify-between mb-2 gap-2">
                <span className="text-[12px] font-black">الأصناف — دوس تضيف للفاتورة</span>
                <button
                  type="button"
                  onClick={clearSimCart}
                  className="text-[11.5px] font-bold text-[var(--muted)] hover:text-[var(--ink)] underline underline-offset-4 cursor-pointer"
                >
                  فضّي السلة
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SIM_PRODUCTS.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => addSimProduct(product)}
                    className="bg-white border border-[#E8D9B0] rounded-xl p-2.5 text-center hover:border-[var(--green)] hover:bg-[#F3FAF5] active:scale-[0.98] transition cursor-pointer"
                  >
                    <span className="block text-[11.5px] font-bold leading-5">{product.name}</span>
                    <span className="block text-[12.5px] font-black text-[var(--green)] mt-1">
                      {arNum(product.price)} ج
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* السلة / الفاتورة المقفلة */}
            <div className="bg-[#FFF8E7] border border-[#E8D9B0] rounded-2xl p-3 flex flex-col">
              {simReceipt ? (
                <div>
                  <div className="flex items-center justify-between border-b border-dashed border-[#2B2117] pb-2 gap-2">
                    <span className="text-[12px] font-black">فاتورة رقم {arNum(simReceipt.no)}</span>
                    <span className="text-[11px] font-bold text-[var(--green)]">اتقفلت في المعاينة</span>
                  </div>
                  <div className="mt-2 space-y-1.5 text-[12px]">
                    {simReceipt.lines.map((line) => (
                      <div key={line.id} className="flex justify-between gap-2">
                        <span className="truncate">
                          {line.name} ×{arNum(line.qty)}
                        </span>
                        <span className="font-bold shrink-0">{arNum(line.price * line.qty)} ج</span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-dashed border-[#2B2117] pt-2 mt-2 text-[15px] font-black gap-2">
                      <span>الإجمالي</span>
                      <span className="text-[var(--green)]">{money(simReceipt.total)} ج</span>
                    </div>
                  </div>
                  <div className="mt-3 rounded-xl bg-white border border-[#E8D9B0] px-3 py-2.5 text-center">
                    <div className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#E8F5E9] text-[var(--green)]">
                      <Check size={15} />
                    </div>
                    <p className="mt-1.5 text-[11.5px] font-bold text-[var(--muted)] leading-6">
                      في النظام الحقيقي الفاتورة بتتطبع وتتسجل بختم فريد يمنع التكرار. هنا اتسجلت في العرض
                      الوضوحي بس.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSimReceipt(null)}
                    className="mt-3 w-full h-11 rounded-full bg-[var(--ink)] text-[var(--bg)] text-[13px] font-black hover:opacity-90 transition cursor-pointer"
                  >
                    ابدأ بيع جديد
                  </button>
                </div>
              ) : (
                <div className="flex flex-col h-full">
                  <div className="flex items-center justify-between border-b border-dashed border-[#2B2117] pb-2 gap-2">
                    <span className="text-[12px] font-black">الفاتورة الحالية</span>
                    <span className="text-[11px] font-bold text-[var(--muted)]">رقم {arNum(simInvoiceNo)}</span>
                  </div>

                  <div
                    className="mt-2 space-y-2 min-h-[132px] max-h-[190px] overflow-y-auto pr-0.5"
                    aria-live="polite"
                  >
                    {simLines.length === 0 ? (
                      <p className="text-[11.5px] text-[var(--muted)] text-center py-7 border border-dashed border-[var(--line)] rounded-xl bg-white">
                        السلة فاضية — دوس على أي صنف من جنبك
                      </p>
                    ) : (
                      simLines.map((line) => (
                        <div key={line.id} className="flex items-center gap-2 text-[12px]">
                          <span className="flex-1 truncate font-bold">{line.name}</span>
                          <span className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={`إنقاص ${line.name}`}
                              onClick={() => changeSimQty(line.id, -1)}
                              className="w-6 h-6 rounded-md bg-white border border-[#E8D9B0] font-black leading-none cursor-pointer hover:border-[var(--terracotta)]"
                            >
                              -
                            </button>
                            <span className="w-5 text-center font-black">{arNum(line.qty)}</span>
                            <button
                              type="button"
                              aria-label={`زيادة ${line.name}`}
                              onClick={() => changeSimQty(line.id, 1)}
                              className="w-6 h-6 rounded-md bg-white border border-[#E8D9B0] font-black leading-none cursor-pointer hover:border-[var(--green)]"
                            >
                              +
                            </button>
                          </span>
                          <span className="w-16 text-left font-black shrink-0">
                            {arNum(line.price * line.qty)} ج
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="mt-3 border-t border-dashed border-[#2B2117] pt-2 space-y-1.5 text-[12px]">
                    <div className="flex justify-between gap-2">
                      <span>الإجمالي قبل الخصم</span>
                      <span className="font-bold">{money(simSubtotal)} ج</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSimDiscount((value) => !value)}
                      aria-pressed={simDiscount}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg border text-[11.5px] font-bold cursor-pointer transition ${
                        simDiscount
                          ? 'bg-[#E8F5E9] border-[var(--green)] text-[var(--green)]'
                          : 'bg-white border-[#E8D9B0] text-[var(--muted)] hover:border-[var(--green)]'
                      }`}
                    >
                      <span>خصم ١٠٪ — دوس للتفعيل</span>
                      <span>{simDiscount ? `خصم ${arNum(simDiscountValue)} ج` : 'بدون خصم'}</span>
                    </button>
                    <div className="flex justify-between gap-2 text-[16px] font-black">
                      <span>الإجمالي</span>
                      <span className="text-[var(--green)]">{money(simTotal)} ج</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={printSimInvoice}
                    disabled={!simLines.length}
                    className="mt-3 w-full h-12 rounded-full bg-[var(--green)] text-white text-[13.5px] font-black hover:bg-[var(--green-light)] disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                  >
                    اطبع و بيع (نسخة المعاينة)
                  </button>
                  <p className="mt-2 text-[11px] text-center text-[var(--muted)] leading-6">
                    مفيش طابعة متصلة — الفاتورة بتظهر هنا بس
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* ---------------- PROOF (نماذج موضّحة) ---------------- */}
      {visible('proof') && (
      <section id="proof" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-8">
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <h2 className="text-[22px] font-extrabold">الفايدة اللي بيلاقيها المحل</h2>
          <span className="hand text-[18px] text-[var(--terracotta)]">من نشاطات مختلفة</span>
        </div>

        <div className="mb-4 text-[11px] font-bold text-[var(--muted)] bg-[var(--paper)] border border-dashed border-[var(--line)] rounded-xl px-3 py-2 inline-flex items-start gap-2 max-w-full">
          <ShieldCheck size={14} className="text-[var(--green)] shrink-0 mt-0.5" />
          <span>
            الكروت دي <b>نماذج توضيحية</b> لشكل التجربة من نشاطات مختلفة — مش شهادات عملاء حقيقية. بنستبدلها
            بشهادات وأسماء محلات فعلية أول ما توصلنا.
          </span>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {[
            {
              shop: 'محل كشري — السيدة زينب',
              owner: 'نموذج توضيحي',
              text: 'كان بيقفل كل يوم ويقعد ساعتين يحسب. بعد ما اتعمل الحساب على الكاشير، التقفيل بقى دقايق والتقرير بيوصله على واتساب.',
              color: '#FFF1C7',
            },
            {
              shop: 'عطارة — الحسين',
              owner: 'نموذج توضيحي',
              text: 'الوزن والجرامات كانت بتلخبطه. الوزن بالجرام بيتحسب بالقرش، والخلطات محفوظة باسم صاحبها.',
              color: '#E8F5E9',
            },
            {
              shop: 'مكتبة — إمبابة',
              owner: 'نموذج توضيحي',
              text: 'كان فاكره سيستم معقد زي اللي شافه عند غيره. طلع أبسط من الواتساب: دوس، اطبع، خلص.',
              color: '#FFE4D6',
            },
          ].map((item, index) => (
            <div
              key={index}
              className="border border-[var(--line)] rounded-[18px] p-4 relative"
              style={{ background: item.color }}
            >
              <div className="absolute top-3 left-3 text-[22px] opacity-20">“</div>
              <div className="text-[13px] leading-6 font-medium min-h-[72px]">{item.text}</div>
              <div className="mt-3 flex items-center gap-2 border-t border-black/10 pt-3">
                <div className="w-8 h-8 rounded-full bg-[#2B2117] text-white flex items-center justify-center text-[11px] font-black shrink-0">
                  {item.shop.charAt(0)}
                </div>
                <div className="min-w-0">
                  <div className="font-black text-[12px] truncate">{item.shop}</div>
                  <div className="text-[11px] text-[#5A4D3A]">{item.owner}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {/* ---------------- CALCULATOR ---------------- */}
      {visible('calculator') && (
      <section id="calculator" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-10">
        <div className="bg-[var(--paper)] border border-[var(--line)] rounded-[28px] p-5 sm:p-6 lg:p-8 shadow-[var(--shadow)] paper-texture">
          <div className="grid lg:grid-cols-[1fr_0.85fr] gap-8 items-center">
            <div>
              <h2 className="text-[24px] lg:text-[30px] font-extrabold leading-[1.25]">
                بتدفع كام في السنة
                <br />
                للأنظمة السحابية؟
              </h2>
              <p className="mt-2 text-[13.5px] text-[var(--muted)] leading-7">
                اسحب الأرقام اللي بتدفعها حاليًا للأنظمة السحابية وشوف الإجمالي على مدى سنين. حِسبة
                بتشتغل على جهازك من غير سيرفر شهري — والسعر بنتفق عليه معاك قبل ما تدفع قرش.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <div className="flex justify-between text-[13px] font-bold mb-2">
                    <span className="text-[var(--muted)]">عدد نقاط الكاشير:</span>
                    <span className="font-black">{arNum(calcDevices)} جهاز</span>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 5, 10].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setCalcDevices(num)}
                        className={`py-2 rounded-xl text-[13px] font-black border transition cursor-pointer ${
                          calcDevices === num
                            ? 'bg-[var(--green)] text-white border-[var(--green)]'
                            : 'bg-[var(--bg)] border-[var(--line)] hover:border-[var(--ink)]/30'
                        }`}
                      >
                        {arNum(num)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[13px] font-bold mb-2">
                    <span className="text-[var(--muted)]">اشتراك نقطة كاشير شهريًا:</span>
                    <span className="font-black">{arNum(calcMonthlyFee)} ج / شهر</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[600, 950, 1500, 2200].map((fee) => (
                      <button
                        key={fee}
                        type="button"
                        onClick={() => setCalcMonthlyFee(fee)}
                        className={`py-2 rounded-xl text-[12px] font-black border transition cursor-pointer ${
                          calcMonthlyFee === fee
                            ? 'bg-[var(--green)] text-white border-[var(--green)]'
                            : 'bg-[var(--bg)] border-[var(--line)] hover:border-[var(--ink)]/30'
                        }`}
                      >
                        {arNum(fee)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[13px] font-bold mb-2">
                    <span className="text-[var(--muted)]">مدة التشغيل:</span>
                    <span className="font-black">
                      {arNum(calcYears)} {calcYears === 1 ? 'سنة' : 'سنين'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[1, 3, 5].map((y) => (
                      <button
                        key={y}
                        type="button"
                        onClick={() => setCalcYears(y)}
                        className={`py-2 rounded-xl text-[13px] font-black border transition cursor-pointer ${
                          calcYears === y
                            ? 'bg-[var(--green)] text-white border-[var(--green)]'
                            : 'bg-[var(--bg)] border-[var(--line)] hover:border-[var(--ink)]/30'
                        }`}
                      >
                        {arNum(y)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[var(--green)] rounded-[22px] p-5 lg:p-6 text-[#FFF8E7]">
              <div className="text-[12px] font-bold text-white/85">إجمالي اللي هتدفعه للأنظمة السحابية</div>
              <div className="mt-2 text-[40px] font-extrabold leading-none">
                {money(cloudTotalCost)}
                <span className="text-[16px] mr-2">ج.م</span>
              </div>
              <div className="mt-1 text-[11.5px] text-white/75">
                {arNum(calcDevices)} نقطة × {arNum(calcMonthlyFee)} ج × ١٢ شهر × {arNum(calcYears)} سنين
              </div>

              <ul className="mt-4 space-y-2 text-[12.5px] border-t border-white/10 pt-4">
                {[
                  'فلوس مستمرة كل شهر، ولو وقفت الدفع بتوقف الشغل',
                  'بياناتك على سيرفرهم مش على جهازك',
                  'محتاج نت شغال عشان تبيع',
                ].map((item) => (
                  <li key={item} className="flex gap-2 items-start">
                    <span className="text-[#F2A26A] shrink-0">•</span>
                    <span className="text-white/80 leading-6">{item}</span>
                  </li>
                ))}
              </ul>

              <a
                href={waLink(
                  `مرحباً م. محمد نبيل، بدفع اشتراك شهري ومحتاج أعرف الفرق مع حِسبة (${arNum(calcDevices)} جهاز)`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 w-full h-11 rounded-full bg-white text-[#2B2117] font-black text-[13px] flex items-center justify-center gap-2 hover:bg-[#FFF8E7] transition"
              >
                <MessageCircle size={15} />
                اعرف فرق السعر على واتساب
              </a>
              <div className="mt-2 text-[11.5px] text-white/75 text-center">
                مفيش أرقام مخفية — بنتفق قبل الشراء
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* ---------------- PRICING (بدون أرقام) ---------------- */}
      {visible('pricing') && (
      <section id="pricing" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-10">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-[26px] sm:text-[30px] font-extrabold leading-[1.25]">
            السعر بنحدده معاك —
            <br className="sm:hidden" /> مش هنخبّيه عنك
          </h2>
          <p className="mt-3 text-[14px] text-[var(--muted)] leading-7">
            بنحسبها على أساس نشاطك وعدد الأجهزة اللي محتاجها. بتتفق على الرقم قبل ما تدفع أي حاجة،
            وبتجرّب النظام على شغلك انت الأول.
          </p>
        </div>

        <div className="mt-8 grid md:grid-cols-3 gap-5">
          {[
            {
              name: 'الكاشير الأساسي',
              tag: 'للمحل الواحد',
              popular: false,
              features: [
                'شاشة كاشير أوفلاين ١٠٠٪',
                'طابعة حرارية 80mm ودرج نقدية وقارئ باركود',
                'جرد المخزون وتنبيهات النواقص',
                'تقفيل وردية وتقرير يومي للمالك',
              ],
            },
            {
              name: 'المحترف المتكامل',
              tag: 'الأكثر طلبًا للمطاعم والكافيهات',
              popular: true,
              features: [
                'كل ما في الأساسي + لوحة تحكم المالك',
                'شاشة مطبخ KDS ومنيو QR للطاولات',
                'معادلات تصنيع (BOM) وربط الميزان',
                'فاتورة ضريبية ETA / ZATCA',
                'ربط الكاشير بالمطبخ على الشبكة المحلية',
              ],
            },
            {
              name: 'الفروع للمؤسسات',
              tag: 'لسلاسل وتعدد الفروع',
              popular: false,
              features: [
                'مزامنة بين الفروع والمخزن المركزي',
                'صلاحيات مدير فرع مقابل مدير عام',
                'تقارير مجمعة لكل الفروع',
                'تخصيص حسب دورة عمل مؤسستك',
              ],
            },
          ].map((pkg) => (
            <div
              key={pkg.name}
              className={`rounded-[24px] p-6 flex flex-col border-2 transition ${
                pkg.popular
                  ? 'bg-[var(--paper)] border-[var(--green)] shadow-[0_20px_50px_rgba(10,77,46,0.12)]'
                  : 'bg-[var(--paper)] border-[var(--line)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-black ${
                    pkg.popular ? 'bg-[var(--green)] text-white' : 'bg-[var(--bg2)] text-[var(--muted)] border border-[var(--line)]'
                  }`}
                >
                  {pkg.popular ? 'الأكثر طلبًا' : 'باقة'}
                </span>
                <span className="text-[11.5px] font-bold text-[var(--green)]">رخصة جهاز</span>
              </div>
              <h3 className="text-[18px] font-extrabold leading-[1.4]">{pkg.name}</h3>
              <p className="mt-1 text-[12px] text-[var(--muted)] font-bold">{pkg.tag}</p>

              <div className="mt-5 space-y-2.5 border-t border-[var(--line)] pt-4 flex-1">
                {pkg.features.map((feature) => (
                  <div key={feature} className="flex items-start gap-2 text-[12.5px] leading-6 font-medium">
                    <span className="text-[var(--green)] shrink-0 mt-0.5">
                      <Check size={13} />
                    </span>
                    {feature}
                  </div>
                ))}
              </div>

              <a
                href={waLink(`مرحباً م. محمد نبيل، مهتم بباقة «${pkg.name}» وعايز أعرف السعر`)}
                target="_blank"
                rel="noopener noreferrer"
                className={`mt-6 w-full h-11 rounded-full text-[12.5px] font-black flex items-center justify-center gap-2 transition ${
                  pkg.popular
                    ? 'bg-[var(--green)] text-white hover:bg-[var(--green-light)]'
                    : 'bg-[var(--bg2)] text-[var(--ink)] border border-[var(--line)] hover:bg-white'
                }`}
              >
                <MessageCircle size={14} />
                اعرف سعر الباقة
              </a>
            </div>
          ))}
        </div>

        <div className="mt-6 bg-[var(--paper)] border border-dashed border-[var(--line)] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-[12.5px] font-bold">
            <span className="text-[var(--green)]">تجربة مجانية قبل الدفع</span> — من غير فيزا ولا التزام.
          </div>
          <button
            type="button"
            onClick={() => scrollToId('try')}
            className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--bg)] text-[12px] font-black flex items-center gap-2 hover:opacity-90 transition cursor-pointer"
          >
            جرّب الشاشة
            <ArrowLeft size={13} />
          </button>
        </div>
      </section>
      )}

      {/* ---------------- FAQ ---------------- */}
      {visible('faq') && (
      <section id="faq" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-10">
        <div className="grid lg:grid-cols-[0.8fr_1.2fr] gap-8 items-start">
          <div>
            <h2 className="text-[24px] lg:text-[28px] font-extrabold leading-[1.3]">
              أسئلة بتتسأل
              <br />
              قبل أي شراء
            </h2>
            <p className="mt-3 text-[13px] text-[var(--muted)] leading-7">
              لو سؤالك مش هنا، ابعته على واتساب وهنرد عليك بنفسنا.
            </p>
            <a
              href={waLink('مرحباً م. محمد نبيل، عندي سؤال عن منظومة حِسبة')}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex h-10 px-4 rounded-full bg-[#25D366] text-white text-[12px] font-black items-center gap-2 hover:opacity-90 transition"
            >
              <MessageCircle size={14} />
              اسأل على واتساب
            </a>
          </div>

          <div className="space-y-2.5">
            {FAQS.map((faq, index) => (
              <div key={faq.q} className="bg-[var(--paper)] border border-[var(--line)] rounded-2xl overflow-hidden">
                <button
                  type="button"
                  id={`faq-btn-${index}`}
                  onClick={() => setOpenFaq(openFaq === index ? null : index)}
                  aria-expanded={openFaq === index}
                  aria-controls={`faq-panel-${index}`}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-right cursor-pointer"
                >
                  <span className="text-[13px] font-black leading-6">{faq.q}</span>
                  <ChevronDown
                    size={15}
                    className={`shrink-0 text-[var(--muted)] transition-transform ${openFaq === index ? 'rotate-180' : ''}`}
                  />
                </button>
                {(openFaq === index || page === 'faq') && (
                  <div
                    id={`faq-panel-${index}`}
                    role="region"
                    aria-labelledby={`faq-btn-${index}`}
                    className="px-4 pb-4 text-[12.5px] leading-7 text-[var(--muted)] font-medium"
                  >
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
      )}

      {pageMeta && (
        <section className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-10" aria-labelledby="more-pages">
          <h2 id="more-pages" className="text-[20px] font-extrabold">
            باقي صفحات الموقع
          </h2>
          <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <a
              href="/"
              className="bg-[var(--paper)] border border-[var(--line)] rounded-2xl p-4 hover:border-[var(--green)] transition"
            >
              <span className="block text-[13.5px] font-black">الصفحة الرئيسية</span>
              <span className="mt-1 block text-[11.5px] text-[var(--muted)] leading-6">
                الحكاية والمميزات والشاشة والباقات كلها في صفحة واحدة.
              </span>
            </a>
            {MARKETING_PAGE_LIST.filter((meta) => meta.file !== pageMeta.file).map((meta) => (
              <a
                key={meta.file}
                href={`/${meta.file}`}
                className="bg-[var(--paper)] border border-[var(--line)] rounded-2xl p-4 hover:border-[var(--green)] transition"
              >
                <span className="block text-[13.5px] font-black">{meta.label}</span>
                <span className="mt-1 block text-[11.5px] text-[var(--muted)] leading-6">{meta.blurb}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* ---------------- FOOTER ---------------- */}
      <footer className="mt-8 border-t border-[var(--line)] bg-[var(--green)] text-[#FFF8E7]">
        <div className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-10 grid lg:grid-cols-[1.2fr_0.8fr] gap-8">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white text-[#2B2117] flex items-center justify-center font-black text-xl reem">حِ</div>
              <div>
                <div className="font-black text-[17px]">حِسبة</div>
                <div className="text-[11px] opacity-70">معمول بحب في شبرا، لمحلات مصر كلها</div>
              </div>
            </div>
            <p className="mt-4 text-[13.5px] leading-7 opacity-80 max-w-[46ch]">
              لو عندك محل، كشك، عربية كشري، أو حتى بتبيع من البيت — حِسبة اتعمل عشانك. مش عشان الشركات
              الكبيرة. عشان عم عبده وأم أحمد ومصطفى.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-[11.5px] font-bold">
              فواتير محمية • ١٢ قطاع جاهز • معمول بحب في شبرا
            </div>
          </div>

          <div className="bg-[#FFF8E7] text-[#2B2117] rounded-[18px] p-4 rotate-[0.5deg]">
            <div className="font-black text-[15px]">كلمنا زي ما بتكلم صاحبك</div>
            <p className="mt-2 text-[12.5px] leading-6 text-[#5A4D3A]">
              واتساب مفتوح من ٩ الصبح لـ ١٢ بليل. لو مردّناش بسرعة، تلاقينا بنصلي أو بناكل كشري،
              هنرد أول ما نخلص.
            </p>
            <div className="mt-4 flex gap-2">
              <a
                href={waLink('مرحباً م. محمد نبيل، عايز أعرف تفاصيل حِسبة')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 h-11 rounded-full bg-[#25D366] text-white font-black text-[12.5px] flex items-center justify-center gap-2 hover:opacity-90 transition"
              >
                <MessageCircle size={15} />
                واتساب
              </a>
              <a
                href={`tel:${PHONE_DISPLAY}`}
                className="h-11 px-4 rounded-full bg-[#2B2117] text-white font-bold text-[12.5px] flex items-center gap-2"
                dir="ltr"
              >
                <Phone size={13} />
                {PHONE_DISPLAY}
              </a>
            </div>
            <div className="mt-3 text-[11.5px] text-[#6B5D48]">القاهرة — مصر</div>
            <div className="mt-2 text-[12px] text-[#5A4D3A]">
              أو ابعتلي إيميل:{' '}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-bold underline underline-offset-2 hover:text-[var(--green)]"
                dir="ltr"
              >
                {SUPPORT_EMAIL}
              </a>
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 pb-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11.5px] font-bold">
          <span className="opacity-60">صفحات الموقع:</span>
          <a href="/" className="hover:underline underline-offset-4">
            الرئيسية
          </a>
          {MARKETING_PAGE_LIST.map((meta) => (
            <a key={meta.file} href={`/${meta.file}`} className="hover:underline underline-offset-4">
              {meta.label}
            </a>
          ))}
        </div>
        <div className="border-t border-white/15">
          <div className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 min-h-12 py-3 flex flex-wrap items-center justify-between gap-3 text-[11.5px] opacity-90">
            <span>© ٢٠٢٦ حِسبة — كل الحقوق محفوظة</span>
            <span className="flex flex-wrap items-center gap-4">
              <a href="/privacy-policy.html" className="hover:underline underline-offset-4">
                سياسة الخصوصية
              </a>
              <a href="/terms.html" className="hover:underline underline-offset-4">
                شروط الاستخدام
              </a>
              <span className="hand text-[13px]">مكتوبة بروح، مش بقالب</span>
            </span>
          </div>
        </div>
      </footer>

      {/* ---------------- TOAST ---------------- */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] bg-[var(--green)] text-[#FFF8E7] px-5 py-3 rounded-full text-[12.5px] font-bold shadow-[0_12px_30px_rgba(0,0,0,0.3)] border border-white/15 text-center max-w-[92vw]"
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default SoulLandingView;
