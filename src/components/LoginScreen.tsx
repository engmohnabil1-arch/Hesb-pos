import React, { useState, useEffect, useRef, useCallback } from 'react';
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
  Clock,
  Printer,
  Coins,
  Delete,
  ChefHat,
  MonitorCheck,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Download,
  ExternalLink,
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
    cashierTitle: 'نقطة البيع (الكاشير السريع)',
    cashierSubtitle: 'المبيعات، الطاولات والطلبات المباشرة',
    adminTitle: 'لوحة تحكم الإدارة والأرباح',
    adminSubtitle: 'المخزون، الحسابات والتقارير المالية',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كريم عاشور (كاشير)',
  },
  cafe_only: {
    emoji: '☕',
    cashierTitle: 'نقطة البيع (الكاشير والبار)',
    cashierSubtitle: 'طلبات البار، المشروبات والبن بالوزن',
    adminTitle: 'الإدارة العامة والمشتريات',
    adminSubtitle: 'تقارير البن، التكاليف والأرباح الصافية',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كريم عاشور (كاشير البار)',
  },
  patisserie_sweets: {
    emoji: '🧁',
    cashierTitle: 'نقطة البيع والميزان (الكاشير)',
    cashierSubtitle: 'المبيعات، علب المشكل، وحجوزات التورت',
    adminTitle: 'الإدارة ومعمل الحلواني',
    adminSubtitle: 'الأرباح، الصاجات، المخزون والحسابات',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كريم عاشور (كاشير الحلواني)',
  },
  coffee_mill_only: {
    emoji: '🥐',
    cashierTitle: 'نقطة البيع والفرن (الكاشير)',
    cashierSubtitle: 'بيع المخبوزات والمعجنات والوزن',
    adminTitle: 'الإدارة العامة والإنتاج',
    adminSubtitle: 'التقارير، الهالك، المخزون والحسابات',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كريم عاشور (كاشير المخبوزات)',
  },
  supermarket: {
    emoji: '🛒',
    cashierTitle: 'نقطة البيع والباركود السريع',
    cashierSubtitle: 'المسح الضوئي، الميزان ومبيعات الأرفف',
    adminTitle: 'الإدارة وجرد المخازن',
    adminSubtitle: 'الموردين، الفواتير، التوالف وهوامش الربح',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كريم عاشور (كاشير)',
  },
  retail_fashion: {
    emoji: '👔',
    cashierTitle: 'نقطة البيع ومصفوفة المقاسات',
    cashierSubtitle: 'باركود الملابس، الألوان وتجهيز الفاتورة',
    adminTitle: 'الإدارة والمخازن وموسم الأزياء',
    adminSubtitle: 'المخزون بالألوان والمقاسات والأرباح',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كريم عاشور (كاشير المعرض)',
  },
  gym_fitness: {
    emoji: '🏋️',
    cashierTitle: 'استقبال الجيم وبار المكملات',
    cashierSubtitle: 'الاشتراكات، باركود الدخول والبروتين',
    adminTitle: 'إدارة الصالة والاشتراكات',
    adminSubtitle: 'التقارير المالية والمدربين وتجديد الباقات',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كابتن كريم (استقبال)',
  },
  beauty_salon: {
    emoji: '✂️',
    cashierTitle: 'استقبال الصالون وجلسات العناية',
    cashierSubtitle: 'حجوزات الكراسي، الباقات ومنتجات العناية',
    adminTitle: 'إدارة الصالون وعمولات الكوافير',
    adminSubtitle: 'حسابات المتخصصين، المواد المستهلكة والأرباح',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'أحمد سعيد (كاشير)',
  },
  produce_market: {
    emoji: '🥬',
    cashierTitle: 'كاشير بورصة الخضار والفاكهة',
    cashierSubtitle: 'الميزان الإلكتروني، الشكائر والقفص',
    adminTitle: 'إدارة البورصة والتوالف اليومية',
    adminSubtitle: 'مشتريات سوق الجملة، الهالك وصافي المكسب',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كريم عاشور (كاشير)',
  },
  perfumery: {
    emoji: '🧪',
    cashierTitle: 'نقطة بيع وتركيب العطور بالجرام',
    cashierSubtitle: 'الزيوت الخام، الزجاجات والبخور',
    adminTitle: 'إدارة المعمل ومخزون الزيوت',
    adminSubtitle: 'الأسطوانات السويسرية والفرنسية والأرباح',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كريم عاشور (كاشير المعمل)',
  },
  bookstore_stationary: {
    emoji: '📚',
    cashierTitle: 'كاشير المكتبة وخدمات التصوير',
    cashierSubtitle: 'الكتب، القرطاسية، تغليف الملازم والتصوير',
    adminTitle: 'إدارة المكتبة ومطبعة المذكرات',
    adminSubtitle: 'المطابع، فواتير الورق والأحبار والأرباح',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كريم عاشور (كاشير المكتبة)',
  },
  electrical_hardware: {
    emoji: '⚡',
    cashierTitle: 'كاشير معرض الكهرباء والعدد',
    cashierSubtitle: 'الأسلاك، اللمبات، مفاتيح الكهرباء والمتر',
    adminTitle: 'إدارة المعرض وتوريدات المقاولات',
    adminSubtitle: 'المخزون، مسلسلات الضمان ومشتريات الشركات',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كريم عاشور (كاشير المعرض)',
  },
};

// Keypad audio click synthesizer
const playKeypadTick = () => {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(350, ctx.currentTime + 0.04);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  } catch (_e) {
    // Ignore audio permission errors
  }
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
}) => {
  const effectiveBusinessType: BusinessActivityMode =
    businessType === 'general_commercial' ? 'gym_fitness' : businessType;
  const activityTheme = getActivityThemeConfig(effectiveBusinessType);
  const luxurySector = getLuxurySectorTheme(effectiveBusinessType);
  const loginMeta =
    ACTIVITY_LOGIN_META[effectiveBusinessType] ||
    ACTIVITY_LOGIN_META.restaurant_cafe;

  // Real-time live clock
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Remote Hardware Lock check
  const primaryCashierDevice = pairedDevices.find(
    (d) => d.id === 'dev-pos-main' || d.deviceType === 'cashier_pos'
  );
  const isPosDeviceRemotelyDeactivated =
    primaryCashierDevice &&
    primaryCashierDevice.status === 'deactivated';

  // Active Login Mode ('cashier_pin' vs 'admin_master')
  const [authMode, setAuthMode] = useState<'cashier_pin' | 'admin_master'>(() => {
    if (dedicatedMode === 'admin') return 'admin_master';
    if (dedicatedMode === 'pos') return 'cashier_pin';
    try {
      const bootRole = (window as unknown as { __HESBA_BOOT_ROLE__?: string }).__HESBA_BOOT_ROLE__;
      if (bootRole === 'admin') return 'admin_master';
    } catch (_e) {}
    return 'cashier_pin';
  });

  // Selected Cashier / Employee
  const [selectedCashier, setSelectedCashier] = useState<{ id: string; name: string; username?: string }>(() => {
    if (isTemporaryBreakLock && lockedCashierName) {
      return { id: 'locked', name: lockedCashierName };
    }
    const defaultEmp = employees.find((e) => e.role === 'cashier') || employees[0];
    if (defaultEmp) {
      return { id: defaultEmp.id, name: defaultEmp.name, username: defaultEmp.username };
    }
    return { id: 'default', name: loginMeta.defaultCashierDisplay, username: 'cashier' };
  });

  // Admin credentials state
  const [adminUsername, setAdminUsername] = useState<string>('admin');
  const [adminPassword, setAdminPassword] = useState<string>('');
  const [showAdminPassword, setShowAdminPassword] = useState<boolean>(false);

  // Cashier PIN state (tactile touch pad)
  const [pinDigits, setPinDigits] = useState<string>('');
  const [openingFloatInput, setOpeningFloatInput] = useState<string>(
    String(lockedOpeningFloat ?? defaultOpeningFloat ?? 500)
  );
  const [isFloatEditorOpen, setIsFloatEditorOpen] = useState<boolean>(false);
  const [deviceCodeInput, setDeviceCodeInput] = useState<string>('');

  const [errorMsg, setErrorMsg] = useState<string>('');
  const [savedToast, setSavedToast] = useState<string>('');
  const [isPinShaking, setIsPinShaking] = useState<boolean>(false);

  // Modals
  const [isAboutModalOpen, setIsAboutModalOpen] = useState<boolean>(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState<boolean>(false);

  // Secret 5-tap developer portal trigger
  const secretTapCountRef = useRef<number>(0);
  const secretTapTimerRef = useRef<number | null>(null);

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

  const triggerError = (msg: string) => {
    setErrorMsg(msg);
    setIsPinShaking(true);
    setTimeout(() => setIsPinShaking(false), 500);
  };

  // Quick cash float adder
  const handleAddFloatAmount = (amount: number) => {
    const current = parseFloat(openingFloatInput) || 0;
    setOpeningFloatInput(String(Math.max(0, current + amount)));
  };

  // Perform PIN Verification & Shift Unlock
  const verifyAndSubmitPin = useCallback((inputPin: string) => {
    if (isPosDeviceRemotelyDeactivated) {
      triggerError('هذا الجهاز موقوف من الإدارة — أدخل كود التفعيل أولاً');
      return;
    }

    const cleanPin = inputPin.trim();
    if (!cleanPin) {
      triggerError('يرجى إدخال رمز الدخول السريع (PIN)');
      return;
    }

    const parsedFloat = Math.max(0, parseFloat(openingFloatInput) || 0);
    const resolvedFloat =
      isTemporaryBreakLock && lockedOpeningFloat !== undefined
        ? lockedOpeningFloat
        : parsedFloat;

    const matchesAdminPass = verifyPinInput(cleanPin, adminPin, 'admin');
    const matchesManagerPass = verifyPinInput(cleanPin, managerPin, 'manager');
    const matchesCashierPass = verifyPinInput(cleanPin, cashierPin, 'cashier');

    // 2. Check matched employee in database
    const matchedEmployee = employees.find((emp) => {
      const empUsername = (emp.username || '').trim().toLowerCase();
      const empNameLower = emp.name.trim().toLowerCase();
      const targetNameLower = selectedCashier.name.trim().toLowerCase();
      return (
        (selectedCashier.username && empUsername === selectedCashier.username.toLowerCase()) ||
        empNameLower === targetNameLower
      );
    });

    if (matchedEmployee) {
      const hasCustomEmpPass = Boolean(matchedEmployee.password && matchedEmployee.password.trim());
      const isEmpPassValid = hasCustomEmpPass
        ? verifyPinInput(cleanPin, matchedEmployee.password, 'cashier')
        : matchesCashierPass;

      if (isEmpPassValid || matchesAdminPass) {
        const resolvedRole: UserRole =
          matchedEmployee.role === 'branch_manager'
            ? 'manager'
            : matchedEmployee.role === 'accountant'
            ? 'accountant'
            : 'cashier';
        const isManagementUser = resolvedRole === 'manager' || resolvedRole === 'accountant';
        if (dedicatedMode === 'pos' && isManagementUser) {
          triggerError('هذا التطبيق مقفول على الكاشير فقط');
          setPinDigits('');
          return;
        }

        if (onLoginSuccess) {
          onLoginSuccess({
            role: resolvedRole,
            cashierName: matchedEmployee.name,
            openingFloat: resolvedFloat,
            targetTab: resolvedRole === 'accountant' ? 'reports' : 'pos',
          });
        } else if (onLoginAsCashier) {
          onLoginAsCashier(matchedEmployee.name, resolvedFloat, activeBranch);
        }
        return;
      }
    }

    // 3. Direct Admin PIN entered on PIN Pad
    if (matchesAdminPass) {
      if (dedicatedMode === 'pos') {
        const finalCashierName =
          isTemporaryBreakLock && lockedCashierName
            ? lockedCashierName
            : selectedCashier.name || 'مدير النظام (كاشير)';
        if (onLoginSuccess) {
          onLoginSuccess({
            role: 'admin',
            cashierName: finalCashierName,
            openingFloat: resolvedFloat,
            targetTab: 'pos',
          });
        } else if (onLoginAsCashier) {
          onLoginAsCashier(finalCashierName, resolvedFloat, activeBranch);
        }
        return;
      }

      // If entered on non-POS terminal, log directly into Admin Dashboard
      if (onLoginSuccess) {
        onLoginSuccess({
          role: 'admin',
          cashierName: 'مالك المنظومة (الإدارة العليا)',
          openingFloat: 0,
          targetTab: 'dashboard',
        });
      } else if (onLoginAsOwner) {
        onLoginAsOwner();
      }
      return;
    }

    // 4. Fallback standard Cashier PIN match
    if (matchesCashierPass) {
      const finalCashierName =
        isTemporaryBreakLock && lockedCashierName
          ? lockedCashierName
          : selectedCashier.name || loginMeta.defaultCashierDisplay;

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

    // 4. Manager override notice
    if (matchesManagerPass && !matchesAdminPass && !matchesCashierPass) {
      triggerError('رمز المدير مخصص للاعتماد داخل شاشة الكاشير وليس لفتح الوردية');
      setPinDigits('');
      return;
    }

    triggerError('رمز PIN غير صحيح، يرجى المحاولة مرة أخرى');
    setPinDigits('');
  }, [
    isPosDeviceRemotelyDeactivated,
    openingFloatInput,
    isTemporaryBreakLock,
    lockedOpeningFloat,
    adminPin,
    managerPin,
    cashierPin,
    employees,
    selectedCashier,
    dedicatedMode,
    onLoginSuccess,
    onLoginAsCashier,
    activeBranch,
    lockedCashierName,
    loginMeta.defaultCashierDisplay,
    onOpenDeveloperPortal,
    onOpenLicenseModal,
  ]);

  // Tactile PIN Pad Handler
  const handlePinDigitPress = useCallback((digit: string) => {
    playKeypadTick();
    setErrorMsg('');
    setPinDigits((prev) => {
      if (prev.length >= 6) return prev;
      const nextPin = prev + digit;
      if (nextPin.length === 4) {
        setTimeout(() => verifyAndSubmitPin(nextPin), 120);
      }
      return nextPin;
    });
  }, [verifyAndSubmitPin]);

  const handlePinClear = () => {
    playKeypadTick();
    setPinDigits('');
    setErrorMsg('');
  };

  const handlePinBackspace = () => {
    playKeypadTick();
    setPinDigits((prev) => prev.slice(0, -1));
    setErrorMsg('');
  };

  // Keyboard Numpad & Shortcuts Listener for Desktop / Laptop POS stations
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (authMode !== 'cashier_pin') return;
      // If typing in an input field (like opening float), let native typing work
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handlePinDigitPress(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handlePinBackspace();
      } else if (e.key === 'Escape' || e.key === 'Delete') {
        e.preventDefault();
        handlePinClear();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (pinDigits.length > 0) {
          verifyAndSubmitPin(pinDigits);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [authMode, handlePinDigitPress, pinDigits, verifyAndSubmitPin]);

  // Perform Admin Form Submit
  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const typedUser = adminUsername.trim().toLowerCase();
    const cleanPass = adminPassword.trim();

    if (!cleanPass) {
      triggerError('يرجى إدخال كلمة مرور الإدارة');
      return;
    }

    // Developer Master Credentials - Only when user explicitly types developer usernames
    const isExplicitDevUser = ['developer', 'nabil', 'eng', 'engineer', 'dev', 'hesba_dev'].includes(typedUser);
    if (
      isExplicitDevUser &&
      (verifyDeveloperMasterCredentials(typedUser, cleanPass) ||
       verifyDeveloperMasterCredentials('developer', cleanPass))
    ) {
      setAdminPassword('');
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

    const matchesAdminPass = verifyPinInput(cleanPass, adminPin, 'admin');

    if (matchesAdminPass && dedicatedMode !== 'pos') {
      if (dedicatedMode) {
        onChangeDedicatedMode?.(null);
      }
      if (onLoginSuccess) {
        onLoginSuccess({
          role: 'admin',
          cashierName: 'مالك المنظومة (الإدارة العليا)',
          openingFloat: 0,
          targetTab: 'dashboard',
        });
      } else if (onLoginAsOwner) {
        onLoginAsOwner();
      }
      return;
    }

    triggerError('بيانات الدخول غير صحيحة، يرجى مراجعة كلمة المرور');
  };

  // Direct Kitchen KDS Entry (for food/beverage sectors)
  const canDirectOpenKds =
    effectiveBusinessType === 'restaurant_cafe' ||
    effectiveBusinessType === 'cafe_only' ||
    effectiveBusinessType === 'patisserie_sweets' ||
    effectiveBusinessType === 'coffee_mill_only';

  const handleOpenKdsDirect = () => {
    if (onLoginSuccess) {
      onLoginSuccess({
        role: 'cashier',
        cashierName: 'شاشة المطبخ والشيف (KDS)',
        openingFloat: 0,
        targetTab: 'kds',
      });
    }
  };

  // Hijri & Gregorian formatted date
  const gregorianDateStr = currentTime.toLocaleDateString('ar-EG', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const timeFormattedStr = currentTime.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const brandInfo =
    SOFTWARE_BRANDS.find((b) => b.id === softwareBrandId) || SOFTWARE_BRANDS[0];

  return (
    <div
      className="min-h-screen w-full bg-[#060913] text-slate-100 flex flex-col justify-between select-none relative overflow-x-hidden font-sans"
      dir="rtl"
    >
      {/* BACKGROUND LUXURY AMBIENCE */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[750px] h-[750px] rounded-full blur-[160px] opacity-20 pointer-events-none"
          style={{ backgroundColor: activityTheme.primaryHex }}
        />
        <div
          className="absolute bottom-0 right-1/4 w-[500px] h-[500px] rounded-full blur-[150px] opacity-15 pointer-events-none"
          style={{ backgroundColor: luxurySector.dot }}
        />
        <div className="absolute inset-0 bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:28px_28px] opacity-70 pointer-events-none" />
      </div>

      {/* TOP HEADER: MINIMALIST STATION TELEMETRY & BRANCH SELECTOR */}
      <header className="relative z-20 w-full px-4 sm:px-8 py-3 border-b border-white/10 bg-[#090D18]/80 backdrop-blur-md flex items-center justify-between gap-3">
        {/* Left Telemetry: Time & Date */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-mono font-bold text-slate-300">
            <Clock className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span dir="ltr" className="tracking-wider text-white font-black">{timeFormattedStr}</span>
            <span className="text-slate-600 hidden sm:inline">|</span>
            <span className="text-[11px] font-sans text-slate-300 hidden sm:inline">{gregorianDateStr}</span>
          </div>

          <div className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-mono font-bold">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>محطة أوفلاين نشطة (100%)</span>
          </div>
        </div>

        {/* Center / Right: Branch Selection & Official Links */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Branch Pill Dropdown */}
          <div className="inline-flex items-center gap-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-1.5 text-xs font-black text-white transition">
            <MapPin className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            {branches.length > 1 ? (
              <select
                value={activeBranch.id}
                onChange={(e) => {
                  const found = branches.find((b) => b.id === e.target.value);
                  if (found) onSelectBranch(found);
                }}
                className="bg-transparent border-none text-xs font-black text-white focus:outline-none cursor-pointer p-0"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id} className="text-slate-900 bg-white">
                    {b.name}
                  </option>
                ))}
              </select>
            ) : (
              <span>{activeBranch.name}</span>
            )}
          </div>

          {/* Official Website Link */}
          {onOpenLandingPage && (
            <button
              type="button"
              onClick={onOpenLandingPage}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white px-3 py-1.5 text-xs font-bold transition cursor-pointer"
              title="تصفح الموقع الرسمي للمنظومة"
            >
              <Globe className="h-3.5 w-3.5 text-cyan-400" />
              <span>الموقع الرسمي</span>
            </button>
          )}

          {/* License Status Badge */}
          {onOpenLicenseModal && (
            <button
              type="button"
              onClick={onOpenLicenseModal}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black transition cursor-pointer ${
                licenseState?.isActivated ?? isDeviceActivated
                  ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30'
              }`}
            >
              <Key className="h-3 w-3 text-amber-400" />
              <span>
                {!(licenseState?.isActivated ?? isDeviceActivated)
                  ? 'الترخيص التجريبي'
                  : licenseState?.expiresAt === null || licenseState?.licenseDaysLeft === null
                  ? 'ترخيص دائم ✓'
                  : `مرخص (${licenseState?.licenseDaysLeft} يوم)`}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* =========================================================================
          HERO CENTERED ENTERPRISE KIOSK CARD (Toast POS & Square Ergonomics)
         ========================================================================= */}
      <main className="relative z-10 flex-1 w-full max-w-xl mx-auto px-4 py-6 sm:py-8 flex flex-col justify-center items-center">
        <div className="w-full rounded-3xl bg-[#0D1424]/95 border border-white/10 p-5 sm:p-7 shadow-[0_25px_70px_rgba(0,0,0,0.7)] backdrop-blur-2xl relative overflow-hidden">
          
          {/* Subtle Sector Accent Hairline */}
          <div
            className="absolute top-0 right-0 left-0 h-1.5"
            style={{
              backgroundImage: `linear-gradient(90deg, ${activityTheme.primaryHex}, ${luxurySector.dot})`,
            }}
          />

          {/* KIOSK BRAND HEADER */}
          <div className="flex flex-col items-center text-center pb-5 border-b border-white/10">
            <div className="flex items-center justify-center gap-3 mb-2">
              <AppLogo size="md" theme="white" />
              <div className="h-6 w-px bg-white/15" />
              <span
                className={`inline-flex items-center gap-1.5 rounded-xl bg-[#090D16] border ${luxurySector.border} px-2.5 py-1 text-[11px] font-black text-white shadow-xs`}
              >
                <span>{luxurySector.icon}</span>
                <span>{luxurySector.nameAr}</span>
                <span
                  className="h-1.5 w-1.5 rounded-full animate-pulse"
                  style={{ backgroundColor: luxurySector.dot }}
                />
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              {cafeName || brandInfo.nameAr}
            </h1>
            <p className="text-[11px] font-bold text-slate-400 mt-0.5">
              منظومة الكاشير السحابية الفائقة · {activeBranch.name}
            </p>

            {/* ROLE MODE SWITCHER (Cashier Shift vs Administration) */}
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#070A14] border border-white/10 w-full max-w-sm mt-4">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('cashier_pin');
                  setErrorMsg('');
                }}
                className={`py-2 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  authMode === 'cashier_pin'
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ShoppingCart className="h-3.5 w-3.5 text-emerald-300" />
                <span>دخول الكاشير (الوردية)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthMode('admin_master');
                  setErrorMsg('');
                }}
                className={`py-2 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  authMode === 'admin_master'
                    ? 'bg-gradient-to-r from-amber-600 to-amber-700 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
                <span>لوحة الإدارة والمالك</span>
              </button>
            </div>
          </div>

          {/* STATUS / NOTIFICATION BANNERS */}
          {errorMsg && (
            <div className="my-3 p-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-black flex items-center gap-2 animate-pulse">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {savedToast && (
            <div className="my-3 p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-black flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>{savedToast}</span>
            </div>
          )}

          {isTemporaryBreakLock && (
            <div className="my-3 p-3 rounded-2xl bg-amber-950/60 border border-amber-500/30 text-amber-200 text-xs font-bold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PauseCircle className="h-4 w-4 text-amber-400 shrink-0" />
                <span>الوردية مقفولة مؤقتاً للاستراحة ({lockedCashierName})</span>
              </div>
              <span className="text-[10px] bg-amber-500/20 px-2 py-0.5 rounded text-amber-300 font-mono">
                Locked Shift
              </span>
            </div>
          )}

          {lastClosedShiftMessage && !isTemporaryBreakLock && (
            <div className="my-3 p-3 rounded-2xl bg-emerald-950/60 border border-emerald-500/30 text-emerald-200 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span className="leading-snug">{lastClosedShiftMessage}</span>
            </div>
          )}

          {isPosDeviceRemotelyDeactivated && (
            <div className="my-3 p-4 rounded-2xl bg-rose-950/70 border border-rose-500/40 text-rose-200 space-y-3">
              <div className="text-xs font-black flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping" />
                <span>هذا الجهاز موقوف مؤقتاً من قِبل الإدارة</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  dir="ltr"
                  maxLength={5}
                  value={deviceCodeInput}
                  onChange={(e) => setDeviceCodeInput(e.target.value)}
                  placeholder="84920"
                  className="flex-1 rounded-xl bg-black/40 border border-rose-500/40 px-3 py-2 text-center font-mono font-black text-sm tracking-widest text-white focus:outline-none"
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
                      triggerError('كود تفعيل الجهاز غير صحيح');
                    }
                  }}
                  className="rounded-xl bg-rose-600 hover:bg-rose-500 text-white px-4 py-2 text-xs font-black transition cursor-pointer"
                >
                  تفعيل
                </button>
              </div>
            </div>
          )}

          {/* =====================================================================
              MODE A: CASHIER TOUCH PIN KIOSK (Toast POS & Square Style)
             ===================================================================== */}
          {authMode === 'cashier_pin' && (
            <div className="pt-3 space-y-4">
              
              {/* 1. CASHIER AVATAR CHIPS CAROUSEL */}
              {!isTemporaryBreakLock && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 px-1">
                    <span>اختر الكاشير / موظف النقطة:</span>
                    <span className="text-[10px] text-slate-500">{employees.length} موظف مسجل</span>
                  </div>

                  <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                    {employees.length > 0 ? (
                      employees.map((emp) => {
                        const isSelected = selectedCashier.name === emp.name;
                        return (
                          <button
                            key={emp.id}
                            type="button"
                            onClick={() => {
                              playKeypadTick();
                              setSelectedCashier({ id: emp.id, name: emp.name, username: emp.username });
                              setPinDigits('');
                              setErrorMsg('');
                            }}
                            className={`px-3 py-2 rounded-2xl text-xs font-black shrink-0 transition flex items-center gap-2 border cursor-pointer ${
                              isSelected
                                ? 'bg-gradient-to-r from-emerald-600/30 to-teal-600/30 border-emerald-400 text-white shadow-md ring-1 ring-emerald-400'
                                : 'bg-[#090D18] hover:bg-white/5 border-white/10 text-slate-300'
                            }`}
                          >
                            <div
                              className={`h-7 w-7 rounded-xl flex items-center justify-center text-xs font-black ${
                                isSelected
                                  ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm'
                                  : 'bg-white/10 text-slate-300'
                              }`}
                            >
                              {emp.name.charAt(0)}
                            </div>
                            <div className="text-right">
                              <div className="leading-tight">{emp.name}</div>
                              <div className="text-[9px] text-slate-400 font-normal">
                                {emp.role === 'branch_manager' ? 'مدير فرع' : 'كاشير'}
                              </div>
                            </div>
                          </button>
                        );
                      })
                    ) : (
                      <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-black text-slate-200">
                        {loginMeta.defaultCashierDisplay}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 2. OPENING FLOAT COMPACT STRIP (Clean & Non-Intrusive) */}
              {!isTemporaryBreakLock && (
                <div className="p-2.5 rounded-2xl bg-[#070A14] border border-white/10 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center font-bold">
                      <Wallet className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <span className="font-bold text-slate-300 block text-[11px]">
                        عهدة بداية الدرج:
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={openingFloatInput}
                      onChange={(e) => setOpeningFloatInput(e.target.value)}
                      className="w-20 rounded-xl bg-[#090D18] border border-white/15 px-2 py-1 text-center font-mono font-black text-sm text-amber-300 focus:outline-none focus:border-amber-400"
                    />
                    <span className="text-[10px] text-slate-400 font-bold">ج.م</span>

                    {/* Quick +100/+200 chips */}
                    <div className="hidden sm:flex items-center gap-1 mr-1">
                      {[100, 200, 500].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => handleAddFloatAmount(amt)}
                          className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-mono font-bold text-slate-300 hover:text-white transition cursor-pointer"
                        >
                          +{amt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 3. TACTILE GLOWING PIN DOTS INDICATOR */}
              <div className="text-center py-2">
                <div className="text-[11px] font-bold text-slate-400 mb-2">
                  أدخل رمز المرور السري (4 أرقام)
                </div>
                <div
                  className={`inline-flex items-center justify-center gap-3.5 px-6 py-3 rounded-2xl bg-[#070A14] border border-white/10 shadow-inner ${
                    isPinShaking ? 'animate-shake border-rose-500 bg-rose-950/20' : ''
                  }`}
                >
                  {[0, 1, 2, 3].map((index) => {
                    const isFilled = pinDigits.length > index;
                    return (
                      <div
                        key={index}
                        className={`h-4.5 w-4.5 rounded-full transition-all duration-200 ${
                          isFilled
                            ? 'bg-emerald-400 scale-125 shadow-[0_0_14px_#34d399]'
                            : 'bg-slate-800 border border-slate-700'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* 4. HARDWARE-GRADE TACTILE TOUCH KEYPAD (3x4 Grid) */}
              <div className="max-w-[320px] mx-auto grid grid-cols-3 gap-2.5 sm:gap-3">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => handlePinDigitPress(digit)}
                    className="h-13 sm:h-14 rounded-2xl bg-gradient-to-b from-[#18233C] to-[#10192C] hover:from-[#223254] hover:to-[#16223B] active:scale-95 border border-white/10 text-xl font-mono font-black text-white shadow-md flex items-center justify-center transition cursor-pointer select-none"
                  >
                    {digit}
                  </button>
                ))}

                {/* Clear (C) */}
                <button
                  type="button"
                  onClick={handlePinClear}
                  className="h-13 sm:h-14 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 active:scale-95 border border-rose-500/30 text-rose-300 font-black text-xs transition flex items-center justify-center cursor-pointer select-none"
                >
                  مسح C
                </button>

                {/* Zero */}
                <button
                  type="button"
                  onClick={() => handlePinDigitPress('0')}
                  className="h-13 sm:h-14 rounded-2xl bg-gradient-to-b from-[#18233C] to-[#10192C] hover:from-[#223254] hover:to-[#16223B] active:scale-95 border border-white/10 text-xl font-mono font-black text-white shadow-md flex items-center justify-center transition cursor-pointer select-none"
                >
                  0
                </button>

                {/* Backspace */}
                <button
                  type="button"
                  onClick={handlePinBackspace}
                  className="h-13 sm:h-14 rounded-2xl bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 text-slate-300 hover:text-white transition flex items-center justify-center cursor-pointer select-none"
                  title="حذف رقم"
                >
                  <Delete className="h-5 w-5" />
                </button>
              </div>

              {/* 5. PRIMARY UNLOCK ACTION BUTTON */}
              <div className="max-w-[320px] mx-auto pt-1 space-y-2">
                <button
                  type="button"
                  onClick={() => verifyAndSubmitPin(pinDigits)}
                  disabled={pinDigits.length === 0}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 transition active:scale-98 cursor-pointer"
                >
                  <LogIn className="h-4 w-4" />
                  <span>بدء الوردية ودخول الكاشير (Enter)</span>
                </button>

                {/* Direct Kitchen / KDS Entry Shortcut (Restaurant / Cafe / Bakery) */}
                {canDirectOpenKds && dedicatedMode !== 'admin' && (
                  <button
                    type="button"
                    onClick={handleOpenKdsDirect}
                    className="w-full py-2 px-3 rounded-xl bg-orange-600/15 hover:bg-orange-600/25 border border-orange-500/30 text-orange-200 hover:text-white flex items-center justify-between text-xs font-bold transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <ChefHat className="h-3.5 w-3.5 text-orange-400" />
                      <span>دخول شاشة المطبخ والشيف (KDS) مباشرة</span>
                    </div>
                    <ChevronLeft className="h-3.5 w-3.5 text-orange-400" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* =====================================================================
              MODE B: MASTER OWNER & ADMIN CONSOLE
             ===================================================================== */}
          {authMode === 'admin_master' && (
            <form onSubmit={handleAdminSubmit} className="pt-4 space-y-4 max-w-sm mx-auto">
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs font-bold space-y-1">
                <div className="font-black text-amber-300 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-amber-400" />
                  <span>بوابة المالك والإدارة المركزية</span>
                </div>
                <p className="text-[11px] text-amber-200/80 leading-relaxed">
                  تمنحك صلاحية كاملة على الأرباح الصافية، المصروفات، تعديل الأسعار، وتقارير الفروع.
                </p>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-300 mb-1.5">
                  اسم المستخدم أو البريد:
                </label>
                <div className="relative">
                  <User className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    autoComplete="username"
                    value={adminUsername}
                    onChange={(e) => {
                      setAdminUsername(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="اسم المستخدم (admin)"
                    className="w-full rounded-2xl bg-[#070A14] border border-white/15 pr-10 pl-4 py-2.5 text-sm font-bold text-white focus:outline-none focus:border-amber-400 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-300 mb-1.5">
                  كلمة المرور السرية:
                </label>
                <div className="relative">
                  <Lock className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type={showAdminPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={adminPassword}
                    onChange={(e) => {
                      setAdminPassword(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="أدخل كلمة المرور..."
                    className="w-full rounded-2xl bg-[#070A14] border border-white/15 pr-10 pl-10 py-2.5 text-sm font-black text-white focus:outline-none focus:border-amber-400 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword(!showAdminPassword)}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1 cursor-pointer"
                  >
                    {showAdminPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-xl shadow-amber-950/40 transition active:scale-98 cursor-pointer mt-4"
              >
                <LogIn className="h-4 w-4" />
                <span>دخول لوحة تحكم المالك</span>
              </button>
            </form>
          )}

          {/* HARDWARE STATION TELEMETRY FOOTER */}
          <div className="pt-4 mt-5 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400 font-bold">
            <div className="flex items-center gap-1.5">
              <MonitorCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span dir="ltr" className="font-mono text-slate-300">{deviceSerial}</span>
            </div>
            <div
              onClick={handleSecretFooterTap}
              className="hover:text-amber-400 transition cursor-pointer select-none text-[10px] text-slate-500"
              title="اضغط 5 مرات لفتح بوابة المطور والترخيص"
            >
              حِسبة POS Pro v2.6
            </div>
          </div>
        </div>

        {/* BOTTOM EXTERNAL LINKS & DEVELOPER SUPPORT */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-xs font-bold text-slate-400">
          <a
            href="tel:01151586158"
            className="flex items-center gap-1 text-slate-300 hover:text-emerald-400 transition"
          >
            <PhoneCall className="h-3 w-3 text-emerald-400 shrink-0" />
            <span dir="ltr" className="font-mono font-black">01151586158</span>
            <span className="text-[10px] text-slate-500">(الدعم الفني والتعاقدات)</span>
          </a>

          <span className="text-slate-700 hidden sm:inline">·</span>

          <button
            type="button"
            onClick={() => setIsAboutModalOpen(true)}
            className="hover:text-amber-400 transition flex items-center gap-1 cursor-pointer"
          >
            <Info className="h-3.5 w-3.5 text-amber-400" />
            <span>عن المنظومة</span>
          </button>

          <span className="text-slate-700 hidden sm:inline">·</span>

          <button
            type="button"
            onClick={() => setIsPrivacyModalOpen(true)}
            className="hover:text-slate-200 transition flex items-center gap-1 cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
            <span>الأمان والخصوصية</span>
          </button>
        </div>
      </main>

      {/* FOOTER SIGNATURE & SECRET TAP AREA */}
      <footer
        onClick={handleSecretFooterTap}
        className="relative z-20 text-center py-2.5 text-[10px] font-bold text-slate-500 select-none hover:text-slate-400 transition cursor-pointer"
      >
        منظومة حِسبة الذكية لنقاط البيع وإدارة الأعمال · تصميم وبرمجة: م. محمد نبيل (01151586158)
      </footer>

      {/* SALES & SUPPORT MODAL */}
      {isAboutModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-sm overflow-y-auto"
          dir="rtl"
          onClick={() => setIsAboutModalOpen(false)}
        >
          <div
            className="w-full max-w-5xl rounded-3xl bg-[#0F172A] border border-white/15 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#1E293B] border-b border-white/10 px-6 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Info className="h-5 w-5 text-amber-400 shrink-0" />
                <span className="text-sm sm:text-base font-black">
                  عن منظومة حِسبة الذكية — إدارة المبيعات، التعاقدات والدعم الفني
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsAboutModalOpen(false)}
                className="h-8 w-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition cursor-pointer shrink-0"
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

      {/* PRIVACY MODAL */}
      <PrivacyAndPlayStoreModal
        isOpen={isPrivacyModalOpen}
        onClose={() => setIsPrivacyModalOpen(false)}
        initialTab="privacy"
        showPlayStoreGuideTab={false}
      />

      {/* OFFLINE INDICATOR */}
      <OfflineIndicator />
    </div>
  );
};
