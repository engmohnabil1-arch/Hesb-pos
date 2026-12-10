// SECURITY (audit LIC-KEY-ROTATION): owner renewed the Ed25519 signing key; only its
// public half is pinned here. Licenses signed by the retired key now fail verification.
/**
 * HESBA POS — PRIVATE ED25519 LICENSE AUTHORITY CONSOLE (OFFLINE + CLOUD)
 * -------------------------------------------------------------------------
 * Strictly isolated inside developer-vault/. NEVER bundled into src/, public/, or dist/.
 * Zero Private Key is hardcoded here; the developer loads their local key file
 * (`hesba-private-key.local.json`) or pastes the hex key into their private browser vault.
 */

import * as ed from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  initializeFirestore,
  doc,
  setDoc,
  getDocs,
  collection,
  query,
  where,
  orderBy,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

ed.hashes.sha512 = sha512;

export const DEFAULT_PUBLIC_KEY_HEX =
  'f36a99c5affcf056990a05d6dfec1d59fdc00a05949baef6636e9e0afa8bc6da';

export function getExpectedPublicKeyHex(): string {
  try {
    if (typeof window !== 'undefined') {
      const injected = String(
        (window as unknown as { __HESBA_EXPECTED_PUBLIC_KEY_HEX__?: string })
          .__HESBA_EXPECTED_PUBLIC_KEY_HEX__ || ''
      )
        .trim()
        .toLowerCase()
        .replace(/[^0-9a-f]/g, '');
      if (injected.length === 64) {
        return injected;
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_PUBLIC_KEY_HEX;
}

export const EXPECTED_PUBLIC_KEY_HEX = getExpectedPublicKeyHex();

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase().replace(/[^0-9a-f]/g, '');
  if (clean.length !== 64) {
    throw new Error('المفتاح يجب أن يكون 64 حرفاً سداسي عشري (32 بايت Ed25519)');
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function verifyPrivateKeyMatchesPublic(privHex: string): {
  ok: boolean;
  derivedPublicHex?: string;
  error?: string;
} {
  try {
    const privBytes = hexToBytes(privHex);
    const derived = bytesToHex(ed.getPublicKey(privBytes));
    const expectedPub = getExpectedPublicKeyHex();
    if (derived !== expectedPub) {
      return {
        ok: false,
        derivedPublicHex: derived,
        error: `المفتاح الخاص لا يطابق المفتاح العام المزروع في نسخة حِسبة (${expectedPub.slice(0, 6)}...${expectedPub.slice(-4)})!`,
      };
    }
    return { ok: true, derivedPublicHex: derived };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'صيغة المفتاح غير صالحة' };
  }
}

export function signLicensePayload(params: {
  privateKeyHex: string;
  deviceSerial: string;
  activityCode: string;
  expiresAtIso: string | null;
  customerName?: string;
}): {
  token: string;
  hesbalicJson: string;
  payload: Record<string, any>;
} {
  const check = verifyPrivateKeyMatchesPublic(params.privateKeyHex);
  if (!check.ok) {
    throw new Error(check.error || 'مفتاح التوقيع غير صالح');
  }
  const cleanSerial = params.deviceSerial.trim().toUpperCase();
  if (!/^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(cleanSerial)) {
    throw new Error('سيريال الجهاز يجب أن يكون بصيغة HSB-XXXX-XXXX');
  }
  const licId = `LIC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

  const payload: Record<string, any> = {
    v: 2,
    id: licId,
    ser: cleanSerial,
    act: params.activityCode.trim().toUpperCase(),
    exp: params.expiresAtIso || null,
    iat: new Date().toISOString().slice(0, 10),
  };
  if (params.customerName && params.customerName.trim()) {
    payload.name = params.customerName.trim().slice(0, 80);
  }

  const payloadB64u = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const msg = new TextEncoder().encode(`HESBA_LIC_V2|${payloadB64u}`);
  const sig = ed.sign(msg, hexToBytes(params.privateKeyHex));
  const token = `HSB2.${payloadB64u}.${toBase64Url(sig)}`;

  const hesbalicJson = JSON.stringify(
    {
      format: 'HESBA_SIGNED_LICENSE_V2',
      token,
      deviceSerial: payload.ser,
      activityCode: payload.act,
      expiresAt: payload.exp,
      issuedAt: payload.iat,
    },
    null,
    2
  );

  return { token, hesbalicJson, payload };
}

export function signUnlockPayload(params: {
  privateKeyHex: string;
  deviceSerial: string;
  validDays?: number;
}): { token: string; payload: Record<string, any> } {
  const check = verifyPrivateKeyMatchesPublic(params.privateKeyHex);
  if (!check.ok) {
    throw new Error(check.error || 'مفتاح التوقيع غير صالح');
  }
  const cleanSerial = params.deviceSerial.trim().toUpperCase();
  if (!/^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(cleanSerial)) {
    throw new Error('سيريال الجهاز يجب أن يكون بصيغة HSB-XXXX-XXXX');
  }
  const days = Math.max(1, Math.min(30, params.validDays || 7));
  const d = new Date();
  d.setDate(d.getDate() + days);
  const expIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;

  const payload = {
    v: 2,
    type: 'unlock',
    ser: cleanSerial,
    exp: expIso,
    nonce: Math.random().toString(36).slice(2, 8).toUpperCase(),
  };

  const payloadB64u = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const msg = new TextEncoder().encode(`HESBA_UNLOCK_V2|${payloadB64u}`);
  const sig = ed.sign(msg, hexToBytes(params.privateKeyHex));
  return {
    token: `HSB2U.${payloadB64u}.${toBase64Url(sig)}`,
    payload,
  };
}

export function inspectSignedToken(rawInput: string): {
  validSignature: boolean;
  kind: 'license' | 'unlock' | 'invalid';
  payload?: Record<string, any>;
  error?: string;
} {
  try {
    let token = (rawInput || '').trim();
    if (token.startsWith('{')) {
      const parsed = JSON.parse(token);
      if (parsed && typeof parsed.token === 'string') {
        token = parsed.token.trim();
      }
    }
    const parts = token.split('.');
    if (parts.length !== 3) {
      return { validSignature: false, kind: 'invalid', error: 'صيغة التوكن غير صالحة' };
    }
    const isUnlock = parts[0] === 'HSB2U';
    const isLic = parts[0] === 'HSB2';
    if (!isUnlock && !isLic) {
      return { validSignature: false, kind: 'invalid', error: 'بادئة التوكن غير مدعومة' };
    }
    const prefix = isUnlock ? 'HESBA_UNLOCK_V2|' : 'HESBA_LIC_V2|';
    const msg = new TextEncoder().encode(prefix + parts[1]);
    const sig = fromBase64Url(parts[2]);
    const pub = hexToBytes(getExpectedPublicKeyHex());
    const validSignature = ed.verify(sig, msg, pub);
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[1])));
    return {
      validSignature,
      kind: isUnlock ? 'unlock' : 'license',
      payload,
    };
  } catch (e: any) {
    return { validSignature: false, kind: 'invalid', error: e?.message || 'فشل قراءة التوكن' };
  }
}

// Optional Cloud Integration (works when opened over http://localhost:4545 via start-authority.mjs)
let fbAuth: ReturnType<typeof getAuth> | null = null;
let fbDb: ReturnType<typeof initializeFirestore> | null = null;
const googleProvider = new GoogleAuthProvider();

export function initCloudAuthority(): {
  supported: boolean;
  onUserChange: (cb: (user: User | null) => void) => void;
} {
  if (typeof window === 'undefined' || !window.location.protocol.startsWith('http')) {
    return { supported: false, onUserChange: () => {} };
  }
  try {
    const app = initializeApp(firebaseConfig);
    const dbId = (firebaseConfig as { firestoreDatabaseId?: string })
      .firestoreDatabaseId;
    fbDb = initializeFirestore(
      app,
      { ignoreUndefinedProperties: true, experimentalAutoDetectLongPolling: true },
      dbId
    );
    fbAuth = getAuth(app);
    return {
      supported: true,
      onUserChange: (cb) => {
        if (fbAuth) onAuthStateChanged(fbAuth, cb);
      },
    };
  } catch {
    return { supported: false, onUserChange: () => {} };
  }
}

export async function signInAuthorityAdmin(): Promise<User> {
  if (!fbAuth) throw new Error('التسجيل السحابي يتطلب فتح الكونسول عبر السيرفر المحلي (http://localhost:4545)');
  const res = await signInWithPopup(fbAuth, googleProvider);
  return res.user;
}

export async function signOutAuthorityAdmin(): Promise<void> {
  if (fbAuth) await signOut(fbAuth);
}

export async function publishSignedLicenseToCloud(params: {
  licenseId: string;
  deviceSerial: string;
  activityCode: string;
  signedToken: string;
  customerName: string;
  customerPhone: string;
  expiresAt: string | null;
}): Promise<void> {
  if (!fbDb || !fbAuth?.currentUser) {
    throw new Error('يرجى تسجيل الدخول بحساب المطور أولاً');
  }
  const uid = fbAuth.currentUser.uid;
  const cleanSerial = params.deviceSerial.trim().toUpperCase();

  // 1. Public-lookup non-PII activation record
  await setDoc(doc(fbDb, 'device_activations', cleanSerial), {
    deviceSerial: cleanSerial,
    signedToken: params.signedToken,
    activityCode: params.activityCode,
    revoked: false,
    updatedBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2. Admin-only CRM ledger with PII
  await setDoc(doc(fbDb, 'issued_licenses', params.licenseId), {
    licenseId: params.licenseId,
    ownerId: uid,
    deviceSerial: cleanSerial,
    activityCode: params.activityCode,
    customerName: (params.customerName || 'عميل حِسبة').slice(0, 120),
    customerPhone: (params.customerPhone || '—').slice(0, 40),
    expiresAt: params.expiresAt || 'LIFETIME',
    signedToken: params.signedToken,
    revoked: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function revokeDeviceActivationInCloud(
  deviceSerial: string,
  licenseId?: string
): Promise<void> {
  if (!fbDb || !fbAuth?.currentUser) {
    throw new Error('يرجى تسجيل الدخول بحساب المطور أولاً');
  }
  const cleanSerial = deviceSerial.trim().toUpperCase();
  await updateDoc(doc(fbDb, 'device_activations', cleanSerial), {
    revoked: true,
    updatedAt: serverTimestamp(),
  });
  if (licenseId) {
    await updateDoc(doc(fbDb, 'issued_licenses', licenseId), {
      revoked: true,
      updatedAt: serverTimestamp(),
    });
  }
}

export async function fetchCloudIssuedLicenses(): Promise<any[]> {
  if (!fbDb || !fbAuth?.currentUser) return [];
  const q = query(
    collection(fbDb, 'issued_licenses'),
    where('ownerId', '==', fbAuth.currentUser.uid),
    orderBy('createdAt', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

(window as any).HesbaAuthorityCore = {
  EXPECTED_PUBLIC_KEY_HEX,
  getExpectedPublicKeyHex,
  verifyPrivateKeyMatchesPublic,
  signLicensePayload,
  signUnlockPayload,
  inspectSignedToken,
  initCloudAuthority,
  signInAuthorityAdmin,
  signOutAuthorityAdmin,
  publishSignedLicenseToCloud,
  revokeDeviceActivationInCloud,
  fetchCloudIssuedLicenses,
};
