import React, { useState } from 'react';
import {
  ShieldCheck,
  Key,
  Copy,
  CheckCircle2,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4 backdrop-blur-[2px] overflow-y-auto"
      onClick={() => onClose?.()}
      dir="rtl"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تفعيل وترخيص المنظومة"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden my-auto"
      >
        {/* Clean Header with Always-Working Close Button */}
        <div className="bg-slate-900 px-5 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-400 shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">
                تفعيل وترخيص المنظومة
              </h2>
              <p className="text-xs text-slate-300 font-medium">
                أدخل كود التفعيل المستلم لتنشيط نسختك
              </p>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              aria-label="إغلاق نافذة الترخيص"
              onClick={onClose}
              className="rounded-lg bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors shrink-0"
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
            className={`rounded-xl p-4 border flex items-center justify-between gap-3 ${
              licenseState.isActivated
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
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
                <div className="text-xs sm:text-sm font-bold">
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
                <div className="text-xs font-medium opacity-85 mt-0.5 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>{licenseState.durationLabelAr}</span>
                </div>
              </div>
            </div>

            {licenseState.isActivated &&
              licenseState.licenseDaysLeft !== null && (
                <span className="px-3 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 text-xs font-bold shrink-0 font-mono tabular-nums whitespace-nowrap">
                  متبقي {licenseState.licenseDaysLeft} يوم
                </span>
              )}
          </div>

          {activatedSuccessMsg && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{activatedSuccessMsg}</span>
            </div>
          )}

          {(licenseState.isActivated || activatedSuccessMsg) && (
            <div className="rounded-xl bg-slate-50 text-slate-900 p-4 space-y-2.5 border border-slate-200">
              <div className="text-xs font-bold text-slate-900 flex items-center justify-between gap-2">
                <span>
                  تثبيت وحفظ النسخة المفعلة لنشاط «
                  {getActivityArabicTitle(
                    licenseState.provisionedActivity || currentBusinessType
                  )}
                  »
                </span>
                <span className="text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded font-semibold whitespace-nowrap shrink-0">
                  مفعل عبر الجلسات
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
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
                  className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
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
                  className="py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span>تحميل المنظومة الكاملة المفعلة (.html)</span>
                </button>
              </div>
            </div>
          )}

          {/* 2. Device Serial Box */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-bold text-slate-800">
                سيريال الجهاز الخاص بك:
              </span>
              <a
                href={`https://wa.me/201151586158?text=${encodeURIComponent(
                  `السلام عليكم م/ محمد نبيل، أرغب في استلام كود تفعيل منظومة حِسبة.\nسيريال الجهاز: ${licenseState.deviceSerial}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-semibold whitespace-nowrap shrink-0"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                <span>إرسال السيريال واتساب</span>
              </a>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg bg-white border border-slate-200 px-3.5 py-2.5">
              <span
                className="font-mono tabular-nums text-base sm:text-lg font-bold tracking-widest text-slate-900 select-all"
                dir="ltr"
              >
                {licenseState.deviceSerial}
              </span>
              <button
                type="button"
                onClick={handleCopySerial}
                className="flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                {copiedSerial ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 shrink-0" />
                    <span>نسخ السيريال</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 3. License Key Activation Form */}
          <form onSubmit={handleActivate} className="space-y-3">
            <div>
              <label
                htmlFor="license-customer-name"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                اسم المتجر / المنشأة (اختياري):
              </label>
              <input
                id="license-customer-name"
                type="text"
                value={customerNameInput}
                onChange={(e) => setCustomerNameInput(e.target.value)}
                placeholder="مثال: كافيه ومطعم رويال"
                className="w-full rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:outline-none focus:border-slate-900 focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="license-key-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                كود التفعيل الرسمي (License Key):
              </label>
              <input
                id="license-key-input"
                type="text"
                dir="ltr"
                value={inputKey}
                onChange={(e) => setInputKey(e.target.value.toUpperCase())}
                placeholder="HSB-RST-20271005-XXXX-XXXX"
                className="w-full rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-3 text-center font-mono tabular-nums text-sm font-bold tracking-wider text-slate-900 uppercase focus:outline-none focus:border-slate-900 focus:bg-white"
              />
              {errorMsg && (
                <p className="mt-1.5 text-xs text-rose-700 font-semibold">
                  {errorMsg}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                className="flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 py-3 px-4 text-xs sm:text-sm font-semibold text-white transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Key className="h-4 w-4 shrink-0" />
                <span>تفعيل الترخيص الآن</span>
              </button>

              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  إغلاق
                </button>
              )}
            </div>
          </form>

          {/* 4. Concise Support Footer */}
          <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600">
              المبيعات واستلام كود التفعيل:
            </span>
            <a
              href="tel:01151586158"
              dir="ltr"
              className="inline-flex items-center gap-1.5 font-mono tabular-nums font-bold text-slate-900 hover:underline"
            >
              <PhoneCall className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              <span>01151586158</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
