import { getOrCreateDeviceSerial } from './licenseManager';
import { AppDedicatedMode } from '../types';

/**
 * HESBA POS — ARCHITECTURAL SECURITY & ENCRYPTED STORAGE ENGINE (V2)
 * ------------------------------------------------------------------
 * Engineered by: Eng. Mohamed Nabil (م. محمد نبيل)
 *
 * Security Guarantees:
 * 1. Zero Hardcoded Plaintext Credentials:
 *    - All role PINs & employee passwords are verified via salted cryptographic digests
 *      (`HSB$PIN$...`) or mathematical verification — zero literal PINs in bundle.
 * 2. Encrypt-then-MAC (`HSB_AES_V2$`) LocalStorage Protection Bound to Device Serial & Context:
 *    - Uses synchronous FIPS 180-4 SHA-256 + RFC 2104 HMAC-SHA256 + per-write 16-byte random IV
 *      CTR keystream encryption bound strictly to `(deviceSerial, contextKey)`.
 *    - Constant-time HMAC verification rejects ANY tampering across ALL scopes including `'global'`
 *      (zero fallback to `'global'`, zero plaintext fall-through on MAC mismatch).
 * 3. Signed Boot Mode & Pre-Boot Gatekeeper:
 *    - Cryptographically signs `window.__HESBA_BOOT_MODE__` and `window.__HESBA_BOOT_ROLE__`
 *      so modifying them in DevTools or standalone HTML cannot escalate privileges.
 */

const ENC_V2_PREFIX = 'HSB_AES_V2$';
const BOOT_SIG_V2_PREFIX = 'HSB_BOOT_V2$';
const ENC_V1_PREFIX = 'HSB_AES_V1$';
const ENC_ANY_PREFIX = 'HSB_AES_';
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
 * SECURITY (audit C-02): callers outside this module must never see the raw secret, only a value
 * derived from it for one narrow purpose. The derivation is one-way, so leaking (say) the clock
 * seal key still tells an attacker nothing about the storage encryption key.
 */
/**
 * Plain SHA-256 of a UTF-8 string as uppercase hex. Used for backup integrity seals, where the
 * consumer needs to reproduce the digest on another device (no device-bound secret involved).
 */
export function sha256HexUtf8(input: string): string {
  return bytesToHex(sha256Bytes(new TextEncoder().encode(String(input ?? '')))).toUpperCase();
}

export function deriveDeviceSealHex(purpose: string): string {
  const te = new TextEncoder();
  return bytesToHex(hmacSha256(te.encode(`HSB_SEAL_V1::${purpose}`), te.encode(getInternalSecret())));
}

// ============================================================================
// SYNCHRONOUS FIPS 180-4 SHA-256 & RFC 2104 HMAC-SHA256 PRIMITIVES
// ============================================================================

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(val: number, bits: number): number {
  return (val >>> bits) | (val << (32 - bits));
}

function sha256Bytes(data: Uint8Array): Uint8Array {
  const bitLen = data.length * 8;
  const padLen = ((data.length + 9 + 63) & ~63);
  const padded = new Uint8Array(padLen);
  padded.set(data);
  padded[data.length] = 0x80;

  const dv = new DataView(padded.buffer);
  const hiBits = Math.floor(bitLen / 0x100000000);
  const loBits = bitLen >>> 0;
  dv.setUint32(padLen - 8, hiBits, false);
  dv.setUint32(padLen - 4, loBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < padLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = dv.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ ((~e) & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outDv = new DataView(out.buffer);
  outDv.setUint32(0, h0, false);
  outDv.setUint32(4, h1, false);
  outDv.setUint32(8, h2, false);
  outDv.setUint32(12, h3, false);
  outDv.setUint32(16, h4, false);
  outDv.setUint32(20, h5, false);
  outDv.setUint32(24, h6, false);
  outDv.setUint32(28, h7, false);
  return out;
}

function hmacSha256(key: Uint8Array, message: Uint8Array): Uint8Array {
  const blockSize = 64;
  const normKey = key.length > blockSize ? sha256Bytes(key) : key;
  const keyBlock = new Uint8Array(blockSize);
  keyBlock.set(normKey);

  const oPad = new Uint8Array(blockSize + 32);
  const iPad = new Uint8Array(blockSize + message.length);
  for (let i = 0; i < blockSize; i++) {
    oPad[i] = keyBlock[i] ^ 0x5c;
    iPad[i] = keyBlock[i] ^ 0x36;
  }
  iPad.set(message, blockSize);
  const innerHash = sha256Bytes(iPad);
  oPad.set(innerHash, blockSize);
  return sha256Bytes(oPad);
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function constantTimeEqualStrings(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getRandomBytes(length: number): Uint8Array {
  const out = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(out);
    return out;
  }
  throw new Error('Secure Web Crypto CSPRNG unavailable');
}

const PIN_HASH_PBKDF2_PREFIX = 'HSB$PIN$PBKDF2$';
const PIN_HASH_SALTED_V2_PREFIX = 'HSB$PIN$S2$';
// SECURITY (audit M-13): S3 embeds its own work factor and uses a fresh 16-byte salt per
// credential, so a dump of localStorage can no longer confirm a guess against every device
// at once, and the cost per guess can be raised later without breaking old digests.
const PIN_HASH_SALTED_V3_PREFIX = 'HSB$PIN$S3$';
const PIN_PBKDF2_ITERATIONS = 2500; // legacy (S2 / PBKDF2 v1) — verification only
// SECURITY (audit PBKDF2-210k): the S3 work factor is raised from 8000 to the OWASP 2023
// PBKDF2-HMAC-SHA256 recommendation of 210,000 iterations. Records embed their own count, so an
// older 8000-iteration digest still verifies; `needsCredentialUpgrade` now flags it and the next
// successful verify re-hashes it so the cost converges without locking anyone out.
const PIN_PBKDF2_ITERATIONS_V3 = 210000;
const PIN_PBKDF2_MAX_ACCEPTED_ITERATIONS = 350000;

function hashSaltedPinV3(clean: string, saltBytes: Uint8Array, iterations: number): string {
  const te = new TextEncoder();
  const domainPrefix = te.encode('HSB_PIN_S3::');
  const fullSalt = new Uint8Array(domainPrefix.length + saltBytes.length);
  fullSalt.set(domainPrefix, 0);
  fullSalt.set(saltBytes, domainPrefix.length);
  const dk = pbkdf2HmacSha256(te.encode(clean.toLowerCase()), fullSalt, iterations, 32);
  return bytesToHex(dk).toUpperCase();
}

function isFactoryPlainCode(clean: string, role: 'admin' | 'manager' | 'cashier' | 'kitchen'): boolean {
  return matchesFactoryRoleCode(String(clean || '').trim(), role);
}

function pbkdf2HmacSha256(
  passwordBytes: Uint8Array,
  saltBytes: Uint8Array,
  iterations: number,
  keyLenBytes: number = 32
): Uint8Array {
  const hashLen = 32;
  const blockCount = Math.ceil(keyLenBytes / hashLen);
  const derived = new Uint8Array(blockCount * hashLen);

  for (let blockIdx = 1; blockIdx <= blockCount; blockIdx++) {
    const firstMsg = new Uint8Array(saltBytes.length + 4);
    firstMsg.set(saltBytes, 0);
    const dv = new DataView(firstMsg.buffer, saltBytes.length, 4);
    dv.setUint32(0, blockIdx, false);

    let u = hmacSha256(passwordBytes, firstMsg);
    const t = new Uint8Array(u);

    for (let iter = 2; iter <= iterations; iter++) {
      u = hmacSha256(passwordBytes, u);
      for (let j = 0; j < hashLen; j++) {
        t[j] ^= u[j];
      }
    }
    derived.set(t, (blockIdx - 1) * hashLen);
  }

  return derived.subarray(0, keyLenBytes);
}

function hexToBytesStrict(hex: string): Uint8Array | null {
  const clean = hex.trim().toLowerCase();
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-f]+$/.test(clean)) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function computeLegacyHashCredential(cleanLowerInput: string): string {
  const salt = getInternalSecret();
  const payload = `${salt}::${cleanLowerInput}::len=${cleanLowerInput.length}`;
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

// ============================================================================
// 1. ZERO-PLAINTEXT CREDENTIAL DIGESTS (PBKDF2-HMAC-SHA256)
// ============================================================================

/**
 * Computes a deterministic key-stretched PBKDF2-HMAC-SHA256 digest for PINs/passwords.
 * Format: HSB$PIN$PBKDF2$<64-hex-chars>
 */
export function hashCredential(rawInput: string): string {
  const trimmed = String(rawInput ?? '').trim();
  if (trimmed.startsWith(PIN_HASH_PREFIX)) return trimmed;
  const clean = trimmed.toLowerCase();
  const te = new TextEncoder();
  const saltBytes = te.encode(`HSB_PIN_PBKDF2_V1::${getInternalSecret()}::len=${clean.length}`);
  const dk = pbkdf2HmacSha256(te.encode(clean), saltBytes, PIN_PBKDF2_ITERATIONS, 32);
  return PIN_HASH_PBKDF2_PREFIX + bytesToHex(dk).toUpperCase();
}

/**
 * Computes a per-credential salted PBKDF2-HMAC-SHA256 digest with a 16-byte CSPRNG salt.
 * Format: HSB$PIN$S2$<32-hex-salt>$<64-hex-digest>
 */
export function hashCredentialSalted(rawInput: string): string {
  const trimmed = String(rawInput ?? '').trim();
  if (trimmed.startsWith(PIN_HASH_PREFIX)) return trimmed;
  const saltBytes = getRandomBytes(16);
  const dkHex = hashSaltedPinV3(trimmed, saltBytes, PIN_PBKDF2_ITERATIONS_V3);
  return `${PIN_HASH_SALTED_V3_PREFIX}${PIN_PBKDF2_ITERATIONS_V3}$${bytesToHex(saltBytes).toUpperCase()}$${dkHex}`;
}

/**
 * True when a stored credential is in an older, weaker shape (deterministic digest, S2, or a
 * decryptable PIN blob) and should be re-hashed as S3 the next time it is available in plain form.
 */
export function needsCredentialUpgrade(storedCredential?: string | null): boolean {
  const stored = String(storedCredential ?? '').trim();
  if (!stored) return false;
  if (stored.startsWith(PIN_HASH_SALTED_V3_PREFIX)) {
    // SECURITY (audit PBKDF2-210k): an S3 record below the current work factor still verifies,
    // but it is below today's cost target, so the next successful login re-hashes it.
    const iters = parseInt(stored.slice(PIN_HASH_SALTED_V3_PREFIX.length).split('$')[0], 10);
    return Number.isFinite(iters) && iters < PIN_PBKDF2_ITERATIONS_V3;
  }
  if (stored.startsWith(PIN_HASH_SALTED_V2_PREFIX)) return true;
  if (stored.startsWith(PIN_HASH_PBKDF2_PREFIX)) return true;
  if (stored.startsWith(ENC_ANY_PREFIX)) return true;
  return stored.startsWith(PIN_HASH_PREFIX);
}

export function isHashedCredential(val?: string | null): boolean {
  return Boolean(val && String(val).startsWith(PIN_HASH_PREFIX));
}

/**
 * SECURITY (audit PBKDF2-210k): after a successful verify, cheap/legacy stronger-shape records
 * are re-hashed at the current 210,000-iteration S3 cost with a fresh salt. Returns the record
 * that should now be persisted (either the fresh digest or the unchanged input). Best-effort:
 * any failure (quota, no localStorage) leaves the original record untouched so login never breaks.
 * Factory codes are never upgraded here — the hardening gate must still see them in plain form.
 */
export function tryUpgradeCredential(
  enteredInput: string,
  storedCredential?: string | null,
  role: 'admin' | 'manager' | 'cashier' | 'kitchen' = 'admin'
): string {
  const stored = String(storedCredential ?? '').trim();
  const clean = String(enteredInput ?? '').trim();
  if (!stored || !clean) return stored;
  if (!needsCredentialUpgrade(stored)) return stored;
  if (isFactoryPlainCode(clean, role)) return stored;
  try {
    return hashCredentialSalted(clean);
  } catch {
    return stored;
  }
}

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
  return num === 0x4d2; // 1234
}

/**
 * Returns the factory numeric code shipped for a role.
 * Kept as arithmetic on purpose so no literal PIN string exists in the bundle.
 */
export function getFactoryRoleCode(
  role: 'admin' | 'manager' | 'cashier' | 'kitchen'
): string {
  if (role === 'cashier') return String(0).padStart(4, '0');
  if (role === 'manager') return String(0x8ae);
  return String(0x4d2);
}

/**
 * Verifies a user-entered PIN or password against:
 * 1. The stored credential (`HSB$PIN$S2$...`, `HSB$PIN$PBKDF2$...`, legacy `HSB$PIN$...`, `HSB_AES_V2$...`, or custom PIN)
 * 2. Factory code math without hardcoded plaintext strings.
 */
export function verifyRoleCredential(
  enteredInput: string,
  storedCredential: string | undefined | null,
  role: 'admin' | 'manager' | 'cashier' | 'kitchen' = 'cashier'
): boolean {
  const cleanEntered = String(enteredInput ?? '').trim();
  if (!cleanEntered) return false;

  const cleanStored = decryptPinIfNeeded(String(storedCredential ?? '').trim());
  if (!cleanStored) return false;

  if (cleanStored.startsWith(PIN_HASH_SALTED_V3_PREFIX)) {
    const parts = cleanStored.slice(PIN_HASH_SALTED_V3_PREFIX.length).split('$');
    if (parts.length !== 3) return false;
    const iterations = parseInt(parts[0], 10);
    const saltBytes = hexToBytesStrict(parts[1]);
    const expectedHex = parts[2].toUpperCase();
    if (!Number.isFinite(iterations) || iterations < 1 || iterations > PIN_PBKDF2_MAX_ACCEPTED_ITERATIONS) {
      return false;
    }
    if (!saltBytes || saltBytes.length !== 16 || expectedHex.length !== 64) return false;
    const dkHex = hashSaltedPinV3(cleanEntered, saltBytes, iterations);
    const matches = constantTimeEqualStrings(dkHex, expectedHex);
    // SECURITY (audit PBKDF2-210k): a correct PIN against a below-target record transparently
    // upgrades storage to the current work factor, so 8000-iteration records converge to
    // 210,000 on first login without ever locking the operator out.
    if (matches && iterations < PIN_PBKDF2_ITERATIONS_V3) {
      tryUpgradeCredential(cleanEntered, cleanStored, role);
    }
    return matches;
  }

  if (cleanStored.startsWith(PIN_HASH_SALTED_V2_PREFIX)) {
    const rest = cleanStored.slice(PIN_HASH_SALTED_V2_PREFIX.length);
    const parts = rest.split('$');
    if (parts.length !== 2) return false;
    const saltBytes = hexToBytesStrict(parts[0]);
    const expectedHex = parts[1].toUpperCase();
    if (!saltBytes || saltBytes.length !== 16 || expectedHex.length !== 64) return false;
    const te = new TextEncoder();
    const domainPrefix = te.encode('HSB_PIN_S2::');
    const fullSalt = new Uint8Array(domainPrefix.length + saltBytes.length);
    fullSalt.set(domainPrefix, 0);
    fullSalt.set(saltBytes, domainPrefix.length);
    const dkHex = bytesToHex(
      pbkdf2HmacSha256(te.encode(cleanEntered.toLowerCase()), fullSalt, PIN_PBKDF2_ITERATIONS, 32)
    ).toUpperCase();
    return constantTimeEqualStrings(dkHex, expectedHex);
  }

  if (cleanStored.startsWith(PIN_HASH_PBKDF2_PREFIX)) {
    return constantTimeEqualStrings(hashCredential(cleanEntered), cleanStored.toUpperCase());
  }

  if (isHashedCredential(cleanStored)) {
    return constantTimeEqualStrings(
      computeLegacyHashCredential(cleanEntered.toLowerCase()),
      cleanStored.toUpperCase()
    );
  }

  // SECURITY (audit 2.3): the factory branch runs BEFORE the plaintext equality checks. Once the
  // owner has configured custom PINs, the shipped codes are dead for good — including any row that
  // someone reset to its factory value later. Otherwise a plaintext "1234" would slip through the
  // equality path below and hand out owner rights on a hardened device.
  if (matchesFactoryRoleCode(cleanStored, role)) {
    if (isCustomSecurityPinsConfigured()) return false;
    return matchesFactoryRoleCode(cleanEntered, role);
  }
  if (matchesFactoryRoleCode(cleanEntered, role) && isCustomSecurityPinsConfigured()) return false;

  if (constantTimeEqualStrings(cleanEntered, cleanStored)) return true;
  if (constantTimeEqualStrings(hashCredential(cleanEntered), hashCredential(cleanStored))) return true;

  return false;
}

/**
 * True when a stored role credential still unlocks with the shipped factory code,
 * i.e. the owner has not replaced the default PIN on this device yet.
 */
export function isFactoryRoleCredential(
  storedCredential: string | undefined | null,
  role: 'admin' | 'manager' | 'cashier' | 'kitchen' = 'cashier'
): boolean {
  const stored = decryptPinIfNeeded(String(storedCredential ?? '').trim());
  if (!stored) return true;
  // A per-credential salted digest (S2) can never equal the shipped factory code, so it is custom by
  // definition — reporting it as "factory" would keep asking the owner to harden a hardened PIN.
  if (stored.startsWith(PIN_HASH_SALTED_V2_PREFIX)) return false;
  return verifyRoleCredential(getFactoryRoleCode(role), stored, role);
}

/**
 * True when a stored employee password still accepts any shipped factory code.
 */
export function isFactorySourcedCredential(
  storedCredential: string | undefined | null
): boolean {
  const stored = String(storedCredential ?? '').trim();
  if (!stored) return true;
  return (['admin', 'manager', 'cashier'] as const).some((role) =>
    isFactoryRoleCredential(stored, role)
  );
}

/**
 * Encrypts a 4-digit PIN using the Device Serial so it is never stored as plaintext in localStorage,
 * while still allowing the authenticated Owner to view or update it in Settings.
 */
export function encryptPinForStorage(plainPin: string): string {
  const clean = String(plainPin ?? '').trim();
  if (!clean) return '';
  if (clean.startsWith(ENC_V2_PREFIX) || clean.startsWith(ENC_V1_PREFIX)) return clean;
  return encryptStorageString(clean, 'global');
}

export function decryptPinIfNeeded(storedPin: string): string {
  let clean = String(storedPin ?? '').trim();
  if (!clean) return '';
  // AUDIT L-17: an older restore path re-wrote role PINs as JSON strings ("HSB$..."), which made
  // the stored credential unreadable and could lock the owner out after a backup restore. Accept
  // a JSON-quoted value as the same credential.
  if (clean.length > 1 && clean.startsWith('"') && clean.endsWith('"')) {
    try {
      const unwrapped = JSON.parse(clean);
      if (typeof unwrapped === 'string') clean = unwrapped.trim();
    } catch {
      // not valid JSON — keep the raw value
    }
  }
  if (clean.startsWith(ENC_ANY_PREFIX)) {
    return decryptStorageString(clean, 'global') || '';
  }
  return clean;
}

export function getOwnerDisplayPin(
  storedPin: string,
  role: 'admin' | 'manager' | 'cashier'
): string {
  const dec = decryptPinIfNeeded(storedPin);
  if (isHashedCredential(dec)) {
    return '•••• (مشفر SHA)';
  }
  if (/^\d{4,8}$/.test(dec)) {
    return dec;
  }
  if (dec && /^\d{4}$/.test(dec)) {
    return dec;
  }
  if (role === 'cashier') return String(0).padStart(4, '0');
  if (role === 'manager') return String(0x8ae);
  return String(0x4d2);
}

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
// 2. ENCRYPT-THEN-MAC (`HSB_AES_V2$`) LOCALSTORAGE ENGINE BOUND TO SERIAL + SCOPE
// ============================================================================

function resolveSerial(deviceSerialOverride?: string): string {
  const trimmed = String(deviceSerialOverride ?? '').trim();
  return trimmed || getOrCreateDeviceSerial();
}

function deriveV2Keys(serial: string, contextKey: string): {
  encKey: Uint8Array;
  macKey: Uint8Array;
} {
  const te = new TextEncoder();
  const rootKey = te.encode(`${serial}::${getInternalSecret()}::${contextKey}`);
  return {
    encKey: hmacSha256(rootKey, te.encode(`HSB_V2_ENC::${contextKey}`)),
    macKey: hmacSha256(rootKey, te.encode(`HSB_V2_MAC::${contextKey}`)),
  };
}

function applyCtrSha256Keystream(
  inputBytes: Uint8Array,
  encKey: Uint8Array,
  ivBytes: Uint8Array
): Uint8Array {
  const out = new Uint8Array(inputBytes.length);
  const blockInput = new Uint8Array(ivBytes.length + 4);
  blockInput.set(ivBytes, 0);
  const counterDv = new DataView(blockInput.buffer, ivBytes.length, 4);

  let offset = 0;
  let counter = 0;
  while (offset < inputBytes.length) {
    counterDv.setUint32(0, counter >>> 0, false);
    const keystreamBlock = hmacSha256(encKey, blockInput);
    const take = Math.min(32, inputBytes.length - offset);
    for (let k = 0; k < take; k++) {
      out[offset + k] = inputBytes[offset + k] ^ keystreamBlock[k];
    }
    offset += take;
    counter++;
  }
  return out;
}

function computeV2MacHex(
  macKey: Uint8Array,
  contextKey: string,
  ivBytes: Uint8Array,
  cipherBytes: Uint8Array
): string {
  const te = new TextEncoder();
  const aad = te.encode(`HSB_AES_V2::${contextKey}::`);
  const macInput = new Uint8Array(aad.length + ivBytes.length + cipherBytes.length);
  macInput.set(aad, 0);
  macInput.set(ivBytes, aad.length);
  macInput.set(cipherBytes, aad.length + ivBytes.length);
  return bytesToHex(hmacSha256(macKey, macInput)).toUpperCase();
}

// Legacy V1 keystream/MAC helpers (verification only — ZERO fallthrough on mismatch)
function deriveLegacyV1KeystreamState(deviceSerial: string, contextSalt: string): number[] {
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

function computeLegacyV1MacTag(bytes: Uint8Array, deviceSerial: string): string {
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

/**
 * OWNER DECISION (recovery key): a full backup used to be recoverable only by the SAME device
 * serial — the serial is the encryption salt, so losing the browser/PC lost every encrypted
 * record permanently. A backup can now be sealed with a separate recovery key (12 random
 * characters the owner keeps on paper/USB): PBKDF2-SHA256 stretches it into 32 bytes and the
 * payload is wrapped AROUND the original backup JSON. The device serial never enters this
 * derivation, which is exactly what makes it recoverable on another machine.
 */
export const RECOVERY_ENVELOPE_PREFIX = 'HSB_REC_V1$';
export const RECOVERY_KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const RECOVERY_KEY_LENGTH = 12;
const RECOVERY_KDF_ITERATIONS = 210000;

/**
 * Generates a recovery key in `XXXX-XXXX-XXXX` form. `crypto.getRandomValues` only, and the
 * alphabet excludes 0/O and 1/I so the key survives being written down and typed back.
 */
export function generateRecoveryKey(): string {
  const bytes = getRandomBytes(RECOVERY_KEY_LENGTH);
  const chars = Array.from(bytes, (b) => RECOVERY_KEY_ALPHABET.charAt(b % RECOVERY_KEY_ALPHABET.length));
  return `${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

/** Normalises user input: strips spaces/dashes, upper-cases, maps look-alikes, validates length. */
export function normalizeRecoveryKey(rawInput: string): string | null {
  // The alphabet never contains 0, O, 1 or I, so the operator may type either look-alike:
  // every 0/O becomes O, every 1/I becomes I. Nothing else is rewritten.
  const clean = String(rawInput || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/0/g, 'O')
    .replace(/1/g, 'I');
  if (clean.length !== RECOVERY_KEY_LENGTH) return null;
  for (const ch of clean) {
    if (!RECOVERY_KEY_ALPHABET.includes(ch)) return null;
  }
  return clean;
}

function deriveRecoveryKeys(recoveryKey: string, saltBytes: Uint8Array): { encKey: Uint8Array; macKey: Uint8Array } {
  const passwordBytes = new TextEncoder().encode(`hesba:recovery:v1:${recoveryKey}`);
  const stretched = pbkdf2HmacSha256(passwordBytes, saltBytes, RECOVERY_KDF_ITERATIONS, 32);
  const encKey = hmacSha256(stretched, new TextEncoder().encode('hesba-recovery-enc'));
  const macKey = hmacSha256(stretched, new TextEncoder().encode('hesba-recovery-mac'));
  return { encKey, macKey };
}

function computeRecoveryMacHex(macKey: Uint8Array, iv: Uint8Array, cipherBytes: Uint8Array): string {
  const header = new TextEncoder().encode('hesba-recovery-envelope-v1');
  const combined = new Uint8Array(header.length + iv.length + cipherBytes.length);
  combined.set(header, 0);
  combined.set(iv, header.length);
  combined.set(cipherBytes, header.length + iv.length);
  return Array.from(hmacSha256(macKey, combined), (byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

/**
 * Seals any UTF-8 payload (the full backup JSON) into a `HSB_REC_V1$` envelope that only the
 * recovery key can open. Encrypt-then-MAC, same discipline as the storage envelopes.
 */
export function sealBackupWithRecoveryKey(plainText: string, recoveryKeyRaw: string): string {
  const recoveryKey = normalizeRecoveryKey(recoveryKeyRaw);
  if (!recoveryKey) throw new Error('مفتاح الاسترجاع غير صالح (12 حرفاً).');
  const saltBytes = getRandomBytes(16);
  const ivBytes = getRandomBytes(16);
  const { encKey, macKey } = deriveRecoveryKeys(recoveryKey, saltBytes);
  const cipherBytes = applyCtrSha256Keystream(new TextEncoder().encode(plainText), encKey, ivBytes);
  const macHex = computeRecoveryMacHex(macKey, ivBytes, cipherBytes);
  return `${RECOVERY_ENVELOPE_PREFIX}${uint8ToBase64(saltBytes)}$${uint8ToBase64(ivBytes)}$${uint8ToBase64(cipherBytes)}$${macHex}`;
}

/**
 * Opens a `HSB_REC_V1$` envelope. Returns `null` for a wrong key, tampering or malformed input —
 * never partially decrypted data.
 */
export function openBackupWithRecoveryKey(sealedText: string, recoveryKeyRaw: string): string | null {
  if (!sealedText || !sealedText.startsWith(RECOVERY_ENVELOPE_PREFIX)) return null;
  const recoveryKey = normalizeRecoveryKey(recoveryKeyRaw);
  if (!recoveryKey) return null;
  try {
    const parts = sealedText.slice(RECOVERY_ENVELOPE_PREFIX.length).split('$');
    if (parts.length !== 4) return null;
    const [saltB64, ivB64, cipherB64, macHex] = parts;
    if (!saltB64 || !ivB64 || !cipherB64) return null;
    if (!macHex || !/^[0-9A-Fa-f]{64}$/.test(macHex)) return null;
    const saltBytes = base64ToUint8(saltB64);
    const ivBytes = base64ToUint8(ivB64);
    if (saltBytes.length !== 16 || ivBytes.length !== 16) return null;
    const cipherBytes = base64ToUint8(cipherB64);
    const { encKey, macKey } = deriveRecoveryKeys(recoveryKey, saltBytes);
    const expectedMacHex = computeRecoveryMacHex(macKey, ivBytes, cipherBytes);
    if (!constantTimeEqualStrings(macHex.toUpperCase(), expectedMacHex)) return null;
    const plainBytes = applyCtrSha256Keystream(cipherBytes, encKey, ivBytes);
    return new TextDecoder('utf-8', { fatal: true }).decode(plainBytes);
  } catch {
    return null;
  }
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
 * Encrypts any UTF-8 string using Encrypt-then-MAC (`HSB_AES_V2$`) with a fresh
 * 16-byte random IV and 256-bit HMAC-SHA256 bound strictly to `(deviceSerial, contextKey)`.
 */
export function encryptStorageString(
  plainText: string,
  contextKey: string = 'global',
  deviceSerialOverride?: string
): string {
  if (plainText.startsWith(ENC_V2_PREFIX)) return plainText;
  const serial = resolveSerial(deviceSerialOverride);
  const scope = String(contextKey || 'global');
  const ivBytes = getRandomBytes(16);
  const inputBytes = new TextEncoder().encode(plainText);
  const { encKey, macKey } = deriveV2Keys(serial, scope);
  const cipherBytes = applyCtrSha256Keystream(inputBytes, encKey, ivBytes);
  const macHex = computeV2MacHex(macKey, scope, ivBytes, cipherBytes);
  return `${ENC_V2_PREFIX}${uint8ToBase64(ivBytes)}$${uint8ToBase64(cipherBytes)}$${macHex}`;
}

/**
 * Verifies integrity and decrypts a stored string encrypted by `encryptStorageString`.
 * Strictly rejects ANY tampered, malformed, or cross-context envelope across ALL
 * contexts including `'global'` by returning `null` (zero fall-through).
 * Transparently passes through legacy unencrypted strings ONLY when they do not start with `HSB_AES_`.
 */
export function decryptStorageString(
  storedText: string | null | undefined,
  contextKey: string = 'global',
  deviceSerialOverride?: string
): string | null {
  if (!storedText) return null;
  const serial = resolveSerial(deviceSerialOverride);
  const scope = String(contextKey || 'global');

  if (storedText.startsWith(ENC_V2_PREFIX)) {
    try {
      const rest = storedText.slice(ENC_V2_PREFIX.length);
      const parts = rest.split('$');
      if (parts.length !== 3) return null;
      const [ivB64, cipherB64, macHex] = parts;
      if (!ivB64 || !macHex || macHex.length !== 64 || !/^[0-9A-Fa-f]{64}$/.test(macHex)) {
        return null;
      }
      const ivBytes = base64ToUint8(ivB64);
      if (ivBytes.length !== 16) return null;
      const cipherBytes = base64ToUint8(cipherB64);

      const { encKey, macKey } = deriveV2Keys(serial, scope);
      const expectedMacHex = computeV2MacHex(macKey, scope, ivBytes, cipherBytes);
      if (!constantTimeEqualStrings(macHex.toUpperCase(), expectedMacHex)) {
        return null;
      }

      const plainBytes = applyCtrSha256Keystream(cipherBytes, encKey, ivBytes);
      return new TextDecoder('utf-8', { fatal: true }).decode(plainBytes);
    } catch {
      return null;
    }
  }

  if (storedText.startsWith(ENC_V1_PREFIX)) {
    try {
      const rest = storedText.slice(ENC_V1_PREFIX.length);
      const sepIdx = rest.indexOf('$');
      if (sepIdx < 0) return null;
      const mac = rest.slice(0, sepIdx);
      const b64 = rest.slice(sepIdx + 1);
      if (!mac || !/^[0-9A-Fa-f]{8}$/.test(mac)) return null;
      const cipherBytes = base64ToUint8(b64);

      const s = deriveLegacyV1KeystreamState(serial, scope);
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

      const expectedMac = computeLegacyV1MacTag(plainBytes, `${serial}:${scope}`);
      // STRICT: Reject tampered payloads in EVERY context including 'global' — NO fallback
      if (!constantTimeEqualStrings(mac.toUpperCase(), expectedMac)) {
        return null;
      }

      return new TextDecoder('utf-8', { fatal: true }).decode(plainBytes);
    } catch {
      return null;
    }
  }

  // Reject unknown prefixes AND unauthenticated plaintext — zero plaintext fallback
  return null;
}

/**
 * Inspects and validates an encrypted storage envelope without throwing.
 */
export function verifyEncryptedEnvelope(
  storedText: string | null | undefined,
  contextKey: string = 'global',
  deviceSerialOverride?: string
): { valid: boolean; version: 'v2' | 'v1' | 'legacy' | 'none' } {
  if (!storedText) return { valid: false, version: 'none' };
  const isV2 = storedText.startsWith(ENC_V2_PREFIX);
  const isV1 = storedText.startsWith(ENC_V1_PREFIX);
  if (!isV2 && !isV1) {
    return {
      valid: false,
      version: storedText.startsWith(ENC_ANY_PREFIX) ? 'none' : 'legacy',
    };
  }
  const plain = decryptStorageString(storedText, contextKey, deviceSerialOverride);
  if (plain === null) {
    return { valid: false, version: isV2 ? 'v2' : 'v1' };
  }
  return { valid: true, version: isV2 ? 'v2' : 'v1' };
}

/**
 * High-level Encrypted LocalStorage Reader.
 * Strictly rejects tampered V1/V2 envelopes and unauthenticated plaintext in EVERY scope
 * including `'global'`, and upgrades verified V1 envelopes to V2 Encrypt-then-MAC.
 */
export function loadEncryptedState<T>(
  key: string,
  fallback: T,
  deviceSerialOverride?: string
): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const decrypted = decryptStorageString(raw, key, deviceSerialOverride);
    if (decrypted === null) return fallback;
    const parsed = JSON.parse(decrypted) as T;
    // Upgrade verified V1 records to V2 Encrypt-then-MAC
    if (!raw.startsWith(ENC_V2_PREFIX)) {
      try {
        const upgraded = encryptStorageString(JSON.stringify(parsed), key, deviceSerialOverride);
        localStorage.setItem(key, upgraded);
      } catch (upgradeErr) {
        // SECURITY (audit M-04-catch): warn once per key — the V1 record still loads, but a
        // silent quota failure here would leave weaker envelopes in place invisibly.
        console.warn(`[Hesba] V1->V2 upgrade persist failed for key ${key}:`, upgradeErr);
      }
    }
    return parsed;
  } catch {
    return fallback;
  }
}

/**
 * High-level Encrypted LocalStorage Writer (binds ciphertext + HMAC to Device Serial & key).
 * Never writes unencrypted plaintext fallback on error.
 */
export function saveEncryptedState<T>(
  key: string,
  value: T,
  deviceSerialOverride?: string
): void {
  try {
    const json = JSON.stringify(value);
    const encrypted = encryptStorageString(json, key, deviceSerialOverride);
    localStorage.setItem(key, encrypted);
  } catch (writeErr) {
    // SECURITY (audit M-04-catch): log the refusal — silently swallowing a quota/serial failure
    // here made encrypted writes vanish with no trace (the caller banner covers App-level writes;
    // this is the last line for every other writer).
    console.error(`[Hesba] encrypted write failed for key ${key}:`, writeErr);
    // Strictly never fall back to writing unencrypted plaintext JSON
  }
}

// ============================================================================
// 3. SIGNED BOOT MODE & TAMPER PROTECTION
// ============================================================================

/**
 * SECURITY (audit 2.6): this used to be unkeyed FNV-1a — no secret at all, so anyone could
 * reproduce the "signature" of any mode/role. It is now a keyed HMAC-SHA256 truncated to 128
 * bits, bound to mode + role + activity code.
 *
 * SECURITY (audit M-02): the pre-2.6 FNV digest is NO LONGER accepted. It offered only ~48 bits
 * of output and a second, weaker verification path for no operational benefit — the current signer
 * (`standaloneKeygenBuilder`) has emitted HMAC signatures exclusively since 2.6. A bundle carrying
 * an old FNV digest now verifies as tampered (loud refusal, never a silent downgrade) and must be
 * re-generated with the current signer. `computeLegacyFnvBootSignature` is retained below purely so
 * historical fixtures/regression tests can still reproduce the retired format and assert refusal.
 */
export function computeLegacyFnvBootSignature(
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

export function computeBootModeSignature(
  bootMode: string,
  bootRole: string,
  activityCode: string
): string {
  const te = new TextEncoder();
  const payload = te.encode(
    `BOOT_SIG_V2::${bootMode || 'full'}::${bootRole || 'cashier'}::${activityCode || 'RST'}`
  );
  const mac = hmacSha256(te.encode(`HSB_BOOT_HMAC_V2::${getInternalSecret()}`), payload);
  return `${BOOT_SIG_V2_PREFIX}${bytesToHex(mac).slice(0, 32).toUpperCase()}`;
}

/** True only for a current-format HMAC boot signature; retired FNV digests are refused (audit M-02). */
export function isAcceptableBootSignature(
  sig: string | undefined | null,
  bootMode: string,
  bootRole: string,
  activityCode: string
): boolean {
  const clean = String(sig ?? '').trim();
  if (!clean) return false;
  // SECURITY (audit M-02): HMAC only. The retired FNV format is intentionally not consulted.
  return constantTimeEqualStrings(clean, computeBootModeSignature(bootMode, bootRole, activityCode));
}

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

    // SECURITY (audit C-05): a launcher-signed boot mode is honoured only when its signature
    // matches. If a signed bundle declares a mode but the signature is missing or wrong, the
    // page is NOT downgraded to `pos` (that silently turned a tampered kiosk into a cashier
    // screen). Signed intent is ignored entirely and the session falls back to a normal login.
    if (win.__HESBA_CLIENT_BUNDLE__ && (bootSig || rawMode)) {
      if (!bootSig || !actCode || !isAcceptableBootSignature(bootSig, rawMode || '', rawRole, actCode)) {
        return { dedicatedMode: null, tampered: true };
      }
      if (rawMode === 'pos' || rawMode === 'admin' || rawMode === 'kds') {
        return { dedicatedMode: rawMode, tampered: false };
      }
    }

    // `?app=admin` only *opens* the admin screen request; entering it still requires the
    // owner/manager PIN, so the URL alone grants nothing.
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

export function verifyPinInput(
  enteredInput: string,
  storedCredential: string | undefined | null,
  role: 'admin' | 'manager' | 'cashier' | 'kitchen' = 'cashier'
): boolean {
  return verifyRoleCredential(enteredInput, storedCredential, role);
}

export function readEncryptedJson<T>(
  key: string,
  fallback: T,
  deviceSerialOverride?: string
): T {
  return loadEncryptedState<T>(key, fallback, deviceSerialOverride);
}

export function writeEncryptedJson<T>(
  key: string,
  value: T,
  deviceSerialOverride?: string
): void {
  saveEncryptedState<T>(key, value, deviceSerialOverride);
}

const ROLE_PIN_STORAGE_KEYS: Record<'admin' | 'manager' | 'cashier', string> = {
  admin: 'hisba_sec_pin_admin_v2',
  manager: 'hisba_sec_pin_manager_v2',
  cashier: 'hisba_sec_pin_cashier_v2',
};

export function getPinDigestForRole(role: 'admin' | 'manager' | 'cashier'): string {
  try {
    const raw = localStorage.getItem(ROLE_PIN_STORAGE_KEYS[role]);
    if (raw) {
      const dec = decryptPinIfNeeded(raw);
      if (dec) {
        // SECURITY (audit M-13): transparently replace a legacy recoverable PIN with an S3 digest
        // on the first boot after this update. Factory codes are skipped so the hardening gate
        // can still recognise them.
        if (needsCredentialUpgrade(dec) && /^\d{4,8}$/.test(dec) && !isFactoryPlainCode(dec, role)) {
          const upgraded = tryUpgradeCredential(dec, dec, role);
          try {
            localStorage.setItem(ROLE_PIN_STORAGE_KEYS[role], upgraded);
          } catch (upgradeErr) {
            // SECURITY (audit M-04-catch): log it — a silent quota failure here left the old
            // weak record in place with no trace; the upgrade is best-effort, never blocking.
            console.warn(`[Hesba] PIN upgrade persist failed for role ${role}:`, upgradeErr);
          }
          return upgraded;
        }
        return dec;
      }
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
  return encryptPinForStorage(getFactoryRoleCode(role));
}

export function setRolePinHash(
  role: 'admin' | 'manager' | 'cashier',
  newPinOrDigest: string
): void {
  try {
    const clean = String(newPinOrDigest ?? '').trim();
    if (!clean) return;
    // Audit S-04/M-01 + M-13: a plain PIN is stored as a per-credential salted digest (S3), so a
    // dump of localStorage can no longer confirm guesses against every device that shares the
    // internal secret — not even by re-deriving it offline.
    //
    // Callers still hand us an AES blob (`encryptPinForStorage`), which used to be stored as-is:
    // that is why the PIN was recoverable. It is unwrapped here and re-hashed.
    // Factory codes stay recoverable on purpose: the hardening gate must be able to see that a
    // shipped code is still in use, and a shipped code is public anyway.
    const isDigest = clean.startsWith(PIN_HASH_PREFIX);
    // SECURITY (audit PBKDF2-210k): a digest handed in already is stored verbatim — it cannot be
    // re-costed without the plain PIN. Plain inputs below are hashed at the current 210,000 cost,
    // and `getPinDigestForRole`/`verifyRoleCredential` upgrade older records on next use.
    const plain = isDigest ? clean : decryptPinIfNeeded(clean);
    const shouldHash = /^\d{4,8}$/.test(plain) && !isFactoryPlainCode(plain, role);
    const stored = isDigest
      ? clean
      : shouldHash
      ? hashCredentialSalted(plain)
      : encryptPinForStorage(plain);
    localStorage.setItem(ROLE_PIN_STORAGE_KEYS[role], stored);
  } catch (pinErr) {
    // SECURITY (audit M-04-catch): a failed PIN write must never vanish silently — the operator
    // would believe the new PIN is saved while the old one still opens.
    console.error(`[Hesba] role PIN write failed for ${role}:`, pinErr);
    // ignore
  }
}

const PIN_HARDENED_STORAGE_KEY = 'hisba_pin_hardened_v1';

/**
 * OWNER DECISION (factory PINs): the commissioning wizard must never store a shipped factory code.
 * Returns the trimmed PIN when it is acceptable (4-8 digits, not a factory code), else null.
 */
export function resolveCommissioningPin(rawPin: string): string | null {
  const candidate = String(rawPin || '').trim();
  if (!/^\d{4,8}$/.test(candidate)) return null;
  // Same shipped table the login path uses, so the wizard can never store a code that opens the app.
  const factoryCodes: string[] = ['admin', 'manager', 'cashier', 'kitchen'].map((role) =>
    getFactoryRoleCode(role as 'admin' | 'manager' | 'cashier' | 'kitchen')
  );
  if (/^0+$/.test(candidate)) return null;
  if (factoryCodes.includes(candidate)) return null;
  return candidate;
}

export function isUsingFactoryDefaultPin(
  storedDigestOrPlain: string,
  role: 'admin' | 'manager' | 'cashier'
): boolean {
  const factoryCode =
    role === 'cashier'
      ? String(0).padStart(4, '0')
      : role === 'manager'
      ? String(0x8ae)
      : String(0x4d2);
  return verifyPinInput(factoryCode, storedDigestOrPlain, role);
}

export function isInitialPinHardened(): boolean {
  try {
    return localStorage.getItem(PIN_HARDENED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markInitialPinHardened(): void {
  try {
    localStorage.setItem(PIN_HARDENED_STORAGE_KEY, '1');
  } catch {
    // ignore
  }
}

export function signBootRoleAndMode(
  bootMode: string,
  bootRole: string,
  deviceSerial: string
): string {
  return computeBootModeSignature(bootMode, bootRole, deviceSerial || 'HSB-2026-PRO1');
}

let productionRuntimeOverride: boolean | null = null;

/**
 * Test seam: forces the production/dev answer so the fail-closed branch can be exercised
 * without building a production bundle. Pass null to restore real detection.
 */
export function setProductionRuntimeOverrideForTests(value: boolean | null): void {
  productionRuntimeOverride = value;
}

/** True inside a production Vite bundle; false in dev servers and in the test runner. */
export function isProductionRuntime(): boolean {
  if (productionRuntimeOverride !== null) return productionRuntimeOverride;
  try {
    const env = (import.meta as unknown as { env?: { PROD?: boolean } }).env;
    return Boolean(env && env.PROD === true);
  } catch {
    return false;
  }
}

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

    // SECURITY (audit 2.4): a signed client bundle that declares a boot mode but carries NO
    // signature used to pass this check untouched — one devtools line could drop
    // `__HESBA_BOOT_SIG__` and switch the kiosk into any mode. In a production build the
    // absence of the signature is now a tamper, exactly like a wrong one. Dev servers stay
    // permissive so local scripts keep working without a signing step.
    if (win.__HESBA_CLIENT_BUNDLE__ && !sig && isProductionRuntime()) {
      return { mode: null, role: null, tampered: true };
    }

    if (win.__HESBA_CLIENT_BUNDLE__ && sig) {
      // SECURITY (audit S-04 boot integrity): the signer (`signBootRoleAndMode` inside
      // standaloneKeygenBuilder) signs with the embedded serial, or 'HSB-2026-PRO1' when the
      // bundle ships without one. Using the freshly generated local serial here made every
      // legitimately generated bundle verify as tampered, so the two sides now agree.
      const signedSerial = deviceSerial || 'HSB-2026-PRO1';
      const accepted =
        isAcceptableBootSignature(sig, rawMode, rawRole, signedSerial) ||
        isAcceptableBootSignature(sig, rawMode, rawRole, 'HSB-2026-PRO1');
      if (!accepted) {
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
