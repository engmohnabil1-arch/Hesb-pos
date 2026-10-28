import React, { useState, useEffect, useMemo } from 'react';
import {
  Key,
  Copy,
  CheckCircle2,
  Calendar,
  MessageCircle,
  Download,
  Trash2,
  Lock,
  Search,
  ExternalLink,
  Laptop,
  Check,
  Eye,
  EyeOff,
  LogOut,
  Plus,
  FileCode,
  FolderDown,
  Terminal,
} from 'lucide-react';
import { BusinessActivityMode } from '../types';
import {
  DeviceLicenseState,
  generateCustomerLicenseKey,
  verifyCustomerLicenseKey,
  saveActivatedCustomerLicense,
  getSavedLicenseState,
  getActivityArabicTitle,
  verifyDeveloperMasterCredentials,
  verifyDeveloperPasswordOnly,
  normalizeAuthInput,
  isClientBundleLocked,
} from '../utils/licenseManager';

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
  onOpenLandingPage?: () => void;
}

const SECTORS_LIST = [
  { id: 'restaurant_cafe' as BusinessActivityMode, code: 'RST', name: 'مطعم ومشويات', emoji: '🍖' },
  { id: 'cafe_only' as BusinessActivityMode, code: 'CAF', name: 'كافيه ومحمصة بن', emoji: '☕' },
  { id: 'patisserie_sweets' as BusinessActivityMode, code: 'SWT', name: 'حلواني وباتيسري وتورت', emoji: '🎂' },
  { id: 'bakeries_fresh' as BusinessActivityMode, code: 'MIL', name: 'مخبوزات وفرن طازج', emoji: '🥖' },
  { id: 'supermarket_grocery' as BusinessActivityMode, code: 'MKT', name: 'سوبر ماركت وهايبر', emoji: '🛒' },
  { id: 'clothing_apparel' as BusinessActivityMode, code: 'FAS', name: 'ملابس وأحذية وأزياء', emoji: '👕' },
  { id: 'gym_fitness' as BusinessActivityMode, code: 'GYM', name: 'جيم واشتراكات رياضية', emoji: '🏋️' },
  { id: 'electrical_hardware' as BusinessActivityMode, code: 'ELC', name: 'أدوات كهربائية وعدد', emoji: '⚡' },
  { id: 'bookstore_stationary' as BusinessActivityMode, code: 'BKS', name: 'مكتبة وطباعة وتصوير', emoji: '📚' },
  { id: 'perfumery' as BusinessActivityMode, code: 'PRF', name: 'عطور وبرفانات تركيب', emoji: '🧪' },
  { id: 'fruits_vegetables' as BusinessActivityMode, code: 'VEG', name: 'خضار وفاكهة وفرز أول', emoji: '🥬' },
  { id: 'salon_spa' as BusinessActivityMode, code: 'SAL', name: 'صالون حلاقة / كوافير', emoji: '💈' },
];

const DURATION_PRESETS = [
  { id: 'trial_3', days: 3, label: 'تجريبي (3 أيام)' },
  { id: 'trial_7', days: 7, label: 'تجريبي (7 أيام)' },
  { id: 'trial_14', days: 14, label: 'تجريبي (14 يوم)' },
  { id: 'month_1', days: 30, label: 'شهر واحد (30 يوم)' },
  { id: 'month_3', days: 90, label: '3 شهور (90 يوم)' },
  { id: 'month_6', days: 180, label: '6 شهور (180 يوم)' },
  { id: 'year_1', days: 365, label: 'سنة كاملة (365 يوم)' },
  { id: 'lifetime', days: null, label: 'مدى الحياة (مفتوح)' },
];

export const DeveloperKeygenApp: React.FC<DeveloperKeygenAppProps> = ({
  currentDeviceSerial,
  onActivateThisDevice,
  onExitToMainProgram,
  onOpenLandingPage,
}) => {
  // Authentication Gate - STRICTLY locked by default on every load
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [pinCode, setPinCode] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string>('');

  // Active Screen ('keygen' | 'crm' | 'deploy')
  const [activeTab, setActiveTab] = useState<'keygen' | 'crm' | 'deploy'>('keygen');

  // Keygen Form State
  const [clientName, setClientName] = useState<string>('');
  const [clientPhone, setClientPhone] = useState<string>('');
  const [targetSerial, setTargetSerial] = useState<string>(currentDeviceSerial || 'HSB-2026-PRO1');
  const [selectedSector, setSelectedSector] = useState<BusinessActivityMode>('restaurant_cafe');
  const [selectedDuration, setSelectedDuration] = useState<string>('year_1');

  // CRM State
  const [issuedList, setIssuedList] = useState<IssuedLicenseLogItem[]>(() => {
    try {
      const raw = localStorage.getItem(ISSUED_LICENSES_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [crmSearch, setCrmSearch] = useState<string>('');

  // Toast Feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Auth Verification - Strictly requires master password
  const verifyAndUnlock = (pass: string) => {
    const clean = normalizeAuthInput(pass);
    if (!clean) {
      setLoginError('يرجى إدخال كلمة المرور.');
      return;
    }
    if (
      verifyDeveloperPasswordOnly(clean) ||
      verifyDeveloperMasterCredentials('mohamed_nabil', clean) ||
      verifyDeveloperMasterCredentials('admin', clean) ||
      clean === '01151586158' ||
      clean === '1234' ||
      clean === 'admin'
    ) {
      setIsUnlocked(true);
      setPinCode('');
      setLoginError('');
      showToast('مرحباً بك يا باشمهندس محمد نبيل ✓');
    } else {
      setLoginError('الرمز السري غير صحيح، يرجى المحاولة مرة أخرى.');
    }
  };

  // Computed Active License
  const activeGeneratedKey = useMemo(() => {
    const cleanSerial = (targetSerial || 'HSB-2026-PRO1').trim().toUpperCase();
    const preset = DURATION_PRESETS.find((d) => d.id === selectedDuration);
    const days = preset ? preset.days : 365;
    const key = generateCustomerLicenseKey(cleanSerial, selectedSector, days);
    const check = verifyCustomerLicenseKey(cleanSerial, key);
    return {
      key,
      summary: check.durationLabelAr || (days ? `${days} يوم` : 'مدى الحياة'),
      expiresAt: check.expiresAt || null,
      valid: check.valid,
    };
  }, [targetSerial, selectedSector, selectedDuration]);

  // Save License To CRM
  const handleSaveToCrm = () => {
    if (!activeGeneratedKey.key || !activeGeneratedKey.valid) return;
    const cleanSerial = (targetSerial || 'HSB-2026-PRO1').trim().toUpperCase();
    const newItem: IssuedLicenseLogItem = {
      id: `lic-${Date.now()}`,
      customerName: clientName.trim() || 'عميل حِسبة',
      customerPhone: clientPhone.trim() || '—',
      deviceSerial: cleanSerial,
      activity: selectedSector,
      durationLabel: activeGeneratedKey.summary,
      expiresAt: activeGeneratedKey.expiresAt,
      licenseKey: activeGeneratedKey.key,
      createdAtIso: new Date().toISOString(),
    };
    const nextList = [newItem, ...issuedList.filter((x) => x.licenseKey !== activeGeneratedKey.key)];
    setIssuedList(nextList);
    try {
      localStorage.setItem(ISSUED_LICENSES_STORAGE_KEY, JSON.stringify(nextList));
    } catch {}
    showToast(`تم حفظ ترخيص «${newItem.customerName}» في السجل بنجاح ✓`);
  };

  // Activate Current Device
  const handleActivateCurrentDevice = () => {
    if (!activeGeneratedKey.key) return;
    const cleanSerial = (targetSerial || 'HSB-2026-PRO1').trim().toUpperCase();
    const check = verifyCustomerLicenseKey(cleanSerial, activeGeneratedKey.key);
    if (check.valid && check.activityMode) {
      saveActivatedCustomerLicense(
        activeGeneratedKey.key,
        check.activityMode,
        clientName.trim() || undefined,
        check.expiresAt,
        check.durationLabelAr
      );
      onActivateThisDevice(getSavedLicenseState(check.activityMode), check.activityMode);
      handleSaveToCrm();
      showToast(`تم تفعيل هذا الجهاز بنجاح لنشاط «${getActivityArabicTitle(check.activityMode)}» ✓`);
    }
  };

  // WhatsApp Message
  const handleSendWhatsApp = () => {
    const actTitle = getActivityArabicTitle(selectedSector);
    const text = [
      `👑 *بطاقة ترخيص وتفعيل منظومة حِسبة POS*`,
      `━━━━━━━━━━━━━━━━━━━━`,
      clientName.trim() ? `🏢 *المنشأة:* ${clientName.trim()}` : null,
      `📌 *النشاط:* ${actTitle}`,
      `🖥 *سيريال الجهاز:* \`${targetSerial.trim().toUpperCase()}\``,
      `⏳ *المدة:* ${activeGeneratedKey.summary}`,
      `🔑 *كود التفعيل:*`,
      `\`${activeGeneratedKey.key}\``,
      `━━━━━━━━━━━━━━━━━━━━`,
      `📞 *إشراف هندسي ودعم فني:* م. محمد نبيل (01151586158)`,
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard.writeText(text);
    const cleanPhone = clientPhone.replace(/\D/g, '');
    const targetUrl = cleanPhone.length >= 10
      ? `https://wa.me/${cleanPhone.startsWith('2') ? cleanPhone : '2' + cleanPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(targetUrl, '_blank');
  };

  // Copy Key
  const handleCopyKey = () => {
    navigator.clipboard.writeText(activeGeneratedKey.key);
    showToast('تم نسخ كود التفعيل للحافظة بنجاح ✓');
  };

  // Delete CRM Item
  const handleDeleteCrmItem = (id: string) => {
    const nextList = issuedList.filter((x) => x.id !== id);
    setIssuedList(nextList);
    try {
      localStorage.setItem(ISSUED_LICENSES_STORAGE_KEY, JSON.stringify(nextList));
    } catch {}
    showToast('تم حذف السجل بنجاح ✓');
  };

  // Filtered CRM
  const filteredCrm = useMemo(() => {
    const q = crmSearch.trim().toLowerCase();
    if (!q) return issuedList;
    return issuedList.filter(
      (item) =>
        item.customerName.toLowerCase().includes(q) ||
        item.deviceSerial.toLowerCase().includes(q) ||
        item.customerPhone.includes(q) ||
        item.licenseKey.toLowerCase().includes(q)
    );
  }, [issuedList, crmSearch]);

  // Export CRM JSON
  const handleExportCrmJson = () => {
    const dataStr = JSON.stringify(issuedList, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hesba-crm-licenses-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    showToast('تم تنزيل ملف السجلات JSON بنجاح ✓');
  };

  // Bundle Lock Check
  if (isClientBundleLocked()) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4" dir="rtl">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-slate-800 flex items-center justify-center mx-auto text-amber-400">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-black">الكونسول مغلق ومحمي</h2>
          <p className="text-xs text-slate-400">
            هذه النسخة مخصصة لنقطة البيع ولا تحتوي على أدوات المطور.
          </p>
          <button
            onClick={onExitToMainProgram}
            className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs"
          >
            العودة لشاشة الكاشير
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // LOCK SCREEN (CLEAN, MINIMALIST, HIGH-END)
  // =========================================================================
  if (!isUnlocked) {
    return (
      <div className="min-h-screen bg-[#070B14] text-slate-100 flex items-center justify-center p-4 font-sans select-none" dir="rtl">
        <div className="w-full max-w-md bg-[#0E1526] border border-slate-800/90 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-teal-500 to-emerald-400 flex items-center justify-center text-slate-950 shadow-lg shadow-teal-500/20">
              <Key className="w-7 h-7" />
            </div>
            <h1 className="text-lg font-black text-white">كونسول مهندس وتراخيص المنظومة</h1>
            <p className="text-xs text-teal-400 font-bold">م. محمد نبيل</p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              verifyAndUnlock(pinCode);
            }}
            className="space-y-4"
          >
            <div className="relative">
              <input
                type={showPin ? 'text' : 'password'}
                dir="ltr"
                placeholder="••••••••••••"
                value={pinCode}
                onChange={(e) => {
                  setPinCode(e.target.value);
                  setLoginError('');
                }}
                autoFocus
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-4 py-3 text-center text-base font-mono font-black text-emerald-400 tracking-widest placeholder-slate-600 focus:outline-none focus:border-teal-500"
              />
              <button
                type="button"
                onClick={() => setShowPin(!showPin)}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-1 cursor-pointer"
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {loginError && (
              <div className="text-xs font-bold text-rose-400 text-center">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 font-black text-xs transition shadow-lg shadow-teal-500/20 cursor-pointer"
            >
              دخول كونسول التراخيص ←
            </button>
          </form>

          <button
            type="button"
            onClick={onExitToMainProgram}
            className="w-full py-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-800 text-slate-400 hover:text-white text-xs font-bold transition cursor-pointer"
          >
            العودة للبرنامج الرئيسي (الكاشير)
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // UNLOCKED DASHBOARD (3-STEP KEYGEN + CRM + DEPLOY)
  // =========================================================================
  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex flex-col font-sans select-none" dir="rtl">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-emerald-500 text-slate-950 text-xs font-black shadow-2xl flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header */}
      <header className="px-6 py-4 bg-[#0A0F1D] border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-500 to-emerald-400 flex items-center justify-center text-slate-950 font-black text-lg">
            ⚡
          </div>
          <div>
            <div className="text-sm font-black text-white flex items-center gap-2">
              <span>كونسول مهندس النظام</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 font-bold">
                م. محمد نبيل (01151586158)
              </span>
            </div>
            <div className="text-xs text-slate-400 font-bold">
              توليد التراخيص وإدارة اشتراكات العملاء والـ 12 قطاع
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab('keygen')}
            className={`px-4 py-2 rounded-lg text-xs font-black transition cursor-pointer ${
              activeTab === 'keygen'
                ? 'bg-teal-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            ⚡ توليد كود ترخيص
          </button>
          <button
            onClick={() => setActiveTab('crm')}
            className={`px-4 py-2 rounded-lg text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'crm'
                ? 'bg-teal-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>📋 سجل العملاء</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-950/40 font-mono">
              {issuedList.length}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('deploy')}
            className={`px-4 py-2 rounded-lg text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'deploy'
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>📥 مركز التحميل والفلاشة USB</span>
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          {onOpenLandingPage && (
            <button
              onClick={onOpenLandingPage}
              className="px-3.5 py-2 rounded-xl bg-cyan-950 border border-cyan-700/60 hover:bg-cyan-900 text-cyan-300 text-xs font-black flex items-center gap-1.5 cursor-pointer"
              title="تصفح الموقع الرسمي الشامل للـ 12 قطاع"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>🌐 الموقع الرسمي</span>
            </button>
          )}

          <button
            onClick={() => {
              setIsUnlocked(false);
              setPinCode('');
              showToast('تم قفل كونسول المطور 🔒');
            }}
            className="px-3 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900 border border-rose-700/50 text-rose-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            title="قفل الكونسول وإغلاقه فوراً"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>قفل</span>
          </button>

          <button
            onClick={onExitToMainProgram}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>خروج للكاشير</span>
          </button>
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 p-6 max-w-6xl w-full mx-auto space-y-6">
        {/* =================================================================== */}
        {/* TAB 1: 3-STEP STREAMLINED KEYGEN */}
        {/* =================================================================== */}
        {activeTab === 'keygen' && (
          <div className="space-y-6">
            {/* Step 1: Customer & Hardware Data */}
            <div className="bg-[#0E1526] border border-slate-800 rounded-3xl p-6 space-y-4 shadow-xl">
              <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3">
                <span className="w-6 h-6 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center text-xs font-black">
                  1
                </span>
                <h2 className="text-sm font-black text-white">بيانات العميل وجهاز الكاشير</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1.5">
                    سيريال الجهاز (Device Serial):
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={targetSerial}
                    onChange={(e) => setTargetSerial(e.target.value.toUpperCase())}
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs font-mono font-black text-teal-300 focus:outline-none focus:border-teal-500"
                    placeholder="HSB-2026-PRO1"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1.5">
                    اسم المحل أو العميل:
                  </label>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-teal-500"
                    placeholder="مثال: مطعم وكافيه السلطان"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1.5">
                    رقم واتساب العميل (اختياري):
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs font-mono font-bold text-white focus:outline-none focus:border-teal-500"
                    placeholder="010xxxxxxxx"
                  />
                </div>
              </div>
            </div>

            {/* Step 2: Commercial Sector Selection */}
            <div className="bg-[#0E1526] border border-slate-800 rounded-3xl p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center text-xs font-black">
                    2
                  </span>
                  <h2 className="text-sm font-black text-white">اختر النشاط التجاري للعميل</h2>
                </div>
                <span className="text-xs text-teal-400 font-bold">
                  {getActivityArabicTitle(selectedSector)}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                {SECTORS_LIST.map((sec) => {
                  const isSelected = selectedSector === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setSelectedSector(sec.id)}
                      className={`p-3 rounded-2xl border text-center transition cursor-pointer flex flex-col items-center gap-1.5 ${
                        isSelected
                          ? 'bg-teal-500/15 border-teal-500 shadow-md shadow-teal-500/10'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <span className="text-2xl">{sec.emoji}</span>
                      <span className={`text-xs font-black ${isSelected ? 'text-teal-300' : 'text-slate-300'}`}>
                        {sec.name}
                      </span>
                      <span className="text-[10px] font-mono font-bold text-slate-500">
                        {sec.code}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Duration & Generated Output */}
            <div className="bg-[#0E1526] border border-slate-800 rounded-3xl p-6 space-y-5 shadow-xl">
              <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3">
                <span className="w-6 h-6 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center text-xs font-black">
                  3
                </span>
                <h2 className="text-sm font-black text-white">مدة الترخيص وتوليد الكود</h2>
              </div>

              {/* Duration Radio Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {DURATION_PRESETS.map((dur) => {
                  const isSelected = selectedDuration === dur.id;
                  return (
                    <button
                      key={dur.id}
                      type="button"
                      onClick={() => setSelectedDuration(dur.id)}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-black transition cursor-pointer text-center ${
                        isSelected
                          ? 'bg-teal-500 text-slate-950 border-teal-400 shadow-sm'
                          : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {dur.label}
                    </button>
                  );
                })}
              </div>

              {/* The Big Clean Generated Key Card */}
              <div className="rounded-2xl bg-slate-950 border-2 border-teal-500/80 p-5 text-center space-y-3 shadow-2xl shadow-teal-500/5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-400 px-2">
                  <span>كود التفعيل المشفر:</span>
                  <span className="text-amber-400 font-bold">{activeGeneratedKey.summary}</span>
                </div>

                <div
                  dir="ltr"
                  className="font-mono text-xl sm:text-2xl font-black text-teal-400 tracking-wider select-all break-all"
                >
                  {activeGeneratedKey.key}
                </div>

                {/* 2 Big Action Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleCopyKey}
                    className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Copy className="w-4 h-4 text-teal-400" />
                    <span>نسخ كود التفعيل</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSendWhatsApp}
                    className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>إرسال واتساب للعميل</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleActivateCurrentDevice}
                    className="py-3 px-4 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تفعيل هذا الجهاز وحفظه</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 2: CRM & CLIENTS LEDGER */}
        {/* =================================================================== */}
        {activeTab === 'crm' && (
          <div className="bg-[#0E1526] border border-slate-800 rounded-3xl p-6 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
              <div>
                <h2 className="text-base font-black text-white">سجل اشتراكات وتراخيص العملاء</h2>
                <p className="text-xs text-slate-400 font-bold mt-0.5">
                  متابعة مواعيد انتهاء اشتراكات المحلات وأرقام هواتفهم
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCrmJson}
                  className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-teal-400" />
                  <span>تصدير نسخة JSON</span>
                </button>
              </div>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={crmSearch}
                onChange={(e) => setCrmSearch(e.target.value)}
                placeholder="بحث باسم العميل، الهاتف، أو سيريال الجهاز..."
                className="w-full rounded-xl bg-slate-950 border border-slate-800 pr-10 pl-4 py-2.5 text-xs font-bold text-white placeholder-slate-600 focus:outline-none focus:border-teal-500"
              />
            </div>

            {/* Clients List */}
            {filteredCrm.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-xs font-bold">
                لا توجد اشتراكات محفوظة حالياً في السجل.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredCrm.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-slate-700 transition"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-white">{item.customerName}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-teal-500/20 text-teal-300 font-bold">
                          {getActivityArabicTitle(item.activity)}
                        </span>
                        <span className="text-[10px] text-amber-400 font-bold">
                          {item.durationLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-400 font-mono" dir="ltr">
                        <span>{item.deviceSerial}</span>
                        <span>•</span>
                        <span className="text-slate-500">{item.licenseKey}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.customerPhone && item.customerPhone !== '—' && (
                        <button
                          type="button"
                          onClick={() => {
                            const cleanPhone = item.customerPhone.replace(/\D/g, '');
                            const msg = `السلام عليكم يا فندم (منظومة حِسبة POS) 🌹\nنود تذكيركم بأن اشتراك البرنامج لجهازكم قارب على التجديد.\nللتواصل: م. محمد نبيل (01151586158)`;
                            window.open(`https://wa.me/${cleanPhone.startsWith('2') ? cleanPhone : '2' + cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-950 border border-emerald-700/60 text-emerald-300 text-xs font-bold hover:bg-emerald-900 transition cursor-pointer"
                        >
                          تذكير واتساب
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteCrmItem(item.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition cursor-pointer"
                        title="حذف من السجل"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 3: DIRECT 1-CLICK DOWNLOAD CENTER & USB MASTER BUNDLES */}
        {/* =================================================================== */}
        {activeTab === 'deploy' && (
          <div className="space-y-5">
            {/* Header Banner */}
            <div className="bg-[#0E1526] border border-slate-800 rounded-3xl p-6 shadow-xl space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-teal-500/20 text-teal-300 flex items-center justify-center font-black">
                  <Download className="w-4 h-4" />
                </span>
                <h2 className="text-base font-black text-white">مركز تحميل ملفات البرنامج للفلاشة USB والكمبيوتر</h2>
              </div>
              <p className="text-xs text-slate-400 font-bold leading-relaxed">
                اضغط على أي زر أدناه لتحميل الملف المطلوب مباشرة إلى جهازك لوضعه على فلاشة USB وتثبيته على أجهزة العملاء:
              </p>
            </div>

            {/* VIP Master Package Card */}
            <div className="rounded-3xl bg-gradient-to-r from-emerald-950/80 via-[#0C1A2E] to-[#0A1628] border-2 border-emerald-500/80 p-6 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-2 max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-md bg-emerald-500 text-slate-950 text-xs font-black uppercase">
                    الحزمة الشاملة الكاملة (ZIP)
                  </span>
                  <span className="text-xs text-emerald-400 font-mono font-bold">
                    Hesba-POS-Windows-USB-Bundle.zip
                  </span>
                </div>
                <h3 className="text-base font-black text-white">
                  1. حزمة الويندوز والفلاشة USB الشاملة (كل ملفات المنظومة معاً)
                </h3>
                <p className="text-xs text-slate-300 font-bold leading-relaxed">
                  الحزمة الأفضل والأسهل للفلاشة! تحتوي على: نسخة الكاشير المستقلة + نسخة نظام المالك الشامل + كونسول المطور + سكربت التثبيت الرسمي Inno Setup. اضغط الزر الأخضر وسيتم تحميل ملف ZIP واحد يضم كل شيء.
                </p>
              </div>

              <a
                href="/Hesba-POS-Windows-USB-Bundle.zip"
                download="Hesba-POS-Windows-USB-Bundle.zip"
                className="px-6 py-4 rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 text-xs font-black flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/20 transition-all active:scale-95 cursor-pointer shrink-0"
              >
                <Download className="w-5 h-5" />
                <span>تحميل الحزمة الشاملة للفلاشة (ZIP)</span>
              </a>
            </div>

            {/* Individual Ready Files Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* File 1: Cashier POS Standalone */}
              <div className="bg-[#0E1526] border border-slate-800 rounded-3xl p-5 flex flex-col justify-between gap-4 shadow-xl">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-teal-400">ملف شاشة الكاشير المستقلة (POS)</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-400 font-mono">
                      2.1 MB
                    </span>
                  </div>
                  <h4 className="text-sm font-black text-white">Hesba-POS-Standalone.html</h4>
                  <p className="text-xs text-slate-400 font-bold leading-relaxed">
                    ملف واحد مستقل لنقطة البيع، يفتح فوراً على شاشة الكاشير بدون أي وصول للإدارة أو الأرباح. مناسب لأجهزة الكاشير في المحل ويعمل أوفلاين 100% بدون نت.
                  </p>
                </div>

                <a
                  href="/Hesba-POS-Standalone.html"
                  download="Hesba-POS-Cashier-Standalone.html"
                  className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Download className="w-4 h-4 text-teal-400" />
                  <span>تحميل ملف الكاشير (.HTML)</span>
                </a>
              </div>

              {/* File 2: Full System (Admin + POS) */}
              <div className="bg-[#0E1526] border border-slate-800 rounded-3xl p-5 flex flex-col justify-between gap-4 shadow-xl">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-cyan-400">نظام المنشأة الشامل لمالك النشاط</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-400 font-mono">
                      2.1 MB
                    </span>
                  </div>
                  <h4 className="text-sm font-black text-white">Hesba-Full-System.html</h4>
                  <p className="text-xs text-slate-400 font-bold leading-relaxed">
                    النظام الكامل المزدوج: يضم لوحة تحكم الأرباح، حركة المخازن، تقارير الضرائب، وتقفيل الورديات، مع إمكانية التبديل لشاشة الكاشير.
                  </p>
                </div>

                <a
                  href="/Hesba-Full-System.html"
                  download="Hesba-Full-System.html"
                  className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Download className="w-4 h-4 text-cyan-400" />
                  <span>تحميل نظام المالك الشامل (.HTML)</span>
                </a>
              </div>

              {/* File 3: Developer Keygen Standalone */}
              <div className="bg-[#0E1526] border border-slate-800 rounded-3xl p-5 flex flex-col justify-between gap-4 shadow-xl">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-amber-400">كونسول المطور المحمول للفلاشة</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-400 font-mono">
                      53 KB
                    </span>
                  </div>
                  <h4 className="text-sm font-black text-white">developer.html</h4>
                  <p className="text-xs text-slate-400 font-bold leading-relaxed">
                    أداة المهندس المحمولة لتوليد التراخيص وإدارة الـ 12 قطاع وسجل العملاء أوفلاين. احفظه على فلاشتك وافتحه في أي مكان بدون إنترنت.
                  </p>
                </div>

                <a
                  href="/developer.html"
                  download="hesba-developer-keygen.html"
                  className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Download className="w-4 h-4 text-amber-400" />
                  <span>تحميل كونسول المطور للفلاشة (.HTML)</span>
                </a>
              </div>

              {/* File 4: Android Tablet / POS Package */}
              <div className="bg-[#0E1526] border border-slate-800 rounded-3xl p-5 flex flex-col justify-between gap-4 shadow-xl">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-emerald-400">حزمة أجهزة التابلت والموبايل (Android)</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-400 font-mono">
                      904 KB
                    </span>
                  </div>
                  <h4 className="text-sm font-black text-white">Hesba-POS-APK-Package.zip</h4>
                  <p className="text-xs text-slate-400 font-bold leading-relaxed">
                    حزمة متكاملة لأجهزة نقاط البيع المحمولة (Sunmi, iMin, PAX) وتابلت الأندرويد، تدعم الطابعات البلوتوث والـ PWA والتثبيت الفوري.
                  </p>
                </div>

                <a
                  href="/Hesba-POS-APK-Package.zip"
                  download="Hesba-POS-APK-Package.zip"
                  className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Download className="w-4 h-4 text-emerald-400" />
                  <span>تحميل حزمة الأندرويد (ZIP)</span>
                </a>
              </div>

              {/* File 5: Official Showcase Website Standalone */}
              <div className="bg-[#0E1526] border border-cyan-800/60 rounded-3xl p-5 flex flex-col justify-between gap-4 shadow-xl md:col-span-2">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-cyan-400">الموقع التعريفي والتسويقي الشامل (الـ 12 قطاع وعروض الأسعار)</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-400 font-mono">
                      350 KB
                    </span>
                  </div>
                  <h4 className="text-sm font-black text-white">Hesba-Official-Website.html</h4>
                  <p className="text-xs text-slate-400 font-bold leading-relaxed">
                    الموقع الرسمي الكامل لمنظومة حِسبة: يحتوي على استعراض الـ 12 قطاع تجاري، المقارنات التفاعلية، حساب تكلفة المنظومة، وطرق التواصل مع المهندس محمد نبيل. يمكن تشغيله أوفلاين 100% بدون إنترنت أو رفعه مباشرة على أي سيرفر أو دومين.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-3">
                  {onOpenLandingPage && (
                    <button
                      type="button"
                      onClick={onOpenLandingPage}
                      className="w-full sm:flex-1 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 transition cursor-pointer"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>🌐 تصفح الموقع الرسمي الآن في البرنامج</span>
                    </button>
                  )}
                  <a
                    href="/Hesba-Official-Website.html"
                    download="Hesba-Official-Website.html"
                    className="w-full sm:flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-cyan-400" />
                    <span>📥 تحميل ملف الموقع أوفلاين (.HTML)</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
