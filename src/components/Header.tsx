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
  Menu,
  X,
  Terminal,
  UtensilsCrossed,
  Coffee,
  Cake,
  Wheat,
  ShoppingBag,
  Shirt,
  Dumbbell,
  Zap,
  BookOpen,
  Sparkles,
  Carrot,
  Scissors,
} from 'lucide-react';
import { formatHijriDate } from '../utils/taxAndEInvoicingEngine';
import { normalizeLang } from '../utils/i18n';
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

  // Activity-tailored smart notifications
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
      subtitle: 'وصلت للحد الأدنى للطلب وتحتاج توريداً سريعاً',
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

  const roleLabel =
    userRole === 'admin'
      ? isEn
        ? 'Owner'
        : 'مالك المنشأة'
      : userRole === 'manager'
      ? isEn
        ? 'Branch Manager'
        : 'مدير الفرع'
      : userRole === 'accountant'
      ? isEn
        ? 'Accountant'
        : 'محاسب مالي'
      : isEn
      ? 'Cashier'
      : 'الكاشير';

  const licenseLabel = !isLicenseActivated
    ? isEn
      ? 'Trial'
      : 'معاينة تجريبية'
    : isLicenseLifetime || licenseTrialDaysLeft === null
    ? isEn
      ? 'Lifetime License'
      : 'ترخيص دائم'
    : licenseTrialDaysLeft === 1
    ? 'متبقي يوم'
    : `متبقي ${licenseTrialDaysLeft} يوم`;

  const renderSectorIcon = () => {
    switch (businessType) {
      case 'restaurant_cafe':
      case 'both':
        return <UtensilsCrossed className="h-3.5 w-3.5 text-slate-500 shrink-0" />;
      case 'cafe_only':
        return <Coffee className="h-3.5 w-3.5 text-slate-500 shrink-0" />;
      case 'patisserie_sweets':
        return <Cake className="h-3.5 w-3.5 text-slate-500 shrink-0" />;
      case 'coffee_mill_only':
        return <Wheat className="h-3.5 w-3.5 text-slate-500 shrink-0" />;
      case 'supermarket':
        return <ShoppingBag className="h-3.5 w-3.5 text-slate-500 shrink-0" />;
      case 'retail_fashion':
        return <Shirt className="h-3.5 w-3.5 text-slate-500 shrink-0" />;
      case 'gym_fitness':
      case 'general_commercial':
        return <Dumbbell className="h-3.5 w-3.5 text-slate-500 shrink-0" />;
      case 'electrical_hardware':
        return <Zap className="h-3.5 w-3.5 text-slate-500 shrink-0" />;
      case 'bookstore_stationary':
        return <BookOpen className="h-3.5 w-3.5 text-slate-500 shrink-0" />;
      case 'perfumery':
        return <Sparkles className="h-3.5 w-3.5 text-slate-500 shrink-0" />;
      case 'produce_market':
        return <Carrot className="h-3.5 w-3.5 text-slate-500 shrink-0" />;
      case 'beauty_salon':
        return <Scissors className="h-3.5 w-3.5 text-slate-500 shrink-0" />;
      default:
        return <Store className="h-3.5 w-3.5 text-slate-500 shrink-0" />;
    }
  };

  return (
    <header className="relative z-20 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-14 max-w-[1680px] items-center justify-between gap-3 px-3 sm:px-5">
        {/* RIGHT: Clean Institutional Brand + Store Context (Zero Pill Clutter) */}
        <div className="flex items-center gap-3 min-w-0">
          <AppLogo size="sm" theme="crimson" />

          <div className="h-6 w-px bg-slate-200 hidden sm:block shrink-0" />

          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-sm sm:text-[15px] font-bold tracking-tight text-slate-900 truncate max-w-[140px] sm:max-w-[260px] lg:max-w-none">
                {cafeName || currentBrand.nameAr}
              </h1>

              {/* Quiet Inline Typographic Metadata */}
              <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-500 font-medium shrink-0">
                <span className="text-slate-300">·</span>
                <span className="inline-flex items-center gap-1 text-slate-600">
                  {renderSectorIcon()}
                  <span>{luxurySector.shortAr}</span>
                </span>
                <span className="text-slate-300">·</span>
                <span className="text-slate-700 font-semibold">{roleLabel}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 leading-tight">
              {!isCashier && branches.length > 1 ? (
                <div className="flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                  <select
                    aria-label={isEn ? 'Select branch' : 'اختيار الفرع'}
                    value={activeBranch.id}
                    onChange={(e) => {
                      const found = branches.find((b) => b.id === e.target.value);
                      if (found) onSelectBranch(found);
                    }}
                    className="bg-transparent border-none text-[11px] font-semibold text-slate-600 focus:outline-none cursor-pointer p-0"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id} className="text-slate-900">
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <span className="flex items-center gap-1 font-medium text-slate-500 truncate">
                  <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                  <span>{activeBranch.name}</span>
                  {isCashier && (
                    <>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-700 font-semibold">{cashierName}</span>
                    </>
                  )}
                </span>
              )}

              {userRole === 'admin' && (
                <button
                  type="button"
                  onClick={() => onOpenLicenseModal && onOpenLicenseModal()}
                  className="hidden lg:inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-emerald-700 transition cursor-pointer whitespace-nowrap shrink-0"
                  title={
                    isLicenseActivated
                      ? isLicenseLifetime
                        ? 'الترخيص مفعل مدى الحياة'
                        : `الترخيص مفعل حتى ${licenseExpiresAt || ''}`
                      : 'اضغط لإدخال كود التفعيل'
                  }
                >
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <Key
                    className={`h-3 w-3 shrink-0 ${
                      isLicenseActivated ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  />
                  <span className="font-mono tabular-nums">{licenseLabel}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* LEFT: Streamlined Institutional Operational Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quiet Gregorian & Hijri Date */}
          <div className="hidden 2xl:flex items-center gap-1.5 px-2 text-[11px] font-medium text-slate-500">
            <span>{gregorianStr}</span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-700 font-semibold">{hijriStr}</span>
          </div>

          {/* Segmented POS / Management Switcher */}
          {userRole === 'admin' && dedicatedMode !== 'pos' && (
            <div className="flex items-center rounded-lg bg-slate-100 border border-slate-200/80 p-0.5">
              <button
                type="button"
                onClick={() => {
                  if (onNavigateTab) {
                    onNavigateTab('pos');
                  } else {
                    onRequestSwitchRole('cashier');
                  }
                }}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'pos'
                    ? 'font-bold bg-white text-slate-900 shadow-xs border border-slate-200/70'
                    : 'font-medium text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShoppingCart className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span className="hidden md:inline">{isEn ? 'POS' : 'نقطة البيع'}</span>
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
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab !== 'pos'
                    ? 'font-bold bg-white text-slate-900 shadow-xs border border-slate-200/70'
                    : 'font-medium text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-slate-700 shrink-0" />
                <span className="hidden sm:inline">{isEn ? 'Console' : 'الإدارة'}</span>
              </button>
            </div>
          )}

          {/* Language Quick Toggle */}
          {onChangeDialect && (
            <button
              type="button"
              onClick={() => onChangeDialect(isEn ? 'egyptian' : 'en')}
              aria-label={isEn ? 'Switch interface language' : 'تبديل لغة الواجهة'}
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-[11px] font-mono font-bold text-slate-700 transition cursor-pointer whitespace-nowrap shrink-0"
              title="تبديل لغة الواجهة (AR / EN)"
            >
              <Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>{isEn ? 'EN' : 'AR'}</span>
            </button>
          )}

          {/* Cashier Sync Status */}
          {isCashier && (
            <button
              type="button"
              onClick={onSyncNow}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                !isOnline
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
              }`}
              title={isEn ? 'Sync data with management' : 'مزامنة البيانات مع الإدارة'}
            >
              {!isOnline ? (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                  <span className="font-mono tabular-nums">
                    {isEn ? `Offline (${offlineQueueCount})` : `أوفلاين (${offlineQueueCount})`}
                  </span>
                </>
              ) : (
                <>
                  <RefreshCw
                    className={`h-3.5 w-3.5 text-emerald-600 shrink-0 ${
                      isSyncingCloud ? 'animate-spin' : ''
                    }`}
                  />
                  <span className="hidden md:inline">{isEn ? 'Sync' : 'مزامنة'}</span>
                </>
              )}
            </button>
          )}

          {/* Notifications Center Trigger */}
          <div className="relative" ref={notifMenuRef}>
            <button
              type="button"
              aria-label={isEn ? 'Notification Center' : 'مركز التنبيهات والإشعارات'}
              onClick={() => {
                setIsNotifOpen((prev) => !prev);
                setIsToolsMenuOpen(false);
              }}
              className={`relative flex items-center justify-center h-8 w-8 rounded-lg border transition-all cursor-pointer ${
                isNotifOpen
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
              }`}
              title={isEn ? 'Notification Center' : 'مركز التنبيهات والإشعارات'}
            >
              <Bell className="h-4 w-4" />
              {totalNotifCount > 0 && (
                <span className="absolute -top-1 -left-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-mono font-bold text-white tabular-nums">
                  {totalNotifCount}
                </span>
              )}
            </button>

            {isNotifOpen && (
              <div
                className="fixed inset-0 z-[999] flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
                onClick={() => setIsNotifOpen(false)}
                dir="rtl"
              >
                <div
                  className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-3.5 text-right"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div className="flex items-center gap-2.5 text-sm font-bold text-slate-900">
                      <div className="h-8 w-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                        <Bell className="h-4 w-4" />
                      </div>
                      <div>
                        <div>مركز التنبيهات التشغيلية</div>
                        <div className="text-[11px] font-medium text-slate-500">
                          {currentActivity.shortTitleAr}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={isEn ? 'Close notifications' : 'إغلاق مركز التنبيهات'}
                      onClick={() => setIsNotifOpen(false)}
                      className="h-8 w-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition cursor-pointer shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {notifications.length === 0 ? (
                    <div className="py-8 text-center space-y-1.5">
                      <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
                      <div className="text-sm font-bold text-slate-800">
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
                          className="w-full flex items-start justify-between gap-3 rounded-lg border border-slate-200 hover:border-slate-300 bg-slate-50/70 hover:bg-white p-3 text-right transition cursor-pointer"
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <span
                              className={`mt-0.5 h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                                item.tone === 'rose'
                                  ? 'bg-rose-50 text-rose-600 border border-rose-200'
                                  : item.tone === 'amber'
                                  ? 'bg-amber-50 text-amber-600 border border-amber-200'
                                  : item.tone === 'purple'
                                  ? 'bg-slate-100 text-slate-700 border border-slate-200'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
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
                              <div className="text-xs font-bold text-slate-900 leading-snug break-words">
                                {item.title}
                              </div>
                              <div className="text-[11px] font-medium text-slate-500 leading-relaxed break-words">
                                {item.subtitle}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono text-[11px] font-bold text-slate-700 shrink-0 tabular-nums">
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

          {/* Break Lock (Cashier) OR System Tools (Admin/Manager) */}
          {isCashier ? (
            onTakeBreakLock && (
              <button
                type="button"
                onClick={onTakeBreakLock}
                className="hidden sm:flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-amber-50 hover:border-amber-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-all cursor-pointer whitespace-nowrap shrink-0"
                title={isEn ? 'Temporary break screen lock' : 'قفل الشاشة مؤقتاً للاستراحة'}
              >
                <PauseCircle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                <span>{isEn ? 'Break' : 'استراحة'}</span>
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
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isToolsMenuOpen
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 opacity-80 shrink-0" />
                <span>{isEn ? 'Tools' : 'أدوات النظام'}</span>
                <ChevronDown className="h-3 w-3 opacity-60 shrink-0" />
              </button>

              {isToolsMenuOpen && (
                <div
                  className="fixed inset-0 z-[999] flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
                  onClick={() => setIsToolsMenuOpen(false)}
                  dir="rtl"
                >
                  <div
                    className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-4 shadow-2xl space-y-1.5 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between px-2 pb-2.5 text-xs font-bold text-slate-900 border-b border-slate-200 mb-1">
                      <span>أدوات وخدمات النظام السريعة</span>
                      <button
                        type="button"
                        aria-label={isEn ? 'Close tools menu' : 'إغلاق قائمة الأدوات'}
                        onClick={() => setIsToolsMenuOpen(false)}
                        className="h-7 w-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition cursor-pointer shrink-0"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {onTakeBreakLock && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsToolsMenuOpen(false);
                          onTakeBreakLock();
                        }}
                        className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-amber-800 bg-amber-50/70 hover:bg-amber-100/80 transition cursor-pointer"
                      >
                        <PauseCircle className="h-4 w-4 text-amber-600 shrink-0" />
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
                        className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
                      >
                        <QrCode className="h-4 w-4 text-slate-600 shrink-0" />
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
                        className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
                      >
                        <FileImage className="h-4 w-4 text-slate-600 shrink-0" />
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
                        className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
                      >
                        <Smartphone className="h-4 w-4 text-slate-600 shrink-0" />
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
                        className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <Cloud className="h-4 w-4 text-sky-600 shrink-0" />
                          <span>المزامنة السحابية والنسخ الاحتياطي</span>
                        </div>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            isCloudConnected ? 'text-emerald-700' : 'text-slate-500'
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
                        className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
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
                        className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <Key className="h-4 w-4 text-amber-600 shrink-0" />
                          <span>حالة الترخيص والتفعيل</span>
                        </div>
                        <span
                          className={`text-[11px] font-mono font-bold tabular-nums shrink-0 ${
                            isLicenseActivated ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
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
                        className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition border-t border-slate-100 mt-1 pt-2.5 cursor-pointer"
                      >
                        <Globe className="h-4 w-4 text-slate-600 shrink-0" />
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
                        className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 transition mt-1 cursor-pointer"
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

          {/* Close Shift (Z-Report) */}
          <button
            type="button"
            onClick={onOpenShiftClosing}
            className="hidden sm:flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-600 hover:text-white hover:border-rose-600 px-3 py-1.5 text-xs font-bold text-rose-700 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>{isEn ? 'Close Shift' : 'إغلاق الوردية'}</span>
          </button>

          {/* Logout / Switch Account */}
          {onLogout && (
            <button
              type="button"
              aria-label={isEn ? 'Logout or switch account' : 'تسجيل الخروج أو تبديل الحساب'}
              onClick={onLogout}
              className="hidden sm:flex items-center justify-center h-8 w-8 rounded-lg bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 border border-slate-200 text-slate-600 transition-all cursor-pointer shrink-0"
              title={isEn ? 'Logout / Switch Account' : 'تسجيل الخروج أو تبديل الحساب'}
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            aria-label={isEn ? 'Open navigation menu' : 'فتح القائمة والإجراءات'}
            onClick={() => setIsMobileMenuOpen(true)}
            className="sm:hidden flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap shrink-0"
            title={isEn ? 'Menu & Actions' : 'القائمة والإجراءات'}
          >
            <Menu className="h-4 w-4 shrink-0" />
            <span>{isEn ? 'Menu' : 'القائمة'}</span>
          </button>
        </div>
      </div>

      {/* Mobile Bottom Sheet Menu */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-[999] flex items-end sm:hidden bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setIsMobileMenuOpen(false)}
          dir={isEn ? 'ltr' : 'rtl'}
        >
          <div
            className="w-full max-h-[88vh] overflow-y-auto rounded-t-xl bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <AppLogo size="sm" theme="crimson" />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {cafeName || currentBrand.nameAr}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">
                    {activeBranch.name} · {roleLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label={isEn ? 'Close menu' : 'إغلاق القائمة'}
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {userRole === 'admin' && dedicatedMode !== 'pos' && (
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    if (onNavigateTab) onNavigateTab('pos');
                    else onRequestSwitchRole('cashier');
                  }}
                  className={`flex items-center justify-center gap-2 py-2 rounded-md text-xs font-bold transition whitespace-nowrap shrink-0 ${
                    activeTab === 'pos'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <ShoppingCart className="h-4 w-4 shrink-0" />
                  <span>{isEn ? 'Point of Sale' : 'نقطة البيع'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    if (onNavigateTab) onNavigateTab('dashboard');
                    else onRequestSwitchRole('admin');
                  }}
                  className={`flex items-center justify-center gap-2 py-2 rounded-md text-xs font-bold transition whitespace-nowrap shrink-0 ${
                    activeTab !== 'pos'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>{isEn ? 'Owner Dashboard' : 'لوحة الإدارة'}</span>
                </button>
              </div>
            )}

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onOpenShiftClosing();
                }}
                className="w-full flex items-center justify-between p-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>
                    {isEn ? 'Close Shift (Z-Report)' : 'إغلاق الوردية وتقفيل الحساب (Z-Report)'}
                  </span>
                </div>
              </button>

              {onTakeBreakLock && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onTakeBreakLock();
                  }}
                  className="w-full flex items-center gap-2.5 p-3 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-xs transition cursor-pointer"
                >
                  <PauseCircle className="h-4 w-4 text-amber-700 shrink-0" />
                  <span>{isEn ? 'Temporary Break Screen Lock' : 'قفل الشاشة مؤقتاً للاستراحة'}</span>
                </button>
              )}

              {isCashier && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    if (onSyncNow) onSyncNow();
                  }}
                  className="w-full flex items-center gap-2.5 p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 font-bold text-xs transition cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>
                    {isEn ? 'Sync Data with Cloud / Server' : 'مزامنة البيانات مع السيرفر والإدارة'}
                  </span>
                </button>
              )}

              {!isCashier && onOpenReceiptSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenReceiptSettings();
                  }}
                  className="w-full flex items-center gap-2.5 p-3 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-xs border border-slate-200 transition cursor-pointer"
                >
                  <FileImage className="h-4 w-4 text-slate-600 shrink-0" />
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
                  className="w-full flex items-center gap-2.5 p-3 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-xs border border-slate-200 transition cursor-pointer"
                >
                  <QrCode className="h-4 w-4 text-slate-600 shrink-0" />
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
                  className="w-full flex items-center gap-2.5 p-3 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-xs border border-slate-200 transition cursor-pointer"
                >
                  <Smartphone className="h-4 w-4 text-slate-600 shrink-0" />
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
                  className="w-full flex items-center justify-between p-3 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-xs border border-slate-200 transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Cloud className="h-4 w-4 text-sky-600 shrink-0" />
                    <span>{isEn ? 'Cloud Sync & Backup' : 'المزامنة السحابية والنسخ الاحتياطي'}</span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold shrink-0 ${
                      isCloudConnected ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {isCloudConnected ? (isEn ? 'Connected' : 'متصل') : isEn ? 'Local' : 'محلي'}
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
                  className="w-full flex items-center justify-between p-3 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-xs border border-slate-200 transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Key className="h-4 w-4 text-amber-600 shrink-0" />
                    <span>{isEn ? 'License Status' : 'حالة الترخيص والتفعيل'}</span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold shrink-0 ${
                      isLicenseActivated ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {isLicenseActivated ? (isEn ? 'Active' : 'مفعل') : isEn ? 'Preview' : 'معاينة'}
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
                  className="w-full flex items-center justify-between p-3 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-xs border border-slate-200 transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Globe className="h-4 w-4 text-slate-600 shrink-0" />
                    <span>
                      {isEn ? 'Official Website & Showcase' : 'الموقع الرسمي والكتالوج التعريفي'}
                    </span>
                  </div>
                </button>
              )}

              {userRole === 'admin' && onOpenDeveloperApp && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenDeveloperApp();
                  }}
                  className="w-full flex items-center justify-between p-3 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-xs border border-slate-200 transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Terminal className="h-4 w-4 text-emerald-700 shrink-0" />
                    <span>
                      {isEn ? 'Developer Portal & Keygen' : 'صفحة المطور وتوليد التراخيص'}
                    </span>
                  </div>
                </button>
              )}

              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center justify-center gap-2 p-3 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs border border-rose-200 transition cursor-pointer mt-2"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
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
