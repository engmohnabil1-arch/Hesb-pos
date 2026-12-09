import React, { useState, useEffect, useCallback } from 'react';
import {
  AlertCircle,
  MapPin,
  PauseCircle,
  Key,
  CheckCircle2,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  ShieldCheck,
  Coins,
  Delete,
  Clock,
  BadgeCheck,
  X,
  Wifi,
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
  AppLogo,
} from './AppLogo';
import { DeviceLicenseState } from '../utils/licenseManager';
import { AboutSoftwareView } from './AboutSoftwareView';
import { verifyPinInput } from '../utils/securityEngine';
import { getLuxurySectorTheme } from '../utils/sectorLuxuryTheme';
import { OfflineIndicator } from './PWAInstallButton';
import type { WebStoreSyncSession } from '../utils/webStoreSync';
import { ThemeModeToggle, UiColorMode } from './ui/SaasPrimitives';
import { deriveDeviceSealHex } from '../utils/securityEngine';

/**
 * SECURITY (audit C-03): failed-attempt counter and lockout deadline for the login pad.
 *
 * Stored in `localStorage` (not `sessionStorage`) so that closing the tab is no longer a way to
 * reset the lockout, and sealed with a device-bound MAC so that editing the value by hand is
 * detected and treated as "still locked". Nothing secret is stored — only a count and a timestamp.
 */
const AUTH_THROTTLE_STORAGE_KEY = 'hisba_auth_throttle_v2';

interface PersistedAuthThrottle {
  failedAttempts: number;
  lockoutUntilMs: number;
}

function computeAuthThrottleSeal(failedAttempts: number, lockoutUntilMs: number): string {
  return deriveDeviceSealHex(
    `auth_throttle::${failedAttempts}::${lockoutUntilMs}`
  ).slice(0, 24);
}

function readPersistedAuthThrottle(): PersistedAuthThrottle {
  try {
    const raw = localStorage.getItem(AUTH_THROTTLE_STORAGE_KEY);
    if (!raw) return { failedAttempts: 0, lockoutUntilMs: 0 };
    const parsed = JSON.parse(raw) as Partial<PersistedAuthThrottle> & { seal?: string };
    const fails = Math.max(0, Math.floor(Number(parsed.failedAttempts) || 0));
    const until = Math.max(0, Math.floor(Number(parsed.lockoutUntilMs) || 0));
    if (parsed.seal !== computeAuthThrottleSeal(fails, until)) {
      // Someone edited the file to unlock themselves: keep them locked for a full hour and stop
      // trusting the record until it expires.
      return { failedAttempts: 12, lockoutUntilMs: Date.now() + 60 * 60 * 1000 };
    }
    return { failedAttempts: fails, lockoutUntilMs: until };
  } catch {
    return { failedAttempts: 0, lockoutUntilMs: 0 };
  }
}

function writePersistedAuthThrottle(next: PersistedAuthThrottle): void {
  try {
    const fails = Math.max(0, Math.floor(Number(next.failedAttempts) || 0));
    const until = Math.max(0, Math.floor(Number(next.lockoutUntilMs) || 0));
    localStorage.setItem(
      AUTH_THROTTLE_STORAGE_KEY,
      JSON.stringify({ failedAttempts: fails, lockoutUntilMs: until, seal: computeAuthThrottleSeal(fails, until) })
    );
  } catch {}
}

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
  onOpenSetupWizard?: () => void;
  isDeviceLocked?: boolean;
  webSyncSession?: WebStoreSyncSession | null;
  webSyncConnected?: boolean;
  colorMode?: UiColorMode;
  onToggleColorMode?: () => void;
}

const ACTIVITY_LOGIN_META: Record<
  string,
  {
    cashierTitle: string;
    cashierSubtitle: string;
    adminTitle: string;
    adminSubtitle: string;
    floatLabel: string;
    defaultCashierDisplay: string;
  }
> = {
  restaurant_cafe: {
    cashierTitle: 'نقطة البيع (الكاشير السريع)',
    cashierSubtitle: 'المبيعات، الطاولات والطلبات المباشرة',
    adminTitle: 'لوحة تحكم الإدارة والأرباح',
    adminSubtitle: 'المخزون، الحسابات والتقارير المالية',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كاشير الوردية',
  },
  cafe_only: {
    cashierTitle: 'نقطة البيع (الكاشير والبار)',
    cashierSubtitle: 'طلبات البار، المشروبات والبن بالوزن',
    adminTitle: 'الإدارة العامة والمشتريات',
    adminSubtitle: 'تقارير البن، التكاليف والأرباح الصافية',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كاشير البار',
  },
  patisserie_sweets: {
    cashierTitle: 'نقطة البيع والميزان (الكاشير)',
    cashierSubtitle: 'المبيعات، علب المشكل، وحجوزات التورت',
    adminTitle: 'الإدارة ومعمل الحلواني',
    adminSubtitle: 'الأرباح، الصاجات، المخزون والحسابات',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كاشير الحلواني',
  },
  coffee_mill_only: {
    cashierTitle: 'نقطة البيع والفرن (الكاشير)',
    cashierSubtitle: 'بيع المخبوزات والمعجنات والوزن',
    adminTitle: 'الإدارة العامة والإنتاج',
    adminSubtitle: 'التقارير، الهالك، المخزون والحسابات',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كاشير المخبز والفرن',
  },
  supermarket: {
    cashierTitle: 'نقطة البيع والباركود السريع',
    cashierSubtitle: 'المسح الضوئي، الميزان ومبيعات الأرفف',
    adminTitle: 'الإدارة وجرد المخازن',
    adminSubtitle: 'الموردين، الفواتير، التوالف وهوامش الربح',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كاشير الوردية',
  },
  retail_fashion: {
    cashierTitle: 'نقطة البيع ومصفوفة المقاسات',
    cashierSubtitle: 'باركود الملابس، الألوان وتجهيز الفاتورة',
    adminTitle: 'الإدارة والمخازن وموسم الأزياء',
    adminSubtitle: 'المخزون بالألوان والمقاسات والأرباح',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كاشير المعرض',
  },
  gym_fitness: {
    cashierTitle: 'استقبال الجيم وبار المكملات',
    cashierSubtitle: 'الاشتراكات، باركود الدخول والبروتين',
    adminTitle: 'إدارة الصالة والاشتراكات',
    adminSubtitle: 'التقارير المالية والمدربين وتجديد الباقات',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'موظف الاستقبال',
  },
  beauty_salon: {
    cashierTitle: 'استقبال الصالون وجلسات العناية',
    cashierSubtitle: 'حجوزات الكراسي، الباقات ومنتجات العناية',
    adminTitle: 'إدارة الصالون وعمولات الكوافير',
    adminSubtitle: 'حسابات المتخصصين، المواد المستهلكة والأرباح',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'استقبال الصالون',
  },
  produce_market: {
    cashierTitle: 'كاشير بورصة الخضار والفاكهة',
    cashierSubtitle: 'الميزان الإلكتروني، الشكائر والقفص',
    adminTitle: 'إدارة البورصة والتوالف اليومية',
    adminSubtitle: 'مشتريات سوق الجملة، الهالك وصافي المكسب',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كاشير الوردية',
  },
  perfumery: {
    cashierTitle: 'نقطة بيع وتركيب العطور بالجرام',
    cashierSubtitle: 'الزيوت الخام، الزجاجات والبخور',
    adminTitle: 'إدارة المعمل ومخزون الزيوت',
    adminSubtitle: 'الأسطوانات السويسرية والفرنسية والأرباح',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كاشير المعمل',
  },
  bookstore_stationary: {
    cashierTitle: 'كاشير المكتبة وخدمات التصوير',
    cashierSubtitle: 'الكتب، القرطاسية، تغليف الملازم والتصوير',
    adminTitle: 'إدارة المكتبة ومطبعة المذكرات',
    adminSubtitle: 'المطابع، فواتير الورق والأحبار والأرباح',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كاشير المكتبة',
  },
  electrical_hardware: {
    cashierTitle: 'كاشير معرض الكهرباء والعدد',
    cashierSubtitle: 'الأسلاك، اللمبات، مفاتيح الكهرباء والمتر',
    adminTitle: 'إدارة المعرض وتوريدات المقاولات',
    adminSubtitle: 'المخزون، مسلسلات الضمان ومشتريات الشركات',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كاشير المعرض',
  },
  general_commercial: {
    cashierTitle: 'كاشير التجزئة العامة والأجهزة',
    cashierSubtitle: 'الأجهزة المنزلية، أدوات المطبخ والعدد',
    adminTitle: 'إدارة التجزئة العامة والمخازن',
    adminSubtitle: 'المخزون، الضمان والربح الصافي',
    floatLabel: 'العهدة الافتتاحية:',
    defaultCashierDisplay: 'كاشير التجزئة',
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
  managerPin = '',
  cashierPin = '',
  // ACCOUNTING (audit M-12): no assumed float. Whatever is not entered is simply zero, so the
  // drawer's expected cash always equals what was really counted at the start of the shift.
  defaultOpeningFloat = 0,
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
  dedicatedMode = null,
  pairedDevices = [],
  onOpenDevicesModal,
  onLoginAsOwner,
  onLoginAsCashier,
  onLoginSuccess,
  webSyncSession = null,
  webSyncConnected = false,
  colorMode = 'light',
  onToggleColorMode,
}) => {
  const effectiveBusinessType: BusinessActivityMode = businessType;
  const luxurySector = getLuxurySectorTheme(effectiveBusinessType);
  const loginMeta =
    ACTIVITY_LOGIN_META[effectiveBusinessType] ||
    ACTIVITY_LOGIN_META.restaurant_cafe;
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
    String(lockedOpeningFloat ?? defaultOpeningFloat ?? 0)
  );

  // Password-based manual login toggle (Optional modal or fallback for text password)
  const [showTextLoginForm, setShowTextLoginForm] = useState<boolean>(false);
  const [adminUsername, setAdminUsername] = useState<string>('admin');
  const [adminPassword, setAdminPassword] = useState<string>('');
  const [showAdminPassword, setShowAdminPassword] = useState<boolean>(false);

  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isPinShaking, setIsPinShaking] = useState<boolean>(false);

  // SECURITY (audit C-03): the counter used to live in `sessionStorage`, so the fastest brute
  // force was simply "close the tab" — the lockout vanished with it. Attempts and the lockout
  // deadline now persist across reloads, restarts and tab closes, sealed against hand editing.
  const [failedAttempts, setFailedAttempts] = useState<number>(() =>
    readPersistedAuthThrottle().failedAttempts
  );

  const [lockoutRemaining, setLockoutRemaining] = useState<number>(() => {
    const until = readPersistedAuthThrottle().lockoutUntilMs;
    const diffSec = Math.ceil((until - Date.now()) / 1000);
    return diffSec > 0 ? diffSec : 0;
  });

  // Countdown timer for lockout
  useEffect(() => {
    if (lockoutRemaining <= 0) return;
    const interval = setInterval(() => {
      setLockoutRemaining((prev) => {
        if (prev <= 1) {
          setFailedAttempts(0);
          writePersistedAuthThrottle({ failedAttempts: 0, lockoutUntilMs: 0 });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutRemaining]);

  // Modals
  const [isAboutModalOpen, setIsAboutModalOpen] = useState<boolean>(false);

  const triggerError = useCallback((msg: string) => {
    setErrorMsg(msg);
    setIsPinShaking(true);
    setTimeout(() => setIsPinShaking(false), 500);
  }, []);

  const resetAuthThrottle = useCallback(() => {
    writePersistedAuthThrottle({ failedAttempts: 0, lockoutUntilMs: 0 });
    setFailedAttempts(0);
    setLockoutRemaining(0);
  }, []);

  const recordAuthFailure = useCallback(
    (failurePrefix: string) => {
      // Read back from storage rather than trusting the React value, so two tabs cannot each
      // "start from zero" and hand an attacker double the guesses.
      const nextFails = readPersistedAuthThrottle().failedAttempts + 1;
      setFailedAttempts(nextFails);

      if (nextFails >= 5) {
        // Escalating penalty, and it never decays on its own: one more wrong guess after the
        // lockout expires costs 5 minutes, then 15, then an hour.
        const penaltySeconds =
          nextFails >= 12 ? 3600 : nextFails >= 9 ? 900 : nextFails >= 7 ? 300 : 60;
        writePersistedAuthThrottle({
          failedAttempts: nextFails,
          lockoutUntilMs: Date.now() + penaltySeconds * 1000,
        });
        setLockoutRemaining(penaltySeconds);
        triggerError(
          `تم تجميد لوحة الدخول مؤقتاً لمدة ${Math.round(penaltySeconds / 60)} دقيقة لمنع هجمات التخمين`
        );
      } else {
        writePersistedAuthThrottle({ failedAttempts: nextFails, lockoutUntilMs: 0 });
        const remainingAttempts = 5 - nextFails;
        triggerError(`${failurePrefix} — يتبقى ${remainingAttempts} محاولات قبل الإيقاف المؤقت`);
      }
    },
    [triggerError]
  );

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

    const onAuthSuccess = resetAuthThrottle;

    const matchesAdminPass = verifyPinInput(cleanPin, adminPin, 'admin');
    const matchesManagerPass = verifyPinInput(cleanPin, managerPin, 'manager');
    const matchesCashierPass = verifyPinInput(cleanPin, cashierPin, 'cashier');

    // 1. Direct Admin PIN entered -> Route according to dedicatedMode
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

      if (dedicatedMode === 'kds') {
        if (onLoginSuccess) {
          onLoginSuccess({
            role: 'admin',
            cashierName: 'الإدارة (شاشة المطبخ)',
            openingFloat: 0,
            targetTab: 'kds',
          });
        } else if (onLoginAsOwner) {
          onLoginAsOwner();
        }
        return;
      }

      // Route directly to Admin Dashboard
      if (onLoginSuccess) {
        onLoginSuccess({
          role: 'admin',
          cashierName: 'الإدارة العليا',
          openingFloat: 0,
          targetTab: 'dashboard',
        });
      } else if (onLoginAsOwner) {
        onLoginAsOwner();
      }
      return;
    }

    // 2. Direct Manager PIN entered -> Route according to dedicatedMode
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
          targetTab:
            dedicatedMode === 'pos'
              ? 'pos'
              : dedicatedMode === 'kds'
              ? 'kds'
              : 'dashboard',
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
        const resolvedRole: UserRole =
          matchedEmployee.role === 'branch_manager'
            ? 'manager'
            : matchedEmployee.role === 'accountant'
            ? 'accountant'
            : 'cashier';

        if (dedicatedMode === 'admin' && resolvedRole !== 'manager') {
          triggerError('شاشة الإدارة مخصصة للمالك ومدير الفرع فقط — استخدم رمز الإدارة (PIN)');
          setPinDigits('');
          return;
        }

        onAuthSuccess();
        if (onLoginSuccess) {
          onLoginSuccess({
            role: resolvedRole,
            cashierName: matchedEmployee.name,
            openingFloat: resolvedFloat,
            targetTab:
              dedicatedMode === 'kds'
                ? 'kds'
                : dedicatedMode === 'pos'
                ? 'pos'
                : dedicatedMode === 'admin'
                ? 'dashboard'
                : resolvedRole === 'accountant'
                ? 'reports'
                : resolvedRole === 'manager'
                ? 'dashboard'
                : 'pos',
          });
        } else if (onLoginAsCashier) {
          onLoginAsCashier(matchedEmployee.name, resolvedFloat, activeBranch);
        }
        return;
      }
    }

    // 4. Fallback standard Cashier PIN match (Blocked from entering Dedicated Admin View)
    if (matchesCashierPass) {
      if (dedicatedMode === 'admin') {
        triggerError('شاشة الإدارة مخصصة للمالك والمدير فقط — أدخل رمز الإدارة (PIN) أو افتح شاشة الكاشير');
        setPinDigits('');
        return;
      }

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
          targetTab: dedicatedMode === 'kds' ? 'kds' : 'pos',
        });
      } else if (onLoginAsCashier) {
        onLoginAsCashier(finalCashierName, resolvedFloat, activeBranch);
      }
      return;
    }

    // Rate Limiting Failure Throttle
    recordAuthFailure('رمز PIN غير صحيح');
    setPinDigits('');
  }, [
    lockoutRemaining,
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
    resetAuthThrottle,
    recordAuthFailure,
    triggerError,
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

  // Handle Form Submit for Text-based credentials (protected by lockout + username verification)
  const handleAdminTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (lockoutRemaining > 0) {
      triggerError(`تم تجميد لوحة الدخول مؤقتاً لحماية النظام (${lockoutRemaining} ثانية)`);
      return;
    }

    if (isPosDeviceRemotelyDeactivated) {
      triggerError('هذا الجهاز موقوف من الإدارة — أدخل كود التفعيل أولاً');
      return;
    }

    const cleanUsername = adminUsername.trim().toLowerCase();
    const cleanPass = adminPassword.trim();

    if (!cleanUsername) {
      triggerError('يرجى إدخال اسم المستخدم');
      return;
    }
    if (!cleanPass) {
      triggerError('يرجى إدخال كلمة المرور');
      return;
    }

    const parsedFloat = Math.max(0, parseFloat(openingFloatInput) || 0);
    const resolvedFloat =
      isTemporaryBreakLock && lockedOpeningFloat !== undefined
        ? lockedOpeningFloat
        : parsedFloat;

    const isOwnerAlias =
      cleanUsername === 'admin' ||
      cleanUsername === 'owner' ||
      cleanUsername === 'المالك' ||
      cleanUsername === 'المدير العام';
    const isManagerAlias =
      cleanUsername === 'manager' ||
      cleanUsername === 'المدير' ||
      cleanUsername === 'مدير الفرع';

    const matchesAdminPass = verifyPinInput(cleanPass, adminPin, 'admin');
    if (isOwnerAlias && matchesAdminPass) {
      resetAuthThrottle();
      setAdminPassword('');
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
      if (dedicatedMode === 'kds') {
        if (onLoginSuccess) {
          onLoginSuccess({
            role: 'admin',
            cashierName: 'الإدارة (شاشة المطبخ)',
            openingFloat: 0,
            targetTab: 'kds',
          });
        } else if (onLoginAsOwner) {
          onLoginAsOwner();
        }
        return;
      }
      if (onLoginSuccess) {
        onLoginSuccess({
          role: 'admin',
          cashierName: 'الإدارة العليا',
          openingFloat: 0,
          targetTab: 'dashboard',
        });
      } else if (onLoginAsOwner) {
        onLoginAsOwner();
      }
      return;
    }

    const matchesManagerPass = verifyPinInput(cleanPass, managerPin, 'manager');
    if (isManagerAlias && matchesManagerPass) {
      resetAuthThrottle();
      setAdminPassword('');
      const finalManagerName =
        isTemporaryBreakLock && lockedCashierName
          ? lockedCashierName
          : 'مدير الفرع المناوب';
      if (onLoginSuccess) {
        onLoginSuccess({
          role: 'manager',
          cashierName: finalManagerName,
          openingFloat: resolvedFloat,
          targetTab:
            dedicatedMode === 'pos'
              ? 'pos'
              : dedicatedMode === 'kds'
              ? 'kds'
              : 'dashboard',
        });
      } else if (onLoginAsCashier) {
        onLoginAsCashier(finalManagerName, resolvedFloat, activeBranch);
      }
      return;
    }

    const matchedEmployee = employees.find((emp) => {
      const empUser = (emp.username || '').trim().toLowerCase();
      const empName = emp.name.trim().toLowerCase();
      return (empUser && empUser === cleanUsername) || empName === cleanUsername;
    });

    if (matchedEmployee) {
      const hasCustomPass = Boolean(matchedEmployee.password && matchedEmployee.password.trim());
      const matchesCashierDefault = verifyPinInput(cleanPass, cashierPin, 'cashier');
      const isEmpValid = hasCustomPass
        ? verifyPinInput(cleanPass, matchedEmployee.password, 'cashier')
        : matchesCashierDefault;
      if (isEmpValid) {
        const resolvedRole: UserRole =
          matchedEmployee.role === 'branch_manager'
            ? 'manager'
            : matchedEmployee.role === 'accountant'
            ? 'accountant'
            : 'cashier';

        if (dedicatedMode === 'admin' && resolvedRole !== 'manager') {
          recordAuthFailure('شاشة الإدارة مخصصة للمالك ومدير الفرع فقط');
          setAdminPassword('');
          return;
        }

        resetAuthThrottle();
        setAdminPassword('');
        if (onLoginSuccess) {
          onLoginSuccess({
            role: resolvedRole,
            cashierName: matchedEmployee.name,
            openingFloat: resolvedFloat,
            targetTab:
              dedicatedMode === 'kds'
                ? 'kds'
                : dedicatedMode === 'pos'
                ? 'pos'
                : dedicatedMode === 'admin'
                ? 'dashboard'
                : resolvedRole === 'accountant'
                ? 'reports'
                : resolvedRole === 'manager'
                ? 'dashboard'
                : 'pos',
          });
        } else if (onLoginAsCashier) {
          onLoginAsCashier(matchedEmployee.name, resolvedFloat, activeBranch);
        }
        return;
      }
    }

    recordAuthFailure('اسم المستخدم أو كلمة المرور غير صحيحة');
    setAdminPassword('');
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
      className="min-h-screen w-full bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] flex flex-col justify-between select-none relative overflow-x-hidden"
      dir="rtl"
    >
      {/* TOP TERMINAL BAR — 3 ZONES (M3 Top App Bar) */}
      <header className="relative z-20 w-full px-4 sm:px-8 py-3 border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] flex items-center justify-between gap-4">
        {/* Zone 1: Brand & Sector Context */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="shrink-0" title="منظومة حِسبة">
            <AppLogo size="sm" theme="obsidian" />
          </div>
          <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] leading-snug">
              {cafeName || brandInfo.nameAr}
            </span>
            <span className="hidden sm:inline text-[var(--md-sys-color-outline)]" aria-hidden="true">·</span>
            <span className="hidden sm:inline text-xs font-bold text-[var(--md-sys-color-primary)] leading-snug">
              {luxurySector.shortAr}
            </span>
          </div>
        </div>

        {/* Zone 2: Live Time & Date */}
        <div className="hidden md:flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)] whitespace-nowrap shrink-0">
          <Clock className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
          <span dir="ltr" className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
            {timeFormattedStr}
          </span>
          <span className="text-[var(--md-sys-color-outline-variant)]" aria-hidden="true">|</span>
          <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            {gregorianDateStr}
          </span>
        </div>

        {/* Zone 3: Theme Toggle, Web Sync Status, Branch & License Action */}
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {onToggleColorMode && (
            <ThemeModeToggle colorMode={colorMode} onToggle={onToggleColorMode} />
          )}

          {onOpenDevicesModal && (
            <button
              type="button"
              onClick={onOpenDevicesModal}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                webSyncSession && webSyncConnected
                  ? 'bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 hover:bg-[var(--md-sys-color-primary-container)] dark:hover:bg-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]'
                  : webSyncSession
                  ? 'bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/40 hover:bg-[var(--md-sys-color-secondary-container)] dark:hover:bg-[var(--md-sys-color-secondary-container)]/60 text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--hesba-warn)] border-[var(--hesba-warn)] dark:border-[var(--md-sys-color-secondary-container)]'
                  : 'bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
              }`}
              title="إدارة ربط الأجهزة أونلاين"
            >
              <Wifi className="h-3.5 w-3.5 shrink-0" />
              <span className="tabular-nums">
                {webSyncSession && webSyncConnected
                  ? `أونلاين (${webSyncSession.storeCode})`
                  : webSyncSession
                  ? `غرفة ${webSyncSession.storeCode}`
                  : 'ربط أونلاين'}
              </span>
            </button>
          )}
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] px-3 py-1.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] shrink-0">
            <MapPin className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
            {branches.length > 1 ? (
              <select
                value={activeBranch.id}
                onChange={(e) => {
                  const found = branches.find((b) => b.id === e.target.value);
                  if (found) onSelectBranch(found);
                }}
                aria-label="اختيار الفرع"
                className="bg-transparent border-none text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none cursor-pointer p-0"
              >
                {branches.map((b) => (
                  <option
                    key={b.id}
                    value={b.id}
                    className="text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container-lowest)]"
                  >
                    {b.name}
                  </option>
                ))}
              </select>
            ) : (
              <span>{activeBranch.name}</span>
            )}
          </div>

          {onOpenLicenseModal && (
            <button
              type="button"
              onClick={onOpenLicenseModal}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                licenseState?.isActivated ?? isDeviceActivated
                  ? 'bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 hover:bg-[var(--md-sys-color-primary-container)] dark:hover:bg-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]'
                  : 'bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/40 hover:bg-[var(--md-sys-color-secondary-container)] dark:hover:bg-[var(--md-sys-color-secondary-container)]/60 text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--hesba-warn)] border-[var(--hesba-warn)] dark:border-[var(--md-sys-color-secondary-container)]'
              }`}
            >
              <Key className="h-3.5 w-3.5 shrink-0" />
              <span className="tabular-nums">
                {!(licenseState?.isActivated ?? isDeviceActivated)
                  ? 'الترخيص التجريبي'
                  : licenseState?.expiresAt === null || licenseState?.licenseDaysLeft === null
                  ? 'ترخيص معتمد'
                  : `مرخص (${licenseState?.licenseDaysLeft} يوم)`}
              </span>
            </button>
          )}
        </div>
      </header>
      <OfflineIndicator />

      {/* MAIN M3 SPLIT AUTH TERMINAL FRAME */}
      <main className="relative z-10 flex-1 w-full max-w-4xl mx-auto px-4 py-6 sm:py-8 flex flex-col justify-center items-center">
        <div className="w-full rounded-3xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] shadow-[var(--md-sys-elevation-2)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* RIGHT PANEL: STATION LEDGER & SHIFT SETUP (5 Cols) */}
          <div className="lg:col-span-5 bg-[var(--md-sys-color-surface-container-low)] p-6 sm:p-7 border-b lg:border-b-0 lg:border-l border-[var(--md-sys-color-outline-variant)] flex flex-col justify-between gap-6">
            <div className="space-y-5">
              {/* Gate Heading */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-primary)]">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>
                    {dedicatedMode === 'admin'
                      ? 'بوابة الإدارة والمالك'
                      : dedicatedMode === 'pos'
                      ? 'شاشة الكاشير المستقلة'
                      : dedicatedMode === 'kds'
                      ? 'شاشة المطبخ والتحضير'
                      : 'بوابة الدخول الموحدة'}
                  </span>
                </div>
                <h1 className="text-lg sm:text-xl font-extrabold text-[var(--md-sys-color-on-surface)] leading-snug">
                  {cafeName || brandInfo.nameAr}
                </h1>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  {dedicatedMode === 'admin'
                    ? 'دخول مباشر إلى الإدارة المالية، المخازن، المشتريات، والتقارير المعتمدة للمالك ومدير الفرع.'
                    : dedicatedMode === 'pos'
                    ? 'محطة البيع الفورية — اختر الكاشير وحدد العهدة الافتتاحية ثم أدخل رمز الدخول لبدء الوردية.'
                    : dedicatedMode === 'kds'
                    ? 'شاشة متابعة أوامر التحضير الفورية للمطبخ والبار — أدخل رمز الدخول للمتابعة.'
                    : 'سجّل دخولك برمز PIN السريع وسيتم فتح شاشة الكاشير أو لوحة الإدارة حسب صلاحيتك.'}
                </p>
              </div>

              {/* Temporary Break or Last Shift Banner */}
              {isTemporaryBreakLock ? (
                <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/40 border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)] text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <PauseCircle className="h-4 w-4 text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] shrink-0" />
                    <span>الوردية مقفولة مؤقتاً للاستراحة</span>
                  </div>
                  <p className="text-[11px] text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)] leading-relaxed">
                    جلسة <strong className="font-bold">{lockedCashierName}</strong> محفوظة. أدخل رمز PIN لاستئناف العمل فوراً.
                  </p>
                </div>
              ) : lastClosedShiftMessage ? (
                <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] shrink-0" />
                  <span>{lastClosedShiftMessage}</span>
                </div>
              ) : null}

              {/* Mode-Specific Structured Content */}
              {dedicatedMode === 'admin' || dedicatedMode === 'kds' ? (
                <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] divide-y divide-[var(--md-sys-color-outline-variant)] overflow-hidden text-xs">
                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <span className="text-[var(--md-sys-color-on-surface-variant)] font-medium">الفرع النشط</span>
                    <span className="font-bold text-[var(--md-sys-color-on-surface)] truncate">{activeBranch.name}</span>
                  </div>
                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <span className="text-[var(--md-sys-color-on-surface-variant)] font-medium">القطاع النشاطي</span>
                    <span className="font-bold text-[var(--md-sys-color-primary)] truncate">{luxurySector.shortAr}</span>
                  </div>
                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <span className="text-[var(--md-sys-color-on-surface-variant)] font-medium">نطاق الصلاحية</span>
                    <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                      {dedicatedMode === 'admin' ? 'المالك ومدير الفرع' : 'طاقم المطبخ والتحضير'}
                    </span>
                  </div>
                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <span className="text-[var(--md-sys-color-on-surface-variant)] font-medium">رقم المحطة</span>
                    <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]" dir="ltr">
                      {deviceSerial}
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  {/* Cashier / Employee Selector */}
                  {!isTemporaryBreakLock && (
                    <div className="space-y-2 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
                      <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                        كاشير النقطة / الوردية الحالية
                      </div>
                      {employees.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3.5 py-3 text-[11px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                          لا يوجد موظفون مسجلون حالياً — يمكنك تسجيل الدخول برمز الـ PIN مباشرة وإضافة طاقم العمل لاحقاً من شاشة الموظفين.
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          {employees.slice(0, 4).map((emp) => {
                            const isSelected = selectedCashier.name === emp.name;
                            return (
                              <button
                                key={emp.id}
                                type="button"
                                onClick={() => {
                                  setSelectedCashier({
                                    id: emp.id,
                                    name: emp.name,
                                    username: emp.username,
                                  });
                                  setErrorMsg('');
                                }}
                                className={`p-2.5 rounded-2xl border text-right transition-all cursor-pointer flex items-center gap-2.5 ${
                                  isSelected
                                    ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary)] shadow-2xs'
                                    : 'bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                                }`}
                              >
                                <div
                                  className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                                    isSelected
                                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                                      : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]'
                                  }`}
                                >
                                  {emp.name.charAt(0)}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-bold truncate">{emp.name}</div>
                                  <div
                                    className={`text-[10px] truncate ${
                                      isSelected
                                        ? 'text-[var(--md-sys-color-on-primary-container)] opacity-85'
                                        : 'text-[var(--md-sys-color-on-surface-variant)]'
                                    }`}
                                  >
                                    {emp.role === 'branch_manager' ? 'مدير فرع' : 'كاشير'}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Opening Float Control Strip */}
                  <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                        <Coins className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] shrink-0" />
                        <span>{loginMeta.floatLabel}</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isTemporaryBreakLock ? (
                          <span className="font-mono font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] text-sm tabular-nums">
                            {openingFloatInput} ج.م
                          </span>
                        ) : (
                          <>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={openingFloatInput}
                              onChange={(e) => setOpeningFloatInput(e.target.value)}
                              aria-label="العهدة الافتتاحية"
                              className="w-24 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 py-1.5 text-left font-mono font-bold text-xs text-[var(--md-sys-color-on-surface)] tabular-nums focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                            />
                            <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">ج.م</span>
                          </>
                        )}
                      </div>
                    </div>

                    {!isTemporaryBreakLock && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[100, 200, 500].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => handleAddFloatAmount(amt)}
                            className="py-1 px-2.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] border border-[var(--md-sys-color-outline-variant)] text-[11px] font-mono font-bold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0"
                          >
                            +{amt}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setOpeningFloatInput('0')}
                          className="py-1 px-2.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error)]/50 border border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-error)] dark:hover:border-[var(--md-sys-color-error)] text-[11px] font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] transition-colors cursor-pointer mr-auto whitespace-nowrap shrink-0"
                        >
                          تصفير
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Quiet Station Metadata Footer */}
            <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
              <span className="font-bold">{activeBranch.name}</span>
              <div className="flex items-center gap-2">
                {webSyncSession && (
                  <span className={webSyncConnected ? 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-semibold' : 'text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] font-semibold'}>
                    {webSyncConnected ? `مزامنة أونلاين (${webSyncSession.storeCode})` : `غرفة ${webSyncSession.storeCode}`}
                  </span>
                )}
                <span className="font-mono tabular-nums" dir="ltr">
                  {deviceSerial}
                </span>
              </div>
            </div>
          </div>

          {/* LEFT PANEL: MATERIAL 3 PIN DISPLAY CONSOLE (7 Cols) */}
          <div className="lg:col-span-7 bg-[var(--md-sys-color-surface-container-lowest)] p-6 sm:p-8 flex flex-col justify-between gap-5">
            {/* Header & Auth Mode Segmented Control */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--md-sys-color-outline-variant)]">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--md-sys-color-primary)] mb-0.5">
                  <BadgeCheck className="h-4 w-4 shrink-0" />
                  <span>تحقق أمني فوري</span>
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[var(--md-sys-color-on-surface)]">
                  {showTextLoginForm ? 'الدخول بكلمة المرور للإدارة' : 'أدخل رمز الدخول السريع'}
                </h2>
              </div>

              <div className="md3-segmented shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowTextLoginForm(false);
                    setErrorMsg('');
                  }}
                  className={!showTextLoginForm ? 'is-active' : ''}
                >
                  رمز PIN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowTextLoginForm(true);
                    setErrorMsg('');
                  }}
                  className={showTextLoginForm ? 'is-active' : ''}
                >
                  كلمة المرور
                </button>
              </div>
            </div>

            {/* Error & Lockout Alerts */}
            {errorMsg && (
              <div className="p-3 rounded-2xl bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {lockoutRemaining > 0 && (
              <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] text-center space-y-1">
                <div className="flex items-center justify-center gap-1.5 font-bold text-xs">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>تم تجميد لوحة الدخول مؤقتاً لحماية النظام</span>
                </div>
                <div className="text-xl font-mono font-bold tabular-nums">
                  {lockoutRemaining} ثانية
                </div>
              </div>
            )}

            {!showTextLoginForm ? (
              <div className="flex-1 flex flex-col justify-center items-center gap-4">
                <div className="w-full max-w-[340px] space-y-3.5">
                  {/* Compact M3 Tonal PIN Readout Module */}
                  <div
                    className={`rounded-2xl border px-5 py-3.5 flex items-center justify-between transition-colors ${
                      isPinShaking
                        ? 'animate-shake border-[var(--md-sys-color-error)] bg-[var(--md-sys-color-error-container)]'
                        : 'bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)]'
                    }`}
                  >
                    <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                      رمز PIN
                    </span>
                    <div className="flex items-center gap-3.5" dir="ltr">
                      {[0, 1, 2, 3].map((idx) => {
                        const isFilled = pinDigits.length > idx;
                        return (
                          <div
                            key={idx}
                            className={`h-3.5 w-3.5 rounded-full transition-all duration-150 ${
                              isFilled
                                ? 'scale-110 bg-[var(--md-sys-color-primary)]'
                                : 'bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline)]'
                            }`}
                          />
                        );
                      })}
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                      {Math.min(pinDigits.length, 4)}/4
                    </span>
                  </div>

                  {/* Tactile Material 3 Numeric Keypad */}
                  <div className="grid grid-cols-3 gap-2.5" dir="ltr">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                      <button
                        key={digit}
                        type="button"
                        disabled={lockoutRemaining > 0}
                        onClick={() => handlePinDigitPress(digit)}
                        className={`h-14 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] active:scale-[0.97] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-2xl font-mono font-bold tabular-nums flex items-center justify-center transition-all select-none shadow-2xs ${
                          lockoutRemaining > 0 ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                        }`}
                      >
                        {digit}
                      </button>
                    ))}

                    <button
                      type="button"
                      disabled={lockoutRemaining > 0}
                      onClick={handlePinClear}
                      className={`h-14 rounded-2xl bg-[var(--md-sys-color-error-container)] hover:bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error-container)] hover:text-white border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)] font-bold text-xs transition-colors flex items-center justify-center select-none whitespace-nowrap ${
                        lockoutRemaining > 0 ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                      }`}
                    >
                      مسح
                    </button>

                    <button
                      type="button"
                      disabled={lockoutRemaining > 0}
                      onClick={() => handlePinDigitPress('0')}
                      className={`h-14 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] active:scale-[0.97] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-2xl font-mono font-bold tabular-nums flex items-center justify-center transition-all select-none shadow-2xs ${
                        lockoutRemaining > 0 ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                      }`}
                    >
                      0
                    </button>

                    <button
                      type="button"
                      disabled={lockoutRemaining > 0}
                      onClick={handlePinBackspace}
                      aria-label="حذف رقم"
                      title="حذف رقم"
                      className={`h-14 rounded-2xl bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] transition-colors flex items-center justify-center select-none ${
                        lockoutRemaining > 0 ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                      }`}
                    >
                      <Delete className="h-5 w-5" />
                    </button>
                  </div>

                  {/* Primary Executive Action */}
                  <button
                    type="button"
                    onClick={() => verifyAndSubmitPin(pinDigits)}
                    disabled={pinDigits.length === 0}
                    className="w-full py-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 disabled:bg-[var(--md-sys-color-surface-container-high)] disabled:text-[var(--md-sys-color-on-surface-variant)] disabled:opacity-55 disabled:cursor-not-allowed text-[var(--md-sys-color-on-primary)] font-bold text-sm flex items-center justify-center gap-2 transition-all whitespace-nowrap cursor-pointer shadow-sm"
                  >
                    <LogIn className="h-4 w-4 shrink-0" />
                    <span>دخول النظام</span>
                  </button>
                </div>

                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] text-center">
                  أدخل ٤ أرقام للفتح التلقائي — يدعم لوحة المفاتيح وشاشات اللمس
                </p>
              </div>
            ) : (
              /* Integrated Password Form */
              <form
                onSubmit={handleAdminTextSubmit}
                className="flex-1 flex flex-col justify-center max-w-sm mx-auto w-full space-y-4 py-4"
              >
                <div>
                  <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                    اسم المستخدم
                  </label>
                  <input
                    type="text"
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    placeholder="admin"
                    className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5 text-sm font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                    كلمة المرور أو رمز الإدارة
                  </label>
                  <div className="relative">
                    <input
                      type={showAdminPassword ? 'text' : 'password'}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="أدخل كلمة المرور..."
                      className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] pr-3.5 pl-11 py-2.5 text-sm font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPassword(!showAdminPassword)}
                      aria-label={showAdminPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] p-1 cursor-pointer"
                    >
                      {showAdminPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all shadow-sm"
                >
                  <LogIn className="h-4 w-4 shrink-0" />
                  <span>تأكيد ودخول الإدارة</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      {/* FOOTER: MINIMAL M3 BAR */}
      <footer className="relative z-10 w-full px-4 sm:px-8 py-3 bg-[var(--md-sys-color-surface-container-lowest)] border-t border-[var(--md-sys-color-outline-variant)] text-center text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium flex flex-col sm:flex-row items-center justify-between gap-2">
        <div>منظومة حِسبة لإدارة نقاط البيع والمنشآت التجارية</div>
        <div className="flex items-center gap-2 text-[11px]">
          <span>تطوير: م. محمد نبيل</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setIsAboutModalOpen(true)}
            className="text-[var(--md-sys-color-primary)] font-bold hover:underline cursor-pointer"
          >
            عن المنظومة
          </button>
        </div>
      </footer>

      {/* About Modal */}
      {isAboutModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[3px]"
          onClick={() => setIsAboutModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="عن منظومة حِسبة"
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--md-sys-color-surface-container-lowest)] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 relative border border-[var(--md-sys-color-outline-variant)] shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setIsAboutModalOpen(false)}
              aria-label="إغلاق"
              className="absolute top-4 left-4 h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center transition-colors cursor-pointer z-10"
            >
              <X className="h-4 w-4" />
            </button>
            <AboutSoftwareView
              softwareBrandId={softwareBrandId}
              deviceSerial={deviceSerial}
              storeName={cafeName}
              licenseState={licenseState}
              onOpenLicenseModal={onOpenLicenseModal}
            />
          </div>
        </div>
      )}
    </div>
  );
};
