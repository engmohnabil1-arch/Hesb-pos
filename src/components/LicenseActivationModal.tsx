import React, { useState } from 'react';
import {
  ShieldCheck,
  Key,
  Copy,
  CheckCircle2,
  Sparkles,
  PhoneCall,
  AlertTriangle,
  X,
  Clock,
  MessageCircle,
  Download,
} from 'lucide-react';
import {
  DeviceLicenseState,
  verifyCustomerLicenseKey,
  saveActivatedCustomerLicense,
  getActivityArabicTitle,
  verifyDeveloperMasterCredentials,
} from '../utils/licenseManager';
import { downloadStandaloneAppBundle } from '../utils/standaloneKeygenBuilder';
import { BusinessActivityMode } from '../types';

interface LicenseActivationModalProps {
  isOpen: boolean;
  onClose?: () => void;
  licenseState: DeviceLicenseState;
  onActivated?: (
    newState: DeviceLicenseState,
    provisionedActivity: BusinessActivityMode
  ) => void;
  onUpdateLicenseState?: (newState: DeviceLicenseState) => void;
  currentBusinessType?: BusinessActivityMode;
  onSelectBusinessType?: (mode: BusinessActivityMode) => void;
  onOpenStandaloneDeveloperApp?: () => void;
  onOpenSetupWizard?: () => void;
  initialTab?: 'activate' | 'keygen';
  initialOpenDeveloperTab?: boolean;
  autoUnlockKeygen?: boolean;
  preUnlockedDeveloper?: boolean;
  forceLockMode?: boolean;
}

export const LicenseActivationModal: React.FC<LicenseActivationModalProps> = ({
  isOpen,
  onClose,
  licenseState,
  onActivated,
  onUpdateLicenseState,
  currentBusinessType = 'restaurant_cafe',
  onSelectBusinessType,
  onOpenStandaloneDeveloperApp,
  onOpenSetupWizard,
}) => {
  const [inputKey, setInputKey] = useState<string>(licenseState.licenseKey || '');
  const [customerNameInput, setCustomerNameInput] = useState<string>(
    licenseState.customerName || ''
  );
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [copiedSerial, setCopiedSerial] = useState<boolean>(false);
  const [activatedSuccessMsg, setActivatedSuccessMsg] = useState<string>('');

  if (!isOpen) return null;

  const notifyLicenseChange = (
    nextState: DeviceLicenseState,
    activity: BusinessActivityMode
  ) => {
    if (onActivated) onActivated(nextState, activity);
    if (onUpdateLicenseState) onUpdateLicenseState(nextState);
  };

  const handleCopySerial = () => {
    navigator.clipboard.writeText(licenseState.deviceSerial);
    setCopiedSerial(true);
    setTimeout(() => setCopiedSerial(false), 2000);
  };

  const handleActivate = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setActivatedSuccessMsg('');

    const cleanInput = inputKey.trim();

    // Secret shortcut: if developer types his master password into the key box, unlock & open the Standalone Developer App
    if (verifyDeveloperMasterCredentials('', cleanInput)) {
      try {
        sessionStorage.setItem('hisba_dev_app_unlocked_v1', '1');
      } catch (_e) {}
      if (onOpenStandaloneDeveloperApp) {
        onOpenStandaloneDeveloperApp();
        return;
      }
    }

    const result = verifyCustomerLicenseKey(licenseState.deviceSerial, cleanInput);
    if (result.valid && result.activityMode) {
      saveActivatedCustomerLicense(
        cleanInput,
        result.activityMode,
        customerNameInput,
        result.expiresAt,
        result.durationLabelAr
      );

      if (onSelectBusinessType) {
        onSelectBusinessType(result.activityMode);
      }

      const nextState: DeviceLicenseState = {
        ...licenseState,
        isActivated: true,
        licenseKey: cleanInput.toUpperCase(),
        provisionedActivity: result.activityMode,
        customerName: customerNameInput.trim() || undefined,
        isTrialExpired: false,
        expiresAt: result.expiresAt,
        licenseDaysLeft: result.daysLeft,
        isLicenseExpired: false,
        durationLabelAr: result.durationLabelAr,
      };

      const actName = getActivityArabicTitle(result.activityMode);
      setActivatedSuccessMsg(
        `تم تفعيل الترخيص بنجاح لنشاط: «${actName}» (${result.durationLabelAr})`
      );
      notifyLicenseChange(nextState, result.activityMode);
    } else {
      setErrorMsg(
        result.errorMessage ||
          'كود التفعيل غير صحيح أو غير مطابق لسيريال هذا الجهاز.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-4 backdrop-blur-xs overflow-y-auto"
      dir="rtl"
    >
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden my-auto">
        {/* Clean Header with Always-Working Close Button */}
        <div className="bg-[#0F172A] px-5 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/20 border border-teal-400/30 text-teal-300 shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-white">
                تفعيل وترخيص المنظومة
              </h2>
              <p className="text-[11px] text-slate-300 font-medium">
                أدخل كود التفعيل المستلم لتنشيط نسختك
              </p>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white transition cursor-pointer"
              title="إغلاق النافذة"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Body Content */}
        <div className="p-5 sm:p-6 space-y-4">
          {/* 1. Concise License Status Banner */}
          <div
            className={`rounded-2xl p-4 border flex items-center justify-between gap-3 ${
              licenseState.isActivated
                ? 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
                : licenseState.isLicenseExpired || licenseState.isTrialExpired
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-3">
              {licenseState.isActivated ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle
                  className={`h-6 w-6 shrink-0 ${
                    licenseState.isLicenseExpired || licenseState.isTrialExpired
                      ? 'text-rose-600'
                      : 'text-amber-600'
                  }`}
                />
              )}
              <div>
                <div className="text-xs sm:text-sm font-black">
                  {licenseState.isActivated &&
                  (!licenseState.provisionedActivity ||
                    licenseState.provisionedActivity === currentBusinessType)
                    ? `نسخة مرخصة ومفعلة — ${getActivityArabicTitle(currentBusinessType)}`
                    : licenseState.isLicenseExpired
                    ? `انتهت مدة صلاحية ترخيص قطاع «${getActivityArabicTitle(
                        currentBusinessType
                      )}» — يرجى إدخال كود التجديد`
                    : `النسخة بانتظار إدخال كود التفعيل الرسمي لقطاع «${getActivityArabicTitle(
                        currentBusinessType
                      )}»`}
                </div>
                <div className="text-xs font-bold opacity-85 mt-0.5 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>{licenseState.durationLabelAr}</span>
                </div>
              </div>
            </div>

            {licenseState.isActivated &&
              licenseState.licenseDaysLeft !== null && (
                <span className="px-3 py-1 rounded-xl bg-white border border-emerald-200 text-emerald-800 text-xs font-black shrink-0 tabular-nums">
                  متبقي {licenseState.licenseDaysLeft} يوم
                </span>
              )}
          </div>

          {activatedSuccessMsg && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-black text-emerald-800 flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{activatedSuccessMsg}</span>
            </div>
          )}

          {(licenseState.isActivated || activatedSuccessMsg) && (
            <div className="rounded-2xl bg-emerald-950 text-white p-3.5 space-y-2.5 border border-emerald-700">
              <div className="text-xs font-black text-emerald-300 flex items-center justify-between">
                <span>
                  📌 تثبيت وحفظ النسخة المفعلة نهائياً لنشاط «
                  {getActivityArabicTitle(
                    licenseState.provisionedActivity || currentBusinessType
                  )}
                  »
                </span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-200 px-2 py-0.5 rounded-md">
                  مفعل مدى الجلسات ✓
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                لفتح المنظومة أوفلاين من ملفاتك مباشرة على شاشة «
                {getActivityArabicTitle(
                  licenseState.provisionedActivity || currentBusinessType
                )}
                » دائماً وبدون الرجوع لأي نشاط آخر، حمّل النسخة المدمج بداخلها ترخيصك الآن:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    downloadStandaloneAppBundle(
                      'pos',
                      licenseState.provisionedActivity || currentBusinessType
                    )
                  }
                  className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span>تحميل شاشة الكاشير المفعلة (.html)</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadStandaloneAppBundle(
                      'full',
                      licenseState.provisionedActivity || currentBusinessType
                    )
                  }
                  className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span>تحميل المنظومة الكاملة المفعلة (.html)</span>
                </button>
              </div>
            </div>
          )}

          {/* 2. Device Serial Box */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-black text-slate-700">
                سيريال الجهاز الخاص بك:
              </span>
              <a
                href={`https://wa.me/201151586158?text=${encodeURIComponent(
                  `السلام عليكم م/ محمد نبيل، أرغب في استلام كود تفعيل منظومة حِسبة.\nسيريال الجهاز: ${licenseState.deviceSerial}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-black"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>إرسال السيريال واتساب</span>
              </a>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 px-3.5 py-2.5">
              <span
                className="font-mono text-base sm:text-lg font-black tracking-widest text-slate-900 select-all"
                dir="ltr"
              >
                {licenseState.deviceSerial}
              </span>
              <button
                type="button"
                onClick={handleCopySerial}
                className="flex items-center gap-1.5 rounded-xl bg-[#0F4C5C] hover:bg-[#092E38] px-3.5 py-2 text-xs font-black text-white transition cursor-pointer shrink-0"
              >
                {copiedSerial ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>نسخ السيريال</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 3. License Key Activation Form */}
          <form onSubmit={handleActivate} className="space-y-3">
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1.5">
                اسم المتجر / المنشأة (اختياري):
              </label>
              <input
                type="text"
                value={customerNameInput}
                onChange={(e) => setCustomerNameInput(e.target.value)}
                placeholder="مثال: كافيه ومطعم رويال"
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0F4C5C] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1.5">
                كود التفعيل الرسمي (License Key):
              </label>
              <input
                type="text"
                dir="ltr"
                value={inputKey}
                onChange={(e) => setInputKey(e.target.value.toUpperCase())}
                placeholder="HSB-RST-20271005-XXXX-XXXX"
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-center font-mono text-sm font-black tracking-wider text-slate-900 uppercase focus:outline-none focus:border-[#0F4C5C] focus:bg-white"
              />
              {errorMsg && (
                <p className="mt-1.5 text-xs text-rose-600 font-black">
                  {errorMsg}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#0F4C5C] hover:bg-[#092E38] py-3 text-xs sm:text-sm font-black text-white shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Key className="h-4 w-4" />
                <span>تفعيل الترخيص الآن</span>
              </button>

              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black transition cursor-pointer"
                >
                  إغلاق
                </button>
              )}
            </div>
          </form>

          {/* 4. Concise Support Footer */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-600">
              المبيعات واستلام كود التفعيل:
            </span>
            <a
              href="tel:01151586158"
              dir="ltr"
              className="inline-flex items-center gap-1.5 font-mono font-black text-[#0F4C5C] hover:underline"
            >
              <PhoneCall className="h-3.5 w-3.5 text-emerald-600" />
              <span>01151586158</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
