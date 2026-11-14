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
  SlidersHorizontal,
  Download,
  Copy,
  Check,
  Unlock,
  X,
  Package,
  Upload,
  CloudDownload,
  Loader2,
} from 'lucide-react';
import { BusinessActivityMode, AppDedicatedMode } from '../types';
import {
  ALL_12_SECTORS_CATALOG,
  downloadWindowsDesktopAppInstaller,
} from '../utils/standaloneKeygenBuilder';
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
import { setRolePinHash } from '../utils/securityEngine';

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
    currentBusinessType === 'general_commercial' ? 'gym_fitness' : currentBusinessType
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
  const [isDownloadingInstaller, setIsDownloadingInstaller] = useState<boolean>(false);
  const [isSyncingCloud, setIsSyncingCloud] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const lockedActivity = getLockedDeviceActivity();
  const isProvisioned = isDeviceSetupProvisioned();

  useEffect(() => {
    if (isOpen) {
      const normalized =
        currentBusinessType === 'general_commercial'
          ? 'gym_fitness'
          : currentBusinessType;
      setSelectedSector(lockedActivity || normalized);
      setSalonGender(currentSalonGender || 'men_barber');
      setSelectedRole(currentDedicatedMode || 'full');
      setStoreNameInput(
        getCustomStoreNameForActivity(lockedActivity || normalized) ||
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
    customerNameFromToken?: string
  ) => {
    const cleanStore = storeNameInput.trim() || customerNameFromToken || '';

    saveDeviceSetupWizardLock({
      activityMode: verifiedActivity,
      salonGenderMode: salonGender,
      dedicatedRole: selectedRole,
      customStoreName: cleanStore || undefined,
      cleanStart,
    });

    if (newAdminPinInput.trim().length >= 4) {
      setRolePinHash('admin', newAdminPinInput.trim());
    }
    if (newCashierPinInput.trim().length >= 4) {
      setRolePinHash('cashier', newCashierPinInput.trim());
    }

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
      salonGenderMode: salonGender,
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
        'يرجى إدخال كود التفعيل الموقّع (HSB2....) أو رفع ملف الترخيص (.hesbalic) أو جلبه سحابياً.'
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

    const normalizedToken = verification.normalizedToken || rawToken;
    const cleanStore =
      storeNameInput.trim() || verification.customerName || undefined;

    saveActivatedCustomerLicense(
      normalizedToken,
      verification.activityMode,
      cleanStore,
      verification.expiresAt,
      verification.durationLabelAr
    );

    finalizeSetupWithVerifiedLicense(
      verification.activityMode,
      verification.durationLabelAr,
      verification.customerName
    );
  };

  const handleCloudActivationInWizard = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setIsSyncingCloud(true);
    try {
      const res = await syncCloudActivationForDevice(deviceSerial, selectedSector);
      if (res.status === 'activated' && res.state && res.activityMode) {
        setLicenseKeyInput(res.state.licenseKey || '');
        finalizeSetupWithVerifiedLicense(
          res.activityMode,
          res.state.durationLabelAr,
          res.state.customerName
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
      setErrorMsg('تعذر قراءة ملف الترخيص المحدد (.hesbalic).');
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
          'توكن فك القفل الموقّع (HSB2U....) غير صحيح أو غير مخصص لهذا الجهاز.'
      );
      return;
    }
    unlockDeviceSetupForReconfiguration();
    setShowUnlockPanel(false);
    setUnlockTokenInput('');
    setSuccessMsg(
      'تم التحقق من التوقيع الرقمي وفك قفل القطاع — يمكنك الآن تفعيل وتثبيت قطاع جديد.'
    );
  };

  const handleDownloadSectorInstaller = async () => {
    setIsDownloadingInstaller(true);
    try {
      const roleArg =
        selectedRole === 'pos'
          ? 'pos_only'
          : selectedRole === 'admin'
          ? 'admin_only'
          : selectedRole === 'kds'
          ? 'kds_only'
          : 'all';
      await downloadWindowsDesktopAppInstaller(
        selectedSector,
        window.location.origin,
        cleanStart,
        salonGender,
        roleArg
      );
    } finally {
      setIsDownloadingInstaller(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4 backdrop-blur-[2px] overflow-y-auto"
      dir="rtl"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="device-setup-wizard-title"
        className="w-full max-w-4xl rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden my-auto max-h-[95vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* TOP HEADER */}
        <div className="bg-white text-slate-900 px-5 py-4 flex items-center justify-between gap-3 shrink-0 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="device-setup-wizard-title"
                  className="text-sm sm:text-base font-bold text-slate-900"
                >
                  معالج تأسيس وقفل القطاع للجهاز (Setup Wizard)
                </h2>
                {isProvisioned && lockedActivity ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 whitespace-nowrap shrink-0">
                    <Lock className="h-3 w-3" />
                    مقفول على: {getActivityArabicTitle(lockedActivity)}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 whitespace-nowrap shrink-0">
                    <SlidersHorizontal className="h-3 w-3" />
                    إعداد لأول مرة
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-slate-600 font-medium mt-0.5">
                اربط الجهاز بترخيص موقّع رقمياً وحدد وظيفة الشاشة ليتم قفل المنظومة عليه بدون رجوع لأي نشاط آخر
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق معالج تأسيس الجهاز"
            className="h-9 w-9 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
            title="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* BODY */}
        <form
          onSubmit={handleConfirmSetupAndLock}
          className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 bg-slate-50"
        >
          {/* DEVICE SERIAL BAR */}
          <div className="rounded-xl bg-white border border-slate-200 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-lg bg-slate-900 text-emerald-400 flex items-center justify-center font-mono font-bold text-xs shrink-0">
                  ID
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-500">
                    سيريال هذا الجهاز (بصمة الهاردوير للترخيص):
                  </div>
                  <div
                    dir="ltr"
                    className="font-mono font-bold text-sm sm:text-base text-slate-900 tracking-wider tabular-nums"
                  >
                    {deviceSerial}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySerial}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedSerial ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">تم نسخ السيريال</span>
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
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 px-3 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                    title="فك قفل القطاع يتطلب توكن فك قفل موقّع (HSB2U) صادر من المطور"
                  >
                    <Unlock className="h-3.5 w-3.5 text-amber-600" />
                    <span>فك القفل بتوكن موقّع</span>
                  </button>
                )}
              </div>
            </div>

            {showUnlockPanel && isProvisioned && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <label
                  htmlFor="wizard-unlock-token"
                  className="block text-xs font-bold text-amber-900"
                >
                  أدخل توكن فك القفل الموقّع (HSB2U....) لإلغاء ربط القطاع وإعادة التأسيس:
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
                    placeholder="HSB2U.<payload>.<signature>"
                    className="flex-1 rounded-lg bg-slate-50 border border-amber-300 px-3 py-2 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:border-amber-600"
                  />
                  <button
                    type="button"
                    onClick={handleUnlockDeviceWithToken}
                    className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    تحقق وفك القفل الآن
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* STEP 1: PREVIEW / SELECT BUSINESS SECTOR */}
          <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-6 w-6 rounded-md bg-emerald-600 text-white text-xs font-bold flex items-center justify-center tabular-nums">
                  1
                </span>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  القطاع التجاري للجهاز (يُعتمد تلقائياً من شهادة الترخيص الموقّعة):
                </h3>
              </div>
              <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md whitespace-nowrap shrink-0">
                القطاع: {getActivityArabicTitle(selectedSector)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {ALL_12_SECTORS_CATALOG.map((sec) => {
                const isSelected = selectedSector === sec.id;
                const luxTheme = getLuxurySectorTheme(
                  sec.id as BusinessActivityMode,
                  sec.id === 'beauty_salon' ? salonGender : undefined
                );
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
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
                    className={`relative flex items-center gap-2.5 p-3 rounded-xl border text-right transition-colors cursor-pointer bg-slate-900 ${
                      isSelected
                        ? `${luxTheme.border} ring-2 ring-emerald-500`
                        : `${luxTheme.border} opacity-85 hover:opacity-100`
                    }`}
                  >
                    <span
                      className="absolute top-2.5 left-2.5 h-2 w-2 rounded-full"
                      style={{
                        backgroundColor: luxTheme.dot,
                      }}
                    />

                    <span
                      className={`h-9 w-9 rounded-lg ${luxTheme.bgSoft} border ${luxTheme.border} flex items-center justify-center text-base shrink-0`}
                    >
                      {luxTheme.icon}
                    </span>

                    <div className="min-w-0 flex-1 pl-2">
                      <div className="text-[11px] sm:text-xs font-bold leading-tight truncate text-white">
                        {sec.labelAr}
                      </div>
                      <div className="text-[10px] text-slate-300 truncate mt-0.5">
                        منظومة متخصصة جاهزة للعمل
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedSector === 'beauty_salon' && (
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">
                  تخصص الصالون / البيوتي سنتر:
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSalonGender('men_barber')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                      salonGender === 'men_barber'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span>صالون حلاقة وعناية رجالي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSalonGender('women_salon')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                      salonGender === 'women_salon'
                        ? 'bg-slate-900 text-rose-300 border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span>كوافير وبيوتي سنتر حريمي</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* STEP 2: CHOOSE DEVICE SCREEN ROLE */}
          <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="h-6 w-6 rounded-md bg-emerald-600 text-white text-xs font-bold flex items-center justify-center tabular-nums">
                2
              </span>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                اختر وظيفة هذا الجهاز (الشاشة التي يفتح عليها تلقائياً):
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedRole('full')}
                className={`p-3 rounded-xl border text-right transition-colors cursor-pointer flex items-start gap-2.5 ${
                  selectedRole === 'full'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                }`}
              >
                <Monitor className="h-5 w-5 shrink-0 mt-0.5 text-emerald-500" />
                <div>
                  <div className="text-xs font-bold">النظام الشامل (كاشير + إدارة)</div>
                  <div
                    className={`text-[10px] font-medium mt-0.5 ${
                      selectedRole === 'full' ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    يتيح الدخول للكاشير أو لوحة المالك بكلمة السر
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedRole('pos')}
                className={`p-3 rounded-xl border text-right transition-colors cursor-pointer flex items-start gap-2.5 ${
                  selectedRole === 'pos'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                }`}
              >
                <ShoppingCart className="h-5 w-5 shrink-0 mt-0.5 text-amber-500" />
                <div>
                  <div className="text-xs font-bold">شاشة الكاشير فقط (POS Only)</div>
                  <div
                    className={`text-[10px] font-medium mt-0.5 ${
                      selectedRole === 'pos' ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    مقفول على البيع فقط ويمنع فتح الإدارة
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedRole('admin')}
                className={`p-3 rounded-xl border text-right transition-colors cursor-pointer flex items-start gap-2.5 ${
                  selectedRole === 'admin'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                }`}
              >
                <LayoutDashboard className="h-5 w-5 shrink-0 mt-0.5 text-sky-500" />
                <div>
                  <div className="text-xs font-bold">شاشة المالك والإدارة فقط</div>
                  <div
                    className={`text-[10px] font-medium mt-0.5 ${
                      selectedRole === 'admin' ? 'text-slate-300' : 'text-slate-500'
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
                className={`p-3 rounded-xl border text-right transition-colors flex items-start gap-2.5 ${
                  !supportsKds
                    ? 'opacity-40 cursor-not-allowed bg-slate-100 border-slate-200 text-slate-400'
                    : selectedRole === 'kds'
                    ? 'bg-slate-900 text-white border-slate-900 cursor-pointer'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200 cursor-pointer'
                }`}
              >
                <ChefHat className="h-5 w-5 shrink-0 mt-0.5 text-orange-500" />
                <div>
                  <div className="text-xs font-bold">شاشة المطبخ والبار (KDS)</div>
                  <div
                    className={`text-[10px] font-medium mt-0.5 ${
                      selectedRole === 'kds' ? 'text-slate-300' : 'text-slate-500'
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
          <div className="rounded-xl bg-white border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="setup-store-name"
                className="text-xs font-bold text-slate-800 flex items-center gap-1.5"
              >
                <Store className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>اسم المحل / النشاط التجاري للعميل (اختياري):</span>
              </label>
              <input
                id="setup-store-name"
                type="text"
                value={storeNameInput}
                onChange={(e) => setStoreNameInput(e.target.value)}
                placeholder="مثال: كافيه وبن السلطان / ماركت البركة..."
                className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-600"
              />
              <p className="text-[11px] font-medium text-slate-500">
                يظهر هذا الاسم تلقائياً في شاشة تسجيل الدخول وعلى إيصال الطباعة الحرارية
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Package className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>حالة الأصناف والمنتجات عند التأسيس:</span>
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCleanStart(false)}
                  className={`py-2.5 px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                    !cleanStart
                      ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  تحميل أصناف القطاع الجاهزة
                </button>
                <button
                  type="button"
                  onClick={() => setCleanStart(true)}
                  className={`py-2.5 px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                    cleanStart
                      ? 'bg-amber-50 border-amber-600 text-amber-900'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  بدء فارغ تماماً بدون أصناف
                </button>
              </div>
            </div>

            <div className="md:col-span-2 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="setup-admin-pin"
                  className="block text-[11px] font-bold text-slate-800 mb-1"
                >
                  تعيين PIN جديد للمالك/المدير عند التأسيس (اختياري - يُخزن كبصمة مشفرة فقط):
                </label>
                <input
                  id="setup-admin-pin"
                  type="password"
                  dir="ltr"
                  maxLength={8}
                  value={newAdminPinInput}
                  onChange={(e) => setNewAdminPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="اتركه فارغاً للإبقاء على البصمة الحالية"
                  className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-600"
                />
              </div>
              <div>
                <label
                  htmlFor="setup-cashier-pin"
                  className="block text-[11px] font-bold text-slate-800 mb-1"
                >
                  تعيين PIN جديد للكاشير عند التأسيس (اختياري - يُخزن كبصمة مشفرة فقط):
                </label>
                <input
                  id="setup-cashier-pin"
                  type="password"
                  dir="ltr"
                  maxLength={8}
                  value={newCashierPinInput}
                  onChange={(e) => setNewCashierPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="اتركه فارغاً للإبقاء على البصمة الحالية"
                  className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-600"
                />
              </div>
            </div>
          </div>

          {/* STEP 4: ED25519 SIGNED ACTIVATION & LOCK */}
          <div className="rounded-xl bg-white border border-emerald-600/40 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-6 w-6 rounded-md bg-emerald-600 text-white text-xs font-bold flex items-center justify-center tabular-nums">
                  3
                </span>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  التفعيل الرقمي الموقّع (Ed25519) وقفل الجهاز:
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isSyncingCloud}
                  onClick={handleCloudActivationInWizard}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5 shrink-0" />
                  <span>رفع ملف (.hesbalic)</span>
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

            <div className="space-y-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <label
                htmlFor="setup-license-key"
                className="block text-xs font-bold text-slate-800"
              >
                كود التفعيل الموقّع من سلطة التراخيص (يتعرف تلقائياً على القطاع ويقفله):
              </label>
              <div className="relative">
                <Key className="absolute right-3 top-3 h-4 w-4 text-emerald-600" />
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
                  placeholder="HSB2.<payload>.<signature>"
                  className="w-full rounded-lg bg-white border border-slate-300 pr-9 pl-4 py-2.5 text-xs font-mono font-semibold text-slate-900 break-all focus:outline-none focus:border-emerald-600 resize-none"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-800">
                <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* ACTION BUTTONS */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
              <button
                type="submit"
                className="flex-1 py-3 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Lock className="h-4 w-4 shrink-0" />
                <span>تفعيل الشهادة وتثبيت الجهاز الآن</span>
              </button>

              <button
                type="button"
                disabled={isDownloadingInstaller}
                onClick={handleDownloadSectorInstaller}
                className="py-3 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                title="تحميل معالج تسطيب الويندوز (.EXE Setup Wizard) لاختيار الـ 12 قطاع ونوع الشاشة"
              >
                <Download className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>
                  {isDownloadingInstaller
                    ? 'جاري تجهيز مُسطّب الـ .EXE...'
                    : 'تحميل مُسطّب الويندوز (.EXE) للـ 12 قطاع والشاشات'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
