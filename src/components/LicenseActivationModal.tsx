import React, { useRef, useState } from 'react';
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
  Upload,
  CloudDownload,
  Loader2,
} from 'lucide-react';
import {
  DeviceLicenseState,
  verifyCustomerLicenseKey,
  saveActivatedCustomerLicense,
  getActivityArabicTitle,
  syncCloudActivationForDevice,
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
  onOpenSetupWizard?: () => void;
}

export const LicenseActivationModal: React.FC<LicenseActivationModalProps> = ({
  isOpen,
  onClose,
  licenseState,
  onActivated,
  onUpdateLicenseState,
  currentBusinessType = 'restaurant_cafe',
  onSelectBusinessType,
}) => {
  const [inputKey, setInputKey] = useState<string>(licenseState.licenseKey || '');
  const [customerNameInput, setCustomerNameInput] = useState<string>(
    licenseState.customerName || ''
  );
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [copiedSerial, setCopiedSerial] = useState<boolean>(false);
  const [activatedSuccessMsg, setActivatedSuccessMsg] = useState<string>('');
  const [isSyncingCloudLic, setIsSyncingCloudLic] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const notifyLicenseChange = (
    nextState: DeviceLicenseState,
    activity: BusinessActivityMode
  ) => {
    if (onActivated) onActivated(nextState, activity);
    if (onUpdateLicenseState) onUpdateLicenseState(nextState);
  };

  const applyVerifiedToken = (rawTokenOrJson: string) => {
    setErrorMsg('');
    setActivatedSuccessMsg('');

    const result = verifyCustomerLicenseKey(
      licenseState.deviceSerial,
      rawTokenOrJson
    );
    if (result.valid && result.activityMode) {
      const normalizedToken = result.normalizedToken || rawTokenOrJson.trim();
      const resolvedCustomerName =
        customerNameInput.trim() || result.customerName || undefined;

      saveActivatedCustomerLicense(
        normalizedToken,
        result.activityMode,
        resolvedCustomerName,
        result.expiresAt,
        result.durationLabelAr
      );

      if (onSelectBusinessType) {
        onSelectBusinessType(result.activityMode);
      }

      const nextState: DeviceLicenseState = {
        ...licenseState,
        isActivated: true,
        licenseKey: normalizedToken,
        provisionedActivity: result.activityMode,
        customerName: resolvedCustomerName,
        isTrialExpired: false,
        expiresAt: result.expiresAt,
        licenseDaysLeft: result.daysLeft,
        isLicenseExpired: false,
        durationLabelAr: result.durationLabelAr,
      };

      setInputKey(normalizedToken);
      if (resolvedCustomerName && !customerNameInput.trim()) {
        setCustomerNameInput(resolvedCustomerName);
      }

      const actName = getActivityArabicTitle(result.activityMode);
      setActivatedSuccessMsg(
        `تم تفعيل الترخيص بنجاح لنشاط: «${actName}» (${result.durationLabelAr})`
      );
      notifyLicenseChange(nextState, result.activityMode);
    } else {
      setErrorMsg(
        result.errorMessage ||
          'كود التفعيل غير صحيح أو التوقيع الرقمي غير مطابق لسيريال هذا الجهاز.'
      );
    }
  };

  const handleCopySerial = () => {
    try {
      navigator.clipboard.writeText(licenseState.deviceSerial);
      setCopiedSerial(true);
      setTimeout(() => setCopiedSerial(false), 2000);
    } catch (_e) {}
  };

  const handleActivate = (e: React.FormEvent) => {
    e.preventDefault();
    applyVerifiedToken(inputKey.trim());
  };

  const handleLicenseFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      applyVerifiedToken(content);
    };
    reader.onerror = () => {
      setErrorMsg('تعذر قراءة ملف الترخيص المحدد (.hesbalic).');
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleCloudActivationSync = async () => {
    setErrorMsg('');
    setActivatedSuccessMsg('');
    setIsSyncingCloudLic(true);
    try {
      const res = await syncCloudActivationForDevice(
        licenseState.deviceSerial,
        currentBusinessType
      );
      if (res.status === 'activated' && res.state && res.activityMode) {
        if (onSelectBusinessType) {
          onSelectBusinessType(res.activityMode);
        }
        setInputKey(res.state.licenseKey || '');
        if (res.state.customerName && !customerNameInput.trim()) {
          setCustomerNameInput(res.state.customerName);
        }
        setActivatedSuccessMsg(
          res.message || 'تم جلب وتفعيل الترخيص السحابي بنجاح.'
        );
        notifyLicenseChange(res.state, res.activityMode);
      } else if (res.status === 'revoked' && res.state) {
        notifyLicenseChange(res.state, currentBusinessType);
        setErrorMsg(res.message || 'تم إيقاف هذا الترخيص سحابياً.');
      } else {
        setErrorMsg(
          res.message ||
            'لا يوجد ترخيص سحابي منشور لهذا السيريال أو الجهاز غير متصل بالإنترنت.'
        );
      }
    } finally {
      setIsSyncingCloudLic(false);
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
        {/* Enterprise Header */}
        <div className="bg-slate-900 px-5 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-400 shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">
                تفعيل وترخيص المنظومة (Ed25519)
              </h2>
              <p className="text-xs text-slate-300 font-medium">
                أدخل التوكن الموقّع أو ارفع ملف (.hesbalic) أو فعّل سحابياً
              </p>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              aria-label="إغلاق نافذة الترخيص"
              onClick={onClose}
              className="rounded-lg bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors shrink-0 cursor-pointer"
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
                      )}» — يرجى التجديد`
                    : `النسخة بانتظار التفعيل الموقّع لقطاع «${getActivityArabicTitle(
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
                  className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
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
                  className="py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span>تحميل المنظومة الكاملة المفعلة (.html)</span>
                </button>
              </div>
            </div>
          )}

          {/* 2. Device Serial Box + Quick Cloud Check */}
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
                className="flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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

            {/* 1-Click Cloud Activation + Offline .hesbalic File Upload */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={isSyncingCloudLic}
                onClick={handleCloudActivationSync}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-800 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSyncingCloudLic ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : (
                  <CloudDownload className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>التحقق والتفعيل السحابي التلقائي</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                <span>استيراد ملف ترخيص (.hesbalic)</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".hesbalic,.txt,.json"
                onChange={handleLicenseFileUpload}
                className="hidden"
              />
            </div>
          </div>

          {/* 3. Signed License Token Activation Form (Case-Preserving Base64url!) */}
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
                كود التفعيل الموقّع رقمياً (HSB2 Token):
              </label>
              <textarea
                id="license-key-input"
                rows={2}
                dir="ltr"
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                value={inputKey}
                onChange={(e) => {
                  setInputKey(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="HSB2.<payload>.<signature>"
                className="w-full rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 font-mono text-xs font-semibold text-slate-900 break-all focus:outline-none focus:border-slate-900 focus:bg-white resize-none"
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
                className="flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 py-3 px-4 text-xs sm:text-sm font-semibold text-white transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Key className="h-4 w-4 shrink-0" />
                <span>تفعيل الترخيص الآن</span>
              </button>

              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
