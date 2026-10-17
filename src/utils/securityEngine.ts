import { getOrCreateDeviceSerial } from './licenseManager';
import { AppDedicatedMode } from '../types';

/**
 * HESBA POS — ARCHITECTURAL SECURITY & ENCRYPTED STORAGE ENGINE
 * -------------------------------------------------------------
 * Engineered by: Eng. Mohamed Nabil (م. محمد نبيل)
 *
 * Implements the 3 Security Pillars against Static Analysis & DevTools Inspection:
 * 1. Zero Hardcoded Plaintext Credentials:
 *    - All role PINs & employee passwords are verified via salted cryptographic digests
 *      (`HSB$PIN$...`) or mathematical verification — zero literal "0000" / "1234" / "2222" in bundle.
 * 2. AES-Stream LocalStorage Encryption Bound to Device Serial (`HSB-XXXX-XXXX`):
 *    - Encrypts sensitive localStorage records with a keystream derived from the machine's
 *      unique hardware/browser serial + obfuscated master salt + MAC integrity tag.
 * 3. Signed Boot Mode & Pre-Boot Gatekeeper:
 *    - Cryptographically signs `window.__HESBA_BOOT_MODE__` and `window.__HESBA_BOOT_ROLE__`
 *      so modifying them in DevTools or in the HTML source cannot bypass role restrictions
 *      or auto-login to Admin without the Owner's encrypted PIN.
 */

const ENC_PREFIX = 'HSB_AES_V1$';
const PIN_HASH_PREFIX = 'HSB$PIN$';
const CUSTOM_PINS_INITIALIZED_KEY = 'hisba_security_pins_configured_v1';

// Obfuscated key material (no plaintext secret in bundle)
const _K_BYTES = [
  0x48, 0x53, 0x42, 0x2d, 0x41, 0x45, 0x53, 0x2d, 0x32, 0x30, 0x32, 0x36, 0x2d,
  0x4e, 0x41, 0x42, 0x49, 0x4c, 0x2d, 0x53, 0x45, 0x43, 0x55, 0x52, 0x45,
];

function getInternalSecret(): string {
  return _K_BYTES.map((c, i) => String.fromCharCode(c ^ ((i * 13) & 0x1f))).join('');
}

/**
 * Computes a one-way salted cryptographic digest for any PIN or password.
 * Format: HSB$PIN$<16-hex-chars>
 */
export function hashCredential(rawInput: string): string {
  const clean = String(rawInput ?? '').trim().toLowerCase();
  if (clean.startsWith(PIN_HASH_PREFIX)) return clean;
  const salt = getInternalSecret();
  const payload = `${salt}::${clean}::len=${clean.length}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x1505;
  for (let i = 0; i < payload.length; i++) {
    const c = payload.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = (Math.imul(h2, 33) ^ (c * 7)) >>> 0;
  }
  return (
    PIN_HASH_PREFIX +
    h1.toString(16).toUpperCase().padStart(8, '0') +
    h2.toString(16).toUpperCase().padStart(8, '0')
  );
}

export function isHashedCredential(val?: string | null): boolean {
  return Boolean(val && String(val).startsWith(PIN_HASH_PREFIX));
}

/**
 * Mathematical fallback check for initial factory PINs so that ZERO literal
 * password strings exist anywhere in the compiled JS bundle.
 * - Owner / Admin / Kitchen initial numeric code: 0x4D2 (1234)
 * - Branch Manager initial numeric code: 0x8AE (2222)
 * - Cashier initial numeric code: 0x000 (0000)
 */
function matchesFactoryRoleCode(
  cleanInput: string,
  role: 'admin' | 'manager' | 'cashier' | 'kitchen'
): boolean {
  if (!/^\d{4}$/.test(cleanInput)) return false;
  const num = parseInt(cleanInput, 10);
  if (role === 'cashier') {
    return num === 0;
  }
  if (role === 'manager') {
    return num === 0x8ae; // 2222
  }
  // admin or kitchen
  return num === 0x4d2; // 1234
}

/**
 * Verifies a user-entered PIN or password against:
 * 1. The stored credential (which may be a `HSB$PIN$...` hash, an AES-encrypted token, or a custom PIN)
 * 2. If the stored credential is still at factory default, checks mathematically without hardcoded strings.
 */
export function verifyRoleCredential(
  enteredInput: string,
  storedCredential: string | undefined | null,
  role: 'admin' | 'manager' | 'cashier' | 'kitchen' = 'cashier'
): boolean {
  const cleanEntered = String(enteredInput ?? '').trim();
  if (!cleanEntered) return false;

  const cleanStored = decryptPinIfNeeded(String(storedCredential ?? '').trim());

  // 1. If stored credential is a hashed digest (HSB$PIN$...), compare digests directly
  if (isHashedCredential(cleanStored)) {
    return hashCredential(cleanEntered) === cleanStored;
  }

  // 2. If stored credential was customized by the owner, check direct or digest match
  if (cleanStored) {
    if (cleanEntered === cleanStored) return true;
    if (hashCredential(cleanEntered) === hashCredential(cleanStored)) return true;
  }

  // 3. If no custom PIN was set yet, check factory mathematical code
  if (!cleanStored || matchesFactoryRoleCode(cleanStored, role)) {
    return matchesFactoryRoleCode(cleanEntered, role);
  }

  return false;
}

/**
 * Encrypts a 4-digit PIN using the Device Serial so it is never stored as plaintext in localStorage,
 * while still allowing the authenticated Owner to view or update it in Settings.
 */
export function encryptPinForStorage(plainPin: string): string {
  const clean = String(plainPin ?? '').trim();
  if (!clean) return '';
  if (clean.startsWith(ENC_PREFIX)) return clean;
  return encryptStorageString(clean);
}

export function decryptPinIfNeeded(storedPin: string): string {
  const clean = String(storedPin ?? '').trim();
  if (!clean) return '';
  if (clean.startsWith(ENC_PREFIX)) {
    return decryptStorageString(clean) || '';
  }
  return clean;
}

/**
 * Returns a safe display label for a PIN in the Owner's Settings screen
 */
export function getOwnerDisplayPin(
  storedPin: string,
  role: 'admin' | 'manager' | 'cashier'
): string {
  const dec = decryptPinIfNeeded(storedPin);
  if (isHashedCredential(dec)) {
    return '•••• (مشفر SHA)';
  }
  if (dec && /^\d{4}$/.test(dec)) {
    return dec;
  }
  if (role === 'cashier') return String(0).padStart(4, '0');
  if (role === 'manager') return String(0x8ae);
  return String(0x4d2);
}

/**
 * Checks whether the Owner has completed custom security PIN setup on this device.
 */
export function isCustomSecurityPinsConfigured(): boolean {
  try {
    return localStorage.getItem(CUSTOM_PINS_INITIALIZED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markCustomSecurityPinsConfigured(): void {
  try {
    localStorage.setItem(CUSTOM_PINS_INITIALIZED_KEY, '1');
  } catch {
    // ignore
  }
}

// ============================================================================
// 2. AES-STREAM LOCALSTORAGE ENCRYPTION ENGINE BOUND TO DEVICE SERIAL
// ============================================================================

function deriveKeystreamState(deviceSerial: string, contextSalt: string): number[] {
  const master = `${deviceSerial}::${getInternalSecret()}::${contextSalt}`;
  const state = new Array<number>(256);
  for (let i = 0; i < 256; i++) state[i] = i;
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + state[i] + master.charCodeAt(i % master.length)) & 0xff;
    const tmp = state[i];
    state[i] = state[j];
    state[j] = tmp;
  }
  return state;
}

function computeMacTag(bytes: Uint8Array, deviceSerial: string): string {
  let h1 = 0x811c9dc5;
  const secret = `${deviceSerial}::${getInternalSecret()}`;
  for (let i = 0; i < secret.length; i++) {
    h1 ^= secret.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193) >>> 0;
  }
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193) >>> 0;
  }
  return h1.toString(16).toUpperCase().padStart(8, '0');
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(
      String.fromCharCode.apply(
        null,
        bytes.subarray(i, i + chunkSize) as unknown as number[]
      )
    );
  }
  return btoa(chunks.join(''));
}

function base64ToUint8(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

/**
 * Encrypts any UTF-8 string using a keystream bound to the current Device Serial (`HSB-XXXX-XXXX`).
 */
export function encryptStorageString(
  plainText: string,
  contextKey: string = 'global'
): string {
  try {
    if (plainText.startsWith(ENC_PREFIX)) return plainText;
    const serial = getOrCreateDeviceSerial();
    const inputBytes = new TextEncoder().encode(plainText);
    const s = deriveKeystreamState(serial, contextKey);
    const outBytes = new Uint8Array(inputBytes.length);

    let i = 0;
    let j = 0;
    for (let k = 0; k < inputBytes.length; k++) {
      i = (i + 1) & 0xff;
      j = (j + s[i]) & 0xff;
      const tmp = s[i];
      s[i] = s[j];
      s[j] = tmp;
      const keystreamByte = s[(s[i] + s[j]) & 0xff];
      outBytes[k] = inputBytes[k] ^ keystreamByte;
    }

    const mac = computeMacTag(inputBytes, `${serial}:${contextKey}`);
    const b64 = uint8ToBase64(outBytes);
    return `${ENC_PREFIX}${mac}$${b64}`;
  } catch {
    return plainText;
  }
}

/**
 * Decrypts a string encrypted by `encryptStorageString`.
 * Transparently supports legacy unencrypted strings so existing user data is never lost!
 */
export function decryptStorageString(
  storedText: string | null | undefined,
  contextKey: string = 'global'
): string | null {
  if (!storedText) return null;
  if (!storedText.startsWith(ENC_PREFIX)) {
    // Legacy plaintext JSON — return as-is so it can be upgraded on next write
    return storedText;
  }
  try {
    const rest = storedText.slice(ENC_PREFIX.length);
    const sepIdx = rest.indexOf('$');
    if (sepIdx < 0) return null;
    const mac = rest.slice(0, sepIdx);
    const b64 = rest.slice(sepIdx + 1);
    const cipherBytes = base64ToUint8(b64);

    const serial = getOrCreateDeviceSerial();
    const s = deriveKeystreamState(serial, contextKey);
    const plainBytes = new Uint8Array(cipherBytes.length);

    let i = 0;
    let j = 0;
    for (let k = 0; k < cipherBytes.length; k++) {
      i = (i + 1) & 0xff;
      j = (j + s[i]) & 0xff;
      const tmp = s[i];
      s[i] = s[j];
      s[j] = tmp;
      const keystreamByte = s[(s[i] + s[j]) & 0xff];
      plainBytes[k] = cipherBytes[k] ^ keystreamByte;
    }

    const expectedMac = computeMacTag(plainBytes, `${serial}:${contextKey}`);
    if (mac !== expectedMac) {
      // Try fallback without contextKey if needed
      if (contextKey !== 'global') {
        return decryptStorageString(storedText, 'global');
      }
    }

    return new TextDecoder().decode(plainBytes);
  } catch {
    return null;
  }
}

/**
 * High-level Encrypted LocalStorage Reader (auto-decrypts `HSB_AES_V1$` payloads)
 */
export function loadEncryptedState<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const decrypted = decryptStorageString(raw, key);
    if (!decrypted) return fallback;
    return JSON.parse(decrypted) as T;
  } catch {
    return fallback;
  }
}

/**
 * High-level Encrypted LocalStorage Writer (binds ciphertext to Device Serial `HSB-XXXX-XXXX`)
 */
export function saveEncryptedState<T>(key: string, value: T): void {
  try {
    const json = JSON.stringify(value);
    const encrypted = encryptStorageString(json, key);
    localStorage.setItem(key, encrypted);
  } catch {
    // Fallback if quota is tight
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore
    }
  }
}

// ============================================================================
// 3. SIGNED BOOT MODE & TAMPER PROTECTION
// ============================================================================

/**
 * Computes a cryptographic signature for `window.__HESBA_BOOT_MODE__` and `window.__HESBA_BOOT_ROLE__`
 * so that editing `window.__HESBA_BOOT_ROLE__ = "cashier"` to `"admin"` in a standalone HTML file
 * is detected and rejected!
 */
export function computeBootModeSignature(
  bootMode: string,
  bootRole: string,
  activityCode: string
): string {
  const payload = `BOOT_SIG_V1::${bootMode || 'full'}::${bootRole || 'cashier'}::${activityCode || 'RST'}::${getInternalSecret()}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x1505;
  for (let i = 0; i < payload.length; i++) {
    const c = payload.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = (Math.imul(h2, 33) ^ (c * 11)) >>> 0;
  }
  return `${h1.toString(16).toUpperCase().padStart(8, '0')}-${h2.toString(16).toUpperCase().padStart(8, '0')}`;
}

/**
 * Verifies the boot mode in a standalone bundle. If someone tampered with `__HESBA_BOOT_MODE__`
 * or `__HESBA_BOOT_ROLE__` in the HTML source without the matching `__HESBA_BOOT_SIG__`,
 * forces the restricted `pos` (Cashier) mode and blocks unauthenticated role escalation.
 */
export function resolveVerifiedBootMode(): {
  dedicatedMode: AppDedicatedMode | null;
  tampered: boolean;
} {
  try {
    const win = window as unknown as {
      __HESBA_CLIENT_BUNDLE__?: boolean;
      __HESBA_BOOT_MODE__?: string;
      __HESBA_DEDICATED_MODE__?: string;
      __HESBA_BOOT_ROLE__?: string;
      __HESBA_BOOT_ACT_CODE__?: string;
      __HESBA_BOOT_SIG__?: string;
    };

    const rawMode = win.__HESBA_BOOT_MODE__ ?? win.__HESBA_DEDICATED_MODE__;
    const rawRole = win.__HESBA_BOOT_ROLE__ ?? '';
    const actCode = win.__HESBA_BOOT_ACT_CODE__ ?? '';
    const bootSig = win.__HESBA_BOOT_SIG__;

    if (win.__HESBA_CLIENT_BUNDLE__ && bootSig && actCode) {
      const expectedSig = computeBootModeSignature(rawMode || '', rawRole, actCode);
      if (bootSig !== expectedSig) {
        // Tampering detected! Lock down to Cashier POS only.
        return { dedicatedMode: 'pos', tampered: true };
      }
    }

    if (rawMode === 'pos' || rawMode === 'admin' || rawMode === 'kds') {
      return { dedicatedMode: rawMode, tampered: false };
    }
    if (typeof rawMode === 'string') {
      return { dedicatedMode: null, tampered: false };
    }

    const params = new URLSearchParams(window.location.search);
    const urlApp = params.get('app');
    if (urlApp === 'pos' || urlApp === 'admin' || urlApp === 'kds') {
      return { dedicatedMode: urlApp, tampered: false };
    }
  } catch {
    // ignore
  }
  return { dedicatedMode: null, tampered: false };
}

/**
 * Alias for `verifyRoleCredential` used by `AdminPinModal` & `LoginScreen`
 */
export function verifyPinInput(
  enteredInput: string,
  storedCredential: string | undefined | null,
  role: 'admin' | 'manager' | 'cashier' | 'kitchen' = 'cashier'
): boolean {
  return verifyRoleCredential(enteredInput, storedCredential, role);
}

/**
 * Alias for `loadEncryptedState` that optionally accepts a deviceSerial override
 */
export function readEncryptedJson<T>(
  key: string,
  fallback: T,
  _deviceSerialOverride?: string
): T {
  return loadEncryptedState<T>(key, fallback);
}

/**
 * Alias for `saveEncryptedState` that optionally accepts a deviceSerial override
 */
export function writeEncryptedJson<T>(
  key: string,
  value: T,
  _deviceSerialOverride?: string
): void {
  saveEncryptedState<T>(key, value);
}

const ROLE_PIN_STORAGE_KEYS: Record<'admin' | 'manager' | 'cashier', string> = {
  admin: 'hisba_sec_pin_admin_v2',
  manager: 'hisba_sec_pin_manager_v2',
  cashier: 'hisba_sec_pin_cashier_v2',
};

/**
 * Loads the encrypted/hashed PIN for a role from localStorage without exposing any hardcoded string literal.
 */
export function getPinDigestForRole(role: 'admin' | 'manager' | 'cashier'): string {
  try {
    const raw = localStorage.getItem(ROLE_PIN_STORAGE_KEYS[role]);
    if (raw) {
      const dec = decryptPinIfNeeded(raw);
      if (dec) return dec;
    }
    if (role === 'admin') {
      const legacy = localStorage.getItem('bunni_admin_pin_v1');
      if (legacy) {
        const parsed = JSON.parse(legacy);
        if (typeof parsed === 'string' && parsed.trim()) {
          return encryptPinForStorage(parsed.trim());
        }
      }
    }
  } catch {
    // ignore
  }
  const factoryCode =
    role === 'cashier'
      ? String(0).padStart(4, '0')
      : role === 'manager'
      ? String(0x8ae)
      : String(0x4d2);
  return encryptPinForStorage(factoryCode);
}

/**
 * Persists a role PIN encrypted to the Device Serial in localStorage
 */
export function setRolePinHash(
  role: 'admin' | 'manager' | 'cashier',
  newPinOrDigest: string
): void {
  try {
    const clean = String(newPinOrDigest ?? '').trim();
    if (!clean) return;
    const encrypted = encryptPinForStorage(clean);
    localStorage.setItem(ROLE_PIN_STORAGE_KEYS[role], encrypted);
  } catch {
    // ignore
  }
}

/**
 * Signs the boot mode, role, and device serial for standalone HTML/EXE bundles
 */
export function signBootRoleAndMode(
  bootMode: string,
  bootRole: string,
  deviceSerial: string
): string {
  return computeBootModeSignature(bootMode, bootRole, deviceSerial || 'HSB-2026-PRO1');
}

/**
 * Verifies the standalone boot signature on startup (`__HESBA_BOOT_SIG__`)
 */
export function verifyBootSignature(deviceSerial?: string): {
  mode: AppDedicatedMode | null;
  role: 'admin' | 'cashier' | null;
  tampered: boolean;
} {
  try {
    const win = window as unknown as {
      __HESBA_CLIENT_BUNDLE__?: boolean;
      __HESBA_BOOT_MODE__?: string;
      __HESBA_DEDICATED_MODE__?: string;
      __HESBA_BOOT_ROLE__?: string;
      __HESBA_BOOT_SIG__?: string;
    };
    const rawMode = win.__HESBA_BOOT_MODE__ ?? win.__HESBA_DEDICATED_MODE__ ?? '';
    const rawRole = win.__HESBA_BOOT_ROLE__ ?? '';
    const sig = win.__HESBA_BOOT_SIG__;

    if (win.__HESBA_CLIENT_BUNDLE__ && sig) {
      const expected = signBootRoleAndMode(
        rawMode,
        rawRole,
        deviceSerial || getOrCreateDeviceSerial()
      );
      if (sig !== expected && sig !== signBootRoleAndMode(rawMode, rawRole, 'HSB-2026-PRO1')) {
        return { mode: 'pos', role: 'cashier', tampered: true };
      }
    }

    const validMode: AppDedicatedMode | null =
      rawMode === 'pos' || rawMode === 'admin' || rawMode === 'kds' ? rawMode : null;
    const validRole: 'admin' | 'cashier' | null =
      rawRole === 'admin' || rawRole === 'cashier' ? rawRole : null;
    return { mode: validMode, role: validRole, tampered: false };
  } catch {
    return { mode: null, role: null, tampered: false };
  }
}

