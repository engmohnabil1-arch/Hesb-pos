// Licence public-key + owner vault routes (status, signing-key init, core bundle,
// authority console, private-key read, licence/unlock issuance). Extracted verbatim
// from server.ts (Phase 7, step 27). The signing-key resolver itself stays wired in
// server.ts because the SPA serving also needs injectPublicKeyIntoHtml; its five
// accessors are injected here. __dirname is injected as rootDir.
import type { Express, Request, Response } from 'express';
import type { NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import * as ed from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';
import { ensurePrivateCoreTemplateBuilt, inspectCoreVaultTemplate } from '../scripts/privateCoreBuilder.ts';
import { VALID_ISSUE_ACTIVITIES, normalizeIssueActivityCode, toB64Url } from './licenseTokenHelpers.ts';
import { hasVerifiedOwnerToken, verifyOwnerFirebaseIdToken } from './ownerAuth.ts';
import type { VerifiedOwnerUser } from './ownerAuth.ts';
import { DEFAULT_HESBA_PUBLIC_KEY_HEX } from './signingKeyResolver.ts';
import type { OwnerPrivateKeyPayload, SigningKeyStatus } from './signingKeyResolver.ts';
import { AUTHORITY_CONSOLE_PATH } from './serverConfig.ts';

ed.hashes.sha512 = sha512;

export interface VaultRoutesDeps {
  rootDir: string;
  isProd: boolean;
  requireVerifiedOwner: (req: Request, res: Response, next: NextFunction) => void;
  requireBootstrapOwner?: (req: Request, res: Response, next: NextFunction) => void;
  resolveOwnerPrivateKeyPayload: () => OwnerPrivateKeyPayload | null;
  getSigningKeyStatus: () => SigningKeyStatus;
  persistLocalSigningKeyFile: (privateKeyHex: string) => { privateKeyHex: string; publicKeyHex: string; source: 'local_file' };
  localPrivateKeyPath: string;
}

export function registerVaultRoutes(app: Express, deps: VaultRoutesDeps) {
  const {
    requireVerifiedOwner,
    resolveOwnerPrivateKeyPayload,
    getSigningKeyStatus,
    persistLocalSigningKeyFile,
  } = deps;
  // SECURITY (audit F): Write/secret/signing operations require a bootstrap owner, never a
  // read-only HESBA_OWNER_EMAILS account.
  const requireBootstrapOwner = deps.requireBootstrapOwner || requireVerifiedOwner;
  const __dirname = deps.rootDir;
  const IS_PROD = deps.isProd;
  const LOCAL_PRIVATE_KEY_PATH = deps.localPrivateKeyPath;

// SECURITY (audit C-01): this used to answer anyone, unauthenticated, telling them whether the
// server holds the signing key. That is a free reconnaissance feed for an attacker probing a
// deployment. The verification key already travels inside the app bundle (pinned constant), so
// the endpoint now only serves a signed-in device and never reveals a non-pinned key.
app.get('/api/license/public-key', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const match = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
  const ownerUser = match?.[1] ? await verifyOwnerFirebaseIdToken(match[1]) : null;
  if (!ownerUser) {
    res.status(401).json({ ok: false, error: 'مطلوب تسجيل دخول لعرض حالة مفتاح التوقيع.' });
    return;
  }
  const keyStatus = getSigningKeyStatus();
  res.json({
    ok: true,
    configured: keyStatus.signingKeyConfigured,
    publicKeyHex:
      keyStatus.publicKeyHex === DEFAULT_HESBA_PUBLIC_KEY_HEX ? keyStatus.publicKeyHex : '',
  });
});

// 3. AUTHENTICATED OWNER VAULT APIs (Strict Firebase ID Token check -> the bootstrap owners only)
app.get('/api/vault/status', requireVerifiedOwner, async (req: Request, res: Response) => {
  const ownerUser = (req as Request & { ownerUser?: VerifiedOwnerUser }).ownerUser;
  const skipAutoBuild = req.query.autoBuild === '0';

  let coreBundleRebuilt = false;
  let coreBundleError: string | null = null;
  if (!skipAutoBuild && !IS_PROD) {
    try {
      const preCheck = inspectCoreVaultTemplate(__dirname);
      if (!preCheck.binExists || preCheck.isStale) {
        const built = await ensurePrivateCoreTemplateBuilt(__dirname, {
          rebuildIfStale: true,
        });
        coreBundleRebuilt = built.rebuilt;
      }
    } catch (err: unknown) {
      coreBundleError =
        err instanceof Error ? err.message : 'تعذر بناء نواة النظام في الخزنة';
    }
  }

  const inspection = inspectCoreVaultTemplate(__dirname);
  const authConsoleExists = fs.existsSync(AUTHORITY_CONSOLE_PATH);
  const authStat = authConsoleExists ? fs.statSync(AUTHORITY_CONSOLE_PATH) : null;
  const keyStatus = getSigningKeyStatus();

  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    ownerEmail: ownerUser?.email,
    geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    coreBundleReady: inspection.binExists,
    coreBundleSizeBytes: inspection.binSizeBytes,
    coreBundleUpdatedAt: inspection.coreBundleUpdatedAt,
    coreBundleHash: inspection.coreBundleHash,
    latestSourceUpdatedAt: inspection.latestSourceUpdatedAt,
    coreBundleStale: inspection.isStale,
    coreBundleRebuilt,
    coreBundleError,
    authorityConsoleReady: authConsoleExists,
    authorityConsoleSizeBytes: authStat ? authStat.size : 0,
    ...keyStatus,
  });
});


app.post('/api/vault/init-signing-key', requireBootstrapOwner, (req: Request, res: Response) => {
  if (IS_PROD) {
    res.status(404).type('text/plain').send('Not Found');
    return;
  }
  try {
    const envHex = (process.env.HESBA_LICENSE_PRIVATE_KEY_HEX || '')
      .trim()
      .toLowerCase()
      .replace(/[^0-9a-f]/g, '');
    if (envHex.length === 64 && !/^0{64}$/.test(envHex)) {
      res.status(409).json({
        ok: false,
        error:
          'مفتاح التوقيع مهيأ حالياً عبر متغير البيئة HESBA_LICENSE_PRIVATE_KEY_HEX في Settings > Secrets ولا يمكن استبداله من الملف المحلي.',
      });
      return;
    }

    const mode = String(req.body?.mode || 'generate').trim().toLowerCase();
    const overwrite = req.body?.overwrite === true;

    if (fs.existsSync(LOCAL_PRIVATE_KEY_PATH) && !overwrite) {
      const current = resolveOwnerPrivateKeyPayload();
      if (current) {
        res.status(409).json({
          ok: false,
          error:
            'يوجد مفتاح توقيع محفوظ بالفعل على الخادم. فعّل خيار «استبدال المفتاح الحالي» إذا كنت تقصد استبداله بمفتاح جديد.',
        });
        return;
      }
    }

    let privateKeyHex = '';
    if (mode === 'import') {
      let rawInput = String(req.body?.privateKeyHex || '').trim();
      if (rawInput.startsWith('{')) {
        try {
          const parsed = JSON.parse(rawInput) as { privateKeyHex?: string };
          rawInput = String(parsed.privateKeyHex || '').trim();
        } catch {
          res.status(400).json({
            ok: false,
            error: 'ملف JSON أو النص المُلصق غير صالح.',
          });
          return;
        }
      }
      const cleaned = rawInput.toLowerCase();
      if (!/^[0-9a-f]{64}$/.test(cleaned) || /^0{64}$/.test(cleaned)) {
        res.status(400).json({
          ok: false,
          error:
            'المفتاح الخاص يجب أن يتكون من 64 حرفاً سداسي عشري (Ed25519 Hex) غير صفري.',
        });
        return;
      }
      privateKeyHex = cleaned;
    } else if (mode === 'generate') {
      privateKeyHex = crypto.randomBytes(32).toString('hex');
    } else {
      res.status(400).json({ ok: false, error: 'وضع التهيئة غير مدعوم.' });
      return;
    }

    const savedKey = persistLocalSigningKeyFile(privateKeyHex);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      signingKeyConfigured: true,
      signingKeySource: savedKey.source,
      publicKeyHex: savedKey.publicKeyHex,
      matchesDefaultPublicKey: savedKey.publicKeyHex === DEFAULT_HESBA_PUBLIC_KEY_HEX,
    });
  } catch (err: unknown) {
    res.status(500).json({
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'تعذر تهيئة مفتاح التوقيع الخاص على الخادم.',
    });
  }
});

app.get('/api/vault/core-bundle', requireBootstrapOwner, async (_req: Request, res: Response) => {
  try {
    const built = await ensurePrivateCoreTemplateBuilt(__dirname, {
      rebuildIfStale: true,
    });
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Hesba-Core-Hash', built.coreBundleHash);
    res.setHeader('X-Hesba-Core-Updated-At', built.updatedAtIso);
    res.sendFile(built.binPath);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to provide protected core bundle';
    res.status(500).json({ ok: false, error: msg });
  }
});

app.get('/api/vault/authority-console', requireBootstrapOwner, (_req: Request, res: Response) => {
  if (!fs.existsSync(AUTHORITY_CONSOLE_PATH)) {
    res.status(404).json({
      ok: false,
      error: 'ملف أداة التفعيل المعزولة غير موجود داخل developer-vault/',
    });
    return;
  }
  const keyStatus = getSigningKeyStatus();
  let html = fs.readFileSync(AUTHORITY_CONSOLE_PATH, 'utf8');
  const expectedPkScript = `<script>window.__HESBA_EXPECTED_PUBLIC_KEY_HEX__=${JSON.stringify(keyStatus.publicKeyHex)};</script>`;
  if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, () => `${expectedPkScript}\n</head>`);
  } else {
    html = `${expectedPkScript}\n${html}`;
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="Hesba-Private-Authority.html"'
  );
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.send(html);
});

app.get('/api/vault/private-key', requireBootstrapOwner, (_req: Request, res: Response) => {
  if (IS_PROD) {
    res.status(404).type('text/plain').send('Not Found');
    return;
  }
  const keyPayload = resolveOwnerPrivateKeyPayload();
  if (!keyPayload) {
    res.status(404).json({
      ok: false,
      error:
        'مفتاح التوقيع الخاص غير متوفر على الخادم. اضغط زر «تهيئة وتوليد مفتاح التوقيع» من استوديو المالك أو اضبط HESBA_LICENSE_PRIVATE_KEY_HEX.',
    });
    return;
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="hesba-private-key.local.json"'
  );
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.send(
    JSON.stringify(
      {
        version: 2,
        algorithm: 'Ed25519',
        publicKeyHex: keyPayload.publicKeyHex,
        privateKeyHex: keyPayload.privateKeyHex,
        exportedAtIso: new Date().toISOString(),
      },
      null,
      2
    )
  );
});

// License-token helpers live in server/licenseTokenHelpers.ts (Phase 7 extraction).

app.post('/api/vault/issue-license', requireBootstrapOwner, (req: Request, res: Response) => {
  if (IS_PROD) {
    res.status(404).type('text/plain').send('Not Found');
    return;
  }
  try {
    // SECURITY (audit C-01): issuing a licence by minting a FRESH signing key inside the app
    // server makes the whole signature scheme decorative — the private key ends up next to the
    // code that checks it. A licence is only ever signed with the owner's pre-provisioned key.
    const keyPayload = resolveOwnerPrivateKeyPayload();
    if (!keyPayload) {
      res.status(412).json({
        ok: false,
        error:
          'مفتاح التوقيع Ed25519 الخاص غير مهيأ على الخادم. اضغط «تهيئة وتوليد مفتاح التوقيع الآن» أو شغّل: node developer-vault/issue-license.mjs keygen',
      });
      return;
    }
    const autoInitializedKey = false;
    const serial = String(req.body?.deviceSerial || '').trim().toUpperCase();
    const activityCode = normalizeIssueActivityCode(req.body?.activityCode || 'RST');
    const customerName = String(req.body?.customerName || '').trim().slice(0, 80);
    const rawDays =
      req.body?.days !== undefined ? req.body.days : req.body?.durationDays;

    if (!/^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(serial)) {
      res.status(400).json({
        ok: false,
        error: 'سيريال الجهاز يجب أن يكون بصيغة HSB-XXXX-XXXX.',
      });
      return;
    }
    if (!VALID_ISSUE_ACTIVITIES.has(activityCode)) {
      res.status(400).json({
        ok: false,
        error: `كود القطاع غير صالح: ${activityCode}`,
      });
      return;
    }

    let expiresAtIso: string | null = null;
    if (
      rawDays !== null &&
      rawDays !== undefined &&
      String(rawDays).toUpperCase() !== 'LIFETIME' &&
      Number(rawDays) > 0
    ) {
      const days = Math.min(3650, Math.max(1, Math.round(Number(rawDays))));
      const d = new Date();
      d.setDate(d.getDate() + days);
      expiresAtIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    const payload: Record<string, unknown> = {
      v: 2,
      id: `LIC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`,
      ser: serial,
      act: activityCode,
      exp: expiresAtIso,
      iat: new Date().toISOString().slice(0, 10),
    };
    if (customerName) payload.name = customerName;

    const payloadB64u = toB64Url(new TextEncoder().encode(JSON.stringify(payload)));
    const msgBytes = new TextEncoder().encode(`HESBA_LIC_V2|${payloadB64u}`);
    const sigBytes = ed.sign(msgBytes, Buffer.from(keyPayload.privateKeyHex, 'hex'));
    const token = `HSB2.${payloadB64u}.${toB64Url(sigBytes)}`;
    const hesbalicJson = JSON.stringify(
      {
        format: 'HESBA_SIGNED_LICENSE_V2',
        token,
        deviceSerial: payload.ser,
        activityCode: payload.act,
        customerName: customerName || undefined,
        expiresAt: payload.exp,
        issuedAt: payload.iat,
      },
      null,
      2
    );

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      token,
      hesbalicJson,
      payload,
      publicKeyHex: keyPayload.publicKeyHex,
      autoInitializedKey,
      matchesDefaultPublicKey: keyPayload.publicKeyHex === DEFAULT_HESBA_PUBLIC_KEY_HEX,
    });
  } catch (err: unknown) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر إصدار الترخيص الموقّع.',
    });
  }
});

app.post('/api/vault/issue-unlock', requireBootstrapOwner, (req: Request, res: Response) => {
  if (IS_PROD) {
    res.status(404).type('text/plain').send('Not Found');
    return;
  }
  try {
    const keyPayload = resolveOwnerPrivateKeyPayload();
    if (!keyPayload) {
      res.status(500).json({ ok: false, error: 'مفتاح التوقيع الخاص غير مهيأ على الخادم.' });
      return;
    }
    const serial = String(req.body?.deviceSerial || '').trim().toUpperCase();
    if (!/^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(serial)) {
      res.status(400).json({ ok: false, error: 'سيريال الجهاز يجب أن يكون بصيغة HSB-XXXX-XXXX.' });
      return;
    }
    const days = Math.max(1, Math.min(30, Number(req.body?.validDays || 7)));
    const d = new Date();
    d.setDate(d.getDate() + days);
    const exp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const payload = {
      v: 2,
      type: 'unlock',
      ser: serial,
      exp,
      nonce: Math.random().toString(36).slice(2, 8).toUpperCase(),
    };
    const payloadB64u = toB64Url(new TextEncoder().encode(JSON.stringify(payload)));
    const msgBytes = new TextEncoder().encode(`HESBA_UNLOCK_V2|${payloadB64u}`);
    const sigBytes = ed.sign(msgBytes, Buffer.from(keyPayload.privateKeyHex, 'hex'));
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      token: `HSB2U.${payloadB64u}.${toB64Url(sigBytes)}`,
      payload,
    });
  } catch (err: unknown) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر إصدار كود فك القفل المؤقت.',
    });
  }
});

}
