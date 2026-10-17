import React, { useState } from 'react';
import {
  Award,
  PhoneCall,
  Copy,
  ShieldCheck,
  FileText,
  Mail,
  MessageCircle,
  Globe,
  ExternalLink,
  Crown,
} from 'lucide-react';
import { AppLogo, SOFTWARE_BRANDS } from './AppLogo';
import { SoftwareBrandId } from '../types';
import { PrivacyAndPlayStoreModal } from './PrivacyAndPlayStoreModal';
import { DeviceLicenseState, getActivityArabicTitle } from '../utils/licenseManager';

interface AboutSoftwareViewProps {
  softwareBrandId?: SoftwareBrandId;
  deviceSerial?: string;
  storeName?: string;
  licenseState?: DeviceLicenseState;
  onOpenLicenseModal?: () => void;
  onOpenLandingPage?: () => void;
}

const OFFICIAL_COMPANY_INFO = {
  companyName: 'حِسبة للأنظمة الذكية والحلول البرمجية',
  companyTagline: 'نظام نقاط البيع والإدارة المحاسبية والمخزنية المتكاملة (POS & ERP)',
  developerName: 'م. محمد نبيل',
  developerTitle: 'المؤسس والمدير التنفيذي — هندسة الأنظمة المحاسبية ونقاط البيع',
  addressAr: 'جمهورية مصر العربية — القاهرة',
  officialEmail: 'engmohnabil1@gmail.com',
  primaryPhone: '01151586158',
  secondaryPhone: '01018657101',
};

export const AboutSoftwareView: React.FC<AboutSoftwareViewProps> = ({
  softwareBrandId = 'bunni_pro',
  deviceSerial = 'HESBA-POS-2026-PRO',
  storeName,
  licenseState,
  onOpenLicenseModal,
  onOpenLandingPage,
}) => {
  const brandInfo =
    SOFTWARE_BRANDS.find((b) => b.id === softwareBrandId) || SOFTWARE_BRANDS[0];

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [playStoreModalTab, setPlayStoreModalTab] = useState<
    'privacy' | 'playstore' | null
  >(null);

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const buildWhatsappUrl = (phone: string, text: string) => {
    const cleanPhone = phone.startsWith('2') ? phone : `2${phone}`;
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
  };

  const formatLicenseDurationText = (ls?: DeviceLicenseState): string => {
    if (!ls || !ls.isActivated) {
      return 'غير مفعل — وضع العرض والمعاينة فقط';
    }
    if (ls.expiresAt === null && ls.licenseDaysLeft === null) {
      return 'تفعيل نهائي مدى الحياة (مفتوح دائماً بدون انتهاء)';
    }
    const d = ls.licenseDaysLeft ?? 0;
    if (d === 1) return 'مفعل لمدة يوم واحد (متبقي يوم واحد)';
    if (d === 2) return 'مفعل لمدة يومين (متبقي يومان)';
    if (d >= 3 && d <= 10) return `مفعل ومعتمد — متبقي ${d} أيام`;
    if (d >= 360 && d <= 366) return `رخصة سنوية مفعلة — متبقي ${d} يوم (سنة كاملة)`;
    return `مفعل ومعتمد — متبقي ${d} يوم`;
  };

  const contactChannels = [
    {
      key: 'line_1',
      label: 'الخط الرسمي الأول (المبيعات والدعم الفني)',
      badge: 'اتصال + واتساب 24/7',
      phone: OFFICIAL_COMPANY_INFO.primaryPhone,
      waText: `السلام عليكم م/ محمد نبيل، أتواصل معك بخصوص منظومة حِسبة (سيريال الجهاز: ${deviceSerial}).`,
    },
    {
      key: 'line_2',
      label: 'الخط الرسمي الثاني (التعاقدات وخدمة العملاء)',
      badge: 'اتصال + واتساب',
      phone: OFFICIAL_COMPANY_INFO.secondaryPhone,
      waText: `السلام عليكم إدارة منظومة حِسبة، استفسار بخصوص التعاقد والدعم الفني للجهاز (${deviceSerial}).`,
    },
  ];

  return (
    <div className="w-full max-w-4xl mx-auto space-y-4 pb-6 text-right" dir="rtl">
      {/* 1. COMPACT EXECUTIVE IDENTITY & SERIAL CARD */}
      <div className="rounded-3xl bg-[#0F172A] text-white p-5 sm:p-6 border border-slate-800 shadow-md space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <AppLogo size="md" theme="white" className="shrink-0" />
            <div>
              <div className="text-[11px] font-bold text-amber-400">
                الإصدار المؤسسي المعتمد 2026 · {OFFICIAL_COMPANY_INFO.companyName}
              </div>
              <h2 className="text-base sm:text-lg font-black text-white mt-0.5">
                {storeName || brandInfo.nameAr}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {OFFICIAL_COMPANY_INFO.companyTagline}
              </p>
            </div>
          </div>

          {onOpenLandingPage && (
            <button
              type="button"
              onClick={onOpenLandingPage}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 px-3.5 py-2 text-xs font-black transition cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span>الموقع التعريفي للمنظومة</span>
              <ExternalLink className="h-3 w-3 shrink-0" />
            </button>
          )}
        </div>

        {/* Developer + Serial + Email in a single unified grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
              <Award className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-400">
                تطوير وإشراف هندسي
              </div>
              <div className="text-sm font-black text-white truncate">
                {OFFICIAL_COMPANY_INFO.developerName}
              </div>
              <div className="text-[10px] text-teal-300 font-bold">
                المؤسس والمدير التنفيذي
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>رقم سيريال الجهاز</span>
              </div>
              <div
                className="font-mono text-xs sm:text-sm font-black text-amber-400 tracking-wider tabular-nums mt-0.5 truncate"
                dir="ltr"
              >
                {deviceSerial}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('serial', deviceSerial)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold transition shrink-0 cursor-pointer"
            >
              {copiedKey === 'serial' ? 'تم النسخ ✓' : 'نسخ'}
            </button>
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                <Mail className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                <span>البريد الرسمي ({OFFICIAL_COMPANY_INFO.addressAr})</span>
              </div>
              <div
                className="text-xs font-mono font-bold text-white mt-0.5 truncate"
                dir="ltr"
              >
                {OFFICIAL_COMPANY_INFO.officialEmail}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('email', OFFICIAL_COMPANY_INFO.officialEmail)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold transition shrink-0 cursor-pointer"
            >
              {copiedKey === 'email' ? 'تم النسخ ✓' : 'نسخ'}
            </button>
          </div>
        </div>

        {/* 1.5 LIVE DEVICE LICENSE & ACTIVATION DURATION CARD */}
        {licenseState && (
          <div
            className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              licenseState.isActivated
                ? 'bg-emerald-950/60 border-emerald-500/40'
                : 'bg-amber-950/50 border-amber-500/40'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-[11px] font-black ${
                    licenseState.isActivated
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {licenseState.isActivated ? '✓ مرخص ومفعل رسمياً' : '🔒 غير مفعل (وضع المعاينة)'}
                </span>
                {licenseState.isActivated && licenseState.provisionedActivity && (
                  <span className="inline-flex items-center rounded-lg bg-slate-800 border border-slate-700 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                    القطاع المرخص: {getActivityArabicTitle(licenseState.provisionedActivity)}
                  </span>
                )}
              </div>

              <div className="text-sm sm:text-base font-black text-white pt-0.5">
                مدة وصلاحية التفعيل: {formatLicenseDurationText(licenseState)}
              </div>

              {licenseState.isActivated && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-slate-300">
                  <span>
                    تاريخ انتهاء الترخيص:{' '}
                    <strong className="text-emerald-300">
                      {licenseState.expiresAt === null && licenseState.licenseDaysLeft === null
                        ? 'مدى الحياة (بدون تاريخ انتهاء)'
                        : licenseState.expiresAt || 'محدد المدة'}
                    </strong>
                  </span>
                  {licenseState.customerName && (
                    <span>
                      الجهة المرخصة: <strong className="text-white">{licenseState.customerName}</strong>
                    </span>
                  )}
                </div>
              )}
            </div>

            {onOpenLicenseModal && (
              <button
                type="button"
                onClick={onOpenLicenseModal}
                className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-black text-xs transition shrink-0 cursor-pointer"
              >
                {licenseState.isActivated ? 'تفاصيل وتجديد الترخيص' : 'إدخال كود التفعيل'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* 2. UNIFIED DIRECT CONTACT CHANNELS (NO REPEATED NUMBERS) */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900">
              قنوات التواصل المعتمدة (المبيعات، التراخيص، والدعم الفني)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              تواصل مباشر مع إدارة المنظومة لتفعيل التراخيص، تجهيز الفروع، أو المساعدة الفنية الفورية
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {contactChannels.map((ch) => (
            <div
              key={ch.key}
              className="rounded-2xl bg-slate-50 border border-slate-200/90 p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-black text-slate-800">{ch.label}</span>
                <span className="font-bold text-emerald-700 text-[11px]">{ch.badge}</span>
              </div>

              <div className="flex items-center justify-between bg-white rounded-xl border border-slate-200 px-3.5 py-2.5">
                <span className="text-xs font-bold text-slate-500">رقم التواصل:</span>
                <a
                  href={`tel:${ch.phone}`}
                  dir="ltr"
                  className="text-lg font-mono font-black tracking-wider text-slate-900 hover:text-[#0F4C5C] tabular-nums"
                >
                  {ch.phone}
                </a>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <a
                  href={`tel:${ch.phone}`}
                  className="flex items-center justify-center gap-1 rounded-xl bg-[#0F4C5C] hover:bg-[#092E38] text-white py-2 px-2 text-xs font-black transition"
                >
                  <PhoneCall className="h-3.5 w-3.5 shrink-0" />
                  <span>اتصال</span>
                </a>
                <a
                  href={buildWhatsappUrl(ch.phone, ch.waText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-2 text-xs font-black transition"
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>واتساب</span>
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy(ch.key, ch.phone)}
                  className="flex items-center justify-center gap-1 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 py-2 px-2 text-xs font-black transition cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                  <span>{copiedKey === ch.key ? 'تم النسخ' : 'نسخ'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. COMPACT LICENSING TIERS & PRIVACY BAR */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs sm:text-sm font-black text-slate-900">
              باقات الترخيص المتاحة: مرنة (شهري / ربع سنوي) · سنوية احترافية · رخصة ملكية مدى الحياة
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              يُحدد عرض السعر حسب نوع النشاط وعدد الفروع والأجهزة — مع ضمان كامل لأمان وخصوصية بياناتك محلياً وسحابياً
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={buildWhatsappUrl(
              OFFICIAL_COMPANY_INFO.primaryPhone,
              'السلام عليكم م/ محمد نبيل، أرغب في معرفة باقات الترخيص وعرض السعر المخصص لنشاطي.'
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 py-2 px-3.5 text-xs font-black transition whitespace-nowrap"
          >
            طلب عرض سعر
          </a>
          <button
            type="button"
            onClick={() => setPlayStoreModalTab('privacy')}
            className="rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 py-2 px-3.5 text-xs font-black flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5 text-[#0F4C5C] shrink-0" />
            <span>سياسة الخصوصية</span>
          </button>
        </div>
      </div>

      <PrivacyAndPlayStoreModal
        isOpen={playStoreModalTab !== null}
        onClose={() => setPlayStoreModalTab(null)}
        initialTab="privacy"
        showPlayStoreGuideTab={false}
      />
    </div>
  );
};
