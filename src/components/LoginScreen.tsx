import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  AlertCircle,
  MapPin,
  PauseCircle,
  Key,
  CheckCircle2,
  Lock,
  Sparkles,
  User,
  Eye,
  EyeOff,
  LogIn,
  ShieldCheck,
  ShoppingCart,
  Coins,
  Delete,
  ChevronLeft,
  ChevronRight,
  Globe,
  Clock,
  Shield,
  BadgeCheck,
  Laptop,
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

  // Unified PIN State
  const [pinDigits, setPinDigits] = useState<string>('');
  const [openingFloatInput, setOpeningFloatInput] = useState<string>(
    String(lockedOpeningFloat ?? defaultOpeningFloat ?? 500)
  );
  const [isFloatEditorOpen, setIsFloatEditorOpen] = useState<boolean>(false);
  const [deviceCodeInput, setDeviceCodeInput] = useState<string>('');

  // Password-based manual login toggle (Optional modal or fallback for text password)
  const [showTextLoginForm, setShowTextLoginForm] = useState<boolean>(false);
  const [adminUsername, setAdminUsername] = useState<string>('admin');
  const [adminPassword, setAdminPassword] = useState<string>('');
  const [showAdminPassword, setShowAdminPassword] = useState<boolean>(false);

  const [errorMsg, setErrorMsg] = useState<string>('');
  const [savedToast, setSavedToast] = useState<string>('');
  const [isPinShaking, setIsPinShaking] = useState<boolean>(false);

  // Brute-force & Rate Limiting Protection Engine
  const [failedAttempts, setFailedAttempts] = useState<number>(() => {
    try {
      const saved = sessionStorage.getItem('hisba_auth_fails');
      return saved ? parseInt(saved, 10) || 0 : 0;
    } catch {
      return 0;
    }
  });

  const [lockoutRemaining, setLockoutRemaining] = useState<number>(() => {
    try {
      const until = sessionStorage.getItem('hisba_auth_lockout_until');
      if (until) {
        const diffSec = Math.ceil((parseInt(until, 10) - Date.now()) / 1000);
        return diffSec > 0 ? diffSec : 0;
      }
    } catch {}
    return 0;
  });

  // Countdown timer for lockout
  useEffect(() => {
    if (lockoutRemaining <= 0) return;
    const interval = setInterval(() => {
      setLockoutRemaining((prev) => {
        if (prev <= 1) {
          try {
            sessionStorage.removeItem('hisba_auth_lockout_until');
          } catch {}
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutRemaining]);

  // Modals
  const [isAboutModalOpen, setIsAboutModalOpen] = useState<boolean>(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState<boolean>(false);

  // Secret 5-tap developer portal trigger on brand logo (discreet engineer access)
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
    }, 1500);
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

  /**
   * SMART UNIFIED PIN ROUTING ENGINE:
   * Accepts any valid PIN (Admin, Manager, or Cashier) and automatically routes
   * the user to the correct role and workspace instantly without double prompts.
   */
  const verifyAndSubmitPin = useCallback((inputPin: string) => {
    if (lockoutRemaining > 0) {
      triggerError(`تم تجميد لوحة الدخول مؤقتاً لحماية النظام (${lockoutRemaining} ثانية)`);
      return;
    }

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

    const onAuthSuccess = () => {
      try {
        sessionStorage.removeItem('hisba_auth_fails');
        sessionStorage.removeItem('hisba_auth_lockout_until');
      } catch {}
      setFailedAttempts(0);
      setLockoutRemaining(0);
    };

    const matchesAdminPass = verifyPinInput(cleanPin, adminPin, 'admin');
    const matchesManagerPass = verifyPinInput(cleanPin, managerPin, 'manager');
    const matchesCashierPass = verifyPinInput(cleanPin, cashierPin, 'cashier');

    // 1. Direct Admin PIN entered -> Route directly to Admin Dashboard (or POS if locked to POS)
    if (matchesAdminPass) {
      onAuthSuccess();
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

      // Route directly to Admin Dashboard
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

    // 2. Direct Manager PIN entered -> Route directly to Manager Dashboard or POS
    if (matchesManagerPass) {
      onAuthSuccess();
      const finalManagerName =
        isTemporaryBreakLock && lockedCashierName
          ? lockedCashierName
          : 'مدير الفرع المناوب';
      if (onLoginSuccess) {
        onLoginSuccess({
          role: 'manager',
          cashierName: finalManagerName,
          openingFloat: resolvedFloat,
          targetTab: dedicatedMode === 'pos' ? 'pos' : 'dashboard',
        });
      } else if (onLoginAsCashier) {
        onLoginAsCashier(finalManagerName, resolvedFloat, activeBranch);
      }
      return;
    }

    // 3. Check matched employee in database by custom password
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

      if (isEmpPassValid) {
        onAuthSuccess();
        const resolvedRole: UserRole =
          matchedEmployee.role === 'branch_manager'
            ? 'manager'
            : matchedEmployee.role === 'accountant'
            ? 'accountant'
            : 'cashier';
        
        if (onLoginSuccess) {
          onLoginSuccess({
            role: resolvedRole,
            cashierName: matchedEmployee.name,
            openingFloat: resolvedFloat,
            targetTab: resolvedRole === 'accountant' ? 'reports' : resolvedRole === 'manager' ? 'dashboard' : 'pos',
          });
        } else if (onLoginAsCashier) {
          onLoginAsCashier(matchedEmployee.name, resolvedFloat, activeBranch);
        }
        return;
      }
    }

    // 4. Fallback standard Cashier PIN match
    if (matchesCashierPass) {
      onAuthSuccess();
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

    // Rate Limiting Failure Throttle
    const nextFails = failedAttempts + 1;
    setFailedAttempts(nextFails);
    try {
      sessionStorage.setItem('hisba_auth_fails', String(nextFails));
    } catch {}

    if (nextFails >= 5) {
      const penaltySeconds = nextFails >= 10 ? 300 : nextFails >= 7 ? 60 : 30;
      const unlockAt = Date.now() + penaltySeconds * 1000;
      try {
        sessionStorage.setItem('hisba_auth_lockout_until', String(unlockAt));
      } catch {}
      setLockoutRemaining(penaltySeconds);
      triggerError(`تم تجميد لوحة الدخول مؤقتاً لمدة ${penaltySeconds} ثانية لمنع هجمات التخمين`);
    } else {
      const remainingAttempts = 5 - nextFails;
      triggerError(`رمز PIN غير صحيح — يتبقى ${remainingAttempts} محاولات قبل الإيقاف المؤقت`);
    }
    setPinDigits('');
  }, [
    lockoutRemaining,
    failedAttempts,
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
    onLoginAsOwner,
    activeBranch,
    lockedCashierName,
    loginMeta.defaultCashierDisplay,
  ]);

  // Tactile PIN Pad Handler
  const handlePinDigitPress = useCallback((digit: string) => {
    if (lockoutRemaining > 0) return;
    playKeypadTick();
    setErrorMsg('');
    setPinDigits((prev) => {
      if (prev.length >= 6) return prev;
      const nextPin = prev + digit;
      if (nextPin.length === 4) {
        setTimeout(() => verifyAndSubmitPin(nextPin), 100);
      }
      return nextPin;
    });
  }, [lockoutRemaining, verifyAndSubmitPin]);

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

  // Global Keyboard Listener for PIN & Function Keys
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (showTextLoginForm) return;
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
  }, [showTextLoginForm, handlePinDigitPress, pinDigits, verifyAndSubmitPin]);

  // Handle Form Submit for Text-based credentials
  const handleAdminTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const typedUser = adminUsername.trim().toLowerCase();
    const cleanPass = adminPassword.trim();

    if (!cleanPass) {
      triggerError('يرجى إدخال كلمة المرور');
      return;
    }

    // Developer Master Credentials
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
    if (matchesAdminPass) {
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

  // Time formatting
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
      className="min-h-screen w-full bg-[#F8FAFC] text-slate-900 flex flex-col justify-between select-none relative overflow-x-hidden font-sans"
      dir="rtl"
    >
      {/* TOP HEADER: HIGH-CONTRAST DAYLIGHT FINTECH BAR */}
      <header className="relative z-20 w-full px-4 sm:px-8 py-3 border-b border-slate-200/90 bg-white/95 backdrop-blur-md flex items-center justify-between gap-3 shadow-xs">
        {/* Left Telemetry: Time & Status */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-bold text-slate-700">
            <Clock className="h-3.5 w-3.5 text-teal-700 shrink-0" />
            <span dir="ltr" className="tracking-wider text-slate-900 font-black tabular-nums">
              {timeFormattedStr}
            </span>
            <span className="text-slate-300 hidden sm:inline">|</span>
            <span className="text-[11px] font-sans text-slate-600 hidden sm:inline">
              {gregorianDateStr}
            </span>
          </div>

          <div className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
            <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
            <span>محطة أوفلاين نشطة (100%)</span>
          </div>
        </div>

        {/* Center / Right: Branch Selection & Official Links */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Branch Pill Dropdown */}
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 border border-slate-200 px-3 py-1.5 text-xs font-black text-slate-800 transition">
            <MapPin className="h-3.5 w-3.5 text-teal-700 shrink-0" />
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 px-2.5 sm:px-3 py-1.5 text-xs font-black transition cursor-pointer"
              title="تصفح الموقع الرسمي والكتالوج التعريفي للمنظومة"
            >
              <Globe className="h-3.5 w-3.5 text-sky-700 shrink-0" />
              <span>الموقع الإلكتروني</span>
            </button>
          )}

          {/* License Status Badge */}
          {onOpenLicenseModal && (
            <button
              type="button"
              onClick={onOpenLicenseModal}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black transition cursor-pointer ${
                licenseState?.isActivated ?? isDeviceActivated
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300'
              }`}
            >
              <Key className="h-3.5 w-3.5 text-amber-600" />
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
          MAIN ERGONOMIC KIOSK HUB (Daylight Fintech Canvas)
         ========================================================================= */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 py-6 sm:py-10 flex flex-col justify-center items-center">
        <div className="w-full rounded-3xl bg-white border border-slate-200/90 shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          
          {/* RIGHT PANEL: STATION CONTEXT & SHIFT SETUP (5 Cols) */}
          <div className="lg:col-span-5 bg-gradient-to-br from-slate-50 via-white to-slate-50 p-6 sm:p-8 border-b lg:border-b-0 lg:border-l border-slate-200/80 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              {/* Brand Header */}
              <div className="flex items-center gap-3">
                <div
                  onClick={handleSecretFooterTap}
                  className="cursor-pointer transition-transform active:scale-95"
                  title="نظام حِسبة لإدارة المنشآت التجارية"
                >
                  <AppLogo size="md" theme="crimson" />
                </div>
                <div>
                  <h1 className="text-lg sm:text-xl font-black text-slate-900">
                    {cafeName || brandInfo.nameAr}
                  </h1>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 mt-0.5">
                    <span>{luxurySector.icon}</span>
                    <span>{luxurySector.nameAr}</span>
                    <span>•</span>
                    <span>{activeBranch.name}</span>
                  </div>
                </div>
              </div>

              {/* Status / Temporary Break Banner */}
              {isTemporaryBreakLock ? (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold space-y-1">
                  <div className="flex items-center gap-1.5 font-black text-amber-950">
                    <PauseCircle className="h-4 w-4 text-amber-600" />
                    <span>الوردية مقفولة مؤقتاً للاستراحة</span>
                  </div>
                  <p className="text-[11px] text-amber-800">
                    جلسة الكاشير <strong>({lockedCashierName})</strong> محفوظة بكامل بياناتها. أدخل الـ PIN لاستئناف البيع فوراً.
                  </p>
                </div>
              ) : lastClosedShiftMessage ? (
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>{lastClosedShiftMessage}</span>
                </div>
              ) : null}

              {/* Cashier / Employee Selector (Chips) */}
              {!isTemporaryBreakLock && (
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-700 block">
                    كاشير النقطة / الوردية الحالية:
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {employees.slice(0, 4).map((emp) => {
                      const isSelected = selectedCashier.name === emp.name;
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => {
                            setSelectedCashier({ id: emp.id, name: emp.name, username: emp.username });
                            setErrorMsg('');
                          }}
                          className={`p-2.5 rounded-xl border text-right transition cursor-pointer flex items-center gap-2 ${
                            isSelected
                              ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-sm'
                              : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200'
                          }`}
                        >
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs ${
                              isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {emp.name.charAt(0)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-black truncate">{emp.name}</div>
                            <div
                              className={`text-[10px] truncate ${
                                isSelected ? 'text-teal-100' : 'text-slate-500'
                              }`}
                            >
                              {emp.role === 'branch_manager' ? 'مدير فرع' : 'كاشير'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Opening Float Pill (العهدة الافتتاحية) */}
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-black text-slate-700 flex items-center gap-1.5">
                    <Coins className="h-4 w-4 text-amber-600" />
                    <span>العهدة النقدية الافتتاحية في الدرج:</span>
                  </span>
                  <span className="font-mono font-black text-[#0F4C5C] text-sm tabular-nums">
                    {openingFloatInput} ج.م
                  </span>
                </div>
                {!isTemporaryBreakLock && (
                  <div className="flex items-center gap-1.5 pt-1 border-t border-slate-100">
                    <span className="text-[10px] font-bold text-slate-500">إضافة سريعة:</span>
                    {[100, 200, 500].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => handleAddFloatAmount(amt)}
                        className="py-1 px-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[10px] font-mono font-bold text-slate-800 transition active:scale-95 cursor-pointer"
                      >
                        +{amt}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setOpeningFloatInput('0')}
                      className="py-1 px-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[10px] font-bold text-rose-600 transition active:scale-95 cursor-pointer mr-auto"
                    >
                      تصفير
                    </button>
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* LEFT PANEL: SMART UNIFIED PIN PAD (7 Cols) */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-5 bg-white">
            <div>
              {/* Title & Unified Intelligent Router Badge */}
              <div className="text-center pb-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-[#0F4C5C] text-xs font-black mb-2">
                  <BadgeCheck className="h-3.5 w-3.5 text-teal-700" />
                  <span>لوحة تسجيل الدخول الذكية الموحدة (Smart Router)</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                  أدخل رمز الدخول (PIN)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  الرمز يحدد صلاحيتك آلياً (كاشير، مدير، أو مالك المنظومة) دون الحاجة لإعادة كتابته
                </p>
              </div>

              {/* Status & Error Alerts */}
              {errorMsg && (
                <div className="my-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-black flex items-center gap-2 animate-shake">
                  <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Lockout Security Banner */}
              {lockoutRemaining > 0 && (
                <div className="my-2 p-3.5 rounded-2xl bg-rose-50 border-2 border-rose-300 text-center space-y-1.5 animate-pulse">
                  <div className="flex items-center justify-center gap-1.5 text-rose-700 font-black text-xs">
                    <Lock className="w-4 h-4" />
                    <span>تم تجميد لوحة الدخول مؤقتاً لحماية النظام</span>
                  </div>
                  <p className="text-[11px] text-rose-600 font-bold">
                    تم رصد محاولات متكررة غير صحيحة. يرجى الانتظار:
                  </p>
                  <div className="text-2xl font-mono font-black text-rose-700">
                    {lockoutRemaining} ثانية
                  </div>
                </div>
              )}

              {/* 4-Digit Visual PIN Indicators */}
              <div className="my-3 flex flex-col items-center justify-center">
                <div
                  className={`flex items-center justify-center gap-3.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 ${
                    isPinShaking ? 'animate-shake' : ''
                  }`}
                >
                  {[0, 1, 2, 3].map((idx) => {
                    const isFilled = pinDigits.length > idx;
                    return (
                      <div
                        key={idx}
                        className={`h-5 w-5 rounded-full transition-all duration-150 ${
                          isFilled
                            ? 'bg-[#0F4C5C] scale-125 shadow-sm'
                            : 'bg-white border-2 border-slate-300'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="text-[10px] text-slate-400 font-bold mt-1.5">
                  يدعم الكيبورد الفيزيائي (Numpad) وشاشات اللمس
                </span>
              </div>

              {/* Hardware-Grade Tactile Touch Keypad (3x4 Grid) */}
              <div className="max-w-[300px] mx-auto grid grid-cols-3 gap-2 sm:gap-2.5">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    disabled={lockoutRemaining > 0}
                    onClick={() => handlePinDigitPress(digit)}
                    className={`h-14 sm:h-15 rounded-2xl bg-slate-50 hover:bg-slate-100 active:scale-95 border border-slate-200 text-2xl font-mono font-black text-slate-900 shadow-2xs flex items-center justify-center transition select-none ${
                      lockoutRemaining > 0 ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                    }`}
                  >
                    {digit}
                  </button>
                ))}

                {/* Clear (C) */}
                <button
                  type="button"
                  disabled={lockoutRemaining > 0}
                  onClick={handlePinClear}
                  className={`h-14 sm:h-15 rounded-2xl bg-rose-50 hover:bg-rose-100 active:scale-95 border border-rose-200 text-rose-700 font-black text-xs transition flex items-center justify-center select-none ${
                    lockoutRemaining > 0 ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  مسح C
                </button>

                {/* Zero */}
                <button
                  type="button"
                  disabled={lockoutRemaining > 0}
                  onClick={() => handlePinDigitPress('0')}
                  className={`h-14 sm:h-15 rounded-2xl bg-slate-50 hover:bg-slate-100 active:scale-95 border border-slate-200 text-2xl font-mono font-black text-slate-900 shadow-2xs flex items-center justify-center transition select-none ${
                    lockoutRemaining > 0 ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  0
                </button>

                {/* Backspace */}
                <button
                  type="button"
                  disabled={lockoutRemaining > 0}
                  onClick={handlePinBackspace}
                  className={`h-14 sm:h-15 rounded-2xl bg-slate-100 hover:bg-slate-200 active:scale-95 border border-slate-200 text-slate-700 transition flex items-center justify-center select-none ${
                    lockoutRemaining > 0 ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                  title="حذف رقم"
                >
                  <Delete className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="max-w-[300px] mx-auto w-full space-y-2 pt-2">
              <button
                type="button"
                onClick={() => verifyAndSubmitPin(pinDigits)}
                disabled={pinDigits.length === 0}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-l from-[#0F4C5C] to-[#159A9C] hover:from-[#0B3A46] hover:to-[#0F4C5C] disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-sm flex items-center justify-center gap-2 shadow-md shadow-[#0F4C5C]/20 transition active:scale-98 cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                <span>دخول النظام المباشر (Enter)</span>
              </button>

              {/* Text login toggle button */}
              <button
                type="button"
                onClick={() => setShowTextLoginForm((prev) => !prev)}
                className="w-full py-2 text-center text-xs font-bold text-slate-500 hover:text-slate-800 transition cursor-pointer"
              >
                {showTextLoginForm ? '✕ إخفاء الدخول بكلمة المرور' : '🔑 أو الدخول بكلمة المرور النصية للإدارة'}
              </button>
            </div>
          </div>
        </div>

        {/* Text Login Modal / Accordion when toggled */}
        {showTextLoginForm && (
          <form
            onSubmit={handleAdminTextSubmit}
            className="w-full max-w-md mt-4 p-5 rounded-2xl bg-white border border-slate-200 shadow-lg space-y-3 animate-shake"
          >
            <div className="text-xs font-black text-slate-800 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-teal-700" />
              <span>تسجيل الدخول النصي (للمدير أو المطور)</span>
            </div>
            <div>
              <input
                type="text"
                value={adminUsername}
                onChange={(e) => setAdminUsername(e.target.value)}
                placeholder="اسم المستخدم (admin)"
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900"
              />
            </div>
            <div className="relative">
              <input
                type={showAdminPassword ? 'text' : 'password'}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="كلمة المرور..."
                className="w-full rounded-xl bg-slate-50 border border-slate-200 pr-3 pl-10 py-2 text-xs font-bold text-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowAdminPassword(!showAdminPassword)}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 p-1 cursor-pointer"
              >
                {showAdminPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0F4C5C] text-white font-black text-xs cursor-pointer hover:bg-[#0B3A46]"
            >
              تأكيد الدخول
            </button>
          </form>
        )}
      </main>

      {/* FOOTER: SYSTEM COPYRIGHT & LEGAL */}
      <footer className="relative z-10 w-full px-4 sm:px-8 py-3 bg-white/80 border-t border-slate-200/90 text-center text-xs text-slate-500 font-bold flex flex-col sm:flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span>منظومة حِسبة لإدارة نقاط البيع والمحامص والمطاعم</span>
          <span>•</span>
          <span className="font-mono text-slate-600">v2.4 Enterprise</span>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <span>برمجة وتطوير: م. محمد نبيل</span>
          <span>•</span>
          <button
            type="button"
            onClick={() => setIsAboutModalOpen(true)}
            className="text-teal-700 hover:underline cursor-pointer"
          >
            عن المنظومة
          </button>
        </div>
      </footer>

      {/* About Modal */}
      {isAboutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 relative border border-slate-200 shadow-2xl">
            <button
              type="button"
              onClick={() => setIsAboutModalOpen(false)}
              className="absolute top-4 left-4 p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs cursor-pointer z-10"
            >
              ✕ إغلاق
            </button>
            <AboutSoftwareView
              softwareBrandId={softwareBrandId}
              deviceSerial={deviceSerial}
              storeName={cafeName}
              licenseState={licenseState}
              onOpenLicenseModal={onOpenLicenseModal}
              onOpenLandingPage={onOpenLandingPage}
            />
          </div>
        </div>
      )}
    </div>
  );
};
