// Store-sync room helpers (Phase 7 extraction from server.ts).
// Pure logic: room-code/sector sanitizing, room keys and file paths, and
// the PIN/session-token hashing + constant-time verification used by the
// store-sync routes. The room file path takes the sync directory as an
// explicit argument (the inline original closed over HESBA_SYNC_DIR);
// every other function is byte-identical to the original.

import crypto from 'node:crypto';
import path from 'node:path';

export function sanitizeRoomCode(raw: unknown): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
}

// SECURITY (audit H-03): this value is concatenated into a filesystem path
// (`<syncDir>/<STORE>__<sector>.json`). It used to only lowercase and truncate, so a caller
// could send `../../../../tmp/pwn` and make an unauthenticated pairing write a .json file
// outside the sync directory (and read arbitrary .json via the public menu endpoints).
// Sector keys are one of the fixed BusinessActivityMode values: anything that is not
// [a-z0-9_-]{1,40} falls back to the default instead of being partially cleaned, so a crafted
// key can never collide with a legitimate room.
const SECTOR_KEY_PATTERN = /^[a-z0-9_-]{1,40}$/;

export function sanitizeSectorKey(raw: unknown): string {
  const normalized = String(raw || '').trim().toLowerCase();
  if (!normalized) return 'restaurant_cafe';
  return SECTOR_KEY_PATTERN.test(normalized) ? normalized : 'restaurant_cafe';
}

export function getRoomKey(storeCode: string, sectorKey: string): string {
  return `${storeCode}__${sectorKey}`;
}

export function getRoomFilePath(
  syncDir: string,
  storeCode: string,
  sectorKey: string,
): string {
  return path.join(syncDir, `${getRoomKey(storeCode, sectorKey)}.json`);
}

export function hashSyncPin(pin: string, salt: string): string {
  return crypto.scryptSync(pin, salt, 32).toString('hex');
}

export function sha256Hex(val: string): string {
  return crypto.createHash('sha256').update(val, 'utf8').digest('hex');
}

export function verifySyncPin(pin: string, salt: string, expectedHash: string): boolean {
  try {
    const a = Buffer.from(hashSyncPin(pin, salt), 'hex');
    const b = Buffer.from(expectedHash, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function verifySessionToken(token: string, storedHashes: string[]): boolean {
  const tokenHash = sha256Hex(token);
  const a = Buffer.from(tokenHash, 'hex');
  return storedHashes.some((h) => {
    try {
      const b = Buffer.from(h, 'hex');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    } catch {
      return false;
    }
  });
}
