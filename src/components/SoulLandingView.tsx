import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  BookOpen,
  Boxes,
  Cake,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Coffee,
  Download,
  Dumbbell,
  ExternalLink,
  Eye,
  FileText,
  Film,
  Flame,
  Layers,
  Maximize2,
  Menu,
  MessageCircle,
  Monitor,
  Pause,
  Phone,
  Play,
  Printer,
  Scale,
  ScanLine,
  Scissors,
  ShieldCheck,
  Shirt,
  ShoppingCart,
  Sliders,
  Smartphone,
  Sparkles,
  Store,
  Tag,
  Utensils,
  Volume2,
  VolumeX,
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
import ownerCloudImg from '../assets/images/owner_cloud_webapp_showcase_1791124365704.jpg';
import restaurantImg from '../assets/images/restaurant_showcase_1791029900156.jpg';
import supermarketImg from '../assets/images/supermarket_showcase_1791029910405.jpg';
import cafeImg from '../assets/images/cafe_pos_showcase_1791029889114.jpg';
import fashionImg from '../assets/images/fashion_pos_showcase_1791124353411.jpg';
import hardwareSuiteImg from '../assets/images/hesba_hardware_suite_1791032220872.jpg';

const WHATSAPP_NUMBER = '201151586158';
const PHONE_DISPLAY = `0${WHATSAPP_NUMBER.slice(2)}`;
const SUPPORT_EMAIL = 'engmohnabil1@gmail.com';

const waLink = (text: string) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

const arNum = (value: number | string) =>
  String(value).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

const money = (value: number) => arNum(value.toLocaleString('en-US').replace(/,/g, '٬'));

export type MarketingPageId = 'story' | 'video' | 'features' | 'gallery' | 'sectors' | 'try' | 'pricing' | 'faq';

export interface SoulLandingViewProps {
  page?: MarketingPageId;
  currentBusinessType?: BusinessActivityMode;
  onSelectPreviewActivity?: (activity: BusinessActivityMode) => void;
  onClose?: () => void;
  onLaunchDemo?: (mode?: AppDedicatedMode | null) => void;
}

export type SectorCategoryKey = 'all' | 'food' | 'retail' | 'wellness' | 'specialized';

export interface SectorItem {
  id: BusinessActivityMode;
  code: string;
  name: string;
  category: 'food' | 'retail' | 'wellness' | 'specialized';
  categoryLabel: string;
  tagline: string;
  summary: string;
  workflow: string;
  tools: { title: string; desc: string }[];
  hardware: string[];
  pricingRules: string;
  highlight: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

export const SECTORS: SectorItem[] = [
  {
    id: 'restaurant_cafe',
    code: '٠١',
    name: 'مطاعم ومشويات وتيك أواي',
    category: 'food',
    categoryLabel: 'أغذية وضيافة',
    tagline: 'إدارة الصالة، شاشات المطبخ KDS، وتوجيه الطيارين والدليفري',
    summary: 'منظومة متكاملة لخدمة الصالة والتيك أواي والدليفري، تفصل طلبات الأقسام آلياً لشاشة المطبخ KDS مع حسابات الريسبي (BOM) وعمولات الطيارين.',
    workflow: 'فتح الطاولة / استلام الطلب -> توجيه فوري لشاشة المطبخ KDS -> طباعة بون التحضير والتوصيل -> سداد الفاتورة مع خيارات الدفع المتعدد -> خصم المكونات لحظياً.',
    tools: [
      { title: 'شاشة مطبخ KDS تفاعلية', desc: 'توزيع الطلبات آلياً على خطوط الإنتاج مع تنبيهات زمن التحضير.' },
      { title: 'إدارة الصالة والشيكات', desc: 'تقسيم ودمج الطاولات بمرونة وفصل حسابات العملاء بضغطة زر.' },
      { title: 'حاسبة تكاليف الريسبي (BOM)', desc: 'خصم أوتوماتيكي لخامات الوجبات والصلصات وتوثيق الهدر والتالف.' },
      { title: 'تتبع الطيارين والعهدة', desc: 'إدارة أوردرات الدليفري الخارجية وتصفية العهد النقدية مع كل سائق.' },
    ],
    hardware: ['طابعة 80mm حرارية', 'شاشة مطبخ KDS', 'درج نقدية أوتوماتيكي', 'شاشة عميل CDS'],
    pricingRules: 'شامل ضريبة القيمة المضافة 14% مع دعم رسوم الخدمة 12% وضريبة الجدول',
    highlight: 'الأعلى طلباً للمطاعم السريعة وصالات الضيافة',
    icon: Utensils,
  },
  {
    id: 'cafe_only',
    code: '٠٢',
    name: 'كافيهات ومحامص مشروبات سريعة',
    category: 'food',
    categoryLabel: 'أغذية وضيافة',
    tagline: 'سرعة تحصيل المشروبات، تخصيص النكهات، وحسابات ولاء العملاء',
    summary: 'إصدار بون المشروبات في أقل من 3 ثوانٍ؛ مع تحكم سريع في نسب السكر، أنواع الحليب البديل، إضافات السيرب، وعروض الكومبو الصباحية.',
    workflow: 'اختيار نوع المشروب وحجم الكوب -> تحديد إضافات الحليب والنكهة بلمسة واحدة -> تحصيل سريع بالبطاقة أو الكاش -> ظهور الطلب فوراً لباريستا البار.',
    tools: [
      { title: 'كاشير الإضافات السريعة', desc: 'تخصيص الحليب والنكهات والحرارة والثلج دون نوافذ فرعية معقدة.' },
      { title: 'تكلفة فنجان القهوة بالجرام', desc: 'تتبع هدر طحن البن وحساب تكلفة الإسبريسو والحليب بدقة بالغة.' },
      { title: 'عروض الكومبو والتوفير', desc: 'خصم تلقائي مبرمج عند جمع المشروب الصباحي مع المخبوزات.' },
      { title: 'شاشة تحضير الباريستا', desc: 'ظهور رقم الطلب واسم العميل لتفادي الخلط أثناء ساعات الذروة.' },
    ],
    hardware: ['طابعة إيصالات 80mm', 'شاشة كاشير لمس 15 بوصة', 'درج نقدية سريع'],
    pricingRules: 'تسعير ديناميكي سريع يشمل الضريبة وقوائم الأسعار الصباحية والمسائية',
    highlight: 'تحصيل قياسي في أقل من 3 ثوانٍ',
    icon: Coffee,
  },
  {
    id: 'patisserie_sweets',
    code: '٠٣',
    name: 'حلواني وباتيسري ومخبوزات شرقية',
    category: 'food',
    categoryLabel: 'أغذية وضيافة',
    tagline: 'استوديو تورت مخصصة، علب مشكل بخصم الفارغ، وتسوية الصاجات',
    summary: 'دقة فائقة في تجارة الحلويات: خصم وزن العلبة الفارغة (Tare) تلقائياً، حجز التورت المجسمة بصورة وعربون وتأمين استاند، وتصفية المخبوزات المسائي.',
    workflow: 'وزن علبة المشكل وخصم وزن الكرتون تلقائياً -> تسجيل حجز التورتة بموعد التسليم والعربون -> تفعيل خصم التصفية المسائي لتقليل التالف.',
    tools: [
      { title: 'خصم وزن العلبة الفارغة (Tare)', desc: 'خصم تلقائي لوزن الكرتون (35جم، 55جم، 95جم، 140جم) لضمان النزاهة.' },
      { title: 'حجز التورت المخصصة بالعربون', desc: 'توثيق مواصفات التورتة، إهداء الشوكولاتة، وتأمين الاستاند المسترد.' },
      { title: 'تصفية المخبوزات المسائية', desc: 'تخفيضات آلية في ساعات الغلق لتصريف المخبوزات الطازجة وحماية المكسب.' },
      { title: 'تسوية صاجات وصواني المعمل', desc: 'تحويل صاجات المعمل لوزن صافي قابل للبيع وتوثيق هدر الحواف والكسر.' },
    ],
    hardware: ['ميزان إلكتروني ذكي', 'طابعة إيصالات 80mm', 'طابعة استيكر باركود'],
    pricingRules: 'بيع بالوزن الصافي بدقة الجرام أو بمبلغ محدد (بـ 100 جنيه مثلاً)',
    highlight: 'معالجة متخصصة لعلب المشكل وحجوزات المناسبات',
    icon: Cake,
  },
  {
    id: 'coffee_mill_only',
    code: '٠٤',
    name: 'محامص وتوابل وعطارة وحبوب',
    category: 'food',
    categoryLabel: 'أغذية وضيافة',
    tagline: 'معادلات تحميص البن، خلطات التحويجة، ودعم موازين الباركود',
    summary: 'ضبط احترافي لمحامص القهوة والعطارة والتمور: بيع بالوزن أو بالمبلغ، تتبع فاقد وزن التحميص، توليفات خلطات البن بالجرام، وقراءة موازين الباركود.',
    workflow: 'اختيار خلطة البن أو البهارات -> قراءة الوزن مباشرة من الميزان الإلكتروني -> تحديد درجة الطحن والتحويجة -> طباعة باركود الوزن الفوري.',
    tools: [
      { title: 'دفعات التحميص (Roasting Batches)', desc: 'احتساب هدر رطوبة البن الأخضر بعد التحميص (15% - 20%) في التكلفة.' },
      { title: 'توليفات البن المخصوص', desc: 'حفظ نسب خلطات العميل المفضلة (يمني، كولومبي، حبشي) بالجرام.' },
      { title: 'موازين الباركود EAN-13', desc: 'قراءة فورية لملصقات الوزن والسعر المطبوعة من موازين الأقسام.' },
      { title: 'أزرار الأوزان السريعة', desc: 'أزرار جاهزة (ثمن، ربع، نصف، كيلو) لسرعة إنهاء طلبات الزبائن.' },
    ],
    hardware: ['ميزان إلكتروني بالمنفذ التسلسلي RS-232', 'قارئ باركود 2D', 'طابعة باركود'],
    pricingRules: 'تسعير مرن يتكيف لحظياً مع تقلبات أسعار بورصة الحبوب والبهارات',
    highlight: 'حساب دقيق لفاقد التحميص وخامات العطارة',
    icon: Flame,
  },
  {
    id: 'supermarket',
    code: '٠٥',
    name: 'سوبرماركت وهايبر ماركت وبقالة',
    category: 'retail',
    categoryLabel: 'تجزئة وبقالة وأزياء',
    tagline: 'مسح باركود فائق السرعة، رادار الصلاحية FEFO، وتعليق الفواتير',
    summary: 'مصمم لتحمل طوابير الكاشير والتحصيل المتواصل 24 ساعة: معالجة أكثر من 40 صنفاً في الدقيقة، إدارة تواريخ الصلاحية، وتعدد وحدات الصنف (قطعة/كرتونة).',
    workflow: 'مسح الباركود الليزري اللحظي -> فحص الكمية والصلاحية -> تعليق الفاتورة واستئنافها فوراً في حال انتظار العميل -> طباعة البون وتحديث المخزن.',
    tools: [
      { title: 'رادار الصلاحية (FEFO)', desc: 'تنبيه مبكر للأصناف المقتربة من الانتهاء لإطلاق عروض ترويجية عليها.' },
      { title: 'تعدد وحدات الصنف', desc: 'البيع بالقطعة، العلبة، الشدّة، أو الكرتونة مع خصم المخزن بالوحدة الصغرى.' },
      { title: 'تعليق الفواتير (Hold Orders)', desc: 'فتح حتى 10 فواتير معلقة لخدمة الزبائن دون تعطيل الطابور نهائياً.' },
      { title: 'عروض الكومبو والخصم الكمي', desc: 'تطبيق خصومات الكميات (اشتري 2 واحصل على 1) آلياً عند المسح.' },
    ],
    hardware: ['قارئ باركود ليزري مكتبي', 'ميزان باركود شبكي', 'شاشة عميل مزدوجة CDS'],
    pricingRules: 'توافق كامل مع الفاتورة والإيصال الإلكتروني وتشفير TLV ورمز QR',
    highlight: 'قدرة استيعابية تتجاوز 40 صنفاً في الدقيقة',
    icon: ShoppingCart,
  },
  {
    id: 'retail_fashion',
    code: '٠٦',
    name: 'ملابس وأحذية وأزياء ومستلزمات',
    category: 'retail',
    categoryLabel: 'تجزئة وبقالة وأزياء',
    tagline: 'مصفوفة المقاسات والألوان، بون الهدايا، وسياسات الاستبدال',
    summary: 'إدارة متطورة لمتاجر الأزياء والأحذية: مصفوفة مدمجة تجمع المقاس واللون والماركة، طباعة باركود الملابس المقوى، بون استبدال بدون أسعار، وحد أقصى للخصم.',
    workflow: 'مسح كود الموديل -> اختيار المقاس واللون من المصفوفة -> تسجيل ولاء العميل -> طباعة بون المبيعات وبون الهدايا وتحديث الأرصدة بالمقاسات.',
    tools: [
      { title: 'مصفوفة المقاس واللون (Matrix)', desc: 'إدارة مئات المتغيرات للموديل الواحد دون الحاجة لتكرار تسجيل الصنف.' },
      { title: 'طباعة باركود الملابس والقماش', desc: 'تصميم استيكر مخصص يشمل اسم الموديل، السعر، المقاس، والباركود.' },
      { title: 'بون الهدايا (Gift Receipt)', desc: 'طباعة إيصال استبدال رسمي خالٍ من السعر مع كود الفاتورة المرجعي.' },
      { title: 'سياسة الاستبدال المحمية', desc: 'التحقق الآلي من تاريخ الشراء وحالة القطعة لمنع المرتجعات الاحتيالية.' },
    ],
    hardware: ['طابعة باركود استيكر حراري', 'قارئ باركود لاسلكي', 'طابعة بون 80mm'],
    pricingRules: 'إدارة مواسم التخفيضات (Sales) مع وضع حد أقصى لخصم البائعين',
    highlight: 'مصفوفة مقاسات وألوان ذكية تدعم بون الهدايا',
    icon: Shirt,
  },
  {
    id: 'produce_market',
    code: '٠٧',
    name: 'خضروات وفواكه وأسواق الطازج',
    category: 'retail',
    categoryLabel: 'تجزئة وبقالة وأزياء',
    tagline: 'ربط الموازين الذكية، تسعير الفرز اليومي، وجرد الهالك الصافي',
    summary: 'السرعة هي سر الربح في أسواق الطازج: ربط مباشر مع موازين الوزن، أزرار سريعة للبيع بمبلغ محدد («بـ 50 جنيه»)، درجات الفرز، وجرد الهالك اليومي الصافي.',
    workflow: 'وضع الصنف على الميزان -> احتساب السعر تلقائياً -> اختيار فئة الفرز (أول/ثاني) -> إصدار الفاتورة اللحظية وتسجيل الهالك في نهاية اليوم.',
    tools: [
      { title: 'البيع بالمبلغ السريع', desc: 'حساب الوزن المقابل للمبلغ المدفوع فورياً بدون آلة حاسبة خارجية.' },
      { title: 'إدارة فئات الفرز والتقوير', desc: 'بيع الفرز الأول بسعر كامل وتحويل الفرز الثاني لأسعار ترويجية سريعة.' },
      { title: 'جرد الهالك والتلف اليومي', desc: 'توثيق فاقد التلف والتبخير لحساب هامش الربح الحقيقي بدقة تامة.' },
      { title: 'تحديث الأسعار الصباحي', desc: 'شاشة سريعة لتعديل أسعار سوق العبور في ثوانٍ وتعميمها على الكاشير.' },
    ],
    hardware: ['ميزان إلكتروني موصول مباشر', 'شاشة لمس مضادة للرطوبة', 'طابعة إيصالات سريعة'],
    pricingRules: 'تسعير يومي مرن يتكيف مع أسعار سوق الجملة بدون تعقيد محاسبي',
    highlight: 'أزرار سريعة للبيع بالمبلغ وجرد يومي للهالك',
    icon: Store,
  },
  {
    id: 'gym_fitness',
    code: '٠٨',
    name: 'أندية رياضية وصالات جيم ولياقة',
    category: 'wellness',
    categoryLabel: 'صحة ورياضة وتجميل',
    tagline: 'بوابات الدخول الذكية، رادار تجديد الاشتراكات، وتجميد العضوية',
    summary: 'تحكم شامل في حركة المشتركين: بوابة دخول ذكية بقراءة باركود الهاتف أو كارت العضوية، رسائل واتساب آلية للتجديد، تجميد الاشتراكات (Freeze)، وكاشير بروتين بار.',
    workflow: 'مسح كارت العضوية -> التحقق من سريان الاشتراك وفتح البوابة -> تنبيه باقتراب التجديد -> بيع مكملات البروتين بار وسداد حصص المدرب الخاص.',
    tools: [
      { title: 'بوابة الدخول الذكية', desc: 'فحص حالة الاشتراك في أجزاء من الثانية ومنع دخول الاشتراكات المنتهية.' },
      { title: 'رادار التجديد الصباحي', desc: 'إرسال رسائل واتساب مهذبة بمواعيد التجديد وقيمة الاشتراك المتبقية.' },
      { title: 'نظام تجميد العضوية (Freeze)', desc: 'إيقاف الاشتراك لعدد محدد من الأيام واستئنافه أوتوماتيكياً.' },
      { title: 'كاشير البروتين بار والمكملات', desc: 'إدارة مبيعات المشروبات والمكملات الغذائية مع تتبع مخزونها.' },
    ],
    hardware: ['قارئ باركود ضوئي للبوابات', 'طابعة بطاقات وكروت عضوية', 'طابعة بون 58mm'],
    pricingRules: 'باقات اشتراكات سنوية وشهرية وحصص مدرب شخصي (PT) مع إدارة التقسيط',
    highlight: 'رادار واتساب صباحي وبوابة دخول تمنع التجاوزات',
    icon: Dumbbell,
  },
  {
    id: 'beauty_salon',
    code: '٠٩',
    name: 'صالونات حلاقة ومراكز تجميل وبيوتي سنتر',
    category: 'wellness',
    categoryLabel: 'صحة ورياضة وتجميل',
    tagline: 'فصل الصالون الرجالي والنسائي، جدول المواعيد، وحساب العمولات',
    summary: 'تنظيم راقٍ لمراكز التجميل: عزل تام بين وضع الصالون الرجالي والبيوتي سنتر النسائي، حجز المواعيد بالعربون، توزيع الكراسي والمختصين، واحتساب العمولات تلقائياً.',
    workflow: 'تسجيل حجز العميل وتحديد المختص -> تقديم الخدمات (شعر، بشرة، باقات عرائس) -> تحصيل الفاتورة وتوزيع نسبة العمولة فورياً على حساب الموظف.',
    tools: [
      { title: 'عزل تام بين الصالونين', desc: 'واجهة مخصصة لصالونات الرجال وأخرى لباقات العرائس ومراكز التجميل.' },
      { title: 'محرك احتساب العمولات', desc: 'حساب نسبة كل مصفف أو خبير تجميل بدقة بعد خصم استهلاك الخامات.' },
      { title: 'جدول مواعيد وحجوزات ذكي', desc: 'تقويم تفاعلي للمواعيد يمنع تضارب الحجوزات ويرسل تأكيدات بالواتساب.' },
      { title: 'باقات العرائس والخدمات المركبة', desc: 'إنشاء باقات تجمع بين عدة خدمات بسعر تفضيلي ومتابعة تنفيذها.' },
    ],
    hardware: ['شاشة لمس للكاونتر', 'طابعة بون حرارية 80mm', 'درج نقدية مدمج'],
    pricingRules: 'تسعير مسبق للخدمات مع خيار السعر المفتوح للخدمات الخاصة والاستشارات',
    highlight: 'حساب آلي لعمولات المصففين وإدارة مواعيد العرائس',
    icon: Scissors,
  },
  {
    id: 'electrical_hardware',
    code: '١٠',
    name: 'أدوات كهربائية وصحية وحدايد وقطع غيار',
    category: 'specialized',
    categoryLabel: 'تجارة هندسية وتخصصية',
    tagline: 'البيع بالمتر واللفة، شهادة الضمان الرسمية، وأسعار الفنيين',
    summary: 'التحكم في أعقد أصناف التجارة الهندسية: حاسبة تجزئة الكابلات والمواسير بالمتر واللفة، طباعة شهادة الضمان برقم السيريال على البون الحراري، وكشوف حساب المقاولين.',
    workflow: 'مسح كود الصنف -> تحديد وحدة القياس (متر / لفة / كرتونة) -> تسجيل الرقم التسلسلي للضمان -> تحديد فئة السعر (قطاعي / فني / مقاول) -> طباعة الفاتورة.',
    tools: [
      { title: 'حاسبة الكابلات بالمتر واللفة', desc: 'تحويل أوتوماتيكي بين الأمتار واللفات مع خصم المخزن بدقة تامة.' },
      { title: 'شهادة الضمان المعتمدة', desc: 'طباعة كود السيريال ومدة الضمان وشروط الاستبدال على نفس البون.' },
      { title: 'قوائم أسعار المقاولين والفنيين', desc: 'تطبيق أسعار خاصة ونسب خصم متفق عليها لعملاء الورش والشركات.' },
      { title: 'تتبع أصناف البواقي والقطع', desc: 'حصر فواصل المواسير والأسلاك وتجنب تجميد رأس المال في الرواكد.' },
    ],
    hardware: ['قارئ باركود صناعي مقاوم للصدمات', 'طابعة إيصالات 80mm', 'طابعة استيكر'],
    pricingRules: 'دعم البيع النقدي والآجل مع كشوف حساب تفصيلية للمسحوبات والمدفوعات',
    highlight: 'شهادة ضمان بالرقم التسلسلي على البون الحراري',
    icon: Zap,
  },
  {
    id: 'bookstore_stationary',
    code: '١١',
    name: 'مكتبات وقرطاسية ومراكز طباعة وتصوير',
    category: 'specialized',
    categoryLabel: 'تجارة هندسية وتخصصية',
    tagline: 'حاسبة خدمات التصوير والتغليف، وكاشير الكتب والمستلزمات',
    summary: 'حل شامل لمراكز النسخ والقرطاسية: حاسبة ذكية لخدمات التصوير (أبيض وأسود / ألوان / وجه / وجهين)، تكاليف التكعيب والتغليف الحراري، باركود المستلزمات، وحجز الملازم.',
    workflow: 'إدخال عدد ورقات التصوير ونوع الطباعة من الحاسبة المدمجة -> إضافة الأدوات المكتبية بالباركود -> إصدار البون الفوري وتحديث عداد الورق بالمخزن.',
    tools: [
      { title: 'حاسبة التصوير والطباعة الليزر', desc: 'حساب تكلفة الورق والطباعة وخصم ورق الطباعة من المخزن آلياً.' },
      { title: 'خدمات التكعيب والتغليف الحراري', desc: 'تسعير فوري لمقاسات السلك الحلزوني وأغلفة الكتب والتكعيب.' },
      { title: 'حجز الملازم والكتب الدراسية', desc: 'نظام تسجيل حجز الكتب برقم الهاتف ودفع العربون وتنبيه الاستلام.' },
      { title: 'كاشير باركود المستلزمات السريع', desc: 'قراءة باركود الأقلام، الدفاتر، والأدوات الهندسية بسرعة فائقة.' },
    ],
    hardware: ['قارئ باركود ليزري', 'طابعة إيصالات 80mm أو 58mm', 'درج نقدية أوتوماتيكي'],
    pricingRules: 'تسعير تصاعدي لطباعة الكميات مع التمييز بين الوجه والوجهين',
    highlight: 'حاسبة فورية لتصوير المستندات والتكعيب وحجز الملازم',
    icon: BookOpen,
  },
  {
    id: 'perfumery',
    code: '١٢',
    name: 'عطور وتركيبات وزيوت عطرية وبخور',
    category: 'specialized',
    categoryLabel: 'تجارة هندسية وتخصصية',
    tagline: 'معمل حساب نسب الزيت والكحول، وتوثيق بصمة العميل بالهاتف',
    summary: 'المنظومة الوحيدة المجهزة بمعمل عطور مدمج: حساب دقيق لجرامات الزيت العطري والكحول والمثبت حسب حجم الزجاجة، حفظ تركيبة العميل برقم هاتفه، والبيع بالتولة للعود والمسك.',
    workflow: 'اختيار نوع الزجاجة ومقاسها -> تحديد نسبة التركيز المطلوبة -> حساب جرامات الزيت والمذيب تلقائياً -> حفظ التركيبة باسم العميل -> طباعة استيكر العبوة.',
    tools: [
      { title: 'معمل نسب تركيب العطور', desc: 'معادلة دقيقة لحساب استهلاك الزيت الخام والكحول والمثبت بالجرام.' },
      { title: 'أرشيف البصمة العطرية للعملاء', desc: 'حفظ مكونات تركيبة العميل المفضلة برقم الموبايل لإعادة تجهيزها.' },
      { title: 'طباعة استيكر الزجاجة المخصص', desc: 'طباعة ليبل لاصق باسم العطر، كود التركيبة، وتاريخ التجهيز.' },
      { title: 'البيع بالتولة وجرامات العود', desc: 'دعم موازين الذهب الدقيقة لوزن العود الطبيعي والمسك والبخور.' },
    ],
    hardware: ['ميزان حساس دقيق (0.1 جم)', 'طابعة استيكر ليبل حراري', 'طابعة إيصالات 80mm'],
    pricingRules: 'تسعير مدمج يشمل تكلفة الزيت + تكلفة الزجاجة + تكلفة الكحول والعلبة الفاخرة',
    highlight: 'معمل تركيب نسب الزيوت وأرشيف البصمة العطرية',
    icon: Sparkles,
  },
];

const FAQS: { q: string; a: string }[] = [
  {
    q: 'هل تعمل المنظومة دون الحاجة للاتصال بالإنترنت؟',
    a: 'نعم، تعتمد حِسبة على معمارية محلية 100%؛ حيث تستقر قاعدة البيانات والخدمات التشغيلية على جهاز نقطة البيع مباشرة. تستمر عمليات البيع، والطباعة، وإدارة المخازن، وحسابات الورديات دون توقف، حتى في حال انقطاع الشبكة تماماً.',
  },
  {
    q: 'ماذا يحدث إذا انقطع الاتصال أو التيار أثناء عملية البيع؟',
    a: 'تحتوي المنظومة على محرك حماية ذري (Atomic Transactions) يضمن سلامة البيانات بالكامل. لا تفقد أي حركة بيعية، وفور استقرار النظام يتم استئناف العمل فورياً دون أي تكرار أو فقدان للقيود.',
  },
  {
    q: 'ما هي طبيعة الترخيص وهل توجد اشتراكات شهرية إجبارية؟',
    a: 'توفر المنظومة نموذج ترخيص جهاز دائم (Lifetime Hardware License) مسجل على رقم العتاد، دون فرض أي اشتراكات سحابية إجبارية. يحصل العميل على تملك كامل للرخصة مع إمكانية نقلها للأجهزة البديلة وفق سياسة الدعم المعتمدة.',
  },
  {
    q: 'هل المنظومة معتمدة ومتوافقة مع متطلبات الفاتورة الإلكترونية؟',
    a: 'نعم، تدعم حِسبة معايير الفوترة الإلكترونية المعتمدة في جمهورية مصر العربية (منظومة الفاتورة والإيصال الإلكتروني لدى مصلحة الضرائب المصرية ETA) والمملكة العربية السعودية (متطلبات ZATCA للمرحلتين الأولى والثانية) مع تشفير TLV ورمز الاستجابة السريع QR.',
  },
  {
    q: 'ما هي الأجهزة والملحقات المدعومة من قبل المنظومة؟',
    a: 'تدعم المنظومة تشكيلة واسعة من العتاد التجاري القياسي: طابعات الإيصالات الحرارية (58mm و 80mm عبر USB و Bluetooth وشبكة Ethernet)، قوارئ الباركود (1D / 2D)، موازين الباركود الإلكترونية، أدراج النقدية الأوتوماتيكية، وشاشات عرض الأسعار للعملاء.',
  },
  {
    q: 'كيف يتم تقديم خدمات التدريب والدعم الفني الهندسي؟',
    a: 'يقدم الدعم الفني الهندسي والتدريب التأسيسي مباشرة من قِبل الفريق الهندسي وبإشراف م. محمد نبيل. يشمل ذلك تهيئة كتالوج النشاط، وتدريب المشغلين، والمتابعة التقنية المستمرة عبر قنوات التواصل المباشرة.',
  },
  {
    q: 'أين تُحفظ البيانات وكيف تضمن المنظومة أمان النسخ الاحتياطية؟',
    a: 'تبقى بياناتك ملكاً خالصاً لك ومحفوظة محلياً على جهازك بتشفير كامل. توفر المنظومة آلية نسخ احتياطي تلقائي مجدولة وتصدير آمن للبيانات بضغطة زر إلى وحدات تخزين خارجية أو سحابية آمنة.',
  },
];

const VALUE_CARDS = [
  {
    icon: Zap,
    tag: 'أداء فائق السرعة',
    title: 'إصدار الفاتورة وطباعتها في أقل من ثانيتين بدون إنترنت',
    desc: 'معمارية تشغيل محلية 100% تضمن استمرار عمليات الكاشير والطباعة اللحظية وحركة الصناديق حتى في حال انقطاع الشبكة تماماً.',
  },
  {
    icon: ShieldCheck,
    tag: 'نزاهة وأمان مالي',
    title: 'منظومة تدقيق متطورة تمنع تلاعب وتكرار الفواتير',
    desc: 'تسلسل رقمي محمي وتشفير رقمي غير قابل للتعديل بعد الطباعة، مع سجل تدقيق تفصيلي يغطي كافة عمليات الإلغاء وتعديل الأسعار والورديات.',
  },
  {
    icon: Store,
    tag: 'مرونة قطاعية',
    title: '١٢ قطاعاً تجارياً مجهزاً بكتالوجات وقواعد عمل مسبقة',
    desc: 'تهيئة جاهزة لقطاعات السوبرماركت، المطاعم، المقاهي، المحامص، المخابز، ومحلات الملابس، مع إدارة متقدمة للوحدات والجرامات وتواريخ الصلاحية.',
  },
];

// ---------------- محاكاة الكاشير (بيانات تجريبية لمعاينة واجهة العمليات) ----------------
type SimLine = { id: string; name: string; price: number; qty: number };

const SIM_PRODUCTS: { id: string; name: string; price: number }[] = [
  { id: 'koshari', name: 'وجبة غداء ممتازة', price: 45 },
  { id: 'rice_pudding', name: 'طبق تحلية شرقية فاخر', price: 25 },
  { id: 'pepsi', name: 'مشروب غازي بارد', price: 15 },
  { id: 'water', name: 'مياه معدنية نقية', price: 8 },
  { id: 'salad', name: 'سلطة خضراء طازجة', price: 15 },
  { id: 'pickles', name: 'مقبلات مشكلة', price: 10 },
  { id: 'lentil_soup', name: 'شوربة عدس ساخنة', price: 20 },
  { id: 'mint_tea', name: 'شاي أحمر بالنعناع', price: 12 },
  { id: 'fries', name: 'بطاطس مقلية مقرمشة', price: 25 },
  { id: 'orange_juice', name: 'عصير برتقال طبيعي', price: 30 },
  { id: 'foul', name: 'طبق إفطار صحي', price: 22 },
  { id: 'sandwich', name: 'ساندوتش خفيف محمص', price: 18 },
];

const SIM_DISCOUNT_RATE = 0.1;

export const SoulLandingView: React.FC<SoulLandingViewProps> = ({
  page,
  onClose,
  onLaunchDemo,
  onSelectPreviewActivity,
}) => {
  const [activeSector, setActiveSector] = useState(0);
  const [activeSectorCategory, setActiveSectorCategory] = useState<SectorCategoryKey>('all');
  const [toast, setToast] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileNav, setMobileNav] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [galleryTab, setGalleryTab] = useState<'cashier' | 'reports' | 'inventory' | 'kitchen' | 'einvoice'>('cashier');

  // مقايسة دراسة النشاط والعتاد (بدون أي أسعار ثابتة — كل نشاط له تسعير مخصص)
  const [calcSector, setCalcSector] = useState<string>('restaurant_cafe');
  const [calcDevices, setCalcDevices] = useState(2);
  const [calcSelectedHardware, setCalcSelectedHardware] = useState<string[]>([
    'printer',
    'cash_drawer',
  ]);

  // مشغل الفيديو التفاعلي والجولة التشغيلية
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [activeChapter, setActiveChapter] = useState(0);

  const VIDEO_CHAPTERS = useMemo(() => [
    { code: '٠١', time: 0, title: 'البدء والهوية الأوفلاين', desc: 'نظام كاشير محلي ١٠٠٪ يعمل باستقرار تام بدون إنترنت' },
    { code: '٠٢', time: 5, title: 'شاشة الكاشير السريع', desc: 'إدخال الأصناف بنقرة واحدة وتعديل الكميات في ثوانٍ' },
    { code: '٠٣', time: 10, title: 'المطاعم وشاشات المطبخ KDS', desc: 'توجيه طلبات الصالة والدليفري لأقسام التحضير' },
    { code: '٠٤', time: 15, title: 'الموازين والباركود الذكي', desc: 'قراءة موازين EAN-13 وتتبع تواريخ الصلاحية' },
    { code: '٠٥', time: 20, title: 'مصفوفة المقاسات والألوان للأزياء', desc: 'إدارة تجزئة الملابس والأحذية وسياسات الاستبدال' },
    { code: '٠٦', time: 25, title: 'الطباعة الحرارية وحركة الدرج', desc: 'إصدار بون معتمد بختم QR ونبضة فتح الدرج' },
  ], []);

  const toggleVideoPlay = useCallback(() => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play().catch(() => {});
      setIsVideoPlaying(true);
    } else {
      videoRef.current.pause();
      setIsVideoPlaying(false);
    }
  }, []);

  const toggleVideoMute = useCallback(() => {
    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setIsVideoMuted(videoRef.current.muted);
  }, []);

  const handleVideoTimeUpdate = useCallback(() => {
    if (!videoRef.current) return;
    const current = videoRef.current.currentTime;
    const duration = videoRef.current.duration || 30;
    setVideoCurrentTime(current);
    setVideoProgress((current / duration) * 100);

    for (let i = VIDEO_CHAPTERS.length - 1; i >= 0; i--) {
      if (current >= VIDEO_CHAPTERS[i].time) {
        setActiveChapter(i);
        break;
      }
    }
  }, [VIDEO_CHAPTERS]);

  const jumpToChapter = useCallback((timeSec: number, chapterIndex: number) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = timeSec;
    videoRef.current.play().catch(() => {});
    setIsVideoPlaying(true);
    setActiveChapter(chapterIndex);
  }, []);

  const handleSeek = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!videoRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const duration = videoRef.current.duration || 30;
    videoRef.current.currentTime = pos * duration;
  }, []);

  const handleFullscreen = useCallback(() => {
    if (!videoRef.current) return;
    if (videoRef.current.requestFullscreen) {
      videoRef.current.requestFullscreen().catch(() => {});
    }
  }, []);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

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

  const activeSectorItem = SECTORS[activeSector] || SECTORS[0];

  const filteredSectors = useMemo(() => {
    if (activeSectorCategory === 'all') return SECTORS;
    return SECTORS.filter((s) => s.category === activeSectorCategory);
  }, [activeSectorCategory]);

  const pickSector = (index: number) => {
    setActiveSector(index);
    showToast(`تم تفعيل قطاع «${SECTORS[index].name}» — يمكنك استعراض بيئة العمل الآن`);
  };

  const isStandalone = Boolean(page);

  const MARKETING_PAGES: Record<MarketingPageId, { title: string; subtitle: string; path: string }> = useMemo(() => ({
    story: { title: 'الرؤية والقصة المؤسسية', subtitle: 'كيف انطلقت منظومة حِسبة لسد الفجوة بين الأنظمة السحابية واليدوية', path: '/story.html' },
    features: { title: 'المميزات التشغيلية والهندسية', subtitle: 'معايير محاسبية متقدمة تضمن استقرار ونمو تجارتك دون إنترنت', path: '/features.html' },
    gallery: { title: 'معرض شاشات المنظومة الحقيقية', subtitle: 'صور حقيقية وواجهات تشغيلية للكاشير، والتقارير، والمخازن، وشاشات المطبخ', path: '/#gallery' },
    video: { title: 'فيديو الجولة التشغيلية', subtitle: 'استعراض حي لسرعة إدخال الفواتير وإدارتها في بيئة عمل واقعية', path: '/#video' },
    sectors: { title: 'التهيئة القطاعية الجاهزة', subtitle: '١٢ قطاعاً تجارياً مجهزاً بكتالوجات وقواعد عمل تخصصية', path: '/sectors.html' },
    try: { title: 'محاكاة الكاشير التفاعلية', subtitle: 'شاشة تشغيل حية لاختبار سرعة الفاتورة وإصدار البون', path: '/try.html' },
    pricing: { title: 'باقات التملك الدائم مدى الحياة', subtitle: 'رخصة جهاز دائمة بدون اشتراكات شهرية أو تجديدات إجبارية', path: '/pricing.html' },
    faq: { title: 'الأسئلة الشائعة والاستشارات الفنية', subtitle: 'إجابات مباشرة حول الأجهزة والفوترة ودعم م. محمد نبيل', path: '/faq.html' },
  }), []);

  const isSectionVisible = useCallback((secId: string) => {
    if (!page) return true;
    if (page === 'story') return secId === 'story';
    if (page === 'features') return secId === 'features' || secId === 'gallery' || secId === 'screen';
    if (page === 'gallery') return secId === 'gallery';
    if (page === 'video') return secId === 'video';
    if (page === 'sectors') return secId === 'sectors';
    if (page === 'try') return secId === 'try' || secId === 'screen';
    if (page === 'pricing') return secId === 'pricing' || secId === 'calc' || secId === 'proof' || secId === 'calculator';
    if (page === 'faq') return secId === 'faq';
    return false;
  }, [page]);

  const trySector = (index: number) => {
    pickSector(index);
    if (onSelectPreviewActivity) onSelectPreviewActivity(SECTORS[index].id);
  };

  // محاكاة الكاشير — الحالة في الذاكرة لأغراض المعاينة التفاعلية
  const [simLines, setSimLines] = useState<SimLine[]>([
    { id: 'combo', name: 'وجبة غداء ممتازة', price: 45, qty: 1 },
    { id: 'drink', name: 'مشروب غازي بارد', price: 15, qty: 1 },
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
    showToast(`فاتورة تجريبية رقم #${arNum(no)} — تم الإغلاق وتوليد الرمز المعتمد بنجاح`);
  };

  return (
    <div dir="rtl" className="hesba-soul min-h-screen bg-[var(--bg)] text-[var(--ink)] overflow-x-clip selection:bg-emerald-500/20 selection:text-emerald-900">
      <style>{`
        .hesba-soul {
          --bg: #F8FAFC;
          --bg2: #F1F5F9;
          --paper: #FFFFFF;
          --ink: #0F172A;
          --muted: #475569;
          --line: #E2E8F0;
          --green: #047857;
          --green-light: #059669;
          --terracotta: #0284C7;
          --terracotta-light: #38BDF8;
          --shadow: 0 10px 30px -4px rgba(15, 23, 42, 0.08);
          font-family: 'Tajawal', system-ui, -apple-system, sans-serif !important;
          color-scheme: light;
          background-color: #F8FAFC;
          background-image: 
            radial-gradient(ellipse 90% 60% at 50% -10%, rgba(16, 185, 129, 0.08), transparent 70%),
            radial-gradient(ellipse 60% 40% at 90% 30%, rgba(2, 132, 199, 0.05), transparent 60%);
        }
        .hesba-soul * {
          font-family: 'Tajawal', system-ui, -apple-system, sans-serif !important;
        }
        .hesba-soul .reem {
          font-family: 'Tajawal', system-ui, -apple-system, sans-serif !important;
          font-weight: 800;
        }
        .hesba-soul .hand {
          font-family: 'Tajawal', system-ui, -apple-system, sans-serif !important;
          font-weight: 700;
        }
        .hesba-soul .paper-texture {
          background-color: #FFFFFF;
        }
        .hesba-soul .raise { box-shadow: var(--shadow); }
        .hesba-soul a:focus-visible,
        .hesba-soul button:focus-visible,
        .hesba-soul [tabindex]:focus-visible {
          outline: 3px solid var(--green);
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
        className={`sticky top-0 z-40 border-b transition-all ${
          scrolled
            ? 'bg-white/95 backdrop-blur-md border-slate-200/90 shadow-[0_4px_20px_rgba(15,23,42,0.06)]'
            : 'bg-white/85 backdrop-blur-sm border-slate-200/60'
        }`}
      >
        <div className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/icon.svg"
              alt="شعار حِسبة — كل شغلك محسوب"
              className="w-10 h-10 object-contain drop-shadow-xs rounded-xl shrink-0"
              width={40}
              height={40}
            />
            <div className="leading-tight min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-black text-[19px] sm:text-[20px] tracking-tight text-slate-900 leading-none">
                  حِسبة
                </span>
                <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md leading-none">
                  POS &amp; ERP
                </span>
              </div>
              <div className="text-[11.5px] font-extrabold text-emerald-700 tracking-wide mt-1 leading-none">
                كل شغلك محسوب
              </div>
            </div>
            <span className="hidden lg:inline-flex items-center gap-1.5 mr-2 px-3 py-1 rounded-full border border-emerald-200 bg-emerald-50 text-[11px] font-bold text-emerald-800 shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
              تشغيل محلي أوفلاين ١٠٠٪ • ١٢ قطاعاً تجارياً
            </span>
          </div>

          <nav className="hidden xl:flex items-center gap-1 text-[13px] font-bold text-slate-700">
            {[
              { label: 'الرؤية والقصة', id: 'story' },
              { label: 'المميزات', id: 'features' },
              { label: 'معرض الشاشات', id: 'gallery' },
              { label: 'فيديو الجولة', id: 'video' },
              { label: 'القطاعات الـ ١٢', id: 'sectors' },
              { label: 'شاشة الكاشير', id: 'screen' },
              { label: 'محاكي الكاشير', id: 'hero-sim' },
              { label: 'مقايسة النشاط', id: 'calculator' },
              { label: 'باقات الترخيص', id: 'pricing' },
              { label: 'الأسئلة', id: 'faq' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToId(item.id)}
                className="hover:text-emerald-800 hover:bg-emerald-50/80 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={waLink('مرحباً م. محمد نبيل، أود الاستفسار عن تفاصيل منظومة حِسبة وتجهيزها لنشاطي')}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex h-9 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-[12px] font-bold items-center gap-1.5 hover:border-emerald-300 hover:text-emerald-800 hover:bg-emerald-50/60 transition shadow-2xs"
            >
              <MessageCircle size={14} className="text-[#25D366]" />
              استشارة واتساب
            </a>
            <button
              type="button"
              onClick={() => scrollToId('hero-sim')}
              className="h-9 px-4 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-600 hover:to-teal-600 text-white text-[12.5px] font-extrabold flex items-center gap-1.5 shadow-[0_2px_12px_rgba(4,120,87,0.25)] hover:shadow-[0_4px_16px_rgba(4,120,87,0.35)] transition-all cursor-pointer"
            >
              تجربة الكاشير
              <ArrowLeft size={13} />
            </button>
            <button
              type="button"
              onClick={() => setMobileNav((v) => !v)}
              className="xl:hidden w-9 h-9 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:text-slate-900 transition cursor-pointer shadow-2xs"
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
            className="xl:hidden border-t border-slate-200 bg-white/95 backdrop-blur-md px-4 py-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-[12.5px] font-bold shadow-xl"
          >
            {[
              { label: 'الرؤية والقصة', id: 'story' },
              { label: 'المميزات', id: 'features' },
              { label: 'معرض الشاشات', id: 'gallery' },
              { label: 'فيديو الجولة', id: 'video' },
              { label: 'القطاعات الـ ١٢', id: 'sectors' },
              { label: 'شاشة الكاشير', id: 'screen' },
              { label: 'محاكي الكاشير', id: 'hero-sim' },
              { label: 'مقايسة النشاط', id: 'calculator' },
              { label: 'باقات الترخيص', id: 'pricing' },
              { label: 'الأسئلة', id: 'faq' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToId(item.id)}
                className="text-right px-3 py-2 rounded-lg bg-slate-50 hover:bg-emerald-50 hover:text-emerald-800 border border-slate-200 text-slate-800 transition cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* ---------------- STANDALONE BREADCRUMB & HEADER (when page is set) ---------------- */}
      {isStandalone && page && (
        <section className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 pt-8 pb-2">
          <nav aria-label="مسار التصفح" className="flex items-center gap-2 text-[12.5px] font-bold text-slate-500 mb-3">
            <a href="/" className="hover:text-emerald-800 transition">الرئيسية</a>
            <span>/</span>
            <span className="text-emerald-800 font-black">{MARKETING_PAGES[page]?.title || page}</span>
          </nav>
          <div className="bg-white border border-slate-200 rounded-[24px] p-6 sm:p-8 shadow-xs">
            <h1 className="text-[26px] sm:text-[34px] font-black text-slate-900 leading-tight">
              {MARKETING_PAGES[page]?.title}
            </h1>
            <p className="mt-2.5 text-[15px] leading-7 text-slate-600 font-medium max-w-[80ch]">
              {MARKETING_PAGES[page]?.subtitle}
            </p>
          </div>
        </section>
      )}

      {/* ---------------- HERO (only on main page) ---------------- */}
      {!isStandalone && (
        <>
          <section className="relative mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 pt-8 lg:pt-14 pb-10 overflow-hidden">
            <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-8 lg:gap-10 items-start">
              <div className="rise">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 shadow-2xs">
                  <span className="hisba-status-pip online" />
                  <span className="text-[12px] font-extrabold">منظومة كاشير ومخازن ذكية · تشغيل محلي أوفلاين ١٠٠٪ بدون انقطاع</span>
                </div>

                <h1 className="mt-5 text-[32px] sm:text-[42px] lg:text-[48px] font-black leading-[1.18] tracking-tight text-slate-900">
                  <span className="block text-slate-900">
                    حِسبة — كل شغلك محسوب
                  </span>
                  <span className="block mt-1 text-transparent bg-clip-text bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-800">
                    منظومة إدارة نقاط البيع والمخازن
                  </span>
                </h1>

                {/* سطر القيمة المؤسسية */}
                <p className="mt-4 text-[15px] sm:text-[16px] font-extrabold text-slate-800 leading-7">
                  نظام كاشير و ERP متكامل للأندرويد والويندوز — يعمل محلياً 100% بدون إنترنت، فوترة إلكترونية معتمدة، تقارير أرباح وتكاليف فورية، وترخيص جهاز دائم مدى الحياة.
                </p>

                <p className="mt-2.5 text-[14px] lg:text-[15px] leading-7 text-slate-600 max-w-[56ch] font-medium">
                  دقة محاسبية مطلقة، فواتير إلكترونية رقمية، وإدارة كاملة لحركة المخزون والموردين وحسابات العملاء لمنع أي هدر أو عجز في الصندوق، مع استقرار تام للكاونتر.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => scrollToId('hero-sim')}
                    className="group h-[50px] px-7 rounded-xl bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700 text-white font-extrabold text-[14.5px] flex items-center gap-2 shadow-[0_4px_20px_rgba(4,120,87,0.25)] hover:shadow-[0_6px_26px_rgba(4,120,87,0.4)] hover:-translate-y-0.5 transition-all cursor-pointer"
                  >
                    تجربة الكاشير التفاعلي
                    <span className="w-6 h-6 rounded-lg bg-white/20 flex items-center justify-center group-hover:bg-white group-hover:text-emerald-900 transition">
                      <ArrowLeft size={13} />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToId('gallery')}
                    className="h-[50px] px-5 rounded-xl bg-white border border-slate-300 text-slate-800 text-[13px] font-bold flex items-center gap-2 hover:bg-slate-50 hover:border-emerald-500 transition shadow-2xs cursor-pointer"
                  >
                    <Monitor size={15} className="text-emerald-700" />
                    معرض الشاشات الحقيقية
                  </button>
                  <a
                    href={waLink('مرحباً م. محمد نبيل، أود الاستفسار عن تفاصيل منظومة حِسبة وتجهيزها لنشاطي')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-[50px] px-5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-[13px] font-extrabold flex items-center gap-2 hover:bg-emerald-100 transition shadow-2xs"
                  >
                    <MessageCircle size={16} className="text-[#25D366]" />
                    طلب تسعير ومقايسة لنشاطك
                  </a>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2.5 text-[12px] font-bold text-slate-700 pt-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 shadow-2xs">
                    <ShieldCheck size={13} className="text-emerald-700" />
                    فاتورة مشفرة وموثقة ضريبياً
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 shadow-2xs">
                    <Store size={13} className="text-emerald-700" />
                    ١٢ نشاطاً تجارياً مسبق التهيئة
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 shadow-2xs">
                    <WifiOff size={13} className="text-emerald-700" />
                    ترخيص دائم يعمل محلياً 100%
                  </span>
                </div>

                {onClose ? (
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-5 inline-flex items-center gap-1.5 text-[12px] font-bold text-slate-500 hover:text-slate-900 transition cursor-pointer"
                  >
                    <ArrowLeft size={13} className="rotate-180" />
                    رجوع للمنظومة
                  </button>
                ) : (
                  onLaunchDemo && (
                    <button
                      type="button"
                      onClick={() => onLaunchDemo(null)}
                      className="mt-5 inline-flex items-center gap-1.5 text-[12px] font-bold text-emerald-700 hover:text-emerald-800 transition cursor-pointer underline underline-offset-4"
                    >
                      <ArrowLeft size={13} className="rotate-180" />
                      افتح المنظومة كاملة
                    </button>
                  )
                )}
              </div>

              {/* جهاز الكاشير التفاعلي الحي (Interactive Live POS Device Simulator) */}
              <div id="hero-sim" className="relative lg:sticky lg:top-[85px] rise">
                <div className="relative bg-slate-900 rounded-[28px] border border-slate-700/80 p-3.5 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.3)]">
                  {/* شاشة التابلت */}
                  <div className="rounded-[20px] overflow-hidden border border-slate-800 bg-[#070B13] relative flex flex-col">
                    {/* شريط حالة الجهاز */}
                    <div className="h-8 bg-[#0D1526] border-b border-white/10 flex items-center justify-between px-3 text-[11px] text-slate-300">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        <span className="w-2 h-2 rounded-full bg-amber-400" />
                        <span className="font-bold text-white mr-1">حِسبة POS — كاونتر المبيعات السريع</span>
                      </div>
                      <span className="text-[9.5px] font-black bg-emerald-950 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full">
                        تشغيل محلي أوفلاين ١٠٠٪
                      </span>
                    </div>

                    {/* جسم المحاكي التفاعلي */}
                    <div className="p-3 sm:p-4 bg-gradient-to-b from-[#070B13] to-[#0D1526] text-white">
                      {simReceipt ? (
                        /* الفاتورة المطبوعة بنمط الإيصال الحراري المعتمد */
                        <div className="bg-white text-slate-900 rounded-2xl p-4 sm:p-5 shadow-2xl rise border border-slate-200">
                          <div className="text-center border-b border-dashed border-slate-300 pb-3">
                            <div className="text-[14px] font-black text-slate-900">سوبرماركت / مطعم حِسبة</div>
                            <div className="text-[11px] font-bold text-slate-500 mt-0.5">فاتورة ضريبية مبسطة رقم #{arNum(simReceipt.no)}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5 font-mono">
                              {new Date().toLocaleDateString('ar-EG')} · {new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </div>

                          <div className="mt-3 space-y-1.5 text-[12px] text-slate-700">
                            {simReceipt.lines.map((l) => (
                              <div key={l.id} className="flex justify-between items-center gap-2">
                                <span className="font-bold truncate">{l.name} ×{arNum(l.qty)}</span>
                                <span className="font-mono font-black text-slate-900 shrink-0">{arNum(l.price * l.qty)} ج.م</span>
                              </div>
                            ))}
                            <div className="border-t-2 border-dashed border-slate-300 pt-2 mt-2 flex justify-between items-center text-[15px] font-black text-slate-900">
                              <span>الصافي المدفوع:</span>
                              <span className="text-emerald-700 font-mono text-[17px]">{money(simReceipt.total)} ج.م</span>
                            </div>
                          </div>

                          {/* رمز الاستجابة السريع TLV */}
                          <div className="mt-3 pt-2.5 border-t border-slate-200 flex items-center justify-between gap-3 bg-slate-50 p-2.5 rounded-xl">
                            <div className="text-[10.5px] leading-4 text-slate-600 font-bold">
                              معتمد وموقع رقمياً (TLV)<br />
                              غير قابل للتكرار أو التلاعب
                            </div>
                            <div className="w-12 h-12 bg-white border border-slate-300 rounded p-1 flex items-center justify-center shrink-0">
                              <div className="grid grid-cols-4 gap-0.5 w-full h-full">
                                {Array.from({ length: 16 }).map((_, i) => (
                                  <div
                                    key={i}
                                    className={`rounded-[1px] ${
                                      (i * 7 + 3) % 2 === 0 ? 'bg-slate-900' : 'bg-transparent'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSimReceipt(null)}
                            className="mt-3.5 w-full h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[12.5px] font-bold flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
                          >
                            <ArrowLeft size={13} className="rotate-180" />
                            بدء معاملة جديدة
                          </button>
                        </div>
                      ) : (
                        /* كاونتر البيع السريع */
                        <div>
                          {/* شريط الأصناف السريعة */}
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[11.5px] font-bold text-slate-300">أصناف سريعة (انقر للإضافة):</span>
                            {simLines.length > 0 && (
                              <button
                                type="button"
                                onClick={clearSimCart}
                                className="text-[10.5px] text-red-400 hover:text-red-300 underline cursor-pointer"
                              >
                                مسح السلة
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-2 mb-3">
                            {SIM_PRODUCTS.slice(0, 4).map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => addSimProduct(p)}
                                className="bg-[#111C31] hover:bg-[#162544] border border-white/10 hover:border-emerald-500/50 rounded-xl p-2.5 text-right transition-all cursor-pointer active:scale-95 group"
                              >
                                <div className="text-[11.5px] font-bold text-slate-200 group-hover:text-white truncate">
                                  {p.name}
                                </div>
                                <div className="text-[12px] font-black text-emerald-400 font-mono mt-1">
                                  {arNum(p.price)} ج.م
                                </div>
                              </button>
                            ))}
                          </div>

                          {/* تذكرة الطلب الحالية */}
                          <div className="bg-[#080D18] border border-white/10 rounded-xl p-2.5 mb-3 min-h-[110px] max-h-[140px] overflow-y-auto">
                            {simLines.length === 0 ? (
                              <div className="h-full py-5 text-center text-slate-500 text-[11.5px] font-medium flex flex-col items-center justify-center">
                                <Sparkles size={16} className="text-emerald-500/40 mb-1" />
                                انقر على أي صنف لإضافته للتذكرة فورياً
                              </div>
                            ) : (
                              <div className="space-y-1.5">
                                {simLines.map((line) => (
                                  <div key={line.id} className="flex items-center justify-between text-[11.5px] text-slate-200">
                                    <span className="truncate max-w-[130px] font-bold">{line.name}</span>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => changeSimQty(line.id, -1)}
                                        className="w-5 h-5 rounded bg-white/10 hover:bg-white/20 text-white font-bold flex items-center justify-center text-[10px]"
                                      >
                                        -
                                      </button>
                                      <span className="font-mono font-bold text-white w-4 text-center">{arNum(line.qty)}</span>
                                      <button
                                        type="button"
                                        onClick={() => changeSimQty(line.id, 1)}
                                        className="w-5 h-5 rounded bg-white/10 hover:bg-white/20 text-white font-bold flex items-center justify-center text-[10px]"
                                      >
                                        +
                                      </button>
                                      <span className="font-mono font-black text-emerald-400 mr-2 w-12 text-left">
                                        {arNum(line.price * line.qty)} ج
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* شريط الإجمالي وزر التحصيل الفوري */}
                          <div className="flex items-center justify-between pt-1 border-t border-white/10">
                            <div>
                              <div className="text-[10px] text-slate-400 font-bold">الإجمالي المستحق</div>
                              <div className="text-[17px] font-black text-emerald-400 font-mono">
                                {money(simTotal)} ج.م
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={printSimInvoice}
                              disabled={simLines.length === 0}
                              className={`h-10 px-5 rounded-xl font-black text-[12.5px] flex items-center gap-2 transition-all cursor-pointer ${
                                simLines.length > 0
                                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-[0_4px_16px_rgba(16,185,129,0.4)] active:scale-95'
                                  : 'bg-white/5 border border-white/10 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              <Check size={14} />
                              تحصيل كاش فوري (F2)
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 pb-1 px-1 flex items-center justify-between gap-2 text-slate-300">
                    <div className="text-[12px] font-bold flex items-center gap-1.5 text-slate-200">
                      <Zap size={13} className="text-emerald-400" />
                      محاكي الكاشير التفاعلي باللمس
                    </div>
                    <div className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-500/40">
                      سرعة إنجاز ٠٫٢ ثانية
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ---------------- STATS STRIP ---------------- */}
          <section className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 pb-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                { icon: WifiOff, t: 'تشغيل محلي 100%', s: 'استقرار كامل بدون إنترنت' },
                { icon: Store, t: '١٢ قطاعاً تجارياً', s: 'تهيئة وقواعد عمل مسبقة' },
                { icon: ShieldCheck, t: 'فواتير موثقة ومحمية', s: 'تشفير رقمي ومنع التكرار' },
                { icon: MessageCircle, t: 'دعم هندسي متخصص', s: 'إشراف استشاري مباشر' },
              ].map((item) => (
                <div
                  key={item.t}
                  className="bg-white border border-slate-200/90 rounded-2xl p-4 flex items-center gap-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] hover:border-emerald-300 hover:shadow-md transition-all"
                >
                  <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                    <item.icon size={20} className="text-emerald-700" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-black text-slate-900 truncate">{item.t}</div>
                    <div className="text-[11.5px] text-slate-500 font-medium truncate">{item.s}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {/* ---------------- STORY ---------------- */}
      {isSectionVisible('story') && (
        <section id="story" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-10 lg:py-14">
          <div className="grid lg:grid-cols-[0.9fr_1.1fr] gap-8 items-center bg-white border border-slate-200/90 rounded-[28px] p-6 sm:p-8 lg:p-10 shadow-[0_4px_24px_rgba(15,23,42,0.05)] relative overflow-hidden">
            <div className="relative">
              <div className="aspect-[4/3] rounded-[18px] bg-slate-100 border border-slate-200 overflow-hidden relative shadow-md">
                <img
                  src={heroBannerImg}
                  alt="كاشير ونقطة بيع متطورة في متجر تجاري"
                  className="w-full h-full object-cover"
                  width={900}
                  height={502}
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="absolute -bottom-2 -left-2 bg-gradient-to-r from-emerald-700 to-teal-700 text-white px-3.5 py-1 rounded-full text-[11px] font-bold shadow-md border border-emerald-600/30">
                هندسة برمجية مصرية بمعايير عالمية
              </div>
            </div>

            <div>
              <div className="inline-flex items-center gap-2 text-[12px] font-black tracking-widest text-emerald-800">
                <span className="w-6 h-[2px] bg-emerald-600" />
                رؤية منظومة حِسبة
              </div>
              <h2 className="mt-3 text-[26px] sm:text-[30px] lg:text-[34px] font-black leading-[1.25] text-slate-900">
                أنظمة نقاط بيع تضاهي العالمية،
                <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-700 to-teal-700">
                  مصممة خصيصاً لواقع السوق التجاري
                </span>
              </h2>
              <div className="mt-5 space-y-4 text-[15px] leading-8 text-slate-700">
                <p>
                  انطلقت منظومة «حِسبة» بهدف سد الفجوة الكبيرة بين الأنظمة السحابية المعقدة والمكلفة التي تتطلب إنترنت دائم، وبين الطرق اليدوية التقليدية المعرضة للأخطاء وفقدان البيانات وعجز الصناديق.
                </p>
                <p className="bg-emerald-50/80 border-r-4 border-emerald-600 pr-4 py-3 rounded-l-xl font-bold text-slate-900">
                  بنينا حِسبة لتكون أداة التاجر الأكثر استقراراً: تعمل محلياً 100% بدون انقطاع، وتمنحك كاشير فائق السرعة، ومخازن محكمة، وحماية مشفرة تمنع أي تلاعب أو تكرار للفواتير.
                </p>
                <p className="text-slate-600">
                  12 قطاعاً تجارياً متخصصاً تم تهيئة كل قطاع منها بكتالوج أصنافه، وإعدادات ضريبته، ووحدات قياسه، وطريقة بيعه بما يلبي حاجة محلات السوبرماركت، والمطاعم، والمخابز، والمحامص، والملابس، وغيرها.
                </p>
              </div>
              <div className="mt-6 flex items-center gap-3.5 pt-4 border-t border-slate-200">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-800 to-teal-800 text-white flex items-center justify-center shadow-md border border-emerald-600/30 shrink-0">
                  <ShieldCheck size={20} className="text-emerald-300" />
                </div>
                <div>
                  <div className="font-black text-[14px] text-slate-900 flex items-center gap-2">
                    <span>م. محمد نبيل</span>
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      المهندس المعماري والاستشاري
                    </span>
                  </div>
                  <div className="text-[12px] text-slate-500 font-medium mt-0.5">
                    هندسة معمارية مستقلة للمنظومة ودعم فني واستشاري مباشر لرواد الأعمال
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ---------------- FEATURES ---------------- */}
      {isSectionVisible('features') && (
        <section id="features" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-[12px] font-black text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                المزايا التشغيلية والهندسية
              </span>
              <h2 className="mt-2 text-[24px] lg:text-[30px] font-extrabold leading-tight text-slate-900">
                معايير محاسبية وتشغيلية متقدمة
                <br />
                تضمن استقرار ونمو تجارتك
              </h2>
            </div>
            <div className="flex items-center gap-2 text-[12px] font-bold text-slate-500">
              <span>تجربة واقعية</span>
              <span className="w-8 h-px bg-slate-300" />
              <span className="text-[13px] text-emerald-800 font-bold">بساطة في الاستخدام وقوة في الأداء</span>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {VALUE_CARDS.map((card) => (
              <div
                key={card.title}
                className="group bg-white border border-slate-200/90 rounded-2xl p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)] hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)] hover:border-emerald-300 transition-all flex flex-col"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                    <card.icon size={20} className="text-emerald-700" />
                  </div>
                  <span className="text-[11px] font-black px-3 py-1 rounded-full bg-slate-100 text-slate-800 border border-slate-200 whitespace-nowrap">
                    {card.tag}
                  </span>
                </div>
                <h3 className="mt-4 text-[17px] font-extrabold leading-[1.4] text-slate-900">{card.title}</h3>
                <p className="mt-2.5 text-[13px] leading-6 text-slate-600 font-medium flex-1">{card.desc}</p>
                <button
                  type="button"
                  onClick={() => scrollToId('gallery')}
                  className="mt-5 pt-3 border-t border-slate-100 flex items-center gap-2 text-[12.5px] font-bold text-emerald-800 hover:text-emerald-900 cursor-pointer"
                >
                  معاينة الشاشات الفعلية
                  <ArrowLeft size={13} className="group-hover:-translate-x-1 transition-transform" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ---------------- GALLERY (معرض شاشات المنظومة الحقيقية) ---------------- */}
      {isSectionVisible('gallery') && (
        <section id="gallery" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-[12px] font-black text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 inline-flex items-center gap-1.5">
                <Eye size={13} className="text-emerald-700" />
                معرض شاشات المنظومة الحقيقية • صور فعلية من داخل البرنامج
              </span>
              <h2 className="mt-2 text-[24px] lg:text-[32px] font-black leading-tight text-slate-900">
                واجهات تشغيل عملية من داخل منظومة «حِسبة»
              </h2>
              <p className="mt-2 text-[14px] text-slate-600 max-w-[70ch] leading-7 font-medium">
                استعرض الصور والواجهات الواقعية للمنظومة: من سرعة إدخال الكاشير اللحظي، إلى لوحة تحكم الإدارة وتقارير الأرباح، وإدارة المخزون والباركود، وشاشات المطبخ KDS والفوترة الإلكترونية.
              </p>
            </div>
            <a
              href={waLink('مرحباً م. محمد نبيل، أود طلب معاينة حية لشاشات منظومة حِسبة لنشاطي')}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-4 rounded-xl bg-white border border-slate-300 text-slate-800 text-[12.5px] font-extrabold flex items-center gap-2 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 transition shadow-2xs self-start sm:self-end"
            >
              <MessageCircle size={15} className="text-[#25D366]" />
              طلب معاينة حية مباشرة
            </a>
          </div>

          {/* تبويبات الشاشات الخمسة */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 mb-6">
            {[
              { id: 'cashier', label: 'شاشة الكاشير السريعة', icon: Monitor, tag: 'نقطة البيع باللمس' },
              { id: 'reports', label: 'لوحة تحكم وتقارير الإدارة', icon: BarChart3, tag: 'الأرباح والسيولة' },
              { id: 'inventory', label: 'إدارة المخازن والجرد', icon: Boxes, tag: 'الباركود والريسبي' },
              { id: 'kitchen', label: 'شاشات المطبخ KDS', icon: Utensils, tag: 'خطوط الإنتاج' },
              { id: 'einvoice', label: 'الفوترة الإلكترونية والموبايل', icon: Smartphone, tag: 'ختم مشفر QR' },
            ].map((tab) => {
              const active = galleryTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGalleryTab(tab.id as any)}
                  className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-[13px] font-black transition-all shrink-0 cursor-pointer border ${
                    active
                      ? 'bg-gradient-to-r from-emerald-700 to-teal-700 text-white border-emerald-600 shadow-md scale-[1.02]'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-900'
                  }`}
                >
                  <tab.icon size={16} className={active ? 'text-white' : 'text-emerald-700'} />
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tab.tag}
                  </span>
                </button>
              );
            })}
          </div>

          {/* المحتوى التفصيلي للشاشة الحالية */}
          <div className="bg-white border border-slate-200/90 rounded-[28px] p-6 lg:p-8 shadow-[0_4px_24px_rgba(15,23,42,0.06)]">
            {galleryTab === 'cashier' && (
              <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-8 items-center rise">
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 shadow-lg group">
                  <img
                    src={posTerminalImg}
                    alt="شاشة الكاشير السريعة ونقطة البيع باللمس لمنظومة حِسبة"
                    className="w-full h-[360px] sm:h-[420px] object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent pointer-events-none" />
                  <div className="absolute bottom-4 right-4 left-4 flex items-center justify-between text-white">
                    <div>
                      <div className="text-[13px] font-black">شاشة كاشير تعمل باللمس والأزرار السريعة</div>
                      <div className="text-[11px] text-emerald-300 font-medium">أوفلاين ١٠٠٪ • تدريب الموظف في ٥ دقائق</div>
                    </div>
                    <span className="text-[11px] font-bold bg-emerald-600 px-3 py-1 rounded-full">
                      زمن استجابة ٠٫٠٥ ثانية
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11.5px] font-bold">
                    <Zap size={13} className="text-emerald-700" />
                    واجهة الكاشير المباشرة — صُممت لضغط الكاونتر
                  </div>
                  <h3 className="text-[22px] sm:text-[26px] font-black text-slate-900 leading-snug">
                    إصدار البون وإنهاء المعاملة في أقل من 3 ثوانٍ
                  </h3>
                  <p className="text-[14px] leading-7 text-slate-600 font-medium">
                    واجهة مستخدم هندسية صُممت بعناية فائقة لتقليل عدد اللمسات والنقرات. تتيح للمشغل اختيار الأصناف، وتعديل الكميات، وتطبيق الخصومات المصرح بها، واختيار طريقة الدفع وطباعة الفاتورة دون أي تأخير.
                  </p>

                  <div className="space-y-2.5 pt-2">
                    {[
                      'شبكة أصناف ذكية مجهزة بالصور والألوان المميزة للمجموعات',
                      'سلة مبيعات لحظية تدعم تجزئة الفاتورة وإلغاء الأصناف المشروطة بالصلاحيات',
                      'دعم مباشر لطابعات الإيصالات 80mm و 58mm ودرج النقدية وقارئ الباركود',
                      'استقرار تام أوفلاين لا يتأثر إطلاقاً بضعف أو انقطاع شبكة الإنترنت',
                    ].map((point) => (
                      <div key={point} className="flex items-start gap-2.5 text-[13px] font-bold text-slate-800">
                        <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                          <Check size={12} />
                        </span>
                        <span>{point}</span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => scrollToId('hero-sim')}
                      className="h-10 px-5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 text-white text-[12.5px] font-extrabold flex items-center gap-2 hover:from-emerald-600 hover:to-teal-600 transition shadow-sm cursor-pointer"
                    >
                      جرّب الكاشير التفاعلي الآن
                      <ArrowLeft size={13} />
                    </button>
                    <a
                      href={waLink('مرحباً م. محمد نبيل، أود الاستفسار عن كاشير اللمس لمنظومة حِسبة')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 px-4 rounded-xl bg-slate-50 border border-slate-300 text-slate-800 text-[12px] font-bold flex items-center gap-2 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 transition"
                    >
                      <MessageCircle size={14} className="text-[#25D366]" />
                      استشر المهندس على واتساب
                    </a>
                  </div>
                </div>
              </div>
            )}

            {galleryTab === 'reports' && (
              <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-8 items-center rise">
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 shadow-lg group">
                  <img
                    src={ownerCloudImg}
                    alt="لوحة تحكم المالك وتقارير الأرباح والمبيعات لمنظومة حِسبة"
                    className="w-full h-[360px] sm:h-[420px] object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent pointer-events-none" />
                  <div className="absolute bottom-4 right-4 left-4 flex items-center justify-between text-white">
                    <div>
                      <div className="text-[13px] font-black">لوحة تحكم وتقارير الأرباح والسيولة</div>
                      <div className="text-[11px] text-emerald-300 font-medium">كشف صافي الأرباح اليومية • تقرير إغلاق الوردية Z-Report</div>
                    </div>
                    <span className="text-[11px] font-bold bg-emerald-600 px-3 py-1 rounded-full">
                      تحديث فوري
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11.5px] font-bold">
                    <BarChart3 size={13} className="text-emerald-700" />
                    تقارير مالية تنفيذية — أرباحك الحقيقية بدقة الجنيه
                  </div>
                  <h3 className="text-[22px] sm:text-[26px] font-black text-slate-900 leading-snug">
                    معرفة فورية بربح كل صنف، وكل وردية، وحركة الخزينة
                  </h3>
                  <p className="text-[14px] leading-7 text-slate-600 font-medium">
                    لوحة تحكم إدارية شاملة تمنح صاحب العمل والمشرفين رؤية كاملة على التدفقات النقدية، والأصناف الأكثر مبيعاً، وهوامش الربح الصافية بعد خصم تكلفة البضاعة المباعة (COGS) والمصروفات النثرية.
                  </p>

                  <div className="space-y-2.5 pt-2">
                    {[
                      'كشف صافي الربح الحقيقي لكل فاتورة وكل قسم في النشاط',
                      'تقارير إغلاق وردية الكاشير (Z-Report) وتوثيق النقدية والفيزا والعجز والزيادة',
                      'رسم بياني لتحليل ساعات الذروة لمساعدة الإدارة في جدولة الموظفين',
                      'تصدير فوري لكافة التقارير بصيغ PDF و Excel بضغطة زر واحدة',
                    ].map((point) => (
                      <div key={point} className="flex items-start gap-2.5 text-[13px] font-bold text-slate-800">
                        <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                          <Check size={12} />
                        </span>
                        <span>{point}</span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 flex flex-wrap items-center gap-3">
                    <a
                      href={waLink('مرحباً م. محمد نبيل، أود معرفة تفاصيل تقارير الأرباح والخزينة في منظومة حِسبة')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 px-5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 text-white text-[12.5px] font-extrabold flex items-center gap-2 hover:from-emerald-600 hover:to-teal-600 transition shadow-sm"
                    >
                      <MessageCircle size={15} className="text-[#25D366]" />
                      طلب نموذج من تقارير المنظومة
                    </a>
                  </div>
                </div>
              </div>
            )}

            {galleryTab === 'inventory' && (
              <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-8 items-center rise">
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 shadow-lg group">
                  <img
                    src={supermarketImg}
                    alt="إدارة المخازن والجرد وتنبيهات النواقص لمنظومة حِسبة"
                    className="w-full h-[360px] sm:h-[420px] object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent pointer-events-none" />
                  <div className="absolute bottom-4 right-4 left-4 flex items-center justify-between text-white">
                    <div>
                      <div className="text-[13px] font-black">إدارة المخزون والباركود والتحويلات</div>
                      <div className="text-[11px] text-emerald-300 font-medium">جرد بالباركود • تنبيهات حد النواقص وتواريخ الصلاحية</div>
                    </div>
                    <span className="text-[11px] font-bold bg-emerald-600 px-3 py-1 rounded-full">
                      دقة محاسبية
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11.5px] font-bold">
                    <Boxes size={13} className="text-emerald-700" />
                    المخازن والرقابة الذكية — حماية رأس المال من الهدر
                  </div>
                  <h3 className="text-[22px] sm:text-[26px] font-black text-slate-900 leading-snug">
                    جرد لحظي وتتبع دقيق للمشتريات والموردين
                  </h3>
                  <p className="text-[14px] leading-7 text-slate-600 font-medium">
                    منظومة مخزنية محكمة تتيح تسجيل كارت الصنف بوحدات قياس متعددة (كرتونة / علبة / قطعة / وزن)، مع تتبع آلي لحد الطلب وتواريخ الصلاحية، وربط مباشر مع موازين الباركود وأجهزة الجرد المحمولة.
                  </p>

                  <div className="space-y-2.5 pt-2">
                    {[
                      'كارت صنف تفصيلي بوحدات قياس متدرجة ومعادلات تحويل تلقائية',
                      'تنبيهات استباقية عند اقتراب نفاذ الصنف لحمايتك من توقف المبيعات',
                      'دعم موازين الباركود EAN-13 مع قراءة الوزن والسعر المشفر تلقائياً',
                      'إدارة فواتير الشراء، حسابات الموردين، والتحويل بين المخازن والفروع',
                    ].map((point) => (
                      <div key={point} className="flex items-start gap-2.5 text-[13px] font-bold text-slate-800">
                        <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                          <Check size={12} />
                        </span>
                        <span>{point}</span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 flex flex-wrap items-center gap-3">
                    <a
                      href={waLink('مرحباً م. محمد نبيل، أود الاستفسار عن إدارة المخازن والباركود في حِسبة')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 px-5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 text-white text-[12.5px] font-extrabold flex items-center gap-2 hover:from-emerald-600 hover:to-teal-600 transition shadow-sm"
                    >
                      <MessageCircle size={15} className="text-[#25D366]" />
                      استشر م. محمد نبيل حول مخازن نشاطك
                    </a>
                  </div>
                </div>
              </div>
            )}

            {galleryTab === 'kitchen' && (
              <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-8 items-center rise">
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 shadow-lg group">
                  <img
                    src={restaurantImg}
                    alt="شاشات المطبخ KDS وأوامر التشغيل لمنظومة حِسبة"
                    className="w-full h-[360px] sm:h-[420px] object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent pointer-events-none" />
                  <div className="absolute bottom-4 right-4 left-4 flex items-center justify-between text-white">
                    <div>
                      <div className="text-[13px] font-black">شاشة مطبخ تفاعلية KDS وأوامر التحضير</div>
                      <div className="text-[11px] text-emerald-300 font-medium">توزيع الطلبات على الأقسام • مؤقتات زمنية ملونة</div>
                    </div>
                    <span className="text-[11px] font-bold bg-emerald-600 px-3 py-1 rounded-full">
                      تنسيق فوري
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11.5px] font-bold">
                    <Utensils size={13} className="text-emerald-700" />
                    شاشات المطبخ KDS — انضباط تشغيلي بدون فوضى الأوراق
                  </div>
                  <h3 className="text-[22px] sm:text-[26px] font-black text-slate-900 leading-snug">
                    توجيه الطلبات لخطوط الطهي وتنبيهات التأخير الفورية
                  </h3>
                  <p className="text-[14px] leading-7 text-slate-600 font-medium">
                    شاشة مخصصة للمطبخ ومناطق التحضير تلغي الحاجة للبونات الورقية المبعثرة. تظهر الأصناف فور تسجيلها من كاشير الصالة أو التيك أواي مع مؤقت زمني دقيق وألوان تنبيهية لضمان سرعة خروج الطلبات الساخنة.
                  </p>

                  <div className="space-y-2.5 pt-2">
                    {[
                      'فرز تلقائي للطلبات على شاشات أو طابعات الأقسام (شواية / مقبلات / باريستا)',
                      'مؤقت زمني ملون لكل تذكرة يتحول للأصفر ثم الأحمر عند تجاوز زمن التحضير القياسي',
                      'تحديث حالة الطلب بلمسة واحدة ليظهر فوراً لكاشير الصالة وموظف التسليم',
                      'دعم ملاحظات العملاء وتعديلات الوجبات (بدون بصل، صوص إضافي، درجة التسوية)',
                    ].map((point) => (
                      <div key={point} className="flex items-start gap-2.5 text-[13px] font-bold text-slate-800">
                        <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                          <Check size={12} />
                        </span>
                        <span>{point}</span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 flex flex-wrap items-center gap-3">
                    <a
                      href={waLink('مرحباً م. محمد نبيل، أود معرفة كيفية ربط شاشة المطبخ KDS لمنظومة حِسبة')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 px-5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 text-white text-[12.5px] font-extrabold flex items-center gap-2 hover:from-emerald-600 hover:to-teal-600 transition shadow-sm"
                    >
                      <MessageCircle size={15} className="text-[#25D366]" />
                      استشر م. محمد نبيل حول نظام المطاعم
                    </a>
                  </div>
                </div>
              </div>
            )}

            {galleryTab === 'einvoice' && (
              <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-8 items-center rise">
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 shadow-lg group flex items-center justify-center p-4">
                  <img
                    src="/assets/aistudio/Screenshot_20261024-121050_f4755680.png"
                    alt="واجهة تطبيق منظومة حِسبة الفعلية للهاتف المحمول والفاتورة المعتمدة"
                    className="max-h-[420px] w-auto object-contain rounded-xl shadow-2xl group-hover:scale-[1.02] transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute bottom-4 right-4 left-4 flex items-center justify-between text-white bg-slate-900/90 backdrop-blur-md p-3 rounded-xl border border-slate-700">
                    <div>
                      <div className="text-[12.5px] font-black">واجهة التطبيق الفعلية على هاتف المحمول</div>
                      <div className="text-[11px] text-emerald-300 font-medium">متابعة الفواتير والخزينة • ختم QR معتمد مشفر</div>
                    </div>
                    <span className="text-[10.5px] font-bold bg-emerald-600 px-2.5 py-1 rounded-full">
                      تطبيق معتمد
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11.5px] font-bold">
                    <Smartphone size={13} className="text-emerald-700" />
                    الفوترة الإلكترونية وتطبيق الموبايل — راحة بال للمالك
                  </div>
                  <h3 className="text-[22px] sm:text-[26px] font-black text-slate-900 leading-snug">
                    فواتير رقمية معتمدة ضريبياً ومتابعة فورية لنشاطك
                  </h3>
                  <p className="text-[14px] leading-7 text-slate-600 font-medium">
                    توليد تلقائي لرمز الاستجابة السريع المشفر (TLV QR Code) المتوافق تماماً مع متطلبات الفاتورة الإلكترونية لمصلحة الضرائب المصرية وهيئة الزكاة والضريبة والجمارك ZATCA، مع تطبيق مراقبة فوري للمالك من أي هاتف.
                  </p>

                  <div className="space-y-2.5 pt-2">
                    {[
                      'رمز QR مشفر وفق معيار TLV لا يمكن تعديله أو تزويره بعد خروج الفاتورة',
                      'منع تكرار أو حذف أرقام الفواتير لضمان النزاهة والمطابقة المحاسبية',
                      'تطبيق مراقبة فوري للمالك على الهاتف لمتابعة المبيعات والوردية لحظة بلحظة',
                      'متوافق مع طابعات البلوتوث والـ USB المحمولة ونقاط البيع الذكية POS الحقلية',
                    ].map((point) => (
                      <div key={point} className="flex items-start gap-2.5 text-[13px] font-bold text-slate-800">
                        <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                          <Check size={12} />
                        </span>
                        <span>{point}</span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 flex flex-wrap items-center gap-3">
                    <a
                      href={waLink('مرحباً م. محمد نبيل، أود الاستفسار عن الفوترة الإلكترونية وتطبيق الموبايل لحِسبة')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 px-5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 text-white text-[12.5px] font-extrabold flex items-center gap-2 hover:from-emerald-600 hover:to-teal-600 transition shadow-sm"
                    >
                      <MessageCircle size={15} className="text-[#25D366]" />
                      استشر المهندس حول الفوترة والموبايل
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ---------------- VIDEO SHOWCASE ---------------- */}
      {isSectionVisible('video') && (
        <section id="video" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-[12px] font-black text-emerald-300 bg-emerald-950/80 px-3 py-1 rounded-full border border-emerald-500/30 inline-flex items-center gap-1.5">
                <Film size={13} className="text-emerald-400" />
                عرض مرئي تشغيلي • جولة سريعة في دقيقة
              </span>
              <h2 className="mt-2 text-[24px] lg:text-[30px] font-extrabold text-white leading-tight">
                شاهد منظومة «حِسبة» تعمل في بيئة التشغيل الحقيقية
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="/hesba-promo.mp4"
                download="hesba-promo.mp4"
                className="h-9 px-4 rounded-full bg-white/5 border border-white/15 text-slate-200 text-[12px] font-bold inline-flex items-center gap-1.5 hover:bg-white/10 hover:border-emerald-500/40 transition shadow-xs"
              >
                <Download size={13} className="text-emerald-400" />
                تحميل الفيديو MP4
              </a>
              <span className="hidden sm:inline-block text-[12px] text-slate-500 font-bold">•</span>
              <span className="text-[12px] font-bold text-emerald-400">تشغيل محلي ١٠٠٪ بدون إنترنت</span>
            </div>
          </div>

          <div className="bg-slate-900 rounded-[28px] border border-slate-800 p-4 sm:p-6 lg:p-7 text-white shadow-2xl relative overflow-hidden">
            <div className="absolute right-0 top-0 w-[400px] h-[400px] bg-emerald-500/10 rounded-full blur-[80px] pointer-events-none" />

            {/* مشغل الفيديو والتحكم التفاعلي */}
            <div className="relative grid lg:grid-cols-[1.2fr_0.8fr] gap-6 items-start">
              {/* المشغل الفعلي */}
              <div className="space-y-3">
                <div className="relative aspect-video rounded-2xl overflow-hidden bg-black border border-slate-800 shadow-inner group">
                  <video
                    ref={videoRef}
                    src="/hesba-promo.mp4"
                    poster={posTerminalImg}
                    playsInline
                    onTimeUpdate={handleVideoTimeUpdate}
                    onEnded={() => setIsVideoPlaying(false)}
                    onPlay={() => setIsVideoPlaying(true)}
                    onPause={() => setIsVideoPlaying(false)}
                    className="w-full h-full object-cover"
                  />

                  {/* تراكب التشغيل الأولي / التوقف */}
                  {!isVideoPlaying && (
                    <button
                      type="button"
                      onClick={toggleVideoPlay}
                      className="absolute inset-0 w-full h-full bg-slate-950/45 flex flex-col items-center justify-center gap-3 transition-opacity hover:bg-slate-950/30 cursor-pointer"
                      aria-label="تشغيل الفيديو"
                    >
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-emerald-600/95 text-white flex items-center justify-center shadow-xl group-hover:scale-105 transition-transform border border-emerald-400/40">
                        <Play size={28} className="translate-x-[-2px] fill-white" />
                      </div>
                      <span className="text-[13px] font-black bg-slate-900/85 px-4 py-1.5 rounded-full border border-slate-700 backdrop-blur-xs">
                        شاهد جولة حِسبة في ٥٠ ثانية
                      </span>
                    </button>
                  )}

                  {/* شريط التحكم السفلي في المشغل */}
                  <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-3 pt-6 flex items-center justify-between gap-3 text-white text-[12px] font-bold">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={toggleVideoPlay}
                        className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center transition cursor-pointer"
                      >
                        {isVideoPlaying ? <Pause size={14} /> : <Play size={14} className="fill-white" />}
                      </button>
                      <button
                        type="button"
                        onClick={toggleVideoMute}
                        className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center transition cursor-pointer"
                      >
                        {isVideoMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                      </button>
                      <span className="text-[11px] text-slate-300 mr-1">
                        {arNum(formatTime(videoCurrentTime))} / {arNum('٠٠:٣٠')}
                      </span>
                    </div>

                    <div className="flex-1 mx-2">
                      <div
                        onClick={handleSeek}
                        className="w-full h-2 rounded-full bg-white/25 cursor-pointer relative overflow-hidden"
                      >
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all"
                          style={{ width: `${videoProgress}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleFullscreen}
                      className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center transition cursor-pointer"
                      title="ملء الشاشة"
                    >
                      <Maximize2 size={13} />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-400">
                  <span className="inline-flex items-center gap-1.5 font-bold text-slate-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    تسجيل حقيقي بدقة 720p H.264 • يعمل بكفاءة على كافة الأجهزة والشاشات
                  </span>
                  <button
                    type="button"
                    onClick={() => scrollToId('try')}
                    className="text-emerald-400 font-bold hover:underline underline-offset-4 cursor-pointer inline-flex items-center gap-1"
                  >
                    انتقل لتجربة الكاشير بنفسك الآن
                    <ArrowLeft size={12} />
                  </button>
                </div>
              </div>

              {/* قائمة المشاهد والفصول السريعة */}
              <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 sm:p-5 flex flex-col justify-between h-full">
                <div>
                  <div className="text-[13px] font-black text-emerald-400 flex items-center justify-between pb-3 border-b border-slate-700">
                    <span>مشاهد الجولة السريعة (اختر المشهد للمعاينة)</span>
                    <span className="text-[11px] text-slate-400 font-medium">٦ محطات</span>
                  </div>

                  <div className="mt-3 space-y-2">
                    {VIDEO_CHAPTERS.map((ch, idx) => (
                      <button
                        key={ch.title}
                        type="button"
                        onClick={() => jumpToChapter(ch.time, idx)}
                        className={`w-full text-right p-2.5 rounded-xl border text-[12px] transition flex items-start gap-2.5 cursor-pointer ${
                          activeChapter === idx
                            ? 'bg-emerald-950/70 border-emerald-500 text-white shadow-xs'
                            : 'bg-slate-900/60 border-slate-700/70 text-slate-300 hover:border-slate-500 hover:text-white'
                        }`}
                      >
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black shrink-0 ${
                          activeChapter === idx ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-emerald-400'
                        }`}>
                          {ch.code}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="font-bold truncate text-[12.5px]">{ch.title}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1 leading-4">{ch.desc}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-700/80 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">تحتاج فيديو مخصص لنشاطك التجاري؟</span>
                  <a
                    href={waLink('مرحباً م. محمد نبيل، شفت الفيديو التعريفي ومحتاج فيديو مخصص لنشاطي')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11.5px] font-black text-emerald-400 hover:text-emerald-300 underline underline-offset-4"
                  >
                    اطلب استشارة واتساب
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ---------------- SECTORS (التهيئة القطاعية الجاهزة) ---------------- */}
      {isSectionVisible('sectors') && (
        <section id="sectors" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-10">
          {/* الترويسة التنفيذية */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-[12px] font-black text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 inline-flex items-center gap-1.5">
                <Layers size={13} className="text-emerald-700" />
                التهيئة القطاعية الجاهزة • ١٢ نشاطاً تجارياً مفصلاً هندسياً
              </span>
              <h2 className="mt-2 text-[24px] lg:text-[32px] font-black text-slate-900 leading-tight">
                أنظمة كاشير وإدارة متخصصة — مفصلة لطبيعة نشاطك
              </h2>
            </div>
            <span className="text-[13px] text-emerald-800 font-bold">
              دورة عمل مخصصة وقواعد بيع جاهزة لكل نشاط
            </span>
          </div>

          <p className="text-[14px] leading-7 text-slate-600 max-w-[85ch] font-medium mb-6">
            لا تكتفي «حِسبة» بتغيير المسميات بين الأنشطة، بل تقوم بتكييف دورة العمل الكاملة: شاشات الكاشير، وحدات القياس والموازين، شاشات المطبخ KDS، وطباعة الفواتير والضمانات لتطابق متطلبات السوق التجاري الفعلي.
          </p>

          {/* أشرطة تصنيف الأنشطة */}
          <div className="flex flex-wrap items-center gap-2 mb-4">
            {[
              { key: 'all' as SectorCategoryKey, label: 'كافة الأنشطة (١٢)' },
              { key: 'food' as SectorCategoryKey, label: 'مطاعم وضيافة وأغذية (٤)' },
              { key: 'retail' as SectorCategoryKey, label: 'تجزئة وبقالة وأزياء (٣)' },
              { key: 'wellness' as SectorCategoryKey, label: 'أندية وصحة وتجميل (٢)' },
              { key: 'specialized' as SectorCategoryKey, label: 'تجارة تخصصية وهندسية (٣)' },
            ].map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => setActiveSectorCategory(cat.key)}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-bold transition cursor-pointer border ${
                  activeSectorCategory === cat.key
                    ? 'bg-gradient-to-r from-emerald-700 to-teal-700 text-white border-emerald-600 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-900'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* أزرار اختيار النشاط المباشر */}
          <div className="flex flex-wrap gap-2 mb-6">
            {filteredSectors.map((sector) => {
              const indexInFull = SECTORS.findIndex((s) => s.id === sector.id);
              const isSelected = activeSector === indexInFull;
              const SectorIcon = sector.icon;
              return (
                <button
                  key={sector.id}
                  type="button"
                  onClick={() => pickSector(indexInFull)}
                  className={`px-3.5 py-2 rounded-xl border text-[12.5px] font-bold transition flex items-center gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-r from-emerald-700 to-teal-700 text-white border-emerald-600 shadow-sm ring-2 ring-emerald-500/20'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/40 hover:text-emerald-900'
                  }`}
                >
                  <span className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  }`}>
                    {sector.code}
                  </span>
                  <SectorIcon size={14} className={isSelected ? 'text-white' : 'text-emerald-700'} />
                  <span>{sector.name}</span>
                </button>
              );
            })}
          </div>

          {/* ================= قمرة التشغيل التفاعلية للنشاط المختار (DAYLIGHT COCKPIT) ================= */}
          <div className="bg-white border border-slate-200/90 rounded-[28px] p-6 lg:p-8 shadow-[0_4px_24px_rgba(15,23,42,0.06)] relative overflow-hidden">
            {/* شريط النشاط المختار */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="flex items-center gap-3.5">
                <div className="w-13 h-13 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                  <activeSectorItem.icon size={26} />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                      القطاع رقم {activeSectorItem.code}
                    </span>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                      {activeSectorItem.categoryLabel}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-800">
                      {activeSectorItem.highlight}
                    </span>
                  </div>
                  <h3 className="mt-1 text-[20px] sm:text-[24px] font-black text-slate-900">
                    {activeSectorItem.name}
                  </h3>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => trySector(activeSector)}
                  className="h-10 px-5 rounded-full bg-gradient-to-r from-emerald-700 to-teal-700 text-white text-[12.5px] font-black inline-flex items-center gap-2 hover:from-emerald-600 hover:to-teal-600 transition shadow-sm cursor-pointer"
                >
                  فتح التجربة الحية لـ «{activeSectorItem.name}»
                  <ArrowLeft size={13} />
                </button>
                <a
                  href={waLink(`مرحباً م. محمد نبيل، أود الاستفسار عن تهيئة وتجهيز منظومة حِسبة لنشاط: ${activeSectorItem.name}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-10 px-4 rounded-full bg-slate-50 border border-slate-300 text-slate-700 text-[12px] font-bold inline-flex items-center gap-1.5 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 transition shadow-xs"
                >
                  <MessageCircle size={14} className="text-[#25D366]" />
                  طلب تجهيز النشاط
                </a>
              </div>
            </div>

            {/* محتوى قمرة القيادة في عمودين متوازيين */}
            <div className="mt-6 grid lg:grid-cols-2 gap-8 items-start">
              {/* العمود الأيمن: هندسة التشغيل ودورة العمل */}
              <div className="space-y-4">
                <div>
                  <span className="text-[11.5px] font-black text-slate-500 block mb-1">وصف المنظومة لهذا النشاط</span>
                  <p className="text-[14px] leading-7 text-slate-700 font-medium">
                    {activeSectorItem.summary}
                  </p>
                </div>

                {/* صندوق دورة العمل التشغيلية المعتمدة */}
                <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-[12px] font-black text-emerald-900 mb-2">
                    <CheckCircle2 size={15} className="text-emerald-700" />
                    دورة العمل المعتمدة (Operational Workflow)
                  </div>
                  <div className="text-[13px] leading-6 text-slate-800 font-bold bg-white p-3 rounded-xl border border-emerald-200/80">
                    {activeSectorItem.workflow}
                  </div>
                </div>

                {/* الأجهزة والعتاد المتوافق */}
                <div>
                  <span className="text-[11.5px] font-black text-slate-500 block mb-2">الهاردوير والأجهزة المتوافقة لهذا النشاط</span>
                  <div className="flex flex-wrap gap-2">
                    {activeSectorItem.hardware.map((hw) => (
                      <span
                        key={hw}
                        className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11.5px] font-bold text-slate-700 inline-flex items-center gap-1.5"
                      >
                        <Printer size={12} className="text-emerald-700" />
                        {hw}
                      </span>
                    ))}
                  </div>
                </div>

                {/* السياسة الضريبية */}
                <div className="pt-2 text-[12px] font-bold text-slate-500 flex items-center gap-2 border-t border-slate-100">
                  <span className="w-2 h-2 rounded-full bg-emerald-600" />
                  <span>الامتثال المالي: {activeSectorItem.pricingRules}</span>
                </div>
              </div>

              {/* العمود الأيسر: أبرز ٤ أدوات كاشير وإدارة متخصصة */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[12.5px] font-black text-slate-900">
                    أبرز الأدوات التخصصية في شاشة الكاشير والإدارة
                  </span>
                  <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                    ٤ أدوات مدمجة
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  {activeSectorItem.tools.map((tool) => (
                    <div
                      key={tool.title}
                      className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 hover:border-emerald-300 transition-colors shadow-2xs"
                    >
                      <div className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                          <Check size={10} />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-black text-slate-900 leading-tight">
                            {tool.title}
                          </div>
                          <div className="text-[11.5px] text-slate-600 mt-1.5 leading-5 font-medium">
                            {tool.desc}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* ================= استعراض شبكة البطاقات الشاملة للـ ١٢ نشاط ================= */}
          <div className="mt-12">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
              <div>
                <h3 className="text-[20px] lg:text-[24px] font-black text-slate-900">
                  كتالوج الأنشطة الـ ١٢ الشامل — بطاقات المواصفات والتشغيل
                </h3>
                <p className="text-[13px] text-slate-600 font-medium mt-1">
                  تصفح كافة الأنشطة واضغط على أي نشاط لمعاينته في قمرة التشغيل أعلاه أو فتح تجربته الفورية
                </p>
              </div>
              <span className="text-[12px] font-bold text-slate-500">
                معروض: {arNum(filteredSectors.length)} من ١٢ نشاطاً
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredSectors.map((sector) => {
                const fullIndex = SECTORS.findIndex((s) => s.id === sector.id);
                const isCurrent = activeSector === fullIndex;
                const SectorIcon = sector.icon;

                return (
                  <div
                    key={sector.id}
                    className={`bg-white border rounded-2xl p-5 transition-all shadow-xs flex flex-col justify-between ${
                      isCurrent
                        ? 'border-emerald-600 ring-2 ring-emerald-500/20 shadow-md'
                        : 'border-slate-200 hover:border-emerald-300 hover:shadow-lg'
                    }`}
                  >
                    <div>
                      {/* رأس البطاقة */}
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700">
                          نشاط #{sector.code}
                        </span>
                        <span className="text-[10.5px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          {sector.categoryLabel}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                          <SectorIcon size={20} />
                        </div>
                        <h4 className="text-[16px] font-black text-slate-900 leading-snug">
                          {sector.name}
                        </h4>
                      </div>

                      <p className="text-[12px] text-emerald-800 font-bold mb-3 leading-5">
                        {sector.tagline}
                      </p>

                      {/* الأدوات الـ 3 الرئيسية */}
                      <div className="space-y-1.5 pt-2 border-t border-slate-100">
                        {sector.tools.slice(0, 3).map((t) => (
                          <div key={t.title} className="flex items-start gap-1.5 text-[11.5px] text-slate-600">
                            <Check size={12} className="text-emerald-700 shrink-0 mt-0.5" />
                            <span className="font-medium line-clamp-1">{t.title}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* ذيل البطاقة والأزرار */}
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => pickSector(fullIndex)}
                        className={`h-9 px-3.5 rounded-xl text-[11.5px] font-black flex items-center gap-1.5 transition cursor-pointer ${
                          isCurrent
                            ? 'bg-gradient-to-r from-emerald-700 to-teal-700 text-white'
                            : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-emerald-50 hover:text-emerald-900 hover:border-emerald-200'
                        }`}
                      >
                        <Eye size={12} />
                        {isCurrent ? 'معروض بالأعلى' : 'معاينة النشاط'}
                      </button>

                      <button
                        type="button"
                        onClick={() => trySector(fullIndex)}
                        className="text-[11.5px] font-bold text-emerald-800 hover:underline underline-offset-4 inline-flex items-center gap-1 cursor-pointer"
                      >
                        تجربة الكاشير
                        <ArrowLeft size={11} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ---------------- SCREEN ---------------- */}
      <section id="screen" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-10">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-8 items-center">
          <div className="relative order-2 lg:order-1">
            <div className="relative rounded-[22px] overflow-hidden border border-slate-800 bg-[#0B1220] shadow-xl">
              <div className="h-[34px] bg-[#070B13] text-slate-300 border-b border-white/10 flex items-center px-4 gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span className="mr-auto text-[11px] font-bold text-slate-200">نظام حِسبة POS — واجهة كاشير سريعة باللمس</span>
              </div>
              <div className="bg-[#0D1526] p-3 sm:p-4">
                <div className="flex gap-3">
                  <div className="flex-1">
                    <div className="flex items-center justify-between bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-lg px-3 py-2 shadow-xs">
                      <span className="font-bold text-[12px]">قائمة الأصناف النشطة</span>
                      <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full">وردية مبيعات نشطة</span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-3 gap-2">
                      {[
                        { n: 'وجبة كومبو', p: '٧٥ ج' },
                        { n: 'ساندوتش دجاج', p: '٥٥ ج' },
                        { n: 'عصير برتقال', p: '٣٠ ج' },
                        { n: 'مياه معدنية', p: '٨ ج' },
                        { n: 'سلطة سيزر', p: '٣٥ ج' },
                        { n: 'حلوى شرقية', p: '٢٥ ج' },
                      ].map((item) => (
                        <div key={item.n} className="bg-[#111C31] border border-white/10 rounded-lg p-2 text-center shadow-xs">
                          <div className="text-[10.5px] font-bold text-slate-200 truncate">{item.n}</div>
                          <div className="text-[11.5px] font-black text-emerald-400 mt-1 font-mono">{item.p}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="w-[40%] bg-[#111C31] border border-white/10 rounded-xl p-3 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="text-[11.5px] font-black border-b border-white/10 pb-1.5 text-white">سلة البيع الحالية</div>
                      <div className="mt-2 space-y-1.5 text-[10.5px] text-slate-300">
                        <div className="flex justify-between">
                          <span>وجبة كومبو ×١</span>
                          <span className="font-bold text-white font-mono">٧٥ ج</span>
                        </div>
                        <div className="flex justify-between">
                          <span>عصير برتقال ×١</span>
                          <span className="font-bold text-white font-mono">٣٠ ج</span>
                        </div>
                        <div className="flex justify-between font-black border-t border-white/10 mt-2 pt-2 text-white">
                          <span>الإجمالي</span>
                          <span className="text-emerald-400 font-black font-mono">١٠٥ ج</span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3">
                      <div className="w-full h-8 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-[11px] font-bold flex items-center justify-center shadow-xs">
                        حفظ وطباعة الفاتورة
                      </div>
                      <div className="mt-1.5 text-[9px] text-center text-slate-400 font-medium">فاتورة رقمية مشفرة بختم معتمد</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="absolute -right-2 -bottom-2 bg-white text-emerald-800 px-3.5 py-1.5 rounded-full text-[11px] font-bold shadow-md border border-emerald-300">
              واجهة تشغيل محلية 100%
            </div>
          </div>

          <div className="order-1 lg:order-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11.5px] font-bold">
              <Sparkles size={13} className="text-emerald-700" />
              واجهة مصممة هندسياً لبيئة العمل الشاقة
            </div>
            <h2 className="mt-4 text-[26px] sm:text-[28px] font-black leading-[1.3] text-slate-900">
              تصميم كاشير مباشر
              <br />
              يقلل أخطاء الإدخال بنسبة 95%
            </h2>
            <p className="mt-3 text-[14px] leading-7 text-slate-600 font-medium">
              تم توزيع عناصر الشاشة بعناية لتمكين المشغلين من إتمام المعاملات بثوانٍ معدودة. خطوط عريضة، أزرار واضحة، وأسعار محددة بدقة تجعل تدريب الموظف الجديد يستغرق دقائق معدودة.
            </p>
            <div className="mt-5 space-y-3 text-[13px] font-bold text-slate-800">
              {[
                'خط عريض وأيقونات واضحة تضمن سهولة القراءة السريعة',
                'لوحة ألوان مدروسة هندسياً لراحة العين أثناء العمل المتواصل حتى 16 ساعة',
                'إتمام الفاتورة والطباعة التلقائية بنقرة زر واحدة سريعة ومباشرة',
              ].map((item) => (
                <div key={item} className="flex gap-2 items-start">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                    <Check size={12} />
                  </span>
                  <span>{item}</span>
                </div>
              ))}
            </div>

            {/* صور معدات توضيحية */}
            <div className="mt-6 grid grid-cols-3 gap-2">
              {[
                { src: printerImg, label: 'طابعة 80mm حرارية', icon: Printer },
                { src: scannerImg, label: 'قارئ باركود ليزري', icon: ScanLine },
                { src: scaleImg, label: 'ميزان إلكتروني ودرج', icon: Scale },
              ].map((item) => (
                <div key={item.label} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs hover:border-emerald-300 transition">
                  <img
                    src={item.src}
                    alt={`${item.label} (صورة توضيحية)`}
                    className="w-full h-16 object-cover"
                    width={900}
                    height={672}
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="px-2 py-1.5 flex items-center gap-1.5 text-[11px] font-bold text-slate-800 bg-slate-50 border-t border-slate-200">
                    <item.icon size={12} className="text-emerald-700" />
                    <span className="truncate">{item.label}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- TRY (محاكاة كاشير تفاعلية) ---------------- */}
      <section id="try" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-4">
          <div>
            <span className="text-[12px] font-black text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              معاينة تشغيلية فورية
            </span>
            <h2 className="mt-2 text-[24px] lg:text-[28px] font-extrabold text-slate-900">
              محاكاة تفاعلية فورية لنقطة البيع
            </h2>
          </div>
          <span className="text-[13px] text-emerald-700 font-bold">شاشة تشغيل حية لاختبار سرعة الفاتورة</span>
        </div>

        <p className="text-[14px] leading-7 text-slate-600 max-w-[75ch] font-medium">
          تمكنك هذه المحاكاة من تجربة سرعة إدخال الفواتير بنفس بيئة العمل الفعلية: اختر الأصناف، عدّل الكميات، طبّق الخصم التجاري، وأغلق الفاتورة لمعاينة الإيصال الفوري برمز الاستجابة السريع.
        </p>

        <div className="mt-4 mb-6 flex flex-wrap items-center gap-2.5 text-[11.5px] font-bold">
          <span className="px-3 py-1 rounded-full bg-white text-slate-700 border border-slate-200 shadow-xs">
            عرض تجريبي تفاعلي • بيانات للاختبار
          </span>
          <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
            تشغيل فوري بدون اشتراك أو تسجيل
          </span>
          <span className="px-3 py-1 rounded-full bg-white text-slate-700 border border-slate-200 shadow-xs">
            متوافق مع الشاشات اللمسية والكمبيوتر
          </span>
        </div>

        <div className="rounded-[24px] border border-slate-200 bg-white shadow-xl overflow-hidden">
          <div className="bg-slate-900 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-[13px] flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              حِسبة POS — واجهة الكاشير التفاعلية المباشرة
            </span>
            <span className="text-[11px] bg-emerald-950 text-emerald-300 px-3 py-0.5 rounded-full border border-emerald-500/40 font-bold">وردية مبيعات تجريبية نشطة</span>
          </div>

          <div className="p-4 sm:p-6 grid lg:grid-cols-[1.15fr_0.85fr] gap-6 bg-slate-50/70">
            {/* الأصناف */}
            <div>
              <div className="flex items-center justify-between mb-3 gap-2">
                <span className="text-[12.5px] font-black text-slate-900">الأصناف المتاحة — انقر للإضافة المباشرة</span>
                <button
                  type="button"
                  onClick={clearSimCart}
                  className="text-[11.5px] font-bold text-rose-600 hover:text-rose-700 underline underline-offset-4 cursor-pointer transition-colors"
                >
                  تفريغ السلة
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {SIM_PRODUCTS.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => addSimProduct(product)}
                    className="bg-white border border-slate-200 rounded-xl p-3 text-center hover:border-emerald-500 hover:shadow-md active:scale-[0.98] transition-all cursor-pointer shadow-xs group"
                  >
                    <span className="block text-[12px] font-bold leading-5 text-slate-800 group-hover:text-emerald-700 truncate">{product.name}</span>
                    <span className="block text-[13px] font-black text-emerald-700 font-mono mt-1.5">
                      {arNum(product.price)} ج.م
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* السلة / الفاتورة المقفلة */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col shadow-sm">
              {simReceipt ? (
                <div>
                  <div className="flex items-center justify-between border-b border-dashed border-slate-200 pb-3 gap-2">
                    <span className="text-[13.5px] font-black text-slate-900">فاتورة بيع رقم #{arNum(simReceipt.no)}</span>
                    <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">معاينة موثقة</span>
                  </div>
                  <div className="mt-3 space-y-2 text-[12.5px] text-slate-700">
                    {simReceipt.lines.map((line) => (
                      <div key={line.id} className="flex justify-between gap-2">
                        <span className="truncate">
                          {line.name} ×{arNum(line.qty)}
                        </span>
                        <span className="font-bold shrink-0 font-mono text-slate-900">{arNum(line.price * line.qty)} ج.م</span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-dashed border-slate-200 pt-2.5 mt-2.5 text-[15.5px] font-black gap-2 text-slate-900">
                      <span>إجمالي الفاتورة</span>
                      <span className="text-emerald-700 font-mono">{money(simReceipt.total)} ج.م</span>
                    </div>
                  </div>
                  <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-center">
                    <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-emerald-100 text-emerald-700">
                      <Check size={16} />
                    </div>
                    <p className="mt-2 text-[12px] font-bold text-slate-700 leading-6">
                      في بيئة العمل الفعلية، تصدر الفاتورة فورياً وتطبع حرارياً ومزودة برمز استجابة سريع TLV مشفر يمنع التكرار تماماً.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSimReceipt(null)}
                    className="mt-4 w-full h-11 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-[13px] font-bold transition cursor-pointer shadow-sm"
                  >
                    بدء معاملة جديدة
                  </button>
                </div>
              ) : (
                <div className="flex flex-col h-full">
                  <div className="flex items-center justify-between border-b border-dashed border-slate-200 pb-3 gap-2">
                    <span className="text-[13.5px] font-black text-slate-900">سلة البيع الحالية</span>
                    <span className="text-[11.5px] font-mono font-bold text-slate-500">رقم الفاتورة: #{arNum(simInvoiceNo)}</span>
                  </div>

                  <div
                    className="mt-3 space-y-2 min-h-[140px] max-h-[195px] overflow-y-auto pr-0.5"
                    aria-live="polite"
                  >
                    {simLines.length === 0 ? (
                      <p className="text-[12.5px] text-slate-500 text-center py-8 border border-dashed border-slate-200 rounded-xl bg-slate-50 font-medium">
                        السلة فارغة — انقر على أي صنف من القائمة لإضافته فوراً
                      </p>
                    ) : (
                      simLines.map((line) => (
                        <div key={line.id} className="flex items-center gap-2 text-[12.5px] text-slate-700">
                          <span className="flex-1 truncate font-bold text-slate-900">{line.name}</span>
                          <span className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={`إنقاص ${line.name}`}
                              onClick={() => changeSimQty(line.id, -1)}
                              className="w-6 h-6 rounded-md bg-slate-100 border border-slate-200 font-bold leading-none cursor-pointer hover:bg-slate-200 text-slate-800"
                            >
                              -
                            </button>
                            <span className="w-5 text-center font-mono font-black text-slate-900">{arNum(line.qty)}</span>
                            <button
                              type="button"
                              aria-label={`زيادة ${line.name}`}
                              onClick={() => changeSimQty(line.id, 1)}
                              className="w-6 h-6 rounded-md bg-slate-100 border border-slate-200 font-bold leading-none cursor-pointer hover:bg-slate-200 text-slate-800"
                            >
                              +
                            </button>
                          </span>
                          <span className="w-16 text-left font-mono font-black shrink-0 text-emerald-700">
                            {arNum(line.price * line.qty)} ج
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="mt-3 border-t border-dashed border-slate-200 pt-2.5 space-y-2 text-[12.5px] text-slate-600">
                    <div className="flex justify-between gap-2">
                      <span>الإجمالي قبل الخصم</span>
                      <span className="font-mono font-bold text-slate-900">{money(simSubtotal)} ج.م</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSimDiscount((value) => !value)}
                      aria-pressed={simDiscount}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-[11.5px] font-bold cursor-pointer transition ${
                        simDiscount
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <span>خصم تجاري ١٠٪ — انقر للتطبيق</span>
                      <span className="font-mono font-bold">{simDiscount ? `خصم ${arNum(simDiscountValue)} ج` : 'بدون خصم'}</span>
                    </button>
                    <div className="flex justify-between gap-2 text-[16px] font-black pt-1 text-slate-900">
                      <span>إجمالي الفاتورة</span>
                      <span className="text-emerald-700 font-mono">{money(simTotal)} ج.م</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={printSimInvoice}
                    disabled={!simLines.length}
                    className="mt-4 w-full h-11 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-[13.5px] font-black disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer shadow-md"
                  >
                    حفظ وإصدار الفاتورة التجريبية
                  </button>
                  <p className="mt-2 text-[11px] text-center text-slate-500 leading-5">
                    هذه المعاينة لا تتطلب طابعة — الفاتورة تظهر داخل الشاشة للاختبار فقط
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- PROOF (نماذج تشغيلية) ---------------- */}
      <section id="proof" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-4">
          <div>
            <span className="text-[12px] font-black text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              القيمة التشغيلية المحققة
            </span>
            <h2 className="mt-2 text-[22px] lg:text-[26px] font-extrabold text-slate-900">تجارب واقعية ونماذج تشغيلية</h2>
          </div>
          <span className="text-[13px] text-slate-600 font-bold">حلول ميدانية أثبتت كفاءتها واستقرارها</span>
        </div>

        <div className="mb-6 text-[12.5px] font-bold text-slate-700 bg-white border border-slate-200 rounded-xl px-4 py-3 inline-flex items-start gap-2.5 max-w-full shadow-xs">
          <ShieldCheck size={18} className="text-emerald-700 shrink-0 mt-0.5" />
          <span>
            هذه النماذج تعكس الأثر التشغيلي والمحاسبي الذي تحققه منظومة «حِسبة» عبر قطاعات متنوعة من حيث سرعة البيع ودقة الجرد وضبط الصناديق.
          </span>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              shop: 'قطاع المطاعم والمقاهي',
              owner: 'نموذج تشغيلي — القاهرة',
              text: 'انتقال كامل من تسجيل الفواتير اليدوي إلى دورة آلية تربط الكاشير بطابعات المطبخ والطلبات الخارجية، مما وفّر أكثر من ساعتين في تقفيل الوردية اليومية وتدقيق الصناديق.',
            },
            {
              shop: 'قطاع التجزئة والمحامص',
              owner: 'نموذج تشغيلي — الجيزة',
              text: 'ضبط أوزان الجرامات والخلطات بأسعار متغيرة وربط ميزان الباركود الإلكتروني مباشرة بنقطة البيع، مما أنهى تماماً أي فروق في المخزون أو عجز في حسابات نهاية اليوم.',
            },
            {
              shop: 'قطاع الملابس والمتاجر',
              owner: 'نموذج تشغيلي — الإسكندرية',
              text: 'إدارة متكاملة للألوان والمقاسات وسياسات الاستبدال بالباركود، مع واجهة مبسطة تمكن الموظف الجديد من بدء البيع خلال 10 دقائق دون الحاجة لتدريب معقد.',
            },
          ].map((item, index) => (
            <div
              key={index}
              className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all flex flex-col justify-between border-t-4 border-t-emerald-600"
            >
              <div className="text-[13px] leading-7 font-medium text-slate-700 min-h-[75px]">{item.text}</div>
              <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-3.5">
                <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center text-[13px] font-black shrink-0">
                  {item.shop.charAt(5) || 'م'}
                </div>
                <div className="min-w-0">
                  <div className="font-black text-[13.5px] text-slate-900 truncate">{item.shop}</div>
                  <div className="text-[11.5px] text-slate-500 font-medium">{item.owner}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- CALCULATOR & COMPARISON MATRIX (مقايسة النشاط والعتاد) ---------------- */}
      <section id="calculator" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-12">
        <div className="bg-white border border-slate-200 rounded-[28px] p-6 sm:p-8 lg:p-10 shadow-xl space-y-10">
          <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-8 items-start">
            <div>
              <span className="text-[12px] font-black text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                مُخطط ومقايسة النشاط والعتاد
              </span>
              <h2 className="mt-2 text-[24px] lg:text-[30px] font-extrabold leading-[1.3] text-slate-900">
                مقايسة هندسية مخصصة
                <br />
                حسب طبيعة نشاطك التجاري
              </h2>
              <p className="mt-3 text-[14px] text-slate-600 leading-7 font-medium">
                في منظومة «حِسبة»، نؤمن بأن كل نشاط تجاري له متطلبات تشغيلية وعتاد خاص به. لا نفرض عليك اشتراكات شهرية متكررة أو باقات عشوائية؛ حدد قطاعك وعدد أجهزتك وملحقاتك لنعد لك مقايسة هندسية دقيقة بترخيص دائم لمرة واحدة.
              </p>

              <div className="mt-6 space-y-6">
                {/* اختيار قطاع النشاط */}
                <div>
                  <div className="text-[13px] font-bold text-slate-900 mb-2.5">
                    ١. اختر قطاع نشاطك التجاري:
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'restaurant_cafe', label: 'مطاعم وكافيهات' },
                      { id: 'supermarket', label: 'سوبرماركت وبقالة' },
                      { id: 'clothing', label: 'ملابس وأحذية' },
                      { id: 'roastery_spices', label: 'محامص وعطارة' },
                      { id: 'pastry_bakery', label: 'حلواني ومخابز' },
                      { id: 'general_trade', label: 'تجارة ومخازن' },
                    ].map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => setCalcSector(sec.id)}
                        className={`py-2.5 px-3 rounded-xl text-[12.5px] font-bold border transition cursor-pointer text-center ${
                          calcSector === sec.id
                            ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-400 hover:bg-white'
                        }`}
                      >
                        {sec.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* عدد الأجهزة */}
                <div>
                  <div className="flex justify-between text-[13px] font-bold mb-2 text-slate-900">
                    <span>٢. عدد نقاط الكاشير المطلوبة:</span>
                    <span className="font-mono font-black text-emerald-700 tabular-nums">{arNum(calcDevices)} {calcDevices === 1 ? 'جهاز رئيسي' : 'أجهزة تشغيل'}</span>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 5, 10].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setCalcDevices(num)}
                        className={`py-2 rounded-xl text-[13px] font-mono font-black border transition cursor-pointer tabular-nums ${
                          calcDevices === num
                            ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-400 hover:bg-white'
                        }`}
                      >
                        {arNum(num)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* الملحقات والعتاد */}
                <div>
                  <div className="text-[13px] font-bold text-slate-900 mb-2.5">
                    ٣. ملحقات العتاد المطلوبة لنشاطك (انقر للإضافة أو الإزالة):
                  </div>
                  <div className="space-y-2">
                    {[
                      { id: 'printer', label: 'طابعة إيصالات حرارية 80mm عالية السرعة' },
                      { id: 'cash_drawer', label: 'درج نقدية إلكتروني معدني 5 خانات' },
                      { id: 'barcode_scanner', label: 'قارئ باركود ليزري أوتوماتيكي سريع' },
                      { id: 'barcode_scale', label: 'ميزان باركود إلكتروني للموزونات بالجرام' },
                      { id: 'kitchen_screen', label: 'شاشة مطبخ KDS أو شاشة لمس ثانية للعملاء' },
                    ].map((hw) => {
                      const isSelected = calcSelectedHardware.includes(hw.id);
                      return (
                        <button
                          key={hw.id}
                          type="button"
                          onClick={() => {
                            setCalcSelectedHardware((prev) =>
                              prev.includes(hw.id) ? prev.filter((x) => x !== hw.id) : [...prev, hw.id]
                            );
                          }}
                          className={`w-full text-right p-3 rounded-xl border text-[12.5px] font-bold flex items-center justify-between transition cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-50/70 border-emerald-400 text-emerald-900'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-white'
                          }`}
                        >
                          <span>{hw.label}</span>
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-black border shrink-0 ${
                              isSelected
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-white border-slate-300 text-transparent'
                            }`}
                          >
                            ✓
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* بطاقة مواصفات المقايسة */}
            <div className="bg-slate-50 border border-slate-200 rounded-[24px] p-6 lg:p-7 shadow-sm relative overflow-hidden">
              <div className="text-[12px] font-black text-emerald-800 bg-emerald-100/70 px-2.5 py-1 rounded-md inline-block mb-3">
                ملخص دراسة التجهيز والجدوى
              </div>
              <div className="text-[18px] font-black text-slate-900 leading-snug">
                ترخيص دائم مدى الحياة لكل جهاز
              </div>
              <div className="mt-1 text-[13px] text-slate-500 font-bold">
                بدون أي اشتراكات شهرية إجبارية نهائياً
              </div>

              <div className="mt-4 p-4 rounded-xl bg-white border border-slate-200 space-y-2.5 text-[12.5px]">
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">النشاط المحدد:</span>
                  <span className="font-bold text-slate-900">
                    {calcSector === 'restaurant_cafe' && 'مطاعم وكافيهات'}
                    {calcSector === 'supermarket' && 'سوبرماركت وبقالة'}
                    {calcSector === 'clothing' && 'ملابس وأحذية'}
                    {calcSector === 'roastery_spices' && 'محامص وعطارة'}
                    {calcSector === 'pastry_bakery' && 'حلواني ومخابز'}
                    {calcSector === 'general_trade' && 'تجارة ومخازن'}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">عدد نقاط الكاشير:</span>
                  <span className="font-mono font-bold text-slate-900">{arNum(calcDevices)} جهاز</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">ملحقات العتاد:</span>
                  <span className="font-bold text-emerald-700">{arNum(calcSelectedHardware.length)} ملحقات مختارة</span>
                </div>
                <div className="flex justify-between items-center pt-1">
                  <span className="text-slate-500 font-medium">الاشتراك الشهري:</span>
                  <span className="font-mono font-black text-emerald-700 text-[14px]">٠ ج.م / شهر (وفر تشغيلي)</span>
                </div>
              </div>

              <ul className="mt-4 space-y-2 text-[12px] text-slate-600">
                {[
                  'تثبيت محلي وقاعدة بيانات أوفلاين خاصة بنشاطك بالكامل',
                  'تدريب شامل للكاشير والإدارة مع تهيئة الأصناف وضبط الطابعات',
                  'فاتورة إلكترونية معتمدة برمز QR مشفر متوافق مع هيئة الضرائب',
                ].map((item) => (
                  <li key={item} className="flex gap-2 items-start">
                    <span className="text-emerald-700 font-black shrink-0">✓</span>
                    <span className="leading-5">{item}</span>
                  </li>
                ))}
              </ul>

              <a
                href={waLink(
                  `مرحباً م. محمد نبيل، أود طلب مقايسة هندسية مخصصة لمنظومة حِسبة لنشاط (${
                    calcSector === 'restaurant_cafe' ? 'مطاعم وكافيهات' :
                    calcSector === 'supermarket' ? 'سوبرماركت وبقالة' :
                    calcSector === 'clothing' ? 'ملابس وأحذية' :
                    calcSector === 'roastery_spices' ? 'محامص وعطارة' :
                    calcSector === 'pastry_bakery' ? 'حلواني ومخابز' : 'تجارة ومخازن'
                  }) بعدد (${arNum(calcDevices)} جهاز) والعتاد المختار: (${
                    calcSelectedHardware.length > 0 ? calcSelectedHardware.join(', ') : 'بدون ملحقات إضافية'
                  }). أرجو التواصل معي لمناقشة التفاصيل.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 w-full h-11 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-[13px] flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
              >
                <MessageCircle size={16} />
                اطلب المقايسة الهندسية المخصصة على واتساب
              </a>
              <div className="mt-2.5 text-[11px] text-slate-500 text-center font-bold">
                دراسة فنية مجانية · معاينة وتجربة عملية قبل الشراء
              </div>
            </div>
          </div>

          {/* B2B Executive Comparison Matrix — بدون أسماء منافسين إطلاقاً وبألوان نهارية */}
          <div className="pt-6 border-t border-slate-200">
            <h3 className="text-base sm:text-lg font-black text-slate-900 mb-4">
              مقارنة معمارية واقتصادية: منظومة «حِسبة» مقابل الأنظمة السحابية بنظام الاشتراكات
            </h3>
            <div className="overflow-x-auto no-scrollbar border border-slate-200 rounded-2xl shadow-xs">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100/80 text-slate-800 font-black">
                    <th className="py-3.5 px-4 rounded-tr-2xl">معيار المقارنة</th>
                    <th className="py-3.5 px-4 bg-emerald-50 text-emerald-900 font-black border-x border-emerald-200">منظومة حِسبة (ترخيص دائم · تشغيل محلي 100%)</th>
                    <th className="py-3.5 px-4 rounded-tl-2xl text-slate-600">الأنظمة السحابية التقليدية بنظام الاشتراكات الشهرية</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700 bg-white">
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">نموذج الدفع والتكاليف</td>
                    <td className="py-3.5 px-4 bg-emerald-50/50 font-black text-emerald-900 border-x border-emerald-200">ترخيص دائم لمرة واحدة لكل جهاز (بدون اشتراك شهري إجباري)</td>
                    <td className="py-3.5 px-4 text-slate-500">اشتراكات متكررة كل شهر وسنة تتضاعف بتوسع نشاطك وتكلفك آلافاً سنوياً</td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">الاعتماد على الإنترنت</td>
                    <td className="py-3.5 px-4 bg-emerald-50/50 font-black text-emerald-900 border-x border-emerald-200">تشغيل محلي أوفلاين 100% دون الحاجة لأي اتصال نهائياً</td>
                    <td className="py-3.5 px-4 text-slate-500">يتوقف الكاشير أو يعاني من بطء شديد وتعطيل للزبائن عند ضعف الشبكة</td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">سرية وأمان البيانات</td>
                    <td className="py-3.5 px-4 bg-emerald-50/50 font-black text-emerald-900 border-x border-emerald-200">البيانات مشفرة محلياً على أجهزتك ومملوكة لك بالكامل مدى الحياة</td>
                    <td className="py-3.5 px-4 text-slate-500">البيانات على سيرفرات خارجية وفي حال التوقف تفقد سجلاتك التاريخية</td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">ربط العتاد والملحقات</td>
                    <td className="py-3.5 px-4 bg-emerald-50/50 font-black text-emerald-900 border-x border-emerald-200">دعم مباشر لطابعات ESC/POS، موازين الباركود، وشاشات المطبخ KDS</td>
                    <td className="py-3.5 px-4 text-slate-500">يتطلب شراء أجهزة وموديلات محددة ورسوم ترخيص إضافية لكل شاشة أو طابعة</td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">الاعتماد الضريبي</td>
                    <td className="py-3.5 px-4 bg-emerald-50/50 font-black text-emerald-900 border-x border-emerald-200">تشفير QR متوافق مع مصلحة الضرائب المصرية و ZATCA المرحلة الثانية</td>
                    <td className="py-3.5 px-4 text-slate-500">رسوم تكامل إضافية ومحدودية في تخصيص بنود الفاتورة والشعار</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- PRICING (خطط الترخيص والتجهيز) ---------------- */}
      <section id="pricing" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-12">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-[12px] font-black text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            خطط الترخيص والتجهيز الهندسي
          </span>
          <h2 className="mt-2 text-[26px] sm:text-[30px] font-extrabold leading-[1.3] text-slate-900">
            ترخيص دائم لكل جهاز — بدون أي اشتراك شهري
          </h2>
          <p className="mt-3 text-[14px] text-slate-600 leading-7 font-medium">
            استثمار يبدأ بترخيص دائم مدى الحياة لجهازك. كل نشاط تجاري يحصل على تسعير مخصص ومقايسة متوافقة بدقة مع حجم عمله وعدد نقاط البيع والعتاد المطلوب دون فرض أي تكاليف متكررة.
          </p>
        </div>

        <div className="mt-8 grid md:grid-cols-3 gap-6">
          {[
            {
              name: 'الكاشير الأساسي المستقل',
              tag: 'للمتاجر ومنافذ البيع بالتجزئة المستقلة',
              popular: false,
              quoteText: 'تسعير مخصص حسب النشاط',
              features: [
                'شاشة كاشير سريعة تعمل محلياً 100% أوفلاين',
                'دعم طابعات الإيصالات الحرارية ودرج النقدية وقارئ الباركود',
                'إدارة المخزون وتنبيهات نواقص الأصناف وتواريخ الصلاحية',
                'تقفيل وردية الكاشير وتقرير أرباح ومبيعات يومي للإدارة',
                'فاتورة إلكترونية معتمدة مشفرة بختم QR الرسمي',
              ],
            },
            {
              name: 'المحترف المتكامل',
              tag: 'الأكثر طلباً للمطاعم والكافيهات والتجزئة المتقدمة',
              popular: true,
              quoteText: 'تسعير مخصص حسب النشاط والعتاد',
              features: [
                'كافة مزايا الباقة الأساسية + لوحة تحكم المالك السحابية المتقدمة',
                'شاشات المطبخ الذكية (KDS) وقوائم QR لطاولات المطاعم والمقاهي',
                'معادلات تصنيع الوجبات والريسبي (BOM) وخصم الخامات لحظياً',
                'الربط المباشر مع موازين الباركود الإلكترونية للموزونات',
                'دعم الفوترة الإلكترونية ETA / ZATCA والربط المحلي المعتمد',
                'إدارة صلاحيات مستخدمين متعددة ومحمية بسجل تدقيق كامل',
              ],
            },
            {
              name: 'الفروع وسلاسل المؤسسات',
              tag: 'لسلاسل المحلات والمطاعم والمستودعات المركزية',
              popular: false,
              quoteText: 'مقايسة خاصة حسب عدد الفروع',
              features: [
                'مزامنة آلية آمنة بين الفروع والمستودع المركزي',
                'مستويات صلاحيات هرمية (مدير فرع / مدير عام / محاسب مالي)',
                'تقارير تحليلية ومجمعة للأداء المالي والربحي عبر كافة الفروع',
                'ربط التحويلات المخزنية وأذون الاستلام والصرف بين الفروع',
                'تخصيص وتطوير برمجي خاص ليتوافق مع دورة عمل مؤسستك',
              ],
            },
          ].map((pkg) => (
            <div
              key={pkg.name}
              className={`rounded-[24px] p-6 sm:p-7 flex flex-col border-2 transition ${
                pkg.popular
                  ? 'bg-white border-emerald-600 shadow-xl relative'
                  : 'bg-white border-slate-200 shadow-sm hover:shadow-md'
              }`}
            >
              {pkg.popular && (
                <div className="absolute -top-3.5 right-6 bg-emerald-700 text-white text-[11px] font-black px-3.5 py-1 rounded-full shadow-sm">
                  الخيار الهندسي الأكثر طلباً
                </div>
              )}

              <div className="flex items-center justify-between gap-2 mb-3">
                <span
                  className={`px-3 py-1 rounded-full text-[11px] font-black ${
                    pkg.popular ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  باقة تشغيل معتمدة
                </span>
                <span className="text-[12px] font-bold text-emerald-700">ترخيص دائم لمرة واحدة</span>
              </div>

              <h3 className="text-[20px] font-extrabold leading-[1.35] text-slate-900">{pkg.name}</h3>
              <p className="mt-1 text-[12.5px] text-slate-500 font-bold">{pkg.tag}</p>

              {/* بطاقة التسعير المخصص حسب النشاط والعتاد */}
              <div className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-500">التكلفة والتقدير المالي:</div>
                <div className="text-[15px] font-black text-emerald-800 mt-0.5">
                  {pkg.quoteText}
                </div>
                <div className="text-[11.5px] text-slate-600 mt-1">
                  بدون اشتراك شهري إجباري · ملكية كاملة للترخيص
                </div>
              </div>

              <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 flex-1">
                {pkg.features.map((feature) => (
                  <div key={feature} className="flex items-start gap-2.5 text-[12.5px] leading-6 font-medium text-slate-700">
                    <span className="text-emerald-700 shrink-0 mt-0.5">
                      <Check size={15} />
                    </span>
                    <span>{feature}</span>
                  </div>
                ))}
              </div>

              <a
                href={waLink(`مرحباً م. محمد نبيل، أود طلب دراسة هندسية وعرض أسعار مخصص لباقة «${pkg.name}» لمنظومة حِسبة وطريقة تفعيلها لنشاطي.`)}
                target="_blank"
                rel="noopener noreferrer"
                className={`mt-6 w-full h-11 rounded-xl text-[13px] font-black flex items-center justify-center gap-2 transition shadow-sm ${
                  pkg.popular
                    ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                <MessageCircle size={15} />
                اطلب مقايسة الباقة عبر واتساب
              </a>
            </div>
          ))}
        </div>

        <div className="mt-8 bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="text-[13.5px] font-bold text-slate-800">
            <span className="text-emerald-800 font-black">جلسة تجربة حية واستشارة هندسية مجانية</span> — نختبر فيها توافق المنظومة مع معداتك ودورة عملك قبل أي التزام مالي.
          </div>
          <button
            type="button"
            onClick={() => scrollToId('hero-sim')}
            className="h-10 px-5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-[12.5px] font-black flex items-center gap-2 transition cursor-pointer shadow-sm"
          >
            جرّب شاشة البيع الآن
            <ArrowLeft size={14} />
          </button>
        </div>
      </section>

      {/* ---------------- FAQ ---------------- */}
      <section id="faq" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-12">
        <div className="grid lg:grid-cols-[0.85fr_1.15fr] gap-8 items-start">
          <div>
            <span className="text-[12px] font-black text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              الدعم والاستشارات الفنية
            </span>
            <h2 className="mt-2 text-[24px] lg:text-[28px] font-extrabold leading-[1.3] text-slate-900">
              الأسئلة الشائعة
              <br />
              والاستشارات الهندسية
            </h2>
            <p className="mt-3 text-[14px] text-slate-600 leading-7 font-medium">
              إجابات مباشرة حول معمارية المنظومة، ودعم الأجهزة، والفوترة الإلكترونية، واستقلالية التشغيل بدون إنترنت. ولأي استفسار تخصصي يمكنك التواصل المباشر مع م. محمد نبيل.
            </p>
            <a
              href={waLink('مرحباً م. محمد نبيل، لدي استفسار فني بخصوص منظومة حِسبة')}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex h-11 px-6 rounded-full bg-[#25D366] text-white text-[13px] font-black items-center gap-2 hover:bg-[#20ba5a] transition shadow-sm"
            >
              <MessageCircle size={16} />
              استشارة مباشرة على واتساب
            </a>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq, index) => (
              <div key={faq.q} className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs hover:border-emerald-300 transition-colors">
                <button
                  type="button"
                  id={`faq-btn-${index}`}
                  onClick={() => setOpenFaq(openFaq === index ? null : index)}
                  aria-expanded={openFaq === index}
                  aria-controls={`faq-panel-${index}`}
                  className="w-full flex items-center justify-between gap-3 px-5 py-4 text-right cursor-pointer"
                >
                  <span className="text-[14px] font-black leading-6 text-slate-900">{faq.q}</span>
                  <ChevronDown
                    size={16}
                    className={`shrink-0 text-slate-400 transition-transform ${openFaq === index ? 'rotate-180 text-emerald-700' : ''}`}
                  />
                </button>
                {openFaq === index && (
                  <div
                    id={`faq-panel-${index}`}
                    role="region"
                    aria-labelledby={`faq-btn-${index}`}
                    className="px-5 pb-5 pt-1 text-[13px] leading-7 text-slate-600 font-medium border-t border-slate-100"
                  >
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- FOOTER WITH OFFICIAL ENGINEERING SIGNATURE ---------------- */}
      <footer className="mt-12 border-t border-slate-200 bg-slate-900 text-slate-200">
        <div className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-12 grid lg:grid-cols-[1.1fr_0.9fr] gap-10">
          <div>
            <div className="flex items-center gap-3.5">
              <img
                src="/icon.svg"
                alt="شعار حِسبة — كل شغلك محسوب"
                className="w-12 h-12 object-contain drop-shadow-md rounded-xl shrink-0 bg-white p-1"
                width={48}
                height={48}
              />
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-black text-[21px] text-white tracking-tight">حِسبة</span>
                  <span className="text-[10px] font-extrabold text-emerald-300 bg-emerald-950/90 border border-emerald-500/40 px-2 py-0.5 rounded-md">
                    POS &amp; ERP
                  </span>
                </div>
                <div className="text-[12.5px] text-emerald-400 font-extrabold tracking-wide mt-0.5">
                  كل شغلك محسوب
                </div>
              </div>
            </div>
            <p className="mt-4 text-[13.5px] leading-7 text-slate-300 max-w-[50ch]">
              حلول برمجية متقدمة لإدارة عمليات البيع السريع، والمخزون، والحسابات، والفاتورة الإلكترونية المعتمدة محلياً بالكامل دون الحاجة لإنترنت مستمر، مع استقرار تام للأجهزة.
            </p>

            {/* بطاقة توقيع واعتماد المهندس المعماري */}
            <div className="mt-5 p-4 rounded-2xl bg-slate-800/90 border border-emerald-500/30 max-w-[480px]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <div className="text-[14px] font-black text-white">
                    تصميم وتنفيذ وبرمجة: م/ محمد نبيل
                  </div>
                  <div className="text-[11.5px] text-emerald-400 font-medium">
                    استشاري نظم المعلومات وهندسة المعمارية البرمجية
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-[11.5px] font-bold text-slate-300">
              فواتير مشفرة وموقعة • ١٢ قطاعاً تجارياً معتمداً • ترخيص جهاز مدى الحياة
            </div>
          </div>

          {/* بطاقة الاتصال المباشر والمعلومات الرسمية */}
          <div className="bg-slate-800/80 border border-slate-700 rounded-[22px] p-6 shadow-xl">
            <div className="font-bold text-[16px] text-white flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              تواصل مباشر مع الإدارة والاستشارات الهندسية
            </div>
            <p className="mt-2 text-[12.5px] leading-6 text-slate-300">
              فريق الدعم الفني والاستشارات الهندسية متواجد طوال أيام الأسبوع من 9:00 ص حتى 12:00 منتصف الليل للرد الفوري على استفساراتكم وتهيئة نشاطكم التجاري.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <a
                href={waLink('مرحباً م. محمد نبيل، أود الاستفسار عن منظومة حِسبة وتفعيلها لنشاطي التجاري')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-[140px] h-11 rounded-xl bg-[#25D366] text-white font-bold text-[12.5px] flex items-center justify-center gap-2 hover:bg-[#20ba5a] transition shadow-sm"
              >
                <MessageCircle size={15} />
                محادثة واتساب
              </a>
              <a
                href={`tel:${PHONE_DISPLAY}`}
                className="h-11 px-5 rounded-xl bg-slate-700/80 border border-slate-600 text-white font-bold text-[12.5px] flex items-center gap-2 hover:bg-slate-700 transition font-mono"
                dir="ltr"
              >
                <Phone size={13} />
                {PHONE_DISPLAY}
              </a>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-700 space-y-2 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">الموقع الرسمي المعتمد:</span>
                <a
                  href="https://www.hesbapos.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono font-bold text-emerald-400 underline underline-offset-2 hover:text-emerald-300"
                  dir="ltr"
                >
                  https://www.hesbapos.com
                </a>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">البريد الإلكتروني المباشر:</span>
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="font-mono font-bold text-emerald-400 underline underline-offset-2 hover:text-emerald-300"
                  dir="ltr"
                >
                  {SUPPORT_EMAIL}
                </a>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">مقر الإدارة:</span>
                <span className="text-slate-200 font-bold">القاهرة — جمهورية مصر العربية</span>
              </div>
            </div>
          </div>
        </div>

        {/* الشريط الختامي — حقوق الملكية والتنفيذ */}
        <div className="border-t border-slate-800 bg-slate-950">
          <div className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 min-h-14 py-3.5 flex flex-wrap items-center justify-between gap-3 text-[12px] text-slate-300">
            <span className="font-bold text-white">
              جميع الحقوق محفوظة م/ محمد نبيل © ٢٠٢٦ — تصميم وتنفيذ وبرمجة: م/ محمد نبيل
            </span>
            <span className="flex flex-wrap items-center gap-4 text-slate-400">
              <a href="/privacy-policy.html" className="hover:text-emerald-400 hover:underline underline-offset-4">
                سياسة الخصوصية
              </a>
              <a href="/terms.html" className="hover:text-emerald-400 hover:underline underline-offset-4">
                شروط الاستخدام
              </a>
              <span className="text-slate-500">•</span>
              <a href="https://www.hesbapos.com" target="_blank" rel="noopener noreferrer" className="font-mono text-emerald-400 hover:underline underline-offset-4">
                www.hesbapos.com
              </a>
            </span>
          </div>
        </div>
      </footer>

      {/* ---------------- TOAST ---------------- */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] bg-emerald-700 text-white px-5 py-3 rounded-full text-[12.5px] font-bold shadow-[0_12px_30px_rgba(0,0,0,0.5)] border border-emerald-400/40 text-center max-w-[92vw]"
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default SoulLandingView;
