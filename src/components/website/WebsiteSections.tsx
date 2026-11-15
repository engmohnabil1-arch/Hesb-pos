import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Boxes,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  Film,
  Layers,
  Lock,
  Maximize2,
  MessageCircle,
  Monitor,
  Pause,
  Play,
  Printer,
  Scale,
  ScanLine,
  ShieldCheck,
  Sliders,
  Smartphone,
  Store,
  Utensils,
  WifiOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { BusinessActivityMode } from '../../types';
import {
  arNum,
  FAQS,
  SECTORS,
  VIDEO_CHAPTERS,
  waLink,
  WEBSITE_IMAGES,
  type SectorCategoryKey,
  type TopNavDestination,
} from './websiteData';

/* -------------------------------------------------------------------------- */
/*                               1. HOME PAGE                                 */
/* -------------------------------------------------------------------------- */

export interface WebsiteHomePageProps {
  onNavigate: (dest: TopNavDestination) => void;
  onGoToSector: (sectorIndex: number) => void;
  onTrySector: (sectorId: BusinessActivityMode) => void;
}

export const WebsiteHomePage: React.FC<WebsiteHomePageProps> = ({
  onNavigate,
  onGoToSector,
  onTrySector,
}) => {
  const [heroTab, setHeroTab] = useState<'hardware' | 'pos_preview'>('hardware');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const markFailed = (k: string) =>
    setFailedImages((p) => (p[k] ? p : { ...p, [k]: true }));

  return (
    <div className="space-y-16 lg:space-y-24 pb-16">
      {/* ---------------- DARK OBSIDIAN COMMAND HERO ---------------- */}
      <section className="bg-[#050C0A] text-white border-b border-emerald-950/80">
        <div className="mx-auto max-w-[1180px] px-4 sm:px-5 lg:px-8 py-12 lg:py-16">
          <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-8 lg:gap-12 items-stretch">
            {/* Editorial Proposition Column */}
            <div className="flex flex-col justify-between space-y-7 py-1">
              <div className="space-y-4">
                <div className="text-[12.5px] font-bold text-[#F59E0B] tracking-wide">
                  هندسة نقاط بيع وإدارة مخازن · ويندوز وأندرويد أوفلاين ١٠٠٪
                </div>

                <h1
                  className="font-display font-black leading-[1.15] tracking-tight text-white"
                  style={{
                    fontSize: 'clamp(2.25rem, 4vw, 3.65rem)',
                    textWrap: 'balance',
                  }}
                >
                  كل شغلك محسوب —
                  <span className="block text-[#10B981] mt-1.5">
                    كاشير ومخازن محصّنة بدون إنترنت
                  </span>
                </h1>

                <p className="text-[15.5px] sm:text-[16.5px] leading-8 text-slate-300 max-w-[54ch]">
                  منظومة تجارية متكاملة مجهزة لـ <strong className="text-white">١٢ قطاعاً</strong>. تصدر الفاتورة الحرارية وتخصم الخامات والريسبي في جزء من الثانية بدون إنترنت، وتُسلم حصرياً لمتجرك بترخيص موقّع برقم عتاد جهازك دون اشتراكات شهرية إجبارية.
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('try')}
                    className="h-12 px-6 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#050C0A] font-extrabold text-[14px] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Play size={15} className="fill-current" />
                    <span>جرّب المحاكي التفاعلي الآن</span>
                    <ArrowLeft size={14} />
                  </button>

                  <a
                    href={waLink('مرحباً م. محمد نبيل، أود حجز استشارة وتجهيز منظومة حِسبة لنشاطي')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-12 px-5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white text-[13.5px] font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageCircle size={15} className="text-[#10B981]" />
                    <span>استشارة وتجهيز مباشر</span>
                  </a>
                </div>
              </div>

              <div className="pt-6 border-t border-white/10 grid grid-cols-3 gap-4 max-w-[540px]">
                <div>
                  <div className="text-[20px] sm:text-[23px] font-extrabold font-mono text-[#10B981] tabular-nums">
                    ١٢ قطاعاً
                  </div>
                  <div className="text-[11.5px] text-slate-400 font-medium mt-0.5">
                    دورات عمل متخصصة
                  </div>
                </div>
                <div>
                  <div className="text-[20px] sm:text-[23px] font-extrabold font-mono text-white tabular-nums">
                    ١٠٠٪ أوفلاين
                  </div>
                  <div className="text-[11.5px] text-slate-400 font-medium mt-0.5">
                    استقرار عند انقطاع النت
                  </div>
                </div>
                <div>
                  <div className="text-[20px] sm:text-[23px] font-extrabold font-mono text-[#F59E0B] tabular-nums">
                    ٠ ج.م / شهر
                  </div>
                  <div className="text-[11.5px] text-slate-400 font-medium mt-0.5">
                    ترخيص عتاد دائم
                  </div>
                </div>
              </div>
            </div>

            {/* Dominant Visual Cockpit Anchor */}
            <div className="bg-[#0B1714] rounded-2xl p-3 sm:p-4 border border-white/10 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 px-1 pb-3">
                <span className="text-[12px] font-bold text-slate-300">
                  معاينة بيئة التشغيل الفعلية
                </span>
                <div className="flex items-center gap-1 bg-black/40 p-1 rounded-lg border border-white/5">
                  <button
                    type="button"
                    onClick={() => setHeroTab('hardware')}
                    className={`px-3 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      heroTab === 'hardware'
                        ? 'bg-[#10B981] text-[#050C0A]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    محطة الكاشير والعتاد
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroTab('pos_preview')}
                    className={`px-3 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      heroTab === 'pos_preview'
                        ? 'bg-[#10B981] text-[#050C0A]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    شاشة البيع السريع
                  </button>
                </div>
              </div>

              {heroTab === 'hardware' ? (
                <div className="rounded-xl overflow-hidden bg-[#050C0A] border border-white/10 flex-1 flex flex-col justify-between">
                  <div className="relative flex-1 min-h-[280px] sm:min-h-[320px]">
                    {!failedImages['hero-pos'] ? (
                      <img
                        src={WEBSITE_IMAGES.posTerminalImg}
                        alt="نقطة بيع حِسبة المتكاملة على الكاونتر"
                        referrerPolicy="no-referrer"
                        onError={() => markFailed('hero-pos')}
                        className="w-full h-full object-cover"
                        width={900}
                        height={560}
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-3">
                        <Monitor size={42} className="text-[#10B981]" />
                        <div className="font-bold text-white">
                          محطة كاشير حِسبة المتكاملة
                        </div>
                        <div className="text-xs text-slate-300">
                          شاشة لمس · طابعة إيصالات حرارية · قارئ باركود
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="p-4 bg-[#071310] border-t border-white/10 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[13px] font-bold text-white">
                        ربط مباشر بالعتاد التجاري (ESC/POS + موازين + KDS)
                      </div>
                      <div className="text-[11.5px] text-slate-400 mt-0.5">
                        يعمل على شاشات الكاشير باللمس، اللابتوب، وتابلت الأندرويد
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('features')}
                      className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11.5px] font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
                    >
                      عرض الشاشات
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl overflow-hidden bg-[#071310] border border-white/10 p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between bg-[#064E3B] px-3 py-2 rounded-lg text-[12px] font-bold text-white">
                      <span>وردية الكاشير النشطة · مطعم وكافيه</span>
                      <span className="font-mono text-[#10B981]">وضع محلي أوفلاين</span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {[
                        { n: 'وجبة مشويات خاصة', p: '١٨٥ ج' },
                        { n: 'طاجن فخار باللحم', p: '١٤٥ ج' },
                        { n: 'عصير مانجو طازج', p: '٤٥ ج' },
                        { n: 'كنافة بالقشطة', p: '٦٥ ج' },
                        { n: 'إسبريسو دبل', p: '٤٠ ج' },
                        { n: 'سلطة طحينة ومقبلات', p: '٢٥ ج' },
                      ].map((it) => (
                        <div
                          key={it.n}
                          className="bg-[#0C1D18] border border-white/10 rounded-lg p-2.5 text-center"
                        >
                          <div className="text-[11px] font-bold text-slate-200 truncate">
                            {it.n}
                          </div>
                          <div className="text-[12px] font-bold text-[#10B981] font-mono tabular-nums mt-1">
                            {it.p}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-[#0C1D18] border border-white/10 rounded-lg p-3.5 space-y-2">
                    <div className="flex justify-between text-[12px] text-slate-300">
                      <span>بون #١٠٤٨ · صالة طاولة ٤</span>
                      <span className="font-mono font-bold text-white tabular-nums">٢٩٠ ج.م</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-white/10">
                      <span className="text-[11px] text-emerald-300">
                        متوافق مع ETA / ZATCA QR
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('try')}
                        className="px-3.5 py-1.5 rounded-lg bg-[#10B981] text-[#050C0A] text-[12px] font-extrabold cursor-pointer hover:bg-[#34D399] whitespace-nowrap"
                      >
                        افتح المحاكي التفاعلي
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- 3-STEP SECURE PRIVATE DELIVERY ---------------- */}
      <section className="mx-auto max-w-[1180px] px-4 sm:px-5 lg:px-8">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <div className="text-[12px] font-bold text-[#B45309]">
                بروتوكول التجهيز والحماية الفائقة
              </div>
              <h2 className="mt-1 text-[22px] sm:text-[26px] font-black text-slate-900">
                من الاستشارة إلى التشغيل الفعلي المحصّن في ٣ خطوات
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('try')}
              className="h-10 px-5 rounded-lg bg-[#050C0A] hover:bg-[#064E3B] text-white text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer self-start sm:self-end whitespace-nowrap shrink-0 transition-colors"
            >
              جرّب المحاكي واحجز نسختك
              <ArrowLeft size={14} />
            </button>
          </div>

          <div className="mt-6 grid md:grid-cols-3 gap-6">
            {[
              {
                num: '٠١',
                title: 'استشارة مجانية وتحديد القطاع',
                desc: 'جرّب المحاكي وتواصل مع م. محمد نبيل لتحديد قطاع نشاطك من بين ١٢ قطاعاً وشاشات التشغيل المطلوبة (كاشير فقط أو إدارة أو مطبخ KDS).',
              },
              {
                num: '٠٢',
                title: 'تجهيز النسخة وربط العتاد في متجرك',
                desc: 'نُعد حزمة التشغيل المقفولة على نشاطك ونربط طابعات الإيصالات الحرارية (80mm/58mm)، موازين الباركود، وأدراج النقدية بدقة.',
              },
              {
                num: '٠٣',
                title: 'تسليم مرخص مشفر ودعم مباشر',
                desc: 'يُصدر ترخيصك الرقمي الفريد (Ed25519 Verify-Only) لعتاد متجرك من خزنة المطور الخاصة ليعمل أوفلاين ١٠٠٪ بحماية تامة مدى الحياة.',
              },
            ].map((step) => (
              <div key={step.num} className="space-y-2">
                <div className="font-mono text-[22px] font-extrabold text-[#B45309] tabular-nums">
                  {step.num}
                </div>
                <h3 className="text-[16px] font-extrabold text-slate-900">
                  {step.title}
                </h3>
                <p className="text-[13.5px] leading-7 text-slate-600">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- ASYMMETRIC CAPABILITIES BENTO ---------------- */}
      <section className="mx-auto max-w-[1180px] px-4 sm:px-5 lg:px-8">
        <div className="mb-6">
          <div className="text-[12px] font-bold text-[#065F46]">
            معمارية مؤسسية تمنع الهدر والتسريب المالي
          </div>
          <h2 className="mt-1.5 text-[24px] sm:text-[30px] font-black text-slate-900">
            ليست شاشة كاشير عامة — بل أدوات هندسية لحماية رأس مالك
          </h2>
        </div>

        <div className="grid lg:grid-cols-3 gap-5 items-stretch">
          {/* Wide bento card */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl overflow-hidden grid sm:grid-cols-[1.05fr_0.95fr] items-stretch">
            <div className="p-6 sm:p-7 flex flex-col justify-between space-y-4">
              <div>
                <div className="text-[11.5px] font-bold text-[#B45309]">
                  تخصص قطاعي عميق · ١٢ نظاماً في نواة واحدة
                </div>
                <h3 className="mt-2 text-[20px] sm:text-[22px] font-extrabold text-slate-900 leading-snug">
                  تفاصيل السوق المصري والعربي مبرمجة في صلب النظام
                </h3>
                <p className="mt-2.5 text-[13.5px] leading-7 text-slate-600">
                  بدءاً من خصم وزن العلبة الفارغة (Tare) في الحلواني وتحويل صواني الكسر، إلى معمل العطور بالجرام وحفظ بصمة العميل، إلى مصفوفة المقاسات والألوان في الملابس، وبوابات الجيم الأوتوماتيكية.
                </p>
              </div>
              <div className="space-y-2 pt-2 border-t border-slate-200 text-[13px] font-semibold text-slate-800">
                <div className="flex items-center gap-2">
                  <Check size={14} className="text-[#065F46] shrink-0" />
                  <span>فصل تام بين شاشة الكاشير المقفولة ولوحة المالك والتقارير</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check size={14} className="text-[#065F46] shrink-0" />
                  <span>تقفيل وردية أعمى يكشف أي عجز أو زيادة في درج النقدية فوراً</span>
                </div>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onNavigate('sectors')}
                  className="text-[13px] font-extrabold text-[#065F46] hover:underline underline-offset-4 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  استعراض مواصفات الـ ١٢ قطاعاً
                  <ArrowLeft size={14} />
                </button>
              </div>
            </div>

            <div className="bg-[#050C0A] min-h-[240px]">
              {!failedImages['bento-main'] ? (
                <img
                  src={WEBSITE_IMAGES.restaurantImg}
                  alt="تشغيل فعلي لمنظومة حِسبة في المطاعم والتجزئة"
                  referrerPolicy="no-referrer"
                  onError={() => markFailed('bento-main')}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-6 text-[#10B981]">
                  <Utensils size={40} />
                </div>
              )}
            </div>
          </div>

          {/* Security Authority Card */}
          <div className="bg-[#050C0A] text-white border border-emerald-950 rounded-2xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
            <div>
              <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-[#10B981] mb-4">
                <Lock size={22} />
              </div>
              <h3 className="text-[19px] font-extrabold leading-snug text-white">
                تشفير Ed25519 وحظر تام لأدوات التفعيل العامة
              </h3>
              <p className="mt-2.5 text-[13.5px] leading-7 text-slate-300">
                تم عزل خزنة الإصدار والتوقيع الرقمي بالكامل خارج نسخة العميل والموقع العام، لمنع أي عبث أو نسخ غير مرخص مع ضمان ملكية كاملة لبياناتك المحلية.
              </p>
            </div>
            <div className="pt-4 border-t border-white/15 space-y-2 text-[12.5px] font-semibold text-emerald-300">
              <div className="flex items-center gap-2">
                <WifiOff size={14} />
                <span>عمل مستقر ١٠٠٪ حتى مع انقطاع الشبكة</span>
              </div>
              <div className="flex items-center gap-2">
                <Printer size={14} />
                <span>جسر طباعة حرارية مباشر لـ 58mm و 80mm</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- 12 SECTORS QUICK CATALOG ---------------- */}
      <section className="mx-auto max-w-[1180px] px-4 sm:px-5 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <div className="text-[12px] font-bold text-[#065F46]">
              اختر نشاطك واستعرض أدواته
            </div>
            <h2 className="mt-1 text-[24px] sm:text-[28px] font-black text-slate-900">
              القطاعات الـ ١٢ المجهزة هندسياً في حِسبة
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('sectors')}
            className="text-[13px] font-bold text-[#065F46] hover:underline underline-offset-4 inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-end whitespace-nowrap"
          >
            تصفح المواصفات الكاملة للقطاعات
            <ArrowLeft size={13} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {SECTORS.map((sec, idx) => {
            const Icon = sec.icon;
            return (
              <div
                key={sec.id}
                className="bg-white border border-slate-200 hover:border-[#10B981] rounded-xl p-4.5 transition-colors flex flex-col justify-between gap-3.5"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#050C0A] text-[#10B981] flex items-center justify-center shrink-0">
                    <Icon size={19} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono font-bold text-[#B45309] tabular-nums">
                      {sec.code} · {sec.categoryLabel}
                    </div>
                    <h3 className="text-[14.5px] font-extrabold text-slate-900 leading-snug mt-0.5">
                      {sec.name}
                    </h3>
                    <p className="text-[12px] text-slate-600 mt-1 line-clamp-2 leading-5">
                      {sec.tagline}
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[12px] font-bold">
                  <button
                    type="button"
                    onClick={() => onGoToSector(idx)}
                    className="text-slate-700 hover:text-[#065F46] cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Eye size={13} />
                    معاينة التفاصيل
                  </button>
                  <button
                    type="button"
                    onClick={() => onTrySector(sec.id)}
                    className="text-[#065F46] hover:underline underline-offset-4 cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Play size={12} />
                    تجربة المحاكي
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------------- CONVERSION STRIP ---------------- */}
      <section className="mx-auto max-w-[1180px] px-4 sm:px-5 lg:px-8">
        <div className="bg-[#050C0A] text-white border border-emerald-950 rounded-2xl p-6 sm:p-9 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="text-[22px] sm:text-[26px] font-black text-white">
              جاهز لتأمين حسابات متجرك وتجهيز نسختك الخاصة؟
            </h2>
            <p className="text-[14px] text-slate-300">
              جرّب شاشة الكاشير الآن من المتصفح، أو احجز استشارة هندسية مباشرة لتوريد وتفعيل النظام في فرعك.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('try')}
              className="h-11 px-5 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#050C0A] text-[13px] font-extrabold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Play size={14} className="fill-current" />
              تجربة المحاكي التفاعلي
            </button>
            <a
              href={waLink('مرحباً م. محمد نبيل، أود طلب تجهيز وتفعيل منظومة حِسبة لنشاطي')}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 px-5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[13px] font-bold inline-flex items-center gap-2 whitespace-nowrap"
            >
              <MessageCircle size={15} className="text-[#10B981]" />
              تواصل واتساب مباشر
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                             2. SECTORS PAGE                                */
/* -------------------------------------------------------------------------- */

export interface WebsiteSectorsPageProps {
  activeSectorIndex: number;
  onSelectSectorIndex: (idx: number) => void;
  onTrySector: (sectorId: BusinessActivityMode) => void;
}

export const WebsiteSectorsPage: React.FC<WebsiteSectorsPageProps> = ({
  activeSectorIndex,
  onSelectSectorIndex,
  onTrySector,
}) => {
  const [category, setCategory] = useState<SectorCategoryKey>('all');
  const [imgErr, setImgErr] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    if (category === 'all') return SECTORS;
    return SECTORS.filter((s) => s.category === category);
  }, [category]);

  const activeItem = SECTORS[activeSectorIndex] || SECTORS[0];

  return (
    <div className="mx-auto max-w-[1180px] px-4 sm:px-5 lg:px-8 py-8 lg:py-12 space-y-10">
      <div className="pb-6 border-b border-slate-200 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-[12px] font-bold text-[#065F46] inline-flex items-center gap-1.5">
            <Layers size={14} />
            التهيئة القطاعية الجاهزة · ١٢ نشاطاً تجارياً
          </div>
          <h1 className="mt-2 text-[28px] sm:text-[36px] font-black text-slate-900 leading-tight">
            أنظمة كاشير وإدارة مفصلة لطبيعة شغلك
          </h1>
          <p className="mt-2.5 text-[14.5px] leading-7 text-slate-600 max-w-[74ch]">
            كل قطاع يضم أدواته المتخصصة، ووحدات قياسه، ودورة عمله الكاملة. اختر نشاطك لاستعراض تفاصيله أو فتح محاكي البيع الخاص به.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onTrySector(activeItem.id)}
          className="h-11 px-5 rounded-xl bg-[#050C0A] hover:bg-[#064E3B] text-white text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer shrink-0 self-start md:self-end whitespace-nowrap"
        >
          <Play size={14} className="text-[#10B981] fill-current" />
          جرّب محاكي «{activeItem.name}»
        </button>
      </div>

      {/* Category & Sector Filter Bars */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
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
              onClick={() => setCategory(cat.key)}
              className={`px-3.5 py-2 rounded-lg text-[12.5px] font-bold border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                category === cat.key
                  ? 'bg-[#050C0A] text-white border-[#050C0A]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#10B981]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {filtered.map((sector) => {
            const idx = SECTORS.findIndex((s) => s.id === sector.id);
            const isSel = activeSectorIndex === idx;
            const Icon = sector.icon;
            return (
              <button
                key={sector.id}
                type="button"
                onClick={() => onSelectSectorIndex(idx)}
                className={`px-3.5 py-2 rounded-lg border text-[12.5px] font-bold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  isSel
                    ? 'bg-[#065F46] text-white border-[#065F46]'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#10B981]'
                }`}
              >
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isSel ? 'text-emerald-200' : 'text-slate-400'
                  }`}
                >
                  {sector.code}
                </span>
                <Icon
                  size={14}
                  className={isSel ? 'text-white' : 'text-[#065F46]'}
                />
                <span>{sector.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Sector Cockpit */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-6 sm:p-8 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#050C0A] text-[#10B981] flex items-center justify-center shrink-0">
              <activeItem.icon size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2 text-[12px] font-bold">
                <span className="text-[#B45309] font-mono tabular-nums">
                  القطاع {activeItem.code} ({activeItem.shortCode})
                </span>
                <span className="text-slate-300">·</span>
                <span className="text-[#065F46]">{activeItem.categoryLabel}</span>
              </div>
              <h2 className="mt-1 text-[22px] sm:text-[26px] font-black text-slate-900">
                {activeItem.name}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onTrySector(activeItem.id)}
              className="h-10 px-5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#050C0A] text-[12.5px] font-extrabold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Play size={13} className="fill-current" />
              تجربة محاكي هذا القطاع
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 grid lg:grid-cols-[1.05fr_0.95fr] gap-8 items-start">
          <div className="space-y-5">
            <div>
              <div className="text-[12px] font-bold text-slate-500 mb-1">
                وصف المنظومة ودورها في هذا النشاط
              </div>
              <p className="text-[14.5px] leading-7 text-slate-700 font-medium">
                {activeItem.summary}
              </p>
            </div>

            <div className="bg-[#F4F7F6] border border-slate-200 rounded-xl p-4">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#065F46] mb-2">
                <CheckCircle2 size={15} />
                دورة العمل المعتمدة من الاستلام حتى الحساب
              </div>
              <div className="text-[13px] leading-6 text-slate-900 font-semibold">
                {activeItem.workflow}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {activeItem.tools.map((tool) => (
                <div
                  key={tool.title}
                  className="bg-[#F9FBFA] border border-slate-200 rounded-xl p-3.5"
                >
                  <div className="flex items-start gap-2">
                    <Check size={14} className="text-[#065F46] shrink-0 mt-1" />
                    <div>
                      <div className="text-[13px] font-bold text-slate-900">
                        {tool.title}
                      </div>
                      <div className="text-[12px] text-slate-600 mt-1 leading-5">
                        {tool.desc}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-5">
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-[#050C0A] h-[250px] sm:h-[290px]">
              {!imgErr[activeItem.id] ? (
                <img
                  src={activeItem.showcaseImage}
                  alt={`تجهيز منظومة حِسبة لقطاع ${activeItem.name}`}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setImgErr((p) => ({ ...p, [activeItem.id]: true }))
                  }
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-[#10B981] gap-2">
                  <activeItem.icon size={36} />
                  <span className="text-sm font-bold text-white">
                    {activeItem.name}
                  </span>
                </div>
              )}
            </div>

            <div>
              <div className="text-[12px] font-bold text-slate-500 mb-2">
                العتاد والأجهزة المتوافقة
              </div>
              <div className="flex flex-wrap gap-2">
                {activeItem.hardware.map((hw) => (
                  <span
                    key={hw}
                    className="px-3 py-1.5 rounded-lg bg-[#F4F7F6] border border-slate-200 text-[12px] font-semibold text-slate-700 inline-flex items-center gap-1.5"
                  >
                    <Printer size={12} className="text-[#065F46]" />
                    {hw}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="text-[12.5px] font-semibold text-slate-600">
                الامتثال الضريبي: {activeItem.pricingRules}
              </div>
              <a
                href={waLink(`مرحباً م. محمد نبيل، أود طلب تجهيز منظومة حِسبة لقطاع «${activeItem.name}»`)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[12.5px] font-extrabold text-[#065F46] hover:underline underline-offset-4 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <MessageCircle size={13} />
                اطلب تجهيز هذا القطاع
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Full Grid */}
      <div>
        <h3 className="text-[20px] font-black text-slate-900 mb-4">
          جميع القطاعات الـ ١٢ ({arNum(filtered.length)} نشاط)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((sector) => {
            const fullIdx = SECTORS.findIndex((s) => s.id === sector.id);
            const isCurr = activeSectorIndex === fullIdx;
            const Icon = sector.icon;
            return (
              <div
                key={sector.id}
                className={`bg-white border rounded-xl p-5 flex flex-col justify-between transition-colors ${
                  isCurr
                    ? 'border-[#065F46] ring-1 ring-[#065F46]/20'
                    : 'border-slate-200 hover:border-[#10B981]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[11.5px] font-bold mb-2.5">
                    <span className="font-mono text-[#B45309] tabular-nums">
                      #{sector.code} ({sector.shortCode})
                    </span>
                    <span className="text-[#065F46]">{sector.categoryLabel}</span>
                  </div>
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-lg bg-[#050C0A] text-[#10B981] flex items-center justify-center shrink-0">
                      <Icon size={19} />
                    </div>
                    <h4 className="text-[15.5px] font-extrabold text-slate-900">
                      {sector.name}
                    </h4>
                  </div>
                  <p className="text-[12.5px] text-slate-600 leading-6 mb-3">
                    {sector.tagline}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectSectorIndex(fullIdx)}
                    className={`h-8 px-3 rounded-lg text-[12px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                      isCurr
                        ? 'bg-[#050C0A] text-white'
                        : 'bg-[#F4F7F6] border border-slate-200 text-slate-700 hover:border-[#065F46]'
                    }`}
                  >
                    {isCurr ? 'معروض بالأعلى' : 'عرض التفاصيل'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onTrySector(sector.id)}
                    className="text-[12px] font-extrabold text-[#065F46] hover:underline underline-offset-4 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Play size={12} />
                    المحاكي
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                     3. FEATURES, GALLERY & VIDEO PAGE                      */
/* -------------------------------------------------------------------------- */

export interface WebsiteFeaturesPageProps {
  onNavigate: (dest: TopNavDestination) => void;
  initialFocus?: 'all' | 'video' | 'gallery';
}

export const WebsiteFeaturesPage: React.FC<WebsiteFeaturesPageProps> = ({
  onNavigate,
  initialFocus = 'all',
}) => {
  const [galleryTab, setGalleryTab] = useState<
    'cashier' | 'reports' | 'inventory' | 'kitchen' | 'einvoice'
  >('cashier');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const markFailed = (k: string) =>
    setFailedImages((p) => (p[k] ? p : { ...p, [k]: true }));

  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [curTime, setCurTime] = useState(0);
  const [activeChapter, setActiveChapter] = useState(0);

  const togglePlay = useCallback(() => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  }, []);

  const toggleMute = useCallback(() => {
    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setIsMuted(videoRef.current.muted);
  }, []);

  const onTimeUpdate = useCallback(() => {
    if (!videoRef.current) return;
    const c = videoRef.current.currentTime;
    const d = videoRef.current.duration || 30;
    setCurTime(c);
    setProgress((c / d) * 100);
    for (let i = VIDEO_CHAPTERS.length - 1; i >= 0; i--) {
      if (c >= VIDEO_CHAPTERS[i].time) {
        setActiveChapter(i);
        break;
      }
    }
  }, []);

  const jumpChapter = useCallback((t: number, idx: number) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = t;
    videoRef.current.play().catch(() => {});
    setIsPlaying(true);
    setActiveChapter(idx);
  }, []);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  const GALLERY_SCREENS = {
    cashier: {
      img: WEBSITE_IMAGES.posTerminalImg,
      title: 'إصدار الفاتورة وإنهاء المعاملة في أقل من ٣ ثوانٍ',
      badge: 'واجهة الكاشير المباشرة',
      desc: 'واجهة مستخدم صُممت بعناية لتقليل عدد اللمسات والنقرات، تدعم طابعات 80mm و 58mm وقوارئ الباركود ودرج النقدية الأوتوماتيكي.',
      points: [
        'شبكة أصناف ذكية مجهزة بالصور والألوان المميزة للمجموعات',
        'تعليق الفواتير وتجزئة الدفع وإلغاء الأصناف بصلاحية المدير فقط',
        'استقرار تام أوفلاين لا يتأثر إطلاقاً بضعف أو انقطاع الإنترنت',
      ],
    },
    reports: {
      img: WEBSITE_IMAGES.ownerCloudImg,
      title: 'معرفة فورية بربح كل صنف، وكل وردية، وحركة الخزينة',
      badge: 'تقارير الأرباح التنفيذية',
      desc: 'لوحة تحكم إدارية تمنح صاحب العمل رؤية كاملة على التدفقات النقدية وصافي الأرباح الحقيقي بعد خصم تكلفة البضاعة والمصروفات.',
      points: [
        'تقفيل وردية أعمى (Blind Z-Report) لكشف أي عجز أو زيادة بدقة',
        'رسم بياني لتحليل ساعات الذروة والأصناف الأكثر ربحية',
        'تصدير فوري لكافة التقارير بصيغ PDF و Excel بضغطة زر',
      ],
    },
    inventory: {
      img: WEBSITE_IMAGES.supermarketImg,
      title: 'جرد لحظي وتتبع دقيق للمشتريات والموردين والصلاحية',
      badge: 'المخازن والباركود',
      desc: 'منظومة مخزنية محكمة تدعم وحدات القياس المتدرجة (كرتونة / علبة / قطعة / جرام)، وتتبع تواريخ الصلاحية وموازين الباركود EAN-13.',
      points: [
        'تنبيهات استباقية عند اقتراب نفاذ الصنف أو انتهاء الصلاحية',
        'دعم موازين الباركود وقراءة الوزن والسعر المشفر تلقائياً',
        'إدارة فواتير المشتريات وحسابات الموردين والتحويل بين المخازن',
      ],
    },
    kitchen: {
      img: WEBSITE_IMAGES.restaurantImg,
      title: 'توجيه الطلبات لخطوط الطهي وتنبيهات التأخير الفورية',
      badge: 'شاشات المطبخ KDS',
      desc: 'شاشة مخصصة للمطبخ ومناطق التحضير تلغي فوضى البونات الورقية، مع مؤقت زمني ملون لكل تذكرة وفصل للأقسام.',
      points: [
        'فرز تلقائي للطلبات على شاشات الشواية والباريستا والمقبلات',
        'مؤقت زمني يتحول للأصفر ثم الأحمر عند تجاوز زمن التحضير',
        'دعم كامل لملاحظات العملاء والتسوية والإضافات',
      ],
    },
    einvoice: {
      img: '/assets/aistudio/Screenshot_20261024-121050_f4755680.png',
      title: 'فواتير رقمية معتمدة ضريبياً وتطبيق موبايل للمالك',
      badge: 'الفوترة الإلكترونية QR',
      desc: 'توليد تلقائي لرمز QR المشفر (TLV) المتوافق مع مصلحة الضرائب المصرية ETA و ZATCA، مع نسخة أندرويد كاملة للمتابعة.',
      points: [
        'ختم QR رسمي على كل إيصال حراري لا يمكن تعديله أو تكراره',
        'واجهة متجاوبة تعمل بسلاسة على هواتف وتابلت الأندرويد',
        'مزامنة اختيارية للنسخ الاحتياطي وتقارير الفروع',
      ],
    },
  };

  const activeScreen = GALLERY_SCREENS[galleryTab];

  return (
    <div className="mx-auto max-w-[1180px] px-4 sm:px-5 lg:px-8 py-8 lg:py-12 space-y-14">
      <div className="pb-6 border-b border-slate-200 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-[12px] font-bold text-[#065F46]">
            استعراض النظام من الداخل · صور وعتاد وفيديو تشغيلي
          </div>
          <h1 className="mt-2 text-[28px] sm:text-[36px] font-black text-slate-900 leading-tight">
            شاشات حِسبة الحقيقية ودعم العتاد والطباعة
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('try')}
          className="h-10 px-5 rounded-xl bg-[#050C0A] hover:bg-[#064E3B] text-white text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer self-start md:self-end whitespace-nowrap"
        >
          <Play size={14} className="text-[#10B981] fill-current" />
          جرّب المحاكي التفاعلي الآن
        </button>
      </div>

      {/* Screen Gallery */}
      {initialFocus !== 'video' && (
        <section className="space-y-6">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {[
              { id: 'cashier' as const, label: 'شاشة الكاشير السريعة', icon: Monitor },
              { id: 'reports' as const, label: 'تقارير الأرباح والإدارة', icon: BarChart3 },
              { id: 'inventory' as const, label: 'المخازن والباركود', icon: Boxes },
              { id: 'kitchen' as const, label: 'شاشات المطبخ KDS', icon: Utensils },
              { id: 'einvoice' as const, label: 'الفاتورة الإلكترونية والموبايل', icon: Smartphone },
            ].map((tab) => {
              const active = galleryTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGalleryTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-bold border transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#050C0A] text-white border-[#050C0A]'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-[#10B981]'
                  }`}
                >
                  <tab.icon size={15} className={active ? 'text-[#10B981]' : ''} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 lg:p-8 grid lg:grid-cols-[1.1fr_0.9fr] gap-8 items-center">
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-[#050C0A] h-[320px] sm:h-[380px] flex items-center justify-center">
              {!failedImages[galleryTab] ? (
                <img
                  src={activeScreen.img}
                  alt={activeScreen.title}
                  referrerPolicy="no-referrer"
                  onError={() => markFailed(galleryTab)}
                  className={
                    galleryTab === 'einvoice'
                      ? 'max-h-[360px] w-auto object-contain p-3'
                      : 'w-full h-full object-cover'
                  }
                  loading="lazy"
                />
              ) : (
                <div className="text-center text-slate-300 p-6">
                  <Monitor size={36} className="text-[#10B981] mx-auto mb-2" />
                  <div className="font-bold text-white">{activeScreen.badge}</div>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="text-[12px] font-bold text-[#B45309]">
                {activeScreen.badge}
              </div>
              <h2 className="text-[22px] sm:text-[26px] font-black text-slate-900 leading-snug">
                {activeScreen.title}
              </h2>
              <p className="text-[14px] leading-7 text-slate-600">
                {activeScreen.desc}
              </p>
              <div className="space-y-2.5 pt-2">
                {activeScreen.points.map((pt) => (
                  <div
                    key={pt}
                    className="flex items-start gap-2.5 text-[13px] font-semibold text-slate-800"
                  >
                    <Check size={15} className="text-[#065F46] shrink-0 mt-1" />
                    <span>{pt}</span>
                  </div>
                ))}
              </div>
              <div className="pt-3 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('try')}
                  className="h-10 px-5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#050C0A] text-[12.5px] font-extrabold inline-flex items-center gap-2 cursor-pointer"
                >
                  جرّب هذه الواجهة في المحاكي
                  <ArrowLeft size={13} />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Supported Hardware */}
      {initialFocus === 'all' && (
        <section className="space-y-5">
          <h2 className="text-[22px] font-black text-slate-900">
            توافق مباشر مع أشهر أجهزة الكاشير والطابعات والموازين
          </h2>
          <div className="grid md:grid-cols-3 gap-5">
            {[
              {
                key: 'hw-printer',
                img: WEBSITE_IMAGES.printerImg,
                icon: Printer,
                title: 'طابعات الإيصالات الحرارية (80mm / 58mm)',
                desc: 'ربط مباشر عبر USB، الشبكة المحلية LAN (ESC/POS)، والبلوتوث عبر جسر الطباعة المدمج.',
              },
              {
                key: 'hw-scanner',
                img: WEBSITE_IMAGES.scannerImg,
                icon: ScanLine,
                title: 'قوارئ الباركود والملصقات (1D / 2D)',
                desc: 'مسح فوري على الكاشير وفي شاشة الجرد مع دعم كامل لطابعات تيكت الباركود.',
              },
              {
                key: 'hw-scale',
                img: WEBSITE_IMAGES.scaleImg,
                icon: Scale,
                title: 'موازين الباركود وأدراج النقدية',
                desc: 'فك شفرة باركود الأوزان EAN-13 تلقائياً وفتح درج النقدية مع طباعة كل بون.',
              },
            ].map((hw) => (
              <div
                key={hw.key}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
              >
                <div className="h-44 bg-[#050C0A]">
                  {!failedImages[hw.key] ? (
                    <img
                      src={hw.img}
                      alt={hw.title}
                      referrerPolicy="no-referrer"
                      onError={() => markFailed(hw.key)}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#10B981]">
                      <hw.icon size={32} />
                    </div>
                  )}
                </div>
                <div className="p-5">
                  <div className="flex items-center gap-2 text-[#065F46] font-extrabold text-[15px]">
                    <hw.icon size={17} />
                    <span>{hw.title}</span>
                  </div>
                  <p className="mt-2 text-[13px] text-slate-600 leading-6">
                    {hw.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Interactive Video Player */}
      {initialFocus !== 'gallery' && (
        <section id="video" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-[12px] font-bold text-[#065F46] inline-flex items-center gap-1.5">
                <Film size={14} />
                جولة فيديو عملية داخل البرنامج
              </div>
              <h2 className="mt-1 text-[24px] font-black text-slate-900">
                شاهد حِسبة تعمل في بيئة التشغيل الفعلية
              </h2>
            </div>
            <a
              href={waLink('مرحباً م. محمد نبيل، شاهدت جولة الفيديو وأود طلب تجهيز منظومة حِسبة لنشاطي')}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-4 rounded-lg bg-[#050C0A] hover:bg-[#064E3B] text-white text-[12px] font-bold inline-flex items-center gap-1.5"
            >
              <MessageCircle size={13} className="text-[#10B981]" />
              احجز عرضاً مباشراً لنشاطك
            </a>
          </div>

          <div className="bg-[#050C0A] rounded-2xl border border-emerald-950 p-4 sm:p-6 text-white grid lg:grid-cols-[1.2fr_0.8fr] gap-6 items-start">
            <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-white/10 group">
              <video
                ref={videoRef}
                src="/hesba-promo.mp4"
                poster={WEBSITE_IMAGES.posTerminalImg}
                playsInline
                onTimeUpdate={onTimeUpdate}
                onEnded={() => setIsPlaying(false)}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                className="w-full h-full object-cover"
              />
              {!isPlaying && (
                <button
                  type="button"
                  onClick={togglePlay}
                  className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-2 cursor-pointer"
                  aria-label="تشغيل الفيديو"
                >
                  <div className="w-16 h-16 rounded-full bg-[#10B981] text-[#050C0A] flex items-center justify-center">
                    <Play size={26} className="fill-current" />
                  </div>
                  <span className="text-[12.5px] font-bold">
                    تشغيل جولة حِسبة
                  </span>
                </button>
              )}
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 to-transparent p-3 flex items-center justify-between gap-3 text-[11px]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="w-8 h-8 rounded bg-white/20 flex items-center justify-center cursor-pointer"
                  >
                    {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                  </button>
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="w-8 h-8 rounded bg-white/20 flex items-center justify-center cursor-pointer"
                  >
                    {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  </button>
                  <span className="font-mono tabular-nums">
                    {arNum(formatTime(curTime))} / ٠٠:٣٠
                  </span>
                </div>
                <div className="flex-1 h-1.5 bg-white/25 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#10B981]"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    videoRef.current?.requestFullscreen?.().catch(() => {})
                  }
                  className="w-8 h-8 rounded bg-white/20 flex items-center justify-center cursor-pointer"
                  title="ملء الشاشة"
                >
                  <Maximize2 size={13} />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[12.5px] font-bold text-[#10B981] pb-2 border-b border-white/10">
                فصول الجولة السريعة (انقر للانتقال):
              </div>
              {VIDEO_CHAPTERS.map((ch, idx) => (
                <button
                  key={ch.code}
                  type="button"
                  onClick={() => jumpChapter(ch.time, idx)}
                  className={`w-full text-right p-2.5 rounded-lg border text-[12px] flex items-start gap-2.5 cursor-pointer transition-colors ${
                    activeChapter === idx
                      ? 'bg-[#064E3B] border-[#10B981] text-white'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <span className="font-mono font-bold text-[#10B981] tabular-nums shrink-0">
                    {ch.code}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      {ch.title}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {ch.desc}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                  4. PRICING, STORY, CALCULATOR & FAQ PAGE                  */
/* -------------------------------------------------------------------------- */

export interface WebsitePricingPageProps {
  onNavigate: (dest: TopNavDestination) => void;
  initialFocus?: 'all' | 'story' | 'faq';
}

export const WebsitePricingPage: React.FC<WebsitePricingPageProps> = ({
  onNavigate,
  initialFocus = 'all',
}) => {
  const [calcSector, setCalcSector] = useState<string>('restaurant_cafe');
  const [calcDevices, setCalcDevices] = useState(2);
  const [calcHardware, setCalcHardware] = useState<string[]>([
    'printer',
    'cash_drawer',
  ]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [storyImgFail, setStoryImgFail] = useState(false);

  const sectorLabel =
    calcSector === 'restaurant_cafe'
      ? 'مطاعم وكافيهات'
      : calcSector === 'supermarket'
        ? 'سوبرماركت وبقالة'
        : calcSector === 'clothing'
          ? 'ملابس وأحذية'
          : calcSector === 'roastery_spices'
            ? 'محامص وعطارة'
            : calcSector === 'pastry_bakery'
              ? 'حلواني ومخابز'
              : 'تجارة ومخازن';

  return (
    <div className="mx-auto max-w-[1180px] px-4 sm:px-5 lg:px-8 py-8 lg:py-12 space-y-14">
      <div className="pb-6 border-b border-slate-200 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-[12px] font-bold text-[#065F46]">
            خطط الترخيص الدائم · دراسة التجهيز · الأسئلة الشائعة
          </div>
          <h1 className="mt-2 text-[28px] sm:text-[36px] font-black text-slate-900 leading-tight">
            {initialFocus === 'story'
              ? 'رؤية منظومة حِسبة والهندسة المعمارية'
              : initialFocus === 'faq'
                ? 'الأسئلة الشائعة ودليل الأمان والتشغيل'
                : 'ترخيص دائم مدى الحياة — بدون اشتراك شهري إجباري'}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('try')}
          className="h-10 px-5 rounded-xl bg-[#050C0A] hover:bg-[#064E3B] text-white text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer self-start md:self-end whitespace-nowrap"
        >
          <Play size={14} className="text-[#10B981] fill-current" />
          جرّب المحاكي أولاً
        </button>
      </div>

      {/* License Tiers & Spec Calculator */}
      {initialFocus === 'all' && (
        <>
          <section className="grid md:grid-cols-3 gap-5">
            {[
              {
                name: 'الكاشير الأساسي المستقل',
                tag: 'للمتاجر ومنافذ البيع الفردية',
                popular: false,
                quoteText: 'ترخيص دائم لجهاز واحد حسب القطاع',
                features: [
                  'شاشة كاشير سريعة تعمل محلياً 100% أوفلاين',
                  'دعم طابعات الإيصالات الحرارية ودرج النقدية والباركود',
                  'إدارة المخزون وتنبيهات النواقص وتواريخ الصلاحية',
                  'تقفيل وردية أعمى وتقرير أرباح ومبيعات يومي',
                  'فاتورة إلكترونية معتمدة مشفرة بختم QR',
                ],
              },
              {
                name: 'المحترف المتكامل',
                tag: 'الأكثر طلباً للمطاعم والكافيهات والتجزئة',
                popular: true,
                quoteText: 'مقايسة مخصصة حسب النشاط والعتاد',
                features: [
                  'كافة مزايا الأساسية + لوحة المالك وتقارير التكاليف',
                  'شاشات المطبخ الذكية KDS ومنيو QR للطاولات',
                  'معادلات الريسبي BOM وخصم الخامات لحظياً',
                  'الربط المباشر مع موازين الباركود الإلكترونية',
                  'إدارة صلاحيات متعددة وسجل تدقيق يمنع التلاعب',
                ],
              },
              {
                name: 'الفروع وسلاسل المؤسسات',
                tag: 'لسلاسل المحلات والمطاعم والمستودعات',
                popular: false,
                quoteText: 'تسعير مخصص حسب عدد الفروع',
                features: [
                  'مزامنة آلية آمنة بين الفروع والمستودع المركزي',
                  'صلاحيات هرمية (مدير فرع / مدير عام / محاسب)',
                  'تقارير مجمعة للأداء المالي والربحي عبر الفروع',
                  'أذون التحويل والصرف والاستلام بين المخازن',
                  'تخصيص هندسي مباشر بإشراف م. محمد نبيل',
                ],
              },
            ].map((pkg) => (
              <div
                key={pkg.name}
                className={`rounded-2xl p-6 flex flex-col border ${
                  pkg.popular
                    ? 'bg-[#050C0A] text-white border-[#10B981]'
                    : 'bg-white text-slate-900 border-slate-200'
                }`}
              >
                <div
                  className={`text-[11.5px] font-bold ${
                    pkg.popular ? 'text-[#F59E0B]' : 'text-[#B45309]'
                  }`}
                >
                  {pkg.popular ? 'الخيار الأكثر طلباً' : 'ترخيص جهاز دائم'}
                </div>
                <h2
                  className={`mt-1.5 text-[20px] font-black ${
                    pkg.popular ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {pkg.name}
                </h2>
                <p
                  className={`text-[12.5px] mt-1 ${
                    pkg.popular ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  {pkg.tag}
                </p>

                <div
                  className={`mt-4 p-3.5 rounded-xl border ${
                    pkg.popular
                      ? 'bg-[#0B1714] border-white/10'
                      : 'bg-[#F4F7F6] border-slate-200'
                  }`}
                >
                  <div
                    className={`text-[13.5px] font-extrabold ${
                      pkg.popular ? 'text-[#10B981]' : 'text-[#065F46]'
                    }`}
                  >
                    {pkg.quoteText}
                  </div>
                  <div
                    className={`text-[11.5px] mt-0.5 ${
                      pkg.popular ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    بدون اشتراك شهري · توقيع Ed25519
                  </div>
                </div>

                <div
                  className={`mt-5 space-y-2.5 border-t pt-4 flex-1 ${
                    pkg.popular ? 'border-white/10' : 'border-slate-100'
                  }`}
                >
                  {pkg.features.map((f) => (
                    <div
                      key={f}
                      className={`flex items-start gap-2 text-[12.5px] font-medium ${
                        pkg.popular ? 'text-slate-200' : 'text-slate-700'
                      }`}
                    >
                      <Check
                        size={14}
                        className={`shrink-0 mt-1 ${
                          pkg.popular ? 'text-[#10B981]' : 'text-[#065F46]'
                        }`}
                      />
                      <span>{f}</span>
                    </div>
                  ))}
                </div>

                <a
                  href={waLink(
                    `مرحباً م. محمد نبيل، أود طلب تسعير ومقايسة لباقة «${pkg.name}» لمنظومة حِسبة`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`mt-6 w-full h-11 rounded-xl text-[13px] font-extrabold flex items-center justify-center gap-2 transition-colors ${
                    pkg.popular
                      ? 'bg-[#10B981] hover:bg-[#34D399] text-[#050C0A]'
                      : 'bg-[#050C0A] hover:bg-[#064E3B] text-white'
                  }`}
                >
                  <MessageCircle size={15} />
                  اطلب مقايسة الباقة
                </a>
              </div>
            ))}
          </section>

          {/* Configurator */}
          <section
            id="calculator"
            className="bg-white border border-slate-200 rounded-2xl p-6 lg:p-8 space-y-8"
          >
            <div>
              <div className="text-[12px] font-bold text-[#065F46] inline-flex items-center gap-1.5">
                <Sliders size={14} />
                حاسبة مقايسة النشاط والعتاد
              </div>
              <h2 className="mt-1.5 text-[24px] font-black text-slate-900">
                جهّز مواصفات نشاطك واحصل على مقايسة هندسية فورية
              </h2>
            </div>

            <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-8 items-start">
              <div className="space-y-6">
                <div>
                  <div className="text-[13px] font-bold text-slate-900 mb-2.5">
                    ١. اختر قطاع نشاطك التجاري:
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'restaurant_cafe', name: 'مطاعم وكافيهات' },
                      { id: 'supermarket', name: 'سوبرماركت وبقالة' },
                      { id: 'clothing', name: 'ملابس وأحذية' },
                      { id: 'roastery_spices', name: 'محامص وعطارة' },
                      { id: 'pastry_bakery', name: 'حلواني ومخابز' },
                      { id: 'general_trade', name: 'تجارة ومخازن' },
                    ].map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setCalcSector(s.id)}
                        className={`p-3 rounded-xl border text-right text-[12.5px] font-bold cursor-pointer transition-colors ${
                          calcSector === s.id
                            ? 'bg-[#050C0A] text-white border-[#050C0A]'
                            : 'bg-[#F4F7F6] text-slate-700 border-slate-200 hover:border-[#10B981]'
                        }`}
                      >
                        {s.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[13px] font-bold text-slate-900 mb-2">
                    <span>٢. عدد نقاط الكاشير:</span>
                    <span className="font-mono text-[#065F46] tabular-nums">
                      {arNum(calcDevices)} جهاز
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={calcDevices}
                    onChange={(e) => setCalcDevices(Number(e.target.value))}
                    className="w-full accent-[#065F46] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="text-[13px] font-bold text-slate-900 mb-2">
                    ٣. ملحقات العتاد المطلوبة:
                  </div>
                  <div className="space-y-2">
                    {[
                      { id: 'printer', label: 'طابعة إيصالات حرارية 80mm' },
                      { id: 'cash_drawer', label: 'درج نقدية إلكتروني معدني' },
                      { id: 'barcode_scanner', label: 'قارئ باركود ليزري سريع' },
                      { id: 'barcode_scale', label: 'ميزان باركود للموزونات' },
                      { id: 'kitchen_screen', label: 'شاشة مطبخ KDS أو شاشة عميل' },
                    ].map((hw) => {
                      const sel = calcHardware.includes(hw.id);
                      return (
                        <button
                          key={hw.id}
                          type="button"
                          onClick={() =>
                            setCalcHardware((p) =>
                              p.includes(hw.id)
                                ? p.filter((x) => x !== hw.id)
                                : [...p, hw.id]
                            )
                          }
                          className={`w-full p-3 rounded-xl border text-right text-[12.5px] font-bold flex items-center justify-between cursor-pointer ${
                            sel
                              ? 'bg-emerald-50 border-[#10B981] text-emerald-950'
                              : 'bg-[#F4F7F6] border-slate-200 text-slate-700'
                          }`}
                        >
                          <span>{hw.label}</span>
                          <Check
                            size={15}
                            className={sel ? 'text-[#065F46]' : 'text-transparent'}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="bg-[#050C0A] text-white border border-emerald-950 rounded-2xl p-6 space-y-4">
                <div className="text-[12px] font-bold text-[#F59E0B]">
                  ملخص المقايسة الهندسية
                </div>
                <div className="text-[18px] font-black text-white">
                  ترخيص دائم مدى الحياة لكل جهاز
                </div>
                <div className="bg-[#0B1714] border border-white/10 rounded-xl p-4 space-y-2.5 text-[13px]">
                  <div className="flex justify-between pb-2 border-b border-white/10">
                    <span className="text-slate-400">النشاط:</span>
                    <span className="font-bold text-white">{sectorLabel}</span>
                  </div>
                  <div className="flex justify-between pb-2 border-b border-white/10">
                    <span className="text-slate-400">عدد الأجهزة:</span>
                    <span className="font-mono font-bold tabular-nums text-white">
                      {arNum(calcDevices)} جهاز
                    </span>
                  </div>
                  <div className="flex justify-between pb-2 border-b border-white/10">
                    <span className="text-slate-400">ملحقات العتاد:</span>
                    <span className="font-bold text-[#10B981] tabular-nums">
                      {arNum(calcHardware.length)} ملحقات
                    </span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span className="text-slate-400">الاشتراك الشهري:</span>
                    <span className="font-mono font-bold text-[#10B981] tabular-nums">
                      ٠ ج.م / شهر
                    </span>
                  </div>
                </div>

                <a
                  href={waLink(
                    `مرحباً م. محمد نبيل، أود طلب مقايسة لمنظومة حِسبة لنشاط (${sectorLabel}) بعدد (${arNum(calcDevices)} جهاز) والملحقات (${calcHardware.join(', ') || 'بدون ملحقات'}).`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-11 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#050C0A] text-[13px] font-extrabold flex items-center justify-center gap-2"
                >
                  <MessageCircle size={15} />
                  إرسال المقايسة عبر واتساب
                </a>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Brand Story */}
      {(initialFocus === 'all' || initialFocus === 'story') && (
        <section
          id="story"
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 grid lg:grid-cols-[0.9fr_1.1fr] gap-8 items-center"
        >
          <div className="rounded-xl overflow-hidden border border-slate-200 bg-[#050C0A] aspect-[4/3]">
            {!storyImgFail ? (
              <img
                src={WEBSITE_IMAGES.heroBannerImg}
                alt="منظومة حِسبة في بيئة العمل التجارية"
                referrerPolicy="no-referrer"
                onError={() => setStoryImgFail(true)}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-white p-6 gap-2">
                <Store size={36} className="text-[#10B981]" />
                <div className="font-bold">حِسبة POS & ERP</div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="text-[12px] font-bold text-[#B45309]">
              رؤية منظومة حِسبة
            </div>
            <h2 className="text-[24px] sm:text-[30px] font-black text-slate-900 leading-snug">
              صُممت لسد الفجوة بين الأنظمة السحابية المكلفة والدفاتر المعرضة للعجز
            </h2>
            <p className="text-[14.5px] leading-8 text-slate-600">
              انطلقت حِسبة لتمنح التاجر المصري والعربي استقلالية كاملة: قاعدة بيانات محلية على أجهزتك بدون اشتراكات متكررة، وسرعة استجابة لحظية لا تتأثر بانقطاع الإنترنت، مع رقابة مشفرة تمنع التلاعب بالفواتير أو الصندوق.
            </p>
            <div className="pt-4 border-t border-slate-200 flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#050C0A] text-[#10B981] flex items-center justify-center shrink-0">
                <ShieldCheck size={20} />
              </div>
              <div>
                <div className="font-extrabold text-[14.5px] text-slate-900">
                  م. محمد نبيل — المهندس المعماري والاستشاري
                </div>
                <div className="text-[12px] text-slate-500">
                  هندسة وتطوير ودعم فني مباشر لأصحاب الأنشطة التجارية
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* FAQ */}
      {(initialFocus === 'all' || initialFocus === 'faq') && (
        <section id="faq" className="grid lg:grid-cols-[0.8fr_1.2fr] gap-8 items-start">
          <div>
            <div className="text-[12px] font-bold text-[#065F46]">
              الأسئلة الشائعة
            </div>
            <h2 className="mt-1.5 text-[24px] sm:text-[28px] font-black text-slate-900">
              إجابات واضحة حول التجهيز والتأمين والأجهزة
            </h2>
            <p className="mt-2.5 text-[14px] leading-7 text-slate-600">
              لأي استفسار فني خاص بنشاطك أو أجهزتك يمكنك التواصل مباشرة على واتساب م. محمد نبيل.
            </p>
            <a
              href={waLink('مرحباً م. محمد نبيل، لدي استفسار فني بخصوص منظومة حِسبة')}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex h-11 px-5 rounded-xl bg-[#050C0A] hover:bg-[#064E3B] text-white text-[13px] font-bold items-center gap-2"
            >
              <MessageCircle size={15} className="text-[#10B981]" />
              تواصل مع م. محمد نبيل
            </a>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq, idx) => (
              <div
                key={faq.q}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  aria-expanded={openFaq === idx}
                  className="w-full flex items-center justify-between gap-3 px-5 py-4 text-right cursor-pointer"
                >
                  <span className="text-[14px] font-bold text-slate-900">
                    {faq.q}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`shrink-0 text-slate-500 transition-transform ${
                      openFaq === idx ? 'rotate-180 text-[#065F46]' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="px-5 pb-5 pt-1 text-[13.5px] leading-7 text-slate-600 border-t border-slate-100">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
