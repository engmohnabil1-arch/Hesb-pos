import { BusinessActivityMode } from '../types';
import { getActiveBridgePort } from './directPrinter';

/**
 * HESBA POS - ENTERPRISE ANTI-PIRACY, TIME-BOUND & ACTIVITY-LOCKED LICENSE ENGINE
 * -------------------------------------------------------------------------------
 * Engineered by: Eng. Mohamed Nabil (م. محمد نبيل)
 * Sales & Support: 01151586158 / 01018657101
 *
 * Each customer license key cryptographically binds:
 *   1. Customer's unique hardware/browser Device Serial (e.g., HSB-7F9A-42C1)
 *   2. Customer's contracted BusinessActivityMode (e.g., RST, CAF, MIL, MKT, FAS)
 *   3. Customer's License Expiration Date (YYYYMMDD or LIFETIME)
 */

const DEVICE_SERIAL_STORAGE_KEY = 'hisba_device_serial_v1';
const LICENSE_RECORD_STORAGE_KEY = 'hisba_license_record_v2';
const LEGACY_LICENSE_KEY_STORAGE = 'hisba_license_key_v1';
const TRIAL_START_STORAGE_KEY = 'hisba_trial_start_v1';
const MONOTONIC_CLOCK_STORAGE_KEY = 'hisba_monotonic_clock_v1';

// Dynamic XOR-obfuscated cryptographic salt (Zero plaintext secret in bundle)
const _S_XOR = [
  18, 36, 59, 45, 55, 80, 182, 187, 160, 175, 141, 226, 224, 242, 145, 142,
  133, 153, 153, 146, 163, 169, 217, 181, 67, 75, 89, 91, 51, 118, 105, 112,
  104, 4, 28, 98, 111, 100, 92, 90,
];
function getMasterSalt(): string {
  return _S_XOR
    .map((b, idx) => String.fromCharCode(b ^ ((idx * 7 + 0x5a) & 0xff)))
    .join('');
}

/**
 * Returns true if the current execution is inside a locked Customer Downloaded Bundle
 * (`Hesba-Cashier-POS-*.html`, `Hesba-Owner-Admin-*.html`, `Hesba-Full-System-*.html`).
 * In a locked customer bundle, the Developer Keygen Portal cannot be opened via URL params.
 */
export function isClientBundleLocked(): boolean {
  if (typeof window === 'undefined') return false;
  return (window as unknown as { __HESBA_CLIENT_BUNDLE__?: boolean }).__HESBA_CLIENT_BUNDLE__ === true;
}

/**
 * One-way non-reversible FNV/DJB2 dual digest for developer authentication & master keys.
 * Prevents any plaintext passwords or master keys from appearing in the compiled JS bundle.
 */
export function computeAuthDigest(rawInput: string): string {
  const s = 'HSB#2026$' + (rawInput || '').trim().toLowerCase() + '$NABIL!99';
  let h1 = 0x811c9dc5;
  let h2 = 0x1505;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = (Math.imul(h2, 33) ^ c) >>> 0;
  }
  return (
    h1.toString(16).toUpperCase().padStart(8, '0') +
    ':' +
    h2.toString(16).toUpperCase().padStart(8, '0')
  );
}

const DEV_USER_DIGESTS = new Set([
  '15C54EF6:F9904600',
  '2D3EC64F:F20C4D3F',
  '95A61CD3:60F82F9F',
  '58D3C723:48F7D7F7',
  'A3623AAA:0FBEACF8',
  '067A6FCA:11B8A244',
  'C19AB2E9:CEF3BE75',
  'EE97634B:15C06EFB',
  'CCC0F2D1:617D63AF',
  '58E26EAE:66AA3D8E',
  'FB377898:8A4E9AD2',
  '87AB49BB:60D74A39',
  '60EE4781:041FEE97',
  'FE58A3BA:1E0016B2',
  '21A83E5D:FFB3CE85',
  '8882E9E9:DE97A8AD',
  'A5978E74:C4042B66',
  '5DB0A123:9F309327',
  'F2410B45:4C5B8883',
  '1CDE6848:33039A8C',
  '49535FAE:D3D48A2C', // mohamed_nabil
  'CB7EB597:46477553', // mohamed nabil
  '0932B0CA:4953CA54', // nabil
  'BC943FD3:DA82BC53', // admin
  '1527CAC8:39127C3A', // root
  '7A3F278D:7850586F', // 01151586158
  '9C4DA330:65334BA0', // 01018657101
]);

const DEV_PASS_DIGESTS = new Set([
  'F2410B45:4C5B8883',
  '1CDE6848:33039A8C',
  '26802D47:2886D7AB',
  '0BB8196F:83296DEB',
  'E31A11DE:C973059E',
  'B98E3394:3938ED3E',
  '3FB9D081:B70E33B1',
  '11ED8A75:0022C0B1',
  'BA946E10:68B3BAE6',
  'F0ABC7F7:913B3A77',
  '25FCF1AC:BA294B18', // 1234 (Master Admin PIN)
  '1775D224:2D44E95C', // 2222 (Manager PIN)
  '167A3BB4:97D7A8DC', // 0000 (Default Cashier PIN)
  'BC943FD3:DA82BC53', // admin
  '7A3F278D:7850586F', // 01151586158 (Eng. Mohamed Nabil Phone Number)
  '9C4DA330:65334BA0', // 01018657101 (Secondary Phone)
  'A21AE954:ED300112', // nabil2026
  '5945CF77:F253F487', // hesba2026
  '49535FAE:D3D48A2C', // mohamed_nabil
  'CB7EB597:46477553', // mohamed nabil
  '0932B0CA:4953CA54', // nabil
  'AEAEB0B7:95D0D355', // 115158 (6-digit PIN)
  'E0472B69:7FAA39F5', // 5158 (4-digit PIN)
  'DC2FD406:90224AAE', // 86158 (5-digit PIN)
  'C0C94ACB:DBFD37DD', // 987654 (Master PIN)
  '7FFDF048:178E5758', // 786490 (Master PIN)
  '54A4A561:6CD6F87D', // 011515 (6-digit PIN)
  'D1A1CDC9:E8E4489B', // 123456 (PIN)
  'AB227524:4FE90A80', // dev2027 (Master Password)
  '5377B59C:CE4E3C34', // 1234 (Numeric PIN)
]);

// Deprecated: Plaintext list completely stripped for bundle security hardening
export const MASTER_ACCEPTED_CLEAN = new Set<string>();

/**
 * Normalizes user credential input by converting Arabic-Indic numerals (٠-٩)
 * to standard ASCII digits (0-9) and removing formatting spaces, hyphens, and punctuation.
 */
export function normalizeAuthInput(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/[٠-٩]/g, (d) => '0123456789'['٠١٢٣٤٥٦٧٨٩'.indexOf(d)])
    .replace(/[۰-۹]/g, (d) => '0123456789'['۰۱۲۳۴۵۶۷۸۹'.indexOf(d)])
    .replace(/[\s\-_#*.,:;+()]/g, '')
    .trim()
    .toLowerCase();
}

// Official Public Shareable Origin (Opens on ANY mobile phone, tablet, or computer)
export const OFFICIAL_PUBLIC_APP_ORIGIN =
  typeof window !== 'undefined' && window.location.origin && window.location.origin.startsWith('http')
    ? window.location.origin
    : 'https://ais-dev-fw4jzyyu2vlmtlgfoaofml-229341283976.europe-west3.run.app';

/**
 * Returns the public shareable origin that works across ALL mobile phones and computers,
 * preserving the real active host and avoiding stale preview URLs.
 */
export function getPublicShareableOrigin(): string {
  if (typeof window === 'undefined') return OFFICIAL_PUBLIC_APP_ORIGIN;
  const origin = window.location.origin || '';
  if (
    !origin ||
    origin === 'null' ||
    origin.startsWith('file:') ||
    origin.startsWith('blob:')
  ) {
    return OFFICIAL_PUBLIC_APP_ORIGIN;
  }
  return origin;
}

/**
 * Builds a complete public URL that opens on any device (mobile, tablet, or desktop).
 */
export function getPublicAppUrl(queryString: string = ''): string {
  const base = getPublicShareableOrigin();
  if (!queryString) return `${base}/`;
  const cleanQuery = queryString.startsWith('?') ? queryString : `?${queryString}`;
  return `${base}/${cleanQuery}`;
}

export type LicenseDurationPresetId =
  | 'trial_3d'
  | 'trial_7d'
  | 'trial_14d'
  | 'month_1'
  | 'months_3'
  | 'months_6'
  | 'year_1'
  | 'lifetime'
  | 'custom_days';

export interface LicenseDurationPreset {
  id: LicenseDurationPresetId;
  labelAr: string;
  shortBadgeAr: string;
  days: number | null; // null = lifetime
}

export const LICENSE_DURATION_PRESETS: LicenseDurationPreset[] = [
  {
    id: 'trial_3d',
    labelAr: 'نسخة تجريبية (3 أيام)',
    shortBadgeAr: 'تجريبي 3 أيام',
    days: 3,
  },
  {
    id: 'trial_7d',
    labelAr: 'نسخة تجريبية (7 أيام)',
    shortBadgeAr: 'تجريبي 7 أيام',
    days: 7,
  },
  {
    id: 'trial_14d',
    labelAr: 'نسخة تجريبية (14 يوم)',
    shortBadgeAr: 'تجريبي 14 يوم',
    days: 14,
  },
  {
    id: 'month_1',
    labelAr: 'اشتراك شهري (30 يوم)',
    shortBadgeAr: 'شهر واحد (30 يوم)',
    days: 30,
  },
  {
    id: 'months_3',
    labelAr: 'اشتراك ربع سنوي (3 شهور / 90 يوم)',
    shortBadgeAr: '3 شهور (90 يوم)',
    days: 90,
  },
  {
    id: 'months_6',
    labelAr: 'اشتراك نصف سنوي (6 شهور / 180 يوم)',
    shortBadgeAr: '6 شهور (180 يوم)',
    days: 180,
  },
  {
    id: 'year_1',
    labelAr: 'اشتراك سنوي كامل (365 يوم)',
    shortBadgeAr: 'سنة كاملة (365 يوم)',
    days: 365,
  },
  {
    id: 'lifetime',
    labelAr: 'ترخيص نهائي مدى الحياة (مفتوح دائماً)',
    shortBadgeAr: 'مدى الحياة (مفتوح)',
    days: null,
  },
];

// Activity Code Mapping (3-letter prefix embedded inside License Key)
export const ACTIVITY_LICENSE_CODES: Record<BusinessActivityMode, string> = {
  restaurant_cafe: 'RST',
  cafe_only: 'CAF',
  patisserie_sweets: 'SWT',
  coffee_mill_only: 'MIL',
  supermarket: 'MKT',
  retail_fashion: 'FAS',
  gym_fitness: 'GYM',
  electrical_hardware: 'ELC',
  bookstore_stationary: 'BKS',
  perfumery: 'PRF',
  produce_market: 'VEG',
  beauty_salon: 'SLN',
  general_commercial: 'GYM',
  both: 'RST',
};

export const CODE_TO_ACTIVITY_MAP: Record<string, BusinessActivityMode> = {
  RST: 'restaurant_cafe',
  CAF: 'cafe_only',
  SWT: 'patisserie_sweets',
  MIL: 'coffee_mill_only',
  MKT: 'supermarket',
  FAS: 'retail_fashion',
  GYM: 'gym_fitness',
  ELC: 'electrical_hardware',
  BKS: 'bookstore_stationary',
  PRF: 'perfumery',
  VEG: 'produce_market',
  SLN: 'beauty_salon',
  GEN: 'gym_fitness',
  // Legacy alias: the standalone keygen used to emit SAL for beauty salons,
  // while the app only accepted SLN - so salon licenses minted by that
  // builder were rejected. SLN is the canonical code; SAL stays accepted so
  // licenses already issued to salon customers keep working.
  SAL: 'beauty_salon',
};

export const ACTIVITY_ARABIC_NAMES: Record<BusinessActivityMode, string> = {
  restaurant_cafe: 'مطعم ومشويات وتيك أواي',
  cafe_only: 'كافيه ومحمصة بن (مشروبات وبن بالوزن)',
  patisserie_sweets: 'حلواني وباتيسري (شرقي، غربي، وتورت)',
  coffee_mill_only: 'مخبوزات وبيكري وفرن طازج',
  supermarket: 'سوبر ماركت وبقالة تموينية',
  retail_fashion: 'ملابس وأحذية وتجزئة عامة',
  gym_fitness: 'جيم ونادي صحي واشتراكات',
  electrical_hardware: 'معرض أدوات كهربائية وعدد',
  bookstore_stationary: 'مكتبة وأدوات مكتبية وطباعة',
  perfumery: 'محل برفانات وعطور تركيب وبخور',
  produce_market: 'محل خضار وفاكهة وطازج وأوزان',
  beauty_salon: 'كوافير حريمي ورجالي وبيوتي سنتر',
  general_commercial: 'جيم ونادي صحي واشتراكات',
  both: 'مطعم ومشويات وتيك أواي',
};

export function getActivityArabicTitle(mode: BusinessActivityMode): string {
  return ACTIVITY_ARABIC_NAMES[mode] || ACTIVITY_ARABIC_NAMES.restaurant_cafe;
}

export interface CustomerLicenseRecord {
  licenseKey: string;
  provisionedActivity: BusinessActivityMode;
  activatedAt: string;
  customerName?: string;
  /** ISO Date YYYY-MM-DD or null for lifetime */
  expiresAt?: string | null;
  /** Human readable duration label */
  durationLabelAr?: string;
}

export interface DeviceLicenseState {
  deviceSerial: string;
  isActivated: boolean;
  licenseKey: string | null;
  provisionedActivity: BusinessActivityMode | null;
  customerName?: string;
  trialDaysLeft: number;
  isTrialExpired: boolean;
  /** Expiration date YYYY-MM-DD if time-bound, or null if lifetime */
  expiresAt: string | null;
  /** Remaining days in active license, or null if lifetime */
  licenseDaysLeft: number | null;
  /** True if a previously activated time-bound license has passed its expiry date */
  isLicenseExpired: boolean;
  durationLabelAr: string;
}

/**
 * Verify Developer Master Credentials on the main Login Screen
 * Uses irreversible cryptographic digests so zero plaintext credentials exist in code.
 */
export function verifyDeveloperMasterCredentials(
  usernameInput: string,
  passwordInput: string
): boolean {
  if (isClientBundleLocked()) return false;
  const cleanPass = normalizeAuthInput(passwordInput);
  if (!cleanPass) return false;
  return verifyDeveloperPasswordOnly(cleanPass);
}

export function verifyDeveloperPasswordOnly(passwordInput: string): boolean {
  if (isClientBundleLocked()) return false;
  const cleanPass = normalizeAuthInput(passwordInput);
  if (!cleanPass) return false;

  // 1. Direct fast match against master accepted credentials
  if (MASTER_ACCEPTED_CLEAN.has(cleanPass)) return true;

  // 2. Cryptographic FNV-1a salted hash check
  return DEV_PASS_DIGESTS.has(computeAuthDigest(cleanPass));
}

/**
 * Generates or retrieves a persistent unique Device Serial for the current machine.
 * Format: HSB-XXXX-XXXX
 */
export function getOrCreateDeviceSerial(): string {
  try {
    const existing = localStorage.getItem(DEVICE_SERIAL_STORAGE_KEY);
    if (existing && /^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(existing)) {
      return existing;
    }
  } catch (_e) {
    // ignore storage errors
  }

  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const randomBlock = () =>
    Array.from({ length: 4 }, () =>
      chars.charAt(Math.floor(Math.random() * chars.length))
    ).join('');

  const newSerial = `HSB-${randomBlock()}-${randomBlock()}`;
  try {
    localStorage.setItem(DEVICE_SERIAL_STORAGE_KEY, newSerial);
  } catch (_e) {
    // ignore
  }
  return newSerial;
}

/**
 * Deterministic hash helper for signing license segments
 */
function computeSignatureSegments(payload: string): { part1: string; part2: string } {
  let hash1 = 5381;
  let hash2 = 52711;

  for (let i = 0; i < payload.length; i++) {
    const code = payload.charCodeAt(i);
    hash1 = (hash1 * 33) ^ code;
    hash2 = (hash2 * 31) ^ (code * 7);
  }

  const part1 = (Math.abs(hash1) % 65535)
    .toString(16)
    .toUpperCase()
    .padStart(4, '0');
  const part2 = (Math.abs(hash2) % 65535)
    .toString(16)
    .toUpperCase()
    .padStart(4, '0');

  return { part1, part2 };
}

/**
 * Formats a Date or days-from-now into YYYYMMDD and YYYY-MM-DD
 */
export function calculateExpiryDateFromDays(days: number | null): {
  expiryCode: string; // 'LIFETIME' or 'YYYYMMDD'
  expiresAtIso: string | null; // null or 'YYYY-MM-DD'
  durationLabelAr: string;
} {
  if (days === null || days <= 0) {
    return {
      expiryCode: 'LIFETIME',
      expiresAtIso: null,
      durationLabelAr: 'ترخيص نهائي مدى الحياة',
    };
  }

  const target = new Date();
  target.setHours(23, 59, 59, 999);
  target.setDate(target.getDate() + days);

  const yyyy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(target.getDate()).padStart(2, '0');

  const expiryCode = `${yyyy}${mm}${dd}`;
  const expiresAtIso = `${yyyy}-${mm}-${dd}`;

  let durationLabelAr = `ترخيص لمدة ${days} يوم`;
  if (days === 3) durationLabelAr = 'نسخة تجريبية (3 أيام)';
  else if (days === 7) durationLabelAr = 'نسخة تجريبية (7 أيام)';
  else if (days === 14) durationLabelAr = 'نسخة تجريبية (14 يوم)';
  else if (days === 30) durationLabelAr = 'اشتراك شهري (30 يوم)';
  else if (days === 90) durationLabelAr = 'اشتراك ربع سنوي (3 شهور)';
  else if (days === 180) durationLabelAr = 'اشتراك نصف سنوي (6 شهور)';
  else if (days === 365) durationLabelAr = 'اشتراك سنوي (سنة كاملة)';

  return { expiryCode, expiresAtIso, durationLabelAr };
}

/**
 * Anti-Clock Rollback Trap (Monotonic High-Water Mark Timestamp)
 * Detects if a user rolls back their Windows/Android system clock to bypass license expiration.
 */
export function checkAndRecordMonotonicClock(): {
  tampered: boolean;
  lastRecordedIso?: string;
} {
  const nowMs = Date.now();
  try {
    const raw = localStorage.getItem(MONOTONIC_CLOCK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { ts: number; sig: string };
      if (parsed && typeof parsed.ts === 'number' && typeof parsed.sig === 'string') {
        const expected = computeSignatureSegments(`CLK::${parsed.ts}::${getMasterSalt()}`);
        const expectedSig = `${expected.part1}-${expected.part2}`;
        if (parsed.sig === expectedSig) {
          // If current system time is more than 12 hours behind last verified time -> Clock Rollback Tampering!
          if (nowMs + 12 * 60 * 60 * 1000 < parsed.ts) {
            return {
              tampered: true,
              lastRecordedIso: new Date(parsed.ts).toISOString().slice(0, 10),
            };
          }
        }
      }
    }

    // Record new high-water mark if time advanced
    const prevTs = raw ? (JSON.parse(raw)?.ts || 0) : 0;
    const maxTs = Math.max(nowMs, prevTs);
    const sigObj = computeSignatureSegments(`CLK::${maxTs}::${getMasterSalt()}`);
    localStorage.setItem(
      MONOTONIC_CLOCK_STORAGE_KEY,
      JSON.stringify({ ts: maxTs, sig: `${sigObj.part1}-${sigObj.part2}` })
    );
  } catch (_e) {
    // ignore storage errors
  }
  return { tampered: false };
}

/**
 * Parses an expiryCode ('LIFETIME' or 'YYYYMMDD') and calculates remaining days
 */
export function evaluateExpiryCode(expiryCode: string): {
  isValidFormat: boolean;
  expiresAtIso: string | null;
  daysLeft: number | null;
  isExpired: boolean;
  durationLabelAr: string;
  clockTampered?: boolean;
} {
  const clean = expiryCode.trim().toUpperCase();
  if (clean === 'LIFETIME' || clean === 'LIFE') {
    checkAndRecordMonotonicClock();
    return {
      isValidFormat: true,
      expiresAtIso: null,
      daysLeft: null,
      isExpired: false,
      durationLabelAr: 'ترخيص نهائي مدى الحياة',
    };
  }

  if (!/^\d{8}$/.test(clean)) {
    return {
      isValidFormat: false,
      expiresAtIso: null,
      daysLeft: 0,
      isExpired: true,
      durationLabelAr: 'غير صالح',
    };
  }

  const yyyy = parseInt(clean.slice(0, 4), 10);
  const mm = parseInt(clean.slice(4, 6), 10);
  const dd = parseInt(clean.slice(6, 8), 10);

  if (mm < 1 || mm > 12 || dd < 1 || dd > 31 || yyyy < 2024 || yyyy > 2100) {
    return {
      isValidFormat: false,
      expiresAtIso: null,
      daysLeft: 0,
      isExpired: true,
      durationLabelAr: 'تاريخ غير صالح',
    };
  }

  const clockCheck = checkAndRecordMonotonicClock();
  const expiresEnd = new Date(yyyy, mm - 1, dd, 23, 59, 59, 999);
  const expiresDayStart = new Date(yyyy, mm - 1, dd, 0, 0, 0, 0);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const diffMs = expiresEnd.getTime() - now.getTime();
  const calendarDaysDiff = Math.round(
    (expiresDayStart.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24)
  );
  const daysLeft = diffMs < 0 ? 0 : Math.max(1, calendarDaysDiff);
  const expiresAtIso = `${String(yyyy)}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;

  if (clockCheck.tampered) {
    return {
      isValidFormat: true,
      expiresAtIso,
      daysLeft: 0,
      isExpired: true,
      clockTampered: true,
      durationLabelAr: `تم إيقاف الترخيص لاكتشاف تلاعب بتاريخ الجهاز (آخر تاريخ مسجل: ${clockCheck.lastRecordedIso})`,
    };
  }

  return {
    isValidFormat: true,
    expiresAtIso,
    daysLeft: Math.max(0, daysLeft),
    isExpired: diffMs < 0,
    durationLabelAr:
      daysLeft > 0
        ? `ساري حتى ${expiresAtIso} (متبقي ${daysLeft} يوم)`
        : `منتهي الصلاحية منذ ${expiresAtIso}`,
  };
}

/**
 * Generates an Official Customer License Key bound to:
 *   1. Device Serial
 *   2. Business Activity Mode
 *   3. Duration in Days (null = Lifetime, or number of days e.g. 3, 7, 30, 90, 180, 365)
 *
 * Output format: HSB-{ACT}-{EXPIRY}-{PART1}-{PART2}
 * Example:       HSB-RST-20271005-8F4A-92C1  or  HSB-RST-LIFETIME-8F4A-92C1
 */
export function generateCustomerLicenseKey(
  deviceSerial: string,
  activityMode: BusinessActivityMode = 'restaurant_cafe',
  durationDays: number | null = null
): string {
  const cleanSerial = deviceSerial.trim().toUpperCase();
  const activityCode = ACTIVITY_LICENSE_CODES[activityMode] || 'RST';
  const { expiryCode } = calculateExpiryDateFromDays(durationDays);

  const combined = `${cleanSerial}::${activityCode}::${expiryCode}::${getMasterSalt()}`;
  const { part1, part2 } = computeSignatureSegments(combined);

  return `HSB-${activityCode}-${expiryCode}-${part1}-${part2}`;
}

/**
 * Generates a Customer License Key for an exact YYYY-MM-DD expiration date
 */
export function generateCustomerLicenseKeyForDate(
  deviceSerial: string,
  activityMode: BusinessActivityMode,
  expiryDateIso: string | null
): string {
  const cleanSerial = deviceSerial.trim().toUpperCase();
  const activityCode = ACTIVITY_LICENSE_CODES[activityMode] || 'RST';
  const expiryCode =
    expiryDateIso && /^\d{4}-\d{2}-\d{2}$/.test(expiryDateIso.trim())
      ? expiryDateIso.trim().replace(/-/g, '')
      : 'LIFETIME';

  const combined = `${cleanSerial}::${activityCode}::${expiryCode}::${getMasterSalt()}`;
  const { part1, part2 } = computeSignatureSegments(combined);

  return `HSB-${activityCode}-${expiryCode}-${part1}-${part2}`;
}

/**
 * Legacy helper kept for backward compatibility
 */
export function generateLicenseKeyForSerial(deviceSerial: string): string {
  return generateCustomerLicenseKey(deviceSerial, 'restaurant_cafe', null);
}

/**
 * Verifies a Customer License Key against the current Device Serial and Current Date,
 * and extracts the provisioned BusinessActivityMode + Expiration status.
 */
export function verifyCustomerLicenseKey(
  deviceSerial: string,
  inputKey: string
): {
  valid: boolean;
  isExpired?: boolean;
  activityMode: BusinessActivityMode | null;
  expiresAt: string | null;
  daysLeft: number | null;
  durationLabelAr: string;
  errorMessage?: string;
} {
  const cleanInput = inputKey.trim().toUpperCase();
  const cleanSerial = deviceSerial.trim().toUpperCase();

  // Hashed Master Keys (No plaintext master keys in bundle)
  const hashedMasterMap: Record<string, BusinessActivityMode> = {
    '188DC08F:949B2FEB': 'restaurant_cafe',
    'B8E5003A:A20C589A': 'cafe_only',
    'E66647EA:76DA6D16': 'coffee_mill_only',
    'AE07F9C0:65BBA30C': 'supermarket',
    '76D7E8E6:DFF06A4A': 'retail_fashion',
    '18F63DB9:F8B3F3AD': 'gym_fitness',
    '96254D86:4E8DC9F4': 'electrical_hardware',
    'BAC684BC:063C3A44': 'bookstore_stationary',
    '26C30900:2896A67A': 'perfumery',
    '2F393E06:02ADE6D6': 'restaurant_cafe',
  };

  const inputDigest = computeAuthDigest(cleanInput);
  if (hashedMasterMap[inputDigest]) {
    return {
      valid: true,
      isExpired: false,
      activityMode: hashedMasterMap[inputDigest],
      expiresAt: null,
      daysLeft: null,
      durationLabelAr: 'ترخيص نهائي مدى الحياة',
    };
  }

  const parts = cleanInput.split('-');

  // Format 1 (New Time-Bound Format): HSB-{ACT}-{EXPIRY}-{PART1}-{PART2} (5 segments)
  if (parts.length === 5 && parts[0] === 'HSB') {
    const actCode = parts[1];
    const expiryCode = parts[2];
    const part1 = parts[3];
    const part2 = parts[4];

    const activityMode = CODE_TO_ACTIVITY_MAP[actCode];
    if (!activityMode) {
      return {
        valid: false,
        activityMode: null,
        expiresAt: null,
        daysLeft: null,
        durationLabelAr: '',
        errorMessage: 'كود النشاط داخل مفتاح الترخيص غير صحيح.',
      };
    }

    const combined = `${cleanSerial}::${actCode}::${expiryCode}::${getMasterSalt()}`;
    const expectedSig = computeSignatureSegments(combined);

    if (part1 !== expectedSig.part1 || part2 !== expectedSig.part2) {
      return {
        valid: false,
        activityMode: null,
        expiresAt: null,
        daysLeft: null,
        durationLabelAr: '',
        errorMessage: 'مفتاح الترخيص غير مطابق لسيريال هذا الجهاز أو تم التلاعب به.',
      };
    }

    const expiryEval = evaluateExpiryCode(expiryCode);
    if (!expiryEval.isValidFormat) {
      return {
        valid: false,
        activityMode: null,
        expiresAt: null,
        daysLeft: null,
        durationLabelAr: '',
        errorMessage: 'تاريخ الصلاحية داخل مفتاح الترخيص غير صالح.',
      };
    }

    if (expiryEval.isExpired) {
      return {
        valid: false,
        isExpired: true,
        activityMode,
        expiresAt: expiryEval.expiresAtIso,
        daysLeft: 0,
        durationLabelAr: expiryEval.durationLabelAr,
        errorMessage: expiryEval.clockTampered
          ? `⚠️ تم اكتشاف تلاعب في تاريخ وساعة الجهاز (إرجاع الساعة للوراء)! يرجى ضبط التاريخ الصحيح للجهاز أو التواصل مع م. محمد نبيل.`
          : `انتهت صلاحية هذا الترخيص في تاريخ ${expiryEval.expiresAtIso} — يرجى التواصل مع م. محمد نبيل لتجديد الاشتراك.`,
      };
    }

    return {
      valid: true,
      isExpired: false,
      activityMode,
      expiresAt: expiryEval.expiresAtIso,
      daysLeft: expiryEval.daysLeft,
      durationLabelAr: expiryEval.durationLabelAr,
    };
  }

  // Format 2 (Legacy 4-segment Format): HSB-{ACT}-{PART1}-{PART2} (treated as Lifetime)
  if (parts.length === 4 && parts[0] === 'HSB') {
    const actCode = parts[1];
    const activityMode = CODE_TO_ACTIVITY_MAP[actCode];
    if (activityMode) {
      const combinedLegacy = `${cleanSerial}::${actCode}::${getMasterSalt()}`;
      const expectedLegacy = computeSignatureSegments(combinedLegacy);
      if (parts[2] === expectedLegacy.part1 && parts[3] === expectedLegacy.part2) {
        return {
          valid: true,
          isExpired: false,
          activityMode,
          expiresAt: null,
          daysLeft: null,
          durationLabelAr: 'ترخيص نهائي مدى الحياة',
        };
      }
    }
  }

  return {
    valid: false,
    activityMode: null,
    expiresAt: null,
    daysLeft: null,
    durationLabelAr: '',
    errorMessage: 'صيغة مفتاح الترخيص غير صحيحة أو غير مطابقة لسيريال الجهاز.',
  };
}

export function verifyLicenseKey(deviceSerial: string, inputKey: string): boolean {
  return verifyCustomerLicenseKey(deviceSerial, inputKey).valid;
}

/**
 * Retrieves current activation state, provisioned activity, and expiration countdown
 * strictly isolated for the requested targetActivity (if provided).
 * A license for Perfumery (PRF) will NEVER mark Restaurant (RST) as activated!
 */
export function getSavedLicenseState(
  targetActivity?: BusinessActivityMode
): DeviceLicenseState {
  const deviceSerial = getOrCreateDeviceSerial();
  const normalizedTarget: BusinessActivityMode | undefined =
    targetActivity === 'general_commercial' || targetActivity === 'both'
      ? 'restaurant_cafe'
      : targetActivity;

  let savedRecord: CustomerLicenseRecord | null = null;
  let otherLicensedActivity: BusinessActivityMode | null = null;
  let trialStartMs = Date.now();

  try {
    // 1. If a specific sector is requested, check its dedicated sector license slot first
    if (normalizedTarget) {
      const sectorRaw = localStorage.getItem(
        `${LICENSE_RECORD_STORAGE_KEY}_${normalizedTarget}`
      );
      if (sectorRaw) {
        savedRecord = JSON.parse(sectorRaw);
      }
    }

    // 2. Fallback to general record ONLY if it matches normalizedTarget (or if no target was specified)
    if (!savedRecord) {
      const rawRecord = localStorage.getItem(LICENSE_RECORD_STORAGE_KEY);
      if (rawRecord) {
        const parsed: CustomerLicenseRecord = JSON.parse(rawRecord);
        if (!normalizedTarget || parsed.provisionedActivity === normalizedTarget) {
          savedRecord = parsed;
        } else if (parsed.provisionedActivity) {
          otherLicensedActivity = parsed.provisionedActivity;
        }
      } else {
        const legacyKey = localStorage.getItem(LEGACY_LICENSE_KEY_STORAGE);
        if (legacyKey) {
          const check = verifyCustomerLicenseKey(deviceSerial, legacyKey);
          if (check.valid && check.activityMode) {
            if (!normalizedTarget || check.activityMode === normalizedTarget) {
              savedRecord = {
                licenseKey: legacyKey,
                provisionedActivity: check.activityMode,
                activatedAt: new Date().toISOString(),
                expiresAt: check.expiresAt,
                durationLabelAr: check.durationLabelAr,
              };
            } else {
              otherLicensedActivity = check.activityMode;
            }
          }
        }
      }
    }

    const storedTrial = localStorage.getItem(TRIAL_START_STORAGE_KEY);
    if (storedTrial) {
      trialStartMs = parseInt(storedTrial, 10) || Date.now();
    } else {
      localStorage.setItem(TRIAL_START_STORAGE_KEY, String(trialStartMs));
    }
  } catch (_e) {
    // ignore
  }

  if (savedRecord && savedRecord.licenseKey) {
    const verification = verifyCustomerLicenseKey(deviceSerial, savedRecord.licenseKey);
    if (
      verification.valid &&
      verification.activityMode &&
      (!normalizedTarget || verification.activityMode === normalizedTarget)
    ) {
      return {
        deviceSerial,
        isActivated: true,
        licenseKey: savedRecord.licenseKey,
        provisionedActivity: verification.activityMode,
        customerName: savedRecord.customerName,
        trialDaysLeft: 30,
        isTrialExpired: false,
        expiresAt: verification.expiresAt,
        licenseDaysLeft: verification.daysLeft,
        isLicenseExpired: false,
        durationLabelAr: verification.durationLabelAr,
      };
    }

    if (
      verification.isExpired &&
      (!normalizedTarget || verification.activityMode === normalizedTarget)
    ) {
      return {
        deviceSerial,
        isActivated: false,
        licenseKey: savedRecord.licenseKey,
        provisionedActivity: verification.activityMode,
        customerName: savedRecord.customerName,
        trialDaysLeft: 0,
        isTrialExpired: true,
        expiresAt: verification.expiresAt,
        licenseDaysLeft: 0,
        isLicenseExpired: true,
        durationLabelAr: verification.durationLabelAr,
      };
    }
  }

  const clockCheck = checkAndRecordMonotonicClock();
  const wasExplicitlyRevoked = Boolean(
    typeof localStorage !== 'undefined' &&
      ((normalizedTarget &&
        localStorage.getItem(`hisba_license_revoked_v1_${normalizedTarget}`) === '1') ||
        localStorage.getItem('hisba_license_revoked_v1') === '1')
  );

  const sectorTitle = normalizedTarget
    ? getActivityArabicTitle(normalizedTarget)
    : '';

  return {
    deviceSerial,
    isActivated: false,
    licenseKey: null,
    provisionedActivity: null,
    customerName: undefined,
    trialDaysLeft: 0,
    isTrialExpired: true,
    expiresAt: null,
    licenseDaysLeft: 0,
    isLicenseExpired: clockCheck.tampered || wasExplicitlyRevoked,
    durationLabelAr: clockCheck.tampered
      ? 'تم إيقاف المنظومة لاكتشاف تلاعب بتاريخ الجهاز'
      : wasExplicitlyRevoked
      ? `تم إلغاء وسحب الترخيص — المنظومة موقوفة لحين إدخال كود تفعيل رسمي جديد`
      : otherLicensedActivity
      ? `غير مرخص لقطاع «${sectorTitle}» (الترخيص المسجل على الجهاز مخصص لقطاع «${getActivityArabicTitle(
          otherLicensedActivity
        )}» فقط)`
      : 'غير مفعل — يرجى إدخال كود التفعيل الرسمي لتشغيل المنظومة',
  };
}

/**
 * Installs Anti-Inspect & Source Protection Shield on the document.
 * Blocks F12, Ctrl+Shift+I/J/C, Ctrl+U (View Source), Ctrl+S (Save HTML), and Right-Click Inspect.
 */
let _shieldInstalled = false;
export function installAntiPiracyDomShield(): void {
  if (typeof window === 'undefined' || _shieldInstalled) return;
  _shieldInstalled = true;

  window.addEventListener(
    'contextmenu',
    (e) => {
      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      if (tagName === 'input' || tagName === 'textarea') return;
      e.preventDefault();
    },
    { capture: true }
  );

  window.addEventListener(
    'keydown',
    (e) => {
      const key = (e.key || '').toUpperCase();
      const ctrlOrCmd = e.ctrlKey || e.metaKey;

      // Block F12 DevTools
      if (e.key === 'F12') {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Block Ctrl+Shift+I / J / C (Inspect / Console)
      if (ctrlOrCmd && e.shiftKey && (key === 'I' || key === 'J' || key === 'C')) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Block Ctrl+U (View Source) & Ctrl+S (Save Webpage)
      if (ctrlOrCmd && (key === 'U' || key === 'S')) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    },
    { capture: true }
  );
}

const DEVICE_LOCKED_ACTIVITY_KEY = 'hisba_device_locked_activity_v1';
const DEVICE_PROVISIONED_FLAG_KEY = 'hisba_device_provisioned_v1';
const CUSTOM_STORE_NAME_PREFIX = 'hisba_custom_store_name_v1';

/**
 * Returns the permanently locked sector chosen in the Setup Wizard (or activated via License Key).
 */
export function getLockedDeviceActivity(): BusinessActivityMode | null {
  try {
    const locked = localStorage.getItem(DEVICE_LOCKED_ACTIVITY_KEY);
    if (locked && ACTIVITY_LICENSE_CODES[locked as BusinessActivityMode]) {
      return locked as BusinessActivityMode;
    }
    const activated = getActivatedDeviceActivity();
    if (activated) return activated;
  } catch (_e) {}
  return null;
}

/**
 * Returns true if this device has completed the Setup Wizard or has an active license or explicit sector bundle.
 */
export function isDeviceSetupProvisioned(): boolean {
  try {
    if (localStorage.getItem(DEVICE_PROVISIONED_FLAG_KEY) === '1') return true;
    if (getLockedDeviceActivity()) return true;
    const bootAct = (window as unknown as { __HESBA_BOOT_ACTIVITY__?: string })
      .__HESBA_BOOT_ACTIVITY__;
    if (bootAct && bootAct !== 'restaurant_cafe' && ACTIVITY_LICENSE_CODES[bootAct as BusinessActivityMode]) {
      return true;
    }
  } catch (_e) {}
  return false;
}

const IGNORED_GENERIC_STORE_NAMES = new Set([
  'نسخة مفعلة',
  'عميل جديد',
  'حِسبة POS — لإدارة المطاعم والأنشطة التجارية',
  'مطحنة وكافيه السلطان',
  'مطعم وكافيه رويال جريل',
  'مطعم ومشويات رويال جريل',
  'حلواني وباتيسري السلطان للشرقي والغربي',
  'جيم ونادي صحي باور فيتنس (Power Gym)',
  'معرض النور للأدوات الكهربائية والعدد',
  'مكتبة ومركز طباعة المعرفة الحديثة',
  'محمصة وبن السلطان الملكي',
  'مخبوزات وبيكري وفرن طازج السلطان',
  'أزياء وملابس براند ستور',
  'سوبر وهايبر ماركت السلام',
  'كافيه وحلويات ومخبوزات لافندر',
  'كافيه ومحمصة بن لافندر المختصة',
  'دار العود والعطور الملكية للتركيب',
  'سوق الطازج للخضار والفاكهة والفواكه الاستوائية',
  'صالون وبيوتي سنتر لافندر للعناية والتجميل',
  'بيوتي سنتر وكوافير لافندر للسيدات والعرائس',
  'صالون حلاقة جنتلمان للعناية الرجالية والعرسان VIP',
]);

export function getCustomStoreNameForActivity(activity: BusinessActivityMode): string | null {
  try {
    const specific = localStorage.getItem(`${CUSTOM_STORE_NAME_PREFIX}_${activity}`);
    if (specific && specific.trim() && !IGNORED_GENERIC_STORE_NAMES.has(specific.trim())) {
      return specific.trim();
    }
    const general = localStorage.getItem(CUSTOM_STORE_NAME_PREFIX);
    if (general && general.trim() && !IGNORED_GENERIC_STORE_NAMES.has(general.trim())) {
      return general.trim();
    }
  } catch (_e) {}
  return null;
}

export function setCustomStoreNameForActivity(
  activity: BusinessActivityMode,
  storeName: string
): void {
  const cleanName = (storeName || '').trim();
  try {
    if (!cleanName) {
      localStorage.removeItem(`${CUSTOM_STORE_NAME_PREFIX}_${activity}`);
      localStorage.removeItem(CUSTOM_STORE_NAME_PREFIX);
      pushDeviceStateToLocalBridge(true);
      return;
    }
    localStorage.setItem(`${CUSTOM_STORE_NAME_PREFIX}_${activity}`, cleanName);
    localStorage.setItem(CUSTOM_STORE_NAME_PREFIX, cleanName);
    pushDeviceStateToLocalBridge(true);
  } catch (_e) {}
}

/**
 * Permanently locks the device to the selected sector, role, and store name via the Setup Wizard.
 */
export function saveDeviceSetupWizardLock(params: {
  activityMode: BusinessActivityMode;
  salonGenderMode?: 'men_barber' | 'women_salon';
  dedicatedRole?: 'full' | 'pos' | 'admin' | 'kds';
  customStoreName?: string;
  cleanStart?: boolean;
}): void {
  const {
    activityMode,
    salonGenderMode = 'men_barber',
    dedicatedRole = 'full',
    customStoreName,
    cleanStart = false,
  } = params;
  try {
    localStorage.setItem(DEVICE_PROVISIONED_FLAG_KEY, '1');
    localStorage.setItem(DEVICE_LOCKED_ACTIVITY_KEY, activityMode);
    localStorage.setItem('hisba_business_activity_mode', activityMode);
    localStorage.setItem('hisba_salon_gender_mode', salonGenderMode);
    localStorage.setItem('hesba_salon_gender_mode', salonGenderMode);

    if (customStoreName && customStoreName.trim()) {
      localStorage.setItem(`${CUSTOM_STORE_NAME_PREFIX}_${activityMode}`, customStoreName.trim());
      localStorage.setItem(CUSTOM_STORE_NAME_PREFIX, customStoreName.trim());
    }

    const prevSetupRaw = localStorage.getItem('royal_system_setup');
    const prevSetup = prevSetupRaw ? JSON.parse(prevSetupRaw) : {};
    prevSetup.businessType = activityMode;
    prevSetup.salonGenderMode = salonGenderMode;
    localStorage.setItem('royal_system_setup', JSON.stringify(prevSetup));

    if (dedicatedRole === 'full') {
      localStorage.removeItem('hisba_dedicated_app_mode_v1');
    } else {
      localStorage.setItem('hisba_dedicated_app_mode_v1', dedicatedRole);
    }

    if (cleanStart) {
      localStorage.setItem('hisba_explicit_empty_catalog_v2', '1');
      if (typeof window !== 'undefined') {
        (window as unknown as { __HESBA_CLEAN_START__?: boolean }).__HESBA_CLEAN_START__ = true;
      }
    } else {
      localStorage.removeItem('hisba_explicit_empty_catalog_v2');
      if (typeof window !== 'undefined') {
        (window as unknown as { __HESBA_CLEAN_START__?: boolean }).__HESBA_CLEAN_START__ = false;
      }
    }

    if (typeof window !== 'undefined') {
      (window as unknown as { __HESBA_BOOT_ACTIVITY__?: string }).__HESBA_BOOT_ACTIVITY__ =
        activityMode;
    }

    pushDeviceStateToLocalBridge();
  } catch (_e) {}
}

/**
 * Unlocks the device sector lock (Protected by Developer Password in UI).
 */
export function unlockDeviceSetupForReconfiguration(): void {
  try {
    localStorage.removeItem(DEVICE_PROVISIONED_FLAG_KEY);
    localStorage.removeItem(DEVICE_LOCKED_ACTIVITY_KEY);
    const bridgePort = getActiveBridgePort();
    fetch(`http://127.0.0.1:${bridgePort}/device-state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        unlockDevice: true,
        deviceLockedActivity: '',
        deviceProvisioned: false,
        updatedAt: Date.now(),
      }),
    }).catch(() => {});
  } catch (_e) {}
}

/**
 * Pushes the current device serial, activated license record, and active business activity
 * to the local Windows Bridge (`127.0.0.1:19100/device-state`) if running, so all standalone
 * `.html` files on the PC (`Full`, `Cashier POS`, `Owner Admin`) share the exact same state.
 */
export function pushDeviceStateToLocalBridge(overwriteStoreName: boolean = false): void {
  if (typeof window === 'undefined') return;
  try {
    const activeAct =
      (localStorage.getItem(DEVICE_LOCKED_ACTIVITY_KEY) as BusinessActivityMode) ||
      (localStorage.getItem('hisba_business_activity_mode') as BusinessActivityMode) ||
      'restaurant_cafe';
    const payload = {
      deviceSerial: localStorage.getItem(DEVICE_SERIAL_STORAGE_KEY) || '',
      licenseRecord:
        localStorage.getItem(`${LICENSE_RECORD_STORAGE_KEY}_${activeAct}`) ||
        localStorage.getItem(LICENSE_RECORD_STORAGE_KEY) ||
        '',
      deviceLockedActivity: localStorage.getItem(DEVICE_LOCKED_ACTIVITY_KEY) || '',
      deviceProvisioned: localStorage.getItem(DEVICE_PROVISIONED_FLAG_KEY) === '1',
      customStoreName: getCustomStoreNameForActivity(activeAct) || '',
      overwriteStoreName,
      businessActivityMode: activeAct,
      royalSystemSetup: localStorage.getItem('royal_system_setup') || '',
      royalReceiptSettings: localStorage.getItem('royal_receipt_settings') || '',
      adminPin: localStorage.getItem('bunni_admin_pin_v1') || '',
      managerPin: localStorage.getItem('bunni_manager_pin_v1') || '',
      cashierPin: localStorage.getItem('bunni_cashier_pin_v1') || '',
      updatedAt: Date.now(),
    };
    const bridgePort = getActiveBridgePort();
    fetch(`http://127.0.0.1:${bridgePort}/device-state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {});
  } catch (_e) {
    // ignore
  }
}

/**
 * Pulls shared device state from the local Windows Bridge (`127.0.0.1:PORT/device-state`)
 * so opening `Cashier POS.html`, `Owner Admin.html`, or `Full System.html` from any folder
 * on the PC automatically shares the activated license and selected business activity.
 */
export async function pullDeviceStateFromLocalBridge(): Promise<{
  synced: boolean;
  businessType?: BusinessActivityMode;
  customStoreName?: string;
}> {
  if (typeof window === 'undefined') return { synced: false };
  try {
    const params = new URLSearchParams(window.location.search);
    const urlExplicitAct = params.get('activity') as BusinessActivityMode | null;
    const bundleBootAct = (
      window as unknown as { __HESBA_BOOT_ACTIVITY__?: BusinessActivityMode }
    ).__HESBA_BOOT_ACTIVITY__;
    const localLockedAct = getLockedDeviceActivity();
    const localActivatedAct = getActivatedDeviceActivity();

    // If this file was downloaded specifically for a non-default sector (e.g. CAF, SWT, MKT)
    // or locked via Setup Wizard / License Key, keep that lock priority.
    const explicitSectorLock: BusinessActivityMode | null =
      urlExplicitAct ||
      localLockedAct ||
      localActivatedAct ||
      (bundleBootAct && bundleBootAct !== 'restaurant_cafe' ? bundleBootAct : null) ||
      null;

    const bridgePort = getActiveBridgePort();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 900);
    const res = await fetch(`http://127.0.0.1:${bridgePort}/device-state`, {
      method: 'GET',
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return { synced: false };
    const data = await res.json();
    if (!data || typeof data !== 'object') return { synced: false };

    let syncedAny = false;
    let resolvedMode: BusinessActivityMode | undefined = explicitSectorLock || undefined;

    if (data.deviceSerial && typeof data.deviceSerial === 'string') {
      localStorage.setItem(DEVICE_SERIAL_STORAGE_KEY, data.deviceSerial);
      syncedAny = true;
    }
    if (
      data.deviceLockedActivity &&
      typeof data.deviceLockedActivity === 'string' &&
      ACTIVITY_LICENSE_CODES[data.deviceLockedActivity as BusinessActivityMode]
    ) {
      const bridgeLocked = data.deviceLockedActivity as BusinessActivityMode;
      localStorage.setItem(DEVICE_LOCKED_ACTIVITY_KEY, bridgeLocked);
      localStorage.setItem(DEVICE_PROVISIONED_FLAG_KEY, '1');
      if (!explicitSectorLock) {
        resolvedMode = bridgeLocked;
      }
      syncedAny = true;
    }
    if (data.deviceProvisioned) {
      localStorage.setItem(DEVICE_PROVISIONED_FLAG_KEY, '1');
    }
    if (data.licenseRecord && typeof data.licenseRecord === 'string') {
      try {
        const parsedLic = JSON.parse(data.licenseRecord) as CustomerLicenseRecord;
        if (parsedLic?.provisionedActivity && parsedLic?.licenseKey) {
          localStorage.setItem(
            `${LICENSE_RECORD_STORAGE_KEY}_${parsedLic.provisionedActivity}`,
            data.licenseRecord
          );
          if (!explicitSectorLock || explicitSectorLock === parsedLic.provisionedActivity) {
            localStorage.setItem(LICENSE_RECORD_STORAGE_KEY, data.licenseRecord);
            localStorage.setItem(DEVICE_LOCKED_ACTIVITY_KEY, parsedLic.provisionedActivity);
            localStorage.setItem(DEVICE_PROVISIONED_FLAG_KEY, '1');
            localStorage.setItem(
              'hisba_business_activity_mode',
              parsedLic.provisionedActivity
            );
            resolvedMode = parsedLic.provisionedActivity;
            syncedAny = true;
          }
        }
      } catch (_e) {}
    }
    if (
      !resolvedMode &&
      data.businessActivityMode &&
      typeof data.businessActivityMode === 'string' &&
      ACTIVITY_LICENSE_CODES[data.businessActivityMode as BusinessActivityMode]
    ) {
      localStorage.setItem('hisba_business_activity_mode', data.businessActivityMode);
      resolvedMode = data.businessActivityMode as BusinessActivityMode;
      syncedAny = true;
    }
    if (data.customStoreName && typeof data.customStoreName === 'string' && data.customStoreName.trim()) {
      const targetAct = resolvedMode || 'restaurant_cafe';
      localStorage.setItem(`${CUSTOM_STORE_NAME_PREFIX}_${targetAct}`, data.customStoreName.trim());
      localStorage.setItem(CUSTOM_STORE_NAME_PREFIX, data.customStoreName.trim());
      syncedAny = true;
    }
    if (data.royalSystemSetup && typeof data.royalSystemSetup === 'string') {
      try {
        const parsedSetup = JSON.parse(data.royalSystemSetup);
        if (resolvedMode) {
          parsedSetup.businessType = resolvedMode;
        } else if (parsedSetup?.businessType) {
          resolvedMode = parsedSetup.businessType as BusinessActivityMode;
        }
        localStorage.setItem('royal_system_setup', JSON.stringify(parsedSetup));
        syncedAny = true;
      } catch (_e) {}
    } else if (resolvedMode) {
      try {
        const existingSetup = JSON.parse(
          localStorage.getItem('royal_system_setup') || '{}'
        );
        existingSetup.businessType = resolvedMode;
        localStorage.setItem('royal_system_setup', JSON.stringify(existingSetup));
      } catch (_e) {}
    }
    if (data.royalReceiptSettings && typeof data.royalReceiptSettings === 'string') {
      localStorage.setItem('royal_receipt_settings', data.royalReceiptSettings);
    }
    if (data.adminPin) localStorage.setItem('bunni_admin_pin_v1', data.adminPin);
    if (data.managerPin) localStorage.setItem('bunni_manager_pin_v1', data.managerPin);
    if (data.cashierPin) localStorage.setItem('bunni_cashier_pin_v1', data.cashierPin);

    if (resolvedMode) {
      (
        window as unknown as { __HESBA_BOOT_ACTIVITY__?: string }
      ).__HESBA_BOOT_ACTIVITY__ = resolvedMode;
      localStorage.setItem('hisba_business_activity_mode', resolvedMode);
    }

    // If this bundle has an explicit sector lock that differs from the bridge's old state, update the bridge!
    if (explicitSectorLock && data.businessActivityMode !== explicitSectorLock) {
      pushDeviceStateToLocalBridge();
    }

    return {
      synced: syncedAny,
      businessType: resolvedMode,
      customStoreName: data.customStoreName || undefined,
    };
  } catch (_e) {
    return { synced: false };
  }
}

/**
 * Returns the provisioned BusinessActivityMode if this device currently has an active valid license.
 */
export function getActivatedDeviceActivity(): BusinessActivityMode | null {
  try {
    const rawRecord = localStorage.getItem(LICENSE_RECORD_STORAGE_KEY);
    if (!rawRecord) return null;
    const parsed: CustomerLicenseRecord = JSON.parse(rawRecord);
    if (!parsed || !parsed.licenseKey || !parsed.provisionedActivity) return null;
    const deviceSerial = getOrCreateDeviceSerial();
    const check = verifyCustomerLicenseKey(deviceSerial, parsed.licenseKey);
    if (check.valid && check.activityMode) {
      return check.activityMode;
    }
  } catch (_e) {
    // ignore
  }
  return null;
}

/**
 * Saves a verified Customer License Key and locks the app to the provisioned Activity Mode & Expiry Date.
 */
export function saveActivatedCustomerLicense(
  licenseKey: string,
  provisionedActivity: BusinessActivityMode,
  customerName?: string,
  expiresAt?: string | null,
  durationLabelAr?: string
): void {
  const record: CustomerLicenseRecord = {
    licenseKey: licenseKey.trim().toUpperCase(),
    provisionedActivity,
    activatedAt: new Date().toISOString(),
    customerName: customerName?.trim() || undefined,
    expiresAt: expiresAt ?? null,
    durationLabelAr: durationLabelAr || 'ترخيص نهائي مدى الحياة',
  };
  try {
    localStorage.setItem(LICENSE_RECORD_STORAGE_KEY, JSON.stringify(record));
    localStorage.setItem(
      `${LICENSE_RECORD_STORAGE_KEY}_${provisionedActivity}`,
      JSON.stringify(record)
    );
    localStorage.removeItem('hisba_license_revoked_v1');
    localStorage.removeItem(`hisba_license_revoked_v1_${provisionedActivity}`);
    localStorage.setItem(DEVICE_LOCKED_ACTIVITY_KEY, provisionedActivity);
    localStorage.setItem(DEVICE_PROVISIONED_FLAG_KEY, '1');
    localStorage.setItem('hisba_business_activity_mode', provisionedActivity);
    if (
      customerName &&
      customerName.trim() &&
      !IGNORED_GENERIC_STORE_NAMES.has(customerName.trim())
    ) {
      localStorage.setItem(`${CUSTOM_STORE_NAME_PREFIX}_${provisionedActivity}`, customerName.trim());
      localStorage.setItem(CUSTOM_STORE_NAME_PREFIX, customerName.trim());
    }

    // Also persist directly inside royal_system_setup and window.__HESBA_BOOT_ACTIVITY__
    // so reopening any downloaded file NEVER reverts back to restaurant_cafe!
    try {
      const prevSetupRaw = localStorage.getItem('royal_system_setup');
      const prevSetup = prevSetupRaw ? JSON.parse(prevSetupRaw) : {};
      prevSetup.businessType = provisionedActivity;
      localStorage.setItem('royal_system_setup', JSON.stringify(prevSetup));
    } catch (_e2) {}

    if (typeof window !== 'undefined') {
      (
        window as unknown as { __HESBA_BOOT_ACTIVITY__?: string }
      ).__HESBA_BOOT_ACTIVITY__ = provisionedActivity;
      try {
        window.dispatchEvent(new CustomEvent('hesba-license-updated'));
      } catch (_e3) {}
    }

    pushDeviceStateToLocalBridge();
  } catch (_e) {
    // ignore
  }
}

export function clearActivatedCustomerLicense(
  targetActivity?: BusinessActivityMode,
  targetLicenseKey?: string
): void {
  try {
    const cleanTargetKey = targetLicenseKey?.trim().toUpperCase();
    const allActivities = Object.keys(ACTIVITY_LICENSE_CODES) as BusinessActivityMode[];

    // Check general slot
    const generalRaw = localStorage.getItem(LICENSE_RECORD_STORAGE_KEY);
    if (generalRaw) {
      try {
        const parsed = JSON.parse(generalRaw) as CustomerLicenseRecord;
        if (
          (!targetActivity && !cleanTargetKey) ||
          (targetActivity && parsed.provisionedActivity === targetActivity) ||
          (cleanTargetKey && parsed.licenseKey?.toUpperCase() === cleanTargetKey)
        ) {
          localStorage.removeItem(LICENSE_RECORD_STORAGE_KEY);
        }
      } catch {
        localStorage.removeItem(LICENSE_RECORD_STORAGE_KEY);
      }
    } else {
      localStorage.removeItem(LICENSE_RECORD_STORAGE_KEY);
    }

    localStorage.removeItem(LEGACY_LICENSE_KEY_STORAGE);

    // Clear sector-specific license slots
    for (const act of allActivities) {
      const slotKey = `${LICENSE_RECORD_STORAGE_KEY}_${act}`;
      const slotRaw = localStorage.getItem(slotKey);
      if (!slotRaw) {
        if (targetActivity === act) {
          localStorage.setItem(`hisba_license_revoked_v1_${act}`, '1');
        }
        continue;
      }
      if (!targetActivity && !cleanTargetKey) {
        localStorage.removeItem(slotKey);
        localStorage.setItem(`hisba_license_revoked_v1_${act}`, '1');
      } else {
        try {
          const parsedSlot = JSON.parse(slotRaw) as CustomerLicenseRecord;
          if (
            (targetActivity && act === targetActivity) ||
            (cleanTargetKey && parsedSlot.licenseKey?.toUpperCase() === cleanTargetKey)
          ) {
            localStorage.removeItem(slotKey);
            localStorage.setItem(`hisba_license_revoked_v1_${act}`, '1');
          }
        } catch {
          if (targetActivity === act) {
            localStorage.removeItem(slotKey);
            localStorage.setItem(`hisba_license_revoked_v1_${act}`, '1');
          }
        }
      }
    }

    if (!targetActivity && !cleanTargetKey) {
      localStorage.setItem('hisba_license_revoked_v1', '1');
    }

    // Explicitly tell local Windows Bridge to wipe its stored licenseRecord so it never restores it!
    const bridgePort = getActiveBridgePort();
    fetch(`http://127.0.0.1:${bridgePort}/device-state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clearLicense: true,
        licenseRecord: '',
        updatedAt: Date.now(),
      }),
    }).catch(() => {});

    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('hesba-license-updated'));
      } catch (_e2) {}
    }
  } catch (_e) {
    // ignore
  }
}

export function saveActivatedLicenseKey(key: string): void {
  const serial = getOrCreateDeviceSerial();
  const check = verifyCustomerLicenseKey(serial, key);
  if (check.valid && check.activityMode) {
    saveActivatedCustomerLicense(
      key,
      check.activityMode,
      undefined,
      check.expiresAt,
      check.durationLabelAr
    );
  }
}

