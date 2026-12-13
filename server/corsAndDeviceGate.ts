// CORS origin allowlist + device/owner gate for privileged API surfaces.
// Extracted from server.ts (Phase 7, step 20) — owner check injected.
//
// SECURITY (audit C-01): the device gate used to accept ANY 32–128 char token that merely
// matched the bridge-token SHAPE. Nothing compared it to a server secret, so a stranger could
// call /api/einvoice/* (government invoice submission with the operator's credentials) and
// /api/menu/parse-images (paid Gemini quota) without authenticating at all.
// The gate now requires either (a) a token this server actually issued — the per-boot hardware
// token injected into the served app, or an operator-configured HESBA_BRIDGE_TOKEN — or
// (b) a verified owner Firebase session. With no secret configured it fails closed.
import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

const MIN_SECRET_LENGTH = 32;
const MAX_SECRET_LENGTH = 128;

export const isAllowedAppCorsOrigin = (origin: string | undefined, req: Request): boolean => {
  if (!origin) return true;
  if (origin === 'null') return false;
  // SECURITY (audit M-05): x-forwarded-host is attacker-controlled on a direct connection.
  // The Host header (validated by the client's DNS/TLS path) is authoritative; the forwarded
  // value is only a fallback when no Host header was sent at all.
  const reqHost = String(req.get('host') || req.get('x-forwarded-host') || '').trim().toLowerCase();
  const normalizedOrigin = origin.trim();
  if (reqHost) {
    if (normalizedOrigin.toLowerCase() === `https://${reqHost}` || normalizedOrigin.toLowerCase() === `http://${reqHost}`) {
      return true;
    }
  }
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/i.test(normalizedOrigin)) {
    return true;
  }
  if (normalizedOrigin === 'capacitor://localhost') {
    return true;
  }
  // SECURITY (audit ANDROID-PHASE3): the Android tablet app is served from https://localhost by
  // Capacitor, while its API calls target the shop PC over the LAN. Allow that exact app origin
  // (and the http variant some WebView builds send) so the tablet can use the shop server at all.
  // Authorization is unchanged: every privileged route still needs its session/owner token, and
  // hardware routes additionally require a private source address plus the per-boot token.
  if (/^https?:\/\/localhost$/i.test(normalizedOrigin)) {
    return true;
  }
  if (/^https:\/\/ais-(?:dev|pre)-[a-z0-9-]+\.europe-west3\.run\.app$/i.test(normalizedOrigin)) {
    return true;
  }
  const extraOrigins = String(process.env.HESBA_ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return extraOrigins.includes(normalizedOrigin);
};

export function createRequireDeviceOrOwner(
  hasVerifiedOwnerToken: (authorizationHeader: string) => Promise<boolean>,
  acceptedSecrets: readonly string[] = [],
  hasVerifiedStoreSession?: (req: Request) => boolean | Promise<boolean>,
) {
  const secrets: Buffer[] = acceptedSecrets
    .map((value) => String(value || '').trim())
    .filter((value) => value.length >= MIN_SECRET_LENGTH && value.length <= MAX_SECRET_LENGTH)
    .map((value) => Buffer.from(value, 'utf8'));

  const matchesIssuedSecret = (candidate: string): boolean => {
    if (!candidate) return false;
    const received = Buffer.from(candidate, 'utf8');
    if (received.length < MIN_SECRET_LENGTH || received.length > MAX_SECRET_LENGTH) return false;
    // Every candidate is compared against every secret (no early exit) so the timing does not
    // reveal which secret matched.
    let matched = false;
    for (const secret of secrets) {
      if (secret.length === received.length && crypto.timingSafeEqual(secret, received)) {
        matched = true;
      }
    }
    return matched;
  };

  return async (req: Request, res: Response, next: NextFunction) => {
    const hardwareToken = String(req.get('x-hesba-hw-token') || '').trim();
    const bridgeToken = String(req.get('x-hesba-bridge-token') || '').trim();
    if (matchesIssuedSecret(hardwareToken) || matchesIssuedSecret(bridgeToken)) {
      next();
      return;
    }
    const authHeader = String(req.headers.authorization || '');
    if (await hasVerifiedOwnerToken(authHeader)) {
      next();
      return;
    }
    // SECURITY (audit E-01): allow authenticated non-KDS store sessions (paired device token)
    // to access cloud APIs (/api/einvoice/*, /api/menu/parse-images) without exposing a public
    // HTML token.
    if (hasVerifiedStoreSession && (await hasVerifiedStoreSession(req))) {
      next();
      return;
    }
    res.status(401).json({
      ok: false,
      code: 'DEVICE_TOKEN_REQUIRED',
      error: 'هذا المسار مخصص للجهاز المصرح به فقط — يلزم تسجيل دخول المالك أو ربط الجهاز بالمتجر.',
    });
  };
}
