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
  Eye,
  EyeOff,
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
  onOpenSaasPortal?: () => void;
}

const OFFICIAL_COMPANY_INFO = {
  companyName: 'حِسبة للأنظمة الذكية والحلول البرمجية',
  companyTagline: 'نظام نقاط البيع والإدارة المحاسبية والمخزنية المتكاملة',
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
  onOpenSaasPortal,
}) => {
  const brandInfo =
    SOFTWARE_BRANDS.find((b) => b.id === softwareBrandId) || SOFTWARE_BRANDS[0];

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState<boolean>(false);
  const [showFullSerial, setShowFullSerial] = useState<boolean>(false);

  const maskDeviceSerial = (raw: string): string => {
    const clean = String(raw || '').trim();
    if (!clean) return 'HSB-••••-••••';
    const match = clean.match(/^(HSB)-[A-Z0-9]{4}-([A-Z0-9]{4})$/i);
    if (match) {
      return `${match[1].toUpperCase()}-••••-${match[2].toUpperCase()}`;
    }
    if (clean.length <= 4) return '••••';
    return `${'•'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
  };

  const displayedSerial = showFullSerial ? deviceSerial : maskDeviceSerial(deviceSerial);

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
      waText: `السلام عليكم م/ محمد نبيل، أتواصل معك بخصوص منظومة حِسبة (سيريال الجهاز: ${displayedSerial}).`,
    },
    {
      key: 'line_2',
      label: 'الخط الرسمي الثاني (التعاقدات وخدمة العملاء)',
      badge: 'اتصال + واتساب',
      phone: OFFICIAL_COMPANY_INFO.secondaryPhone,
      waText: `السلام عليكم إدارة منظومة حِسبة، استفسار بخصوص التعاقد والدعم الفني للجهاز (${displayedSerial}).`,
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
        <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] overflow-hidden grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[var(--md-sys-color-outline-variant)]">
          <div className="p-4 flex items-center gap-3 bg-[var(--md-sys-color-surface-container-lowest)]">
            <div className="h-9 w-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center shrink-0">
              <Award className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                تطوير وإشراف هندسي
              </div>
              <div className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] truncate mt-0.5">
                {OFFICIAL_COMPANY_INFO.developerName}
              </div>
              <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                المؤسس والمدير التنفيذي
              </div>
            </div>
          </div>

          <div className="p-4 flex items-center justify-between gap-2 bg-[var(--md-sys-color-surface-container-lowest)]">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>رقم سيريال الجهاز</span>
              </div>
              <div
                className="font-mono tabular-nums text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)] tracking-wider mt-1 truncate"
                dir="ltr"
              >
                {displayedSerial}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowFullSerial((prev) => !prev)}
                aria-label={showFullSerial ? 'إخفاء رقم السيريال' : 'إظهار رقم السيريال'}
                className="p-1.5 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] transition cursor-pointer"
                title={showFullSerial ? 'إخفاء السيريال الكامل' : 'إظهار السيريال الكامل'}
              >
                {showFullSerial ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => handleCopy('serial', deviceSerial)}
                className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === 'serial' ? 'تم النسخ' : 'نسخ'}
              </button>
            </div>
          </div>

          <div className="p-4 flex items-center justify-between gap-2 bg-[var(--md-sys-color-surface-container-lowest)]">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1">
                <Mail className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                <span>البريد الرسمي ({OFFICIAL_COMPANY_INFO.addressAr})</span>
              </div>
              <div
                className="text-xs font-mono font-bold text-[var(--md-sys-color-on-surface)] mt-1 truncate"
                dir="ltr"
              >
                {OFFICIAL_COMPANY_INFO.officialEmail}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('email', OFFICIAL_COMPANY_INFO.officialEmail)}
              className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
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
                ? 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60'
                : 'bg-amber-50/70 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/60'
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
                    <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">·</span>
                    <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                      القطاع المرخص: {getActivityArabicTitle(licenseState.provisionedActivity)}
                    </span>
                  </>
                )}
              </div>

              <div className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)] font-mono tabular-nums pt-0.5">
                مدة وصلاحية التفعيل: {formatLicenseDurationText(licenseState)}
              </div>

              {licenseState.isActivated && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                  <span>
                    تاريخ انتهاء الترخيص:{' '}
                    <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {licenseState.expiresAt === null && licenseState.licenseDaysLeft === null
                        ? 'مدى الحياة (بدون تاريخ انتهاء)'
                        : licenseState.expiresAt || 'محدد المدة'}
                    </strong>
                  </span>
                  {licenseState.customerName && (
                    <span>
                      الجهة المرخصة: <strong className="text-[var(--md-sys-color-on-surface)]">{licenseState.customerName}</strong>
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenSaasPortal && (
                <button
                  type="button"
                  onClick={onOpenSaasPortal}
                  className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  بوابة الاشتراكات وتجديد الترخيص
                </button>
              )}
              {onOpenLicenseModal && (
                <button
                  type="button"
                  onClick={onOpenLicenseModal}
                  className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] font-bold text-xs transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {licenseState.isActivated ? 'تفاصيل وتجديد الترخيص' : 'إدخال كود التفعيل'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 2. UNIFIED DIRECT CONTACT CHANNELS */}
      <div className="md3-card p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)]">
              قنوات التواصل المعتمدة (المبيعات، التراخيص، والدعم الفني)
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              تواصل مباشر مع إدارة المنظومة لتفعيل التراخيص، تجهيز الفروع، أو المساعدة الفنية الفورية
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {contactChannels.map((ch) => (
            <div
              key={ch.key}
              className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-extrabold text-[var(--md-sys-color-on-surface)]">{ch.label}</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400 text-[11px] font-mono tabular-nums shrink-0">
                  {ch.badge}
                </span>
              </div>

              <div className="flex items-center justify-between bg-[var(--md-sys-color-surface-container-lowest)] rounded-2xl border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5">
                <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">رقم التواصل:</span>
                <a
                  href={`tel:${ch.phone}`}
                  dir="ltr"
                  className="text-lg font-mono tabular-nums font-extrabold tracking-wider text-[var(--md-sys-color-on-surface)] hover:text-emerald-700 dark:hover:text-emerald-400"
                >
                  {ch.phone}
                </a>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <a
                  href={`tel:${ch.phone}`}
                  className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] py-2 px-2 text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PhoneCall className="h-3.5 w-3.5 shrink-0" />
                  <span>اتصال</span>
                </a>
                <a
                  href={buildWhatsappUrl(ch.phone, ch.waText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-2 text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>واتساب</span>
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy(ch.key, ch.phone)}
                  className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] py-2 px-2 text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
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
          <div className="h-10 w-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center shrink-0">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
              باقات الترخيص المتاحة: مرنة (شهري / ربع سنوي) · سنوية احترافية · رخصة ملكية مدى الحياة
            </div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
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
            className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-4 text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            طلب عرض سعر
          </a>
          <button
            type="button"
            onClick={() => setShowPrivacyModal(true)}
            className="rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] py-2 px-4 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
            <span>سياسة الخصوصية</span>
          </button>
        </div>
      </div>

      <PrivacyAndPlayStoreModal
        isOpen={showPrivacyModal}
        onClose={() => setShowPrivacyModal(false)}
      />
    </div>
  );
};
