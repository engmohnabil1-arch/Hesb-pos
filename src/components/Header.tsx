import React, { useState, useRef, useEffect } from 'react';
import {
  MapPin,
  ShieldCheck,
  ShoppingCart,
  Lock,
  LogOut,
  FileImage,
  PauseCircle,
  Key,
  Cloud,
  CheckCircle2,
  RefreshCw,
  Store,
  Smartphone,
  WifiOff,
  QrCode,
  MessageCircle,
  Globe,
  SlidersHorizontal,
  ChevronDown,
  Bell,
  AlertTriangle,
  Package,
  Wallet,
  Flame,
  Calendar,
  Menu,
  X,
  Terminal,
  User,
  Crown,
} from 'lucide-react';
import { formatHijriDate } from '../utils/taxAndEInvoicingEngine';
import { t, normalizeLang } from '../utils/i18n';
import {
  Branch,
  Currency,
  Dialect,
  ViewMode,
  UserRole,
  AppThemeId,
  BusinessActivityMode,
  SoftwareBrandId,
  AppDedicatedMode,
  ActiveTab,
} from '../types';
import { AppLogo, BUSINESS_ACTIVITY_MODES, SOFTWARE_BRANDS } from './AppLogo';
import { getLuxurySectorTheme } from '../utils/sectorLuxuryTheme';

interface HeaderProps {
  branches: Branch[];
  activeBranch: Branch;
  onSelectBranch: (branch: Branch) => void;
  currency?: Currency;
  onChangeCurrency?: (currency: Currency) => void;
  dialect?: Dialect;
  onChangeDialect?: (dialect: Dialect) => void;
  viewMode?: ViewMode;
  onChangeViewMode?: (mode: ViewMode) => void;
  onOpenShiftClosing: () => void;
  onTakeBreakLock?: () => void;
  onLogout?: () => void;
  userRole: UserRole;
  cashierName?: string;
  onRequestSwitchRole: (targetRole: UserRole) => void;
  onOpenReceiptSettings: () => void;
  onOpenSystemSetup?: () => void;
  onOpenLicenseModal?: () => void;
  onOpenCloudModal?: () => void;
  isCloudConnected?: boolean;
  isSyncingCloud?: boolean;
  licenseTrialDaysLeft?: number | null;
  isLicenseActivated?: boolean;
  isLicenseLifetime?: boolean;
  licenseExpiresAt?: string | null;
  cafeName?: string;
  customLogoUrl?: string;
  activeThemeId?: AppThemeId;
  allowCashierThemeSwitch?: boolean;
  onQuickSelectTheme?: (themeId: AppThemeId) => void;
  onSimulateIncomingCall?: () => void;
  businessType?: BusinessActivityMode;
  onSelectBusinessType?: (mode: BusinessActivityMode) => void;
  softwareBrandId?: SoftwareBrandId;
  onSelectSoftwareBrand?: (brandId: SoftwareBrandId) => void;
  dedicatedMode?: AppDedicatedMode | null;
  onOpenDevicesModal?: () => void;
  onSyncNow?: () => void;
  isOnline?: boolean;
  offlineQueueCount?: number;
  onOpenQrMenuModal?: (tab?: 'qr_menu' | 'customer_preview' | 'whatsapp_owner') => void;
  onOpenLandingPage?: () => void;
  onOpenDeveloperApp?: () => void;
  lowStockCount?: number;
  activeKdsCount?: number;
  occupiedTablesCount?: number;
  activeDeliveriesCount?: number;
  creditCustomersDueCount?: number;
  suppliersDueCount?: number;
  activeTab?: ActiveTab;
  onNavigateTab?: (tab: ActiveTab) => void;
}

export const Header: React.FC<HeaderProps> = ({
  branches,
  activeBranch,
  onSelectBranch,
  onOpenShiftClosing,
  onTakeBreakLock,
  onLogout,
  currency = 'EGP',
  onChangeCurrency,
  dialect = 'egyptian',
  onChangeDialect,
  userRole,
  cashierName = 'موظف الكاشير',
  onRequestSwitchRole,
  onOpenReceiptSettings,
  onOpenLicenseModal,
  onOpenCloudModal,
  isCloudConnected = false,
  isSyncingCloud = false,
  licenseTrialDaysLeft = null,
  isLicenseActivated = true,
  isLicenseLifetime = false,
  licenseExpiresAt = null,
  cafeName = 'مطعم وكافيه رويال جريل',
  businessType = 'restaurant_cafe',
  softwareBrandId = 'bunni_pro',
  dedicatedMode = null,
  onOpenDevicesModal,
  onSyncNow,
  isOnline = true,
  offlineQueueCount = 0,
  onOpenQrMenuModal,
  onOpenLandingPage,
  onOpenDeveloperApp,
  lowStockCount = 0,
  activeKdsCount = 0,
  occupiedTablesCount = 0,
  activeDeliveriesCount = 0,
  creditCustomersDueCount = 0,
  suppliersDueCount = 0,
  activeTab,
  onNavigateTab,
}) => {
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);
  const notifMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target as Node)) {
        setIsToolsMenuOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(e.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isCashier = userRole === 'cashier';

  // Build activity-tailored smart notifications
  const notifications: Array<{
    id: string;
    title: string;
    subtitle: string;
    badge: string;
    tone: 'rose' | 'amber' | 'teal' | 'purple';
    targetTab: ActiveTab;
  }> = [];

  if (!isCashier && lowStockCount > 0) {
    notifications.push({
      id: 'low-stock',
      title:
        businessType === 'produce_market'
          ? `نواقص خضار وفاكهة تحتاج توريد من الشادر (${lowStockCount} صنف)`
          : businessType === 'beauty_salon'
          ? `نواقص صبغات ومستحضرات عناية بالصالون (${lowStockCount} صنف)`
          : businessType === 'perfumery'
          ? `نواقص زيوت خام وزجاجات عطور (${lowStockCount} صنف)`
          : businessType === 'gym_fitness'
          ? `نواقص مكملات وبروتين بار (${lowStockCount} صنف)`
          : businessType === 'electrical_hardware'
          ? `نواقص كابلات ومهمات كهربائية (${lowStockCount} صنف)`
          : businessType === 'bookstore_stationary'
          ? `نواقص كتب وأدوات مكتبية (${lowStockCount} صنف)`
          : `تنبيه نواقص المخزون (${lowStockCount} صنف)`,
      subtitle: 'وصلت للحد الأدنى للطلب وتحتاج توريداً سريعا',
      badge: `${lowStockCount}`,
      tone: 'rose',
      targetTab: 'inventory',
    });
  }

  if (
    (businessType === 'restaurant_cafe' ||
      businessType === 'cafe_only' ||
      businessType === 'both') &&
    activeKdsCount > 0
  ) {
    notifications.push({
      id: 'kds-active',
      title: `طلبات قيد التحضير بالمطبخ/البار (${activeKdsCount})`,
      subtitle: 'بونات مفتوحة تنتظر التجهيز والتسليم',
      badge: `${activeKdsCount}`,
      tone: 'amber',
      targetTab: 'kds',
    });
  }

  if (
    (businessType === 'restaurant_cafe' ||
      businessType === 'cafe_only' ||
      businessType === 'both') &&
    occupiedTablesCount > 0
  ) {
    notifications.push({
      id: 'tables-occupied',
      title: `طاولات مشغولة بالصالة حالياً (${occupiedTablesCount})`,
      subtitle: 'حسابات مفتوحة للصالة تنتظر الإغلاق أو الإضافة',
      badge: `${occupiedTablesCount}`,
      tone: 'teal',
      targetTab: 'tables',
    });
  }

  if (activeDeliveriesCount > 0 && businessType !== 'gym_fitness') {
    notifications.push({
      id: 'deliveries-active',
      title: `طلبات توصيل مع الطيارين (${activeDeliveriesCount})`,
      subtitle: 'أوردرات دليفري خرجت للتوصيل ولم تسوَّ بعد',
      badge: `${activeDeliveriesCount}`,
      tone: 'purple',
      targetTab: 'delivery',
    });
  }

  if (!isCashier && businessType === 'gym_fitness') {
    notifications.push({
      id: 'gym-renewals',
      title: 'تنبيهات تجديد اشتراكات الأعضاء (3 أعضاء)',
      subtitle: 'اشتراكات تنتهي خلال 72 ساعة — أرسل تذكير واتساب',
      badge: '3',
      tone: 'amber',
      targetTab: 'pos',
    });
  }

  if (!isCashier && creditCustomersDueCount > 0) {
    notifications.push({
      id: 'credit-dues',
      title: `مديونيات عملاء آجل مستحقة التحصيل (${creditCustomersDueCount})`,
      subtitle: 'عملاء لديهم أرصدة آجلة مفتوحة بدفتر الذمم',
      badge: `${creditCustomersDueCount}`,
      tone: 'amber',
      targetTab: 'wholesale',
    });
  }

  if (!isCashier && suppliersDueCount > 0) {
    notifications.push({
      id: 'supplier-dues',
      title: `دفعات موردين مستحقة السداد (${suppliersDueCount})`,
      subtitle: 'موردين لهم أرصدة دائنة مسجلة بحسابات المشتريات',
      badge: `${suppliersDueCount}`,
      tone: 'teal',
      targetTab: 'suppliers',
    });
  }

  const totalNotifCount = notifications.length;

  const currentBrand =
    SOFTWARE_BRANDS.find((b) => b.id === softwareBrandId) || SOFTWARE_BRANDS[0];

  const currentActivity =
    BUSINESS_ACTIVITY_MODES.find((m) => m.id === businessType) ||
    BUSINESS_ACTIVITY_MODES[0];
  const luxurySector = getLuxurySectorTheme(businessType);

  const isEn = normalizeLang(dialect) === 'en';
  const now = new Date();
  const dateLocale = isEn ? 'en-US' : 'ar-EG';
  const gregorianStr = now.toLocaleDateString(dateLocale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const hijriStr = formatHijriDate(now, isEn ? 'en' : 'ar');

  return (
    <header className="relative z-20 border-t-4 border-[#0F4C5C] border-b border-slate-200 bg-white transition-colors">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 py-2 sm:py-3">
        {/* RIGHT: Brand Logo Lockup + Store Name + Branch & Activity Context */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <AppLogo size="sm" theme="crimson" />

          <div className="h-7 w-px bg-slate-200 hidden sm:block shrink-0" />

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <h1 className="text-xs sm:text-base font-black tracking-tight text-slate-900 truncate max-w-[130px] xs:max-w-[180px] sm:max-w-none">
                {cafeName || currentBrand.nameAr}
              </h1>

              {/* Clean Sector Label (No technical codes, color notes, or dark badges) */}
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 shrink-0">
                <span>{luxurySector.icon}</span>
                <span>{luxurySector.shortAr}</span>
              </span>

              <span
                className={`hidden md:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-black shrink-0 border ${
                  userRole === 'admin'
                    ? 'bg-amber-50/80 border-amber-300/80 text-amber-950'
                    : userRole === 'manager'
                    ? 'bg-teal-50/80 border-teal-300/80 text-[#0F4C5C]'
                    : 'bg-emerald-50/80 border-emerald-300/80 text-emerald-950'
                }`}
              >
                {userRole === 'admin' ? (
                  <>
                    <Crown className="h-3 w-3 text-amber-600 shrink-0" />
                    <span>مالك المنشأة</span>
                  </>
                ) : userRole === 'manager' ? (
                  <>
                    <ShieldCheck className="h-3 w-3 text-teal-600 shrink-0" />
                    <span>مدير الفرع</span>
                  </>
                ) : (
                  <>
                    <User className="h-3 w-3 text-emerald-600 shrink-0" />
                    <span>الكاشير</span>
                  </>
                )}
              </span>

              {/* Visible License Duration Badge for Owner/Admin Only */}
              {userRole === 'admin' && (
                <button
                  type="button"
                  onClick={() => onOpenLicenseModal && onOpenLicenseModal()}
                  className={`hidden lg:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-black shrink-0 border transition cursor-pointer ${
                    isLicenseActivated
                      ? 'bg-emerald-50/80 hover:bg-emerald-100 border-emerald-300 text-emerald-950'
                      : 'bg-amber-50/80 hover:bg-amber-100 border-amber-300 text-amber-950'
                  }`}
                  title={
                    isLicenseActivated
                      ? isLicenseLifetime
                        ? 'الترخيص مفعل مدى الحياة'
                        : `الترخيص مفعل حتى ${licenseExpiresAt || ''}`
                      : 'اضغط لإدخال كود التفعيل'
                  }
                >
                  <Key className="h-3 w-3 text-emerald-700 shrink-0" />
                  <span className="font-mono tabular-nums">
                    {!isLicenseActivated
                      ? 'معاينة تجريبية'
                      : isLicenseLifetime || licenseTrialDaysLeft === null
                      ? 'ترخيص دائم مدى الحياة'
                      : licenseTrialDaysLeft === 1
                      ? 'متبقي: يوم واحد'
                      : licenseTrialDaysLeft === 2
                      ? 'متبقي: يومان'
                      : licenseTrialDaysLeft >= 3 && licenseTrialDaysLeft <= 10
                      ? `متبقي: ${licenseTrialDaysLeft} أيام`
                      : licenseTrialDaysLeft >= 360 && licenseTrialDaysLeft <= 366
                      ? `متبقي: سنة كاملة (${licenseTrialDaysLeft} يوم)`
                      : `متبقي: ${licenseTrialDaysLeft} يوم`}
                  </span>
                </button>
              )}
            </div>

            {/* Branch Info & Active User (Only shows branch dropdown if owner configured > 1 branch) */}
            <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
              {!isCashier && branches.length > 1 ? (
                <div className="flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-[#0F4C5C] shrink-0" />
                  <select
                    value={activeBranch.id}
                    onChange={(e) => {
                      const found = branches.find((b) => b.id === e.target.value);
                      if (found) onSelectBranch(found);
                    }}
                    className="bg-transparent border-none text-[11px] font-bold text-slate-700 focus:outline-none cursor-pointer p-0"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id} className="text-slate-900">
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <span className="flex items-center gap-1 font-medium text-slate-600 truncate">
                  <MapPin className="h-3 w-3 text-[#0F4C5C] shrink-0" />
                  <span>{activeBranch.name}</span>
                  {isCashier && (
                    <>
                      <span>·</span>
                      <strong className="text-slate-800">{cashierName}</strong>
                    </>
                  )}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* LEFT: Streamlined Operational Controls (Spacious & Uncluttered Executive Layout) */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* Live Gregorian & Hijri Date Badge */}
          <div className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700">
            <Calendar className="h-3.5 w-3.5 text-[#0F4C5C] shrink-0" />
            <span>{gregorianStr}</span>
            <span className="text-slate-300">|</span>
            <span className="text-emerald-800 font-black">{hijriStr}</span>
          </div>

          {/* Language Switcher (عربي / English فقط) */}
          {onChangeDialect && (
            <div className="flex items-center rounded-xl bg-slate-100 border border-slate-200 px-2 py-1 text-xs">
              <Globe className="h-3.5 w-3.5 text-slate-500 ml-1 shrink-0" />
              <select
                value={isEn ? 'en' : 'ar'}
                onChange={(e) => onChangeDialect(e.target.value as Dialect)}
                className="bg-transparent border-none text-[11px] font-black text-slate-800 focus:outline-none cursor-pointer py-0.5 px-0.5"
                title="Language / لغة النظام"
              >
                <option value="ar">العربية (AR)</option>
                <option value="en">English (EN)</option>
              </select>
            </div>
          )}

          {/* 1. Role Switcher */}
          {userRole === 'admin' && dedicatedMode !== 'pos' && (
            <div className="flex items-center rounded-xl bg-slate-100 border border-slate-200 p-0.5">
              <button
                type="button"
                onClick={() => {
                  if (onNavigateTab) {
                    onNavigateTab('pos');
                  } else {
                    onRequestSwitchRole('cashier');
                  }
                }}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition-all cursor-pointer ${
                  activeTab === 'pos'
                    ? 'font-black bg-[#0F4C5C] text-white shadow-2xs'
                    : 'font-bold text-slate-600 hover:text-slate-900 hover:bg-white'
                }`}
              >
                <ShoppingCart
                  className={`h-3.5 w-3.5 ${
                    activeTab === 'pos' ? 'text-white' : 'text-[#0F4C5C]'
                  }`}
                />
                <span className="hidden md:inline">{isEn ? 'Point of Sale' : 'نقطة البيع'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onNavigateTab) {
                    onNavigateTab('dashboard');
                  } else {
                    onRequestSwitchRole('admin');
                  }
                }}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition-all cursor-pointer ${
                  activeTab !== 'pos'
                    ? 'font-black bg-[#0F4C5C] text-white shadow-2xs'
                    : 'font-bold text-slate-600 hover:text-slate-900 hover:bg-white'
                }`}
              >
                <ShieldCheck
                  className={`h-3.5 w-3.5 ${
                    activeTab !== 'pos' ? 'text-white' : 'text-[#0F4C5C]'
                  }`}
                />
                <span className="hidden sm:inline">{isEn ? 'Owner Dashboard' : 'لوحة المالك'}</span>
              </button>
            </div>
          )}

          {/* Cashier Header has NO Manager/Owner login button — Manager PIN (2222) is requested only on cancel/edit/refund/discount, and Owner has his dedicated Management screen from Login */}

          {/* 2. Cashier Sync Status */}
          {isCashier && (
            <button
              type="button"
              onClick={onSyncNow}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                !isOnline
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-900'
              }`}
              title={isEn ? "Sync data with management" : "مزامنة البيانات مع الإدارة"}
            >
              {!isOnline ? (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-amber-600" />
                  <span>{isEn ? `Offline (${offlineQueueCount})` : `أوفلاين (${offlineQueueCount})`}</span>
                </>
              ) : (
                <>
                  <RefreshCw
                    className={`h-3.5 w-3.5 text-emerald-600 ${
                      isSyncingCloud ? 'animate-spin' : ''
                    }`}
                  />
                  <span className="hidden md:inline">{isEn ? 'Sync' : 'مزامنة'}</span>
                </>
              )}
            </button>
          )}

          <div className="h-6 w-px bg-slate-200 hidden sm:block shrink-0" />

          {/* 2.5 Smart Notification Center (Spacious Pill + Full-Visibility Responsive Popover) */}
          <div className="relative" ref={notifMenuRef}>
            <button
              type="button"
              onClick={() => {
                setIsNotifOpen((prev) => !prev);
                setIsToolsMenuOpen(false);
              }}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-black transition-all cursor-pointer ${
                isNotifOpen
                  ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-sm'
                  : totalNotifCount > 0
                  ? 'bg-amber-50/90 hover:bg-amber-100 border-amber-200 text-amber-950'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
              }`}
              title={isEn ? "Smart Notification Center" : "مركز التنبيهات والإشعارات الذكي"}
            >
              <Bell className="h-4 w-4 shrink-0" />
              <span className="hidden lg:inline">{isEn ? 'Notifications' : 'الإشعارات'}</span>
              {totalNotifCount > 0 && (
                <span
                  className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-mono font-black shadow-2xs ${
                    isNotifOpen
                      ? 'bg-white text-[#0F4C5C]'
                      : 'bg-rose-600 text-white'
                  }`}
                >
                  {totalNotifCount}
                </span>
              )}
            </button>

            {isNotifOpen && (
              <div
                className="fixed inset-0 z-[999] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
                onClick={() => setIsNotifOpen(false)}
                dir="rtl"
              >
                <div
                  className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl space-y-3.5 text-right"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2.5 text-sm font-black text-slate-900">
                      <div className="h-9 w-9 rounded-xl bg-[#0F4C5C] text-white flex items-center justify-center shrink-0">
                        <Bell className="h-4 w-4" />
                      </div>
                      <div>
                        <div>مركز التنبيهات الذكي</div>
                        <div className="text-[11px] font-bold text-slate-500">
                          {currentActivity.shortTitleAr}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsNotifOpen(false)}
                      className="rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 px-3 py-1.5 text-xs font-black text-slate-700 transition cursor-pointer"
                    >
                      إغلاق ✕
                    </button>
                  </div>

                  {notifications.length === 0 ? (
                    <div className="py-8 text-center space-y-1.5">
                      <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
                      <div className="text-sm font-black text-slate-800">
                        جميع مؤشرات التشغيل ممتازة
                      </div>
                      <div className="text-xs text-slate-500">
                        لا توجد نواقص مخزون أو تنبيهات معلقة حالياً
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[65vh] overflow-y-auto pl-1">
                      {notifications.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setIsNotifOpen(false);
                            if (onNavigateTab) onNavigateTab(item.targetTab);
                          }}
                          className="w-full flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 hover:border-[#0F4C5C]/40 bg-slate-50/80 hover:bg-teal-50/40 p-3.5 text-right transition cursor-pointer"
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <span
                              className={`mt-0.5 h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                                item.tone === 'rose'
                                  ? 'bg-rose-100 text-rose-700'
                                  : item.tone === 'amber'
                                  ? 'bg-amber-100 text-amber-700'
                                  : item.tone === 'purple'
                                  ? 'bg-purple-100 text-purple-700'
                                  : 'bg-teal-100 text-[#0F4C5C]'
                              }`}
                            >
                              {item.tone === 'rose' ? (
                                <AlertTriangle className="h-4 w-4" />
                              ) : item.tone === 'amber' ? (
                                <Flame className="h-4 w-4" />
                              ) : item.tone === 'purple' ? (
                                <Package className="h-4 w-4" />
                              ) : (
                                <Wallet className="h-4 w-4" />
                              )}
                            </span>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="text-xs font-black text-slate-900 leading-snug break-words">
                                {item.title}
                              </div>
                              <div className="text-[11px] font-bold text-slate-600 leading-relaxed break-words">
                                {item.subtitle}
                              </div>
                            </div>
                          </div>
                          <span className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 font-mono text-[10px] font-black text-slate-800 shrink-0 shadow-2xs">
                            {item.badge}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 3. For Cashier: Direct Break Lock Button ONLY (Zero Admin System Tools Clutter). For Admin: Full System Tools Menu */}
          {isCashier ? (
            onTakeBreakLock && (
              <button
                type="button"
                onClick={onTakeBreakLock}
                className="hidden sm:flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 px-3 py-2 text-xs font-black text-amber-900 transition-all cursor-pointer"
                title={isEn ? "Temporary break screen lock" : "قفل الشاشة مؤقتاً للاستراحة"}
              >
                <PauseCircle className="h-3.5 w-3.5 text-amber-700" />
                <span className="hidden sm:inline">{isEn ? 'Break Lock' : 'استراحة'}</span>
              </button>
            )
          ) : (
          <div className="relative hidden sm:block" ref={toolsMenuRef}>
            <button
              type="button"
              onClick={() => {
                setIsToolsMenuOpen((prev) => !prev);
                setIsNotifOpen(false);
              }}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-black transition-all cursor-pointer ${
                isToolsMenuOpen
                  ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
              }`}
            >
              <SlidersHorizontal
                className={`h-3.5 w-3.5 ${
                  isToolsMenuOpen ? 'text-white' : 'text-[#0F4C5C]'
                }`}
              />
              <span className="hidden sm:inline">{isEn ? 'System Tools' : 'أدوات النظام'}</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </button>

            {isToolsMenuOpen && (
              <div
                className="fixed inset-0 z-[999] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
                onClick={() => setIsToolsMenuOpen(false)}
                dir="rtl"
              >
                <div
                  className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-4 shadow-2xl space-y-1.5 text-right"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between px-3 py-2 text-xs font-black text-slate-900 border-b border-slate-100 mb-1">
                    <span>أدوات وخدمات النظام السريعة</span>
                    <button
                      type="button"
                      onClick={() => setIsToolsMenuOpen(false)}
                      className="rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-600 px-2.5 py-1 text-[11px] font-black text-slate-600 transition cursor-pointer"
                    >
                      إغلاق ✕
                    </button>
                  </div>

                {onTakeBreakLock && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      onTakeBreakLock();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-amber-900 bg-amber-50/60 hover:bg-amber-100/80 transition cursor-pointer"
                  >
                    <PauseCircle className="h-4 w-4 text-amber-700 shrink-0" />
                    <span>قفل الشاشة مؤقتاً (استراحة)</span>
                  </button>
                )}

                {onOpenQrMenuModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      onOpenQrMenuModal('qr_menu');
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
                  >
                    <QrCode className="h-4 w-4 text-[#0F4C5C] shrink-0" />
                    <span>القائمة الرقمية للعملاء (QR)</span>
                  </button>
                )}

                {!isCashier && onOpenReceiptSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      onOpenReceiptSettings();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
                  >
                    <FileImage className="h-4 w-4 text-[#0F4C5C] shrink-0" />
                    <span>إعدادات الفاتورة والشعار</span>
                  </button>
                )}

                {!isCashier && onOpenDevicesModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      onOpenDevicesModal();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
                  >
                    <Smartphone className="h-4 w-4 text-[#0F4C5C] shrink-0" />
                    <span>إدارة الأجهزة والتطبيقات</span>
                  </button>
                )}

                {!isCashier && onOpenCloudModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      onOpenCloudModal();
                    }}
                    className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <Cloud className="h-4 w-4 text-sky-600 shrink-0" />
                      <span>توصيل الأجهزة والنسخ الاحتياطي السحابي</span>
                    </div>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-black ${
                        isCloudConnected
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {isCloudConnected ? 'متصل' : 'محلي'}
                    </span>
                  </button>
                )}

                {!isCashier && onOpenQrMenuModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      onOpenQrMenuModal('whatsapp_owner');
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
                  >
                    <MessageCircle className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>تقارير الإدارة الفورية (واتساب)</span>
                  </button>
                )}

                {!isCashier && onOpenLicenseModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      onOpenLicenseModal();
                    }}
                    className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <Key className="h-4 w-4 text-amber-600 shrink-0" />
                      <span>حالة الترخيص والتفعيل</span>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-black">
                      {isLicenseActivated
                        ? licenseTrialDaysLeft !== null && licenseTrialDaysLeft !== undefined
                          ? `${licenseTrialDaysLeft} يوم`
                          : 'مفعل'
                        : 'تجريبي'}
                    </span>
                  </button>
                )}

                {onOpenLandingPage && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      onOpenLandingPage();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition border-t border-slate-100 mt-1 pt-2 cursor-pointer"
                  >
                    <Globe className="h-4 w-4 text-cyan-600 shrink-0" />
                    <span>الموقع التعريفي وباقات النظام</span>
                  </button>
                )}

                {userRole === 'admin' && onOpenDeveloperApp && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      onOpenDeveloperApp();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100 transition mt-1 cursor-pointer"
                  >
                    <Terminal className="h-4 w-4 text-emerald-700 shrink-0" />
                    <span>كونسول التراخيص وتفعيل الأجهزة</span>
                  </button>
                )}
                </div>
              </div>
            )}
          </div>
          )}

          {/* Direct Website Quick-Launch Button on Header */}
          {onOpenLandingPage && (
            <button
              type="button"
              onClick={onOpenLandingPage}
              className="hidden lg:inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100 px-3 py-1.5 text-xs font-black text-emerald-900 transition-all cursor-pointer"
              title="تصفح الموقع الرسمي والكتالوج التعريفي"
            >
              <Globe className="h-3.5 w-3.5 text-emerald-700" />
              <span>الموقع الرسمي</span>
            </button>
          )}

          <div className="h-6 w-px bg-slate-200 hidden sm:block shrink-0" />

          {/* 4. Close Shift (Z-Report) */}
          <button
            type="button"
            onClick={onOpenShiftClosing}
            className="hidden sm:flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-3.5 py-2 text-xs font-black text-white transition-all cursor-pointer shadow-xs"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{isEn ? 'Close Shift' : 'إغلاق الوردية'}</span>
          </button>

          {/* 5. Logout / Switch Account */}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="hidden sm:flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 border border-slate-200 px-2.5 py-2 text-xs font-bold text-slate-700 transition-all cursor-pointer"
              title={isEn ? "Logout / Switch Account" : "تسجيل الخروج أو تبديل الحساب"}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{isEn ? 'Logout' : 'خروج'}</span>
            </button>
          )}

          {/* Mobile Actions Menu Button */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className="sm:hidden flex items-center gap-1.5 rounded-xl bg-[#0F4C5C] hover:bg-[#0c3e4b] px-3 py-1.5 text-xs font-black text-white transition-all cursor-pointer shadow-xs"
            title={isEn ? "Quick Menu & Actions" : "القائمة السريعة والإجراءات"}
          >
            <Menu className="h-4 w-4" />
            <span>{isEn ? 'Menu' : 'القائمة'}</span>
          </button>
        </div>
      </div>

      {/* Mobile Drawer / Full Screen Sheet */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-[999] flex items-end sm:hidden bg-slate-950/70 backdrop-blur-xs"
          onClick={() => setIsMobileMenuOpen(false)}
          dir={isEn ? 'ltr' : 'rtl'}
        >
          <div
            className="w-full max-h-[88vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header of mobile sheet */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <AppLogo size="sm" theme="crimson" />
                <div className="min-w-0">
                  <div className="text-sm font-black text-slate-900 truncate">{cafeName || currentBrand.nameAr}</div>
                  <div className="text-[11px] font-bold text-slate-500">
                    {activeBranch.name} · {userRole === 'admin' ? 'مالك المنشأة' : userRole === 'manager' ? 'مدير الفرع' : 'الكاشير'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Quick Role & Mode Switcher on Mobile */}
            {userRole === 'admin' && dedicatedMode !== 'pos' && (
              <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1.5 rounded-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    if (onNavigateTab) onNavigateTab('pos');
                    else onRequestSwitchRole('cashier');
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-black transition ${
                    activeTab === 'pos'
                      ? 'bg-[#0F4C5C] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <ShoppingCart className="h-4 w-4" />
                  <span>{isEn ? 'Point of Sale' : 'نقطة البيع'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    if (onNavigateTab) onNavigateTab('dashboard');
                    else onRequestSwitchRole('admin');
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-black transition ${
                    activeTab !== 'pos'
                      ? 'bg-[#0F4C5C] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{isEn ? 'Owner Dashboard' : 'لوحة المالك'}</span>
                </button>
              </div>
            )}

            {/* Quick Actions List */}
            <div className="space-y-2">
              {/* Close Shift */}
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onOpenShiftClosing();
                }}
                className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs transition shadow-xs cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4" />
                  <span>{isEn ? 'Close Shift (Z-Report)' : 'إغلاق الوردية وتقفيل الحساب (Z-Report)'}</span>
                </div>
                <span>←</span>
              </button>

              {/* Break Lock */}
              {onTakeBreakLock && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onTakeBreakLock();
                  }}
                  className="w-full flex items-center gap-2.5 p-3 rounded-2xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 font-black text-xs transition cursor-pointer"
                >
                  <PauseCircle className="h-4 w-4 text-amber-700" />
                  <span>{isEn ? 'Temporary Break Screen Lock' : 'قفل الشاشة مؤقتاً للاستراحة'}</span>
                </button>
              )}

              {/* Cashier Sync Button */}
              {isCashier && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    if (onSyncNow) onSyncNow();
                  }}
                  className="w-full flex items-center gap-2.5 p-3 rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-900 font-black text-xs transition cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4 text-emerald-600" />
                  <span>{isEn ? 'Sync Data with Cloud / Server' : 'مزامنة البيانات مع السيرفر والإدارة'}</span>
                </button>
              )}

              {/* System Tools (Receipt, QR, Devices, License) */}
              {!isCashier && onOpenReceiptSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenReceiptSettings();
                  }}
                  className="w-full flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-xs border border-slate-200 transition cursor-pointer"
                >
                  <FileImage className="h-4 w-4 text-[#0F4C5C]" />
                  <span>{isEn ? 'Receipt & Logo Settings' : 'إعدادات الفاتورة والشعار والطباعة'}</span>
                </button>
              )}

              {onOpenQrMenuModal && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenQrMenuModal('qr_menu');
                  }}
                  className="w-full flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-xs border border-slate-200 transition cursor-pointer"
                >
                  <QrCode className="h-4 w-4 text-[#0F4C5C]" />
                  <span>{isEn ? 'QR Digital Menu' : 'المنيو الرقمي للزبائن (QR)'}</span>
                </button>
              )}

              {!isCashier && onOpenDevicesModal && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenDevicesModal();
                  }}
                  className="w-full flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-xs border border-slate-200 transition cursor-pointer"
                >
                  <Smartphone className="h-4 w-4 text-[#0F4C5C]" />
                  <span>{isEn ? 'Connected Devices' : 'إدارة الأجهزة المتصلة'}</span>
                </button>
              )}

              {!isCashier && onOpenCloudModal && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenCloudModal();
                  }}
                  className="w-full flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-xs border border-slate-200 transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Cloud className="h-4 w-4 text-sky-600" />
                    <span>{isEn ? 'Cloud Sync & Backup' : 'المزامنة السحابية والنسخ الاحتياطي'}</span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded font-black bg-slate-200 text-slate-700">
                    {isCloudConnected ? (isEn ? 'Connected' : 'متصل') : (isEn ? 'Local' : 'محلي')}
                  </span>
                </button>
              )}

              {onOpenLicenseModal && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenLicenseModal();
                  }}
                  className="w-full flex items-center justify-between p-3 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold text-xs border border-amber-200 transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Key className="h-4 w-4 text-amber-600" />
                    <span>{isEn ? 'License Status' : 'حالة الترخيص والتفعيل'}</span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded font-black bg-amber-200 text-amber-900">
                    {isLicenseActivated ? (isEn ? 'Active ✓' : 'مفعل ✓') : (isEn ? 'Preview' : 'معاينة')}
                  </span>
                </button>
              )}

              {onOpenLandingPage && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenLandingPage();
                  }}
                  className="w-full flex items-center justify-between p-3 rounded-2xl bg-cyan-50 hover:bg-cyan-100 text-cyan-950 font-bold text-xs border border-cyan-200 transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Globe className="h-4 w-4 text-cyan-600" />
                    <span>{isEn ? 'Official Website & Showcase' : 'الموقع الرسمي والكتالوج التعريفي'}</span>
                  </div>
                  <span className="text-[10px] text-cyan-700 font-bold">عرض ←</span>
                </button>
              )}

              {userRole === 'admin' && onOpenDeveloperApp && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenDeveloperApp();
                  }}
                  className="w-full flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-900 font-bold text-xs border border-slate-200 transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Terminal className="h-4 w-4 text-purple-600" />
                    <span>{isEn ? 'Developer Portal & Keygen' : 'صفحة المطور وتوليد التراخيص'}</span>
                  </div>
                  <span className="text-[10px] text-purple-700 font-bold">دخول ←</span>
                </button>
              )}

              {/* Logout Button */}
              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center justify-center gap-2 p-3 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-black text-xs border border-rose-200 transition cursor-pointer mt-2"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{isEn ? 'Logout / Switch Account' : 'تسجيل الخروج / تبديل الحساب'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
