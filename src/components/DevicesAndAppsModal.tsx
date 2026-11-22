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
  KeyRound,
  Eye,
  EyeOff,
  AlertCircle,
  LogOut,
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
import {
  WebStoreSyncSession,
  WebSyncDevicePresence,
  normalizeStoreCodeInput,
  pairWebStoreSyncRoom,
  saveWebStoreSyncSession,
} from '../utils/webStoreSync';
import { getActivityThemeConfig } from './AppLogo';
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
  storeName?: string;
  onForceSyncNow?: () => void;
  lastCloudSyncTime?: string | null;
  webSyncSession?: WebStoreSyncSession | null;
  webSyncConnected?: boolean;
  webConnectedDevices?: WebSyncDevicePresence[];
  onWebSyncSessionChange?: (session: WebStoreSyncSession | null) => void;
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
  storeName = 'متجر حِسبة',
  onForceSyncNow,
  lastCloudSyncTime,
  webSyncSession = null,
  webSyncConnected = false,
  webConnectedDevices = [],
  onWebSyncSessionChange,
}) => {
  const [activeTab, setActiveTab] = useState<'apps' | 'devices'>('apps');
  const [copiedLink, setCopiedLink] = useState<string>('');
  const [newDeviceName, setNewDeviceName] = useState<string>('');
  const [newDeviceType, setNewDeviceType] = useState<
    'cashier_pos' | 'kitchen_kds' | 'admin_console'
  >('cashier_pos');
  const [newDeviceBranchId, setNewDeviceBranchId] = useState<string>(
    activeBranch.id
  );
  const [storeCloudCode, setStoreCloudCodeState] = useState<string>(() => {
    const current = webSyncSession?.storeCode || getActiveStoreCloudCode('STR-84920');
    return current === 'main' ? 'STR-84920' : current;
  });
  const [syncPinInput, setSyncPinInput] = useState<string>('');
  const [showSyncPin, setShowSyncPin] = useState<boolean>(false);
  const [isPairingOnline, setIsPairingOnline] = useState<boolean>(false);
  const [pairingError, setPairingError] = useState<string>('');
  const [cloudCodeSavedMsg, setCloudCodeSavedMsg] = useState<string>('');
  const [showQrFor, setShowQrFor] = useState<{ label: string; url: string } | null>(null);

  React.useEffect(() => {
    if (isOpen && webSyncSession?.storeCode) {
      setStoreCloudCodeState(webSyncSession.storeCode);
    }
  }, [isOpen, webSyncSession?.storeCode]);

  if (!isOpen) return null;

  const resolveCurrentSectorKey = (): string => {
    if (businessType === 'beauty_salon') {
      try {
        const raw = localStorage.getItem('royal_system_setup');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.salonGenderMode === 'women_salon') return 'beauty_salon_women';
        }
        if (localStorage.getItem('hisba_salon_gender_mode_v1') === 'women_salon') {
          return 'beauty_salon_women';
        }
      } catch (_e) {}
      return 'beauty_salon_men';
    }
    return businessType;
  };

  const handleSaveStoreCloudCode = async (nextCode: string) => {
    setPairingError('');
    setCloudCodeSavedMsg('');
    const normalized = normalizeStoreCodeInput(nextCode || storeCloudCode) || 'STR-84920';
    const cleaned = setActiveStoreCloudCode(normalized);
    setStoreCloudCodeState(cleaned || 'STR-84920');

    if (syncPinInput.trim().length > 0 && syncPinInput.trim().length < 4) {
      setPairingError('رمز المزامنة السري (Sync PIN) يجب أن لا يقل عن 4 أرقام أو أحرف.');
      return;
    }

    if (syncPinInput.trim().length >= 4) {
      setIsPairingOnline(true);
      try {
        const session = await pairWebStoreSyncRoom({
          storeCode: cleaned || normalized,
          syncPin: syncPinInput.trim(),
          action: 'auto',
          sectorKey: resolveCurrentSectorKey(),
          businessType,
          storeName,
          deviceRole: dedicatedMode || 'full',
          deviceName:
            dedicatedMode === 'pos'
              ? `كاشير (${activeBranch.name})`
              : dedicatedMode === 'admin'
              ? 'جهاز الإدارة والمالك'
              : dedicatedMode === 'kds'
              ? 'شاشة المطبخ KDS'
              : `جهاز موحد (${activeBranch.name})`,
          branchName: activeBranch.name,
        });
        setSyncPinInput('');
        onWebSyncSessionChange?.(session);
        setCloudCodeSavedMsg(
          `تم تفعيل الربط الأونلاين على غرفة (${session.storeCode})! جميع الأجهزة التي تدخل نفس الكود والرمز السري ستتزامن لحظياً.`
        );
        if (onForceSyncNow) onForceSyncNow();
      } catch (err) {
        setPairingError(
          err instanceof Error ? err.message : 'تعذر الربط أونلاين بالخادم، تأكد من الإنترنت وحاول مجدداً.'
        );
      } finally {
        setIsPairingOnline(false);
      }
      return;
    }

    setCloudCodeSavedMsg(
      webSyncSession
        ? 'تم تحديث كود المتجر وروابط التشغيل الأونلاين.'
        : 'تم حفظ كود الغرفة — أدخل رمز المزامنة السري (4+ أرقام) واضغط «ربط وتشغيل أونلاين» لتفعيل الاتصال بين الأجهزة.'
    );
    if (onForceSyncNow) onForceSyncNow();
    setTimeout(() => setCloudCodeSavedMsg(''), 4000);
  };

  const actTheme = getActivityThemeConfig(businessType);
  const showKdsApp =
    businessType === 'restaurant_cafe' ||
    businessType === 'cafe_only' ||
    businessType === 'patisserie_sweets' ||
    businessType === 'coffee_mill_only' ||
    businessType === 'both';

  const effectiveStoreCode = webSyncSession?.storeCode || storeCloudCode;
  const publicOrigin = getPublicShareableOrigin();
  const baseAppUrl = `${publicOrigin}/app`;
  const baseUrl = `${publicOrigin}/`;
  const posAppUrl = `${baseAppUrl}?app=pos&activity=${encodeURIComponent(businessType)}&store=${encodeURIComponent(effectiveStoreCode)}`;
  const adminAppUrl = `${baseAppUrl}?app=admin&activity=${encodeURIComponent(businessType)}&store=${encodeURIComponent(effectiveStoreCode)}`;
  const kdsAppUrl = `${baseAppUrl}?app=kds&activity=${encodeURIComponent(businessType)}&store=${encodeURIComponent(effectiveStoreCode)}`;
  const websiteUrl = `${baseUrl}?view=landing`;

  const handleCopyUrl = async (url: string, label: string) => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch (_e) {}
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (_e) {}
    }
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

          {/* Unified Web Store Sync Pairing Bar (Zero Google Account Needed) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Wifi className="h-4 w-4 text-emerald-600 shrink-0" />
                  <label htmlFor="store-cloud-pairing-id" className="text-xs sm:text-sm font-bold text-slate-900">
                    ربط الأجهزة أونلاين كـ Web Application (بدون إيميل Google)
                  </label>
                  {webSyncSession ? (
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                        webSyncConnected
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      {webSyncConnected
                        ? `متصل أونلاين (${webConnectedDevices.length || 1} جهاز)`
                        : 'جاري المزامنة...'}
                    </span>
                  ) : null}
                </div>
                <p className="text-[11px] font-medium text-slate-600">
                  أدخل نفس كود المتجر + رمز المزامنة السري (PIN) على جهاز الكاشير وجهاز الإدارة لربطهما فوراً أونلاين عبر الويب.
                </p>
              </div>
              {webSyncSession && (
                <button
                  type="button"
                  onClick={() => {
                    saveWebStoreSyncSession(null);
                    onWebSyncSessionChange?.(null);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>فصل الربط</span>
                </button>
              )}
            </div>

            {pairingError && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] font-bold text-rose-800 flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{pairingError}</span>
              </div>
            )}
            {cloudCodeSavedMsg && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] font-bold text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{cloudCodeSavedMsg}</span>
              </div>
            )}

            <div className="flex items-center gap-2 flex-wrap">
              <input
                id="store-cloud-pairing-id"
                type="text"
                dir="ltr"
                value={storeCloudCode}
                onChange={(e) => setStoreCloudCodeState(normalizeStoreCodeInput(e.target.value))}
                placeholder="STR-84920"
                className="w-36 rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs font-mono font-bold text-slate-900 text-center focus:outline-none focus:border-emerald-600"
              />
              <div className="relative">
                <input
                  type={showSyncPin ? 'text' : 'password'}
                  dir="ltr"
                  value={syncPinInput}
                  onChange={(e) => setSyncPinInput(e.target.value)}
                  placeholder="Sync PIN (4+)"
                  aria-label="رمز المزامنة السري Sync PIN"
                  className="w-36 rounded-lg bg-white border border-slate-300 pr-3 pl-8 py-2 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => setShowSyncPin(!showSyncPin)}
                  aria-label={showSyncPin ? 'إخفاء الرمز' : 'إظهار الرمز'}
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-800 cursor-pointer"
                >
                  {showSyncPin ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
              <button
                type="button"
                disabled={isPairingOnline}
                onClick={() => handleSaveStoreCloudCode(storeCloudCode)}
                className="px-3.5 py-2 rounded-lg bg-[#0B0F14] hover:bg-[#161F29] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>{isPairingOnline ? 'جاري الربط...' : 'ربط وتشغيل أونلاين'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopyUrl(effectiveStoreCode, `كود الغرفة السحابية (${effectiveStoreCode})`)
                }
                aria-label="نسخ كود المتجر السحابي"
                className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                title="نسخ كود المتجر"
              >
                <Copy className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setShowQrFor({
                    label: 'المنظومة الكاملة (فتح النظام على الموبايل)',
                    url: `${baseAppUrl}?store=${encodeURIComponent(effectiveStoreCode)}`,
                  })
                }
                className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="مسح QR لفتح التطبيق على الموبايل"
              >
                <QrCode className="h-4 w-4" />
                <span>مسح بالموبايل</span>
              </button>
            </div>

            {webConnectedDevices.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {webConnectedDevices.map((dev) => (
                  <span
                    key={dev.deviceId}
                    className="inline-flex items-center gap-1.5 rounded-md bg-white border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-slate-800"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <span>{dev.deviceName}</span>
                  </span>
                ))}
              </div>
            )}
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
          ) : (
            /* TAB 2: PAIRED DEVICES & 5-DIGIT ACTIVATION CODES */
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
                افتح الرابط مباشرة من الهاتف أو التابلت للدخول بحسابك ومزامنة المبيعات والتقارير لحظياً مع هذا الفرع.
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
