// Owner authentication: Firebase ID-token verification against the owner allowlist.
// Extracted verbatim from server.ts (Phase 7, step 10) — no behaviour change.
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { isBootstrapOwnerEmail, isOwnerEmail } from './ownerAllowlist.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FIREBASE_CONFIG_PATH = path.resolve(__dirname, '..', 'firebase-applet-config.json');

interface FirebaseConfigFile {
  apiKey?: string;
  projectId?: string;
}

function readFirebaseConfig(): FirebaseConfigFile {
  try {
    const raw = fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8');
    return JSON.parse(raw) as FirebaseConfigFile;
  } catch {
    return {};
  }
}

interface VerifiedOwnerUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  // SECURITY (audit F): 'bootstrap' accounts may perform writes/mutations; extra HESBA_OWNER_EMAILS
  // entries are strictly 'readonly'.
  ownerRole: 'bootstrap' | 'readonly';
}

async function verifyOwnerFirebaseIdToken(idToken: string): Promise<VerifiedOwnerUser | null> {
  const token = (idToken || '').trim();
  if (!token || token.length < 32) return null;

  const fbCfg = readFirebaseConfig();
  if (!fbCfg.apiKey) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        fbCfg.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        disabled?: boolean;
        /** Present when at least one second factor is enrolled on the account. */
        mfaInfo?: Array<{ mfaEnrollmentId?: string }>;
      }>;
    };
    const u = data.users?.[0];
    if (!u || !u.email || u.disabled === true) return null;
    if (!isOwnerEmail(u.email)) return null;
    if (u.emailVerified !== true) return null;
    // SECURITY (audit L-19): an owner account protected only by a password is one phish away
    // from full control of the vault/licence/sync endpoints. Opt-in MFA enforcement, checked
    // against the authoritative user record rather than a client claim.
    if (process.env.HESBA_REQUIRE_OWNER_MFA === '1') {
      const enrolled = Array.isArray(u.mfaInfo) && u.mfaInfo.length > 0;
      if (!enrolled) {
        console.warn('[Hesba Auth] Owner MFA required but not enrolled for', u.email);
        return null;
      }
    }

    return {
      uid: u.localId || '',
      email: u.email,
      emailVerified: true,
      ownerRole: isBootstrapOwnerEmail(u.email) ? 'bootstrap' : 'readonly',
    };
  } catch {
    return null;
  }
}

/**
 * SECURITY (audit C-04): non-owner devices (POS / kitchen screens) legitimately call a few store
 * endpoints without being the owner. They prove themselves with a long-lived store session token
 * or with any signed-in Firebase account; only privileged actions still require the owner.
 */
async function hasVerifiedOwnerToken(authorizationHeader: string): Promise<boolean> {
  const match = String(authorizationHeader || '').match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) return false;
  return Boolean(await verifyOwnerFirebaseIdToken(match[1]));
}

async function hasVerifiedBootstrapOwnerToken(authorizationHeader: string): Promise<boolean> {
  const match = String(authorizationHeader || '').match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) return false;
  const verified = await verifyOwnerFirebaseIdToken(match[1]);
  return Boolean(verified && verified.ownerRole === 'bootstrap');
}

async function requireVerifiedOwner(req: Request, res: Response, next: NextFunction) {
  const authHeader = String(req.headers.authorization || '');
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) {
    res.status(401).json({
      ok: false,
      error: 'مطلوب تصريح دخول المالك الموثق (Authorization Bearer Token مفقود).',
    });
    return;
  }

  const verifiedUser = await verifyOwnerFirebaseIdToken(match[1]);
  if (!verifiedUser) {
    res.status(403).json({
      ok: false,
      error: 'مرفوض أمنياً: الحساب غير مطابق لبريد المالك الرسمي الموثق.',
    });
    return;
  }

  (req as Request & { ownerUser?: VerifiedOwnerUser }).ownerUser = verifiedUser;
  next();
}

// SECURITY (audit F): Enforce sovereign write separation. Read-only extra accounts configured in
// HESBA_OWNER_EMAILS pass requireVerifiedOwner() on read routes, but are blocked here with 403.
function authorizeBootstrapOwnerUser(
  verifiedUser: VerifiedOwnerUser | null,
  res: Response,
): VerifiedOwnerUser | null {
  if (!verifiedUser) {
    res.status(403).json({
      ok: false,
      error: 'مرفوض أمنياً: الحساب غير مطابق لبريد المالك الرسمي الموثق.',
    });
    return null;
  }
  if (verifiedUser.ownerRole !== 'bootstrap') {
    res.status(403).json({
      ok: false,
      code: 'OWNER_READONLY_FORBIDDEN',
      error:
        'مرفوض أمنياً: هذا الحساب مخوّل للعرض فقط (HESBA_OWNER_EMAILS) — عمليات التعديل والترخيص والملفات الحساسة مقتصرة على المالك الأساسي.',
    });
    return null;
  }
  return verifiedUser;
}

async function requireBootstrapOwner(req: Request, res: Response, next: NextFunction) {
  const authHeader = String(req.headers.authorization || '');
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) {
    res.status(401).json({
      ok: false,
      error: 'مطلوب تصريح دخول المالك الأساسي الموثق (Authorization Bearer Token مفقود).',
    });
    return;
  }

  const verifiedUser = await verifyOwnerFirebaseIdToken(match[1]);
  const allowedUser = authorizeBootstrapOwnerUser(verifiedUser, res);
  if (!allowedUser) return;

  (req as Request & { ownerUser?: VerifiedOwnerUser }).ownerUser = allowedUser;
  next();
}

export {
  verifyOwnerFirebaseIdToken,
  hasVerifiedOwnerToken,
  hasVerifiedBootstrapOwnerToken,
  requireVerifiedOwner,
  requireBootstrapOwner,
  authorizeBootstrapOwnerUser,
};
export type { VerifiedOwnerUser };
