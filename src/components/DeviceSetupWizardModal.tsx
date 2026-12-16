import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  Lock,
  Key,
  CheckCircle2,
  AlertCircle,
  Monitor,
  ShoppingCart,
  LayoutDashboard,
  ChefHat,
  Store,
  Copy,
  Check,
  Unlock,
  Package,
  Upload,
  CloudDownload,
  Loader2,
} from 'lucide-react';
import { BusinessActivityMode, AppDedicatedMode } from '../types';
import { getActiveSectorsCatalog } from '../data/sectorsCatalog';
import { getPinnedBuildSectorId } from '../sectors/manifests';
import { ModalShell, StatusIndicator } from './ui/SaasPrimitives';
import {
  DeviceLicenseState,
  verifyCustomerLicenseKey,
  verifySignedUnlockToken,
  saveActivatedCustomerLicense,
  getSavedLicenseState,
  saveDeviceSetupWizardLock,
  getLockedDeviceActivity,
  isDeviceSetupProvisioned,
  unlockDeviceSetupForReconfiguration,
  getCustomStoreNameForActivity,
  getActivityArabicTitle,
  syncCloudActivationForDevice,
} from '../utils/licenseManager';
import { getLuxurySectorTheme } from '../utils/sectorLuxuryTheme';
import { resolveCommissioningPin, setRolePinHash } from '../utils/securityEngine';

interface DeviceSetupWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  deviceSerial: string;
  currentBusinessType: BusinessActivityMode;
  currentSalonGender?: 'men_barber' | 'women_salon';
  currentStoreName?: string;
  currentDedicatedMode: AppDedicatedMode | null;
  licenseState: DeviceLicenseState;
  onCompleteSetup: (params: {
    activityMode: BusinessActivityMode;
    salonGenderMode: 'men_barber' | 'women_salon';
    dedicatedMode: AppDedicatedMode | null;
    customStoreName?: string;
    cleanStart: boolean;
    nextLicenseState: DeviceLicenseState;
  }) => void;
}

export const DeviceSetupWizardModal: React.FC<DeviceSetupWizardModalProps> = ({
  isOpen,
  onClose,
  deviceSerial,
  currentBusinessType,
  currentSalonGender = 'men_barber',
  currentStoreName = '',
  currentDedicatedMode,
  licenseState,
  onCompleteSetup,
}) => {
  const [selectedSector, setSelectedSector] = useState<BusinessActivityMode>(
    currentBusinessType
  );
  const [salonGender, setSalonGender] = useState<'men_barber' | 'women_salon'>(
    currentSalonGender
  );
  const [selectedRole, setSelectedRole] = useState<'full' | 'pos' | 'admin' | 'kds'>(
    currentDedicatedMode || 'full'
  );
  const [storeNameInput, setStoreNameInput] = useState<string>(
    getCustomStoreNameForActivity(currentBusinessType) || currentStoreName || ''
  );
  const [cleanStart, setCleanStart] = useState<boolean>(false);
  const [newAdminPinInput, setNewAdminPinInput] = useState<string>('');
  const [newCashierPinInput, setNewCashierPinInput] = useState<string>('');

  const [licenseKeyInput, setLicenseKeyInput] = useState<string>(
    licenseState.licenseKey || ''
  );
  const [showUnlockPanel, setShowUnlockPanel] = useState<boolean>(false);
  const [unlockTokenInput, setUnlockTokenInput] = useState<string>('');
  const [copiedSerial, setCopiedSerial] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [isSyncingCloud, setIsSyncingCloud] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const lockedActivity = getLockedDeviceActivity();
  const isProvisioned = isDeviceSetupProvisioned();
  // SECURITY (audit sector-pin): in a single-sector build the licence must activate this
  // build's sector only — a code for another sector is refused before anything is saved,
  // so activation can never re-point this copy to a different activity.
  const pinnedBuildSector = getPinnedBuildSectorId();
  const sectorCatalog = getActiveSectorsCatalog();
  const isPinnedBuild = pinnedBuildSector !== null;

  useEffect(() => {
    if (isOpen) {
      const normalized = pinnedBuildSector || lockedActivity || currentBusinessType;
      setSelectedSector(normalized);
      setSalonGender(currentSalonGender || 'men_barber');
      setSelectedRole(currentDedicatedMode || 'full');
      setStoreNameInput(
        getCustomStoreNameForActivity(normalized) ||
          currentStoreName ||
          ''
      );
      setLicenseKeyInput(licenseState.licenseKey || '');
      setShowUnlockPanel(false);
      setUnlockTokenInput('');
      setErrorMsg('');
      setSuccessMsg('');
    }
  }, [
    isOpen,
    currentBusinessType,
    currentSalonGender,
    currentDedicatedMode,
    currentStoreName,
    lockedActivity,
    licenseState.licenseKey,
  ]);

  if (!isOpen) return null;

  const supportsKds =
    selectedSector === 'restaurant_cafe' ||
    selectedSector === 'cafe_only' ||
    selectedSector === 'patisserie_sweets' ||
    selectedSector === 'coffee_mill_only';

  const handleCopySerial = () => {
    try {
      navigator.clipboard.writeText(deviceSerial);
      setCopiedSerial(true);
      setTimeout(() => setCopiedSerial(false), 2000);
    } catch (_e) {}
  };

  const finalizeSetupWithVerifiedLicense = (
    verifiedActivity: BusinessActivityMode,
    durationLabelAr: string,
    customerNameFromToken?: string,
    forcedSalonGender?: 'men_barber' | 'women_salon'
  ) => {
    const cleanStore = storeNameInput.trim() || customerNameFromToken || '';
    const resolvedSalonGender = forcedSalonGender || salonGender;
    if (forcedSalonGender) {
      setSalonGender(forcedSalonGender);
    }

    saveDeviceSetupWizardLock({
      activityMode: verifiedActivity,
      salonGenderMode: resolvedSalonGender,
      dedicatedRole: selectedRole,
      customStoreName: cleanStore || undefined,
      cleanStart,
    });

    // Audit S-04/M-01: the wizard used to accept the shipped factory codes (1234/2222/0000), so a
    // device could be commissioned with a PIN every manual already knows. Custom digits only.
    const adminPinCandidate = resolveCommissioningPin(newAdminPinInput);
    if (adminPinCandidate) setRolePinHash('admin', adminPinCandidate);
    const cashierPinCandidate = resolveCommissioningPin(newCashierPinInput);
    if (cashierPinCandidate) setRolePinHash('cashier', cashierPinCandidate);

    const nextLicense = getSavedLicenseState(verifiedActivity);
    const nextDedicated: AppDedicatedMode | null =
      selectedRole === 'full' ? null : selectedRole;

    setSelectedSector(verifiedActivity);
    setSuccessMsg(
      `تم تفعيل الترخيص وقفل هذا الجهاز نهائياً على قطاع «${getActivityArabicTitle(
        verifiedActivity
      )}» (${durationLabelAr})`
    );

    onCompleteSetup({
      activityMode: verifiedActivity,
      salonGenderMode: resolvedSalonGender,
      dedicatedMode: nextDedicated,
      customStoreName: cleanStore || undefined,
      cleanStart,
      nextLicenseState: nextLicense,
    });

    setTimeout(() => {
      onClose();
    }, 900);
  };

  const handleConfirmSetupAndLock = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const rawToken = licenseKeyInput.trim();
    if (!rawToken) {
      setErrorMsg(
        'يرجى إدخال كود التفعيل المعتمد أو رفع ملف الترخيص أو جلبه سحابياً.'
      );
      return;
    }

    const verification = verifyCustomerLicenseKey(deviceSerial, rawToken);
    if (!verification.valid || !verification.activityMode) {
      setErrorMsg(
        verification.errorMessage ||
          'كود التفعيل غير صحيح أو غير مطابق لسيريال هذا الجهاز.'
      );
      return;
    }

    if (pinnedBuildSector && verification.activityMode !== pinnedBuildSector) {
      setErrorMsg(
        'هذا الكود مخصص لقطاع آخر، ولا يفعّل نسخة هذا النشاط. يرجى طلب كود تفعيل لهذا النشاط من الدعم.'
      );
      return;
    }

    const normalizedToken = verification.normalizedToken || rawToken;
    const cleanStore =
      storeNameInput.trim() || verification.customerName || undefined;

    saveActivatedCustomerLicense(
      normalizedToken,
      verification.activityMode,
      cleanStore,
      verification.expiresAt,
      verification.durationLabelAr,
      verification.salonGenderMode
    );

    finalizeSetupWithVerifiedLicense(
      verification.activityMode,
      verification.durationLabelAr,
      verification.customerName,
      verification.salonGenderMode
    );
  };

  const handleCloudActivationInWizard = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setIsSyncingCloud(true);
    try {
      const res = await syncCloudActivationForDevice(deviceSerial, pinnedBuildSector || selectedSector);
      if (res.status === 'activated' && res.state && res.activityMode) {
        if (pinnedBuildSector && res.activityMode !== pinnedBuildSector) {
          setErrorMsg(
            'الترخيص السحابي لهذا الجهاز مخصص لقطاع آخر، ولا يفعّل نسخة هذا النشاط.'
          );
          return;
        }
        setLicenseKeyInput(res.state.licenseKey || '');
        finalizeSetupWithVerifiedLicense(
          res.activityMode,
          res.state.durationLabelAr,
          res.state.customerName,
          res.salonGenderMode
        );
      } else {
        setErrorMsg(
          res.message ||
            'لا يوجد ترخيص سحابي منشور لهذا السيريال أو الجهاز غير متصل.'
        );
      }
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleFileUploadInWizard = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setLicenseKeyInput(text.trim());
      setErrorMsg('');
    };
    reader.onerror = () => {
      setErrorMsg('تعذر قراءة ملف الترخيص المحدد.');
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleUnlockDeviceWithToken = () => {
    setErrorMsg('');
    setSuccessMsg('');
    const check = verifySignedUnlockToken(deviceSerial, unlockTokenInput);
    if (!check.valid) {
      setErrorMsg(
        check.errorMessage ||
          'رمز فك القفل المعتمد غير صحيح أو غير مخصص لهذا الجهاز.'
      );
      return;
    }
    unlockDeviceSetupForReconfiguration();
    setShowUnlockPanel(false);
    setUnlockTokenInput('');
    setSuccessMsg(
      'تم التحقق من الرمز المعتمد وفك قفل القطاع — يمكنك الآن تفعيل وتثبيت قطاع جديد.'
    );
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="معالج تأسيس وتجهيز الجهاز"
      subtitle="اربط الجهاز برخصة معتمدة وحدد وظيفة الشاشة لتثبيت المنظومة على نشاطك التجاري"
      icon={<ShieldCheck className="h-4 w-4" />}
      maxWidthClass="max-w-4xl"
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          <StatusIndicator
            tone={isProvisioned && lockedActivity ? 'success' : 'warning'}
            label={
              isProvisioned && lockedActivity
                ? `مقفول على: ${getActivityArabicTitle(lockedActivity)}`
                : 'وضع الإعداد والتأسيس الأولي'
            }
          />
          <button
            type="submit"
            form="device-setup-wizard-form"
            className="py-2.5 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-opacity cursor-pointer whitespace-nowrap"
          >
            <Lock className="h-4 w-4 shrink-0" />
            <span>تفعيل الشهادة وتثبيت الجهاز الآن</span>
          </button>
        </div>
      }
    >
      <form
        id="device-setup-wizard-form"
        onSubmit={handleConfirmSetupAndLock}
        className="space-y-5"
      >
        {/* DEVICE SERIAL BAR */}
        <div className="md3-card bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center font-mono font-bold text-xs shrink-0">
                ID
              </div>
              <div>
                <div className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                  سيريال هذا الجهاز (الرقم التعريفي للترخيص):
                </div>
                <div
                  dir="ltr"
                  className="font-mono font-extrabold text-sm sm:text-base text-[var(--md-sys-color-on-surface)] tracking-wider tabular-nums"
                >
                  {deviceSerial}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopySerial}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedSerial ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-emerald-700 dark:text-emerald-300">تم نسخ السيريال</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>نسخ السيريال</span>
                  </>
                )}
              </button>

              {isProvisioned && (
                <button
                  type="button"
                  onClick={() => {
                    setShowUnlockPanel((prev) => !prev);
                    setErrorMsg('');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                  title="فك قفل القطاع يتطلب رمز فك قفل معتمد صادر من الإدارة"
                >
                  <Unlock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  <span>فك القفل برمز معتمد</span>
                </button>
              )}
            </div>
          </div>

          {showUnlockPanel && isProvisioned && (
            <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] space-y-2">
              <label
                htmlFor="wizard-unlock-token"
                className="block text-xs font-bold text-amber-900 dark:text-amber-200"
              >
                أدخل رمز فك القفل المعتمد لإلغاء ربط القطاع وإعادة التأسيس:
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="wizard-unlock-token"
                  type="text"
                  dir="ltr"
                  spellCheck={false}
                  autoCapitalize="off"
                  value={unlockTokenInput}
                  onChange={(e) => {
                    setUnlockTokenInput(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="الصق رمز فك القفل المعتمد هنا..."
                  className="flex-1 h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-amber-300 dark:border-amber-700 px-3 text-xs font-mono font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-amber-600"
                />
                <button
                  type="button"
                  onClick={handleUnlockDeviceWithToken}
                  className="h-10 px-4 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  تحقق وفك القفل الآن
                </button>
              </div>
            </div>
          )}
        </div>

        {/* STEP 1: PREVIEW / SELECT BUSINESS SECTOR */}
        <div className="md3-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="h-6 w-6 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-bold flex items-center justify-center tabular-nums">
                1
              </span>
              <h3 className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                القطاع التجاري للجهاز (يُعتمد تلقائياً من شهادة الترخيص):
              </h3>
            </div>
            <StatusIndicator
              tone="success"
              label={`القطاع: ${getActivityArabicTitle(selectedSector)}`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {sectorCatalog.map((sec) => {
              const isSelected = selectedSector === sec.id;
              const luxTheme = getLuxurySectorTheme(
                sec.id as BusinessActivityMode,
                sec.id === 'beauty_salon' ? salonGender : undefined
              );
              return (
                <button
                  key={sec.id}
                  type="button"
                  disabled={isPinnedBuild}
                  onClick={() => {
                    if (isPinnedBuild) return;
                    setSelectedSector(sec.id as BusinessActivityMode);
                    if (
                      selectedRole === 'kds' &&
                      sec.id !== 'restaurant_cafe' &&
                      sec.id !== 'cafe_only' &&
                      sec.id !== 'patisserie_sweets' &&
                      sec.id !== 'coffee_mill_only'
                    ) {
                      setSelectedRole('full');
                    }
                  }}
                  className={`relative flex items-center gap-2.5 p-3 rounded-2xl border text-right transition-all cursor-pointer bg-[var(--md-sys-color-surface-container-lowest)] ${
                    isSelected
                      ? 'border-[#22D3EE] ring-2 ring-[#22D3EE]/40'
                      : `${luxTheme.border} opacity-90 hover:opacity-100`
                  }`}
                >
                  <span
                    className={`h-9 w-9 rounded-xl ${luxTheme.bgSoft} border ${luxTheme.border} flex items-center justify-center text-base shrink-0`}
                  >
                    {luxTheme.icon}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold leading-snug text-[var(--md-sys-color-on-surface)]">
                      {sec.labelAr}
                    </div>
                    <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] leading-snug mt-0.5">
                      منظومة متخصصة جاهزة للعمل
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

            {selectedSector === 'beauty_salon' && (
              <div className="pt-2 border-t border-[var(--md-sys-color-outline-variant)] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                  تخصص الصالون / البيوتي سنتر:
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSalonGender('men_barber')}
                    className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                      salonGender === 'men_barber'
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                        : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                    }`}
                  >
                    <span>صالون حلاقة وعناية رجالي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSalonGender('women_salon')}
                    className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                      salonGender === 'women_salon'
                        ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-500/50'
                        : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                    }`}
                  >
                    <span>كوافير وبيوتي سنتر حريمي</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* STEP 2: CHOOSE DEVICE SCREEN ROLE */}
          <div className="md3-card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="h-6 w-6 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-bold flex items-center justify-center tabular-nums">
                2
              </span>
              <h3 className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                اختر وظيفة هذا الجهاز (الشاشة التي يفتح عليها تلقائياً):
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedRole('full')}
                className={`p-3 rounded-2xl border text-right transition-colors cursor-pointer flex items-start gap-2.5 ${
                  selectedRole === 'full'
                    ? 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-emerald-500/60'
                    : 'bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                }`}
              >
                <Monitor className="h-5 w-5 shrink-0 mt-0.5 text-emerald-500" />
                <div>
                  <div className="text-xs font-bold">النظام الشامل (كاشير + إدارة)</div>
                  <div
                    className={`text-[10px] font-medium mt-0.5 ${
                      selectedRole === 'full' ? 'text-[var(--md-sys-color-on-surface-variant)]' : 'text-[var(--md-sys-color-on-surface-variant)]'
                    }`}
                  >
                    يتيح الدخول للكاشير أو لوحة المالك بكلمة السر
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedRole('pos')}
                className={`p-3 rounded-2xl border text-right transition-colors cursor-pointer flex items-start gap-2.5 ${
                  selectedRole === 'pos'
                    ? 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-emerald-500/60'
                    : 'bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                }`}
              >
                <ShoppingCart className="h-5 w-5 shrink-0 mt-0.5 text-amber-500" />
                <div>
                  <div className="text-xs font-bold">شاشة الكاشير فقط</div>
                  <div
                    className={`text-[10px] font-medium mt-0.5 ${
                      selectedRole === 'pos' ? 'text-[var(--md-sys-color-on-surface-variant)]' : 'text-[var(--md-sys-color-on-surface-variant)]'
                    }`}
                  >
                    مقفول على البيع فقط ويمنع فتح الإدارة
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedRole('admin')}
                className={`p-3 rounded-2xl border text-right transition-colors cursor-pointer flex items-start gap-2.5 ${
                  selectedRole === 'admin'
                    ? 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-emerald-500/60'
                    : 'bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                }`}
              >
                <LayoutDashboard className="h-5 w-5 shrink-0 mt-0.5 text-sky-500" />
                <div>
                  <div className="text-xs font-bold">شاشة المالك والإدارة فقط</div>
                  <div
                    className={`text-[10px] font-medium mt-0.5 ${
                      selectedRole === 'admin' ? 'text-[var(--md-sys-color-on-surface-variant)]' : 'text-[var(--md-sys-color-on-surface-variant)]'
                    }`}
                  >
                    مخصص لجهاز المدير أو اللابتوب الشخصي للمالك
                  </div>
                </div>
              </button>

              <button
                type="button"
                disabled={!supportsKds}
                onClick={() => supportsKds && setSelectedRole('kds')}
                className={`p-3 rounded-2xl border text-right transition-colors flex items-start gap-2.5 ${
                  !supportsKds
                    ? 'opacity-40 cursor-not-allowed bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)]'
                    : selectedRole === 'kds'
                    ? 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-emerald-500/60 cursor-pointer'
                    : 'bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] cursor-pointer'
                }`}
              >
                <ChefHat className="h-5 w-5 shrink-0 mt-0.5 text-orange-500" />
                <div>
                  <div className="text-xs font-bold">شاشة المطبخ والبار</div>
                  <div
                    className={`text-[10px] font-medium mt-0.5 ${
                      selectedRole === 'kds' ? 'text-slate-300' : 'text-[var(--md-sys-color-on-surface-variant)]'
                    }`}
                  >
                    {supportsKds
                      ? 'لعرض الطلبات لحظياً داخل المطبخ أو البار'
                      : 'متاح للمطاعم والكافيهات والحلواني'}
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* STEP 3: STORE NAME, INITIAL CATALOG & PINs */}
          <div className="md3-card p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="setup-store-name"
                className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5"
              >
                <Store className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>اسم المحل / النشاط التجاري للعميل (اختياري):</span>
              </label>
              <input
                id="setup-store-name"
                type="text"
                value={storeNameInput}
                onChange={(e) => setStoreNameInput(e.target.value)}
                placeholder="مثال: كافيه وبن السلطان / ماركت البركة..."
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-xs sm:text-sm font-medium text-[var(--md-sys-color-on-surface)] focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
              />
              <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                يظهر هذا الاسم تلقائياً في شاشة تسجيل الدخول وعلى إيصال الطباعة الحرارية
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                <Package className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>حالة الأصناف والمنتجات عند التأسيس:</span>
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCleanStart(false)}
                  className={`h-10 px-3 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
                    !cleanStart
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-600 dark:border-emerald-500 text-emerald-900 dark:text-emerald-200'
                      : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                  }`}
                >
                  تحميل أصناف القطاع الجاهزة
                </button>
                <button
                  type="button"
                  onClick={() => setCleanStart(true)}
                  className={`h-10 px-3 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
                    cleanStart
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-600 dark:border-amber-500 text-amber-900 dark:text-amber-200'
                      : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                  }`}
                >
                  بدء فارغ تماماً بدون أصناف
                </button>
              </div>
            </div>

            <div className="md:col-span-2 pt-3 border-t border-[var(--md-sys-color-outline-variant)] grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="setup-admin-pin"
                  className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface)] mb-1"
                >
                  تعيين كلمة سر جديدة للمالك/المدير عند التأسيس (اختياري):
                </label>
                <input
                  id="setup-admin-pin"
                  type="password"
                  dir="ltr"
                  maxLength={8}
                  value={newAdminPinInput}
                  onChange={(e) => setNewAdminPinInput(e.target.value.replace(/\D/g, ''))}
                  aria-invalid={newAdminPinInput.trim().length > 0 && resolveCommissioningPin(newAdminPinInput) === null}
                  placeholder="اتركه فارغاً للإبقاء على كلمة السر الحالية"
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-mono font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                />
              </div>
              <div>
                <label
                  htmlFor="setup-cashier-pin"
                  className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface)] mb-1"
                >
                  تعيين كلمة سر جديدة للكاشير عند التأسيس (اختياري):
                </label>
                <input
                  id="setup-cashier-pin"
                  type="password"
                  dir="ltr"
                  maxLength={8}
                  value={newCashierPinInput}
                  onChange={(e) => setNewCashierPinInput(e.target.value.replace(/\D/g, ''))}
                  aria-invalid={newCashierPinInput.trim().length > 0 && resolveCommissioningPin(newCashierPinInput) === null}
                  placeholder="اتركه فارغاً للإبقاء على كلمة السر الحالية"
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-mono font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                />
              </div>
            </div>
          </div>

          <div className="md3-card border-emerald-600/40 dark:border-emerald-500/40 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-6 w-6 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-bold flex items-center justify-center tabular-nums">
                  3
                </span>
                <h3 className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                  التفعيل المعتمد وتثبيت الجهاز:
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isSyncingCloud}
                  onClick={handleCloudActivationInWizard}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSyncingCloud ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  ) : (
                    <CloudDownload className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>جلب التفعيل السحابي لهذا السيريال</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5 shrink-0" />
                  <span>رفع ملف الترخيص</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".hesbalic,.txt,.json"
                  onChange={handleFileUploadInWizard}
                  className="hidden"
                />
              </div>
            </div>

            <div className="space-y-2 bg-[var(--md-sys-color-surface-container-low)] p-3.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
              <label
                htmlFor="setup-license-key"
                className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]"
              >
                كود التفعيل المعتمد (يتعرف تلقائياً على النشاط ويثبّته):
              </label>
              <div className="relative">
                <Key className="absolute right-3 top-3 h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <textarea
                  id="setup-license-key"
                  rows={2}
                  dir="ltr"
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  value={licenseKeyInput}
                  onChange={(e) => {
                    setLicenseKeyInput(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="الصق كود التفعيل المعتمد هنا..."
                  className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] pr-9 pl-4 py-2.5 text-xs font-mono font-semibold text-[var(--md-sys-color-on-surface)] break-all focus:outline-none focus:border-[var(--md-sys-color-primary)] resize-none"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 px-3.5 py-2.5 text-xs font-bold text-rose-800 dark:text-rose-200">
                <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-3.5 py-2.5 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}
          </div>
      </form>
    </ModalShell>
  );
};
