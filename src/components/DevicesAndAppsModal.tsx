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
import { DeterministicQrSvg } from './SmartQrMenuModal';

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
    setCloudCodeSavedMsg('تم حفظ كود الغرفة السحابية للمتجر وتحديث روابط الأجهزة');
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
      dir="rtl"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="devices-apps-modal-title"
        className="w-full max-w-4xl rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
              <Smartphone className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <h2 id="devices-apps-modal-title" className="text-base sm:text-lg font-bold text-slate-900">
                تطبيق الكاشير المستقل · ويب أبلكيشن الإدارة · والموقع الرسمي
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                فصل تام بين أبلكيشن الكاشير وويب أبلكيشن الإدارة والمالك مع ربط سحابي لحظي يعمل على أي جهاز
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="h-9 w-9 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('apps')}
              className={`px-3.5 py-2.5 rounded-t-lg text-xs font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeTab === 'apps'
                  ? 'border-slate-900 text-slate-900 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Monitor className="h-4 w-4" />
              <span>التطبيقات الـ 3 المستقلة (للنشاط الحالي)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('sectors_catalog')}
              className={`px-3.5 py-2.5 rounded-t-lg text-xs font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeTab === 'sectors_catalog'
                  ? 'border-slate-900 text-slate-900 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Download className="h-4 w-4 text-emerald-600" />
              <span>ملفات الـ 12 قطاع المستقلة (كاشير + إدارة + مطبخ)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('devices')}
              className={`px-3.5 py-2.5 rounded-t-lg text-xs font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeTab === 'devices'
                  ? 'border-slate-900 text-slate-900 bg-white'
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
              className="mb-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>مزامنة فورية بين الأجهزة</span>
            </button>
          )}
        </div>

        {/* Body Content */}
        <div className="p-5 sm:p-6 max-h-[78vh] overflow-y-auto space-y-5">
          {copiedLink && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>تم نسخ رابط «{copiedLink}» — يمكنك إرساله أو فتحه وتثبيته كتطبيق مستقل!</span>
            </div>
          )}

          {/* Unified Store Cloud Room Pairing Bar */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Wifi className="h-4 w-4 text-emerald-600" />
                <label htmlFor="store-cloud-pairing-id" className="text-xs sm:text-sm font-bold text-slate-900">
                  كود ربط الغرفة السحابية الموحد للمتجر (Store Cloud Pairing ID)
                </label>
              </div>
              <p className="text-[11px] font-medium text-slate-600">
                أي جهاز كاشير أو مطبخ KDS يدخل نفس هذا الكود (أو يفتح الرابط المنسوخ بالأسفل) يتصل فوراً بنفس قاعدة بيانات المتجر السحابية.
              </p>
              {cloudCodeSavedMsg && (
                <div className="text-[11px] font-bold text-emerald-700">
                  {cloudCodeSavedMsg}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
              <input
                id="store-cloud-pairing-id"
                type="text"
                dir="ltr"
                value={storeCloudCode}
                onChange={(e) => setStoreCloudCodeState(e.target.value.toUpperCase())}
                placeholder="STR-84920"
                className="w-36 rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs font-mono font-bold text-slate-900 text-center focus:outline-none focus:border-slate-500"
              />
              <button
                type="button"
                onClick={() => handleSaveStoreCloudCode(storeCloudCode)}
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                ربط وحفظ
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopyUrl(storeCloudCode, `كود الغرفة السحابية (${storeCloudCode})`)
                }
                aria-label="نسخ كود المتجر السحابي"
                className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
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
                className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="مسح QR لفتح التطبيق على الموبايل"
              >
                <QrCode className="h-4 w-4" />
                <span>مسح بالموبايل</span>
              </button>
            </div>
          </div>

          {/* Universal 12-Sectors Windows .EXE Setup Wizard Banner */}
          <div className="rounded-xl bg-slate-900 text-white p-4 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold whitespace-nowrap shrink-0">
                  معالج ويندوز (.EXE)
                </span>
                <span className="text-xs sm:text-sm font-bold text-white">
                  مُسطّب الويندوز الموحد للـ 12 قطاع وتحديد نوع الشاشة (كاشير / إدارة / مطبخ .EXE)
                </span>
              </div>
              <p className="text-[11px] font-medium text-slate-300 leading-relaxed">
                عند تشغيله يفتح لك نافذة ويندوز تختار منها <b>(القطاع من الـ 12 قطاع + هل الجهاز شاشة كاشير أم إدارة أم مطبخ + IP الطابعة)</b> وينشئ ملفات <code className="font-mono">.EXE</code> حقيقية على سطح المكتب تقبل أي تحديثات مستقبلية تلقائياً.
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadWindowsDesktopAppInstaller(businessType, publicOrigin)}
              className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 shrink-0 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>تحميل مُسطّب الويندوز (.EXE) للـ 12 قطاع</span>
            </button>
          </div>

          {activeTab === 'apps' ? (
            <div className="space-y-5">
              {/* Current Device Mode Banner */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    وضع تشغيل هذا الجهاز الحالي:{' '}
                    <span className="text-emerald-700 font-semibold">
                      {dedicatedMode === 'pos'
                        ? 'تطبيق الكاشير فقط (Cashier POS App)'
                        : dedicatedMode === 'admin'
                        ? 'تطبيق الإدارة فقط (Admin Console App)'
                        : dedicatedMode === 'kds'
                        ? 'شاشة المطبخ فقط (Kitchen KDS App)'
                        : 'الوضع الموحد (الكاشير + الإدارة معاً للتجربة)'}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-slate-600 mt-0.5">
                    يمكنك قفل هذا الجهاز ليعمل كتطبيق كاشير فقط (بدون أي أزرار إدارة)، أو فتح كل تطبيق في رابط/جهاز مستقل.
                  </p>
                </div>

                {dedicatedMode !== null && (
                  <button
                    type="button"
                    onClick={() => onChangeDedicatedMode(null)}
                    className="rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 px-3 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    إعادة للوضع الموحد (كاشير + إدارة)
                  </button>
                )}
              </div>

              {/* Dedicated Apps Cards */}
              <div className={`grid grid-cols-1 ${showKdsApp ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4`}>
                {/* 1. Cashier POS App */}
                <div
                  className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                    dedicatedMode === 'pos'
                      ? 'border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-11 w-11 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                        <ShoppingCart className="h-5 w-5" />
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold whitespace-nowrap shrink-0">
                        نسخة {actTheme.shortTitleAr}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      1. أبلكيشن كاشير {actTheme.shortTitleAr} (POS App)
                    </h3>
                    <p className="text-xs font-medium text-slate-600 leading-relaxed">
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
                      className="rounded-lg bg-slate-100 px-3 py-1.5 text-[11px] font-mono text-slate-700 truncate border border-slate-200 tabular-nums"
                    >
                      ?app=pos&activity={businessType}
                    </div>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeDedicatedMode('pos');
                        onClose();
                      }}
                      className={`w-full py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        dedicatedMode === 'pos'
                          ? 'bg-emerald-700 text-white'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {dedicatedMode === 'pos'
                          ? 'مفعل حالياً كجهاز كاشير فقط'
                          : 'تخصيص هذا الجهاز للكاشير فقط'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadStandaloneAppBundle('pos', businessType)}
                      className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      <span>تحميل ملف كاشير {actTheme.shortTitleAr} (.html)</span>
                    </button>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(posAppUrl, `تطبيق كاشير ${actTheme.shortTitleAr}`)}
                        className="py-2 px-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>نسخ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setShowQrFor({ label: `تطبيق كاشير ${actTheme.shortTitleAr}`, url: posAppUrl })
                        }
                        className="py-2 px-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      >
                        <QrCode className="h-3.5 w-3.5 text-emerald-600" />
                        <span>مسح QR</span>
                      </button>
                      <a
                        href={posAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2 px-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>فتح</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* 2. Admin Console App */}
                <div
                  className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                    dedicatedMode === 'admin'
                      ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-11 w-11 rounded-lg bg-slate-100 border border-slate-200 text-slate-800 flex items-center justify-center shrink-0">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-semibold whitespace-nowrap shrink-0">
                        إدارة {actTheme.shortTitleAr}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      2. ويب أبلكيشن إدارة {actTheme.shortTitleAr}
                    </h3>
                    <p className="text-xs font-medium text-slate-600 leading-relaxed">
                      ويب أبلكيشن سحابي يفتح من أي متصفح على موبايل أو لابتوب المالك لمتابعة مبيعات وأرباح وتقارير {actTheme.shortTitleAr} لحظياً.
                    </p>
                    <div
                      dir="ltr"
                      className="rounded-lg bg-slate-100 px-3 py-1.5 text-[11px] font-mono text-slate-700 truncate border border-slate-200 tabular-nums"
                    >
                      ?app=admin&activity={businessType}
                    </div>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeDedicatedMode('admin');
                        onClose();
                      }}
                      className={`w-full py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        dedicatedMode === 'admin'
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-800 hover:bg-slate-900 text-white'
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {dedicatedMode === 'admin'
                          ? 'مفعل حالياً كجهاز إدارة فقط'
                          : 'تخصيص هذا الجهاز للإدارة فقط'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadStandaloneAppBundle('admin', businessType)}
                      className="w-full py-2 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-900 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5 text-slate-700 shrink-0" />
                      <span>تحميل ملف إدارة {actTheme.shortTitleAr} (.html)</span>
                    </button>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(adminAppUrl, `تطبيق إدارة ${actTheme.shortTitleAr}`)}
                        className="py-2 px-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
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
                        className="py-2 px-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      >
                        <QrCode className="h-3.5 w-3.5 text-emerald-600" />
                        <span>مسح QR</span>
                      </button>
                      <a
                        href={adminAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2 px-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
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
                  className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                    dedicatedMode === 'kds'
                      ? 'border-amber-600 bg-amber-50/40 ring-1 ring-amber-600'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-11 w-11 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                        <Flame className="h-5 w-5" />
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold whitespace-nowrap shrink-0">
                        لشاشة المطبخ والبار
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      3. تطبيق المطبخ (KDS App)
                    </h3>
                    <p className="text-xs font-medium text-slate-600 leading-relaxed">
                      شاشة تحضير الطلبات الفورية للمطبخ والبار بملء الشاشة، تستقبل الطلبات من الكاشير لحظياً مع تنبيهات صوتية.
                    </p>
                    <div
                      dir="ltr"
                      className="rounded-lg bg-slate-100 px-3 py-1.5 text-[11px] font-mono text-slate-700 truncate border border-slate-200 tabular-nums"
                    >
                      ?app=kds
                    </div>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeDedicatedMode('kds');
                        onClose();
                      }}
                      className="w-full py-2.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Flame className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {dedicatedMode === 'kds'
                          ? 'مفعل حالياً كشاشة مطبخ فقط'
                          : 'تخصيص هذا الجهاز للمطبخ فقط'}
                      </span>
                    </button>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(kdsAppUrl, 'تطبيق شاشة المطبخ KDS')}
                        className="py-2 px-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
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
                        className="py-2 px-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      >
                        <QrCode className="h-3.5 w-3.5 text-amber-600" />
                        <span>مسح QR</span>
                      </button>
                      <a
                        href={kdsAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2 px-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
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
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 text-white flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 text-emerald-400">
                    <Globe className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-bold text-white">
                        4. موقع منظومة حِسبة التعريفي وباقات الأسعار
                      </h4>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-semibold whitespace-nowrap shrink-0">
                        الرابط العام للعملاء
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 font-medium max-w-xl leading-relaxed">
                      صفحة العرض الرسمية الكاملة للمنظومة، تشمل صور وفيديوهات الشاشات، شرح المميزات، وباقات الاشتراك الشهرية والسنوية وشراء السيستم النهائي.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(websiteUrl, 'موقع حِسبة التعريفي')}
                    className="flex-1 sm:flex-initial py-2.5 px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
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
                    className="flex-1 sm:flex-initial py-2.5 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <QrCode className="h-4 w-4" />
                    <span>مسح QR بالموبايل</span>
                  </button>
                  <a
                    href={websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-lg bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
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
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-emerald-950 flex items-center gap-2">
                    <Download className="h-4 w-4 text-emerald-700 shrink-0" />
                    <span>مكتبة ملفات الـ 12 قطاع المستقلة — كل قطاع له ملفاته الخاصة الجاهزة</span>
                  </h3>
                  <p className="text-xs font-medium text-emerald-900 leading-relaxed">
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
                      className={`rounded-xl border p-4 space-y-3 transition-colors ${
                        isCurrent
                          ? 'border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="h-8 w-8 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                              <span className="truncate">{sec.labelAr}</span>
                              {isCurrent && (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-semibold whitespace-nowrap shrink-0">
                                  النشاط الحالي
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-medium text-slate-500">
                              تطبيق معتمد ومقفل أوفلاين
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => downloadWindowsDesktopAppInstaller(sec.id, publicOrigin)}
                            className="py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 transition-colors cursor-pointer whitespace-nowrap"
                            title="تحميل معالج تسطيب الويندوز (.EXE) لهذا القطاع"
                          >
                            <Monitor className="h-3.5 w-3.5 shrink-0" />
                            <span>مُسطّب .EXE</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadDynamicApkPackageZip(sec.id)}
                            className="py-1.5 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-100 text-[11px] font-bold flex items-center gap-1 shrink-0 transition-colors cursor-pointer whitespace-nowrap"
                            title="تحميل حقيبة القطاع مضغوطة تشمل الكاشير والإدارة والمطبخ"
                          >
                            <Download className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                            <span>حقيبة أندرويد (.ZIP)</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => downloadStandaloneAppBundle('pos', sec.id)}
                          className="py-2 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
                          <span>1. ملف الكاشير المستقل</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => downloadStandaloneAppBundle('admin', sec.id)}
                          className="py-2 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                          <span>2. ملف الإدارة والمالك</span>
                        </button>

                        {sec.hasKds && (
                          <button
                            type="button"
                            onClick={() => downloadStandaloneAppBundle('kds', sec.id)}
                            className="py-2 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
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
                          } py-2 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer`}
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
                className="rounded-xl bg-slate-50 border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end"
              >
                <div>
                  <label htmlFor="new-device-name" className="block text-[11px] font-bold text-slate-700 mb-1">
                    اسم الجهاز الجديد:
                  </label>
                  <input
                    id="new-device-name"
                    type="text"
                    value={newDeviceName}
                    onChange={(e) => setNewDeviceName(e.target.value)}
                    placeholder="مثال: تابلت كاشير #2"
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label htmlFor="new-device-type" className="block text-[11px] font-bold text-slate-700 mb-1">
                    نوع التطبيق:
                  </label>
                  <select
                    id="new-device-type"
                    value={newDeviceType}
                    onChange={(e) =>
                      setNewDeviceType(
                        e.target.value as 'cashier_pos' | 'kitchen_kds' | 'admin_console'
                      )
                    }
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-600"
                  >
                    <option value="cashier_pos">جهاز كاشير (POS)</option>
                    <option value="kitchen_kds">شاشة مطبخ (KDS)</option>
                    <option value="admin_console">جهاز إدارة (Console)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="new-device-branch" className="block text-[11px] font-bold text-slate-700 mb-1">
                    الفرع التابع له:
                  </label>
                  <select
                    id="new-device-branch"
                    value={newDeviceBranchId}
                    onChange={(e) => setNewDeviceBranchId(e.target.value)}
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-600"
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
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-4 w-4 shrink-0" />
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
                      className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        isActive
                          ? 'bg-white border-slate-200'
                          : 'bg-rose-50/50 border-rose-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`h-10 w-10 rounded-lg border flex items-center justify-center shrink-0 ${
                            !isActive
                              ? 'bg-rose-50 border-rose-200 text-rose-700'
                              : dev.deviceType === 'cashier_pos'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : dev.deviceType === 'kitchen_kds'
                              ? 'bg-amber-50 border-amber-200 text-amber-700'
                              : 'bg-slate-100 border-slate-200 text-slate-800'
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
                            <span className="font-bold text-slate-900 text-sm">
                              {dev.name}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                                isActive
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-rose-50 text-rose-800 border-rose-200'
                              }`}
                            >
                              {isActive ? 'مفعل ومتصل' : 'موقوف عن بُعد'}
                            </span>
                          </div>

                          <div className="text-[11px] font-medium text-slate-500 mt-1 flex flex-wrap items-center gap-3">
                            <span>الفرع: {dev.branchName}</span>
                            {dev.activeCashierName && (
                              <span className="text-slate-700 font-semibold">
                                المستخدم النشط: {dev.activeCashierName}
                              </span>
                            )}
                            {lastCloudSyncTime && (
                              <span className="inline-flex items-center gap-1 text-emerald-700 tabular-nums">
                                <Wifi className="h-3 w-3" />
                                آخر مزامنة: {lastCloudSyncTime}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right side: 5-Digit Code & Remote Deactivate/Activate */}
                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5 text-center">
                          <div className="text-[10px] font-medium text-slate-500">
                            كود التفعيل (5 أرقام)
                          </div>
                          <div
                            dir="ltr"
                            className="font-mono font-bold text-sm tracking-widest text-slate-900 tabular-nums"
                          >
                            {dev.activationCode}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRegenerateCode(dev.id)}
                          title="توليد كود جديد"
                          aria-label={`توليد كود تفعيل جديد للجهاز ${dev.name}`}
                          className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                        >
                          <RefreshCw className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleDeviceStatus(dev.id)}
                          className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                            isActive
                              ? 'bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          <Power className="h-3.5 w-3.5 shrink-0" />
                          <span>{isActive ? 'إيقاف الجهاز' : 'تفعيل الجهاز'}</span>
                        </button>

                        {pairedDevices.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteDevice(dev.id)}
                            title="حذف الجهاز"
                            aria-label={`حذف الجهاز ${dev.name}`}
                            className="p-2 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-700 transition-colors cursor-pointer"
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
        <div
          className="fixed inset-0 z-60 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowQrFor(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="qr-overlay-title"
            className="w-full max-w-sm rounded-xl bg-white border border-slate-200 p-6 shadow-xl text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div id="qr-overlay-title" className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <QrCode className="h-5 w-5 text-emerald-600 shrink-0" />
                <span>{showQrFor.label}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowQrFor(null)}
                aria-label="إغلاق نافذة رمز الاستجابة السريعة"
                className="h-8 w-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Crisp Offline QR Code Container */}
            <div className="p-3 bg-white rounded-xl border border-slate-200 inline-block mx-auto">
              <DeterministicQrSvg value={showQrFor.url} size={220} />
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="font-bold text-slate-900">
                وجّه كاميرا موبايلك نحو هذا الباركود
              </div>
              <p className="text-slate-600 font-medium text-[11px] leading-relaxed">
                سيظهر لك إشعار لفتح الرابط مباشرة في المتصفح. بعد فتحه اضغط <b>«إضافة إلى الشاشة الرئيسية»</b> لتثبيته كـ App رسمي يعمل بملء الشاشة.
              </p>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  handleCopyUrl(showQrFor.url, showQrFor.label);
                  setShowQrFor(null);
                }}
                className="flex-1 py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5 shrink-0" />
                <span>نسخ الرابط المباشر</span>
              </button>
              <button
                type="button"
                onClick={() => setShowQrFor(null)}
                className="px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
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
