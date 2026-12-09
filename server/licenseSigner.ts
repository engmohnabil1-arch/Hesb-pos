// Licence-token signing (Phase 7 extraction from server.ts).
// Signs HSB2 tokens with the owner Ed25519 key resolved by
// SigningKeyResolver: validates the device serial pattern and activity
// code, clamps the validity window to 1..3650 days, and signs the
// `HESBA_LIC_V2|<payload>` message. Behaviour is identical to the inline
// original; the key payload is passed in by the caller.

import crypto from 'node:crypto';
import * as ed from '@noble/ed25519';
import {
  VALID_ISSUE_ACTIVITIES,
  normalizeIssueActivityCode,
  toB64Url,
} from './licenseTokenHelpers.ts';
import type { OwnerPrivateKeyPayload } from './signingKeyResolver.ts';

export interface SignLicenseParams {
  serial: string;
  activityCode: string;
  customerName?: string;
  days: number | null;
}

export interface SignLicenseResult {
  ok: boolean;
  token?: string;
  expiresAtIso?: string | null;
  error?: string;
}

const SERIAL_PATTERN = /^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function signLicenseTokenWithOwnerKey(
  keyPayload: OwnerPrivateKeyPayload | null,
  params: SignLicenseParams,
): SignLicenseResult {
  if (!keyPayload) {
    return {
      ok: false,
      error: 'مفتاح التوقيع Ed25519 الخاص بالمالك غير مهيأ على الخادم.',
    };
  }
  const cleanSerial = String(params.serial || '').trim().toUpperCase();
  const cleanAct = normalizeIssueActivityCode(params.activityCode || 'RST');
  if (!SERIAL_PATTERN.test(cleanSerial)) {
    return { ok: false, error: 'صيغة السيريال غير صالحة (HSB-XXXX-XXXX).' };
  }
  if (!VALID_ISSUE_ACTIVITIES.has(cleanAct)) {
    return { ok: false, error: `كود القطاع غير صالح: ${cleanAct}` };
  }
  let expiresAtIso: string | null = null;
  if (params.days !== null && Number(params.days) > 0) {
    const days = Math.min(3650, Math.max(1, Math.round(Number(params.days))));
    const d = new Date();
    d.setDate(d.getDate() + days);
    expiresAtIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;
  }
  const payload: Record<string, unknown> = {
    v: 2,
    id: `LIC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`,
    ser: cleanSerial,
    act: cleanAct,
    exp: expiresAtIso,
    iat: new Date().toISOString().slice(0, 10),
  };
  if (params.customerName?.trim()) {
    payload.name = params.customerName.trim().slice(0, 80);
  }
  const payloadB64u = toB64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const msgBytes = new TextEncoder().encode(`HESBA_LIC_V2|${payloadB64u}`);
  const sigBytes = ed.sign(msgBytes, Buffer.from(keyPayload.privateKeyHex, 'hex'));
  return {
    ok: true,
    token: `HSB2.${payloadB64u}.${toB64Url(sigBytes)}`,
    expiresAtIso,
  };
}
