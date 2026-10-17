import React, { useState, useEffect } from 'react';
import {
  AlertCircle,
  MapPin,
  PauseCircle,
  Key,
  CheckCircle2,
  PhoneCall,
  Lock,
  Sparkles,
  User,
  Eye,
  EyeOff,
  LogIn,
  ShieldCheck,
  Store,
  ShoppingCart,
  X,
  Wallet,
  Info,
  Globe,
} from 'lucide-react';
import {
  Branch,
  Employee,
  UserRole,
  BusinessActivityMode,
  SoftwareBrandId,
  AppDedicatedMode,
  PairedPosDevice,
} from '../types';
import {
  SOFTWARE_BRANDS,
  getActivityThemeConfig,
  AppLogo,
} from './AppLogo';
import { OfflineIndicator } from './PWAInstallButton';
import {
  verifyDeveloperMasterCredentials,
  getActivityArabicTitle,
  DeviceLicenseState,
} from '../utils/licenseManager';
import { PrivacyAndPlayStoreModal } from './PrivacyAndPlayStoreModal';
import { AboutSoftwareView } from './AboutSoftwareView';
import { verifyPinInput } from '../utils/securityEngine';
import { getLuxurySectorTheme } from '../utils/sectorLuxuryTheme';

interface LoginScreenProps {
  branches: Branch[];
  activeBranch: Branch;
  onSelectBranch: (branch: Branch) => void;
  employees: Employee[];
  adminPin: string;
  managerPin?: string;
  cashierPin?: string;
  defaultOpeningFloat?: number;
  cafeName: string;
  logoUrl?: string;
  softwareBrandId?: SoftwareBrandId;
  businessType?: BusinessActivityMode;
  onSelectBusinessType?: (mode: BusinessActivityMode) => void;
  isTemporaryBreakLock?: boolean;
  lockedCashierName?: string;
  lockedOpeningFloat?: number;
  lastClosedShiftMessage?: string | null;
  deviceSerial?: string;
  isDeviceActivated?: boolean;
  licenseState?: DeviceLicenseState;
  onOpenLicenseModal?: () => void;
  onOpenDeveloperPortal?: () => void;
  dedicatedMode?: AppDedicatedMode | null;
  onChangeDedicatedMode?: (mode: AppDedicatedMode | null) => void;
  pairedDevices?: PairedPosDevice[];
  onReactivateDeviceWithCode?: (code: string) => boolean;
  onOpenDevicesModal?: () => void;
  onLoginAsOwner?: () => void;
  onLoginAsCashier?: (
    selectedName: string,
    floatAmount: number,
    selectedBranch: Branch
  ) => void;
  onLoginSuccess?: (params: {
    role: UserRole;
    cashierName: string;
    openingFloat: number;
    targetTab?: 'pos' | 'dashboard' | 'kds' | 'reports';
  }) => void;
  onOpenLandingPage?: () => void;
  onOpenSetupWizard?: () => void;
  isDeviceLocked?: boolean;
}

const ACTIVITY_LOGIN_META: Record<
  string,
  {
    emoji: string;
    cashierTitle: string;
    cashierSubtitle: string;
    adminTitle: string;
    adminSubtitle: string;
    floatLabel: string;
    defaultCashierDisplay: string;
  }
> = {
  restaurant_cafe: {
    emoji: '🍽️',
    cashierTitle: 'نقطة البيع (الكاشير)',
    cashierSubtitle: 'المبيعات والطلبات والطاولات',
    adminTitle: 'الإدارة العامة',
    adminSubtitle: 'التقارير والمخزون والحسابات',
    floatLabel: 'رصيد بداية الدرج (العهدة):',
    defaultCashierDisplay: 'كريم عاشور (كاشير)',
  },
  cafe_only: {
    emoji: '☕',
    cashierTitle: 'نقطة البيع (الكاشير)',
    cashierSubtitle: 'المشروبات وطلبات البار والبن بالوزن',
    adminTitle: 'الإدارة العامة',
    adminSubtitle: 'التقارير والمخزون والحسابات',
    floatLabel: 'رصيد بداية الدرج (العهدة):',
    defaultCashierDisplay: 'كريم عاشور (كاشير)',
  },
  patisserie_sweets: {
    emoji: '🧁',
    cashierTitle: 'نقطة البيع والميزان (الكاشير)',
    cashierSubtitle: 'المبيعات، علب المشكل، وحجوزات التورت',
    adminTitle: 'الإدارة العامة ومعمل الحلواني',
    adminSubtitle: 'الأرباح، الصاجات، المخزون والحسابات',
    floatLabel: 'رصيد بداية الدرج (العهدة):',
    defaultCashierDisplay: 'كريم عاشور (كاشير الحلواني)',
  },
  coffee_mill_only: {
    emoji: '🥐',
    cashierTitle: 'نقطة البيع والفرن (الكاشير)',
    cashierSubtitle: 'بيع المخبوزات والمعجنات والوزن',
    adminTitle: 'الإدارة العامة',
    adminSubtitle: 'التقارير والإنتاج والمخزون',
    floatLabel: 'رصيد بداية الدرج (العهدة):',
    defaultCashierDisplay: 'كريم عاشور (كاشير المخبوزات)',
  },
  supermarket: {
    emoji: '🛒',
    cashierTitle: 'نقطة البيع (الكاشير)',
    cashierSubtitle: 'الباركود والميزان والمبيعات',
    adminTitle: 'الإدارة العامة',
    adminSubtitle: 'المخزون والموردين والتقارير',
    floatLabel: 'رصيد بداية الدرج (العهدة):',
    defaultCashierDisplay: 'كريم عاشور (كاشير)',
  },
  retail_fashion: {
    emoji: '👕',
    cashierTitle: 'نقطة البيع (الكاشير)',
    cashierSubtitle: 'المبيعات والباركود والاستبدال',
    adminTitle: 'الإدارة العامة',
    adminSubtitle: 'الموديلات والمخزون والتقارير',
    floatLabel: 'رصيد بداية الدرج (العهدة):',
    defaultCashierDisplay: 'كريم عاشور (كاشير)',
  },
  gym_fitness: {
    emoji: '🏋️',
    cashierTitle: 'الاستقبال ونقطة البيع',
    cashierSubtitle: 'الاشتراكات والحضور والمبيعات',
    adminTitle: 'الإدارة العامة',
    adminSubtitle: 'التقارير والعضويات والحسابات',
    floatLabel: 'رصيد درج الاستقبال (العهدة):',
    defaultCashierDisplay: 'كريم عاشور (استقبال)',
  },
  electrical_hardware: {
    emoji: '⚡',
    cashierTitle: 'نقطة البيع (الكاشير)',
    cashierSubtitle: 'المبيعات والضمان والباركود',
    adminTitle: 'الإدارة العامة',
    adminSubtitle: 'المخزون والموردين والتقارير',
    floatLabel: 'رصيد بداية الدرج (العهدة):',
    defaultCashierDisplay: 'كريم عاشور (كاشير)',
  },
  bookstore_stationary: {
    emoji: '📚',
    cashierTitle: 'نقطة البيع (الكاشير)',
    cashierSubtitle: 'المبيعات وخدمات التصوير',
    adminTitle: 'الإدارة العامة',
    adminSubtitle: 'المخزون والموردين والتقارير',
    floatLabel: 'رصيد بداية الدرج (العهدة):',
    defaultCashierDisplay: 'كريم عاشور (كاشير)',
  },
  perfumery: {
    emoji: '🌸',
    cashierTitle: 'نقطة البيع ومعمل التركيب',
    cashierSubtitle: 'تركيب العطور والزيوت والمبيعات',
    adminTitle: 'الإدارة العامة',
    adminSubtitle: 'جرد الزيوت والزجاجات والتقارير',
    floatLabel: 'رصيد بداية الدرج (العهدة):',
    defaultCashierDisplay: 'كريم عاشور (كاشير العطور)',
  },
  produce_market: {
    emoji: '🥬',
    cashierTitle: 'نقطة البيع والميزان',
    cashierSubtitle: 'بيع الخضار والفاكهة والبوكسات',
    adminTitle: 'الإدارة العامة',
    adminSubtitle: 'توريدات سوق الجملة والهالك والأرباح',
    floatLabel: 'رصيد بداية الدرج (العهدة):',
    defaultCashierDisplay: 'كريم عاشور (كاشير الميزان)',
  },
  beauty_salon: {
    emoji: '💇‍♀️',
    cashierTitle: 'الاستقبال وحجز المواعيد',
    cashierSubtitle: 'الفواتير والمواعيد وعمولات المصففين',
    adminTitle: 'الإدارة العامة',
    adminSubtitle: 'الأرباح والعمولات وجرد الصبغات والبروتين',
    floatLabel: 'رصيد درج الاستقبال (العهدة):',
    defaultCashierDisplay: 'سارة عادل (مسؤولة الاستقبال)',
  },
};

export const LoginScreen: React.FC<LoginScreenProps> = ({
  branches,
  activeBranch,
  onSelectBranch,
  employees,
  adminPin,
  managerPin = '2222',
  cashierPin = '0000',
  defaultOpeningFloat = 500,
  cafeName,
  softwareBrandId = 'bunni_pro',
  businessType = 'restaurant_cafe',
  isTemporaryBreakLock = false,
  lockedCashierName,
  lockedOpeningFloat,
  lastClosedShiftMessage,
  deviceSerial = 'HESBA-POS-2026-PRO',
  isDeviceActivated = false,
  licenseState,
  onOpenLicenseModal,
  onOpenDeveloperPortal,
  dedicatedMode = null,
  onChangeDedicatedMode,
  pairedDevices = [],
  onReactivateDeviceWithCode,
  onLoginAsOwner,
  onLoginAsCashier,
  onLoginSuccess,
  onOpenLandingPage,
  onOpenSetupWizard,
  isDeviceLocked = false,
}) => {
  const [showSplash, setShowSplash] = useState<boolean>(false);
  const [deviceCodeInput, setDeviceCodeInput] = useState<string>('');

  const effectiveBusinessType: BusinessActivityMode =
    businessType === 'general_commercial' ? 'gym_fitness' : businessType;

  const activityTheme = getActivityThemeConfig(effectiveBusinessType);
  const luxurySector = getLuxurySectorTheme(effectiveBusinessType);
  const loginMeta =
    ACTIVITY_LOGIN_META[effectiveBusinessType] ||
    ACTIVITY_LOGIN_META.restaurant_cafe;

  // Check if current Cashier POS device is remotely deactivated by Admin
  const primaryCashierDevice =
    pairedDevices.find(
      (d) => d.deviceType === 'cashier_pos' && d.branchId === activeBranch.id
    ) || pairedDevices.find((d) => d.deviceType === 'cashier_pos');
  const isPosDeviceRemotelyDeactivated =
    dedicatedMode === 'pos' &&
    primaryCashierDevice &&
    primaryCashierDevice.status === 'deactivated';

  // Active Role Selection ('cashier' vs 'manager' vs 'admin')
  const [selectedRole, setSelectedRole] = useState<'cashier' | 'manager' | 'admin'>(() => {
    if (dedicatedMode === 'admin') return 'admin';
    if (dedicatedMode === 'pos') return 'cashier';
    try {
      const bootRole = (window as unknown as { __HESBA_BOOT_ROLE__?: string }).__HESBA_BOOT_ROLE__;
      if (bootRole === 'admin') return 'admin';
      if (bootRole === 'manager') return 'manager';
    } catch (_e) {}
    return 'cashier';
  });

  const [username, setUsername] = useState<string>(() => {
    if (dedicatedMode === 'admin') return 'admin';
    if (dedicatedMode === 'pos') return 'cashier';
    try {
      const bootRole = (window as unknown as { __HESBA_BOOT_ROLE__?: string }).__HESBA_BOOT_ROLE__;
      if (bootRole === 'admin') return 'admin';
    } catch (_e) {}
    return 'cashier';
  });
  const [displayName, setDisplayName] = useState<string>(() => {
    if (dedicatedMode === 'admin') return 'الإدارة العامة';
    if (dedicatedMode === 'pos') return loginMeta.defaultCashierDisplay;
    try {
      const bootRole = (window as unknown as { __HESBA_BOOT_ROLE__?: string }).__HESBA_BOOT_ROLE__;
      if (bootRole === 'admin') return 'الإدارة العامة';
    } catch (_e) {}
    return loginMeta.defaultCashierDisplay;
  });
  // Password MUST ALWAYS start empty — never pre-filled!
  const [password, setPassword] = useState<string>('');
  const [openingFloatInput, setOpeningFloatInput] = useState<string>(
    String(lockedOpeningFloat ?? defaultOpeningFloat ?? 500)
  );
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [savedToast, setSavedToast] = useState<string>('');
  const [isAboutModalOpen, setIsAboutModalOpen] = useState<boolean>(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState<boolean>(false);
  const passwordInputRef = React.useRef<HTMLInputElement | null>(null);
  const secretTapCountRef = React.useRef<number>(0);
  const secretTapTimerRef = React.useRef<number | null>(null);

  const handleSecretFooterTap = () => {
    secretTapCountRef.current += 1;
    if (secretTapTimerRef.current) {
      window.clearTimeout(secretTapTimerRef.current);
    }
    if (secretTapCountRef.current >= 5) {
      secretTapCountRef.current = 0;
      if (onOpenDeveloperPortal) {
        onOpenDeveloperPortal();
      }
      return;
    }
    secretTapTimerRef.current = window.setTimeout(() => {
      secretTapCountRef.current = 0;
    }, 1800);
  };

  useEffect(() => {
    if (dedicatedMode === 'admin') {
      setSelectedRole('admin');
      setUsername('admin');
      setDisplayName('الإدارة العامة');
      setPassword('');
    } else if (dedicatedMode === 'pos') {
      setSelectedRole('cashier');
      setUsername('cashier');
      setDisplayName(loginMeta.defaultCashierDisplay);
      setPassword('');
    }
  }, [dedicatedMode, effectiveBusinessType]);

  const handleSelectRoleCard = (role: 'cashier' | 'manager' | 'admin') => {
    setSelectedRole(role);
    setPassword('');
    setErrorMsg('');
    if (role === 'admin') {
      setUsername('admin');
      setDisplayName('مالك النشاط (الإدارة العليا)');
    } else if (role === 'manager') {
      setUsername('manager');
      setDisplayName('مدير الفرع المناوب');
    } else {
      setUsername('cashier');
      setDisplayName(loginMeta.defaultCashierDisplay);
    }
    setTimeout(() => passwordInputRef.current?.focus(), 50);
  };

  const brandInfo =
    SOFTWARE_BRANDS.find((b) => b.id === softwareBrandId) || SOFTWARE_BRANDS[0];
  const provisionedActivityLabel = getActivityArabicTitle(effectiveBusinessType);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (isPosDeviceRemotelyDeactivated) {
      setErrorMsg('هذا الجهاز موقوف من الإدارة — أدخل كود التفعيل (5 أرقام) أولاً');
      return;
    }

    const typedUser = username.trim().toLowerCase();
    const typedDisplay = displayName.trim().toLowerCase();
    const effectiveUser = typedUser;
    const effectiveDisplayName = displayName.trim();
    const cleanPass = password.trim();

    if (!effectiveUser || !cleanPass) {
      setErrorMsg('يرجى إدخال اسم المستخدم وكلمة المرور لتسجيل الدخول');
      return;
    }

    // 1. Developer Master Credentials (Opens the Standalone Developer & Activation App)
    if (
      verifyDeveloperMasterCredentials(typedUser, cleanPass) ||
      verifyDeveloperMasterCredentials(typedDisplay, cleanPass) ||
      verifyDeveloperMasterCredentials(effectiveUser, cleanPass)
    ) {
      setPassword('');
      setErrorMsg('');
      try {
        sessionStorage.setItem('hisba_dev_app_unlocked_v1', '1');
      } catch (_e) {}
      if (onOpenDeveloperPortal) {
        onOpenDeveloperPortal();
      } else if (onOpenLicenseModal) {
        onOpenLicenseModal();
      }
      return;
    }

    const parsedFloat = Math.max(0, parseFloat(openingFloatInput) || 0);
    const resolvedFloat =
      isTemporaryBreakLock && lockedOpeningFloat !== undefined
        ? lockedOpeningFloat
        : parsedFloat;

    const matchesAdminPass = verifyPinInput(cleanPass, adminPin, 'admin');
    const matchesManagerPass = verifyPinInput(cleanPass, managerPin, 'manager');
    const matchesCashierPass = verifyPinInput(cleanPass, cashierPin, 'cashier');

    // 2. Owner / Admin Account (Full Access to Net Profits, Costs, Settings)
    const isAdminUser =
      selectedRole === 'admin' ||
      effectiveUser === 'admin' ||
      effectiveUser === 'owner' ||
      effectiveUser === 'المالك';

    if (matchesAdminPass && dedicatedMode !== 'pos') {
      if (dedicatedMode) {
        onChangeDedicatedMode?.(null);
      }
      const finalAdminName =
        effectiveDisplayName === loginMeta.defaultCashierDisplay ||
        effectiveDisplayName === 'مدير الفرع المناوب'
          ? 'مالك النشاط (الأونر)'
          : effectiveDisplayName || 'مالك النشاط (الأونر)';
      if (onLoginSuccess) {
        onLoginSuccess({
          role: 'admin',
          cashierName: finalAdminName,
          openingFloat: 0,
          targetTab: 'dashboard',
        });
      } else if (onLoginAsOwner) {
        onLoginAsOwner();
      }
      return;
    }

    // 2.5 If user typed Manager Override PIN on the Login Screen, explain that it is for in-POS approvals
    if (matchesManagerPass && !matchesAdminPass && !matchesCashierPass) {
      setErrorMsg(
        'كلمة مرور المدير مخصصة لاعتماد العمليات داخل شاشة الكاشير — يرجى إدخال كلمة مرور الدخول الخاصة بك'
      );
      return;
    }

    if (isAdminUser && !matchesCashierPass) {
      setErrorMsg('كلمة مرور مالك النشاط غير صحيحة، يرجى المحاولة مرة أخرى');
      return;
    }

    // 3. Cashier / Reception Account
    const isCashierUser =
      selectedRole === 'cashier' ||
      effectiveUser === 'cashier' ||
      effectiveUser === 'pos' ||
      effectiveUser === 'karim' ||
      effectiveUser === 'كاشير';

    if (
      (isCashierUser || dedicatedMode !== 'admin') &&
      (matchesCashierPass || (dedicatedMode === 'pos' && matchesAdminPass))
    ) {
      const finalCashierName =
        isTemporaryBreakLock && lockedCashierName
          ? lockedCashierName
          : effectiveDisplayName === 'الإدارة العامة' ||
            effectiveDisplayName === 'مالك النشاط (الإدارة العليا)'
          ? loginMeta.defaultCashierDisplay
          : effectiveDisplayName || loginMeta.defaultCashierDisplay;
      if (onLoginSuccess) {
        onLoginSuccess({
          role: 'cashier',
          cashierName: finalCashierName,
          openingFloat: resolvedFloat,
          targetTab: 'pos',
        });
      } else if (onLoginAsCashier) {
        onLoginAsCashier(finalCashierName, resolvedFloat, activeBranch);
      }
      return;
    }

    // 4. Kitchen / KDS Account (Only for Restaurant & Cafe)
    const isKitchenUser =
      effectiveUser === 'kitchen' ||
      effectiveUser === 'kds' ||
      effectiveUser === 'bar' ||
      effectiveUser === 'مطبخ';
    if (
      isKitchenUser &&
      (verifyPinInput(cleanPass, adminPin, 'kitchen') ||
        matchesCashierPass ||
        matchesAdminPass)
    ) {
      const canOpenKds =
        effectiveBusinessType === 'restaurant_cafe' ||
        effectiveBusinessType === 'cafe_only';
      if (onLoginSuccess) {
        onLoginSuccess({
          role: 'cashier',
          cashierName: canOpenKds
            ? 'شاشة المطبخ (KDS)'
            : loginMeta.defaultCashierDisplay,
          openingFloat: resolvedFloat,
          targetTab: canOpenKds ? 'kds' : 'pos',
        });
      }
      return;
    }

    // 5. Match against Employees Database
    const matchedEmployee = employees.find((emp) => {
      const empUsername = (emp.username || '').trim().toLowerCase();
      const empNameLower = emp.name.trim().toLowerCase();
      return (
        (empUsername && empUsername === effectiveUser) ||
        empNameLower === effectiveUser ||
        empNameLower === effectiveDisplayName.toLowerCase()
      );
    });

    if (matchedEmployee) {
      const hasCustomEmpPass = Boolean(
        matchedEmployee.password && matchedEmployee.password.trim()
      );
      const isEmpPassValid = hasCustomEmpPass
        ? verifyPinInput(cleanPass, matchedEmployee.password, 'cashier')
        : matchesCashierPass;
      if (isEmpPassValid || matchesAdminPass) {
        const resolvedRole: UserRole =
          matchedEmployee.role === 'branch_manager'
            ? 'manager'
            : matchedEmployee.role === 'accountant'
            ? 'accountant'
            : 'cashier';
        const isManagementUser = resolvedRole === 'manager' || resolvedRole === 'accountant';
        const isEmpKds =
          matchedEmployee.role === 'head_roaster' &&
          (effectiveBusinessType === 'restaurant_cafe' ||
            effectiveBusinessType === 'cafe_only');

        if (dedicatedMode === 'pos' && isManagementUser) {
          setErrorMsg('هذا التطبيق مخصص للكاشير فقط وليس للإدارة');
          return;
        }

        if (onLoginSuccess) {
          onLoginSuccess({
            role: resolvedRole,
            cashierName: matchedEmployee.name,
            openingFloat: resolvedFloat,
            targetTab: resolvedRole === 'accountant' ? 'reports' : resolvedRole === 'manager' ? 'pos' : isEmpKds ? 'kds' : 'pos',
          });
        }
        return;
      }
    }

    setErrorMsg('اسم المستخدم أو كلمة المرور غير صحيحة، يرجى المحاولة مرة أخرى');
  };

  if (showSplash) {
    return (
      <div
        onClick={() => setShowSplash(false)}
        style={{
          background: `linear-gradient(135deg, ${activityTheme.primaryHex} 0%, ${activityTheme.secondaryHex} 100%)`,
        }}
        className={`fixed inset-0 z-50 activity-${effectiveBusinessType} text-white flex flex-col items-center justify-between p-8 select-none cursor-pointer overflow-hidden`}
        dir="rtl"
      >
        <div className="inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-1.5 text-xs font-black text-slate-900 shadow-xs">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          <span>{provisionedActivityLabel}</span>
        </div>

        <div className="relative flex flex-col items-center text-center my-auto">
          <div className="relative flex items-center justify-center">
            <div className="absolute h-36 w-36 rounded-full border border-white/20 animate-ping" />
            <AppLogo size="xl" theme="white" className="shadow-2xl" />
          </div>
          <h1 className="mt-7 text-2xl sm:text-3xl font-black tracking-tight">
            {cafeName || brandInfo.nameAr}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm font-bold opacity-85">
            منظومة حِسبة الذكية لنقاط البيع والإدارة المتكاملة
          </p>
        </div>

        <div className="w-full max-w-xs space-y-2.5 text-center">
          <div className="h-1.5 w-full rounded-full bg-white/25 overflow-hidden">
            <div className="h-full w-4/5 rounded-full bg-white animate-pulse" />
          </div>
          <div className="text-[11px] font-bold opacity-85">
            تطوير: م. محمد نبيل
          </div>
        </div>
      </div>
    );
  }

  const isCashierMode =
    dedicatedMode === 'pos'
      ? true
      : dedicatedMode === 'admin'
      ? false
      : selectedRole === 'cashier';

  return (
    <div
      style={{ backgroundColor: activityTheme.canvasHex }}
      className={`min-h-screen w-full text-[#1E293B] activity-${effectiveBusinessType} flex flex-col justify-between select-none pb-8`}
      dir="rtl"
    >
      {/* TOP EXECUTIVE HEADER */}
      <div
        style={{
          backgroundColor: activityTheme.primaryHex,
          backgroundImage: `linear-gradient(135deg, ${activityTheme.primaryHex} 0%, ${activityTheme.secondaryHex} 100%)`,
        }}
        className="w-full rounded-b-[40px] pt-5 pb-16 px-4 sm:px-8 shadow-lg text-white"
      >
        <div className="mx-auto max-w-md space-y-4">
          <div className="flex items-center justify-between gap-2">
            {/* Branch Display (Only shows dropdown if owner configured > 1 branch) */}
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/95 text-slate-900 px-3.5 py-1.5 text-xs font-black shadow-xs">
              <MapPin
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: activityTheme.primaryHex }}
              />
              {branches.length > 1 ? (
                <select
                  value={activeBranch.id}
                  onChange={(e) => {
                    const found = branches.find((b) => b.id === e.target.value);
                    if (found) onSelectBranch(found);
                  }}
                  className="bg-transparent border-none text-xs font-black text-slate-900 focus:outline-none cursor-pointer p-0"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id} className="text-slate-900">
                      {b.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span>{activeBranch.name}</span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {onOpenLandingPage && (
                <button
                  type="button"
                  onClick={onOpenLandingPage}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/95 hover:bg-white text-slate-900 px-3.5 py-1.5 text-[11px] font-black transition shadow-xs cursor-pointer"
                  title="تصفح الموقع الرسمي للمنظومة"
                >
                  <Globe
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: activityTheme.primaryHex }}
                  />
                  <span>الموقع الرسمي</span>
                </button>
              )}

              {onOpenLicenseModal && (
                <button
                  type="button"
                  onClick={onOpenLicenseModal}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-black transition shadow-2xs cursor-pointer ${
                    (licenseState?.isActivated ?? isDeviceActivated)
                      ? 'bg-emerald-50 hover:bg-white text-emerald-900 border border-emerald-300'
                      : 'bg-white/90 hover:bg-white text-slate-900'
                  }`}
                >
                  <Key className="h-3 w-3 text-amber-600" />
                  <span>
                    {!(licenseState?.isActivated ?? isDeviceActivated)
                      ? 'الترخيص (معاينة)'
                      : licenseState?.expiresAt === null || licenseState?.licenseDaysLeft === null
                      ? 'مرخص مدى الحياة ✓'
                      : licenseState?.licenseDaysLeft === 1
                      ? 'مرخص: يوم واحد'
                      : licenseState?.licenseDaysLeft && licenseState.licenseDaysLeft >= 3 && licenseState.licenseDaysLeft <= 10
                      ? `مرخص: ${licenseState.licenseDaysLeft} أيام`
                      : licenseState?.licenseDaysLeft
                      ? `مرخص: ${licenseState.licenseDaysLeft} يوم`
                      : 'مرخص ✓'}
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <div>
              {/* Luxury Dark 12-Sector Badge (#0f172a + colored border + pulsing status dot + 10% icon box) */}
              <div
                className={`inline-flex items-center gap-2 rounded-xl bg-[#0f172a] border ${luxurySector.border} px-3 py-1.5 mb-2 shadow-md`}
              >
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-lg ${luxurySector.bgSoft} text-sm shrink-0`}
                >
                  {luxurySector.icon}
                </span>
                <span className="text-xs font-black text-white">
                  {luxurySector.nameAr}
                </span>
                <span className="text-[10px] font-mono font-black text-slate-400">
                  ({luxurySector.code})
                </span>
                <span
                  className="h-2 w-2 rounded-full animate-pulse shrink-0"
                  style={{
                    backgroundColor: luxurySector.dot,
                    boxShadow: `0 0 8px ${luxurySector.dot}`,
                  }}
                />
              </div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                {cafeName || brandInfo.nameAr}
              </h1>
            </div>
            <AppLogo size="md" theme="white" />
          </div>
        </div>
      </div>

      {/* MAIN LOGIN CARD */}
      <div className="mx-auto w-full max-w-md px-4 -mt-10 z-10 my-auto">
        <div className="rounded-[28px] bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xl space-y-4">
          {/* Status Alerts */}
          {lastClosedShiftMessage && !isTemporaryBreakLock && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span className="truncate">{lastClosedShiftMessage}</span>
            </div>
          )}

          {isTemporaryBreakLock && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold flex items-center gap-2">
              <PauseCircle className="h-4 w-4 text-amber-600 shrink-0" />
              <span>الوردية مقفولة مؤقتاً ({lockedCashierName})</span>
            </div>
          )}

          {/* REMOTE DEVICE DEACTIVATION GATE (5-Digit Code) */}
          {isPosDeviceRemotelyDeactivated && (
            <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 space-y-3 text-center">
              <div className="text-xs font-black text-rose-800">
                🔴 هذا الجهاز موقوف مؤقتاً من قِبل الإدارة
              </div>
              <p className="text-[11px] font-bold text-rose-700">
                أدخل كود تفعيل الجهاز المكون من 5 أرقام لإعادة التفعيل:
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  dir="ltr"
                  maxLength={5}
                  value={deviceCodeInput}
                  onChange={(e) => setDeviceCodeInput(e.target.value)}
                  placeholder="84920"
                  className="flex-1 rounded-xl bg-white border border-rose-300 px-3 py-2 text-center font-mono font-black text-sm tracking-widest text-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (
                      onReactivateDeviceWithCode &&
                      onReactivateDeviceWithCode(deviceCodeInput.trim())
                    ) {
                      setDeviceCodeInput('');
                      setErrorMsg('');
                      setSavedToast('تم تفعيل جهاز الكاشير بنجاح ✓');
                    } else {
                      setErrorMsg('كود تفعيل الجهاز غير صحيح');
                    }
                  }}
                  className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-black transition cursor-pointer"
                >
                  تفعيل الجهاز
                </button>
              </div>
            </div>
          )}

          {/* 1. ROLE SELECTOR CARDS (Strictly 2 Dedicated Screens: Cashier POS vs Owner Administration) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-black text-slate-800">
                اختر الشاشة لتسجيل الدخول
              </div>
            </div>

            <div
              className={`grid gap-2.5 ${
                !dedicatedMode ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {/* 1. Cashier / Reception Screen Card */}
              {dedicatedMode !== 'admin' && (
                <button
                  type="button"
                  onClick={() => handleSelectRoleCard('cashier')}
                  style={
                    selectedRole === 'cashier'
                      ? {
                          backgroundColor: activityTheme.primaryHex,
                          borderColor: activityTheme.primaryHex,
                          color: '#FFFFFF',
                        }
                      : undefined
                  }
                  className={`flex items-center gap-2.5 p-3 rounded-2xl border text-right transition-all cursor-pointer ${
                    selectedRole === 'cashier'
                      ? 'shadow-md'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                  }`}
                >
                  <div
                    className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                      selectedRole === 'cashier'
                        ? 'bg-white/20 text-white'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    <ShoppingCart className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-black leading-tight">
                      {loginMeta.cashierTitle}
                    </div>
                    <div
                      className={`text-[10px] font-bold mt-0.5 leading-tight ${
                        selectedRole === 'cashier' ? 'text-white/90' : 'text-slate-500'
                      }`}
                    >
                      {loginMeta.cashierSubtitle}
                    </div>
                  </div>
                </button>
              )}

              {/* 2. Dedicated Owner / Administration Screen Card */}
              {dedicatedMode !== 'pos' && (
                <button
                  type="button"
                  onClick={() => handleSelectRoleCard('admin')}
                  style={
                    selectedRole === 'admin'
                      ? {
                          backgroundColor: activityTheme.primaryHex,
                          borderColor: activityTheme.primaryHex,
                          color: '#FFFFFF',
                        }
                      : undefined
                  }
                  className={`flex items-center gap-2.5 p-3 rounded-2xl border text-right transition-all cursor-pointer ${
                    selectedRole === 'admin'
                      ? 'shadow-md'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                  }`}
                >
                  <div
                    className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                      selectedRole === 'admin'
                        ? 'bg-white/20 text-white'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-black leading-tight">
                      شاشة المالك (الإدارة)
                    </div>
                    <div
                      className={`text-[10px] font-bold mt-0.5 leading-tight ${
                        selectedRole === 'admin' ? 'text-white/90' : 'text-slate-500'
                      }`}
                    >
                      {loginMeta.adminSubtitle}
                    </div>
                  </div>
                </button>
              )}
            </div>
          </div>

          {/* 2. LOGIN FORM (Strictly requires Username + Secret Password) */}
          <form onSubmit={handleLoginSubmit} className="space-y-3.5 pt-1">
            {/* Username Input */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-black text-slate-800">
                  اسم المستخدم
                </label>
                <span
                  style={{ color: activityTheme.primaryHex }}
                  className="text-[11px] font-black"
                >
                  {isCashierMode ? displayName : 'الإدارة العامة'}
                </span>
              </div>
              <div className="relative">
                <User className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  dir="ltr"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="اسم المستخدم"
                  className="w-full rounded-2xl bg-[#F4F5F8] border border-slate-200 pr-10 pl-4 py-2.5 text-xs sm:text-sm font-mono font-black text-slate-900 focus:outline-none focus:bg-white transition"
                />
              </div>
            </div>

            {/* Password Input (Strictly Empty by Default, Zero Hints!) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-black text-slate-800">
                  كلمة المرور
                </label>
              </div>
              <div className="relative">
                <Lock className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  ref={passwordInputRef}
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="أدخل كلمة المرور السرية..."
                  className="w-full rounded-2xl bg-[#F4F5F8] border border-slate-200 pr-10 pl-10 py-3 text-sm font-mono font-black text-slate-900 focus:outline-none focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Opening Cash Float (Shown only for Cashier/Reception when starting shift) */}
            {isCashierMode && !isTemporaryBreakLock && (
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 border border-slate-200/90 px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-xs font-black text-slate-700">
                  <Wallet
                    className="h-4 w-4 shrink-0"
                    style={{ color: activityTheme.primaryHex }}
                  />
                  <span>{loginMeta.floatLabel}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={openingFloatInput}
                    onChange={(e) => setOpeningFloatInput(e.target.value)}
                    className="w-24 rounded-xl bg-white border border-slate-200 px-2.5 py-1 text-center font-mono font-black text-xs text-slate-900 focus:outline-none"
                  />
                  <span className="text-[11px] font-bold text-slate-500">ج.م</span>
                </div>
              </div>
            )}

            {savedToast && (
              <div className="flex items-center gap-2 text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl py-2 px-3 text-xs font-black">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{savedToast}</span>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-center gap-2 text-rose-700 bg-rose-50 border border-rose-200 rounded-xl py-2 px-3 text-xs font-black">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* PRIMARY LOGIN SUBMIT BUTTON */}
            <button
              type="submit"
              style={{
                backgroundColor: activityTheme.primaryHex,
                backgroundImage: `linear-gradient(135deg, ${activityTheme.primaryHex} 0%, ${activityTheme.secondaryHex} 100%)`,
                color: '#FFFFFF',
              }}
              className="w-full py-3.5 rounded-2xl text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg transition-all active:scale-98 cursor-pointer"
            >
              <LogIn className="h-5 w-5 shrink-0" />
              <span>تسجيل الدخول</span>
            </button>
          </form>

          {/* Clean Support & Sales Footer */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600 font-bold">
            <a
              href="tel:01151586158"
              className="flex items-center gap-1 hover:text-slate-900 transition"
            >
              <PhoneCall className="h-3.5 w-3.5 text-emerald-600" />
              <span dir="ltr" className="font-mono font-black text-slate-800">
                01151586158
              </span>
            </a>

            <button
              type="button"
              onClick={() => setIsAboutModalOpen(true)}
              style={{ color: activityTheme.primaryHex }}
              className="hover:underline font-black flex items-center gap-1 cursor-pointer"
            >
              <Info className="h-3.5 w-3.5 text-emerald-600" />
              <span>عن النظام وأرقام المبيعات</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPrivacyModalOpen(true)}
              className="hover:text-slate-900 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-slate-500" />
              <span>الخصوصية</span>
            </button>
          </div>
        </div>
      </div>

      <div
        onClick={handleSecretFooterTap}
        className="text-center text-[11px] font-bold text-slate-500 mt-4 select-none"
      >
        منظومة حِسبة الذكية · تطوير م. محمد نبيل
      </div>

      {/* Company Info, Developer & Sales Modal */}
      {isAboutModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-6 backdrop-blur-xs overflow-y-auto"
          dir="rtl"
          onClick={() => setIsAboutModalOpen(false)}
        >
          <div
            className="w-full max-w-5xl rounded-3xl bg-[#F8FAFC] border border-slate-200 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0F172A] border-b border-slate-800 text-white px-6 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Info className="h-5 w-5 text-amber-400 shrink-0" />
                <span className="text-sm sm:text-base font-black">
                  عن منظومة حِسبة الذكية — إدارة المبيعات والتعاقدات والدعم الفني
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsAboutModalOpen(false)}
                className="h-8 w-8 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-white transition cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 sm:p-6 overflow-y-auto">
              <AboutSoftwareView
                softwareBrandId={softwareBrandId}
                deviceSerial={deviceSerial}
                storeName={cafeName}
                licenseState={licenseState}
                onOpenLicenseModal={
                  onOpenLicenseModal
                    ? () => {
                        setIsAboutModalOpen(false);
                        onOpenLicenseModal();
                      }
                    : undefined
                }
                onOpenLandingPage={
                  onOpenLandingPage
                    ? () => {
                        setIsAboutModalOpen(false);
                        onOpenLandingPage();
                      }
                    : undefined
                }
              />
            </div>
          </div>
        </div>
      )}

      <PrivacyAndPlayStoreModal
        isOpen={isPrivacyModalOpen}
        onClose={() => setIsPrivacyModalOpen(false)}
        initialTab="privacy"
        showPlayStoreGuideTab={false}
      />

      <OfflineIndicator />
    </div>
  );
};
