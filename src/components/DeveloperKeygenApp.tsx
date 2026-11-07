import React, { useState, useMemo } from 'react';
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
  FolderDown,
  Terminal,
  Shield,
  Printer,
  Video,
  FileText,
  HardDrive,
  Building,
  Layers,
  ChevronLeft,
  Loader2,
  Share2,
  Code2,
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
const DEV_SESSION_KEY = 'hisba_dev_app_unlocked_v1';

interface DeveloperKeygenAppProps {
  currentDeviceSerial: string;
  licenseState: DeviceLicenseState;
  currentBusinessType: BusinessActivityMode;
  adminPin?: string;
  onActivateThisDevice: (
    nextState: DeviceLicenseState,
    activity: BusinessActivityMode
  ) => void;
  onExitToMainProgram: () => void;
  onOpenSetupWizard?: () => void;
  onOpenLandingPage?: () => void;
}

const SECTORS_LIST: { id: BusinessActivityMode; code: string; name: string; tag: string }[] = [
  { id: 'restaurant_cafe', code: 'RST', name: 'مطعم ومشويات ومأكولات', tag: 'طاولات + مطبخ + دليفري' },
  { id: 'cafe_only', code: 'CAF', name: 'كافيه ومحمصة بن', tag: 'بار + إضافات + مطحنة' },
  { id: 'patisserie_sweets', code: 'SWT', name: 'حلواني وباتيسري وتورت', tag: 'حجز أوردرات + قطع' },
  { id: 'coffee_mill_only', code: 'MIL', name: 'مخبوزات وفرن طازج وبيكري', tag: 'أفران + شيكارة + عيش' },
  { id: 'supermarket', code: 'MKT', name: 'سوبر ماركت وهايبر وبقالة', tag: 'باركود + موازين + صلاحية' },
  { id: 'retail_fashion', code: 'FAS', name: 'ملابس وأحذية وأزياء', tag: 'مقاسات + ألوان + باركود' },
  { id: 'gym_fitness', code: 'GYM', name: 'جيم واشتراكات رياضية', tag: 'عضويات + باقات + حضور' },
  { id: 'electrical_hardware', code: 'ELC', name: 'أدوات كهربائية وعدد', tag: 'قطع + مسامير + كابلات' },
  { id: 'bookstore_stationary', code: 'BKS', name: 'مكتبة وطباعة وتصوير', tag: 'تصوير + ورق + كتب' },
  { id: 'perfumery', code: 'PRF', name: 'عطور وبرفانات تركيب', tag: 'ملي + زيوت + كحول' },
  { id: 'produce_market', code: 'VEG', name: 'خضار وفاكهة وفرز أول', tag: 'كيلو + وزن سريع' },
  { id: 'beauty_salon', code: 'SLN', name: 'صالون حلاقة وكوافير', tag: 'خدمات + حجوزات + كوافير' },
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
  adminPin = '1234',
  onActivateThisDevice,
  onExitToMainProgram,
  onOpenLandingPage,
}) => {
  // Authentication Gate - single unlock with session caching
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DEV_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [pinCode, setPinCode] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string>('');

  // Active Screen ('keygen' | 'downloads' | 'crm' | 'scripts')
  const [activeTab, setActiveTab] = useState<'keygen' | 'downloads' | 'crm' | 'scripts'>('keygen');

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

  // Active Downloading State & Toast Feedback
  const [downloadingFile, setDownloadingFile] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Robust Blob File Downloader
  const handleDownloadFile = async (url: string, filename: string) => {
    try {
      setDownloadingFile(filename);
      showToast(`جاري تجهيز وتحميل ملف ${filename}...`);

      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`تعذر جلب الملف من الخادم: ${response.status}`);
      }

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);

      showToast(`تم تنزيل ${filename} بنجاح ✓`);
    } catch (_err) {
      // Fallback: direct anchor triggering
      try {
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.target = '_blank';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast(`بدأ تحميل ${filename} عبر المتصفح ✓`);
      } catch (_e) {
        window.open(url, '_blank');
      }
    } finally {
      setDownloadingFile(null);
    }
  };

  // Single Auth Unlock: accepts Developer Passwords or the Admin PIN
  const verifyAndUnlock = (pass: string) => {
    const clean = normalizeAuthInput(pass);
    if (!clean) {
      setLoginError('يرجى إدخال كلمة المرور أو رمز الدخول.');
      return;
    }

    const cleanAdminPin = normalizeAuthInput(adminPin);

    const isMatch =
      (cleanAdminPin && clean === cleanAdminPin) ||
      verifyDeveloperPasswordOnly(clean) ||
      verifyDeveloperMasterCredentials('mohamed_nabil', clean) ||
      verifyDeveloperMasterCredentials('admin', clean);

    if (isMatch) {
      setIsUnlocked(true);
      try {
        sessionStorage.setItem(DEV_SESSION_KEY, '1');
      } catch {}
      setPinCode('');
      setLoginError('');
      showToast('مرحباً بك يا باشمهندس محمد نبيل ✓ تم فتح كونسول الإشراف الهندسي');
    } else {
      setLoginError('رمز المرور غير صحيح. يمكنك إدخال كلمة سر المطور أو رقم PIN الإدارة.');
    }
  };

  const handleLogoutConsole = () => {
    setIsUnlocked(false);
    try {
      sessionStorage.removeItem(DEV_SESSION_KEY);
    } catch {}
    setPinCode('');
    showToast('تم قفل كونسول المطور بنجاح');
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
      `📞 *إشراف هندسي وتطوير:* م. محمد نبيل (01151586158)`,
      `🌐 *الموقع الرسمي:* https://www.hesbapos.com`,
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard.writeText(text);
    const cleanPhone = clientPhone.replace(/\D/g, '');
    const targetUrl =
      cleanPhone.length >= 10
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
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-4 font-sans select-none" dir="rtl">
        <div className="max-w-md w-full bg-slate-800 border border-slate-700 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-slate-700 flex items-center justify-center mx-auto text-amber-400">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-black">الكونسول مغلق ومحمي</h2>
          <p className="text-xs text-slate-300 font-bold leading-relaxed">
            هذه الحزمة مخصصة للمنشأة ونقاط البيع الميدانية فقط، ولا تحتوي على أدوات التفعيل للمطورين.
          </p>
          <button
            onClick={onExitToMainProgram}
            className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs transition cursor-pointer"
          >
            العودة لشاشة الكاشير
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SINGLE ELEGANT UNLOCK GATE (EXECUTIVE SLATE & EMERALD)
  // Accepts Developer Password OR Admin PIN
  // =========================================================================
  if (!isUnlocked) {
    return (
      <div className="min-h-screen bg-slate-900 text-slate-100 flex items-center justify-center p-4 font-sans select-none" dir="rtl">
        <div className="w-full max-w-md bg-slate-800/95 border border-slate-700 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-700 text-white flex items-center justify-center font-black text-xl shadow-lg border border-emerald-500/30">
              حـ
            </div>
            <h1 className="text-lg font-black text-white">بوابة المهندس وتراخيص المنظومة</h1>
            <p className="text-xs text-emerald-400 font-bold">م. محمد نبيل — استشاري ومطور الأنظمة</p>
            <p className="text-[11px] text-slate-400 font-medium">
              أدخل كلمة مرور المطور أو الرقم السري للإدارة لفتح الكونسول مباشرة
            </p>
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
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-4 py-3 text-center text-base font-mono font-black text-emerald-400 tracking-widest placeholder-slate-600 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowPin(!showPin)}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1 cursor-pointer"
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {loginError && (
              <div className="text-xs font-bold text-rose-400 text-center bg-rose-950/40 border border-rose-900/60 rounded-xl p-2.5">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-black text-xs transition shadow-lg shadow-emerald-900/40 cursor-pointer flex items-center justify-center gap-2"
            >
              <Key className="w-4 h-4" />
              <span>دخول كونسول المهندس المباشر</span>
            </button>
          </form>

          <button
            type="button"
            onClick={onExitToMainProgram}
            className="w-full py-2.5 rounded-xl bg-slate-700/60 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold transition cursor-pointer"
          >
            العودة للبرنامج الرئيسي (الكاشير)
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // MAIN EXECUTIVE COCKPIT (ORGANIZED, CORPORATE, NO EMOJIS, CLEAN TABS)
  // =========================================================================
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans select-none" dir="rtl">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-emerald-800 text-white text-xs font-black shadow-2xl border border-emerald-600 flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Video Preview Modal */}
      {videoModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-3xl max-w-3xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-700 pb-3">
              <div className="flex items-center gap-2">
                <Video className="w-5 h-5 text-emerald-400" />
                <h3 className="text-sm font-black text-white">معاينة الفيديو التعريفي الرسمي لمنظومة حِسبة (HD)</h3>
              </div>
              <button
                onClick={() => setVideoModalOpen(false)}
                className="text-xs px-3 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold transition cursor-pointer"
              >
                إغلاق
              </button>
            </div>
            <div className="rounded-2xl overflow-hidden bg-black aspect-video border border-slate-700">
              <video
                src="/hesba-promo.mp4"
                controls
                autoPlay
                className="w-full h-full object-contain"
              >
                متصفحك لا يدعم تشغيل الفيديو المباشر.
              </video>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>دقة الفيديو: 1280x720 HD — صوت استوديو نقي بدون أي تشويش</span>
              <button
                onClick={() => handleDownloadFile('/hesba-promo.mp4', 'Hesba-Promo-Video.mp4')}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>تحميل ملف الفيديو (MP4)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXECUTIVE TOP BAR */}
      <header className="border-b border-slate-800 bg-slate-900/95 sticky top-0 z-30 px-4 sm:px-8 py-3.5 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Brand & Engineer Title */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-black text-lg shadow-md border border-emerald-500/30">
              حـ
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-black text-white tracking-wide">
                  حِسبة — كل شغلك محسوب
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold font-mono">
                  v2026 PRO
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                بوابة المهندس وتراخيص المنظومة — م. محمد نبيل (01151586158)
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2">
            {onOpenLandingPage && (
              <button
                type="button"
                onClick={onOpenLandingPage}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1.5 border border-slate-700 transition cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                <span>الموقع التعريفي</span>
              </button>
            )}

            <button
              type="button"
              onClick={onExitToMainProgram}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <Laptop className="w-3.5 h-3.5" />
              <span>العودة للكاشير</span>
            </button>

            <button
              type="button"
              onClick={handleLogoutConsole}
              className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition cursor-pointer"
              title="قفل الكونسول"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* NAVIGATION TABS */}
        <div className="max-w-7xl mx-auto mt-3 pt-2 border-t border-slate-800 flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('keygen')}
            className={`px-4 py-2 rounded-xl font-black transition flex items-center gap-2 cursor-pointer shrink-0 ${
              activeTab === 'keygen'
                ? 'bg-emerald-700 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>توليد التراخيص وتفعيل الأجهزة</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('downloads')}
            className={`px-4 py-2 rounded-xl font-black transition flex items-center gap-2 cursor-pointer shrink-0 ${
              activeTab === 'downloads'
                ? 'bg-emerald-700 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <FolderDown className="w-3.5 h-3.5" />
            <span>مركز تحميل الحزم والملفات للفلاشة (USB Hub)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('crm')}
            className={`px-4 py-2 rounded-xl font-black transition flex items-center gap-2 cursor-pointer shrink-0 ${
              activeTab === 'crm'
                ? 'bg-emerald-700 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Building className="w-3.5 h-3.5" />
            <span>سجل اشتراكات وتراخيص العملاء ({issuedList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('scripts')}
            className={`px-4 py-2 rounded-xl font-black transition flex items-center gap-2 cursor-pointer shrink-0 ${
              activeTab === 'scripts'
                ? 'bg-emerald-700 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>أدوات التثبيت والهاردوير</span>
          </button>
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-8 space-y-6">
        {/* =================================================================== */}
        {/* TAB 1: KEYGEN & INSTANT HARDWARE ACTIVATION */}
        {/* =================================================================== */}
        {activeTab === 'keygen' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Right: Input Parameters */}
            <div className="lg:col-span-7 bg-slate-800/90 border border-slate-700 rounded-3xl p-6 sm:p-7 space-y-5 shadow-xl">
              <div>
                <h2 className="text-base font-black text-white flex items-center gap-2">
                  <Key className="w-4 h-4 text-emerald-400" />
                  <span>مولد تراخيص الأجهزة والقطاعات (Hardware Keygen)</span>
                </h2>
                <p className="text-xs text-slate-400 font-bold mt-1">
                  توليد كود تفعيل مشفر مقترن ببصمة عتاد الجهاز (HWID) ومخصص لأحد القطاعات الـ 12
                </p>
              </div>

              {/* Step 1: Customer Details */}
              <div className="space-y-3 pt-2 border-t border-slate-700/80">
                <span className="text-xs font-black text-emerald-400">
                  الخطوة الأولى: بيانات العميل والجهاز
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">
                      اسم المنشأة / العميل:
                    </label>
                    <input
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="مثال: مطعم ومشويات الشام"
                      className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-xs font-bold text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">
                      رقم هاتف / واتساب العميل:
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      placeholder="01xxxxxxxxx"
                      className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-xs font-bold text-white placeholder-slate-500 text-left focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-slate-300">
                      سيريال الجهاز المستهدف (Hardware ID):
                    </label>
                    <button
                      type="button"
                      onClick={() => setTargetSerial(currentDeviceSerial)}
                      className="text-[10px] text-emerald-400 hover:underline font-bold cursor-pointer"
                    >
                      استخدام سيريال هذا الجهاز الحالي ({currentDeviceSerial})
                    </button>
                  </div>
                  <input
                    type="text"
                    dir="ltr"
                    value={targetSerial}
                    onChange={(e) => setTargetSerial(e.target.value)}
                    placeholder="HSB-2026-PRO1"
                    className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-xs font-mono font-bold text-emerald-300 uppercase focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Step 2: Sector Selection */}
              <div className="space-y-3 pt-3 border-t border-slate-700/80">
                <span className="text-xs font-black text-emerald-400">
                  الخطوة الثانية: اختيار القطاع التجاري (12 قطاع مجهز)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {SECTORS_LIST.map((sector) => {
                    const isSelected = selectedSector === sector.id;
                    return (
                      <button
                        key={sector.id}
                        type="button"
                        onClick={() => setSelectedSector(sector.id)}
                        className={`p-2.5 rounded-xl border text-right transition cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'bg-emerald-950/80 border-emerald-500 text-white'
                            : 'bg-slate-900/60 border-slate-700/80 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black">{sector.name}</span>
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                            {sector.code}
                          </span>
                        </div>
                        <span className="text-[9px] text-slate-400 font-bold mt-1 block">
                          {sector.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Duration Presets */}
              <div className="space-y-3 pt-3 border-t border-slate-700/80">
                <span className="text-xs font-black text-emerald-400">
                  الخطوة الثالثة: مدة الترخيص
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DURATION_PRESETS.map((dur) => (
                    <button
                      key={dur.id}
                      type="button"
                      onClick={() => setSelectedDuration(dur.id)}
                      className={`p-2.5 rounded-xl border text-center transition cursor-pointer text-xs font-bold ${
                        selectedDuration === dur.id
                          ? 'bg-emerald-700 text-white border-emerald-500'
                          : 'bg-slate-900/60 border-slate-700/80 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {dur.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Left: Generated Key Result Card */}
            <div className="lg:col-span-5 flex flex-col space-y-4">
              <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-6 sm:p-7 space-y-5 shadow-xl">
                <div className="border-b border-slate-700 pb-3">
                  <span className="text-xs font-black text-emerald-400">
                    كود التفعيل الصادر والبطاقة الرقمية
                  </span>
                  <h3 className="text-sm font-black text-white mt-1">
                    جاهز للإرسال والتفعيل المباشر
                  </h3>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900 border border-slate-700 space-y-2 text-center">
                  <span className="text-[10px] text-slate-400 font-bold block">
                    كود التفعيل المشفر (HSB-V1)
                  </span>
                  <div
                    dir="ltr"
                    className="font-mono text-sm sm:text-base font-black text-emerald-400 break-all select-all py-2 px-3 bg-slate-950 rounded-xl border border-slate-800 tracking-wider"
                  >
                    {activeGeneratedKey.key}
                  </div>
                  <div className="flex items-center justify-center gap-2 text-xs text-slate-400 pt-1 font-bold">
                    <span>النشاط: {getActivityArabicTitle(selectedSector)}</span>
                    <span>•</span>
                    <span className="text-emerald-300">{activeGeneratedKey.summary}</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleCopyKey}
                    className="w-full py-3 px-4 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Copy className="w-4 h-4 text-emerald-300" />
                    <span>نسخ كود التفعيل للحافظة</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSendWhatsApp}
                    className="w-full py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-lg shadow-emerald-950/50"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>إرسال تفاصيل التفعيل عبر واتساب</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleActivateCurrentDevice}
                    className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-950 border border-emerald-600/80 text-emerald-300 font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>تفعيل هذا الجهاز الحالي فوراً</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveToCrm}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <span>حفظ في سجل العملاء والتراخيص</span>
                  </button>
                </div>
              </div>

              {/* Quick Info Box */}
              <div className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700 text-xs text-slate-400 space-y-1.5 font-medium">
                <div className="text-slate-300 font-bold">إرشادات المهندس الميدانية:</div>
                <p>
                  • الكود مقترن فقط بسيريال الجهاز المدخل، ولا يمكن تشغيله على جهاز كمبيوتر آخر.
                </p>
                <p>
                  • عند اختيار "مدى الحياة"، سيعمل البرنامج بشكل مفتوح ودائم بدون أي اتصال بالإنترنت.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 2: DOWNLOADS HUB - CATEGORIZED, DIRECT, COMPLETE */}
        {/* =================================================================== */}
        {activeTab === 'downloads' && (
          <div className="space-y-8">
            {/* Header intro */}
            <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-6 shadow-xl space-y-2">
              <div className="flex items-center gap-2">
                <FolderDown className="w-5 h-5 text-emerald-400" />
                <h2 className="text-base font-black text-white">
                  مركز تحميل حزم وملفات المنظومة الميدانية للفلاشة USB
                </h2>
              </div>
              <p className="text-xs text-slate-300 font-bold leading-relaxed">
                جميع الملفات محدثة وجاهزة للنقل المباشر على فلاشة USB وتثبيتها على أجهزة العملاء.
                اضغط على زر التحميل المباشر أسفل أي ملف وسيتم تنزيله فوراً إلى جهازك.
              </p>
            </div>

            {/* CATEGORY 1: ALL-IN-ONE USB MASTER BUNDLES */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
                <span className="w-6 h-6 rounded-lg bg-emerald-700 text-white flex items-center justify-center text-xs font-black">
                  1
                </span>
                <h3 className="text-sm font-black text-white">
                  الحزم الشاملة الكبرى للفلاشة USB (All-in-One Master Bundles)
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Bundle 1: Windows Master ZIP */}
                <div className="bg-gradient-to-br from-slate-800 via-slate-800 to-emerald-950/40 border-2 border-emerald-600/80 rounded-3xl p-6 shadow-xl flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded-md bg-emerald-700 text-white text-[11px] font-black">
                        حزمة الفلاشة الشاملة (Windows ZIP)
                      </span>
                      <span className="text-xs font-mono font-bold text-emerald-300">
                        3.3 MB
                      </span>
                    </div>
                    <h4 className="text-sm font-black text-white">
                      Hesba-POS-Windows-USB-Bundle.zip
                    </h4>
                    <p className="text-xs text-slate-300 font-medium leading-relaxed">
                      الحزمة المتكاملة للفلاشة: تضم نسخة الكاشير المستقلة، نظام المالك الشامل، كونسول المطور المحمول، كتيب التشغيل الكامل، سكربت التثبيت الرسمي Inno Setup، وملف إعداد سطح المكتب.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={downloadingFile === 'Hesba-POS-Windows-USB-Bundle.zip'}
                    onClick={() =>
                      handleDownloadFile(
                        '/Hesba-POS-Windows-USB-Bundle.zip',
                        'Hesba-POS-Windows-USB-Bundle.zip'
                      )
                    }
                    className="w-full py-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg transition cursor-pointer disabled:opacity-50"
                  >
                    {downloadingFile === 'Hesba-POS-Windows-USB-Bundle.zip' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>تحميل حزمة الويندوز الكاملة للفلاشة (ZIP)</span>
                  </button>
                </div>

                {/* Bundle 2: Android / POS Terminal ZIP */}
                <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-6 shadow-xl flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded-md bg-slate-700 text-slate-200 text-[11px] font-black">
                        حزمة التابلت والموبايل (Android ZIP)
                      </span>
                      <span className="text-xs font-mono font-bold text-slate-300">
                        1.2 MB
                      </span>
                    </div>
                    <h4 className="text-sm font-black text-white">
                      Hesba-POS-APK-Package.zip
                    </h4>
                    <p className="text-xs text-slate-300 font-medium leading-relaxed">
                      حزمة أجهزة نقاط البيع المحمولة وأجهزة الأندرويد (Sunmi, iMin, PAX, تابلت الكاشير). تدعم الطابعات البلوتوث، التثبيت كـ PWA، والعمل الكامل بدون إنترنت.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={downloadingFile === 'Hesba-POS-APK-Package.zip'}
                    onClick={() =>
                      handleDownloadFile('/Hesba-POS-APK-Package.zip', 'Hesba-POS-APK-Package.zip')
                    }
                    className="w-full py-3.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
                  >
                    {downloadingFile === 'Hesba-POS-APK-Package.zip' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>تحميل حزمة أجهزة الأندرويد (ZIP)</span>
                  </button>
                </div>
              </div>
            </div>

            {/* CATEGORY 2: STANDALONE OFFLINE HTML FILES */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
                <span className="w-6 h-6 rounded-lg bg-emerald-700 text-white flex items-center justify-center text-xs font-black">
                  2
                </span>
                <h3 className="text-sm font-black text-white">
                  ملفات الـ HTML الأوفلاين المستقلة (تعمل دبل كليك بدون نت أو سيرفر)
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* HTML 1: Cashier POS Standalone */}
                <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-5 flex flex-col justify-between space-y-4 shadow-lg">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-emerald-400">
                        شاشة الكاشير المستقلة
                      </span>
                      <span className="text-[10px] font-mono font-bold text-slate-400">
                        1.7 MB
                      </span>
                    </div>
                    <h4 className="text-sm font-black text-white">Hesba-POS-Standalone.html</h4>
                    <p className="text-xs text-slate-300 font-medium leading-relaxed">
                      ملف واحد خفيف يفتح مباشرة على شاشة البيع بدون أي وصول للتقارير أو الأرباح.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={downloadingFile === 'Hesba-POS-Cashier-Standalone.html'}
                      onClick={() =>
                        handleDownloadFile(
                          '/Hesba-POS-Standalone.html',
                          'Hesba-POS-Cashier-Standalone.html'
                        )
                      }
                      className="flex-1 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تحميل</span>
                    </button>
                    <a
                      href="/Hesba-POS-Standalone.html"
                      target="_blank"
                      rel="noreferrer"
                      className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-950 text-slate-300 text-xs font-bold transition flex items-center justify-center"
                      title="معاينة الملف في تبويب جديد"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </div>

                {/* HTML 2: Full System (Admin + POS) */}
                <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-5 flex flex-col justify-between space-y-4 shadow-lg">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-emerald-400">
                        النظام المزدوج الشامل
                      </span>
                      <span className="text-[10px] font-mono font-bold text-slate-400">
                        1.7 MB
                      </span>
                    </div>
                    <h4 className="text-sm font-black text-white">Hesba-Full-System.html</h4>
                    <p className="text-xs text-slate-300 font-medium leading-relaxed">
                      النظام الكامل: يجمع بين لوحة المالك والمخازن والتقارير المالية وشاشة الكاشير.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={downloadingFile === 'Hesba-Full-System.html'}
                      onClick={() =>
                        handleDownloadFile('/Hesba-Full-System.html', 'Hesba-Full-System.html')
                      }
                      className="flex-1 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تحميل</span>
                    </button>
                    <a
                      href="/Hesba-Full-System.html"
                      target="_blank"
                      rel="noreferrer"
                      className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-950 text-slate-300 text-xs font-bold transition flex items-center justify-center"
                      title="معاينة الملف في تبويب جديد"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </div>

                {/* HTML 3: Developer Keygen Standalone */}
                <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-5 flex flex-col justify-between space-y-4 shadow-lg">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-emerald-400">
                        كونسول المطور المحمول
                      </span>
                      <span className="text-[10px] font-mono font-bold text-slate-400">
                        54 KB
                      </span>
                    </div>
                    <h4 className="text-sm font-black text-white">developer.html</h4>
                    <p className="text-xs text-slate-300 font-medium leading-relaxed">
                      أداة المهندس المحمولة لتوليد التراخيص وإدارة اشتراكات العملاء بدون نت على الفلاشة.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={downloadingFile === 'developer.html'}
                      onClick={() => handleDownloadFile('/developer.html', 'hesba-developer.html')}
                      className="flex-1 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تحميل</span>
                    </button>
                    <a
                      href="/developer.html"
                      target="_blank"
                      rel="noreferrer"
                      className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-950 text-slate-300 text-xs font-bold transition flex items-center justify-center"
                      title="معاينة الملف في تبويب جديد"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* CATEGORY 3: MARKETING & SHOWCASE WEBSITE */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
                <span className="w-6 h-6 rounded-lg bg-emerald-700 text-white flex items-center justify-center text-xs font-black">
                  3
                </span>
                <h3 className="text-sm font-black text-white">
                  الموقع التعريفي والتسويقي للمنظومة (Showcase & Marketing)
                </h3>
              </div>

              <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-6 shadow-xl flex flex-col md:flex-row items-center justify-between gap-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-emerald-400">
                      الموقع الرسمي المستقل (12 قطاع + حاسبة التكلفة + مقارنات)
                    </span>
                    <span className="text-xs font-mono font-bold text-emerald-400">2.8 MB (مدمج ذاتياً بالكامل)</span>
                  </div>
                  <h4 className="text-sm font-black text-white">Hesba-Official-Website.html</h4>
                  <p className="text-xs text-slate-300 font-medium leading-relaxed max-w-2xl">
                    الموقع الكامل لعرض المنظومة للعملاء: حزمة ذاتية التشغيل ومدمجة بالكامل (Self-Contained) تعمل بالنقر المزدوج في أي متصفح أوفلاين بدون نت أو سيرفر أو رفعها لأي دومين. يضم معرض الشاشات الحقيقية، مُخطط ومقايسة النشاط والعتاد، وطرق التواصل مع م. محمد نبيل.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-2.5 shrink-0 w-full md:w-auto">
                  {onOpenLandingPage && (
                    <button
                      type="button"
                      onClick={onOpenLandingPage}
                      className="w-full sm:w-auto px-4 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>تصفح الموقع في البرنامج الآن</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={downloadingFile === 'Hesba-Official-Website.html'}
                    onClick={() =>
                      handleDownloadFile(
                        '/Hesba-Official-Website.html',
                        'Hesba-Official-Website.html'
                      )
                    }
                    className="w-full sm:w-auto px-4 py-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>تحميل ملف الموقع (.HTML)</span>
                  </button>
                </div>
              </div>
            </div>

            {/* CATEGORY 4: DOCUMENTATION & PROMOTIONAL MEDIA */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
                <span className="w-6 h-6 rounded-lg bg-emerald-700 text-white flex items-center justify-center text-xs font-black">
                  4
                </span>
                <h3 className="text-sm font-black text-white">
                  التوثيق التشغيلي والفيديو الإعلاني عالي الدقة (Documentation & Media)
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Media 1: Promo Video */}
                <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-6 shadow-xl flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-emerald-400">
                        الفيديو الإعلاني والتعريفي الرسمي
                      </span>
                      <span className="text-xs font-mono font-bold text-slate-300">1.7 MB</span>
                    </div>
                    <h4 className="text-sm font-black text-white">hesba-promo.mp4</h4>
                    <p className="text-xs text-slate-300 font-medium leading-relaxed">
                      فيديو استعراض المنظومة الرسمي بدقة HD 720p بصوت التعليق المصري البشري الواضح بدون أي تشويش، يغطي شاشات الكاشير، الطاولات، التقارير، والطباعة.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setVideoModalOpen(true)}
                      className="flex-1 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-black text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Video className="w-4 h-4" />
                      <span>معاينة وتشغيل الفيديو</span>
                    </button>
                    <button
                      type="button"
                      disabled={downloadingFile === 'Hesba-Promo-Video.mp4'}
                      onClick={() =>
                        handleDownloadFile('/hesba-promo.mp4', 'Hesba-Promo-Video.mp4')
                      }
                      className="px-4 py-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>تحميل</span>
                    </button>
                  </div>
                </div>

                {/* Media 2: Operations Manual */}
                <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-6 shadow-xl flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-emerald-400">
                        كتيب التشغيل والدليل الميداني
                      </span>
                      <span className="text-xs font-mono font-bold text-slate-300">33 KB</span>
                    </div>
                    <h4 className="text-sm font-black text-white">Hesba-Operations-Manual.html</h4>
                    <p className="text-xs text-slate-300 font-medium leading-relaxed">
                      الدليل الإرشادي الشامل مقسم للأقسام الأربعة (الكاشير، لوحة المالك، إعدادات الطباعة، إدارة التراخيص) ومجهز للطباعة المباشرة ككتيب تدريب A4 أو PDF.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href="/Hesba-Operations-Manual.html"
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-black text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      <span>فتح الدليل والطباعة</span>
                    </a>
                    <button
                      type="button"
                      disabled={downloadingFile === 'Hesba-Operations-Manual.html'}
                      onClick={() =>
                        handleDownloadFile(
                          '/Hesba-Operations-Manual.html',
                          'Hesba-Operations-Manual.html'
                        )
                      }
                      className="px-4 py-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>تحميل</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 3: CLIENTS CRM & EXPIRATION LEDGER */}
        {/* =================================================================== */}
        {activeTab === 'crm' && (
          <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-6 sm:p-7 space-y-5 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div>
                <h2 className="text-base font-black text-white flex items-center gap-2">
                  <Building className="w-4 h-4 text-emerald-400" />
                  <span>سجل تراخيص واشتراكات العملاء الميداني</span>
                </h2>
                <p className="text-xs text-slate-400 font-bold mt-0.5">
                  متابعة مواعيد تجديد الاشتراكات وأرقام هواتف العملاء وتصدير النسخ الاحتياطية
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCrmJson}
                  className="px-3.5 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-300" />
                  <span>تصدير نسخة JSON</span>
                </button>
              </div>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={crmSearch}
                onChange={(e) => setCrmSearch(e.target.value)}
                placeholder="بحث باسم العميل، رقم الهاتف، أو سيريال الجهاز..."
                className="w-full rounded-xl bg-slate-900 border border-slate-700 pr-10 pl-4 py-2.5 text-xs font-bold text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Clients List */}
            {filteredCrm.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs font-bold bg-slate-900/40 rounded-2xl border border-slate-800">
                لا توجد اشتراكات محفوظة حالياً في السجل. عند توليد أي ترخيص وتفعيله سيتم حفظه تلقائياً هنا.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredCrm.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl bg-slate-900/80 border border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-slate-600 transition"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-white">{item.customerName}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold">
                          {getActivityArabicTitle(item.activity)}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 font-bold">
                          {item.durationLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-400 font-mono" dir="ltr">
                        <span>{item.deviceSerial}</span>
                        <span>•</span>
                        <span className="text-emerald-400">{item.licenseKey}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.customerPhone && item.customerPhone !== '—' && (
                        <button
                          type="button"
                          onClick={() => {
                            const cleanPhone = item.customerPhone.replace(/\D/g, '');
                            const msg = `السلام عليكم يا فندم (منظومة حِسبة POS) 🌹\nنود تذكيركم بأن ترخيص البرنامج لجهازكم قارب على موعد التجديد.\nللتواصل والتجديد: م. محمد نبيل (01151586158)`;
                            window.open(
                              `https://wa.me/${
                                cleanPhone.startsWith('2') ? cleanPhone : '2' + cleanPhone
                              }?text=${encodeURIComponent(msg)}`,
                              '_blank'
                            );
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>تذكير واتساب</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteCrmItem(item.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 transition cursor-pointer"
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
        {/* TAB 4: DEPLOYMENT SCRIPTS & HARDWARE CONFIGS */}
        {/* =================================================================== */}
        {activeTab === 'scripts' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Script 1: Inno Setup Windows Installer */}
            <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-6 space-y-4 shadow-xl">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-emerald-400" />
                  <span>سكريبت تجميع برنامج التثبيت (Inno Setup ISS Script)</span>
                </h3>
                <p className="text-xs text-slate-400 font-bold mt-1">
                  كود ملف `.iss` لإنشاء ملف تثبيت رسمي `Hesba-POS-Setup.exe` لأجهزة ويندوز بضغطة واحدة
                </p>
              </div>

              <div
                dir="ltr"
                className="bg-slate-950 p-4 rounded-2xl border border-slate-800 text-[11px] font-mono text-emerald-400 overflow-x-auto max-h-60"
              >
                <pre>{`[Setup]
AppName=Hesba POS & ERP
AppVersion=2026.1
DefaultDirName={autopf}\\HesbaPOS
DefaultGroupName=Hesba POS
OutputBaseFilename=Hesba-POS-Windows-Installer
Compression=lzma2/ultra64
SolidCompression=yes
ArchitecturesInstallIn64BitMode=x64

[Files]
Source: "Hesba-POS-Standalone.html"; DestDir: "{app}"; Flags: ignoreversion
Source: "Hesba-Full-System.html"; DestDir: "{app}"; Flags: ignoreversion
Source: "Hesba-Operations-Manual.html"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autodesktop}\\حِسبة - نقطة البيع"; Filename: "{app}\\Hesba-POS-Standalone.html"
Name: "{autodesktop}\\حِسبة - نظام الإدارة الشامل"; Filename: "{app}\\Hesba-Full-System.html"`}</pre>
              </div>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(`[Setup]
AppName=Hesba POS & ERP
AppVersion=2026.1
DefaultDirName={autopf}\\HesbaPOS
DefaultGroupName=Hesba POS
OutputBaseFilename=Hesba-POS-Windows-Installer
Compression=lzma2/ultra64
SolidCompression=yes
ArchitecturesInstallIn64BitMode=x64

[Files]
Source: "Hesba-POS-Standalone.html"; DestDir: "{app}"; Flags: ignoreversion
Source: "Hesba-Full-System.html"; DestDir: "{app}"; Flags: ignoreversion
Source: "Hesba-Operations-Manual.html"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autodesktop}\\حِسبة - نقطة البيع"; Filename: "{app}\\Hesba-POS-Standalone.html"
Name: "{autodesktop}\\حِسبة - نظام الإدارة الشامل"; Filename: "{app}\\Hesba-Full-System.html"`);
                  showToast('تم نسخ كود Inno Setup للحافظة بنجاح ✓');
                }}
                className="w-full py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-emerald-300" />
                <span>نسخ كود Inno Setup</span>
              </button>
            </div>

            {/* Script 2: Silent USB Auto-Launcher */}
            <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-6 space-y-4 shadow-xl">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-emerald-400" />
                  <span>ملف التشغيل الصامت للفلاشة (autorun.bat / start.cmd)</span>
                </h3>
                <p className="text-xs text-slate-400 font-bold mt-1">
                  ملف باتش لفتح شاشة الكاشير في وضع ملء الشاشة كشك (Kiosk Mode) بدون شريط متصفح
                </p>
              </div>

              <div
                dir="ltr"
                className="bg-slate-950 p-4 rounded-2xl border border-slate-800 text-[11px] font-mono text-emerald-400 overflow-x-auto max-h-60"
              >
                <pre>{`@echo off
title Hesba POS Launcher
echo Starting Hesba POS in Dedicated Kiosk Mode...
start msedge --app="%~dp0Hesba-POS-Standalone.html" --start-fullscreen
exit`}</pre>
              </div>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(`@echo off
title Hesba POS Launcher
echo Starting Hesba POS in Dedicated Kiosk Mode...
start msedge --app="%~dp0Hesba-POS-Standalone.html" --start-fullscreen
exit`);
                  showToast('تم نسخ سكريبت التشغيل التلقائي للحافظة بنجاح ✓');
                }}
                className="w-full py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-emerald-300" />
                <span>نسخ كود ملف الباتش</span>
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
