// SECURITY (audit D + H): Shared SaaS device revocation lookup + offline signed-token proof verifier.
// Used by /api/saas/device-status (to prove possession of an authentic HSB2 token without opening
// a serial enumeration oracle) and /api/store-sync/* (to reject suspended/revoked devices).
import fs from 'node:fs';
import path from 'node:path';
import * as ed from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';
import type { SaasPortalStore } from './saasPlans.ts';

ed.hashes.sha512 = sha512;

export const HESBA_SERIAL_REGEX = /^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function normalizeDeviceSerial(raw: unknown): string {
  const s = String(raw ?? '').trim().toUpperCase();
  return HESBA_SERIAL_REGEX.test(s) ? s : '';
}

export function extractRawLicenseToken(rawInput: unknown): string {
  const trimmed = String(rawInput ?? '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { token?: string };
      return typeof parsed?.token === 'string' ? parsed.token.trim() : '';
    } catch {
      return '';
    }
  }
  return trimmed;
}

export function isDeviceLicenseRevoked(syncDir: string, rawSerial: unknown): boolean {
  const serial = normalizeDeviceSerial(rawSerial);
  if (!serial || !syncDir) return false;
  const storePath = path.join(syncDir, '_saas_portal.json');
  try {
    if (!fs.existsSync(storePath)) return false;
    const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8')) as SaasPortalStore;
    const dev = parsed?.devices?.[serial];
    if (!dev) return false;
    return dev.revoked === true || dev.status === 'suspended';
  } catch {
    return false;
  }
}

function fromB64Url(b64u: string): Buffer {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  return Buffer.from(b64 + pad, 'base64');
}

export function verifyLicenseTokenForDevice(
  rawTokenInput: unknown,
  expectedSerial: string,
  candidatePublicKeyHexes: string[],
): boolean {
  const cleanSerial = normalizeDeviceSerial(expectedSerial);
  const token = extractRawLicenseToken(rawTokenInput);
  if (!cleanSerial || !token) return false;

  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'HSB2') return false;

  let sigBytes: Buffer;
  let payloadJson: { v?: number; ser?: string; act?: string } | null = null;
  try {
    sigBytes = fromB64Url(parts[2]);
    if (sigBytes.length !== 64) return false;
    payloadJson = JSON.parse(fromB64Url(parts[1]).toString('utf8')) as {
      v?: number;
      ser?: string;
      act?: string;
    };
  } catch {
    return false;
  }

  if (!payloadJson || payloadJson.v !== 2 || !payloadJson.act) return false;
  if (normalizeDeviceSerial(payloadJson.ser) !== cleanSerial) return false;

  const msgBytes = new TextEncoder().encode(`HESBA_LIC_V2|${parts[1]}`);
  const uniqueKeys = Array.from(
    new Set(
      candidatePublicKeyHexes
        .map((k) => String(k || '').trim().toLowerCase())
        .filter((k) => /^[0-9a-f]{64}$/.test(k)),
    ),
  );

  for (const pkHex of uniqueKeys) {
    try {
      if (ed.verify(sigBytes, msgBytes, Buffer.from(pkHex, 'hex'))) {
        return true;
      }
    } catch {
      // try next candidate key
    }
  }
  return false;
}
