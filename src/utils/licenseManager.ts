// SECURITY (audit LIC-KEY-ROTATION): owner renewed the Ed25519 signing key; only its
// public half is pinned here. Licenses signed by the retired key now fail verification.
import * as ed from '@noble/ed25519';
import { sha256, sha512 } from '@noble/hashes/sha2.js';
import { BusinessActivityMode } from '../types';
import { getActiveBridgePort, getLocalBridgeAuthHeaders } from './directPrinter';
import { auth as firebaseAuth, fetchCloudDeviceActivation } from './firebaseSync';
import { deriveDeviceSealHex } from './securityEngine';
import { resolveApiUrl } from './lanClient';

ed.hashes.sha512 = sha512;

/**
 * HESBA POS - ASYMMETRIC ED25519 VERIFY-ONLY LICENSE ENGINE
 * -------------------------------------------------------------------------------
 * Engineered by: Eng. Mohamed Nabil (م. محمد نبيل)
 *
 * Security Architecture:
 *   - Client bundle embeds ONLY the 32-byte Ed25519 Public Verification Key.
 *   - Private signing key and key generation tools live strictly outside client
 *     builds (`developer-vault/`) and NEVER enter `src/`, `public/`, or `dist/`.
 *   - Mathematically impossible to forge or generate licenses from client code.
 */

export const DEFAULT_HESBA_LICENSE_PUBLIC_KEY_HEX =
  'f36a99c5affcf056990a05d6dfec1d59fdc00a05949baef6636e9e0afa8bc6da';

let _runtimePublicKeyHex: string | null = null;

const DEVICE_SERIAL_STORAGE_KEY = 'hisba_device_serial_v1';
const DEVICE_ANCHOR_STORAGE_KEY = 'hisba_device_anchor_v1';
const LICENSE_RECORD_STORAGE_KEY = 'hisba_license_record_v2';
const LEGACY_LICENSE_KEY_STORAGE = 'hisba_license_key_v1';
const TRIAL_START_STORAGE_KEY = 'hisba_trial_start_v1';
// SECURITY (audit 2.2): the trial start used to be a bare timestamp, so clearing the record
// restarted the trial. It is now sealed with the device serial and mirrored into a second key.
const TRIAL_ANCHOR_STORAGE_KEY = 'hisba_trial_anchor_v1';
const MONOTONIC_CLOCK_STORAGE_KEY = 'hisba_monotonic_clock_v2';

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromBase64Url(b64u: string): Uint8Array {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

/**
 * SECURITY (audit C-01): the license verification key is pinned to the build.
 *
 * It used to be read from `window.__HESBA_LICENSE_PUBLIC_KEY__` and could be replaced at
 * runtime through `setActiveLicensePublicKeyHex`, which let an attacker inject their own
 * public key, sign a `LIFETIME` license for their own serial and activate the app without
 * the developer key. Only the compiled-in constant is trusted now; no `window`, `localStorage`
 * or server-provided key can ever introduce a verification key of its own.
 */
export function getActiveLicensePublicKeyHex(): string {
  return DEFAULT_HESBA_LICENSE_PUBLIC_KEY_HEX;
}

/**
 * Kept for the offline keygen/vault tooling that compiles a bundle with an explicit key.
 * A runtime override is accepted only when it equals the compiled-in key; anything else is
 * ignored, so this can never widen license acceptance in a shipped build.
 */
export function setActiveLicensePublicKeyHex(pkHex: string): boolean {
  const clean = (pkHex || '')
    .trim()
    .toLowerCase()
    .replace(/[^0-9a-f]/g, '');
  if (clean.length !== 64) return false;
  if (clean !== DEFAULT_HESBA_LICENSE_PUBLIC_KEY_HEX) return false;
  _runtimePublicKeyHex = clean;
  return true;
}

/**
 * SECURITY (audit C-01): the server can no longer rotate the verification key at runtime.
 * It only *reports* its key so the owner console can show it; a mismatch with the compiled-in
 * key means the build must be recompiled with the new key — never silently retrusted.
 */
export async function refreshLicensePublicKeyFromServer(): Promise<string> {
  const current = getActiveLicensePublicKeyHex();
  if (typeof window === 'undefined') return current;
  const proto = window.location?.protocol || '';
  if (proto !== 'http:' && proto !== 'https:') return current;
  try {
    // SECURITY (audit C-01): the endpoint now needs a signed-in owner token — report only, never
    // trust, exactly as before.
    const idToken = await firebaseAuth.currentUser?.getIdToken().catch(() => '') || '';
    if (!idToken) return current;
    const resp = await fetch(resolveApiUrl('/api/license/public-key'), {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!resp.ok) return current;
    const data = (await resp.json().catch(() => null)) as {
      ok?: boolean;
      publicKeyHex?: string;
    } | null;
    const cleanPk = String(data?.publicKeyHex || '')
      .trim()
      .toLowerCase()
      .replace(/[^0-9a-f]/g, '');
    if (data?.ok && cleanPk.length === 64 && cleanPk !== current) {
      console.warn(
        'HESBA_LICENSE_KEY_MISMATCH: the server signing key differs from the compiled-in key. ' +
          'Licenses signed with the new key will be rejected until this build is recompiled.'
      );
    }
  } catch {
    // offline or unreachable
  }
  return current;
}

function verifyEd25519WithKnownKeys(
  sigBytes: Uint8Array,
  msgBytes: Uint8Array
): boolean {
  const activeHex = getActiveLicensePublicKeyHex();
  try {
    return ed.verify(sigBytes, msgBytes, hexToBytes(activeHex));
  } catch {
    return false;
  }
}

export function isClientBundleLocked(): boolean {
  if (typeof window === 'undefined') return false;
  return (window as unknown as { __HESBA_CLIENT_BUNDLE__?: boolean }).__HESBA_CLIENT_BUNDLE__ === true;
}

/**
 * Normalizes user input by converting Arabic-Indic numerals (٠-٩) to ASCII digits.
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

export const OFFICIAL_PUBLIC_APP_ORIGIN =
  'https://ais-pre-fw4jzyyu2vlmtlgfoaofml-229341283976.europe-west3.run.app';

export function getPublicShareableOrigin(): string {
  if (typeof window === 'undefined') return OFFICIAL_PUBLIC_APP_ORIGIN;
  const win = window as unknown as {
    __HESBA_SHARED_ORIGIN__?: string;
    __HESBA_API_ORIGIN__?: string;
  };
  const origin = window.location.origin || '';
  if (
    !origin ||
    origin === 'null' ||
    origin.startsWith('file:') ||
    origin.startsWith('blob:') ||
    origin.startsWith('content:') ||
    origin.startsWith('capacitor:') ||
    !origin.startsWith('http')
  ) {
    if (win.__HESBA_SHARED_ORIGIN__ && /^https?:\/\//i.test(win.__HESBA_SHARED_ORIGIN__)) {
      return win.__HESBA_SHARED_ORIGIN__;
    }
    if (win.__HESBA_API_ORIGIN__ && /^https?:\/\//i.test(win.__HESBA_API_ORIGIN__)) {
      return win.__HESBA_API_ORIGIN__.replace('//ais-dev-', '//ais-pre-');
    }
    return OFFICIAL_PUBLIC_APP_ORIGIN;
  }
  return origin.includes('//ais-dev-')
    ? origin.replace('//ais-dev-', '//ais-pre-')
    : origin;
}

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
  days: number | null;
}

export const LICENSE_DURATION_PRESETS: LicenseDurationPreset[] = [
  { id: 'trial_3d', labelAr: 'نسخة تجريبية (3 أيام)', shortBadgeAr: 'تجريبي 3 أيام', days: 3 },
  { id: 'trial_7d', labelAr: 'نسخة تجريبية (7 أيام)', shortBadgeAr: 'تجريبي 7 أيام', days: 7 },
  { id: 'trial_14d', labelAr: 'نسخة تجريبية (14 يوم)', shortBadgeAr: 'تجريبي 14 يوم', days: 14 },
  { id: 'month_1', labelAr: 'اشتراك شهري (30 يوم)', shortBadgeAr: 'شهر واحد (30 يوم)', days: 30 },
  { id: 'months_3', labelAr: 'اشتراك ربع سنوي (3 شهور / 90 يوم)', shortBadgeAr: '3 شهور (90 يوم)', days: 90 },
  { id: 'months_6', labelAr: 'اشتراك نصف سنوي (6 شهور / 180 يوم)', shortBadgeAr: '6 شهور (180 يوم)', days: 180 },
  { id: 'year_1', labelAr: 'اشتراك سنوي كامل (365 يوم)', shortBadgeAr: 'سنة كاملة (365 يوم)', days: 365 },
  { id: 'lifetime', labelAr: 'ترخيص نهائي مدى الحياة (مفتوح دائماً)', shortBadgeAr: 'مدى الحياة (مفتوح)', days: null },
];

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
  // LICENSING (audit 2.8): these two sectors were issued with a borrowed code (GYM / RST), so a
  // general-commercial licence and a gym licence were byte-identical and a combined licence was
  // indistinguishable from a café. They now have their own codes. GYM/RST stay readable below,
  // so every licence already in a customer's hands keeps verifying.
  general_commercial: 'GCM',
  both: 'BTH',
};

export const CODE_TO_ACTIVITY_MAP: Record<string, BusinessActivityMode> = {
  RST: 'restaurant_cafe',
  CAF: 'cafe_only',
  SWT: 'patisserie_sweets',
  MIL: 'coffee_mill_only',
  MKT: 'supermarket',
  FAS: 'retail_fashion',
  GYM: 'gym_fitness',
  GCM: 'general_commercial',
  BTH: 'both',
  ELC: 'electrical_hardware',
  BKS: 'bookstore_stationary',
  PRF: 'perfumery',
  VEG: 'produce_market',
  SLN: 'beauty_salon',
  SAL: 'beauty_salon',
  'SAL-MEN': 'beauty_salon',
  'SAL-WOMEN': 'beauty_salon',
  'SLN-MEN': 'beauty_salon',
  'SLN-WOMEN': 'beauty_salon',
  'SLN-WOM': 'beauty_salon',
  GEN: 'gym_fitness',
};

export function resolveSalonGenderFromActivityCode(
  actCode?: string
): 'men_barber' | 'women_salon' | undefined {
  const clean = (actCode || '').trim().toUpperCase();
  if (clean === 'SAL-MEN' || clean === 'SLN-MEN') return 'men_barber';
  if (clean === 'SAL-WOMEN' || clean === 'SLN-WOMEN' || clean === 'SLN-WOM') {
    return 'women_salon';
  }
  return undefined;
}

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
  general_commercial: 'تجاري عام وتجزئة عامة',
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
  expiresAt?: string | null;
  durationLabelAr?: string;
  recordIntegritySeal?: string;
}

export interface DeviceLicenseState {
  deviceSerial: string;
  isActivated: boolean;
  licenseKey: string | null;
  provisionedActivity: BusinessActivityMode | null;
  customerName?: string;
  trialDaysLeft: number;
  isTrialExpired: boolean;
  expiresAt: string | null;
  licenseDaysLeft: number | null;
  isLicenseExpired: boolean;
  durationLabelAr: string;
}

function computeDeviceAnchorTag(serial: string): string {
  return bytesToHex(sha256(new TextEncoder().encode(`HSB_DEV_ANCHOR_V1::${serial}`))).slice(0, 16);
}

function mirrorDeviceSerialToAnchorStore(serial: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DEVICE_ANCHOR_STORAGE_KEY, `${serial}|${computeDeviceAnchorTag(serial)}`);
    }
    if (typeof indexedDB !== 'undefined') {
      const req = indexedDB.open('hesba_device_anchor_db', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('anchors')) {
          db.createObjectStore('anchors');
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction('anchors', 'readwrite');
          tx.objectStore('anchors').put(
            { serial, tag: computeDeviceAnchorTag(serial) },
            'device_serial'
          );
        } catch {}
      };
    }
  } catch {
    // ignore best-effort anchor errors
  }
}

// --- Sealed trial start (audit 2.2) -----------------------------------------

export function computeTrialStartSeal(deviceSerial: string, startMs: number): string {
  const payload = `HSB_TRIAL_SEAL_V1|${deviceSerial.trim().toUpperCase()}|${startMs}`;
  return bytesToHex(sha256(new TextEncoder().encode(payload))).slice(0, 32);
}

/**
 * Reads `<ms>|<seal>`. Returns the start instant, `null` when nothing is stored, or `-1` when the
 * stored value was edited by hand. A legacy bare number is accepted once (its seal is written on
 * the next save), so installations that predate this change keep their original trial window.
 */
export function readSealedTrialStartMs(raw: string | null | undefined, deviceSerial: string): number | null {
  if (!raw) return null;
  const [msPart, seal] = String(raw).split('|');
  const ms = Number.parseInt(msPart, 10);
  if (!Number.isFinite(ms) || ms <= 0) return null;
  if (!seal) return ms;
  return seal === computeTrialStartSeal(deviceSerial, ms) ? ms : -1;
}

function writeSealedTrialStartMs(deviceSerial: string, startMs: number): void {
  const sealed = `${startMs}|${computeTrialStartSeal(deviceSerial, startMs)}`;
  try {
    localStorage.setItem(TRIAL_START_STORAGE_KEY, sealed);
    localStorage.setItem(TRIAL_ANCHOR_STORAGE_KEY, sealed);
  } catch {
    // ignore quota/privacy failures — the caller still holds the in-memory value
  }
}

function computeLicenseRecordSeal(
  deviceSerial: string,
  record: {
    licenseKey: string;
    provisionedActivity: BusinessActivityMode;
    activatedAt: string;
    expiresAt?: string | null;
  }
): string {
  const cleanSerial = deviceSerial.trim().toUpperCase();
  const payload = `HSB_LIC_REC_V1|${cleanSerial}|${record.licenseKey}|${record.provisionedActivity}|${record.activatedAt}|${record.expiresAt ?? ''}`;
  return bytesToHex(sha256(new TextEncoder().encode(payload))).slice(0, 32);
}

const DEVICE_SERIAL_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * SECURITY (audit 2.1): a random serial lives only in localStorage, so copying the browser
 * profile moved a whole licence to another machine and "one device per licence" was
 * unenforceable. The serial is now derived from a stable machine fingerprint (platform, engine,
 * screen, timezone, CPU count, touch support, language). A copied profile on different hardware
 * derives a different serial, so the licence no longer verifies there.
 *
 * Compatibility: an already-stored serial is always returned verbatim, so every licence issued
 * before this change keeps working — the fingerprint is only used to MINT a serial that did not
 * exist yet.
 */
export function getDeviceFingerprintSeed(): string {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { userAgentData?: { platform?: string } }) : undefined;
  const scr = typeof screen !== 'undefined' ? screen : undefined;
  const platform =
    (nav && nav.userAgentData && nav.userAgentData.platform) ||
    (nav && nav.platform) ||
    'unknown-platform';
  const parts = [
    'HSB_DEVICE_FP_V1',
    platform,
    (nav && nav.language) || '',
    // The engine major version keeps the seed stable across normal browser updates.
    (nav && typeof nav.userAgent === 'string' ? (/(?:Chrome|Firefox|Edg|Version)\/(\d+)/.exec(nav.userAgent)?.[1] ?? nav.userAgent.slice(0, 48)) : ''),
    scr ? `${Math.round(scr.width)}x${Math.round(scr.height)}x${scr.colorDepth}` : '',
    typeof devicePixelRatio === 'number' ? String(Math.round(devicePixelRatio * 100)) : '',
    (nav && typeof nav.hardwareConcurrency === 'number' ? String(nav.hardwareConcurrency) : ''),
    (nav && typeof nav.maxTouchPoints === 'number' ? String(nav.maxTouchPoints) : ''),
    String(new Date().getTimezoneOffset()),
  ];
  return parts.join('|');
}

/** Deterministic `HSB-XXXX-XXXX` serial for the current machine fingerprint. */
export function deriveDeviceSerialFromFingerprint(seed?: string): string {
  const bytes = sha256(new TextEncoder().encode(seed ?? getDeviceFingerprintSeed()));
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += DEVICE_SERIAL_ALPHABET.charAt(bytes[i] % DEVICE_SERIAL_ALPHABET.length);
  }
  return `HSB-${out.slice(0, 4)}-${out.slice(4, 8)}`;
}

export function getOrCreateDeviceSerial(): string {
  try {
    if (typeof localStorage !== 'undefined') {
      const existing = localStorage.getItem(DEVICE_SERIAL_STORAGE_KEY);
      if (existing && /^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(existing)) {
        if (!localStorage.getItem(DEVICE_ANCHOR_STORAGE_KEY)) {
          mirrorDeviceSerialToAnchorStore(existing);
        }
        return existing;
      }
      const anchorRaw = localStorage.getItem(DEVICE_ANCHOR_STORAGE_KEY) || '';
      const [anchoredSerial, anchoredTag] = anchorRaw.split('|');
      if (
        anchoredSerial &&
        /^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(anchoredSerial) &&
        anchoredTag === computeDeviceAnchorTag(anchoredSerial)
      ) {
        localStorage.setItem(DEVICE_SERIAL_STORAGE_KEY, anchoredSerial);
        return anchoredSerial;
      }
    }
  } catch (_e) {
    // ignore
  }

  // Mint a serial for THIS machine. The random fallback only survives for environments that
  // cannot expose a fingerprint (e.g. a headless test runner without navigator/screen).
  let newSerial: string;
  try {
    newSerial = deriveDeviceSerialFromFingerprint();
  } catch {
    const randBytes = new Uint8Array(8);
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(randBytes);
    } else {
      throw new Error('Secure Web Crypto CSPRNG unavailable');
    }
    const block1 = Array.from(randBytes.subarray(0, 4), (b) => DEVICE_SERIAL_ALPHABET.charAt(b % DEVICE_SERIAL_ALPHABET.length)).join('');
    const block2 = Array.from(randBytes.subarray(4, 8), (b) => DEVICE_SERIAL_ALPHABET.charAt(b % DEVICE_SERIAL_ALPHABET.length)).join('');
    newSerial = `HSB-${block1}-${block2}`;
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DEVICE_SERIAL_STORAGE_KEY, newSerial);
      mirrorDeviceSerialToAnchorStore(newSerial);
    }
  } catch (_e) {
    // ignore
  }
  return newSerial;
}

export function calculateExpiryDateFromDays(days: number | null): {
  expiryCode: string;
  expiresAtIso: string | null;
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

function computeClockChecksum(ts: number, serial: string): string {
  // SECURITY (audit C-02): the high-water mark used to be sealed with a plain SHA-256 of the
  // timestamp, so a user could simply re-seal any earlier date in DevTools and roll the clock
  // back for as long as they liked. It is now bound to the device serial AND to the internal
  // secret, so only code holding both can produce a value this device will trust.
  const bytes = new TextEncoder().encode(`HESBA_CLK_V3::${serial}::${ts}::${deriveDeviceSealHex('monotonic_clock')}`);
  return bytesToHex(sha256(bytes)).slice(0, 32);
}

/**
 * Anti-Clock Rollback Trap (Monotonic High-Water Mark Timestamp)
 */
export function checkAndRecordMonotonicClock(): {
  tampered: boolean;
  lastRecordedIso?: string;
} {
  const nowMs = Date.now();
  const serial = getOrCreateDeviceSerial();
  try {
    const raw = localStorage.getItem(MONOTONIC_CLOCK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { ts: number; h: string };
      if (parsed && typeof parsed.ts === 'number' && typeof parsed.h === 'string') {
        if (parsed.h === computeClockChecksum(parsed.ts, serial)) {
          if (nowMs + 12 * 60 * 60 * 1000 < parsed.ts) {
            return {
              tampered: true,
              lastRecordedIso: new Date(parsed.ts).toISOString().slice(0, 10),
            };
          }
        }
      }
    }

    // Only a value we could have sealed ourselves may raise the high-water mark; anything else
    // (hand-edited, or sealed by an older build) is treated as "no record" and rebuilt.
    const recordedTs = raw ? Number(JSON.parse(raw)?.ts || 0) : 0;
    const prevTs =
      raw && JSON.parse(raw)?.h === computeClockChecksum(recordedTs, serial) ? recordedTs : 0;
    const maxTs = Math.max(nowMs, prevTs);
    localStorage.setItem(
      MONOTONIC_CLOCK_STORAGE_KEY,
      JSON.stringify({ ts: maxTs, h: computeClockChecksum(maxTs, serial) })
    );
  } catch (_e) {
    // ignore
  }
  return { tampered: false };
}

export function resetMonotonicClockWithAuthority(): void {
  const nowMs = Date.now();
  const serial = getOrCreateDeviceSerial();
  try {
    localStorage.setItem(
      MONOTONIC_CLOCK_STORAGE_KEY,
      JSON.stringify({ ts: nowMs, h: computeClockChecksum(nowMs, serial) })
    );
  } catch (_e) {}
}

export function evaluateExpiryCode(expiryCode: string): {
  isValidFormat: boolean;
  expiresAtIso: string | null;
  daysLeft: number | null;
  isExpired: boolean;
  durationLabelAr: string;
  clockTampered?: boolean;
} {
  const clean = expiryCode.trim().replace(/-/g, '').toUpperCase();
  if (!clean || clean === 'LIFETIME' || clean === 'LIFE') {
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
 * Extracts raw `HSB2....` or `HSB2U....` token from pasted text or `.hesbalic` JSON content.
 */
export function extractLicenseTokenString(rawInput: string): string {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { token?: string };
      if (parsed && typeof parsed.token === 'string') {
        return parsed.token.trim();
      }
    } catch {
      return '';
    }
  }
  return trimmed;
}

interface SignedLicensePayload {
  v: number;
  id?: string;
  ser: string;
  act: string;
  exp: string | null;
  iat?: string;
  name?: string;
}

/**
 * Verifies an Ed25519-signed Customer License Token (`HSB2.<payload_b64u>.<sig_b64u>`)
 * or `.hesbalic` file content strictly using the embedded Public Verification Key.
 * Zero private key or secret salt exists in the client bundle.
 */
export function verifyCustomerLicenseKey(
  deviceSerial: string,
  inputKey: string
): {
  valid: boolean;
  isExpired?: boolean;
  activityMode: BusinessActivityMode | null;
  activityCode?: string;
  salonGenderMode?: 'men_barber' | 'women_salon';
  expiresAt: string | null;
  daysLeft: number | null;
  durationLabelAr: string;
  customerName?: string;
  normalizedToken?: string;
  errorMessage?: string;
} {
  const token = extractLicenseTokenString(inputKey);
  const cleanSerial = deviceSerial.trim().toUpperCase();

  if (!token) {
    return {
      valid: false,
      activityMode: null,
      expiresAt: null,
      daysLeft: null,
      durationLabelAr: '',
      errorMessage: 'يرجى إدخال كود التفعيل الصادر من الدعم أو رفع ملف الترخيص.',
    };
  }

  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'HSB2') {
    return {
      valid: false,
      activityMode: null,
      expiresAt: null,
      daysLeft: null,
      durationLabelAr: '',
      errorMessage:
        'صيغة كود التفعيل غير مدعومة. يرجى استخدام كود تفعيل أو ملف ترخيص صحيح صادر من الدعم.',
    };
  }

  try {
    const msgBytes = new TextEncoder().encode(`HESBA_LIC_V2|${parts[1]}`);
    const sigBytes = fromBase64Url(parts[2]);
    if (sigBytes.length !== 64) {
      return {
        valid: false,
        activityMode: null,
        expiresAt: null,
        daysLeft: null,
        durationLabelAr: '',
        errorMessage: 'كود التفعيل غير مكتمل أو تالف.',
      };
    }

    const isSigValid = verifyEd25519WithKnownKeys(sigBytes, msgBytes);
    if (!isSigValid) {
      return {
        valid: false,
        activityMode: null,
        expiresAt: null,
        daysLeft: null,
        durationLabelAr: '',
        errorMessage: 'تعذر التحقق من كود التفعيل: الكود غير صحيح أو غير مكتمل.',
      };
    }

    const payload = JSON.parse(
      new TextDecoder().decode(fromBase64Url(parts[1]))
    ) as SignedLicensePayload;

    if (!payload || payload.v !== 2 || !payload.ser || !payload.act) {
      return {
        valid: false,
        activityMode: null,
        expiresAt: null,
        daysLeft: null,
        durationLabelAr: '',
        errorMessage: 'بيانات شهادة الترخيص غير مكتملة.',
      };
    }

    if (payload.ser.trim().toUpperCase() !== cleanSerial) {
      return {
        valid: false,
        activityMode: null,
        expiresAt: null,
        daysLeft: null,
        durationLabelAr: '',
        errorMessage: `هذا الترخيص مخصص للجهاز (${payload.ser}) ولا يطابق سيريال هذا الجهاز (${cleanSerial}).`,
      };
    }

    const cleanActCode = payload.act.trim().toUpperCase();
    const activityMode = CODE_TO_ACTIVITY_MAP[cleanActCode];
    const salonGenderMode = resolveSalonGenderFromActivityCode(cleanActCode);
    if (!activityMode) {
      return {
        valid: false,
        activityMode: null,
        expiresAt: null,
        daysLeft: null,
        durationLabelAr: '',
        errorMessage: 'كود النشاط داخل شهادة الترخيص غير معروف.',
      };
    }

    const expiryEval = evaluateExpiryCode(payload.exp || 'LIFETIME');
    if (!expiryEval.isValidFormat) {
      return {
        valid: false,
        activityMode: null,
        expiresAt: null,
        daysLeft: null,
        durationLabelAr: '',
        errorMessage: 'تاريخ الصلاحية داخل شهادة الترخيص غير صالح.',
      };
    }

    if (expiryEval.isExpired) {
      return {
        valid: false,
        isExpired: true,
        activityMode,
        activityCode: cleanActCode,
        salonGenderMode,
        expiresAt: expiryEval.expiresAtIso,
        daysLeft: 0,
        durationLabelAr: expiryEval.durationLabelAr,
        errorMessage: expiryEval.clockTampered
          ? 'تم اكتشاف عدم تطابق في تاريخ وساعة الجهاز! يرجى ضبط التاريخ الصحيح أو طلب كود فك القفل من الدعم.'
          : `انتهت صلاحية هذا الترخيص في تاريخ ${expiryEval.expiresAtIso} — يرجى التواصل مع م. محمد نبيل لتجديد الاشتراك.`,
      };
    }

    return {
      valid: true,
      isExpired: false,
      activityMode,
      activityCode: cleanActCode,
      salonGenderMode,
      expiresAt: expiryEval.expiresAtIso,
      daysLeft: expiryEval.daysLeft,
      durationLabelAr: expiryEval.durationLabelAr,
      customerName: typeof payload.name === 'string' ? payload.name : undefined,
      normalizedToken: token,
    };
  } catch {
    return {
      valid: false,
      activityMode: null,
      expiresAt: null,
      daysLeft: null,
      durationLabelAr: '',
      errorMessage: 'تعذر فك تشفير كود التفعيل — تأكد من نسخ الكود بالكامل بدون نقص.',
    };
  }
}

export function verifyLicenseKey(deviceSerial: string, inputKey: string): boolean {
  return verifyCustomerLicenseKey(deviceSerial, inputKey).valid;
}

export interface InspectedSignedLicense {
  valid: boolean;
  token?: string;
  licenseId?: string;
  deviceSerial?: string;
  activityCode?: string;
  activityMode?: BusinessActivityMode;
  salonGenderMode?: 'men_barber' | 'women_salon';
  expiresAtCode?: string;
  expiresAtIso?: string | null;
  isExpired?: boolean;
  customerName?: string;
  durationLabelAr?: string;
  errorMessage?: string;
}

/**
 * Verifies any offline-signed `HSB2` token or `.hesbalic` JSON via the embedded
 * Ed25519 Public Key and inspects its claims for Owner Cloud Publishing.
 */
export function inspectSignedLicenseToken(rawInput: string): InspectedSignedLicense {
  const token = extractLicenseTokenString(rawInput);
  if (!token) {
    return {
      valid: false,
      errorMessage: 'يرجى لصق كود التفعيل أو رفع ملف الترخيص.',
    };
  }
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'HSB2') {
    return {
      valid: false,
      errorMessage: 'صيغة كود التفعيل غير صحيحة.',
    };
  }
  try {
    const msgBytes = new TextEncoder().encode(`HESBA_LIC_V2|${parts[1]}`);
    const sigBytes = fromBase64Url(parts[2]);
    if (sigBytes.length !== 64 || !verifyEd25519WithKnownKeys(sigBytes, msgBytes)) {
      return {
        valid: false,
        errorMessage: 'كود التفعيل غير صحيح أو غير مكتمل.',
      };
    }

    const payload = JSON.parse(
      new TextDecoder().decode(fromBase64Url(parts[1]))
    ) as SignedLicensePayload;

    if (!payload || payload.v !== 2 || !payload.ser || !payload.act) {
      return { valid: false, errorMessage: 'محتوى شهادة الترخيص غير مكتمل.' };
    }

    const cleanSerial = payload.ser.trim().toUpperCase();
    const actCode = payload.act.trim().toUpperCase();
    const activityMode = CODE_TO_ACTIVITY_MAP[actCode];
    const salonGenderMode = resolveSalonGenderFromActivityCode(actCode);
    if (!activityMode) {
      return { valid: false, errorMessage: `كود النشاط (${actCode}) غير معروف.` };
    }

    const expCode = (payload.exp || 'LIFETIME').trim().toUpperCase();
    const expEval = evaluateExpiryCode(expCode);
    const safeLicenseId =
      payload.id && /^[a-zA-Z0-9_\-]{4,64}$/.test(payload.id)
        ? payload.id
        : `LIC-${cleanSerial.replace(/[^A-Z0-9]/g, '')}-${actCode}`;

    return {
      valid: true,
      token,
      licenseId: safeLicenseId,
      deviceSerial: cleanSerial,
      activityCode: actCode,
      activityMode,
      salonGenderMode,
      expiresAtCode: expEval.expiresAtIso || 'LIFETIME',
      expiresAtIso: expEval.expiresAtIso,
      isExpired: expEval.isExpired,
      customerName: typeof payload.name === 'string' ? payload.name.trim() : undefined,
      durationLabelAr: expEval.durationLabelAr,
    };
  } catch {
    return {
      valid: false,
      errorMessage: 'تعذر فك تشفير محتوى الترخيص الموقّع.',
    };
  }
}

/**
 * Verifies a signed Developer Unlock / Emergency Reset Token (`HSB2U.<payload>.<sig>`).
 */
export function verifySignedUnlockToken(
  deviceSerial: string,
  rawToken: string
): { valid: boolean; errorMessage?: string } {
  const token = extractLicenseTokenString(rawToken);
  const cleanSerial = deviceSerial.trim().toUpperCase();
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'HSB2U') {
    return {
      valid: false,
      errorMessage: 'صيغة كود فك القفل غير صحيحة.',
    };
  }

  try {
    const msgBytes = new TextEncoder().encode(`HESBA_UNLOCK_V2|${parts[1]}`);
    const sigBytes = fromBase64Url(parts[2]);
    if (sigBytes.length !== 64 || !verifyEd25519WithKnownKeys(sigBytes, msgBytes)) {
      return { valid: false, errorMessage: 'كود فك القفل غير صحيح.' };
    }
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[1]))) as {
      v: number;
      type: string;
      ser: string;
      exp: string | null;
    };
    if (payload.v !== 2 || payload.type !== 'unlock') {
      return { valid: false, errorMessage: 'الكود المدخل غير مخصص لفك القفل.' };
    }
    if ((payload.ser || '').trim().toUpperCase() !== cleanSerial) {
      return {
        valid: false,
        errorMessage: `كود فك القفل صادر لجهاز آخر (${payload.ser}) ولا يطابق هذا الجهاز.`,
      };
    }
    if (payload.exp) {
      const expEnd = new Date(`${payload.exp}T23:59:59.999`);
      if (Date.now() > expEnd.getTime()) {
        return { valid: false, errorMessage: 'انتهت صلاحية توكن فك القفل المؤقت.' };
      }
    }
    return { valid: true };
  } catch {
    return { valid: false, errorMessage: 'تعذر التحقق من توكن فك القفل.' };
  }
}

export function getSavedLicenseState(
  targetActivity?: BusinessActivityMode
): DeviceLicenseState {
  const deviceSerial = getOrCreateDeviceSerial();
  // LICENSING (audit H-09): `general_commercial` is issued and signed as GYM, and it shares the
  // gym catalogue (`INITIAL_GENERAL_COMMERCIAL_PRODUCTS === INITIAL_GYM_PRODUCTS`). It used to be
  // normalised to `restaurant_cafe` here, so a gym account activated with a GYM key was read
  // back as a *restaurant* record: the activation looked successful and then the licence
  // silently vanished on next launch. It now resolves to the gym record it actually bills as.
  const normalizedTarget: BusinessActivityMode | undefined =
    targetActivity === 'both' ? 'restaurant_cafe' : targetActivity;
  // LICENSING (audit 2.8): `general_commercial` and `both` used to be signed with the gym/restaurant
  // codes, and this function folds them onto those sectors. They now have their own codes (GCM/BTH),
  // so both spellings must resolve to the same sector or a freshly issued licence would look like
  // it belongs to another activity.
  const sameActivity = (issued: BusinessActivityMode | null | undefined, wanted?: BusinessActivityMode) => {
    if (!wanted) return true;
    if (!issued) return false;
    if (issued === wanted) return true;
    const fold = (a: BusinessActivityMode): BusinessActivityMode =>
      a === 'both' ? 'restaurant_cafe' : a;
    return fold(issued) === fold(wanted);
  };

  let savedRecord: CustomerLicenseRecord | null = null;
  let otherLicensedActivity: BusinessActivityMode | null = null;
  let trialStartMs = Date.now();
  let trialTampered = false;

  try {
    if (normalizedTarget) {
      const sectorRaw = localStorage.getItem(
        `${LICENSE_RECORD_STORAGE_KEY}_${normalizedTarget}`
      );
      if (sectorRaw) {
        savedRecord = JSON.parse(sectorRaw);
      }
    }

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

    const fromMain = readSealedTrialStartMs(
      localStorage.getItem(TRIAL_START_STORAGE_KEY),
      deviceSerial
    );
    const fromAnchor = readSealedTrialStartMs(
      localStorage.getItem(TRIAL_ANCHOR_STORAGE_KEY),
      deviceSerial
    );
    if (fromMain === -1 || fromAnchor === -1) {
      // Someone rewrote the record. Do not hand out a fresh trial; mark it consumed.
      trialTampered = true;
      trialStartMs = 0;
    } else {
      const known = [fromMain, fromAnchor].filter((v): v is number => typeof v === 'number' && v > 0);
      if (known.length > 0) {
        // The earliest sealed instant wins, so deleting one copy cannot revive a dead trial.
        trialStartMs = Math.min(...known);
      }
      writeSealedTrialStartMs(deviceSerial, trialStartMs);
    }
  } catch (_e) {
    // ignore
  }

  if (savedRecord && savedRecord.licenseKey) {
    if (savedRecord.recordIntegritySeal) {
      const expectedSeal = computeLicenseRecordSeal(deviceSerial, savedRecord);
      if (savedRecord.recordIntegritySeal !== expectedSeal) {
        savedRecord = null;
      }
    }
  }

  if (savedRecord && savedRecord.licenseKey) {
    const verification = verifyCustomerLicenseKey(deviceSerial, savedRecord.licenseKey);
    if (
      verification.valid &&
      verification.activityMode &&
      sameActivity(verification.activityMode, normalizedTarget) &&
      sameActivity(savedRecord.provisionedActivity, normalizedTarget)
    ) {
      return {
        deviceSerial,
        isActivated: true,
        licenseKey: savedRecord.licenseKey,
        provisionedActivity: verification.activityMode,
        customerName: savedRecord.customerName || verification.customerName,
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
      sameActivity(verification.activityMode, normalizedTarget) &&
      sameActivity(savedRecord.provisionedActivity, normalizedTarget)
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
    isLicenseExpired: clockCheck.tampered || wasExplicitlyRevoked || trialTampered,
    durationLabelAr: clockCheck.tampered
      ? 'تم إيقاف المنظومة لاكتشاف تلاعب بتاريخ الجهاز'
      : trialTampered
      ? 'تم إيقاف المنظومة لاكتشاف تلاعب بسجل فترة التجربة'
      : wasExplicitlyRevoked
      ? 'تم إلغاء وسحب الترخيص — المنظومة موقوفة لحين إدخال كود تفعيل رسمي جديد'
      : otherLicensedActivity
      ? `غير مرخص لقطاع «${sectorTitle}» (الترخيص المسجل على الجهاز مخصص لقطاع «${getActivityArabicTitle(
          otherLicensedActivity
        )}» فقط)`
      : 'غير مفعل — يرجى إدخال كود التفعيل الموقّع أو ملف الترخيص لتشغيل المنظومة',
  };
}

/**
 * Syncs activation/revocation state from Firestore `/device_activations/{deviceSerial}` when online.
 * Any fetched token is still strictly verified offline via Ed25519 Public Key before acceptance.
 */
export async function syncCloudActivationForDevice(
  deviceSerial: string,
  targetActivity?: BusinessActivityMode
): Promise<{
  status: 'activated' | 'revoked' | 'not_found' | 'offline' | 'invalid';
  state?: DeviceLicenseState;
  activityMode?: BusinessActivityMode;
  salonGenderMode?: 'men_barber' | 'women_salon';
  message?: string;
}> {
  // 1. Check automated SaaS Subscription Portal API first when running online
  try {
    const cleanSerial = deviceSerial.trim().toUpperCase();
    let claimToken = '';
    try {
      if (typeof localStorage !== 'undefined') {
        claimToken = String(localStorage.getItem(`hisba_saas_claim_token_${cleanSerial}`) || '').trim();
      }
    } catch {}
    // SECURITY (audit H): send saved HSB2 license token as possession proof for already-activated
    // offline/manual devices so /api/saas/device-status can report revocation without an enumeration oracle.
    let savedLicenseKey = '';
    try {
      savedLicenseKey = String(getSavedLicenseState(targetActivity).licenseKey || '').trim();
    } catch {}
    const portalHeaders: Record<string, string> = {};
    if (claimToken) {
      portalHeaders['x-hesba-claim-token'] = claimToken;
    }
    if (savedLicenseKey) {
      portalHeaders['x-hesba-license-key'] = savedLicenseKey;
    }
    const portalResp = await fetch(
      resolveApiUrl(`/api/saas/device-status?deviceSerial=${encodeURIComponent(cleanSerial)}`),
      { cache: 'no-store', headers: portalHeaders }
    );
    if (portalResp.ok) {
      const portalData = (await portalResp.json()) as {
        ok?: boolean;
        found?: boolean;
        status?: 'active' | 'suspended';
        revoked?: boolean;
        signedToken?: string | null;
      };
      if (portalData?.found) {
        if (portalData.revoked || portalData.status === 'suspended') {
          clearActivatedCustomerLicense(targetActivity);
          return {
            status: 'revoked',
            state: getSavedLicenseState(targetActivity),
            message: 'تم تعليق اشتراك هذا الجهاز مؤقتاً من بوابة الاشتراكات والتراخيص.',
          };
        }
        if (portalData.signedToken) {
          const verifiedPortal = verifyCustomerLicenseKey(deviceSerial, portalData.signedToken);
          if (verifiedPortal.valid && verifiedPortal.activityMode) {
            saveActivatedCustomerLicense(
              verifiedPortal.normalizedToken || portalData.signedToken,
              verifiedPortal.activityMode,
              verifiedPortal.customerName,
              verifiedPortal.expiresAt,
              verifiedPortal.durationLabelAr,
              verifiedPortal.salonGenderMode
            );
            return {
              status: 'activated',
              activityMode: verifiedPortal.activityMode,
              salonGenderMode: verifiedPortal.salonGenderMode,
              state: getSavedLicenseState(verifiedPortal.activityMode),
              message: `تم تفعيل/تجديد الاشتراك أوتوماتيكياً (${verifiedPortal.durationLabelAr})`,
            };
          }
        }
      }
    }
  } catch (_e) {
    // Continue to Firestore fallback
  }

  const cloudRes = await fetchCloudDeviceActivation(deviceSerial);
  // SECURITY (audit H): Never equate Firestore PERMISSION_DENIED or transient network failures
  // with `not_found`, otherwise valid offline `.hesbalic` activations get wiped on online boot.
  if (cloudRes.offline || cloudRes.permissionDenied || cloudRes.unavailable || cloudRes.error) {
    return {
      status: 'offline',
      message: cloudRes.permissionDenied
        ? 'الترخيص المحلي الموقّع يعمل بأمان أوفلاين (لا توجد صلاحية قراءة مباشرة لسجل التفعيل السحابي).'
        : cloudRes.error || 'الجهاز غير متصل بالإنترنت',
    };
  }
  if (!cloudRes.found) {
    return { status: 'not_found', message: 'لا يوجد ترخيص سحابي منشور لهذا السيريال بعد.' };
  }
  if (cloudRes.revoked) {
    clearActivatedCustomerLicense(targetActivity);
    return {
      status: 'revoked',
      state: getSavedLicenseState(targetActivity),
      message: 'تم إيقاف هذا الترخيص سحابياً من قبل إدارة المنظومة.',
    };
  }
  if (!cloudRes.signedToken) {
    return { status: 'invalid', message: 'سجل التفعيل السحابي غير مكتمل.' };
  }

  const verified = verifyCustomerLicenseKey(deviceSerial, cloudRes.signedToken);
  if (!verified.valid || !verified.activityMode) {
    return {
      status: 'invalid',
      message: verified.errorMessage || 'التوقيع الرقمي للترخيص السحابي غير صالح.',
    };
  }

  saveActivatedCustomerLicense(
    verified.normalizedToken || cloudRes.signedToken,
    verified.activityMode,
    verified.customerName,
    verified.expiresAt,
    verified.durationLabelAr,
    verified.salonGenderMode
  );

  return {
    status: 'activated',
    activityMode: verified.activityMode,
    salonGenderMode: verified.salonGenderMode,
    state: getSavedLicenseState(verified.activityMode),
    message: `تم تفعيل المنظومة سحابياً لقطاع «${getActivityArabicTitle(verified.activityMode)}» (${verified.durationLabelAr})`,
  };
}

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

      if (e.key === 'F12') {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      if (ctrlOrCmd && e.shiftKey && (key === 'I' || key === 'J' || key === 'C')) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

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

    const wizardSuffix =
      activityMode === 'beauty_salon'
        ? salonGenderMode === 'women_salon'
          ? 'beauty_salon_women'
          : 'beauty_salon_men'
        : activityMode;
    if (cleanStart) {
      localStorage.setItem(`hisba_factory_blank_mode_v3_${wizardSuffix}`, '1');
      if (typeof window !== 'undefined') {
        (window as unknown as { __HESBA_CLEAN_START__?: boolean }).__HESBA_CLEAN_START__ = true;
      }
    } else {
      localStorage.removeItem('hisba_explicit_empty_catalog_v2');
      localStorage.removeItem(`hisba_factory_blank_mode_v3_${wizardSuffix}`);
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

export function unlockDeviceSetupForReconfiguration(): void {
  try {
    localStorage.removeItem(DEVICE_PROVISIONED_FLAG_KEY);
    localStorage.removeItem(DEVICE_LOCKED_ACTIVITY_KEY);
    resetMonotonicClockWithAuthority();
    const bridgePort = getActiveBridgePort();
    fetch(`http://127.0.0.1:${bridgePort}/device-state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getLocalBridgeAuthHeaders() },
      body: JSON.stringify({
        unlockDevice: true,
        deviceLockedActivity: '',
        deviceProvisioned: false,
        updatedAt: Date.now(),
      }),
    }).catch(() => {});
  } catch (_e) {}
}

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
      headers: { 'Content-Type': 'application/json', ...getLocalBridgeAuthHeaders() },
      body: JSON.stringify(payload),
    }).catch(() => {});
  } catch (_e) {
    // ignore
  }
}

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
      headers: { ...getLocalBridgeAuthHeaders() },
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return { synced: false };
    const data = await res.json();
    if (!data || typeof data !== 'object') return { synced: false };

    let syncedAny = false;
    let resolvedMode: BusinessActivityMode | undefined = explicitSectorLock || undefined;

    // SECURITY (audit S-02): the local bridge used to overwrite the machine serial with any
    // string, which turned `deviceSerial` into an editable license identity. Accept it only when
    // it is a well-formed serial AND this terminal has no anchored identity yet.
    const bridgeSerial =
      data.deviceSerial && typeof data.deviceSerial === 'string'
        ? data.deviceSerial.trim().toUpperCase()
        : '';
    if (/^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(bridgeSerial)) {
      let hasAnchoredIdentity = false;
      try {
        const anchorRaw = localStorage.getItem(DEVICE_ANCHOR_STORAGE_KEY) || '';
        const [anchoredSerial, anchoredTag] = anchorRaw.split('|');
        hasAnchoredIdentity = Boolean(
          anchoredSerial && anchoredTag === computeDeviceAnchorTag(anchoredSerial)
        );
      } catch {}
      if (!hasAnchoredIdentity) {
        localStorage.setItem(DEVICE_SERIAL_STORAGE_KEY, bridgeSerial);
        mirrorDeviceSerialToAnchorStore(bridgeSerial);
        syncedAny = true;
      }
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

export function saveActivatedCustomerLicense(
  licenseKey: string,
  provisionedActivity: BusinessActivityMode,
  customerName?: string,
  expiresAt?: string | null,
  durationLabelAr?: string,
  salonGenderMode?: 'men_barber' | 'women_salon'
): void {
  const cleanToken = extractLicenseTokenString(licenseKey);
  let resolvedSalonGender = salonGenderMode;
  if (!resolvedSalonGender && cleanToken.startsWith('HSB2.')) {
    try {
      const parts = cleanToken.split('.');
      if (parts.length === 3) {
        const decoded = JSON.parse(
          new TextDecoder().decode(fromBase64Url(parts[1]))
        ) as { act?: string };
        resolvedSalonGender = resolveSalonGenderFromActivityCode(decoded?.act);
      }
    } catch {
      // ignore token inspection fallback errors
    }
  }
  const activatedAt = new Date().toISOString();
  const normalizedExpiresAt = expiresAt ?? null;
  const deviceSerial = getOrCreateDeviceSerial();
  const record: CustomerLicenseRecord = {
    licenseKey: cleanToken,
    provisionedActivity,
    activatedAt,
    customerName: customerName?.trim() || undefined,
    expiresAt: normalizedExpiresAt,
    durationLabelAr: durationLabelAr || 'ترخيص نهائي مدى الحياة',
    recordIntegritySeal: computeLicenseRecordSeal(deviceSerial, {
      licenseKey: cleanToken,
      provisionedActivity,
      activatedAt,
      expiresAt: normalizedExpiresAt,
    }),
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
    if (resolvedSalonGender) {
      localStorage.setItem('hisba_salon_gender_mode', resolvedSalonGender);
      localStorage.setItem('hesba_salon_gender_mode', resolvedSalonGender);
    }
    if (
      customerName &&
      customerName.trim() &&
      !IGNORED_GENERIC_STORE_NAMES.has(customerName.trim())
    ) {
      localStorage.setItem(`${CUSTOM_STORE_NAME_PREFIX}_${provisionedActivity}`, customerName.trim());
      localStorage.setItem(CUSTOM_STORE_NAME_PREFIX, customerName.trim());
    }

    try {
      const prevSetupRaw = localStorage.getItem('royal_system_setup');
      const prevSetup = prevSetupRaw ? JSON.parse(prevSetupRaw) : {};
      prevSetup.businessType = provisionedActivity;
      if (resolvedSalonGender) {
        prevSetup.salonGenderMode = resolvedSalonGender;
      }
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
    const cleanTargetKey = targetLicenseKey?.trim();
    const allActivities = Object.keys(ACTIVITY_LICENSE_CODES) as BusinessActivityMode[];

    const generalRaw = localStorage.getItem(LICENSE_RECORD_STORAGE_KEY);
    if (generalRaw) {
      try {
        const parsed = JSON.parse(generalRaw) as CustomerLicenseRecord;
        if (
          (!targetActivity && !cleanTargetKey) ||
          (targetActivity && parsed.provisionedActivity === targetActivity) ||
          (cleanTargetKey && parsed.licenseKey === cleanTargetKey)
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
            (cleanTargetKey && parsedSlot.licenseKey === cleanTargetKey)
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

    const bridgePort = getActiveBridgePort();
    fetch(`http://127.0.0.1:${bridgePort}/device-state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getLocalBridgeAuthHeaders() },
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

/**
 * Clears local activation state & setup lock during an explicit Factory Reset
 * WITHOUT marking the device as cloud-revoked and WITHOUT destroying `hisba_device_serial_v1`.
 */
export function clearLocalActivationForFactoryReset(): void {
  try {
    const allActivities = Object.keys(ACTIVITY_LICENSE_CODES) as BusinessActivityMode[];
    localStorage.removeItem(LICENSE_RECORD_STORAGE_KEY);
    localStorage.removeItem(LEGACY_LICENSE_KEY_STORAGE);
    localStorage.removeItem('hisba_license_revoked_v1');
    localStorage.removeItem(DEVICE_PROVISIONED_FLAG_KEY);
    localStorage.removeItem(DEVICE_LOCKED_ACTIVITY_KEY);

    for (const act of allActivities) {
      localStorage.removeItem(`${LICENSE_RECORD_STORAGE_KEY}_${act}`);
      localStorage.removeItem(`hisba_license_revoked_v1_${act}`);
    }

    resetMonotonicClockWithAuthority();

    const bridgePort = getActiveBridgePort();
    fetch(`http://127.0.0.1:${bridgePort}/device-state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getLocalBridgeAuthHeaders() },
      body: JSON.stringify({
        clearLicense: true,
        unlockDevice: true,
        licenseRecord: '',
        deviceLockedActivity: '',
        deviceProvisioned: false,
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
      check.normalizedToken || key,
      check.activityMode,
      check.customerName,
      check.expiresAt,
      check.durationLabelAr
    );
  }
}
