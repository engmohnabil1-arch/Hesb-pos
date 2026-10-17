import React, { useState, useEffect } from 'react';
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
  Sparkles,
  Download,
  Copy,
  Check,
  Unlock,
  X,
  Eye,
  EyeOff,
  Package,
} from 'lucide-react';
import { BusinessActivityMode, AppDedicatedMode } from '../types';
import {
  ALL_12_SECTORS_CATALOG,
  downloadWindowsDesktopAppInstaller,
} from '../utils/standaloneKeygenBuilder';
import {
  DeviceLicenseState,
  verifyDeveloperPasswordOnly,
  verifyCustomerLicenseKey,
  generateCustomerLicenseKey,
  saveActivatedCustomerLicense,
  getSavedLicenseState,
  saveDeviceSetupWizardLock,
  getLockedDeviceActivity,
  isDeviceSetupProvisioned,
  unlockDeviceSetupForReconfiguration,
  getCustomStoreNameForActivity,
  getActivityArabicTitle,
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

const DURATION_OPTIONS: { label: string; days: number | null; badge: string }[] = [
  { label: 'ترخيص نهائي مدى الحياة (LIFETIME)', days: null, badge: 'مدى الحياة' },
  { label: 'اشتراك سنوي (365 يوم)', days: 365, badge: 'سنة كاملة' },
  { label: 'اشتراك نصف سنوي (180 يوم)', days: 180, badge: '6 شهور' },
  { label: 'اشتراك ربع سنوي (90 يوم)', days: 90, badge: '3 شهور' },
  { label: 'اشتراك شهري (30 يوم)', days: 30, badge: 'شهر' },
  { label: 'نسخة تجريبية (14 يوم)', days: 14, badge: 'تجريبي 14 يوم' },
  { label: 'نسخة تجريبية (7 أيام)', days: 7, badge: 'تجريبي 7 أيام' },
  { label: 'نسخة تجريبية (3 أيام)', days: 3, badge: 'تجريبي 3 أيام' },
];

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

  // Authorization mode: 'dev_password' (for Developer during installation) vs 'license_key' (for Client with key)
  const [authTab, setAuthTab] = useState<'dev_password' | 'license_key'>('dev_password');
  const [devPassword, setDevPassword] = useState<string>('');
  const [showDevPass, setShowDevPass] = useState<boolean>(false);
  const [autoActivateWithDevPass, setAutoActivateWithDevPass] = useState<boolean>(true);
  const [selectedDurationDays, setSelectedDurationDays] = useState<number | null>(null);

  const [licenseKeyInput, setLicenseKeyInput] = useState<string>('');
  const [copiedSerial, setCopiedSerial] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [isDownloadingInstaller, setIsDownloadingInstaller] = useState<boolean>(false);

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
      setErrorMsg('');
      setSuccessMsg('');
    }
  }, [isOpen, currentBusinessType, currentSalonGender, currentDedicatedMode, currentStoreName, lockedActivity]);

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

  const handleConfirmSetupAndLock = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    let finalSector: BusinessActivityMode = selectedSector;
    const cleanStore = storeNameInput.trim();

    if (authTab === 'dev_password') {
      if (!verifyDeveloperPasswordOnly(devPassword)) {
        setErrorMsg(
          'كلمة سر المطور غير صحيحة! يرجى إدخال كلمة سر المطور (م. محمد نبيل) أو التبديل إلى تبويب «كود التفعيل».'
        );
        return;
      }

      // If developer enabled instant activation on this device, generate & save the official license key!
      if (autoActivateWithDevPass) {
        const generatedKey = generateCustomerLicenseKey(
          deviceSerial,
          finalSector,
          selectedDurationDays
        );
        const verification = verifyCustomerLicenseKey(deviceSerial, generatedKey);
        saveActivatedCustomerLicense(
          generatedKey,
          finalSector,
          cleanStore || undefined,
          verification.expiresAt,
          verification.durationLabelAr
        );
      }

      saveDeviceSetupWizardLock({
        activityMode: finalSector,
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

      const nextLicense = getSavedLicenseState(finalSector);
      const nextDedicated: AppDedicatedMode | null =
        selectedRole === 'full' ? null : selectedRole;

      setSuccessMsg(
        `✅ تم تأسيس وقفل هذا الجهاز نهائياً على نشاط «${getActivityArabicTitle(
          finalSector
        )}» بنجاح!`
      );
      setDevPassword('');

      onCompleteSetup({
        activityMode: finalSector,
        salonGenderMode: salonGender,
        dedicatedMode: nextDedicated,
        customStoreName: cleanStore || undefined,
        cleanStart,
        nextLicenseState: nextLicense,
      });

      setTimeout(() => {
        onClose();
      }, 900);
      return;
    }

    // Tab 2: Authorize via Customer License Key (HSB-...)
    const cleanKey = licenseKeyInput.trim().toUpperCase();
    if (!cleanKey) {
      setErrorMsg('يرجى إدخال كود التفعيل (HSB-...) المرسل من المطور.');
      return;
    }

    const verification = verifyCustomerLicenseKey(deviceSerial, cleanKey);
    if (!verification.valid || !verification.activityMode) {
      setErrorMsg(
        verification.errorMessage ||
          'كود التفعيل غير صحيح أو غير مطابق لسيريال هذا الجهاز.'
      );
      return;
    }

    // Automatically adopt the sector embedded inside the license key!
    finalSector = verification.activityMode;
    setSelectedSector(finalSector);

    saveActivatedCustomerLicense(
      cleanKey,
      finalSector,
      cleanStore || undefined,
      verification.expiresAt,
      verification.durationLabelAr
    );

    saveDeviceSetupWizardLock({
      activityMode: finalSector,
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

    const nextLicense = getSavedLicenseState(finalSector);
    const nextDedicated: AppDedicatedMode | null =
      selectedRole === 'full' ? null : selectedRole;

    setSuccessMsg(
      `✅ تم تفعيل الترخيص وقفل هذا الجهاز نهائياً على قطاع «${getActivityArabicTitle(
        finalSector
      )}» (${verification.durationLabelAr})!`
    );

    onCompleteSetup({
      activityMode: finalSector,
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

  const handleUnlockDevice = () => {
    setErrorMsg('');
    setSuccessMsg('');
    if (!verifyDeveloperPasswordOnly(devPassword)) {
      setAuthTab('dev_password');
      setErrorMsg('يرجى إدخال كلمة سر المطور أولاً في الحقل بالأسفل لفك قفل القطاع.');
      return;
    }
    unlockDeviceSetupForReconfiguration();
    setSuccessMsg('🔓 تم فك قفل القطاع — يمكنك الآن اختيار قطاع جديد وتثبيته.');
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-2 sm:p-4 backdrop-blur-xs overflow-y-auto"
      dir="rtl"
    >
      <div
        className="w-full max-w-4xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto max-h-[95vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* TOP HEADER */}
        <div className="bg-gradient-to-l from-slate-950 via-slate-900 to-emerald-950 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shrink-0">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-lg font-black">
                  معالج تأسيس وقفل القطاع للجهاز (Setup Wizard)
                </h2>
                {isProvisioned && lockedActivity ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 text-[11px] font-black text-emerald-300">
                    <Lock className="h-3 w-3" />
                    مقفول على: {getActivityArabicTitle(lockedActivity)}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/40 px-2.5 py-0.5 text-[11px] font-black text-amber-300">
                    <Sparkles className="h-3 w-3" />
                    إعداد لأول مرة
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 font-bold mt-0.5">
                اختر نشاط العميل ووظيفة الجهاز مرة واحدة ليتم قفل جميع الشاشات والأيقونات عليه نهائياً بدون رجوع لأي نشاط آخر
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition cursor-pointer shrink-0"
            title="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* BODY */}
        <form
          onSubmit={handleConfirmSetupAndLock}
          className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 bg-slate-50/60"
        >
          {/* DEVICE SERIAL BAR */}
          <div className="rounded-2xl bg-white border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center font-mono font-black text-xs shrink-0">
                ID
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-500">
                  سيريال هذا الجهاز (بصمة الهاردوير للترخيص):
                </div>
                <div
                  dir="ltr"
                  className="font-mono font-black text-sm sm:text-base text-slate-900 tracking-wider"
                >
                  {deviceSerial}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopySerial}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-2 text-xs font-black transition cursor-pointer"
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
                  onClick={handleUnlockDevice}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 px-3 py-2 text-xs font-black transition cursor-pointer"
                  title="فك قفل القطاع لتغييره (يتطلب كلمة سر المطور)"
                >
                  <Unlock className="h-3.5 w-3.5 text-amber-600" />
                  <span>فك القفل لتغيير القطاع</span>
                </button>
              )}
            </div>
          </div>

          {/* STEP 1: CHOOSE BUSINESS SECTOR (12 SECTORS) */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-6 w-6 rounded-lg bg-emerald-600 text-white text-xs font-black flex items-center justify-center">
                  1
                </span>
                <h3 className="text-xs sm:text-sm font-black text-slate-900">
                  اختر القطاع التجاري لهذا الجهاز (12 قطاع مستقل):
                </h3>
              </div>
              <span className="text-[11px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                القطاع المحدد: {getActivityArabicTitle(selectedSector)}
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
                    className={`relative flex items-center gap-2.5 p-3 rounded-2xl border text-right transition-all cursor-pointer bg-[#0f172a] ${
                      isSelected
                        ? `${luxTheme.border} shadow-lg ring-2 ring-white/20 scale-[1.01]`
                        : `${luxTheme.border} opacity-85 hover:opacity-100`
                    }`}
                  >
                    {/* Pulsing Luxury Status Dot */}
                    <span
                      className="absolute top-2.5 left-2.5 h-2 w-2 rounded-full animate-pulse"
                      style={{
                        backgroundColor: luxTheme.dot,
                        boxShadow: `0 0 8px ${luxTheme.dot}`,
                      }}
                    />

                    {/* Icon inside 10% sector-tinted square */}
                    <span
                      className={`h-10 w-10 rounded-xl ${luxTheme.bgSoft} border ${luxTheme.border} flex items-center justify-center text-lg shrink-0`}
                    >
                      {luxTheme.icon}
                    </span>

                    <div className="min-w-0 flex-1 pl-2">
                      <div className="text-[11px] sm:text-xs font-black leading-tight truncate text-white">
                        {sec.labelAr}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          className="text-[10px] font-mono font-black"
                          style={{ color: luxTheme.dot }}
                        >
                          {luxTheme.code}
                        </span>
                        <span className="text-[9px] text-slate-400 truncate">
                          · {luxTheme.colorNameAr}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Sub-selector for Beauty Salon (Men Barber vs Women Salon) */}
            {selectedSector === 'beauty_salon' && (
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-700">
                  تخصص الصالون / البيوتي سنتر (Luxury Split):
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSalonGender('men_barber')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black border transition cursor-pointer flex items-center gap-2 ${
                      salonGender === 'men_barber'
                        ? 'bg-[#0f172a] text-white border-slate-500 ring-2 ring-slate-500/30'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <span>✂️</span>
                    <span>12-أ رجالي (رصاصي فحمي #475569)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSalonGender('women_salon')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black border transition cursor-pointer flex items-center gap-2 ${
                      salonGender === 'women_salon'
                        ? 'bg-[#0f172a] text-rose-400 border-rose-500/50 ring-2 ring-rose-500/30'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <span>💄</span>
                    <span>12-ب حريمي (روز بيوتي #f43f5e)</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* STEP 2: CHOOSE DEVICE SCREEN ROLE */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3">
            <div className="flex items-center gap-2">
              <span className="h-6 w-6 rounded-lg bg-emerald-600 text-white text-xs font-black flex items-center justify-center">
                2
              </span>
              <h3 className="text-xs sm:text-sm font-black text-slate-900">
                اختر وظيفة هذا الجهاز (الشاشة التي يفتح عليها تلقائياً):
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedRole('full')}
                className={`p-3 rounded-2xl border text-right transition cursor-pointer flex items-start gap-2.5 ${
                  selectedRole === 'full'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                }`}
              >
                <Monitor className="h-5 w-5 shrink-0 mt-0.5 text-emerald-400" />
                <div>
                  <div className="text-xs font-black">النظام الشامل (كاشير + إدارة)</div>
                  <div
                    className={`text-[10px] font-bold mt-0.5 ${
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
                className={`p-3 rounded-2xl border text-right transition cursor-pointer flex items-start gap-2.5 ${
                  selectedRole === 'pos'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                }`}
              >
                <ShoppingCart className="h-5 w-5 shrink-0 mt-0.5 text-amber-400" />
                <div>
                  <div className="text-xs font-black">شاشة الكاشير فقط (POS Only)</div>
                  <div
                    className={`text-[10px] font-bold mt-0.5 ${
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
                className={`p-3 rounded-2xl border text-right transition cursor-pointer flex items-start gap-2.5 ${
                  selectedRole === 'admin'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                }`}
              >
                <LayoutDashboard className="h-5 w-5 shrink-0 mt-0.5 text-sky-400" />
                <div>
                  <div className="text-xs font-black">شاشة المالك والإدارة فقط</div>
                  <div
                    className={`text-[10px] font-bold mt-0.5 ${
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
                className={`p-3 rounded-2xl border text-right transition flex items-start gap-2.5 ${
                  !supportsKds
                    ? 'opacity-40 cursor-not-allowed bg-slate-100 border-slate-200 text-slate-400'
                    : selectedRole === 'kds'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-md cursor-pointer'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200 cursor-pointer'
                }`}
              >
                <ChefHat className="h-5 w-5 shrink-0 mt-0.5 text-orange-400" />
                <div>
                  <div className="text-xs font-black">شاشة المطبخ والبار (KDS)</div>
                  <div
                    className={`text-[10px] font-bold mt-0.5 ${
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

          {/* STEP 3: STORE NAME & INITIAL CATALOG */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                <Store className="h-4 w-4 text-emerald-600" />
                <span>اسم المحل / النشاط التجاري للعميل (اختياري):</span>
              </label>
              <input
                type="text"
                value={storeNameInput}
                onChange={(e) => setStoreNameInput(e.target.value)}
                placeholder="مثال: كافيه وبن السلطان / ماركت البركة..."
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-600"
              />
              <p className="text-[10px] font-bold text-slate-500">
                يظهر هذا الاسم تلقائياً في شاشة تسجيل الدخول وعلى إيصال الطباعة الحرارية
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                <Package className="h-4 w-4 text-emerald-600" />
                <span>حالة الأصناف والمنتجات عند التأسيس:</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCleanStart(false)}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-black transition cursor-pointer ${
                    !cleanStart
                      ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  📦 تحميل أصناف القطاع الجاهزة
                </button>
                <button
                  type="button"
                  onClick={() => setCleanStart(true)}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-black transition cursor-pointer ${
                    cleanStart
                      ? 'bg-amber-50 border-amber-600 text-amber-950'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  🧹 بدء فارغ تماماً بدون أصناف
                </button>
              </div>
            </div>

            <div className="md:col-span-2 pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-black text-slate-800 mb-1">
                  🔐 تعيين PIN جديد للمالك/المدير عند التأسيس (اختياري - يُخزن كبصمة مشفرة فقط):
                </label>
                <input
                  type="password"
                  dir="ltr"
                  maxLength={8}
                  value={newAdminPinInput}
                  onChange={(e) => setNewAdminPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="اتركه فارغاً للإبقاء على البصمة الحالية"
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-mono font-black text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-800 mb-1">
                  🔐 تعيين PIN جديد للكاشير عند التأسيس (اختياري - يُخزن كبصمة مشفرة فقط):
                </label>
                <input
                  type="password"
                  dir="ltr"
                  maxLength={8}
                  value={newCashierPinInput}
                  onChange={(e) => setNewCashierPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="اتركه فارغاً للإبقاء على البصمة الحالية"
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-mono font-black text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-600"
                />
              </div>
            </div>
          </div>

          {/* STEP 4: AUTHORIZATION & PERMANENT LOCK */}
          <div className="rounded-2xl bg-white border-2 border-emerald-600/40 p-4 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-6 w-6 rounded-lg bg-emerald-600 text-white text-xs font-black flex items-center justify-center">
                  3
                </span>
                <h3 className="text-xs sm:text-sm font-black text-slate-900">
                  اعتماد التأسيس وقفل الجهاز نهائياً:
                </h3>
              </div>

              <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('dev_password');
                    setErrorMsg('');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                    authTab === 'dev_password'
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  🔑 بكلمة سر المطور (م. محمد نبيل)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('license_key');
                    setErrorMsg('');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                    authTab === 'license_key'
                      ? 'bg-emerald-700 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  📜 بكود تفعيل جاهز (HSB-...)
                </button>
              </div>
            </div>

            {authTab === 'dev_password' ? (
              <div className="space-y-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1.5">
                      كلمة سر المطور (للقفل والتثبيت الفوري):
                    </label>
                    <div className="relative">
                      <Lock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        type={showDevPass ? 'text' : 'password'}
                        dir="ltr"
                        value={devPassword}
                        onChange={(e) => {
                          setDevPassword(e.target.value);
                          setErrorMsg('');
                        }}
                        placeholder="أدخل كلمة سر المطور..."
                        className="w-full rounded-xl bg-white border border-slate-300 pr-9 pl-9 py-2.5 text-sm font-mono font-black text-slate-900 focus:outline-none focus:border-emerald-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowDevPass(!showDevPass)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showDevPass ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1.5">
                      خيار تفعيل الترخيص مع القفل:
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setAutoActivateWithDevPass(true)}
                        className={`py-2.5 px-2.5 rounded-xl border text-[11px] font-black transition cursor-pointer ${
                          autoActivateWithDevPass
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        ✅ تفعيل ترخيص الجهاز فوراً
                      </button>
                      <button
                        type="button"
                        onClick={() => setAutoActivateWithDevPass(false)}
                        className={`py-2.5 px-2.5 rounded-xl border text-[11px] font-black transition cursor-pointer ${
                          !autoActivateWithDevPass
                            ? 'bg-slate-800 text-white border-slate-800 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        👁️ قفل القطاع فقط (معاينة)
                      </button>
                    </div>
                  </div>
                </div>

                {autoActivateWithDevPass && (
                  <div className="pt-2 border-t border-slate-200/80">
                    <label className="block text-[11px] font-black text-slate-700 mb-1.5">
                      مدة الترخيص المراد تفعيله على هذا الجهاز:
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {DURATION_OPTIONS.map((opt) => {
                        const active = selectedDurationDays === opt.days;
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => setSelectedDurationDays(opt.days)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black border transition cursor-pointer ${
                              active
                                ? 'bg-emerald-900 text-white border-emerald-900'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {opt.badge}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                <label className="block text-xs font-black text-slate-800">
                  أدخل كود التفعيل المرسل من المطور (يتعرف تلقائياً على القطاع ويقفله):
                </label>
                <div className="relative">
                  <Key className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-600" />
                  <input
                    type="text"
                    dir="ltr"
                    value={licenseKeyInput}
                    onChange={(e) => {
                      setLicenseKeyInput(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="HSB-CAF-LIFETIME-XXXX-XXXX"
                    className="w-full rounded-xl bg-white border border-slate-300 pr-9 pl-4 py-2.5 text-sm font-mono font-black text-slate-900 uppercase tracking-wider focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-black text-rose-800">
                <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-black text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* ACTION BUTTONS */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
              <button
                type="submit"
                className="flex-1 py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
              >
                <Lock className="h-4 w-4 shrink-0" />
                <span>
                  تثبيت وقفل هذا الجهاز على «{getActivityArabicTitle(selectedSector)}» الآن ✓
                </span>
              </button>

              <button
                type="button"
                disabled={isDownloadingInstaller}
                onClick={handleDownloadSectorInstaller}
                className="py-3.5 px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-black text-xs flex items-center justify-center gap-2 shadow-md transition cursor-pointer shrink-0"
                title="تحميل معالج تسطيب الويندوز (.EXE Setup Wizard) لاختيار الـ 12 قطاع ونوع الشاشة"
              >
                <Download className="h-4 w-4 shrink-0" />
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
