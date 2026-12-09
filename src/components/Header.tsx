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
  UtensilsCrossed,
  Coffee,
  Cake,
  Wheat,
  ShoppingBag,
  Shirt,
  Dumbbell,
  Zap,
  BookOpen,
  Droplets,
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
import { isDemoTransactionsClearedFor } from '../services/resetService';
import { readSectorScopedHubState } from '../utils/sectorHubSync';
import { ThemeModeToggle, UiColorMode } from './ui/SaasPrimitives';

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
  lowStockCount?: number;
  activeKdsCount?: number;
  occupiedTablesCount?: number;
  activeDeliveriesCount?: number;
  creditCustomersDueCount?: number;
  suppliersDueCount?: number;
  activeTab?: ActiveTab;
  onNavigateTab?: (tab: ActiveTab) => void;
  colorMode?: UiColorMode;
  onToggleColorMode?: () => void;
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
  lowStockCount = 0,
  activeKdsCount = 0,
  occupiedTablesCount = 0,
  activeDeliveriesCount = 0,
  creditCustomersDueCount = 0,
  suppliersDueCount = 0,
  activeTab,
  onNavigateTab,
  colorMode = 'light',
  onToggleColorMode,
}) => {
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [, setHubSyncRevision] = useState(0);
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
    const handleHubChanged = () => setHubSyncRevision((prev) => prev + 1);
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('hesba-hubs-updated', handleHubChanged);
    window.addEventListener('hesba-hub-local-mutated', handleHubChanged);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('hesba-hubs-updated', handleHubChanged);
      window.removeEventListener('hesba-hub-local-mutated', handleHubChanged);
    };
  }, []);

  const isCashier = userRole === 'cashier';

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
      businessType === 'patisserie_sweets' ||
      businessType === 'coffee_mill_only' ||
      businessType === 'both') &&
    activeKdsCount > 0
  ) {
    notifications.push({
      id: 'kds-active',
      title:
        businessType === 'coffee_mill_only'
          ? `طلبات قيد التجهيز بالفرن والبيكري (${activeKdsCount})`
          : businessType === 'patisserie_sweets'
          ? `طلبات قيد التجهيز بالمعمل (${activeKdsCount})`
          : `طلبات قيد التحضير بالمطبخ/البار (${activeKdsCount})`,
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
    let gymRenewalsCount = 0;
    let resolvedAlertDays = 3;
    try {
      const savedDaysRaw = readSectorScopedHubState<number | string | null>(
        'hisba_gym_alert_days_v1',
        'gym_fitness',
        null
      );
      const parsedDays =
        typeof savedDaysRaw === 'number'
          ? savedDaysRaw
          : parseInt(String(savedDaysRaw ?? ''), 10);
      if (Number.isFinite(parsedDays) && parsedDays > 0) {
        resolvedAlertDays = parsedDays;
      }

      const parsedMembers = readSectorScopedHubState<
        Array<{ endDate?: string; isFrozen?: boolean }> | null
      >('hisba_gym_members_v1', 'gym_fitness', null);
      if (Array.isArray(parsedMembers)) {
        const nowMs = Date.now();
        gymRenewalsCount = parsedMembers.filter((m) => {
          if (!m?.endDate || m.isFrozen) return false;
          const endStr = m.endDate.includes('T') ? m.endDate : `${m.endDate}T23:59:59`;
          const endMs = new Date(endStr).getTime();
          if (!Number.isFinite(endMs)) return false;
          const diffDays = Math.ceil((endMs - nowMs) / 86400000);
          return diffDays <= resolvedAlertDays;
        }).length;
      } else if (!isDemoTransactionsClearedFor('gym_fitness')) {
        gymRenewalsCount = 3;
      }
    } catch (_e) {}

    if (gymRenewalsCount > 0) {
      notifications.push({
        id: 'gym-renewals',
        title: `تنبيهات تجديد اشتراكات الأعضاء (${gymRenewalsCount} عضو)`,
        subtitle: `اشتراكات منتهية أو تنتهي خلال ${resolvedAlertDays} ${
          resolvedAlertDays === 1 ? 'يوم' : 'أيام'
        } — أرسل تذكير واتساب`,
        badge: `${gymRenewalsCount}`,
        tone: 'amber',
        targetTab: 'pos',
      });
    }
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
        return <UtensilsCrossed className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />;
      case 'cafe_only':
        return <Coffee className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />;
      case 'patisserie_sweets':
        return <Cake className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />;
      case 'coffee_mill_only':
        return <Wheat className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />;
      case 'supermarket':
        return <ShoppingBag className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />;
      case 'retail_fashion':
        return <Shirt className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />;
      case 'gym_fitness':
        return <Dumbbell className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />;
      case 'general_commercial':
        return <Store className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />;
      case 'electrical_hardware':
        return <Zap className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />;
      case 'bookstore_stationary':
        return <BookOpen className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />;
      case 'perfumery':
        return <Droplets className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />;
      case 'produce_market':
        return <Carrot className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />;
      case 'beauty_salon':
        return <Scissors className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />;
      default:
        return <Store className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />;
    }
  };

  return (
    <header className="relative z-20 border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)]/95 backdrop-blur-md">
      <div className="mx-auto flex h-[52px] sm:h-[60px] max-w-[1680px] items-center justify-between gap-3 sm:gap-4 px-3 sm:px-5">
        {/* RIGHT: Clean M3 Brand + Store Context */}
        <div className="flex items-center gap-3 min-w-0">
          <AppLogo size="sm" theme="obsidian" />

          <div className="h-5 w-px bg-[var(--md-sys-color-outline-variant)] hidden sm:block shrink-0" />

          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-sm sm:text-[15px] font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] truncate max-w-[140px] sm:max-w-[260px] lg:max-w-none">
                {cafeName || currentBrand.nameAr}
              </h1>

              <div className="hidden md:flex items-center gap-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium shrink-0">
                <span className="opacity-40">·</span>
                <span className="inline-flex items-center gap-1">
                  {renderSectorIcon()}
                  <span>{luxurySector.shortAr}</span>
                </span>
                <span className="opacity-40">·</span>
                <span className="text-[var(--md-sys-color-on-surface)] font-bold">{roleLabel}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[var(--md-sys-color-on-surface-variant)] leading-tight">
              {!isCashier && branches.length > 1 ? (
                <div className="flex items-center gap-1">
                  <MapPin className="h-3 w-3 opacity-70 shrink-0" />
                  <select
                    aria-label={isEn ? 'Select branch' : 'اختيار الفرع'}
                    value={activeBranch.id}
                    onChange={(e) => {
                      const found = branches.find((b) => b.id === e.target.value);
                      if (found) onSelectBranch(found);
                    }}
                    className="!bg-transparent !border-none text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] focus:outline-none cursor-pointer p-0"
                  >
                    {branches.map((b) => (
                      <option
                        key={b.id}
                        value={b.id}
                        className="bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)]"
                      >
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <span className="flex items-center gap-1 font-medium truncate">
                  <MapPin className="h-3 w-3 opacity-70 shrink-0" />
                  <span>{activeBranch.name}</span>
                  {isCashier && (
                    <>
                      <span className="opacity-40">·</span>
                      <span className="text-[var(--md-sys-color-on-surface)] font-semibold">
                        {cashierName}
                      </span>
                    </>
                  )}
                </span>
              )}

              {userRole === 'admin' && (
                <button
                  type="button"
                  onClick={() => onOpenLicenseModal && onOpenLicenseModal()}
                  className="hidden lg:inline-flex items-center gap-1 text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] transition cursor-pointer whitespace-nowrap shrink-0"
                  title={
                    isLicenseActivated
                      ? isLicenseLifetime
                        ? 'الترخيص مفعل مدى الحياة'
                        : `الترخيص مفعل حتى ${licenseExpiresAt || ''}`
                      : 'اضغط لإدخال كود التفعيل'
                  }
                >
                  <span className="opacity-40" aria-hidden="true">·</span>
                  <Key
                    className={`h-3 w-3 shrink-0 ${
                      isLicenseActivated ? 'text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]' : 'text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]'
                    }`}
                  />
                  <span className="font-mono tabular-nums">{licenseLabel}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* LEFT: Streamlined M3 Operational Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quiet Gregorian & Hijri Date */}
          <div className="hidden 2xl:flex items-center gap-1.5 px-2 text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
            <span>{gregorianStr}</span>
            <span className="opacity-40">·</span>
            <span className="text-[var(--md-sys-color-on-surface)] font-semibold">{hijriStr}</span>
          </div>

          {/* M3 Segmented POS / Management Switcher */}
          {userRole === 'admin' && dedicatedMode !== 'pos' && dedicatedMode !== 'kds' && (
            <div className="md3-segmented">
              <button
                type="button"
                onClick={() => {
                  if (onNavigateTab) {
                    onNavigateTab('pos');
                  } else {
                    onRequestSwitchRole('cashier');
                  }
                }}
                className={activeTab === 'pos' ? 'is-active' : ''}
              >
                <ShoppingCart
                  className={`h-3.5 w-3.5 shrink-0 ${
                    activeTab === 'pos' ? 'text-[var(--md-sys-color-primary)]' : ''
                  }`}
                />
                <span className="hidden md:inline">{isEn ? 'POS (Touch)' : 'نقطة البيع'}</span>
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
                className={activeTab !== 'pos' ? 'is-active' : ''}
              >
                <ShieldCheck
                  className={`h-3.5 w-3.5 shrink-0 ${
                    activeTab !== 'pos' ? 'text-[var(--md-sys-color-primary)]' : ''
                  }`}
                />
                <span className="hidden sm:inline">{isEn ? 'Management' : 'الإدارة'}</span>
              </button>
            </div>
          )}

          {/* Light / Dark Theme Switch */}
          {onToggleColorMode && (
            <ThemeModeToggle
              colorMode={colorMode}
              onToggle={onToggleColorMode}
              isEn={isEn}
              compact
              className="hidden sm:inline-flex"
            />
          )}

          {/* Language Quick Toggle */}
          {onChangeDialect && (
            <button
              type="button"
              onClick={() => onChangeDialect(isEn ? 'egyptian' : 'en')}
              aria-label={isEn ? 'Switch interface language' : 'تبديل لغة الواجهة'}
              className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] h-9 px-3 text-[11px] font-mono font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer whitespace-nowrap shrink-0"
              title="تبديل لغة الواجهة (AR / EN)"
            >
              <Globe className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
              <span>{isEn ? 'EN' : 'AR'}</span>
            </button>
          )}

          {/* Cashier Sync Status */}
          {isCashier && (
            <button
              type="button"
              onClick={onSyncNow}
              className={`flex items-center gap-1.5 rounded-full border h-9 px-3 text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                !isOnline
                  ? 'bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/50 border-[var(--md-sys-color-on-tertiary-container)] dark:border-[var(--md-sys-color-on-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]'
                  : 'bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
              }`}
              title={isEn ? 'Sync data with management' : 'مزامنة البيانات مع الإدارة'}
            >
              {!isOnline ? (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-[var(--md-sys-color-on-tertiary-container)] shrink-0" />
                  <span className="font-mono tabular-nums">
                    {isEn ? `Offline (${offlineQueueCount})` : `أوفلاين (${offlineQueueCount})`}
                  </span>
                </>
              ) : (
                <>
                  <RefreshCw
                    className={`h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0 ${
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
              className={`relative flex items-center justify-center h-9 w-9 rounded-full border transition-all cursor-pointer ${
                isNotifOpen
                  ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-[var(--md-sys-color-primary)]'
                  : 'bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
              }`}
              title={isEn ? 'Notification Center' : 'مركز التنبيهات والإشعارات'}
            >
              <Bell className="h-4 w-4" />
              {totalNotifCount > 0 && (
                <span className="absolute -top-0.5 -left-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--md-sys-color-error)] px-1 text-[9px] font-mono font-bold text-white tabular-nums">
                  {totalNotifCount}
                </span>
              )}
            </button>

            {isNotifOpen && (
              <div
                className="fixed inset-0 z-[999] flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-0 sm:p-4"
                onClick={() => setIsNotifOpen(false)}
                dir="rtl"
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="مركز التنبيهات التشغيلية"
                  className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-2xl overflow-hidden text-right"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-5 py-4">
                    <div className="flex items-center gap-2.5 text-sm font-extrabold">
                      <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                        <Bell className="h-4 w-4" />
                      </div>
                      <div>
                        <div>مركز التنبيهات التشغيلية</div>
                        <div className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                          {currentActivity.shortTitleAr}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={isEn ? 'Close notifications' : 'إغلاق مركز التنبيهات'}
                      onClick={() => setIsNotifOpen(false)}
                      className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] flex items-center justify-center text-[var(--md-sys-color-on-surface)] transition cursor-pointer shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="p-4">
                    {notifications.length === 0 ? (
                      <div className="py-8 text-center space-y-1.5">
                        <CheckCircle2 className="h-8 w-8 text-[var(--md-sys-color-primary)] mx-auto" />
                        <div className="text-sm font-bold">
                          جميع مؤشرات التشغيل ممتازة
                        </div>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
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
                            className="w-full flex items-start justify-between gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] p-3 text-right transition cursor-pointer"
                          >
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                              <span
                                className={`mt-0.5 h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                                  item.tone === 'rose'
                                    ? 'bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/60 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]'
                                    : item.tone === 'amber'
                                    ? 'bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/60 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]'
                                    : item.tone === 'purple'
                                    ? 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)]'
                                    : 'bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/60 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]'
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
                                <div className="text-xs font-bold leading-snug break-words">
                                  {item.title}
                                </div>
                                <div className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] leading-relaxed break-words">
                                  {item.subtitle}
                                </div>
                              </div>
                            </div>
                            <span className="font-mono text-[11px] font-bold text-[var(--md-sys-color-primary)] shrink-0 tabular-nums">
                              {item.badge}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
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
                className="hidden sm:flex items-center gap-1.5 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-tertiary-container)] dark:hover:bg-[var(--md-sys-color-tertiary-container)]/40 px-3 h-9 text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-all cursor-pointer whitespace-nowrap shrink-0"
                title={isEn ? 'Temporary break screen lock' : 'قفل الشاشة مؤقتاً للاستراحة'}
              >
                <PauseCircle className="h-3.5 w-3.5 text-[var(--md-sys-color-on-tertiary-container)] shrink-0" />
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
                className={`flex items-center gap-1.5 rounded-full border px-3.5 h-9 text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isToolsMenuOpen
                    ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-[var(--md-sys-color-primary)]'
                    : 'bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 opacity-80 shrink-0" />
                <span>{isEn ? 'Tools' : 'أدوات النظام'}</span>
                <ChevronDown className="h-3 w-3 opacity-60 shrink-0" />
              </button>

              {isToolsMenuOpen && (
                <div
                  className="fixed inset-0 z-[999] flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-0 sm:p-4"
                  onClick={() => setIsToolsMenuOpen(false)}
                  dir="rtl"
                >
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="أدوات وخدمات النظام السريعة"
                    className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] overflow-hidden shadow-2xl text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between px-5 py-4 bg-[var(--md-sys-color-surface-container-low)] text-xs font-extrabold border-b border-[var(--md-sys-color-outline-variant)]">
                      <span>أدوات وخدمات النظام السريعة</span>
                      <button
                        type="button"
                        aria-label={isEn ? 'Close tools menu' : 'إغلاق قائمة الأدوات'}
                        onClick={() => setIsToolsMenuOpen(false)}
                        className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] flex items-center justify-center text-[var(--md-sys-color-on-surface)] transition cursor-pointer shrink-0"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="p-3 space-y-1.5">
                      {onTakeBreakLock && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsToolsMenuOpen(false);
                            onTakeBreakLock();
                          }}
                          className="w-full flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] bg-[var(--md-sys-color-tertiary-container)]/80 dark:bg-[var(--md-sys-color-tertiary-container)]/40 hover:bg-[var(--md-sys-color-tertiary-container)] dark:hover:bg-[var(--md-sys-color-tertiary-container)]/60 transition cursor-pointer"
                        >
                          <PauseCircle className="h-4 w-4 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] shrink-0" />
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
                          className="w-full flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold hover:bg-[var(--md-sys-color-surface-container-low)] transition cursor-pointer"
                        >
                          <QrCode className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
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
                          className="w-full flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold hover:bg-[var(--md-sys-color-surface-container-low)] transition cursor-pointer"
                        >
                          <FileImage className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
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
                          className="w-full flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold hover:bg-[var(--md-sys-color-surface-container-low)] transition cursor-pointer"
                        >
                          <Smartphone className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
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
                          className="w-full flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-semibold hover:bg-[var(--md-sys-color-surface-container-low)] transition cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5">
                            <Cloud className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] dark:text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                            <span>المزامنة السحابية والنسخ الاحتياطي</span>
                          </div>
                          <span
                            className={`text-[11px] font-semibold shrink-0 ${
                              isCloudConnected
                                ? 'text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]'
                                : 'text-[var(--md-sys-color-on-surface-variant)]'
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
                          className="w-full flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold hover:bg-[var(--md-sys-color-surface-container-low)] transition cursor-pointer"
                        >
                          <MessageCircle className="h-4 w-4 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] shrink-0" />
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
                          className="w-full flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-semibold hover:bg-[var(--md-sys-color-surface-container-low)] transition cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5">
                            <Key className="h-4 w-4 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] shrink-0" />
                            <span>حالة الترخيص والتفعيل</span>
                          </div>
                          <span
                            className={`text-[11px] font-mono font-bold tabular-nums shrink-0 ${
                              isLicenseActivated
                                ? 'text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]'
                                : 'text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]'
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
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Close Shift */}
          <button
            type="button"
            onClick={onOpenShiftClosing}
            className="hidden sm:flex items-center gap-1.5 rounded-full border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)] bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/40 hover:bg-[var(--md-sys-color-error)] hover:text-white hover:border-[var(--md-sys-color-error)] px-3.5 h-9 text-xs font-bold text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] transition-all cursor-pointer whitespace-nowrap shrink-0"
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
              className="hidden sm:flex items-center justify-center h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error-container)]/40 hover:text-[var(--md-sys-color-error)] dark:hover:text-[var(--md-sys-color-error)] hover:border-[var(--md-sys-color-error)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] transition-all cursor-pointer shrink-0"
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
            className="sm:hidden flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 px-3.5 h-9 text-xs font-bold text-[var(--md-sys-color-on-primary)] transition-all cursor-pointer whitespace-nowrap shrink-0"
            title={isEn ? 'Menu & Actions' : 'القائمة والإجراءات'}
          >
            <Menu className="h-4 w-4 shrink-0" />
            <span>{isEn ? 'Menu' : 'القائمة'}</span>
          </button>
        </div>
      </div>

      {/* Mobile M3 Bottom Sheet Menu */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-[999] flex items-end sm:hidden bg-slate-950/55 backdrop-blur-[2px]"
          onClick={() => setIsMobileMenuOpen(false)}
          dir={isEn ? 'ltr' : 'rtl'}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isEn ? 'Navigation and quick actions menu' : 'القائمة والإجراءات السريعة'}
            className="w-full max-h-[88vh] overflow-y-auto rounded-t-3xl bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] p-5 shadow-2xl space-y-4 border-t border-[var(--md-sys-color-outline-variant)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-[var(--md-sys-color-outline-variant)] rounded-full mx-auto -mt-1 mb-1" />
            <div className="flex items-center justify-between border-b border-[var(--md-sys-color-outline-variant)] pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <AppLogo size="sm" theme="obsidian" />
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">
                    {cafeName || currentBrand.nameAr}
                  </div>
                  <div className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                    {activeBranch.name} · {roleLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label={isEn ? 'Close menu' : 'إغلاق القائمة'}
                onClick={() => setIsMobileMenuOpen(false)}
                className="h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Mobile Theme & Language Quick Row */}
            <div className="flex items-center gap-2">
              {onToggleColorMode && (
                <ThemeModeToggle
                  colorMode={colorMode}
                  onToggle={onToggleColorMode}
                  isEn={isEn}
                  className="flex-1 h-10"
                />
              )}
              {onChangeDialect && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeDialect(isEn ? 'egyptian' : 'en');
                    setIsMobileMenuOpen(false);
                  }}
                  className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-bold cursor-pointer"
                >
                  <Globe className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
                  <span>{isEn ? 'العربية' : 'English'}</span>
                </button>
              )}
            </div>

            {userRole === 'admin' && dedicatedMode !== 'pos' && dedicatedMode !== 'kds' && (
              <div className="grid grid-cols-2 gap-1.5 bg-[var(--md-sys-color-surface-container)] p-1 rounded-full border border-[var(--md-sys-color-outline-variant)]">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    if (onNavigateTab) onNavigateTab('pos');
                    else onRequestSwitchRole('cashier');
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-full text-xs font-bold transition whitespace-nowrap shrink-0 ${
                    activeTab === 'pos'
                      ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)]'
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
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-full text-xs font-bold transition whitespace-nowrap shrink-0 ${
                    activeTab !== 'pos'
                      ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)]'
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
                className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error)] text-white font-bold text-xs transition cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>{isEn ? 'Close Shift' : 'إغلاق الوردية وجرد الدرج'}</span>
                </div>
              </button>

              {onTakeBreakLock && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onTakeBreakLock();
                  }}
                  className="w-full flex items-center gap-2.5 p-3 rounded-2xl bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/40 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] font-semibold text-xs border border-[var(--md-sys-color-on-tertiary-container)] dark:border-[var(--md-sys-color-on-tertiary-container)]/60 transition cursor-pointer"
                >
                  <PauseCircle className="h-4 w-4 shrink-0" />
                  <span>{isEn ? 'Temporary Screen Lock' : 'قفل الشاشة مؤقتاً (استراحة)'}</span>
                </button>
              )}

              {onOpenQrMenuModal && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenQrMenuModal('qr_menu');
                  }}
                  className="w-full flex items-center gap-2.5 p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] font-semibold text-xs border border-[var(--md-sys-color-outline-variant)] transition cursor-pointer"
                >
                  <QrCode className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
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
                  className="w-full flex items-center gap-2.5 p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] font-semibold text-xs border border-[var(--md-sys-color-outline-variant)] transition cursor-pointer"
                >
                  <Smartphone className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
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
                  className="w-full flex items-center justify-between p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] font-semibold text-xs border border-[var(--md-sys-color-outline-variant)] transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Cloud className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] dark:text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                    <span>{isEn ? 'Cloud Sync & Backup' : 'المزامنة السحابية والنسخ الاحتياطي'}</span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold shrink-0 ${
                      isCloudConnected
                        ? 'text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]'
                        : 'text-[var(--md-sys-color-on-surface-variant)]'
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
                  className="w-full flex items-center justify-between p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] font-semibold text-xs border border-[var(--md-sys-color-outline-variant)] transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Key className="h-4 w-4 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] shrink-0" />
                    <span>{isEn ? 'License Status' : 'حالة الترخيص والتفعيل'}</span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold shrink-0 ${
                      isLicenseActivated
                        ? 'text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]'
                        : 'text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]'
                    }`}
                  >
                    {isLicenseActivated ? (isEn ? 'Active' : 'مفعل') : isEn ? 'Preview' : 'معاينة'}
                  </span>
                </button>
              )}

              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center justify-center gap-2 p-3 rounded-2xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/40 hover:bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] font-bold text-xs border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60 transition cursor-pointer mt-2"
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
