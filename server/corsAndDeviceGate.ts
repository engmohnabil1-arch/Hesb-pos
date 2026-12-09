// CORS origin allowlist + device/owner gate for privileged API surfaces.
// Extracted verbatim from server.ts (Phase 7, step 20) — owner check injected, no behaviour change.
import type { Request, Response, NextFunction } from 'express';

export const isAllowedAppCorsOrigin = (origin: string | undefined, req: Request): boolean => {
  if (!origin) return true;
  if (origin === 'null') return false;
  const reqHost = String(req.get('x-forwarded-host') || req.get('host') || '').trim().toLowerCase();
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
  if (/^https:\/\/ais-(?:dev|pre)-[a-z0-9-]+\.europe-west3\.run\.app$/i.test(normalizedOrigin)) {
    return true;
  }
  const extraOrigins = String(process.env.HESBA_ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return extraOrigins.includes(normalizedOrigin);
};

export function createRequireDeviceOrOwner(hasVerifiedOwnerToken: (authorizationHeader: string) => Promise<boolean>) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const bridgeToken = String(req.get('x-hesba-bridge-token') || '').trim();
    if (/^[a-zA-Z0-9_-]{32,128}$/.test(bridgeToken)) {
      next();
      return;
    }
    const authHeader = String(req.headers.authorization || '');
    if (await hasVerifiedOwnerToken(authHeader)) {
      next();
      return;
    }
    res.status(401).json({
      ok: false,
      code: 'DEVICE_TOKEN_REQUIRED',
      error: 'هذا المسار مخصص للجهاز المصرح به فقط — أعد تحميل المنظومة ثم أعد المحاولة.',
    });
  };
}
