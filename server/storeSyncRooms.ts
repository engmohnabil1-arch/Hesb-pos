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

export function sanitizeSectorKey(raw: unknown): string {
  return String(raw || 'restaurant_cafe')
    .toLowerCase()
    .slice(0, 40) || 'restaurant_cafe';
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
