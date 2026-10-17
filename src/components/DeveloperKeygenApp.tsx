import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Key,
  Copy,
  CheckCircle2,
  Calendar,
  Store,
  MessageCircle,
  Download,
  ExternalLink,
  Trash2,
  Plus,
  Sparkles,
  ArrowLeft,
  Clock,
  User,
  Smartphone,
  Lock,
  Unlock,
} from 'lucide-react';
import { BusinessActivityMode } from '../types';
import { AppLogo, BUSINESS_ACTIVITY_MODES } from './AppLogo';
import {
  DeviceLicenseState,
  LICENSE_DURATION_PRESETS,
  LicenseDurationPresetId,
  generateCustomerLicenseKey,
  generateCustomerLicenseKeyForDate,
  calculateExpiryDateFromDays,
  verifyCustomerLicenseKey,
  saveActivatedCustomerLicense,
  clearActivatedCustomerLicense,
  getSavedLicenseState,
  getActivityArabicTitle,
  verifyDeveloperMasterCredentials,
  verifyDeveloperPasswordOnly,
  getPublicAppUrl,
} from '../utils/licenseManager';
import {
  downloadOrShareStandaloneDeveloperApp,
  buildSelfContainedDeveloperKeygenHtml,
  downloadStandaloneAppBundle,
  downloadWindowsDesktopAppInstaller,
  downloadStandaloneSalesPlaybook,
  downloadStandaloneDeliveryAggregatorBridge,
} from '../utils/standaloneKeygenBuilder';
import { MarketerInteractiveGuideModal } from './MarketerInteractiveGuideModal';
import { DeliveryAggregatorBridgeModal } from './DeliveryAggregatorBridgeModal';
import {
  LUXURY_13_SECTOR_LIST,
  getLuxurySectorTheme,
} from '../utils/sectorLuxuryTheme';

interface IssuedLicenseLogItem {
  id: string;
  customerName: string;
  customerPhone: string;
  deviceSerial: string;
  activity: BusinessActivityMode;
  durationLabel: string;
  expiresAt: string | null;
  licenseKey: string;
  createdAtIso: string;
}

const ISSUED_LICENSES_STORAGE_KEY = 'hisba_dev_issued_licenses_v1';
const DEV_SESSION_UNLOCKED_KEY = 'hisba_dev_app_unlocked_v1';

interface DeveloperKeygenAppProps {
  currentDeviceSerial: string;
  licenseState: DeviceLicenseState;
  currentBusinessType: BusinessActivityMode;
  onActivateThisDevice: (
    nextState: DeviceLicenseState,
    activity: BusinessActivityMode
  ) => void;
  onExitToMainProgram: () => void;
  onOpenSetupWizard?: () => void;
}

export const DeveloperKeygenApp: React.FC<DeveloperKeygenAppProps> = ({
  currentDeviceSerial,
  licenseState,
  currentBusinessType,
  onActivateThisDevice,
  onExitToMainProgram,
  onOpenSetupWizard,
}) => {
  // Authentication state for the standalone Developer App
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DEV_SESSION_UNLOCKED_KEY) === '1';
    } catch (_e) {
      return false;
    }
  });
  const [loginUser, setLoginUser] = useState<string>('mohamed_nabil');
  const [loginPass, setLoginPass] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');

  // Keygen Form State
  const [clientName, setClientName] = useState<string>('');
  const [clientPhone, setClientPhone] = useState<string>('');
  const [targetSerial, setTargetSerial] = useState<string>(currentDeviceSerial);
  const [targetActivity, setTargetActivity] =
    useState<BusinessActivityMode>(currentBusinessType);
  const [targetSalonGender, setTargetSalonGender] = useState<'men_barber' | 'women_salon'>(() => {
    try {
      const savedSetup = localStorage.getItem('royal_system_setup');
      if (savedSetup) {
        const parsed = JSON.parse(savedSetup);
        if (parsed?.salonGenderMode === 'women_salon') return 'women_salon';
      }
    } catch (_e) {}
    return 'men_barber';
  });
  const [durationPreset, setDurationPreset] =
    useState<LicenseDurationPresetId>('year_1');
  const [customDays, setCustomDays] = useState<string>('30');
  const [useExactDate, setUseExactDate] = useState<boolean>(false);
  const [exactDate, setExactDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 365);
    return d.toISOString().slice(0, 10);
  });

  // Clean Empty Mode toggle for downloaded standalone bundles (default false so all sector items appear out of the box)
  const [downloadCleanEmpty, setDownloadCleanEmpty] = useState<boolean>(false);
  const [isSalesGuideOpen, setIsSalesGuideOpen] = useState<boolean>(false);
  const [isAggregatorModalOpen, setIsAggregatorModalOpen] = useState<boolean>(false);
  const [generatedKey, setGeneratedKey] = useState<string>('');
  const [generatedSummary, setGeneratedSummary] = useState<string>('');
  const [generatedExpiresAt, setGeneratedExpiresAt] = useState<string | null>(
    null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string>('');

  // Issued Licenses History Log
  const [issuedList, setIssuedList] = useState<IssuedLicenseLogItem[]>(() => {
    try {
      const raw = localStorage.getItem(ISSUED_LICENSES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_e) {}
    return [];
  });

  // CRM Search & Filter + Key Inspector state
  const [registrySearch, setRegistrySearch] = useState<string>('');
  const [registryFilter, setRegistryFilter] = useState<'all' | 'active' | 'expiring_soon' | 'expired'>('all');
  const [inspectKeyInput, setInspectKeyInput] = useState<string>('');
  const [inspectSerialInput, setInspectSerialInput] = useState<string>('');

  const evaluateSubscriptionItemStatus = (expiresAt: string | null) => {
    if (!expiresAt) {
      return {
        status: 'lifetime' as const,
        daysLeft: null as number | null,
        badgeText: 'مدى الحياة (مفتوح)',
        badgeColor: 'bg-teal-50 text-teal-800 border-teal-200',
      };
    }
    const parts = expiresAt.split('-');
    if (parts.length !== 3) {
      return {
        status: 'active' as const,
        daysLeft: 30,
        badgeText: `ساري حتى ${expiresAt}`,
        badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      };
    }
    const yyyy = parseInt(parts[0], 10);
    const mm = parseInt(parts[1], 10);
    const dd = parseInt(parts[2], 10);
    const expEnd = new Date(yyyy, mm - 1, dd, 23, 59, 59, 999);
    const expDayStart = new Date(yyyy, mm - 1, dd, 0, 0, 0, 0);
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const diffMs = expEnd.getTime() - now.getTime();
    const calendarDays = Math.round(
      (expDayStart.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24)
    );
    const diffDays = diffMs < 0 ? 0 : Math.max(1, calendarDays);
    if (diffDays <= 0) {
      return {
        status: 'expired' as const,
        daysLeft: 0,
        badgeText: `منتهي الصلاحية (${expiresAt})`,
        badgeColor: 'bg-rose-50 text-rose-800 border-rose-200',
      };
    }
    if (diffDays <= 7) {
      return {
        status: 'expiring_soon' as const,
        daysLeft: diffDays,
        badgeText: `ينتهي قريباً — متبقي ${diffDays} يوم (${expiresAt})`,
        badgeColor: 'bg-amber-50 text-amber-800 border-amber-300',
      };
    }
    return {
      status: 'active' as const,
      daysLeft: diffDays,
      badgeText: `ساري — متبقي ${diffDays} يوم (حتى ${expiresAt})`,
      badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  };

  const inspectKeyDetails = React.useMemo(() => {
    const raw = inspectKeyInput.trim().toUpperCase();
    if (!raw) return null;
    const parts = raw.split('-');
    if (parts.length < 4 || parts[0] !== 'HSB') {
      return {
        validFormat: false,
        message: 'صيغة الكود غير صحيحة — يجب أن يبدأ بـ HSB- ويتكون من 5 مقاطع.',
      };
    }
    const actCode = parts[1];
    const codeMap: Record<string, BusinessActivityMode> = {
      RST: 'restaurant_cafe',
      CAF: 'cafe_only',
      SWT: 'patisserie_sweets',
      MIL: 'coffee_mill_only',
      MKT: 'supermarket',
      FAS: 'retail_fashion',
      GYM: 'gym_fitness',
      ELC: 'electrical_hardware',
      BKS: 'bookstore_stationary',
      PRF: 'perfumery',
      VEG: 'produce_market',
      SAL: 'beauty_salon',
    };
    const actMode = codeMap[actCode];
    const actTitle = actMode ? getActivityArabicTitle(actMode) : `غير معروف (${actCode})`;
    const expRaw = parts.length === 5 ? parts[2] : 'LIFETIME';
    let expiresAtIso: string | null = null;
    if (/^\d{8}$/.test(expRaw)) {
      expiresAtIso = `${expRaw.slice(0, 4)}-${expRaw.slice(4, 6)}-${expRaw.slice(6, 8)}`;
    }
    const subEval = evaluateSubscriptionItemStatus(expiresAtIso);
    let serialMatchStatus: 'not_checked' | 'matched' | 'mismatch' = 'not_checked';
    if (inspectSerialInput.trim()) {
      const check = verifyCustomerLicenseKey(inspectSerialInput.trim(), raw);
      serialMatchStatus = check.valid || check.isExpired ? 'matched' : 'mismatch';
    }
    return {
      validFormat: Boolean(actMode),
      actCode,
      actTitle,
      expiresAtIso: expiresAtIso || 'مدى الحياة (مفتوح دائماً)',
      subEval,
      serialMatchStatus,
    };
  }, [inspectKeyInput, inspectSerialInput]);

  const handleQuickRenewCustomer = (item: IssuedLicenseLogItem) => {
    setClientName(item.customerName);
    setClientPhone(item.customerPhone || '');
    setTargetSerial(item.deviceSerial);
    setTargetActivity(item.activity);
    setUseExactDate(false);
    const days = getEffectiveDays();
    const renewedKey = generateCustomerLicenseKey(item.deviceSerial, item.activity, days);
    const calc = calculateExpiryDateFromDays(days);
    const summary = calc.expiresAtIso
      ? `${calc.durationLabelAr} — ينتهي في ${calc.expiresAtIso}`
      : 'ترخيص نهائي مدى الحياة (مفتوح دائماً)';
    setGeneratedKey(renewedKey);
    setGeneratedSummary(summary);
    setGeneratedExpiresAt(calc.expiresAtIso);

    const updatedItem: IssuedLicenseLogItem = {
      ...item,
      durationLabel: summary,
      expiresAt: calc.expiresAtIso,
      licenseKey: renewedKey,
      createdAtIso: new Date().toLocaleDateString('ar-EG'),
    };
    saveIssuedList([updatedItem, ...issuedList.filter((x) => x.id !== item.id)]);
    setStatusBanner(
      `✅ تم تجديد اشتراك العميل «${item.customerName}» (${summary}) وتوليد الكود الجديد بنجاح!`
    );
  };

  const saveIssuedList = (next: IssuedLicenseLogItem[]) => {
    setIssuedList(next);
    try {
      localStorage.setItem(ISSUED_LICENSES_STORAGE_KEY, JSON.stringify(next));
    } catch (_e) {}
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2200);
  };

  const handleDevLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      verifyDeveloperMasterCredentials(loginUser || 'mohamed_nabil', loginPass) ||
      verifyDeveloperPasswordOnly(loginPass)
    ) {
      setIsUnlocked(true);
      setLoginError('');
      try {
        sessionStorage.setItem(DEV_SESSION_UNLOCKED_KEY, '1');
      } catch (_e) {}
    } else {
      setLoginError(
        'كلمة المرور غير صحيحة — هذه الشاشة مشفرة ومخصصة للمطور فقط'
      );
    }
  };

  const getEffectiveDays = (): number | null => {
    if (durationPreset === 'lifetime') return null;
    if (durationPreset === 'custom_days') {
      const n = parseInt(customDays, 10);
      return isNaN(n) || n <= 0 ? 30 : n;
    }
    const found = LICENSE_DURATION_PRESETS.find((p) => p.id === durationPreset);
    return found ? found.days : 365;
  };

  const handleGenerateKey = (saveToRegistry: boolean = true) => {
    const cleanSerial = targetSerial.trim().toUpperCase() || currentDeviceSerial;
    let key = '';
    let summary = '';
    let expIso: string | null = null;

    if (useExactDate && exactDate) {
      key = generateCustomerLicenseKeyForDate(
        cleanSerial,
        targetActivity,
        exactDate
      );
      summary = `ساري حتى ${exactDate}`;
      expIso = exactDate;
    } else {
      const days = getEffectiveDays();
      key = generateCustomerLicenseKey(cleanSerial, targetActivity, days);
      const calc = calculateExpiryDateFromDays(days);
      summary = calc.expiresAtIso
        ? `${calc.durationLabelAr} — ينتهي في ${calc.expiresAtIso}`
        : 'ترخيص نهائي مدى الحياة (مفتوح دائماً)';
      expIso = calc.expiresAtIso;
    }

    setGeneratedKey(key);
    setGeneratedSummary(summary);
    setGeneratedExpiresAt(expIso);

    if (saveToRegistry) {
      const newEntry: IssuedLicenseLogItem = {
        id: `lic-${Date.now()}`,
        customerName: clientName.trim() || 'عميل جديد',
        customerPhone: clientPhone.trim(),
        deviceSerial: cleanSerial,
        activity: targetActivity,
        durationLabel: summary,
        expiresAt: expIso,
        licenseKey: key,
        createdAtIso: new Date().toLocaleDateString('ar-EG'),
      };
      saveIssuedList([
        newEntry,
        ...issuedList.filter(
          (x) =>
            x.licenseKey !== key &&
            !(x.deviceSerial === cleanSerial && x.activity === targetActivity)
        ),
      ]);

      // If this license was generated for the current device serial, immediately apply it to the device
      // so Cashier/Admin screens and Developer Portal always show the exact same duration!
      if (cleanSerial === currentDeviceSerial.trim().toUpperCase()) {
        const check = verifyCustomerLicenseKey(currentDeviceSerial, key);
        if (check.valid && check.activityMode) {
          saveActivatedCustomerLicense(
            key,
            check.activityMode,
            clientName.trim() || undefined,
            check.expiresAt,
            check.durationLabelAr
          );
          onActivateThisDevice(
            getSavedLicenseState(check.activityMode),
            check.activityMode
          );
          setStatusBanner(
            `✅ تم توليد وتفعيل الترخيص على هذا الجهاز فوراً لنشاط «${getActivityArabicTitle(
              check.activityMode
            )}» (${check.durationLabelAr})!`
          );
        }
      }
    }

    return { key, summary, expIso, cleanSerial };
  };

  // Auto-generate preview key whenever inputs change
  useEffect(() => {
    if (isUnlocked && targetSerial.trim()) {
      handleGenerateKey(false);
    }
  }, [
    isUnlocked,
    targetSerial,
    targetActivity,
    durationPreset,
    customDays,
    useExactDate,
    exactDate,
  ]);

  const handleActivateCurrentDeviceAndOpenApp = () => {
    const { key } = handleGenerateKey(true);
    const check = verifyCustomerLicenseKey(currentDeviceSerial, key);
    if (check.valid && check.activityMode) {
      saveActivatedCustomerLicense(
        key,
        check.activityMode,
        clientName.trim() || undefined,
        check.expiresAt,
        check.durationLabelAr
      );
      onActivateThisDevice(
        getSavedLicenseState(check.activityMode),
        check.activityMode
      );
      setStatusBanner(
        `تم تفعيل البرنامج على هذا الجهاز بنجاح لنشاط «${getActivityArabicTitle(
          check.activityMode
        )}» (${check.durationLabelAr})!`
      );
      setTimeout(() => {
        onExitToMainProgram();
      }, 600);
    } else {
      // If targetSerial was a different client's serial, generate one specifically for this device serial too
      const days = getEffectiveDays();
      const myKey = useExactDate
        ? generateCustomerLicenseKeyForDate(
            currentDeviceSerial,
            targetActivity,
            exactDate
          )
        : generateCustomerLicenseKey(currentDeviceSerial, targetActivity, days);
      const myCheck = verifyCustomerLicenseKey(currentDeviceSerial, myKey);
      if (myCheck.valid && myCheck.activityMode) {
        saveActivatedCustomerLicense(
          myKey,
          myCheck.activityMode,
          clientName.trim() || undefined,
          myCheck.expiresAt,
          myCheck.durationLabelAr
        );
        onActivateThisDevice(
          getSavedLicenseState(myCheck.activityMode),
          myCheck.activityMode
        );
        onExitToMainProgram();
      }
    }
  };

  const buildWhatsappCardText = (
    name: string,
    serial: string,
    act: BusinessActivityMode,
    summary: string,
    key: string
  ) => {
    const actTitle = getActivityArabicTitle(act);
    return [
      `✅ *بطاقة تفعيل منظومة حِسبة الذكية (Hesba POS)*`,
      name ? `🏢 *العميل / المنشأة:* ${name}` : null,
      `📌 *النشاط المعتمد:* ${actTitle}`,
      `🖥 *سيريال الجهاز:* ${serial}`,
      `⏳ *مدة وصلاحية الترخيص:* ${summary}`,
      `🔑 *كود التفعيل الرسمي:*`,
      `${key}`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `تطوير ودعم فني: م. محمد نبيل (01151586158)`,
    ]
      .filter(Boolean)
      .join('\n');
  };

  const devAppPublicUrl = getPublicAppUrl('?app=developer');

  // =========================================================================
  // LOCKED SCREEN FOR STANDALONE DEVELOPER APP
  // =========================================================================
  if (!isUnlocked) {
    return (
      <div
        className="min-h-screen bg-[#0F172A] text-white flex flex-col items-center justify-center p-4"
        dir="rtl"
      >
        <div className="w-full max-w-md rounded-3xl bg-white text-slate-900 border border-slate-200 p-6 sm:p-7 shadow-2xl space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <AppLogo size="md" theme="crimson" />
              <div>
                <h1 className="text-base sm:text-lg font-black text-slate-900">
                  تطبيق المطور وإدارة التراخيص المستقل
                </h1>
                <p className="text-xs text-[#0F4C5C] font-bold">
                  خاص بـ م. محمد نبيل — لتوليد الأكواد وتحديد مدد التراخيص
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleDevLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1.5">
                اسم مستخدم المطور:
              </label>
              <div className="relative">
                <User className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  dir="ltr"
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  placeholder="mohamed_nabil"
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 pr-10 pl-3 py-2.5 text-sm font-mono font-black text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1.5">
                كلمة المرور السرية للمطور:
              </label>
              <div className="relative">
                <Lock className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  dir="ltr"
                  autoFocus
                  value={loginPass}
                  onChange={(e) => {
                    setLoginPass(e.target.value);
                    setLoginError('');
                  }}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 pr-10 pl-3 py-3 text-sm font-mono font-black text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                />
              </div>
              {loginError && (
                <p className="mt-1.5 text-xs font-black text-rose-600">
                  {loginError}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-[#0F4C5C] hover:bg-[#092E38] text-white font-black text-sm flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
            >
              <Unlock className="h-4 w-4" />
              <span>دخول تطبيق المطور والتفعيل</span>
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <button
              type="button"
              onClick={onExitToMainProgram}
              className="text-xs font-black text-slate-600 hover:text-[#0F4C5C] flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>العودة للبرنامج الأساسي</span>
            </button>
            <span className="text-[11px] font-bold text-slate-400">
              Hesba Keygen v2026
            </span>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // UNLOCKED STANDALONE DEVELOPER & LICENSE ACTIVATION APPLICATION
  // =========================================================================
  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900 pb-12" dir="rtl">
      {/* Top Executive Bar */}
      <header className="bg-[#0F172A] text-white border-b border-slate-800 sticky top-0 z-30 shadow-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-[#0F4C5C] border border-teal-400/30 flex items-center justify-center text-white shrink-0">
              <Key className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-black text-white">
                  أبلكيشن المطور وإدارة التراخيص المستقل
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[10px] font-black">
                  م. محمد نبيل
                </span>
              </div>
              <p className="text-xs text-slate-300 font-medium">
                توليد أكواد تفعيل العملاء، تحديد مدة الاستخدام، وتفعيل البرنامج مباشرة
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenSetupWizard && (
              <button
                type="button"
                onClick={onOpenSetupWizard}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-l from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-sm"
                title="تأسيس وقفل هذا الجهاز على قطاع محدد من الـ 12 قطاعاً وتحميل مُثبّت أيقونات الويندوز"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>⚙️ معالج تأسيس وقفل الجهاز (Setup Wizard)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsSalesGuideOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-sm"
              title="فتح دليل الشرح البشري والتسويق للقطاعات الـ 12 باللهجة المصرية + رسائل واتساب جاهزة"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>📖 دليل الشرح والتسويق للقطاعات الـ 12</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                try {
                  await downloadOrShareStandaloneDeveloperApp(currentDeviceSerial);
                  setStatusBanner(
                    'تم تنزيل ملف أبلكيشن المطور المستقل (Hesba-Developer-Keygen.html) بنجاح — افتحه من التنزيلات على موبايلك أو ابعته واتساب لأي جهاز!'
                  );
                } catch (_e) {
                  handleCopy(
                    'dev_html_source',
                    buildSelfContainedDeveloperKeygenHtml(currentDeviceSerial)
                  );
                }
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-sm"
              title="تحميل أبلكيشن المطور كملف مستقل يفتح على أي موبايل أو كمبيوتر بدون نت"
            >
              <Download className="h-3.5 w-3.5" />
              <span>تحميل تطبيق المطور (ملف مستقل)</span>
            </button>

            <button
              type="button"
              onClick={onExitToMainProgram}
              className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-xs"
            >
              <span>فتح البرنامج الأساسي</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {statusBanner && (
          <div className="rounded-2xl bg-emerald-600 text-white px-5 py-3.5 text-xs sm:text-sm font-black flex items-center justify-between shadow-lg">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>{statusBanner}</span>
            </div>
          </div>
        )}

        {/* Quick Current Device Status Strip */}
        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-teal-50 border border-teal-200 text-[#0F4C5C] flex items-center justify-center shrink-0">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-black text-slate-900 flex items-center gap-2">
                <span>حالة البرنامج على هذا الجهاز الحالي:</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                    licenseState.isActivated
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {licenseState.isActivated
                    ? `مفعل (${licenseState.durationLabelAr})`
                    : 'غير مفعل بعد'}
                </span>
              </div>
              <div className="text-xs text-slate-500 font-bold mt-0.5">
                سيريال هذا الجهاز:{' '}
                <strong className="font-mono text-slate-900" dir="ltr">
                  {currentDeviceSerial}
                </strong>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenSetupWizard && (
              <button
                type="button"
                onClick={onOpenSetupWizard}
                className="px-4 py-3 rounded-xl bg-[#0F4C5C] hover:bg-[#092E38] text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4 text-amber-300" />
                <span>معالج تأسيس وقفل القطاع لهذا الجهاز (Setup Wizard)</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleActivateCurrentDeviceAndOpenApp}
              className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>تفعيل وفتح البرنامج على هذا الجهاز فوراً</span>
            </button>

            {licenseState.isActivated && (
              <button
                type="button"
                onClick={() => {
                  clearActivatedCustomerLicense();
                  const revokedState = getSavedLicenseState(currentBusinessType);
                  onActivateThisDevice(revokedState, currentBusinessType);
                  setStatusBanner(
                    '🔒 تم إلغاء وسحب الترخيص من هذا الجهاز بالكامل — المنظومة الآن موقوفة في وضع المعاينة لحين إدخال كود تفعيل جديد!'
                  );
                }}
                className="px-4 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
                title="سحب وإلغاء التفعيل من هذا الجهاز فوراً وإيقاف تشغيل الكاشير"
              >
                <Trash2 className="h-4 w-4" />
                <span>إلغاء وسحب ترخيص الجهاز فوراً</span>
              </button>
            )}
          </div>
        </div>

        {/* STANDALONE APP PACKAGES DOWNLOAD HUB (Works 100% like the Keygen file on ANY device!) */}
        <div className="rounded-3xl bg-white border-2 border-[#0F4C5C]/25 p-5 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                <Download className="h-5 w-5 text-emerald-600 shrink-0" />
                <span>
                  تحميل تطبيقات المنظومة كملفات مستقلة لنشاط: «{getActivityArabicTitle(targetActivity)}»
                </span>
              </h2>
              <p className="text-xs text-slate-500 font-bold mt-0.5">
                نزّل أي تطبيق بضغطة زر وابعته واتساب أو تليجرام لجهاز العميل — هيفتح فوراً مخصص لنشاط «{getActivityArabicTitle(targetActivity)}» بدون أي تخصصات أخرى!
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDownloadCleanEmpty(!downloadCleanEmpty)}
                className={`px-3.5 py-2 rounded-xl text-xs font-black border flex items-center gap-2 transition cursor-pointer ${
                  !downloadCleanEmpty
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-slate-100 text-slate-700 border-slate-300'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {downloadCleanEmpty
                    ? 'وضع التنزيل: نسخة فارغة تماماً (0 أصناف)'
                    : 'وضع التنزيل الافتراضي: شامل الأصناف والمنيو الجاهز للقطاع ✓'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem('hisba_clean_empty_mode_v1');
                    localStorage.removeItem('hisba_clean_initialized_v1');
                    localStorage.removeItem('hisba_explicit_empty_catalog_v2');
                    (window as unknown as { __HESBA_CLEAN_START__?: boolean }).__HESBA_CLEAN_START__ = false;
                    setStatusBanner(
                      'تم استعادة جميع الأصناف والمنيو الافتراضي لجميع القطاعات بنجاح! جارٍ إعادة فتح الكاشير بالأصناف الكاملة...'
                    );
                    setTimeout(() => window.location.reload(), 700);
                  } catch (_e) {}
                }}
                className="px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-[#0F4C5C] border border-teal-200 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                title="إظهار واستعادة جميع الأصناف الافتراضية الجاهزة للقطاع في شاشات الكاشير والمخزن"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>استعادة الأصناف الافتراضية للقطاع</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem('hisba_explicit_empty_catalog_v2', '1');
                    localStorage.setItem('bunni_products_v1', '[]');
                    localStorage.setItem('royal_orders_v3', '[]');
                    localStorage.setItem('royal_expenses_v3', '[]');
                    localStorage.setItem('royal_suppliers_v3', '[]');
                    localStorage.setItem('royal_wholesale_v3', '[]');
                    localStorage.setItem('royal_recipes_v3', '[]');
                    localStorage.setItem('royal_kds_v3', '[]');
                    localStorage.setItem('royal_zreports_v3', '[]');
                    localStorage.setItem('royal_delivery_customers_v3', '[]');
                    localStorage.setItem('royal_auditlogs_v3', '[]');
                    localStorage.setItem('hisba_gym_members_v1', '[]');
                    localStorage.setItem('hisba_turnstile_logs_v1', '[]');
                    localStorage.setItem('hisba_biometric_logs_v1', '[]');
                    localStorage.setItem('hisba_perfume_formulas_v1', '[]');
                    localStorage.setItem('hisba_custom_cake_orders_v1', '[]');
                    localStorage.setItem('hisba_roast_batches_v1', '[]');
                    localStorage.setItem('hisba_print_jobs_v1', '[]');
                    localStorage.setItem('hisba_warranties_v1', '[]');
                    localStorage.setItem('hisba_sweets_tray_logs_v1', '[]');
                    setStatusBanner(
                      'تم تصفير جميع الأصناف والفواتير التجريبية بنجاح! البرنامج الآن فارغ تماماً وجاهز لإدخال بيانات العميل من الصفر.'
                    );
                    setTimeout(() => window.location.reload(), 900);
                  } catch (_e) {}
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                title="تصفير الداتا التجريبية على هذا الجهاز ليبدأ العميل على نظافة"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>تصفير الداتا التجريبية</span>
              </button>
            </div>
          </div>

          {/* Quick 12-Sector Selector directly inside Download Hub */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3 text-[11px] font-bold text-emerald-950 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-black text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>جميع ملفات التحميل بالأسفل مُحدثة بآخر التعديلات:</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-lg bg-white border border-emerald-200 text-emerald-900 font-black">
                ✓ قطاع الحلواني والباتيسري والمخبوزات (SWT): ميزان صافي، علب التشكيل، حجوزات التورت وتأمين الاستاند، وتحويل الصاج وإعادة التدوير
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-white border border-emerald-200 text-emerald-900 font-black">
                ✓ مصفوفة صلاحيات (مالك / مدير فرع / كاشير) وتفويض تعديل المنيو والإلغاء
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-white border border-emerald-200 text-emerald-900 font-black">
                ✓ تصحيح واسترداد مصروفات الدرج بالخطأ بعد الترحيل مع سجل رقابي
              </span>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-black text-slate-300">
                🎨 اختر القطاع المراد تنزيل ملفاته المستقلة الآن (نظام Luxury Dark — 12 قطاع مع فصل الرجالي والحريمي):
              </div>
              <span className="text-[10px] font-mono font-bold text-slate-400">
                #0f172a · Colored Border · Pulsing Dot
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {LUXURY_13_SECTOR_LIST.map((sec) => {
                const isSelected =
                  sec.activityMode === 'beauty_salon'
                    ? targetActivity === 'beauty_salon' &&
                      targetSalonGender === sec.salonGender
                    : targetActivity === sec.activityMode;
                return (
                  <button
                    key={sec.key}
                    type="button"
                    onClick={() => {
                      setTargetActivity(sec.activityMode);
                      if (sec.salonGender) {
                        setTargetSalonGender(sec.salonGender);
                      }
                    }}
                    className={`p-2.5 rounded-xl bg-[#0f172a] border transition-all cursor-pointer flex items-center justify-between gap-2 text-right ${
                      isSelected
                        ? `${sec.border} ring-2 ring-white/25 shadow-lg`
                        : `${sec.border} opacity-80 hover:opacity-100`
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`h-8 w-8 rounded-lg ${sec.bgSoft} border ${sec.border} flex items-center justify-center text-base shrink-0`}
                      >
                        {sec.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-white truncate">
                          {sec.nameAr}
                        </div>
                        <div className={`text-[10px] font-bold ${sec.text} truncate`}>
                          {sec.code} · {sec.colorNameAr}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full animate-pulse"
                        style={{
                          backgroundColor: sec.dot,
                          boxShadow: `0 0 8px ${sec.dot}`,
                        }}
                      />
                      {isSelected && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {targetActivity === 'beauty_salon' && (
              <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-pink-900">
                  ✂️ حدد تخصص الصالون قبل تحميل ملفات العميل (منفصل تماماً بدون خلط):
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTargetSalonGender('men_barber')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                      targetSalonGender === 'men_barber'
                        ? 'bg-slate-900 text-amber-400 border-slate-900 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    💈 صالون حلاقة رجالي (SAL-MEN)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetSalonGender('women_salon')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                      targetSalonGender === 'women_salon'
                        ? 'bg-pink-700 text-white border-pink-700 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-pink-50'
                    }`}
                  >
                    💇‍♀️ كوافير وبيوتي سنتر حريمي (SAL-WOMEN)
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={async () => {
                setStatusBanner('جاري تجهيز وتنزيل ملف تطبيق الكاشير المستقل...');
                await downloadStandaloneAppBundle('pos', targetActivity, downloadCleanEmpty, targetSalonGender);
                setStatusBanner(
                  `تم تنزيل ملف كاشير «${getActivityArabicTitle(targetActivity)}» (${downloadCleanEmpty ? 'فارغ جاهز للعميل' : 'ببيانات تجريبية'}) بنجاح!`
                );
              }}
              className="p-3.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-right flex flex-col justify-between gap-2 transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-emerald-950">
                  1. تطبيق الكاشير فقط (POS)
                </span>
                <Download className="h-4 w-4 text-emerald-700 shrink-0" />
              </div>
              <span className="text-[11px] font-bold text-emerald-800">
                ملف مستقل لكاشير «{getActivityArabicTitle(targetActivity)}» فقط ({downloadCleanEmpty ? 'فارغ 0 داتا' : 'تجريبي'})
              </span>
            </button>

            <button
              type="button"
              onClick={async () => {
                setStatusBanner('جاري تجهيز وتنزيل ملف ويب أبلكيشن الإدارة...');
                await downloadStandaloneAppBundle('admin', targetActivity, downloadCleanEmpty, targetSalonGender);
                setStatusBanner(
                  `تم تنزيل ملف إدارة «${getActivityArabicTitle(targetActivity)}» (${downloadCleanEmpty ? 'فارغ جاهز للعميل' : 'ببيانات تجريبية'}) بنجاح!`
                );
              }}
              className="p-3.5 rounded-2xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-right flex flex-col justify-between gap-2 transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-900">
                  2. ويب أبلكيشن الإدارة للمالك
                </span>
                <Download className="h-4 w-4 text-[#0F4C5C] shrink-0" />
              </div>
              <span className="text-[11px] font-bold text-slate-600">
                ملف مستقل لإدارة «{getActivityArabicTitle(targetActivity)}» للمالك ({downloadCleanEmpty ? 'فارغ 0 داتا' : 'تجريبي'})
              </span>
            </button>

            <button
              type="button"
              onClick={async () => {
                setStatusBanner('جاري تجهيز وتنزيل ملف المنظومة الكاملة (كاشير + إدارة)...');
                await downloadStandaloneAppBundle('full', targetActivity, downloadCleanEmpty, targetSalonGender);
                setStatusBanner(
                  `تم تنزيل المنظومة الكاملة لنشاط «${getActivityArabicTitle(targetActivity)}» (${downloadCleanEmpty ? 'فارغ جاهز للعميل' : 'ببيانات تجريبية'}) بنجاح!`
                );
              }}
              className="p-3.5 rounded-2xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-right flex flex-col justify-between gap-2 transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-indigo-950">
                  3. المنظومة الكاملة (كاشير + إدارة)
                </span>
                <Download className="h-4 w-4 text-indigo-700 shrink-0" />
              </div>
              <span className="text-[11px] font-bold text-indigo-800">
                ملف شامل (كاشير + إدارة) لنشاط «{getActivityArabicTitle(targetActivity)}» ({downloadCleanEmpty ? 'فارغ 0 داتا' : 'تجريبي'})
              </span>
            </button>

            <button
              type="button"
              onClick={async () => {
                setStatusBanner('جاري تجهيز وتنزيل ملف شاشة المطبخ KDS...');
                await downloadStandaloneAppBundle('kds', targetActivity, downloadCleanEmpty, targetSalonGender);
                setStatusBanner('تم تنزيل «Hesba-Kitchen-KDS-App.html» بنجاح!');
              }}
              className="p-3.5 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-right flex flex-col justify-between gap-2 transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-amber-950">
                  4. تطبيق شاشة المطبخ (KDS)
                </span>
                <Download className="h-4 w-4 text-amber-700 shrink-0" />
              </div>
              <span className="text-[11px] font-bold text-amber-900">
                ملف مستقل لشاشة المطبخ والبار لاستقبال الأوردرات لحظياً
              </span>
            </button>

            <button
              type="button"
              onClick={async () => {
                setStatusBanner('جاري تجهيز وتنزيل ملف الموقع الرسمي...');
                await downloadStandaloneAppBundle('website', targetActivity, false, targetSalonGender);
                setStatusBanner(
                  'تم تنزيل «Hesba-Official-Website.html» بنجاح! ابعته لأي عميل يتصفح الموقع والباقات فوراً.'
                );
              }}
              className="p-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-right flex flex-col justify-between gap-2 transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-900">
                  5. الموقع الرسمي للعملاء
                </span>
                <Download className="h-4 w-4 text-slate-700 shrink-0" />
              </div>
              <span className="text-[11px] font-bold text-slate-600">
                ملف الموقع الرسمي والأسعار ومقارنة المنافسين لإرساله لأي عميل
              </span>
            </button>

            <div className="p-3.5 rounded-2xl bg-rose-50/80 border-2 border-rose-300 text-right flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-rose-950">
                  6. 📖 دليل الشرح والتسويق للقطاعات الـ 12
                </span>
                <Sparkles className="h-4 w-4 text-rose-700 shrink-0" />
              </div>
              <span className="text-[11px] font-bold text-rose-900">
                شرح بشري باللهجة المصرية («كلام ابن سوق وتجار») لكل قطاع + رسائل واتساب جاهزة للنسخ
              </span>
              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsSalesGuideOpen(true)}
                  className="flex-1 py-1.5 px-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-black transition cursor-pointer"
                >
                  فتح الدليل الآن
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadStandaloneSalesPlaybook();
                    setStatusBanner(
                      'تم تنزيل ملف «Hesba-Sales-Playbook-Guide.html» (دليل الشرح والتسويق للقطاعات الـ 12) بنجاح!'
                    );
                  }}
                  className="py-1.5 px-2.5 rounded-xl bg-white hover:bg-rose-100 text-rose-900 border border-rose-300 text-[11px] font-black flex items-center gap-1 transition cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>تحميل ملف</span>
                </button>
              </div>
            </div>

            {/* 7. كاشير وإدارة: وحدة ربط ماكينات الطلبات والتوصيل الخارجي */}
            <div className="p-3.5 rounded-2xl bg-amber-50/90 border-2 border-amber-300 text-right flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-amber-950">
                  7. 🛵 كاشير وإدارة: ربط ماكينات الطلبات والتوصيل
                </span>
                <Sparkles className="h-4 w-4 text-amber-700 shrink-0" />
              </div>
              <span className="text-[11px] font-bold text-amber-900 leading-relaxed">
                ربط ماكينات وتطبيقات الطلبات (طلبات، جاهز، هنقرستيشن) مباشرة بكاشير وإدارة حِسبة بدون إدخال يدوي للإيصالات الورقية
              </span>
              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsAggregatorModalOpen(true)}
                  className="flex-1 py-1.5 px-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-[11px] font-black transition cursor-pointer"
                >
                  فتح المحاكي والدليل
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadStandaloneDeliveryAggregatorBridge();
                    setStatusBanner(
                      'تم تنزيل ملف «Hesba-Delivery-Aggregator-Bridge.html» (وحدة كاشير وإدارة لربط ماكينات الطلبات) بنجاح!'
                    );
                  }}
                  className="py-1.5 px-2.5 rounded-xl bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-black flex items-center gap-1 transition cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>تحميل ملف</span>
                </button>
              </div>
            </div>
          </div>

          {/* 1-Click Windows Desktop App Icon Installer + Branch Sync Guide Strip */}
          <div className="rounded-2xl bg-[#0F172A] text-white p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border border-slate-800">
            <div className="space-y-1">
              <div className="text-xs sm:text-sm font-black text-emerald-400 flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>
                  لتشغيل الكاشير والإدارة كبرنامج سطح مكتب مستقل باللوجو الرسمي (وموصل الطباعة الحرارية المباشر USB/LAN):
                </span>
              </div>
              <p className="text-[11px] text-slate-300 font-bold leading-relaxed">
                اضغط على الزر المقابل لتحميل مُثبّت تطبيق سطح المكتب لـ «{getActivityArabicTitle(targetActivity)}» (ينشئ أيقونات سطح المكتب باللوجو الرسمي + يشغّل موصل الطابعة الحرارية المباشر <code>127.0.0.1:19100</code> تلقائياً في الخلفية).
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                setStatusBanner(
                  `جارٍ تجهيز وتحميل مُثبّت تطبيقات سطح المكتب الأوفلاين لنشاط «${getActivityArabicTitle(targetActivity)}»...`
                );
                try {
                  await downloadWindowsDesktopAppInstaller(
                    targetActivity,
                    undefined,
                    downloadCleanEmpty,
                    targetSalonGender
                  );
                  setStatusBanner(
                    `تم تنزيل مُثبّت تطبيقات سطح المكتب الأوفلاين لنشاط «${getActivityArabicTitle(targetActivity)}»! شغّله على الكمبيوتر لينشئ أيقونة الكاشير وأيقونة الإدارة باللوجو الرسمي ويشغّل موصل الطابعة الحرارية المباشر.`
                  );
                } catch (_err) {
                  setStatusBanner('حدث خطأ أثناء تجهيز مثبت سطح المكتب.');
                }
              }}
              className="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-2 shadow-md transition cursor-pointer shrink-0"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>تحميل مُثبّت أيقونات سطح المكتب (كاشير + إدارة باللوجو)</span>
            </button>
          </div>
        </div>

        {/* MAIN GRID: KEYGEN FORM ON RIGHT (7 COLS) | GENERATED KEY & WHATSAPP CARD ON LEFT (5 COLS) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Right Column: License Configuration */}
          <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200 p-6 shadow-xs space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#0F4C5C]" />
                <span>إصدار ترخيص جديد وتحديد مدة الاستخدام للعميل</span>
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                أدخل سيريال جهاز العميل، اختر النشاط، وحدد المدة الزمنية بدقة
              </p>
            </div>

            {/* 1. Serial & Client Info */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-black text-slate-800">
                    1. سيريال جهاز العميل:
                  </label>
                  <button
                    type="button"
                    onClick={() => setTargetSerial(currentDeviceSerial)}
                    className="text-[10px] font-black text-[#0F4C5C] hover:underline cursor-pointer"
                  >
                    سيريال جهازي
                  </button>
                </div>
                <input
                  type="text"
                  dir="ltr"
                  value={targetSerial}
                  onChange={(e) => setTargetSerial(e.target.value.toUpperCase())}
                  placeholder="HSB-XXXX-XXXX"
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 text-center font-mono text-xs font-black tracking-wider text-slate-900 uppercase focus:outline-none focus:border-[#0F4C5C] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-800 mb-1">
                  اسم العميل / المتجر:
                </label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="مثال: محمصة وكافيه السلطان"
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0F4C5C] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-800 mb-1">
                  رقم واتساب العميل (اختياري):
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 text-center font-mono text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0F4C5C] focus:bg-white"
                />
              </div>
            </div>

            {/* 2. Activity Mode Selection (Luxury Dark 12-Sector System) */}
            <div className="space-y-2">
              <label className="block text-xs font-black text-slate-800 flex items-center gap-1.5">
                <Store className="h-4 w-4 text-[#0F4C5C]" />
                <span>2. اختر نوع نشاط العميل (نظام Luxury Dark — يقفل البرنامج على هذا النشاط):</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {LUXURY_13_SECTOR_LIST.map((sec) => {
                  const active =
                    sec.activityMode === 'beauty_salon'
                      ? targetActivity === 'beauty_salon' &&
                        targetSalonGender === sec.salonGender
                      : targetActivity === sec.activityMode;
                  return (
                    <button
                      key={sec.key}
                      type="button"
                      onClick={() => {
                        setTargetActivity(sec.activityMode);
                        if (sec.salonGender) {
                          setTargetSalonGender(sec.salonGender);
                        }
                      }}
                      className={`p-3 rounded-xl bg-[#0f172a] border text-right flex items-center justify-between gap-2 transition cursor-pointer ${
                        active
                          ? `${sec.border} ring-2 ring-emerald-400/70 shadow-md`
                          : `${sec.border} opacity-80 hover:opacity-100`
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`h-8 w-8 rounded-lg ${sec.bgSoft} border ${sec.border} flex items-center justify-center text-base shrink-0`}
                        >
                          {sec.icon}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-black text-white truncate">
                            {sec.nameAr}
                          </div>
                          <div className={`text-[10px] font-bold ${sec.text} truncate`}>
                            {sec.code} · {sec.reasonAr}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full animate-pulse"
                          style={{
                            backgroundColor: sec.dot,
                            boxShadow: `0 0 8px ${sec.dot}`,
                          }}
                        />
                        {active && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. License Duration Selector */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-[#0F4C5C]" />
                  <span>3. حدد مدة استخدام العميل للبرنامج:</span>
                </label>
                <button
                  type="button"
                  onClick={() => setUseExactDate(!useExactDate)}
                  className="text-[11px] font-black text-[#0F4C5C] hover:underline cursor-pointer"
                >
                  {useExactDate
                    ? 'اختيار المدة بالأيام أو الشهور'
                    : 'أو تحديد تاريخ انتهاء محدد'}
                </button>
              </div>

              {!useExactDate ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {LICENSE_DURATION_PRESETS.map((preset) => {
                      const isSel = durationPreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setDurationPreset(preset.id)}
                          className={`py-2.5 px-3 rounded-xl text-xs font-black border transition cursor-pointer ${
                            isSel
                              ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-[#0F4C5C]/40'
                          }`}
                        >
                          {preset.shortBadgeAr}
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Days Row */}
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setDurationPreset('custom_days')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                        durationPreset === 'custom_days'
                          ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      تحديد عدد أيام مخصص:
                    </button>

                    <div className="flex items-center gap-2 flex-1 max-w-[200px]">
                      <input
                        type="number"
                        min="1"
                        max="3650"
                        value={customDays}
                        onChange={(e) => {
                          setDurationPreset('custom_days');
                          setCustomDays(e.target.value);
                        }}
                        className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-center font-mono text-xs font-black text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                      />
                      <span className="text-xs font-black text-slate-700">
                        يوم
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
                  <span className="text-xs font-black text-slate-800">
                    اختر تاريخ انتهاء الترخيص:
                  </span>
                  <input
                    type="date"
                    dir="ltr"
                    value={exactDate}
                    onChange={(e) => setExactDate(e.target.value)}
                    className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 font-mono text-xs font-black text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleGenerateKey(true)}
              className="w-full py-3.5 rounded-xl bg-[#0F4C5C] hover:bg-[#092E38] text-white font-black text-sm flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>توليد وحفظ مفتاح الترخيص في سجل العملاء</span>
            </button>
          </div>

          {/* Left Column: Ready Activation Key & Instant Actions */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-3xl bg-[#0F172A] text-white p-6 border border-slate-800 shadow-xl space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3.5">
                <div className="text-sm font-black text-teal-300 flex items-center gap-2">
                  <Key className="h-4 w-4" />
                  <span>كود التفعيل الجاهز للعميل</span>
                </div>
                <span className="text-[11px] font-bold text-amber-400">
                  {generatedSummary}
                </span>
              </div>

              {/* Key Box */}
              <div className="rounded-2xl bg-slate-950 border border-slate-800 p-4 text-center space-y-2">
                <div className="text-[11px] text-slate-400 font-bold">
                  انسخ هذا الكود وأرسله للعميل لتفعيل برنامجه:
                </div>
                <div
                  dir="ltr"
                  className="font-mono text-base sm:text-lg font-black tracking-wider text-emerald-400 select-all break-all"
                >
                  {generatedKey || 'HSB-RST-LIFETIME-XXXX-XXXX'}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleCopy('main_key', generatedKey)}
                  className="w-full py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Copy className="h-4 w-4 text-[#0F4C5C]" />
                  <span>
                    {copiedId === 'main_key'
                      ? 'تم نسخ كود التفعيل بنجاح ✓'
                      : 'نسخ كود التفعيل فقط'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      'wa_card',
                      buildWhatsappCardText(
                        clientName,
                        targetSerial,
                        targetActivity,
                        generatedSummary,
                        generatedKey
                      )
                    )
                  }
                  className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Copy className="h-4 w-4 text-teal-300" />
                  <span>
                    {copiedId === 'wa_card'
                      ? 'تم نسخ رسالة التفعيل الكاملة ✓'
                      : 'نسخ بطاقة التفعيل الكاملة (للواتساب)'}
                  </span>
                </button>

                <a
                  href={`https://wa.me/${
                    clientPhone.trim()
                      ? clientPhone.trim().startsWith('2')
                        ? clientPhone.trim()
                        : `2${clientPhone.trim()}`
                      : ''
                  }?text=${encodeURIComponent(
                    buildWhatsappCardText(
                      clientName,
                      targetSerial,
                      targetActivity,
                      generatedSummary,
                      generatedKey
                    )
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center justify-center gap-2 transition"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>إرسال الكود للعميل عبر واتساب مباشرة</span>
                </a>
              </div>

              <div className="pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={handleActivateCurrentDeviceAndOpenApp}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-l from-[#0F4C5C] to-[#159A9C] hover:opacity-95 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>تفعيل هذا الجهاز بهذه الإعدادات وفتح البرنامج ←</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 1. LIVE LICENSE & SUBSCRIPTION INSPECTOR (كاشف وفاحص تفاصيل أي كود تفعيل أو اشتراك) */}
        <div className="rounded-3xl bg-white border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#0F4C5C]" />
                <span>فاحص وكاشف تفاصيل الاشتراكات وأكواد التفعيل (License Decoder)</span>
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                أدخل أي كود تفعيل أرسلته لعميل لمعرفة (نوع قطاعه + تاريخ انتهاء اشتراكه + عدد الأيام المتبقية بالضبط + مطابقته للسيريال)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-black text-slate-700 mb-1">
                أدخل كود التفعيل المراد فحصه وكشف تفاصيل اشتراكه:
              </label>
              <input
                type="text"
                dir="ltr"
                value={inspectKeyInput}
                onChange={(e) => setInspectKeyInput(e.target.value.toUpperCase())}
                placeholder="مثال: HSB-GYM-20271005-XXXX-XXXX"
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 font-mono text-xs sm:text-sm font-black text-slate-900 uppercase focus:outline-none focus:border-[#0F4C5C] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                سيريال جهاز العميل (اختياري للتحقق من المطابقة):
              </label>
              <input
                type="text"
                dir="ltr"
                value={inspectSerialInput}
                onChange={(e) => setInspectSerialInput(e.target.value.toUpperCase())}
                placeholder="HSB-XXXX-XXXX"
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 font-mono text-xs sm:text-sm font-black text-slate-900 uppercase focus:outline-none focus:border-[#0F4C5C] focus:bg-white"
              />
            </div>
          </div>

          {inspectKeyDetails && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
              {!inspectKeyDetails.validFormat ? (
                <div className="text-xs font-black text-rose-700">
                  {inspectKeyDetails.message}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="bg-white rounded-xl p-3 border border-slate-200/80">
                    <div className="text-[11px] font-bold text-slate-500">القطاع / النشاط المرخص:</div>
                    <div className="font-black text-[#0F4C5C] mt-1 text-sm">
                      {inspectKeyDetails.actTitle} ({inspectKeyDetails.actCode})
                    </div>
                  </div>
                  <div className="bg-white rounded-xl p-3 border border-slate-200/80">
                    <div className="text-[11px] font-bold text-slate-500">تاريخ انتهاء الاشتراك:</div>
                    <div className="font-mono font-black text-slate-900 mt-1 text-sm" dir="ltr">
                      {inspectKeyDetails.expiresAtIso}
                    </div>
                  </div>
                  <div className="bg-white rounded-xl p-3 border border-slate-200/80">
                    <div className="text-[11px] font-bold text-slate-500">حالة الاشتراك والأيام المتبقية:</div>
                    <div className="mt-1">
                      <span className={`inline-block px-2.5 py-1 rounded-lg border text-[11px] font-black ${inspectKeyDetails.subEval?.badgeColor}`}>
                        {inspectKeyDetails.subEval?.badgeText}
                      </span>
                    </div>
                  </div>
                  <div className="bg-white rounded-xl p-3 border border-slate-200/80">
                    <div className="text-[11px] font-bold text-slate-500">التوقيع الرقمي ومطابقة السيريال:</div>
                    <div className="font-black mt-1 text-xs">
                      {inspectKeyDetails.serialMatchStatus === 'not_checked' ? (
                        <span className="text-slate-600">أدخل سيريال العميل للتحقق من المطابقة</span>
                      ) : inspectKeyDetails.serialMatchStatus === 'matched' ? (
                        <span className="text-emerald-700">✓ الكود أصلي ومطابق 100% لسيريال العميل</span>
                      ) : (
                        <span className="text-rose-700">✗ الكود غير مطابق لهذا السيريال</span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2. ISSUED CUSTOMER LICENSES & SUBSCRIPTIONS CRM REGISTRY */}
        <div className="rounded-3xl bg-white border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Clock className="h-5 w-5 text-[#0F4C5C]" />
                <span>سجل متابعة اشتراكات العملاء والتجديد ({issuedList.length})</span>
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                يعرض لك تلقائياً حالة اشتراك كل عميل، عدد الأيام المتبقية، التنبيه قبل الانتهاء، والتجديد الفوري بضغطة زر
              </p>
            </div>

            {/* Summary KPI Pills */}
            {(() => {
              let activeCount = 0;
              let expiringSoonCount = 0;
              let expiredCount = 0;
              issuedList.forEach((it) => {
                const st = evaluateSubscriptionItemStatus(it.expiresAt).status;
                if (st === 'expired') expiredCount++;
                else if (st === 'expiring_soon') expiringSoonCount++;
                else activeCount++;
              });
              return (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setRegistryFilter('all')}
                    className={`px-3 py-1.5 rounded-xl font-black border transition cursor-pointer ${
                      registryFilter === 'all'
                        ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    الكل ({issuedList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegistryFilter('active')}
                    className={`px-3 py-1.5 rounded-xl font-black border transition cursor-pointer ${
                      registryFilter === 'active'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    ساري ({activeCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegistryFilter('expiring_soon')}
                    className={`px-3 py-1.5 rounded-xl font-black border transition cursor-pointer ${
                      registryFilter === 'expiring_soon'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    ينتهي قريباً ({expiringSoonCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegistryFilter('expired')}
                    className={`px-3 py-1.5 rounded-xl font-black border transition cursor-pointer ${
                      registryFilter === 'expired'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                    }`}
                  >
                    منتهي يحتاج تجديد ({expiredCount})
                  </button>
                </div>
              );
            })()}
          </div>

          {issuedList.length > 0 && (
            <div>
              <input
                type="text"
                value={registrySearch}
                onChange={(e) => setRegistrySearch(e.target.value)}
                placeholder="ابحث باسم العميل، رقم الموبايل، سيريال الجهاز، أو النشاط..."
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0F4C5C] focus:bg-white"
              />
            </div>
          )}

          {issuedList.length === 0 ? (
            <div className="text-center py-8 text-xs font-bold text-slate-400">
              لا توجد تراخيص محفوظة في السجل بعد — اضغط «توليد وحفظ مفتاح الترخيص» لإضافتها هنا ومتابعة مواعيد تجديدها.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-700 border-b border-slate-200">
                    <th className="py-3 px-3 font-black">العميل / المتجر</th>
                    <th className="py-3 px-3 font-black">سيريال الجهاز</th>
                    <th className="py-3 px-3 font-black">النشاط</th>
                    <th className="py-3 px-3 font-black">حالة الاشتراك والأيام المتبقية</th>
                    <th className="py-3 px-3 font-black">كود التفعيل</th>
                    <th className="py-3 px-3 font-black">تجديد وإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {issuedList
                    .filter((item) => {
                      const st = evaluateSubscriptionItemStatus(item.expiresAt).status;
                      if (registryFilter === 'active' && st !== 'active' && st !== 'lifetime') return false;
                      if (registryFilter === 'expiring_soon' && st !== 'expiring_soon') return false;
                      if (registryFilter === 'expired' && st !== 'expired') return false;
                      if (registrySearch.trim()) {
                        const q = registrySearch.trim().toLowerCase();
                        const matchName = item.customerName.toLowerCase().includes(q);
                        const matchPhone = (item.customerPhone || '').toLowerCase().includes(q);
                        const matchSerial = item.deviceSerial.toLowerCase().includes(q);
                        const matchAct = getActivityArabicTitle(item.activity).toLowerCase().includes(q);
                        return matchName || matchPhone || matchSerial || matchAct;
                      }
                      return true;
                    })
                    .map((item) => {
                      const liveEval = evaluateSubscriptionItemStatus(item.expiresAt);
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/80">
                          <td className="py-3 px-3 font-black text-slate-900">
                            <div>{item.customerName}</div>
                            {item.customerPhone && (
                              <div className="text-[11px] font-mono text-slate-500">
                                {item.customerPhone}
                              </div>
                            )}
                            <div className="text-[10px] font-bold text-slate-400">
                              أُصدر: {item.createdAtIso}
                            </div>
                          </td>
                          <td
                            className="py-3 px-3 font-mono font-bold text-slate-700"
                            dir="ltr"
                          >
                            {item.deviceSerial}
                          </td>
                          <td className="py-3 px-3">
                            {(() => {
                              const sec = getLuxurySectorTheme(item.activity);
                              return (
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-xl bg-[#0f172a] border ${sec.border} px-2.5 py-1 text-[11px] font-black text-white`}
                                >
                                  <span
                                    className={`inline-flex h-5 w-5 items-center justify-center rounded-md ${sec.bgSoft} text-xs shrink-0`}
                                  >
                                    {sec.icon}
                                  </span>
                                  <span>{sec.shortAr}</span>
                                  <span
                                    className="h-2 w-2 rounded-full animate-pulse shrink-0"
                                    style={{
                                      backgroundColor: sec.dot,
                                      boxShadow: `0 0 6px ${sec.dot}`,
                                    }}
                                  />
                                </span>
                              );
                            })()}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-lg border text-[11px] font-black ${liveEval.badgeColor}`}
                            >
                              {liveEval.badgeText}
                            </span>
                          </td>
                          <td
                            className="py-3 px-3 font-mono font-black text-slate-900"
                            dir="ltr"
                          >
                            {item.licenseKey}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleQuickRenewCustomer(item)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#0F4C5C] hover:bg-[#092E38] text-white font-black text-[11px] cursor-pointer"
                                title="توليد كود تجديد جديد لهذا العميل بنفس السيريال والنشاط"
                              >
                                🔄 تجديد الاشتراك
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopy(item.id, item.licenseKey)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-[11px] cursor-pointer"
                              >
                                {copiedId === item.id ? 'تم النسخ' : 'نسخ'}
                              </button>
                              <a
                                href={`https://wa.me/${
                                  item.customerPhone?.trim()
                                    ? item.customerPhone.trim().startsWith('2')
                                      ? item.customerPhone.trim()
                                      : `2${item.customerPhone.trim()}`
                                    : ''
                                }?text=${encodeURIComponent(
                                  buildWhatsappCardText(
                                    item.customerName,
                                    item.deviceSerial,
                                    item.activity,
                                    liveEval.badgeText,
                                    item.licenseKey
                                  )
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-black text-[11px]"
                                title="إرسال الكود أو تذكير التجديد عبر واتساب"
                              >
                                واتساب
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  saveIssuedList(
                                    issuedList.filter((x) => x.id !== item.id)
                                  );
                                  if (
                                    item.deviceSerial.trim().toUpperCase() ===
                                      currentDeviceSerial.trim().toUpperCase() ||
                                    licenseState.licenseKey === item.licenseKey
                                  ) {
                                    clearActivatedCustomerLicense(
                                      item.activity,
                                      item.licenseKey
                                    );
                                    const revokedState =
                                      getSavedLicenseState(currentBusinessType);
                                    onActivateThisDevice(
                                      revokedState,
                                      currentBusinessType
                                    );
                                    setStatusBanner(
                                      `🔒 تم حذف وسحب ترخيص «${item.customerName}» وإيقاف تفعيل الجهاز فوراً!`
                                    );
                                  } else {
                                    setStatusBanner(
                                      `تم حذف ترخيص «${item.customerName}» من السجل.`
                                    );
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-black text-[11px] flex items-center gap-1 cursor-pointer"
                                title="حذف الترخيص وسحب التفعيل من الجهاز فوراً"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>حذف وسحب الترخيص</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      <MarketerInteractiveGuideModal
        isOpen={isSalesGuideOpen}
        onClose={() => setIsSalesGuideOpen(false)}
        currentBusinessType={targetActivity}
        onSelectActivity={(act) => setTargetActivity(act)}
      />

      <DeliveryAggregatorBridgeModal
        isOpen={isAggregatorModalOpen}
        onClose={() => setIsAggregatorModalOpen(false)}
      />
    </div>
  );
};
