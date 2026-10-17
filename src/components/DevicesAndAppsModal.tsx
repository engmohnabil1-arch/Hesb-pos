import React, { useState } from 'react';
import {
  X,
  Smartphone,
  Monitor,
  Flame,
  ShieldCheck,
  ShoppingCart,
  Plus,
  Copy,
  CheckCircle2,
  Power,
  ExternalLink,
  RefreshCw,
  Key,
  Wifi,
  Lock,
  Trash2,
  QrCode,
  Globe,
  Download,
} from 'lucide-react';
import {
  AppDedicatedMode,
  Branch,
  BusinessActivityMode,
  PairedPosDevice,
} from '../types';
import {
  getActiveStoreCloudCode,
  setActiveStoreCloudCode,
} from '../utils/firebaseSync';
import { getPublicShareableOrigin } from '../utils/licenseManager';
import { getActivityThemeConfig } from './AppLogo';
import {
  ALL_12_SECTORS_CATALOG,
  downloadDynamicApkPackageZip,
  downloadStandaloneAppBundle,
  downloadWindowsDesktopAppInstaller,
} from '../utils/standaloneKeygenBuilder';

interface DevicesAndAppsModalProps {
  isOpen: boolean;
  onClose: () => void;
  dedicatedMode: AppDedicatedMode | null;
  onChangeDedicatedMode: (mode: AppDedicatedMode | null) => void;
  pairedDevices: PairedPosDevice[];
  onUpdatePairedDevices: (devices: PairedPosDevice[]) => void;
  branches: Branch[];
  activeBranch: Branch;
  businessType?: BusinessActivityMode;
  onForceSyncNow?: () => void;
  lastCloudSyncTime?: string | null;
}

export const DevicesAndAppsModal: React.FC<DevicesAndAppsModalProps> = ({
  isOpen,
  onClose,
  dedicatedMode,
  onChangeDedicatedMode,
  pairedDevices,
  onUpdatePairedDevices,
  branches,
  activeBranch,
  businessType = 'restaurant_cafe',
  onForceSyncNow,
  lastCloudSyncTime,
}) => {
  const [activeTab, setActiveTab] = useState<'apps' | 'sectors_catalog' | 'devices'>('apps');
  const [copiedLink, setCopiedLink] = useState<string>('');
  const [newDeviceName, setNewDeviceName] = useState<string>('');
  const [newDeviceType, setNewDeviceType] = useState<
    'cashier_pos' | 'kitchen_kds' | 'admin_console'
  >('cashier_pos');
  const [newDeviceBranchId, setNewDeviceBranchId] = useState<string>(
    activeBranch.id
  );
  const [storeCloudCode, setStoreCloudCodeState] = useState<string>(() => {
    const current = getActiveStoreCloudCode('STR-84920');
    return current === 'main' ? 'STR-84920' : current;
  });
  const [cloudCodeSavedMsg, setCloudCodeSavedMsg] = useState<string>('');
  const [showQrFor, setShowQrFor] = useState<{ label: string; url: string } | null>(null);

  if (!isOpen) return null;

  const handleSaveStoreCloudCode = (nextCode: string) => {
    const cleaned = setActiveStoreCloudCode(nextCode || 'STR-84920');
    setStoreCloudCodeState(cleaned || 'STR-84920');
    setCloudCodeSavedMsg('تم حفظ كود الغرفة السحابية للمتجر وتحديث روابط الأجهزة ✓');
    if (onForceSyncNow) onForceSyncNow();
    setTimeout(() => setCloudCodeSavedMsg(''), 3000);
  };

  const actTheme = getActivityThemeConfig(businessType);
  const showKdsApp =
    businessType === 'restaurant_cafe' ||
    businessType === 'cafe_only' ||
    businessType === 'patisserie_sweets' ||
    businessType === 'coffee_mill_only' ||
    businessType === 'both';

  const publicOrigin = getPublicShareableOrigin();
  const baseUrl = `${publicOrigin}/`;
  const posAppUrl = `${baseUrl}?app=pos&activity=${encodeURIComponent(businessType)}&store=${encodeURIComponent(storeCloudCode)}`;
  const adminAppUrl = `${baseUrl}?app=admin&activity=${encodeURIComponent(businessType)}&store=${encodeURIComponent(storeCloudCode)}`;
  const kdsAppUrl = `${baseUrl}?app=kds&activity=${encodeURIComponent(businessType)}&store=${encodeURIComponent(storeCloudCode)}`;
  const websiteUrl = `${baseUrl}?view=landing`;

  const handleCopyUrl = (url: string, label: string) => {
    navigator.clipboard?.writeText(url);
    setCopiedLink(label);
    setTimeout(() => setCopiedLink(''), 2500);
  };

  const handleAddDevice = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName =
      newDeviceName.trim() ||
      (newDeviceType === 'cashier_pos'
        ? `كاشير ${activeBranch.name} #${pairedDevices.length + 1}`
        : newDeviceType === 'kitchen_kds'
        ? `شاشة مطبخ KDS #${pairedDevices.length + 1}`
        : `جهاز إدارة #${pairedDevices.length + 1}`);

    const selectedBranchObj =
      branches.find((b) => b.id === newDeviceBranchId) || activeBranch;

    // Generate 5-digit device activation code
    const code5Digit = String(Math.floor(10000 + Math.random() * 90000));

    const newDev: PairedPosDevice = {
      id: `dev-${Date.now()}`,
      name: cleanName,
      deviceType: newDeviceType,
      branchId: selectedBranchObj.id,
      branchName: selectedBranchObj.name,
      activationCode: code5Digit,
      status: 'active',
      isOnline: true,
      lastSyncIso: new Date().toISOString(),
    };

    onUpdatePairedDevices([newDev, ...pairedDevices]);
    setNewDeviceName('');
  };

  const handleToggleDeviceStatus = (deviceId: string) => {
    const next = pairedDevices.map((d) =>
      d.id === deviceId
        ? {
            ...d,
            status:
              d.status === 'active'
                ? ('deactivated' as const)
                : ('active' as const),
          }
        : d
    );
    onUpdatePairedDevices(next);
  };

  const handleRegenerateCode = (deviceId: string) => {
    const newCode = String(Math.floor(10000 + Math.random() * 90000));
    const next = pairedDevices.map((d) =>
      d.id === deviceId ? { ...d, activationCode: newCode, status: 'active' as const } : d
    );
    onUpdatePairedDevices(next);
  };

  const handleDeleteDevice = (deviceId: string) => {
    if (pairedDevices.length <= 1) return;
    onUpdatePairedDevices(pairedDevices.filter((d) => d.id !== deviceId));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
      dir="rtl"
    >
      <div className="w-full max-w-4xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="eand-hero-card px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-white/15 flex items-center justify-center">
              <Smartphone className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                تطبيق الكاشير المستقل · ويب أبلكيشن الإدارة · والموقع الرسمي
              </h2>
              <p className="text-xs text-teal-100 font-bold">
                فصل تام بين أبلكيشن الكاشير وويب أبلكيشن الإدارة والمالك مع ربط سحابي لحظي يعمل على أي جهاز
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('apps')}
              className={`px-4 py-2.5 rounded-t-2xl text-xs font-black border-b-2 transition-all flex items-center gap-2 ${
                activeTab === 'apps'
                  ? 'border-[#0F4C5C] text-[#0F4C5C] bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Monitor className="h-4 w-4" />
              <span>التطبيقات الـ 3 المستقلة (للنشاط الحالي)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('sectors_catalog')}
              className={`px-4 py-2.5 rounded-t-2xl text-xs font-black border-b-2 transition-all flex items-center gap-2 ${
                activeTab === 'sectors_catalog'
                  ? 'border-emerald-600 text-emerald-800 bg-emerald-50/70'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Download className="h-4 w-4 text-emerald-600" />
              <span>ملفات الـ 12 قطاع المستقلة (كاشير + إدارة + مطبخ لكل قطاع)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('devices')}
              className={`px-4 py-2.5 rounded-t-2xl text-xs font-black border-b-2 transition-all flex items-center gap-2 ${
                activeTab === 'devices'
                  ? 'border-[#0F4C5C] text-[#0F4C5C] bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Key className="h-4 w-4" />
              <span>الأجهزة المربوطة وأكواد التفعيل ({pairedDevices.length})</span>
            </button>
          </div>

          {onForceSyncNow && (
            <button
              type="button"
              onClick={onForceSyncNow}
              className="mb-2 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-black transition shadow-2xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>مزامنة فورية بين الأجهزة</span>
            </button>
          )}
        </div>

        {/* Body Content */}
        <div className="p-5 sm:p-6 max-h-[78vh] overflow-y-auto space-y-5">
          {copiedLink && (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-300 px-4 py-2.5 text-xs font-black text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>تم نسخ رابط «{copiedLink}» — يمكنك إرساله أو فتحه وتثبيته كتطبيق مستقل!</span>
            </div>
          )}

          {/* Unified Store Cloud Room Pairing Bar (كود ربط المتجر السحابي الموحد للأجهزة) */}
          <div className="rounded-2xl border-2 border-[#0F4C5C]/25 bg-teal-50/40 p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Wifi className="h-4 w-4 text-[#0F4C5C]" />
                <span className="text-xs sm:text-sm font-black text-slate-900">
                  كود ربط الغرفة السحابية الموحد للمتجر (Store Cloud Pairing ID)
                </span>
              </div>
              <p className="text-[11px] font-bold text-slate-600">
                أي جهاز كاشير أو مطبخ KDS يدخل نفس هذا الكود (أو يفتح الرابط المنسوخ بالأسفل) يتصل فوراً بنفس قاعدة بيانات المتجر السحابية.
              </p>
              {cloudCodeSavedMsg && (
                <div className="text-[11px] font-black text-emerald-700">
                  {cloudCodeSavedMsg}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <input
                type="text"
                dir="ltr"
                value={storeCloudCode}
                onChange={(e) => setStoreCloudCodeState(e.target.value.toUpperCase())}
                placeholder="STR-84920"
                className="w-36 rounded-xl bg-white border border-[#0F4C5C]/40 px-3 py-2 text-xs font-mono font-black text-[#0F4C5C] text-center focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleSaveStoreCloudCode(storeCloudCode)}
                className="px-3.5 py-2 rounded-xl bg-[#0F4C5C] hover:bg-[#0b3946] text-white text-xs font-black transition"
              >
                ربط وحفظ
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopyUrl(storeCloudCode, `كود الغرفة السحابية (${storeCloudCode})`)
                }
                className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700"
                title="نسخ كود المتجر السحابي"
              >
                <Copy className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setShowQrFor({
                    label: 'المنظومة الكاملة (فتح النظام على الموبايل)',
                    url: `${baseUrl}?store=${encodeURIComponent(storeCloudCode)}`,
                  })
                }
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 transition"
                title="مسح QR لفتح التطبيق على الموبايل"
              >
                <QrCode className="h-4 w-4" />
                <span>📱 مسح بالموبايل</span>
              </button>
            </div>
          </div>

          {/* Universal 12-Sectors Windows .EXE Setup Wizard Banner (Separate from Developer Keygen) */}
          <div className="rounded-2xl bg-slate-950 text-white p-4 border-2 border-emerald-500/40 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 shadow-lg">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black">
                  جديد · معالج ويندوز (.EXE)
                </span>
                <span className="text-xs sm:text-sm font-black text-emerald-300">
                  مُسطّب الويندوز الموحد للـ 12 قطاع وتحديد نوع الشاشة (كاشير / إدارة / مطبخ .EXE)
                </span>
              </div>
              <p className="text-[11px] font-bold text-slate-300 leading-relaxed">
                بعيداً عن ملف المطور: عند تشغيله يفتح لك نافذة ويندوز تختار منها <b>(القطاع من الـ 12 قطاع + هل الجهاز شاشة كاشير أم إدارة أم مطبخ + IP الطابعة)</b> وينشئ ملفات <code>.EXE</code> حقيقية على سطح المكتب تقبل أي تحديثات مستقبلية تلقائياً!
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadWindowsDesktopAppInstaller(businessType, publicOrigin)}
              className="px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center justify-center gap-2 shrink-0 transition cursor-pointer shadow-md"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>تحميل مُسطّب الويندوز (.EXE) للـ 12 قطاع</span>
            </button>
          </div>

          {activeTab === 'apps' ? (
            <div className="space-y-5">
              {/* Current Device Mode Banner */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-black text-slate-900">
                    وضع تشغيل هذا الجهاز الحالي:{' '}
                    <span className="text-[#0F4C5C]">
                      {dedicatedMode === 'pos'
                        ? 'تطبيق الكاشير فقط (Cashier POS App)'
                        : dedicatedMode === 'admin'
                        ? 'تطبيق الإدارة فقط (Admin Console App)'
                        : dedicatedMode === 'kds'
                        ? 'شاشة المطبخ فقط (Kitchen KDS App)'
                        : 'الوضع الموحد (الكاشير + الإدارة معاً للتجربة)'}
                    </span>
                  </div>
                  <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                    يمكنك قفل هذا الجهاز ليعمل كتطبيق كاشير فقط (بدون أي أزرار إدارة)، أو فتح كل تطبيق في رابط/جهاز مستقل.
                  </p>
                </div>

                {dedicatedMode !== null && (
                  <button
                    type="button"
                    onClick={() => onChangeDedicatedMode(null)}
                    className="rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 px-3 py-2 text-xs font-black transition"
                  >
                    إعادة للوضع الموحد (كاشير + إدارة)
                  </button>
                )}
              </div>

              {/* Dedicated Apps Cards */}
              <div className={`grid grid-cols-1 ${showKdsApp ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4`}>
                {/* 1. Cashier POS App */}
                <div
                  className={`rounded-3xl border-2 p-5 flex flex-col justify-between gap-4 transition-all ${
                    dedicatedMode === 'pos'
                      ? 'border-emerald-600 bg-emerald-50/40 shadow-md'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="h-12 w-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                        <ShoppingCart className="h-6 w-6" />
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                        نسخة {actTheme.shortTitleAr}
                      </span>
                    </div>
                    <h3 className="text-base font-black text-slate-900">
                      1. أبلكيشن كاشير {actTheme.shortTitleAr} (POS App)
                    </h3>
                    <p className="text-xs font-bold text-slate-600 leading-relaxed">
                      {businessType === 'gym_fitness'
                        ? 'أبلكيشن مخصص لكاشير الجيم فقط (تفعيل العضويات، رادار الواتساب، بوابة الحضور، البروتين بار، وإغلاق الوردية). معزول تماماً عن لوحة الإدارة.'
                        : businessType === 'electrical_hardware'
                        ? 'أبلكيشن مخصص لكاشير معرض الكهرباء (البيع بالمتر واللفة، شهادة الضمان، الباركود، وإغلاق الوردية). معزول تماماً عن الإدارة.'
                        : businessType === 'bookstore_stationary'
                        ? 'أبلكيشن مخصص لكاشير المكتبة (حاسبة التصوير والطباعة، باركود الكتب والقرطاسية، وإغلاق الوردية). معزول تماماً عن الإدارة.'
                        : businessType === 'perfumery'
                        ? 'أبلكيشن مخصص لكاشير العطور (معمل تركيب الزجاجات بالجرام والتركيز، أرشيف خلطات العملاء، واستيكر الزجاجة). معزول تماماً عن الإدارة.'
                        : businessType === 'produce_market'
                        ? 'أبلكيشن مخصص لكاشير الخضار والفاكهة (باركود الميزان، البيع بالوزن أو بمبلغ، وبوكسات العائلة). معزول تماماً عن الإدارة.'
                        : businessType === 'beauty_salon'
                        ? 'أبلكيشن مخصص لريسبشن وكاشير الصالون (حجز المواعيد، ربط الخدمة بالمتخصص/المصفف، وباكيدجات العروسة والعريس). معزول تماماً عن الإدارة.'
                        : businessType === 'patisserie_sweets'
                        ? 'أبلكيشن مخصص لكاشير الحلواني والباتيسري (الميزان وخصم وزن العلبة الفارغة، علب التشكيل، حجز التورت وتأمين الاستاند، وتحويل الصاج). معزول تماماً عن الإدارة.'
                        : 'أبلكيشن مخصص للكاشير فقط (البيع، الفواتير، وإغلاق الوردية). معزول تماماً عن لوحة الإدارة والأرباح.'}
                    </p>
                    <div
                      dir="ltr"
                      className="rounded-xl bg-slate-100 px-3 py-1.5 text-[10px] font-mono text-slate-700 truncate border border-slate-200"
                    >
                      ?app=pos&activity={businessType}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeDedicatedMode('pos');
                        onClose();
                      }}
                      className={`w-full py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition ${
                        dedicatedMode === 'pos'
                          ? 'bg-emerald-700 text-white'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>
                        {dedicatedMode === 'pos'
                          ? 'مفعل حالياً كجهاز كاشير فقط ✓'
                          : 'تخصيص هذا الجهاز للكاشير فقط'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadStandaloneAppBundle('pos', businessType)}
                      className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5 text-emerald-400" />
                      <span>تحميل ملف كاشير {actTheme.shortTitleAr} (.html)</span>
                    </button>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(posAppUrl, `تطبيق كاشير ${actTheme.shortTitleAr}`)}
                        className="py-2 px-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-black flex items-center justify-center gap-1"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>نسخ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setShowQrFor({ label: `تطبيق كاشير ${actTheme.shortTitleAr}`, url: posAppUrl })
                        }
                        className="py-2 px-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-[11px] font-black flex items-center justify-center gap-1"
                      >
                        <QrCode className="h-3.5 w-3.5 text-emerald-600" />
                        <span>مسح QR</span>
                      </button>
                      <a
                        href={posAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2 px-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-black flex items-center justify-center gap-1"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>فتح</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* 2. Admin Console App */}
                <div
                  className={`rounded-3xl border-2 p-5 flex flex-col justify-between gap-4 transition-all ${
                    dedicatedMode === 'admin'
                      ? 'border-[#0F4C5C] bg-teal-50/40 shadow-md'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="h-12 w-12 rounded-2xl bg-teal-100 text-[#0F4C5C] flex items-center justify-center">
                        <ShieldCheck className="h-6 w-6" />
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-teal-100 text-[#0F4C5C] text-[10px] font-black">
                        إدارة {actTheme.shortTitleAr}
                      </span>
                    </div>
                    <h3 className="text-base font-black text-slate-900">
                      2. ويب أبلكيشن إدارة {actTheme.shortTitleAr}
                    </h3>
                    <p className="text-xs font-bold text-slate-600 leading-relaxed">
                      ويب أبلكيشن سحابي يفتح من أي متصفح على موبايل أو لابتوب المالك لمتابعة مبيعات وأرباح وتقارير {actTheme.shortTitleAr} لحظياً.
                    </p>
                    <div
                      dir="ltr"
                      className="rounded-xl bg-slate-100 px-3 py-1.5 text-[10px] font-mono text-slate-700 truncate border border-slate-200"
                    >
                      ?app=admin&activity={businessType}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeDedicatedMode('admin');
                        onClose();
                      }}
                      className={`w-full py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition ${
                        dedicatedMode === 'admin'
                          ? 'bg-[#0F4C5C] text-white'
                          : 'bg-[#0F4C5C] hover:bg-[#0c3b47] text-white'
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>
                        {dedicatedMode === 'admin'
                          ? 'مفعل حالياً كجهاز إدارة فقط ✓'
                          : 'تخصيص هذا الجهاز للإدارة فقط'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadStandaloneAppBundle('admin', businessType)}
                      className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5 text-teal-300" />
                      <span>تحميل ملف إدارة {actTheme.shortTitleAr} (.html)</span>
                    </button>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(adminAppUrl, `تطبيق إدارة ${actTheme.shortTitleAr}`)}
                        className="py-2 px-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-black flex items-center justify-center gap-1"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>نسخ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setShowQrFor({
                            label: `تطبيق إدارة ${actTheme.shortTitleAr}`,
                            url: adminAppUrl,
                          })
                        }
                        className="py-2 px-1 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-300 text-teal-800 text-[11px] font-black flex items-center justify-center gap-1"
                      >
                        <QrCode className="h-3.5 w-3.5 text-teal-700" />
                        <span>مسح QR</span>
                      </button>
                      <a
                        href={adminAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2 px-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-black flex items-center justify-center gap-1"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>فتح</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* 3. Kitchen KDS App (Only for Restaurant & Cafe) */}
                {showKdsApp && (
                <div
                  className={`rounded-3xl border-2 p-5 flex flex-col justify-between gap-4 transition-all ${
                    dedicatedMode === 'kds'
                      ? 'border-amber-500 bg-amber-50/40 shadow-md'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="h-12 w-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
                        <Flame className="h-6 w-6" />
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black">
                        لشاشة المطبخ والبار
                      </span>
                    </div>
                    <h3 className="text-base font-black text-slate-900">
                      3. تطبيق المطبخ (KDS App)
                    </h3>
                    <p className="text-xs font-bold text-slate-600 leading-relaxed">
                      شاشة تحضير الطلبات الفورية للمطبخ والبار بملء الشاشة، تستقبل الطلبات من الكاشير لحظياً مع تنبيهات صوتية.
                    </p>
                    <div
                      dir="ltr"
                      className="rounded-xl bg-slate-100 px-3 py-1.5 text-[10px] font-mono text-slate-700 truncate border border-slate-200"
                    >
                      ?app=kds
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeDedicatedMode('kds');
                        onClose();
                      }}
                      className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 transition"
                    >
                      <Flame className="h-3.5 w-3.5" />
                      <span>
                        {dedicatedMode === 'kds'
                          ? 'مفعل حالياً كشاشة مطبخ فقط ✓'
                          : 'تخصيص هذا الجهاز للمطبخ فقط'}
                      </span>
                    </button>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(kdsAppUrl, 'تطبيق شاشة المطبخ KDS')}
                        className="py-2 px-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-black flex items-center justify-center gap-1"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>نسخ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setShowQrFor({
                            label: 'تطبيق شاشة المطبخ (Kitchen KDS)',
                            url: kdsAppUrl,
                          })
                        }
                        className="py-2 px-1 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-black flex items-center justify-center gap-1"
                      >
                        <QrCode className="h-3.5 w-3.5 text-amber-600" />
                        <span>مسح QR</span>
                      </button>
                      <a
                        href={kdsAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2 px-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-black flex items-center justify-center gap-1"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>فتح</span>
                      </a>
                    </div>
                  </div>
                </div>
                )}
              </div>

              {/* 4. Official Marketing Website Banner with QR */}
              <div className="rounded-3xl border-2 border-emerald-500/40 bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 p-5 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
                <div className="flex items-center gap-4">
                  <div className="h-14 w-14 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 text-emerald-400">
                    <Globe className="h-7 w-7" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-base font-black text-white">
                        4. موقع منظومة حِسبة التعريفي وباقات الأسعار
                      </h4>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black">
                        الرابط العام للعملاء
                      </span>
                    </div>
                    <p className="text-xs text-emerald-100/90 font-bold max-w-xl leading-relaxed">
                      صفحة العرض الرسمية الكاملة للمنظومة، تشمل صور وفيديوهات الشاشات، شرح المميزات، وباقات الاشتراك الشهرية والسنوية وشراء السيستم النهائي.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(websiteUrl, 'موقع حِسبة التعريفي')}
                    className="flex-1 sm:flex-initial py-2.5 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>نسخ الرابط</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setShowQrFor({
                        label: 'موقع حِسبة التعريفي وباقات الأسعار',
                        url: websiteUrl,
                      })
                    }
                    className="flex-1 sm:flex-initial py-2.5 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer shadow-sm"
                  >
                    <QrCode className="h-4 w-4" />
                    <span>مسح QR بالموبايل</span>
                  </button>
                  <a
                    href={websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-black flex items-center justify-center gap-1 transition"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>فتح</span>
                  </a>
                </div>
              </div>
            </div>
          ) : activeTab === 'sectors_catalog' ? (
            /* TAB 2: ALL 12 SECTORS DEDICATED FILES CATALOG (CASHIER + ADMIN + KITCHEN KDS) */
            <div className="space-y-4">
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-black text-emerald-950 flex items-center gap-2">
                    <Download className="h-4 w-4 text-emerald-600" />
                    <span>مكتبة ملفات الـ 12 قطاع المستقلة — كل قطاع له ملفاته الخاصة الجاهزة</span>
                  </h3>
                  <p className="text-xs font-bold text-emerald-800 leading-relaxed">
                    كل ملف هنا مبرمج ومقفول مسبقاً على القطاع الخاص به فقط (لا يرجع لأي قطاع آخر أبداً). يمكنك تحميل ملف <b>الكاشير فقط</b> أو <b>الإدارة فقط</b> أو <b>المطبخ KDS</b> أو <b>الحقيبة الكاملة (.ZIP)</b> لأي قطاع:
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {ALL_12_SECTORS_CATALOG.map((sec, idx) => {
                  const isCurrent = sec.id === businessType;
                  return (
                    <div
                      key={sec.id}
                      className={`rounded-2xl border-2 p-4 space-y-3 transition-all ${
                        isCurrent
                          ? 'border-emerald-500 bg-emerald-50/40 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="h-8 w-8 rounded-xl bg-slate-900 text-white text-xs font-black flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <div>
                            <div className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                              <span>{sec.labelAr}</span>
                              {isCurrent && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">
                                  النشاط الحالي
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono font-bold text-slate-500">
                              كود ملفات القطاع: {sec.code}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => downloadWindowsDesktopAppInstaller(sec.id, publicOrigin)}
                            className="py-1.5 px-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black flex items-center gap-1 shrink-0 transition cursor-pointer"
                            title="تحميل معالج تسطيب الويندوز (.EXE) لهذا القطاع"
                          >
                            <Monitor className="h-3.5 w-3.5" />
                            <span>مُسطّب .EXE</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadDynamicApkPackageZip(sec.id)}
                            className="py-1.5 px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-[11px] font-black flex items-center gap-1 shrink-0 transition cursor-pointer"
                            title="تحميل حقيبة القطاع مضغوطة تشمل الكاشير والإدارة والمطبخ"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>حقيبة {sec.code} (.ZIP)</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => downloadStandaloneAppBundle('pos', sec.id)}
                          className="py-2 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
                          <span>1. ملف الكاشير ({sec.code})</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => downloadStandaloneAppBundle('admin', sec.id)}
                          className="py-2 px-2.5 rounded-xl bg-[#0F4C5C] hover:bg-[#0b3946] text-white text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                          <span>2. ملف الإدارة ({sec.code})</span>
                        </button>

                        {sec.hasKds && (
                          <button
                            type="button"
                            onClick={() => downloadStandaloneAppBundle('kds', sec.id)}
                            className="py-2 px-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                          >
                            <Flame className="h-3.5 w-3.5 shrink-0" />
                            <span>3. {sec.kdsLabelAr || 'ملف المطبخ'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => downloadStandaloneAppBundle('full', sec.id)}
                          className={`${
                            sec.hasKds ? '' : 'col-span-2'
                          } py-2 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer`}
                        >
                          <Monitor className="h-3.5 w-3.5 shrink-0" />
                          <span>ملف المنظومة الشاملة (كاشير + إدارة)</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* TAB 3: PAIRED DEVICES & 5-DIGIT ACTIVATION CODES */
            <div className="space-y-5">
              {/* Add New Device Form */}
              <form
                onSubmit={handleAddDevice}
                className="rounded-2xl bg-slate-50 border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end"
              >
                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    اسم الجهاز الجديد:
                  </label>
                  <input
                    type="text"
                    value={newDeviceName}
                    onChange={(e) => setNewDeviceName(e.target.value)}
                    placeholder="مثال: تابلت كاشير #2"
                    className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    نوع التطبيق:
                  </label>
                  <select
                    value={newDeviceType}
                    onChange={(e) => setNewDeviceType(e.target.value as any)}
                    className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-black text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                  >
                    <option value="cashier_pos">جهاز كاشير (POS)</option>
                    <option value="kitchen_kds">شاشة مطبخ (KDS)</option>
                    <option value="admin_console">جهاز إدارة (Console)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    الفرع التابع له:
                  </label>
                  <select
                    value={newDeviceBranchId}
                    onChange={(e) => setNewDeviceBranchId(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-black text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="rounded-xl bg-[#0F4C5C] hover:bg-[#0c3b47] text-white py-2.5 px-4 text-xs font-black flex items-center justify-center gap-1.5 transition shadow-xs"
                >
                  <Plus className="h-4 w-4" />
                  <span>توليد كود جهاز (5 أرقام)</span>
                </button>
              </form>

              {/* Devices List */}
              <div className="space-y-2.5">
                {pairedDevices.map((dev) => {
                  const isActive = dev.status === 'active';
                  return (
                    <div
                      key={dev.id}
                      className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                        isActive
                          ? 'bg-white border-slate-200'
                          : 'bg-rose-50/50 border-rose-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 font-black ${
                            !isActive
                              ? 'bg-rose-100 text-rose-700'
                              : dev.deviceType === 'cashier_pos'
                              ? 'bg-emerald-100 text-emerald-700'
                              : dev.deviceType === 'kitchen_kds'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-teal-100 text-[#0F4C5C]'
                          }`}
                        >
                          {dev.deviceType === 'cashier_pos' ? (
                            <ShoppingCart className="h-5 w-5" />
                          ) : dev.deviceType === 'kitchen_kds' ? (
                            <Flame className="h-5 w-5" />
                          ) : (
                            <ShieldCheck className="h-5 w-5" />
                          )}
                        </div>

                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black text-slate-900 text-sm">
                              {dev.name}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                                isActive
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-rose-100 text-rose-800 border-rose-300'
                              }`}
                            >
                              <span
                                className={`h-2 w-2 rounded-full ${
                                  isActive ? 'bg-emerald-500 animate-pulse' : 'bg-rose-600'
                                }`}
                              />
                              {isActive ? 'مفعل ومتصل 🟢' : 'موقوف عن بُعد 🔴'}
                            </span>
                          </div>

                          <div className="text-[11px] font-bold text-slate-500 mt-1 flex flex-wrap items-center gap-3">
                            <span>الفرع: {dev.branchName}</span>
                            {dev.activeCashierName && (
                              <span className="text-[#0F4C5C]">
                                المستخدم النشط: {dev.activeCashierName}
                              </span>
                            )}
                            {lastCloudSyncTime && (
                              <span className="inline-flex items-center gap-1 text-emerald-700">
                                <Wifi className="h-3 w-3" />
                                آخر مزامنة: {lastCloudSyncTime}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right side: 5-Digit Code & Remote Deactivate/Activate */}
                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <div className="rounded-xl bg-slate-100 border border-slate-200 px-3 py-1.5 text-center">
                          <div className="text-[9px] font-bold text-slate-500">
                            كود التفعيل (5 أرقام)
                          </div>
                          <div
                            dir="ltr"
                            className="font-mono font-black text-sm tracking-widest text-slate-900"
                          >
                            {dev.activationCode}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRegenerateCode(dev.id)}
                          title="توليد كود جديد"
                          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                        >
                          <RefreshCw className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleDeviceStatus(dev.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition ${
                            isActive
                              ? 'bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          <Power className="h-3.5 w-3.5" />
                          <span>{isActive ? 'إيقاف الجهاز' : 'تفعيل الجهاز'}</span>
                        </button>

                        {pairedDevices.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteDevice(dev.id)}
                            title="حذف الجهاز"
                            className="p-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-700 transition"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile QR Scanner Modal Overlay */}
      {showQrFor && (
        <div className="fixed inset-0 z-60 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white border border-slate-200 p-6 shadow-2xl text-center space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-slate-900 font-black text-sm">
                <QrCode className="h-5 w-5 text-emerald-600" />
                <span>{showQrFor.label}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowQrFor(null)}
                className="h-8 w-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Crisp QR Code Container */}
            <div className="p-3 bg-white rounded-2xl border-2 border-slate-200 shadow-inner inline-block mx-auto">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=4&data=${encodeURIComponent(
                  showQrFor.url
                )}`}
                alt="QR Code"
                width={240}
                height={240}
                className="rounded-xl block"
                loading="eager"
              />
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="font-black text-slate-900">
                وجّه كاميرا موبايلك نحو هذا الباركود
              </div>
              <p className="text-slate-600 font-bold text-[11px] leading-relaxed">
                سيظهر لك إشعار لفتح الرابط مباشرة في المتصفح. بعد فتحه اضغط <b>«إضافة إلى الشاشة الرئيسية»</b> لتثبيته كـ App رسمي يعمل بملء الشاشة!
              </p>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  handleCopyUrl(showQrFor.url, showQrFor.label);
                  setShowQrFor(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#0F4C5C] hover:bg-[#0b3946] text-white text-xs font-black flex items-center justify-center gap-1.5 transition"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>نسخ الرابط المباشر</span>
              </button>
              <button
                type="button"
                onClick={() => setShowQrFor(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black transition"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
