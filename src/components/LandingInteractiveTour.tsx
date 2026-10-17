import React, { useState } from 'react';
import {
  ShoppingCart,
  BarChart3,
  ChefHat,
  QrCode,
  Scale,
  Dumbbell,
  CheckCircle2,
  ArrowLeft,
  Monitor,
  Smartphone,
  ShieldCheck,
  Printer,
  WifiOff,
  Layers,
  MessageCircle,
} from 'lucide-react';
import { BusinessActivityMode } from '../types';

interface LandingInteractiveTourProps {
  onLaunchLiveDemo: (activity?: BusinessActivityMode) => void;
}

interface TourScreenSpec {
  id: 'pos' | 'dashboard' | 'kds' | 'inventory' | 'qr' | 'gym_general';
  titleAr: string;
  badgeAr: string;
  subtitleAr: string;
  icon: React.FC<{ className?: string }>;
  highlights: string[];
  metrics: { label: string; value: string }[];
}

const TOUR_SCREENS: TourScreenSpec[] = [
  {
    id: 'pos',
    titleAr: 'نقطة بيع الكاشير (أوفلاين 100%)',
    badgeAr: 'تطبيق الكاشير المستقل',
    subtitleAr:
      'واجهة بيع سريعة تدعم شاشات اللمس، قارئ الباركود، الميزان الإلكتروني، وتقسيم الفاتورة (كاش + فيزا + إنستا باي) بدون إنترنت.',
    icon: ShoppingCart,
    highlights: [
      'إصدار الفاتورة وطباعة البون الحراري في أقل من ثانية',
      'تعليق واستدعاء الفواتير بلمسة واحدة دون تعطيل الطابور',
      'إغلاق الوردية الأعمى (Blind Z-Report) لمنع التلاعب بالنقدية',
      'تخصيص الجهاز ليعمل كاشير فقط بمعزل تام عن الإدارة',
    ],
    metrics: [
      { label: 'سرعة إصدار الفاتورة', value: '0.4 ثانية' },
      { label: 'العمل بدون إنترنت', value: '100% أوفلاين' },
      { label: 'طرق الدفع المدمجة', value: 'كاش · فيزا · إنستا باي' },
    ],
  },
  {
    id: 'dashboard',
    titleAr: 'ويب أبلكيشن الإدارة والمالك',
    badgeAr: 'متابعة لحظية من أي جهاز',
    subtitleAr:
      'لوحة تحكم سحابية للمالك تفتح من أي موبايل أو لابتوب لمتابعة المبيعات وصافي الربح وتقفيل الورديات لحظة بلحظة.',
    icon: BarChart3,
    highlights: [
      'حساب صافي الربح الفعلي بعد خصم تكلفة البضاعة والمصروفات',
      'إشعارات فورية بأي حذف صنف أو خصم أو فتح درج بدون بيع',
      'إدارة جميع الفروع وتعديل الأسعار عن بُعد بضغطة زر',
      'إرسال تقرير تقفيل الوردية اليومي تلقائياً على واتساب المالك',
    ],
    metrics: [
      { label: 'دقة التقارير المالية', value: '100% لحظية' },
      { label: 'الفتح من الموبايل والكمبيوتر', value: 'رابط سحابي مباشر' },
      { label: 'سجل الرقابة ومنع الهدر', value: 'مسجل بالثانية' },
    ],
  },
  {
    id: 'kds',
    titleAr: 'شاشة المطبخ والبار والصالة',
    badgeAr: 'تزامن فوري للطلبات',
    subtitleAr:
      'تربط الكاشير بالمطبخ والبار لحظياً مع خريطة طاولات تفاعلية وحساب وقت تحضير كل طلب.',
    icon: ChefHat,
    highlights: [
      'ظهور الطلبات الجديدة فوراً على شاشة الشيف مع تنبيه صوتي',
      'ألوان واضحة لحالة الطلب (جديد، قيد التحضير، جاهز للتسليم)',
      'خريطة صالة تفاعلية مع إمكانية نقل أو دمج الطاولات',
      'توزيع أوردرات الدليفري وحساب عهدة الطيارين بدقة',
    ],
    metrics: [
      { label: 'سرعة وصول الطلب للمطبخ', value: 'لحظي (0 ثانية)' },
      { label: 'أخطاء الطلبات الورقية', value: '0% أخطاء' },
      { label: 'إدارة الطاولات والدليفري', value: 'مدمجة بالكامل' },
    ],
  },
  {
    id: 'inventory',
    titleAr: 'المخازن والريسبي والباركود والميزان',
    badgeAr: 'ضبط المخزون والتكاليف',
    subtitleAr:
      'خصم تلقائي للمكونات الخام مع كل فاتورة (BOM)، مع دعم كامل لباركود الميزان الإلكتروني وتوليفات البن.',
    icon: Scale,
    highlights: [
      'خصم تلقائي بالجرام والمللي من المخزن مع كل كوب أو وجبة',
      'قراءة باركود الميزان الإلكتروني (البادئة 20-29) تلقائياً',
      'حساب تكلفة التحميص ونسبة الهدر وخلطات البن للمحامص',
      'تنبيهات النواقص وتواريخ الصلاحية والمقاسات والألوان',
    ],
    metrics: [
      { label: 'دقة جرد الخامات', value: 'بالجرام والقطعة' },
      { label: 'دعم الميزان والباركود', value: 'تلقائي بالكامل' },
      { label: 'معادلات التصنيع (BOM)', value: 'خصم آلي' },
    ],
  },
  {
    id: 'qr',
    titleAr: 'منيو الـ QR الذكي وتقارير الواتساب',
    badgeAr: 'بدون اشتراك إضافي',
    subtitleAr:
      'منيو إلكتروني تفاعلي لعملاء الصالة مع طباعة ستاند الطاولة وكود الواي فاي وتقارير واتساب للمالك.',
    icon: QrCode,
    highlights: [
      'تصميم وطباعة كارت QR لكل طاولة مع بيانات شبكة الـ Wi-Fi',
      'تصفح المنيو بالصور والأسعار المحدثة تلقائياً من الكاشير',
      'إرسال الطلب من موبايل العميل مباشرة لشاشة الكاشير',
      'تقرير يومي مفصل بالربح والعجز والزيادة على واتساب المالك',
    ],
    metrics: [
      { label: 'تكلفة منيو الـ QR', value: 'مجاني مدمج' },
      { label: 'تحديث الأسعار والأصناف', value: 'تلقائي فوري' },
      { label: 'تقارير واتساب المالك', value: 'بضغطة زر' },
    ],
  },
  {
    id: 'gym_general',
    titleAr: 'الجيم والكهرباء والمكتبات (رادار الواتساب)',
    badgeAr: 'الواجهة التجارية والخدمية العامة',
    subtitleAr:
      'تشمل رادار انتهاء اشتراكات الجيم وتذكير الواتساب بضغطة زر، بوابة الحضور بالباركود، البيع بالمتر وشهادة الضمان، وحاسبة تصوير المكتبات.',
    icon: Dumbbell,
    highlights: [
      'رادار صباحي يفرز اشتراكات الجيم التي تنتهي خلال 3 أيام ويرسل تذكير واتساب بضغطة زر',
      'بوابة حضور ذكية بالباركود تصدر نغمة ولوناً (أخضر ساري / أصفر ينتهي قريباً / أحمر منتهي)',
      'تجميد العضوية المؤقت (Freeze) وحفظ الأيام المتبقية + كارت عضوية QR لكل مشترك',
      'حاسبة البيع بالمتر واللفة مع طباعة شهادة ضمان الصنف + حاسبة تصوير وتغليف المكتبات',
    ],
    metrics: [
      { label: 'رادار اشتراكات الجيم', value: 'واتساب بضغطة زر' },
      { label: 'بوابة الحضور والـ Freeze', value: 'تنبيه صوتي ولوني' },
      { label: 'شهادة الضمان والمتر', value: 'مطبوعة على البون' },
    ],
  },
];

export const LandingInteractiveTour: React.FC<LandingInteractiveTourProps> = ({
  onLaunchLiveDemo,
}) => {
  const [activeTab, setActiveTab] = useState<TourScreenSpec['id']>('pos');

  const currentScreen =
    TOUR_SCREENS.find((s) => s.id === activeTab) || TOUR_SCREENS[0];

  return (
    <section
      id="interactive-tour"
      className="py-16 sm:py-20 bg-[#F8FAFC] border-y border-slate-200/90"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-[#0F4C5C] text-xs font-black">
            <Layers className="h-3.5 w-3.5" />
            <span>جولة مصورة داخل شاشات المنظومة</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
            واجهة عربية واضحة مصممة لسرعة الكاشير ودقة الإدارة
          </h2>
          <p className="text-sm sm:text-base text-slate-600 font-medium">
            استعرض مكونات النظام الخمسة وجربها بنفسك مباشرة قبل التعاقد
          </p>
        </div>

        {/* Unified Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-start sm:justify-center gap-2 pb-1">
          {TOUR_SCREENS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-3 rounded-xl text-xs sm:text-sm font-black whitespace-nowrap transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-md shadow-[#0F4C5C]/15'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#0F4C5C]/40 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-teal-300' : 'text-[#0F4C5C]'
                  }`}
                />
                <span>{tab.titleAr}</span>
              </button>
            );
          })}
        </div>

        {/* Main Showcase Card */}
        <div className="rounded-3xl bg-white border border-slate-200 shadow-sm p-6 sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Right Column: Details & Metrics (5 Cols) */}
            <div className="lg:col-span-5 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-teal-50 text-[#0F4C5C] border border-teal-200 text-xs font-black">
                <span>{currentScreen.badgeAr}</span>
              </div>

              <h3 className="text-xl sm:text-2xl font-black text-slate-900 leading-snug">
                {currentScreen.titleAr}
              </h3>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
                {currentScreen.subtitleAr}
              </p>

              {/* Highlights List */}
              <div className="space-y-2.5 pt-1">
                {currentScreen.highlights.map((pt, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/80"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="text-xs font-bold text-slate-800 leading-relaxed">
                      {pt}
                    </span>
                  </div>
                ))}
              </div>

              {/* Metrics Strip */}
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                {currentScreen.metrics.map((m, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center"
                  >
                    <div className="text-xs sm:text-sm font-black text-[#0F4C5C]">
                      {m.value}
                    </div>
                    <div className="text-[11px] text-slate-500 font-bold mt-0.5">
                      {m.label}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onLaunchLiveDemo()}
                  className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#0F4C5C] hover:bg-[#092E38] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
                >
                  <span>تجربة هذه الشاشة عملياً الآن</span>
                  <ArrowLeft className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Left Column: Clean Visual Interface Mockup (7 Cols) */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl bg-slate-900 border border-slate-800 shadow-xl overflow-hidden">
                {/* Browser Frame Header */}
                <div className="bg-slate-950 px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    <span className="mr-2 text-xs font-bold text-slate-300">
                      منظومة حِسبة — {currentScreen.titleAr}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
                    <WifiOff className="h-3.5 w-3.5" />
                    <span>يعمل أوفلاين + سحابي</span>
                  </div>
                </div>

                {/* Clean Light Screen Canvas inside Mockup */}
                <div className="p-4 sm:p-5 bg-[#F4F6F9] text-slate-900 min-h-[340px] flex flex-col justify-between">
                  {activeTab === 'pos' && (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 h-full">
                      <div className="sm:col-span-7 space-y-3">
                        <div className="flex items-center gap-1.5">
                          <span className="px-3 py-1 rounded-lg bg-[#0F4C5C] text-white text-[11px] font-black">
                            الكل (48)
                          </span>
                          <span className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-bold">
                            مشروبات ساخنة
                          </span>
                          <span className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-bold">
                            وجبات ومشويات
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          {[
                            { name: 'إسبريسو دبل شوت', price: '55 ج.م', tag: 'متوفر' },
                            { name: 'بن تركي محوج (250g)', price: '165 ج.م', tag: 'ميزان' },
                            { name: 'سبانيش لاتيه بارد', price: '85 ج.م', tag: 'متوفر' },
                            { name: 'وجبة مكس جريل', price: '290 ج.م', tag: 'مطبخ' },
                          ].map((prod, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs flex flex-col justify-between gap-2"
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-teal-50 text-[#0F4C5C]">
                                  {prod.tag}
                                </span>
                                <span className="text-xs font-black text-[#0F4C5C] font-mono">
                                  {prod.price}
                                </span>
                              </div>
                              <div className="text-xs font-black text-slate-900">
                                {prod.name}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="sm:col-span-5 rounded-xl bg-white border border-slate-200 p-3.5 flex flex-col justify-between space-y-3 shadow-2xs">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                            <span className="text-xs font-black text-slate-900">
                              فاتورة #1084 · صالة T4
                            </span>
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                              كاشير نشط
                            </span>
                          </div>
                          <div className="space-y-1.5 text-xs">
                            <div className="flex justify-between font-bold text-slate-700">
                              <span>2× سبانيش لاتيه بارد</span>
                              <span className="font-mono font-black">170 ج.م</span>
                            </div>
                            <div className="flex justify-between font-bold text-slate-700">
                              <span>1× بن تركي محوج (250g)</span>
                              <span className="font-mono font-black">165 ج.م</span>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2 border-t border-slate-100 pt-2.5">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-slate-600">
                              الإجمالي النهائي:
                            </span>
                            <span className="text-base font-black text-[#0F4C5C] font-mono">
                              335.00 ج.م
                            </span>
                          </div>
                          <div className="w-full py-2 rounded-lg bg-[#0F4C5C] text-white font-black text-xs text-center flex items-center justify-center gap-1.5">
                            <Printer className="h-3.5 w-3.5" />
                            <span>دفع وطباعة الفاتورة</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === 'dashboard' && (
                    <div className="space-y-3.5">
                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="p-3.5 rounded-xl bg-white border border-slate-200 border-r-4 border-r-[#0F4C5C]">
                          <div className="text-[11px] text-slate-500 font-bold">
                            مبيعات اليوم
                          </div>
                          <div className="text-base sm:text-lg font-black text-slate-900 font-mono mt-1">
                            18,450 ج.م
                          </div>
                          <div className="text-[10px] text-emerald-700 font-bold mt-0.5">
                            142 فاتورة مكتملة
                          </div>
                        </div>
                        <div className="p-3.5 rounded-xl bg-white border border-slate-200 border-r-4 border-r-emerald-600">
                          <div className="text-[11px] text-slate-500 font-bold">
                            صافي الربح الفعلي
                          </div>
                          <div className="text-base sm:text-lg font-black text-emerald-700 font-mono mt-1">
                            7,820 ج.م
                          </div>
                          <div className="text-[10px] text-slate-500 font-bold mt-0.5">
                            بعد خصم الخامات والمصروفات
                          </div>
                        </div>
                        <div className="p-3.5 rounded-xl bg-white border border-slate-200 border-r-4 border-r-amber-500">
                          <div className="text-[11px] text-slate-500 font-bold">
                            النقدية بالدرج
                          </div>
                          <div className="text-base sm:text-lg font-black text-slate-900 font-mono mt-1">
                            12,100 ج.م
                          </div>
                          <div className="text-[10px] text-[#0F4C5C] font-bold mt-0.5">
                            مطابق 100% للجرد
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-2">
                        <div className="flex items-center justify-between text-xs font-black text-slate-900">
                          <span>سجل الرقابة وتقفيل الورديات اللحظي</span>
                          <span className="text-emerald-700 text-[11px]">
                            متصل سحابياً بالموبايل ✓
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                            <span className="font-bold text-slate-700">
                              وردية الصباح (كريم عاشور)
                            </span>
                            <span className="font-black text-emerald-700">
                              مطابقة 100%
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                            <span className="font-bold text-slate-700">
                              إرسال تقرير واتساب للمالك
                            </span>
                            <span className="font-black text-[#0F4C5C]">
                              تم الإرسال ✓
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === 'kds' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        {
                          ord: '#1088',
                          type: 'صالة — طاولة 4',
                          time: '02:15 د',
                          badge: 'جديد · تحضير فوري',
                          items: ['2× إسبريسو دبل', '1× وافل نوتيلا', '1× مياه معدنية'],
                        },
                        {
                          ord: '#1086',
                          type: 'دليفري — كابتن أحمد',
                          time: '06:40 د',
                          badge: 'جاري التجهيز',
                          items: ['1× وجبة مكس جريل', '2× أرز بسمتي', '1× سلطة طحينة'],
                        },
                        {
                          ord: '#1085',
                          type: 'تيك أواي — كاونتر',
                          time: 'جاهز للتسليم',
                          badge: 'مكتمل ✓',
                          items: ['3× سبانيش لاتيه', '2× كرواسون زبدة'],
                        },
                      ].map((t, i) => (
                        <div
                          key={i}
                          className="rounded-xl bg-white border border-slate-200 p-3.5 flex flex-col justify-between space-y-3 shadow-2xs"
                        >
                          <div className="border-b border-slate-100 pb-2 flex items-center justify-between">
                            <div>
                              <div className="text-xs font-black text-slate-900">
                                طلب {t.ord}
                              </div>
                              <div className="text-[11px] font-bold text-[#0F4C5C]">
                                {t.type}
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[10px] font-black font-mono">
                              {t.time}
                            </span>
                          </div>
                          <ul className="space-y-1 text-xs font-bold text-slate-700">
                            {t.items.map((it, idx) => (
                              <li key={idx}>• {it}</li>
                            ))}
                          </ul>
                          <div className="py-1.5 rounded-lg bg-[#0F4C5C] text-white text-center text-[11px] font-black">
                            {t.badge}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeTab === 'inventory' && (
                    <div className="space-y-3">
                      <div className="rounded-xl bg-white border border-slate-200 p-3.5 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-black text-slate-900">
                            قارئ باركود الميزان الإلكتروني (البادئة 20 - 29)
                          </div>
                          <div className="text-[11px] text-slate-500 font-bold">
                            يتعرف تلقائياً على كود الصنف والوزن بالجرام والسعر في جزء من الثانية
                          </div>
                        </div>
                        <span className="font-mono text-xs font-black bg-teal-50 text-[#0F4C5C] border border-teal-200 px-3 py-1.5 rounded-lg">
                          2100104002507 → 250g
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl bg-white border border-slate-200 p-3.5 space-y-1.5">
                          <div className="text-xs font-black text-[#0F4C5C]">
                            خصم الخامات التلقائي (BOM)
                          </div>
                          <p className="text-[11px] text-slate-600 font-bold">
                            بيع 1 كوب لاتيه يخصم تلقائياً: 18g بن إسبريسو + 220ml حليب + 1 كوب ورقي.
                          </p>
                        </div>
                        <div className="rounded-xl bg-white border border-slate-200 p-3.5 space-y-1.5">
                          <div className="text-xs font-black text-emerald-700">
                            تنبيهات النواقص والصلاحية
                          </div>
                          <p className="text-[11px] text-slate-600 font-bold">
                            إشعار تلقائي عند وصول أي خامة للحد الأدنى للطلب أو اقتراب تاريخ الانتهاء.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === 'qr' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="rounded-xl bg-white border border-slate-200 p-4 flex items-center gap-3.5">
                        <div className="h-14 w-14 rounded-xl bg-teal-50 border border-teal-200 text-[#0F4C5C] flex items-center justify-center shrink-0">
                          <QrCode className="h-8 w-8" />
                        </div>
                        <div className="space-y-1">
                          <div className="text-xs font-black text-slate-900">
                            منيو الـ QR التفاعلي للطاولات
                          </div>
                          <p className="text-[11px] text-slate-600 font-bold leading-relaxed">
                            يمسح العميل الكود بموبايله لتصفح المنيو وإرسال طلبه للكاشير مع ظهور كلمة سر الـ Wi-Fi.
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl bg-white border border-slate-200 p-4 flex items-center gap-3.5">
                        <div className="h-14 w-14 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                          <Smartphone className="h-8 w-8" />
                        </div>
                        <div className="space-y-1">
                          <div className="text-xs font-black text-slate-900">
                            تقرير تقفيل الوردية على واتساب المالك
                          </div>
                          <p className="text-[11px] text-slate-600 font-bold leading-relaxed">
                            تقرير مفصل بالمبيعات الكاش والفيزا وإنستا باي والمصروفات وصافي الربح يصل للمالك يومياً.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === 'gym_general' && (
                    <div className="space-y-3">
                      <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 flex items-center justify-between gap-2">
                        <div className="text-xs font-black text-amber-950">
                          🔔 رادار الريسبشن: يوجد (2) مشتركين تنتهي باقتهم خلال 3 أيام!
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-black flex items-center gap-1 shrink-0">
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>تذكير واتساب ✓</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-slate-900">
                              كابتن أحمد طارق (GYM-101)
                            </span>
                            <span className="text-[10px] font-black text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                              🟡 متبقي يومان
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 font-bold">
                            بوابة الحضور الذكية + تجميد العضوية (Freeze) + كارت QR
                          </div>
                        </div>

                        <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-[#0F4C5C]">
                              البيع بالمتر والضمان + المكتبات
                            </span>
                            <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                              ضمان 12 شهر ✓
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 font-bold">
                            حاسبة المتر واللفة وخصم الفنيين + حاسبة تصوير الورق والتغليف
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Bottom Mockup Status Bar */}
                  <div className="mt-4 pt-3 border-t border-slate-200/80 flex items-center justify-between text-[11px] font-bold text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <Monitor className="h-3.5 w-3.5 text-[#0F4C5C]" />
                      <span>يعمل على أي شاشة لمس أو كمبيوتر أو تابلت أو موبايل</span>
                    </span>
                    <span className="flex items-center gap-1 text-emerald-700 font-black">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>مؤمن بالكامل</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
