import React, { useState } from 'react';
import {
  Award,
  PhoneCall,
  Copy,
  ShieldCheck,
  FileText,
  Mail,
  MessageCircle,
  Crown,
} from 'lucide-react';
import { AppLogo, SOFTWARE_BRANDS } from './AppLogo';
import { SoftwareBrandId } from '../types';
import { PrivacyAndPlayStoreModal } from './PrivacyAndPlayStoreModal';
import { DeviceLicenseState, getActivityArabicTitle } from '../utils/licenseManager';
import { PageHeader, StatusIndicator } from './ui/SaasPrimitives';

interface AboutSoftwareViewProps {
  softwareBrandId?: SoftwareBrandId;
  deviceSerial?: string;
  storeName?: string;
  licenseState?: DeviceLicenseState;
  onOpenLicenseModal?: () => void;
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
    <div className="w-full max-w-5xl mx-auto space-y-5 pb-6 text-right" dir="rtl">
      <PageHeader
        title={storeName || brandInfo.nameAr}
        subtitle={OFFICIAL_COMPANY_INFO.companyTagline}
        meta={`الإصدار المؤسسي المعتمد 2026 · ${OFFICIAL_COMPANY_INFO.companyName}`}
        icon={<ShieldCheck className="h-5 w-5" />}
        actions={
          <div className="flex items-center gap-3 flex-wrap">
            {licenseState && (
              <StatusIndicator
                tone={licenseState.isActivated ? 'success' : 'warning'}
                label={licenseState.isActivated ? 'ترخيص مفعل رسمياً' : 'وضع المعاينة'}
              />
            )}
            <AppLogo size="sm" theme="obsidian" />
          </div>
        }
      />

      {/* 1. UNIFIED SYSTEM IDENTITY & SERIAL STRIP */}
      <div className="md3-card p-5 space-y-4">
        <div className="rounded-2xl border border-[#E5E7EB] overflow-hidden grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[#E5E7EB]">
          <div className="p-4 flex items-center gap-3 bg-white">
            <div className="h-9 w-9 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-[#0F172A] flex items-center justify-center shrink-0">
              <Award className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#64748B]">
                تطوير وإشراف هندسي
              </div>
              <div className="text-sm font-extrabold text-[#0F172A] truncate mt-0.5">
                {OFFICIAL_COMPANY_INFO.developerName}
              </div>
              <div className="text-[11px] text-[#64748B] font-medium">
                المؤسس والمدير التنفيذي
              </div>
            </div>
          </div>

          <div className="p-4 flex items-center justify-between gap-2 bg-white">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#64748B] flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>رقم سيريال الجهاز</span>
              </div>
              <div
                className="font-mono tabular-nums text-xs sm:text-sm font-extrabold text-[#0F172A] tracking-wider mt-1 truncate"
                dir="ltr"
              >
                {deviceSerial}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('serial', deviceSerial)}
              className="px-3 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E5E7EB] text-[#0F172A] text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedKey === 'serial' ? 'تم النسخ' : 'نسخ'}
            </button>
          </div>

          <div className="p-4 flex items-center justify-between gap-2 bg-white">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#64748B] flex items-center gap-1">
                <Mail className="h-3.5 w-3.5 text-[#475569] shrink-0" />
                <span>البريد الرسمي ({OFFICIAL_COMPANY_INFO.addressAr})</span>
              </div>
              <div
                className="text-xs font-mono font-bold text-[#0F172A] mt-1 truncate"
                dir="ltr"
              >
                {OFFICIAL_COMPANY_INFO.officialEmail}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('email', OFFICIAL_COMPANY_INFO.officialEmail)}
              className="px-3 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E5E7EB] text-[#0F172A] text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedKey === 'email' ? 'تم النسخ' : 'نسخ'}
            </button>
          </div>
        </div>

        {/* LIVE DEVICE LICENSE & ACTIVATION DURATION */}
        {licenseState && (
          <div
            className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              licenseState.isActivated
                ? 'bg-emerald-50/50 border-emerald-200'
                : 'bg-amber-50/50 border-amber-200'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap text-xs">
                <StatusIndicator
                  tone={licenseState.isActivated ? 'success' : 'warning'}
                  label={licenseState.isActivated ? 'مرخص ومفعل رسمياً' : 'غير مفعل (وضع المعاينة)'}
                />
                {licenseState.isActivated && licenseState.provisionedActivity && (
                  <>
                    <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                    <span className="font-semibold text-[#334155]">
                      القطاع المرخص: {getActivityArabicTitle(licenseState.provisionedActivity)}
                    </span>
                  </>
                )}
              </div>

              <div className="text-sm sm:text-base font-extrabold text-[#0F172A] font-mono tabular-nums pt-0.5">
                مدة وصلاحية التفعيل: {formatLicenseDurationText(licenseState)}
              </div>

              {licenseState.isActivated && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[#475569]">
                  <span>
                    تاريخ انتهاء الترخيص:{' '}
                    <strong className="font-mono tabular-nums text-emerald-700">
                      {licenseState.expiresAt === null && licenseState.licenseDaysLeft === null
                        ? 'مدى الحياة (بدون تاريخ انتهاء)'
                        : licenseState.expiresAt || 'محدد المدة'}
                    </strong>
                  </span>
                  {licenseState.customerName && (
                    <span>
                      الجهة المرخصة: <strong className="text-[#0F172A]">{licenseState.customerName}</strong>
                    </span>
                  )}
                </div>
              )}
            </div>

            {onOpenLicenseModal && (
              <button
                type="button"
                onClick={onOpenLicenseModal}
                className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-bold text-xs transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                {licenseState.isActivated ? 'تفاصيل وتجديد الترخيص' : 'إدخال كود التفعيل'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* 2. UNIFIED DIRECT CONTACT CHANNELS */}
      <div className="md3-card p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-[#E5E7EB]">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
              قنوات التواصل المعتمدة (المبيعات، التراخيص، والدعم الفني)
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              تواصل مباشر مع إدارة المنظومة لتفعيل التراخيص، تجهيز الفروع، أو المساعدة الفنية الفورية
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {contactChannels.map((ch) => (
            <div
              key={ch.key}
              className="rounded-2xl bg-[#F8FAFC] border border-[#E5E7EB] p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-extrabold text-[#0F172A]">{ch.label}</span>
                <span className="font-bold text-emerald-700 text-[11px] font-mono tabular-nums shrink-0">
                  {ch.badge}
                </span>
              </div>

              <div className="flex items-center justify-between bg-white rounded-xl border border-[#E5E7EB] px-3.5 py-2.5">
                <span className="text-xs font-semibold text-[#64748B]">رقم التواصل:</span>
                <a
                  href={`tel:${ch.phone}`}
                  dir="ltr"
                  className="text-lg font-mono tabular-nums font-extrabold tracking-wider text-[#0F172A] hover:text-emerald-700"
                >
                  {ch.phone}
                </a>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <a
                  href={`tel:${ch.phone}`}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white py-2 px-2 text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PhoneCall className="h-3.5 w-3.5 shrink-0" />
                  <span>اتصال</span>
                </a>
                <a
                  href={buildWhatsappUrl(ch.phone, ch.waText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-2 text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>واتساب</span>
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy(ch.key, ch.phone)}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E5E7EB] text-[#334155] py-2 px-2 text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5 text-[#64748B] shrink-0" />
                  <span>{copiedKey === ch.key ? 'تم النسخ' : 'نسخ'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. COMPACT LICENSING TIERS & PRIVACY BAR */}
      <div className="md3-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-[#0F172A] flex items-center justify-center shrink-0">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs sm:text-sm font-extrabold text-[#0F172A]">
              باقات الترخيص المتاحة: مرنة (شهري / ربع سنوي) · سنوية احترافية · رخصة ملكية مدى الحياة
            </div>
            <div className="text-[11px] text-[#64748B] mt-0.5">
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
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-4 text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            طلب عرض سعر
          </a>
          <button
            type="button"
            onClick={() => setPlayStoreModalTab('privacy')}
            className="rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E5E7EB] text-[#334155] py-2 px-4 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="h-3.5 w-3.5 text-[#64748B] shrink-0" />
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
