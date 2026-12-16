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
import { BusinessActivityMode } from '../types';
import { StatusIndicator } from './ui/SaasPrimitives';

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
  onSelectBusinessType?: (
    mode: BusinessActivityMode,
    salonGenderOverride?: 'men_barber' | 'women_salon' | 'both'
  ) => void;
  onOpenSetupWizard?: () => void;
  onOpenSaasPortal?: () => void;
}

export const LicenseActivationModal: React.FC<LicenseActivationModalProps> = ({
  isOpen,
  onClose,
  licenseState,
  onActivated,
  onUpdateLicenseState,
  currentBusinessType = 'restaurant_cafe',
  onSelectBusinessType,
  onOpenSaasPortal,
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
        result.durationLabelAr,
        result.salonGenderMode
      );

      if (onSelectBusinessType) {
        onSelectBusinessType(result.activityMode, result.salonGenderMode);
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
          'كود التفعيل غير صحيح أو غير مطابق لسيريال هذا الجهاز.'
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
      setErrorMsg('تعذر قراءة ملف الترخيص المحدد.');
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
          onSelectBusinessType(res.activityMode, res.salonGenderMode);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4 backdrop-blur-[3px] overflow-y-auto"
      onClick={() => onClose?.()}
      dir="rtl"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تفعيل وترخيص المنظومة"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-2xl overflow-hidden my-auto"
      >
        {/* MD3 Contrast Header */}
        <div className="bg-[var(--md-sys-color-surface-container-lowest)] px-5 py-4 flex items-center justify-between text-[var(--md-sys-color-on-surface)] border-b border-[var(--md-sys-color-outline-variant)]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--md-sys-color-primary-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-primary-container)] shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)]">
                تفعيل وترخيص المنظومة
              </h2>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
                أدخل كود التفعيل أو ارفع ملف الترخيص أو فعّل سحابياً
              </p>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              aria-label="إغلاق نافذة الترخيص"
              onClick={onClose}
              className="h-8 w-8 rounded-full bg-[#162032] border border-white/10 text-slate-300 hover:bg-slate-800 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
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
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
                : licenseState.isLicenseExpired || licenseState.isTrialExpired
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-200'
                : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
            }`}
          >
            <div className="flex items-center gap-3">
              {licenseState.isActivated ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle
                  className={`h-6 w-6 shrink-0 ${
                    licenseState.isLicenseExpired || licenseState.isTrialExpired
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-amber-600 dark:text-amber-400'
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
                    : `النسخة بانتظار التفعيل المعتمد لقطاع «${getActivityArabicTitle(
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
                <span className="px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold shrink-0 font-mono tabular-nums whitespace-nowrap">
                  متبقي {licenseState.licenseDaysLeft} يوم
                </span>
              )}
          </div>

          {activatedSuccessMsg && (
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{activatedSuccessMsg}</span>
            </div>
          )}

          {(licenseState.isActivated || activatedSuccessMsg) && (
            <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-200 p-4 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between gap-2 text-xs font-bold">
              <span>
                الترخيص محمي ومربوط بنشاط «
                {getActivityArabicTitle(
                  licenseState.provisionedActivity || currentBusinessType
                )}
                » ويعمل محلياً على هذا الجهاز بالكامل.
              </span>
              <StatusIndicator tone="success" label="مفعل دائماً" />
            </div>
          )}

          {/* 2. Device Serial Box + Quick Cloud Check */}
          <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                سيريال الجهاز الخاص بك:
              </span>
              <a
                href={`https://wa.me/201151586158?text=${encodeURIComponent(
                  `السلام عليكم م/ محمد نبيل، أرغب في استلام كود تفعيل منظومة حِسبة.\nسيريال الجهاز: ${licenseState.deviceSerial}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline font-semibold whitespace-nowrap shrink-0"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                <span>إرسال السيريال واتساب</span>
              </a>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5">
              <span
                className="font-mono tabular-nums text-base sm:text-lg font-bold tracking-widest text-[var(--md-sys-color-on-surface)] select-all"
                dir="ltr"
              >
                {licenseState.deviceSerial}
              </span>
              <button
                type="button"
                onClick={handleCopySerial}
                className="h-9 flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 px-4 text-xs font-semibold text-[var(--md-sys-color-on-primary)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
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
                className="h-10 inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 px-4 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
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
                className="h-10 inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] px-4 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 shrink-0 text-[var(--md-sys-color-on-surface-variant)]" />
                <span>استيراد ملف الترخيص</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".hesbalic,.txt,.json"
                onChange={handleLicenseFileUpload}
                className="hidden"
              />
            </div>

            {onOpenSaasPortal && (
              <button
                type="button"
                onClick={onOpenSaasPortal}
                className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] px-4 text-xs font-extrabold transition-colors cursor-pointer"
              >
                <Key className="h-3.5 w-3.5 shrink-0" />
                <span>طلب اشتراك وتجديد الترخيص (InstaPay / فودافون كاش)</span>
              </button>
            )}
          </div>

          {/* 3. Signed License Token Activation Form (Case-Preserving Base64url!) */}
          <form onSubmit={handleActivate} className="space-y-3">
            <div>
              <label
                htmlFor="license-customer-name"
                className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)] mb-1.5"
              >
                اسم المتجر / المنشأة (اختياري):
              </label>
              <input
                id="license-customer-name"
                type="text"
                value={customerNameInput}
                onChange={(e) => setCustomerNameInput(e.target.value)}
                placeholder="مثال: كافيه ومطعم رويال"
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-xs font-medium text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)] focus:bg-[var(--md-sys-color-surface-container-lowest)]"
              />
            </div>

            <div>
              <label
                htmlFor="license-key-input"
                className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)] mb-1.5"
              >
                كود التفعيل المعتمد:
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
                placeholder="الصق كود التفعيل المعتمد هنا..."
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5 font-mono text-xs font-semibold text-[var(--md-sys-color-on-surface)] break-all focus:outline-none focus:border-[var(--md-sys-color-primary)] focus:bg-[var(--md-sys-color-surface-container-lowest)] resize-none"
              />
              {errorMsg && (
                <p className="mt-1.5 text-xs text-rose-700 dark:text-rose-400 font-semibold">
                  {errorMsg}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                className="flex-1 h-11 rounded-full bg-emerald-600 hover:bg-emerald-700 px-5 text-xs sm:text-sm font-semibold text-white transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Key className="h-4 w-4 shrink-0" />
                <span>تفعيل الترخيص الآن</span>
              </button>

              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="h-11 px-5 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  إغلاق
                </button>
              )}
            </div>
          </form>

          {/* 4. Concise Support Footer */}
          <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-4 py-3 flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              المبيعات واستلام كود التفعيل:
            </span>
            <a
              href="tel:01151586158"
              dir="ltr"
              className="inline-flex items-center gap-1.5 font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] hover:underline"
            >
              <PhoneCall className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>01151586158</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
