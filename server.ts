import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import * as ed from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  ensurePrivateCoreTemplateBuilt,
  inspectCoreVaultTemplate,
  resolveActiveLicensePublicKeyHex,
} from './scripts/privateCoreBuilder.ts';
import { mergeStockLedgerRecords } from './src/shared/stockLedgerMerge.ts';
import {
  apiErrorHandler,
  createSlidingWindowRateLimiter,
  jsonBodyLimitForPath,
  requestIp,
} from './server/httpGuards.ts';
import { WhatsappQueueStore, normalizeE164, isValidE164, whatsappProviderConfigured } from './server/whatsappQueue.ts';
import {
  VALID_ISSUE_ACTIVITIES,
  normalizeIssueActivityCode,
  toB64Url,
} from './server/licenseTokenHelpers.ts';
import {
  getRoomFilePath,
  getRoomKey,
  hashSyncPin,
  sanitizeRoomCode,
  sanitizeSectorKey,
  sha256Hex,
  verifySessionToken,
  verifySyncPin,
} from './server/storeSyncRooms.ts';
import { isOwnerEmail } from './server/ownerAllowlist.ts';
import { rateLimitMenuParse as rateLimitMenuParseMw, rateLimitAgentMailSend as rateLimitAgentMailSendMw } from './server/ipRateLimiters.ts';
import { QrOrderRateLimiter } from './server/qrOrderLimiter.ts';
import { PORT, HOST, IS_PROD, HESBA_SYNC_DIR, AUTHORITY_CONSOLE_PATH } from './server/serverConfig.ts';
import { isAllowedAppCorsOrigin, createRequireDeviceOrOwner } from './server/corsAndDeviceGate.ts';
import { handleMenuImagesParse } from './server/menuImagesParse.ts';
import { registerEinvoiceRoutes } from './server/einvoiceRoutes.ts';
import { registerWhatsappRoutes } from './server/whatsappRoutes.ts';
import { registerAgentMailRoutes } from './server/agentMailRoutes.ts';
import { registerHardwareRoutes } from './server/hardwareRoutes.ts';
import { registerStoreSyncRoutes } from './server/storeSyncRoutes.ts';
import { verifyOwnerFirebaseIdToken, hasVerifiedOwnerToken, requireVerifiedOwner } from './server/ownerAuth.ts';
import type { VerifiedOwnerUser } from './server/ownerAuth.ts';
import { SigningKeyResolver, DEFAULT_HESBA_PUBLIC_KEY_HEX } from './server/signingKeyResolver.ts';
import { signLicenseTokenWithOwnerKey as signLicenseToken } from './server/licenseSigner.ts';
import {
  StoreSyncRoomStore,
  mergeByIdArray,
  parseRecordRecencyMs,
  reconcileProductStock,
} from './server/storeSyncRoomStore.ts';
import type { StoredSyncRoom, SyncRoomMutation } from './server/storeSyncRoomStore.ts';
import { isPrivateRfc1918Ipv4, validateHardwareLanTarget } from './server/hardwareLanTarget.ts';
import { SAAS_PLANS } from './server/saasPlans.ts';
import type { SaasDeviceRecord, SaasOrderRecord, SaasPlanDef, SaasPortalStore } from './server/saasPlans.ts';
import {
  AGENT_MAIL_WEBHOOK_PATH,
  createAgentMailWebhookRouter,
  ensureAgentMailInbox,
  isAgentMailConfigured,
  isAgentMailWebhookConfigured,
  sendAgentMail,
} from './agentMail.ts';

ed.hashes.sha512 = sha512;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Server bootstrap config (flags/port/host/sync dir) lives in server/serverConfig.ts (Phase 7 extraction).
// Owner auth (Firebase verify + requireVerifiedOwner) lives in server/ownerAuth.ts (Phase 7 extraction).

// Private core template building and source-freshness inspection live in ./scripts/privateCoreBuilder.ts

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // API versioning (Phase 3): /api/v1/* is a parallel alias of /api/*. Rewriting the URL before
  // body parsing and routing means the same handlers, limits and auth guards serve both prefixes,
  // so existing unversioned clients keep working unchanged while new clients can pin to v1.
  app.use((req: Request, res: Response, next: NextFunction) => {
    const currentPath = String(req.path || '');
    if (currentPath === '/api/v1' || currentPath.startsWith('/api/v1/')) {
      const stripped = '/api' + (currentPath.slice('/api/v1'.length) || '');
      const queryIndex = String(req.originalUrl || req.url || '').indexOf('?');
      const query = queryIndex >= 0 ? String(req.originalUrl || req.url).slice(queryIndex) : '';
      req.url = stripped + query;
      res.setHeader('X-Hesba-Api-Version', 'v1');
    }
    next();
  });
  const LOCAL_HARDWARE_TOKEN = crypto.randomBytes(24).toString('hex');

  // AgentMail signs every delivery, so the webhook must see the raw request body:
  // mount it before express.json() replaces req.body with a parsed object.
  app.use(AGENT_MAIL_WEBHOOK_PATH, createAgentMailWebhookRouter());
  const jsonBodyLimits = {
    default: express.json({ limit: jsonBodyLimitForPath(undefined) }),
    large: express.json({ limit: jsonBodyLimitForPath('/api/menu/parse-images') }),
  };
  app.use((req: Request, res: Response, next: NextFunction) =>
    jsonBodyLimitForPath(req.path) === jsonBodyLimitForPath('/api/menu/parse-images')
      ? jsonBodyLimits.large(req, res, next)
      : jsonBodyLimits.default(req, res, next)
  );

  // 1. STRICT SECURITY BLOCKLIST — never allow static access to private directories or legacy installers
  app.use((req: Request, res: Response, next: NextFunction) => {
    const reqPath = (req.path || '').toLowerCase();

    // Allow Vite dev middleware to transform firebase-applet-config.json when imported by ES modules (?import)
    // while strictly blocking raw file downloads and all production requests.
    const isViteDevConfigModuleImport =
      !IS_PROD &&
      reqPath === '/firebase-applet-config.json' &&
      ('import' in req.query || String(req.headers.accept || '').includes('javascript'));

    const blockedPrefixes = [
      '/private-vault',
      '/developer-vault',
      '/electron',
      '/scripts',
      '/tools',
      '/bench',
      '/assets/hesba-core-tpl.bin',
      '/hesba-core-tpl.bin',
      '/.git',
      '/.env',
      '/.hesba-store-sync',
    ];

    if (!isViteDevConfigModuleImport && reqPath === '/firebase-applet-config.json') {
      res.status(404).type('text/plain').send('Not Found');
      return;
    }

    if (
      IS_PROD &&
      (reqPath === '/owner-drive-sync' ||
        reqPath === '/owner-drive-sync.html' ||
        reqPath === '/preview-erp' ||
        reqPath === '/erp-core.html' ||
        reqPath === '/owner-vault' ||
        reqPath.startsWith('/src/drive-sync') ||
        reqPath.startsWith('/api/vault'))
    ) {
      res.status(404).type('text/plain').send('Not Found');
      return;
    }

    if (
      blockedPrefixes.some((p) => reqPath === p || reqPath.startsWith(`${p}/`)) ||
      reqPath.endsWith('.bin') ||
      reqPath.endsWith('.hesbalic')
    ) {
      res.status(404).type('text/plain').send('Not Found');
      return;
    }
    next();
  });


  // LAN-target validation lives in server/hardwareLanTarget.ts (Phase 7 extraction).

  // SECURITY (audit 2.5): `/api/einvoice/*` forwarded invoices to ZATCA/ETA with arbitrary
  // credentials and `/api/menu/parse-images` burned Gemini quota — both were open to anyone on
  // the internet. They now require the same per-device bridge token the client already sends
  // (X-Hesba-Bridge-Token, minted in directPrinter.ts), falling back to the signed-in owner
  // for headless callers.

  app.use('/api/einvoice', (req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/health') {
      next();
      return;
    }
    void requireDeviceOrOwner(req, res, next);
  });

  // Hardware LAN routes (print/biometric/gate + token guard) live in server/hardwareRoutes.ts (Phase 7 extraction).
  registerHardwareRoutes(app, { hardwareToken: LOCAL_HARDWARE_TOKEN, isAllowedAppCorsOrigin });


  // Signing-key resolution lives in server/signingKeyResolver.ts (Phase 7 extraction).
  const signingKeyResolver = new SigningKeyResolver(__dirname, LOCAL_HARDWARE_TOKEN);
  const resolveOwnerPrivateKeyPayload = () => signingKeyResolver.resolveOwnerPrivateKeyPayload();
  const getSigningKeyStatus = () => signingKeyResolver.getSigningKeyStatus();
  const injectPublicKeyIntoHtml = (html: string) => signingKeyResolver.injectPublicKeyIntoHtml(html);
  const persistLocalSigningKeyFile = (privateKeyHex: string) =>
    signingKeyResolver.persistLocalSigningKeyFile(privateKeyHex);
  const LOCAL_PRIVATE_KEY_PATH = signingKeyResolver.localPrivateKeyPath;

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


  app.post('/api/vault/init-signing-key', requireVerifiedOwner, (req: Request, res: Response) => {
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

  app.get('/api/vault/core-bundle', requireVerifiedOwner, async (_req: Request, res: Response) => {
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

  app.get('/api/vault/authority-console', requireVerifiedOwner, (_req: Request, res: Response) => {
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

  app.get('/api/vault/private-key', requireVerifiedOwner, (_req: Request, res: Response) => {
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

  app.post('/api/vault/issue-license', requireVerifiedOwner, (req: Request, res: Response) => {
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

  app.post('/api/vault/issue-unlock', requireVerifiedOwner, (req: Request, res: Response) => {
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

  // Menu vision parsing lives in server/menuImagesParse.ts (Phase 7 extraction).



  const requireDeviceOrOwner = createRequireDeviceOrOwner(hasVerifiedOwnerToken);
  const rateLimitMenuParse = rateLimitMenuParseMw;
  const rateLimitAgentMailSend = rateLimitAgentMailSendMw;
  app.use('/api/menu', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.get('origin');
    const secFetchSite = String(req.get('sec-fetch-site') || '').toLowerCase();
    res.setHeader('Vary', 'Origin');
    if (origin && isAllowedAppCorsOrigin(origin, req)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Max-Age', '86400');
    } else if (origin || secFetchSite === 'cross-site') {
      res.status(403).json({ ok: false, error: 'Cross-origin access denied' });
      return;
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/menu/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    });
  });

  app.post('/api/menu/parse-images', requireDeviceOrOwner, rateLimitMenuParse, handleMenuImagesParse);
  app.post('/api/vault/parse-menu', requireVerifiedOwner, rateLimitMenuParse, handleMenuImagesParse);

  // =========================================================================
  // 3.5 WHATSAPP OUTBOUND QUEUE (phase 5) — owner-gated, provider-optional
  registerWhatsappRoutes(app, { syncDir: HESBA_SYNC_DIR, requireVerifiedOwner });
  registerAgentMailRoutes(app, { requireVerifiedOwner, rateLimitAgentMailSend });

  // =========================================================================
  // 3.5 ONLINE WEB APP STORE SYNC (Cashier <-> Admin <-> KDS without Google Email)
  // =========================================================================
  // Room persistence + merge lives in server/storeSyncRoomStore.ts (Phase 7 extraction).
  const roomStore = new StoreSyncRoomStore(HESBA_SYNC_DIR);
  const readSyncRoom = (storeCode: string, sectorKey: string) =>
    roomStore.readSyncRoom(storeCode, sectorKey);
  const writeSyncRoomAtomic = (room: StoredSyncRoom) => roomStore.writeSyncRoomAtomic(room);
  const mutateSyncRoom = <T,>(storeCode: string, sectorKey: string, mutator: (current: StoredSyncRoom | null) => SyncRoomMutation<T>) =>
    roomStore.mutateSyncRoom(storeCode, sectorKey, mutator);
  const formatConnectedDevicesList = (room: StoredSyncRoom) => roomStore.formatConnectedDevicesList(room);
  const sseRoomSubscribers = new Map<string, Set<Response>>();


  // Store-sync routes (pair/state/push/SSE/public-menu/QR) live in server/storeSyncRoutes.ts (Phase 7 extraction).
  registerStoreSyncRoutes(app, {
    readSyncRoom,
    writeSyncRoomAtomic,
    mutateSyncRoom,
    formatConnectedDevicesList,
    sseRoomSubscribers,
    requireVerifiedOwner,
    syncDir: HESBA_SYNC_DIR,
  });
  registerEinvoiceRoutes(app);


  // =========================================================================
  // 3D. AUTOMATED SAAS SUBSCRIPTION PORTAL, CHECKOUT, PAYMOB WEBHOOK & DEVICE LIFECYCLE
  // =========================================================================
  // SaaS plans + record types live in server/saasPlans.ts (Phase 7 extraction).

  const SAAS_STORE_PATH = path.join(HESBA_SYNC_DIR, '_saas_portal.json');
  const readSaasStore = (): SaasPortalStore => {
    try {
      if (fs.existsSync(SAAS_STORE_PATH)) {
        const parsed = JSON.parse(fs.readFileSync(SAAS_STORE_PATH, 'utf8')) as SaasPortalStore;
        return {
          orders: Array.isArray(parsed?.orders) ? parsed.orders : [],
          devices: parsed?.devices && typeof parsed.devices === 'object' ? parsed.devices : {},
        };
      }
    } catch {}
    return { orders: [], devices: {} };
  };

  const writeSaasStoreAtomic = (store: SaasPortalStore): void => {
    fs.mkdirSync(HESBA_SYNC_DIR, { recursive: true });
    const tmp = `${SAAS_STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmp, SAAS_STORE_PATH);
  };

  // Licence signing lives in server/licenseSigner.ts (Phase 7 extraction).
  const signLicenseTokenWithOwnerKey = (params: {
    serial: string;
    activityCode: string;
    customerName?: string;
    days: number | null;
  }) => signLicenseToken(resolveOwnerPrivateKeyPayload(), params);

  app.get('/api/saas/plans', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      plans: SAAS_PLANS,
      gateways: {
        paymobConfigured: Boolean(process.env.PAYMOB_API_KEY && process.env.PAYMOB_INTEGRATION_ID),
        fawryConfigured: Boolean(process.env.FAWRY_MERCHANT_CODE && process.env.FAWRY_SECURITY_KEY),
        instapayWalletNumber: '01151586158',
        vodafoneCashNumber: '01018657101',
      },
    });
  });

  const rateLimitSaasCheckout = createSlidingWindowRateLimiter({
    windowMs: 60 * 60 * 1000,
    maxRequests: 20,
    keyForRequest: (req) => {
      const serial = String(req.body?.deviceSerial || '').trim().toUpperCase();
      return serial ? requestIp(req) + '::' + serial : requestIp(req);
    },
    errorMessage: 'تم تجاوز الحد المسموح لطلبات الاشتراك مؤقتاً. انتظر وحاول مجدداً.',
  });

  app.post('/api/saas/checkout', rateLimitSaasCheckout, async (req: Request, res: Response) => {
    try {
      const serial = String(req.body?.deviceSerial || '').trim().toUpperCase();
      const activityCode = normalizeIssueActivityCode(req.body?.activityCode || 'RST');
      const customerName = String(req.body?.customerName || 'عميل حِسبة').trim().slice(0, 80);
      const phone = String(req.body?.phone || '').trim().slice(0, 24);
      const planId = String(req.body?.planId || 'annual_365') as SaasPlanDef['id'];
      const gateway = String(req.body?.gateway || 'instapay') as SaasOrderRecord['gateway'];

      if (!/^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(serial)) {
        res.status(400).json({ ok: false, error: 'سيريال الجهاز يجب أن يكون بصيغة HSB-XXXX-XXXX.' });
        return;
      }
      const plan = SAAS_PLANS.find((p) => p.id === planId);
      if (!plan) {
        res.status(400).json({ ok: false, error: 'باقة الاشتراك المختارة غير صالحة.' });
        return;
      }

      const orderId = `SAAS-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const claimToken = crypto.randomBytes(24).toString('hex');
      const claimTokenHash = sha256Hex(claimToken);
      const record: SaasOrderRecord = {
        id: orderId,
        deviceSerial: serial,
        activityCode,
        customerName,
        phone,
        planId: plan.id,
        planLabel: plan.labelAr,
        amountEgp: plan.priceEgp,
        gateway,
        status: 'pending_payment',
        claimTokenHash,
        createdAtIso: new Date().toISOString(),
      };

      let paymentUrl: string | undefined;
      let fawryReference: string | undefined;

      if (gateway === 'paymob') {
        const apiKey = (process.env.PAYMOB_API_KEY || '').trim();
        const integrationId = Number(process.env.PAYMOB_INTEGRATION_ID || 0);
        const iframeId = (process.env.PAYMOB_IFRAME_ID || '').trim();
        if (!apiKey || !integrationId) {
          res.status(412).json({
            ok: false,
            error:
              'بوابة Paymob غير مفعلة بمفاتيح الإنتاج (PAYMOB_API_KEY / PAYMOB_INTEGRATION_ID) — اختر الدفع عبر InstaPay أو فودافون كاش.',
          });
          return;
        }
        const authRes = await fetch('https://accept.paymob.com/api/auth/tokens', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ api_key: apiKey }),
        });
        const authData = (await authRes.json()) as { token?: string };
        if (!authData.token) {
          res.status(502).json({ ok: false, error: 'تعذر مصادقة Paymob API.' });
          return;
        }
        const ordRes = await fetch('https://accept.paymob.com/api/ecommerce/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            auth_token: authData.token,
            delivery_needed: false,
            amount_cents: plan.priceEgp * 100,
            currency: 'EGP',
            merchant_order_id: orderId,
            items: [
              {
                name: `Hesba POS - ${plan.labelAr} (${serial})`,
                amount_cents: plan.priceEgp * 100,
                quantity: 1,
              },
            ],
          }),
        });
        const ordData = (await ordRes.json()) as { id?: number };
        record.externalTransactionId = String(ordData.id || '');
        const keyRes = await fetch('https://accept.paymob.com/api/acceptance/payment_keys', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            auth_token: authData.token,
            amount_cents: plan.priceEgp * 100,
            expiration: 3600,
            order_id: ordData.id,
            currency: 'EGP',
            integration_id: integrationId,
            billing_data: {
              apartment: 'NA',
              email: 'billing@hesba-pos.app',
              floor: 'NA',
              first_name: customerName,
              street: 'NA',
              building: 'NA',
              phone_number: phone || '+201000000000',
              shipping_method: 'NA',
              postal_code: 'NA',
              city: 'Cairo',
              country: 'EG',
              last_name: serial,
              state: 'Cairo',
            },
          }),
        });
        const keyData = (await keyRes.json()) as { token?: string };
        if (keyData.token && iframeId) {
          paymentUrl = `https://accept.paymob.com/api/acceptance/iframes/${iframeId}?payment_token=${keyData.token}`;
        }
      } else if (gateway === 'fawry') {
        const merchantCode = (process.env.FAWRY_MERCHANT_CODE || '').trim();
        const securityKey = (process.env.FAWRY_SECURITY_KEY || '').trim();
        if (!merchantCode || !securityKey) {
          res.status(412).json({
            ok: false,
            error:
              'بوابة فوري غير مهيأة بمفاتيح التاجر (FAWRY_MERCHANT_CODE / FAWRY_SECURITY_KEY) — استخدم InstaPay أو فودافون كاش.',
          });
          return;
        }
        const amountStr = plan.priceEgp.toFixed(2);
        const rawSig = `${merchantCode}${orderId}${serial}${amountStr}${securityKey}`;
        const signature = crypto.createHash('sha256').update(rawSig).digest('hex');
        const fawryHost =
          (process.env.FAWRY_ENV || 'staging') === 'production'
            ? 'https://www.atfawry.com'
            : 'https://atfawry.fawrystaging.com';
        const fResp = await fetch(`${fawryHost}/ECommerceWeb/Fawry/payments/charge`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            merchantCode,
            merchantRefNum: orderId,
            customerProfileId: serial,
            customerMobile: phone || '01000000000',
            customerName,
            paymentMethod: 'PAYATFAWRY',
            amount: amountStr,
            currencyCode: 'EGP',
            chargeItems: [
              { itemId: plan.id, description: `${plan.labelAr} (${serial})`, price: amountStr, quantity: 1 },
            ],
            signature,
          }),
        });
        const fData = (await fResp.json().catch(() => ({}))) as { referenceNumber?: string; statusDescription?: string };
        if (!fResp.ok || !fData.referenceNumber) {
          res.status(502).json({
            ok: false,
            error: fData.statusDescription || 'تعذر إنشاء كود دفع فوري.',
          });
          return;
        }
        fawryReference = fData.referenceNumber;
        record.externalTransactionId = fawryReference;
      }

      const store = readSaasStore();
      store.orders = [record, ...store.orders].slice(0, 500);
      writeSaasStoreAtomic(store);

      const { claimTokenHash: _omittedClaimHash, ...publicOrder } = record;
      res.json({
        ok: true,
        order: publicOrder,
        claimToken,
        paymentUrl,
        fawryReference,
      });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'تعذر إنشاء طلب الاشتراك.',
      });
    }
  });

  // Unauthenticated by design (the payer only holds the order id), so it must never be able to
  // flip an arbitrary order's state: an order can only move pending_payment -> awaiting_
  // verification, only once per transfer reference, and only inside a short window.
  const TRANSFER_PROOF_WINDOW_MS = 72 * 60 * 60 * 1000;
  const TRANSFER_PROOF_MAX_ATTEMPTS = 5;

  app.post('/api/saas/submit-transfer-proof', (req: Request, res: Response) => {
    const orderId = String(req.body?.orderId || '').trim();
    const transferReference = String(req.body?.transferReference || '').trim().slice(0, 80);
    if (!orderId || transferReference.length < 4) {
      res.status(400).json({
        ok: false,
        error: 'يرجى إدخال رقم العملية / مرجع التحويل بشكل صحيح (4 أحرف على الأقل).',
      });
      return;
    }
    const store = readSaasStore();
    const idx = store.orders.findIndex((o) => o.id === orderId);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: 'طلب الاشتراك غير موجود.' });
      return;
    }
    const existingOrder = store.orders[idx];
    if (existingOrder.status === 'paid' || existingOrder.status === 'failed') {
      res.status(409).json({
        ok: false,
        error: 'تم اعتماد حالة هذا الطلب بالفعل ولا يمكن تعديله.',
      });
      return;
    }
    if (existingOrder.status === 'awaiting_verification') {
      // Idempotent replay of the same reference is fine; a different one is rejected.
      if (existingOrder.transferReference === transferReference) {
        res.json({ ok: true, order: existingOrder });
        return;
      }
      res.status(409).json({
        ok: false,
        error: 'تم إرسال إثبات تحويل لهذا الطلب بالفعل وهو الآن في مراجعة الإدارة.',
      });
      return;
    }
    const createdAtMs = Date.parse(existingOrder.createdAtIso);
    if (Number.isFinite(createdAtMs) && Date.now() - createdAtMs > TRANSFER_PROOF_WINDOW_MS) {
      res.status(410).json({
        ok: false,
        error: 'انتهت مهلة إرسال إثبات التحويل لهذا الطلب. يرجى إنشاء طلب جديد.',
      });
      return;
    }
    const attempts = Number(existingOrder.transferProofAttempts || 0);
    if (attempts >= TRANSFER_PROOF_MAX_ATTEMPTS) {
      res.status(429).json({
        ok: false,
        error: 'تم تجاوز عدد محاولات إرسال إثبات التحويل المسموح بها لهذا الطلب.',
      });
      return;
    }
    const updatedOrder: SaasOrderRecord = {
      ...existingOrder,
      transferReference,
      status: 'awaiting_verification',
      transferProofSubmittedAtIso: new Date().toISOString(),
      transferProofAttempts: attempts + 1,
    };
    store.orders[idx] = updatedOrder;
    writeSaasStoreAtomic(store);
    const { claimTokenHash: _omittedClaimHash, ...publicOrder } = updatedOrder;
    res.json({ ok: true, order: publicOrder });
  });

  app.post('/api/saas/webhook/paymob', (req: Request, res: Response) => {
    const hmacSecret = (process.env.PAYMOB_HMAC_SECRET || '').trim();
    if (!hmacSecret) {
      res.status(503).json({ ok: false, error: 'PAYMOB_HMAC_SECRET not configured' });
      return;
    }
    const receivedHmac = String(req.query.hmac || req.headers['x-paymob-hmac'] || '').toLowerCase();
    const obj = (req.body?.obj || req.body || {}) as Record<string, unknown>;
    const orderObj = (obj.order && typeof obj.order === 'object' ? obj.order : {}) as Record<string, unknown>;
    const srcObj = (obj.source_data && typeof obj.source_data === 'object' ? obj.source_data : {}) as Record<string, unknown>;

    const concatStr = [
      obj.amount_cents,
      obj.created_at,
      obj.currency,
      obj.error_occured,
      obj.has_parent_transaction,
      obj.id,
      obj.integration_id,
      obj.is_3d_secure,
      obj.is_auth,
      obj.is_capture,
      obj.is_refunded,
      obj.is_standalone_payment,
      obj.is_voided,
      orderObj.id,
      obj.owner,
      obj.pending,
      srcObj.pan,
      srcObj.sub_type,
      srcObj.type,
      obj.success,
    ]
      .map((v) => String(v ?? ''))
      .join('');

    const expectedHmac = crypto
      .createHmac('sha512', hmacSecret)
      .update(concatStr)
      .digest('hex')
      .toLowerCase();

    if (
      receivedHmac.length !== expectedHmac.length ||
      !crypto.timingSafeEqual(Buffer.from(receivedHmac, 'utf8'), Buffer.from(expectedHmac, 'utf8'))
    ) {
      res.status(403).json({ ok: false, error: 'Invalid Paymob HMAC signature' });
      return;
    }

    const merchantOrderId = String(orderObj.merchant_order_id || '');
    const store = readSaasStore();
    const idx = store.orders.findIndex((o) => o.id === merchantOrderId);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: 'SaaS order not found' });
      return;
    }

    const order = store.orders[idx];

    // SECURITY (audit 2.9): the gateway retries webhooks, so the same event could land many
    // times. Every replay used to re-sign a fresh token (restarting the subscription window)
    // and append the claim hash again. Processing is now keyed on the gateway transaction id,
    // a paid order can never be downgraded to failed, and a repeated success is a no-op.
    const webhookTxnId = String(obj.id || orderObj.id || '').trim();
    const alreadyPaid = order.status === 'paid' && Boolean(order.signedToken);
    if (alreadyPaid || (webhookTxnId && order.externalTransactionId === webhookTxnId && order.status !== 'failed')) {
      res.json({ ok: true, idempotent: true });
      return;
    }

    if (obj.success === true) {
      const plan = SAAS_PLANS.find((p) => p.id === order.planId) || SAAS_PLANS[2];
      const signed = signLicenseTokenWithOwnerKey({
        serial: order.deviceSerial,
        activityCode: order.activityCode,
        customerName: order.customerName,
        days: plan.days,
      });
      if (signed.ok && signed.token) {
        const existingDev = store.devices[order.deviceSerial];
        const priorHashes = existingDev?.claimTokenHashes || [];
        const nextClaimHashes = [
          ...priorHashes,
          ...(order.claimTokenHash && !priorHashes.includes(order.claimTokenHash)
            ? [order.claimTokenHash]
            : []),
        ].slice(-10);
        order.status = 'paid';
        order.paidAtIso = new Date().toISOString();
        if (webhookTxnId) order.externalTransactionId = webhookTxnId;
        order.signedToken = signed.token;
        store.devices[order.deviceSerial] = {
          deviceSerial: order.deviceSerial,
          activityCode: order.activityCode,
          customerName: order.customerName,
          planId: plan.id,
          planLabel: plan.labelAr,
          status: 'active',
          revoked: false,
          expiresAtIso: signed.expiresAtIso ?? null,
          signedToken: signed.token,
          claimTokenHashes: nextClaimHashes,
          updatedAtIso: new Date().toISOString(),
        };
        writeSaasStoreAtomic(store);
      }
    } else if (order.status !== 'paid') {
      // A late `failed` event must never wipe a licence that was already issued.
      order.status = 'failed';
      if (webhookTxnId) order.externalTransactionId = webhookTxnId;
      writeSaasStoreAtomic(store);
    }
    res.json({ ok: true });
  });

  app.get('/api/saas/device-status', async (req: Request, res: Response) => {
    const serial = String(req.query.deviceSerial || '').trim().toUpperCase();
    if (!/^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(serial)) {
      res.status(400).json({ ok: false, error: 'Invalid deviceSerial' });
      return;
    }
    const store = readSaasStore();
    const dev = store.devices[serial];
    const recentOrder = store.orders.find((o) => o.deviceSerial === serial);

    const claimToken = String(req.get('x-hesba-claim-token') || '').trim();
    let authorizedForSignedToken = false;
    if (claimToken) {
      const providedHashBuf = Buffer.from(sha256Hex(claimToken), 'hex');
      // SECURITY (audit 2.5): hashes only, and only the PROOF of possession of the token is
      // sufficient — the customer keeps the token in localStorage after checkout. Everything the
      // caller may see is derived from `authorizedForSignedToken` below, so an anonymous caller
      // can no longer distinguish an issued licence from an unlicensed device.
      const allowedHashes = [
        ...(dev?.claimTokenHashes || []),
        ...(recentOrder?.claimTokenHash ? [recentOrder.claimTokenHash] : []),
      ];
      authorizedForSignedToken = allowedHashes.some((h) => {
        try {
          const b = Buffer.from(h, 'hex');
          return b.length === providedHashBuf.length && crypto.timingSafeEqual(providedHashBuf, b);
        } catch {
          return false;
        }
      });
    }
    if (!authorizedForSignedToken) {
      const authHeader = String(req.headers.authorization || '');
      const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
      if (bearerMatch?.[1]) {
        const verifiedOwner = await verifyOwnerFirebaseIdToken(bearerMatch[1]);
        if (verifiedOwner) {
          authorizedForSignedToken = true;
        }
      }
    }

    res.setHeader('Cache-Control', 'no-store');
    if (!authorizedForSignedToken) {
      // Uniform answer: revealing `found`/`revoked`/`planLabel` to anyone who guessed a serial
      // turned this endpoint into a licence-enumeration oracle. Only the authenticated device
      // (or the signed-in owner) gets the detailed record.
      res.json({ ok: true, found: false, authenticated: false });
      return;
    }
    if (!dev) {
      res.json({
        ok: true,
        found: false,
        authenticated: true,
        latestOrderStatus: recentOrder?.status || null,
      });
      return;
    }
    res.json({
      ok: true,
      found: true,
      deviceSerial: dev.deviceSerial,
      status: dev.status,
      revoked: dev.revoked,
      planId: dev.planId,
      planLabel: dev.planLabel,
      expiresAtIso: dev.expiresAtIso,
      signedToken:
        authorizedForSignedToken && dev.status === 'active' && !dev.revoked ? dev.signedToken : null,
      latestOrderStatus: recentOrder?.status || null,
    });
  });

  app.get('/api/saas/admin/overview', requireVerifiedOwner, (_req: Request, res: Response) => {
    const store = readSaasStore();
    const keyStatus = getSigningKeyStatus();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      signingKeyConfigured: keyStatus.signingKeyConfigured,
      plans: SAAS_PLANS,
      orders: store.orders,
      devices: Object.values(store.devices).sort((a, b) =>
        b.updatedAtIso.localeCompare(a.updatedAtIso)
      ),
    });
  });

  app.post('/api/saas/admin/approve-payment', requireVerifiedOwner, (req: Request, res: Response) => {
    const orderId = String(req.body?.orderId || '').trim();
    const store = readSaasStore();
    const idx = store.orders.findIndex((o) => o.id === orderId);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: 'طلب الاشتراك غير موجود.' });
      return;
    }
    const order = store.orders[idx];
    const plan = SAAS_PLANS.find((p) => p.id === order.planId) || SAAS_PLANS[2];
    const signed = signLicenseTokenWithOwnerKey({
      serial: order.deviceSerial,
      activityCode: order.activityCode,
      customerName: order.customerName,
      days: plan.days,
    });
    if (!signed.ok || !signed.token) {
      res.status(412).json({ ok: false, error: signed.error || 'تعذر توقيع الترخيص.' });
      return;
    }
    const existingDev = store.devices[order.deviceSerial];
    const nextClaimHashes = [
      ...(existingDev?.claimTokenHashes || []),
      ...(order.claimTokenHash ? [order.claimTokenHash] : []),
    ].slice(-10);
    order.status = 'paid';
    order.paidAtIso = new Date().toISOString();
    order.signedToken = signed.token;
    store.devices[order.deviceSerial] = {
      deviceSerial: order.deviceSerial,
      activityCode: order.activityCode,
      customerName: order.customerName,
      planId: plan.id,
      planLabel: plan.labelAr,
      status: 'active',
      revoked: false,
      expiresAtIso: signed.expiresAtIso ?? null,
      signedToken: signed.token,
      claimTokenHashes: nextClaimHashes,
      updatedAtIso: new Date().toISOString(),
    };
    writeSaasStoreAtomic(store);
    res.json({ ok: true, order, device: store.devices[order.deviceSerial] });
  });

  app.post('/api/saas/admin/device-status', requireVerifiedOwner, (req: Request, res: Response) => {
    const serial = String(req.body?.deviceSerial || '').trim().toUpperCase();
    const action = String(req.body?.action || '').trim();
    const store = readSaasStore();
    const dev = store.devices[serial];
    if (!dev) {
      res.status(404).json({ ok: false, error: 'الجهاز غير مسجل في سجل الاشتراكات.' });
      return;
    }
    if (action === 'suspend') {
      dev.status = 'suspended';
      dev.revoked = true;
    } else if (action === 'reactivate') {
      dev.status = 'active';
      dev.revoked = false;
    } else {
      res.status(400).json({ ok: false, error: 'إجراء غير صالح (suspend / reactivate).' });
      return;
    }
    dev.updatedAtIso = new Date().toISOString();
    writeSaasStoreAtomic(store);
    res.json({ ok: true, device: dev });
  });

  app.post('/api/saas/admin/renew-device', requireVerifiedOwner, (req: Request, res: Response) => {
    const serial = String(req.body?.deviceSerial || '').trim().toUpperCase();
    const planId = String(req.body?.planId || 'annual_365') as SaasPlanDef['id'];
    const activityCode = req.body?.activityCode;
    const customerName = req.body?.customerName;

    const store = readSaasStore();
    const existing = store.devices[serial];
    const plan = SAAS_PLANS.find((p) => p.id === planId) || SAAS_PLANS[2];
    const resolvedAct = activityCode || existing?.activityCode || 'RST';
    const resolvedName = customerName || existing?.customerName || 'عميل حِسبة';

    const signed = signLicenseTokenWithOwnerKey({
      serial,
      activityCode: resolvedAct,
      customerName: resolvedName,
      days: plan.days,
    });
    if (!signed.ok || !signed.token) {
      res.status(412).json({ ok: false, error: signed.error || 'تعذر توقيع كود التجديد.' });
      return;
    }

    store.devices[serial] = {
      deviceSerial: serial,
      activityCode: normalizeIssueActivityCode(resolvedAct),
      customerName: resolvedName,
      planId: plan.id,
      planLabel: plan.labelAr,
      status: 'active',
      revoked: false,
      expiresAtIso: signed.expiresAtIso ?? null,
      signedToken: signed.token,
      updatedAtIso: new Date().toISOString(),
    };
    writeSaasStoreAtomic(store);
    res.json({ ok: true, device: store.devices[serial] });
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, mode: IS_PROD ? 'production' : 'development' });
  });

  // 4. FRONTEND STATIC / VITE MIDDLEWARE
  let activeViteServer: Awaited<ReturnType<typeof createViteServer>> | null = null;
  if (!IS_PROD) {
    const vitePromise = createViteServer({
      root: __dirname,
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'mpa',
    }).then((vite) => {
      activeViteServer = vite;
      return vite;
    });

    vitePromise.catch((err) => {
      console.error('[Hesba Server] Fatal Vite startup error:', err);
      process.exit(1);
    });

    app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const vite = await vitePromise;
        const result = await vite.transformRequest('/@vite/client');
        if (!result || !result.code) {
          next();
          return;
        }
        const safeCode = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled */'
          )
          .replace(
            'setupForwardConsoleHandler(transport, forwardConsole);',
            '/* ForwardConsole disabled */'
          )
          .replaceAll(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replaceAll(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return;'
          );
        res
          .status(200)
          .setHeader('Content-Type', 'application/javascript; charset=utf-8')
          .end(safeCode);
      } catch {
        next();
      }
    });

    app.get(['/', '/index.html'], async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const vite = await vitePromise;
        const htmlPath = path.resolve(__dirname, 'index.html');
        const raw = fs.readFileSync(htmlPath, 'utf8');
        const transformed = await vite.transformIndexHtml('/index.html', raw);
        res
          .status(200)
          .setHeader('Content-Type', 'text/html; charset=utf-8')
          .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
          .end(injectPublicKeyIntoHtml(transformed));
      } catch (e) {
        next(e);
      }
    });

    app.get('/owner-drive-sync', async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const vite = await vitePromise;
        const htmlPath = path.resolve(__dirname, 'owner-drive-sync.html');
        const raw = fs.readFileSync(htmlPath, 'utf8');
        const transformed = await vite.transformIndexHtml('/owner-drive-sync.html', raw);
        res
          .status(200)
          .setHeader('Content-Type', 'text/html; charset=utf-8')
          .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
          .end(injectPublicKeyIntoHtml(transformed));
      } catch (e) {
        next(e);
      }
    });

    app.get('/preview-erp', async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const vite = await vitePromise;
        const htmlPath = path.resolve(__dirname, 'erp-core.html');
        const raw = fs.readFileSync(htmlPath, 'utf8');
        const transformed = await vite.transformIndexHtml('/erp-core.html', raw);
        res
          .status(200)
          .setHeader('Content-Type', 'text/html; charset=utf-8')
          .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
          .end(injectPublicKeyIntoHtml(transformed));
      } catch (e) {
        next(e);
      }
    });

    app.get(['/app', '/app/'], async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const vite = await vitePromise;
        const htmlPath = path.resolve(__dirname, 'app.html');
        const raw = fs.readFileSync(htmlPath, 'utf8');
        const transformed = await vite.transformIndexHtml('/app.html', raw);
        const cleanHtml = injectPublicKeyIntoHtml(
          transformed.replace('<link rel="manifest" href="/manifest.webmanifest">', '')
        );
        res
          .status(200)
          .setHeader('Content-Type', 'text/html; charset=utf-8')
          .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
          .end(cleanHtml);
      } catch (e) {
        next(e);
      }
    });

    app.get('/owner-vault', (_req: Request, res: Response) => {
      res.status(404).type('text/plain').send('Not Found');
    });

    app.use(async (req: Request, res: Response, next: NextFunction) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (e) {
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.get(['/', '/index.html'], (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        const html = injectPublicKeyIntoHtml(fs.readFileSync(indexFile, 'utf8'));
        res
          .status(200)
          .setHeader('Content-Type', 'text/html; charset=utf-8')
          .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
          .send(html);
        return;
      }
      res.status(404).type('text/plain').send('Not Found');
    });

    app.get(['/app', '/app/'], (_req: Request, res: Response) => {
      const appFile = path.join(distDir, 'app.html');
      if (fs.existsSync(appFile)) {
        const html = injectPublicKeyIntoHtml(fs.readFileSync(appFile, 'utf8'));
        res
          .status(200)
          .setHeader('Content-Type', 'text/html; charset=utf-8')
          .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
          .send(html);
        return;
      }
      res.status(404).type('text/plain').send('Not Found');
    });

    app.use(
      express.static(distDir, {
        index: false,
        extensions: ['html'],
      })
    );

    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ ok: false, error: 'Endpoint not found' });
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        const html = injectPublicKeyIntoHtml(fs.readFileSync(indexFile, 'utf8'));
        res
          .status(200)
          .setHeader('Content-Type', 'text/html; charset=utf-8')
          .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
          .send(html);
        return;
      }
      res.status(404).type('text/plain').send('Not Found');
    });
  }

  app.use(apiErrorHandler);

  const httpServer = app.listen(PORT, HOST, () => {
    console.log(
      `[Hesba Server] Listening on http://${HOST}:${PORT} (${IS_PROD ? 'production' : 'development'})`
    );
    if (process.env.HESBA_WARM_VAULT_ON_BOOT === '1') {
      setTimeout(() => {
        ensurePrivateCoreTemplateBuilt(__dirname, { rebuildIfStale: true })
          .then((res) => {
            if (res.rebuilt) {
              console.log(
                `[Hesba Vault] Rebuilt hesba-core-tpl.bin (${Math.round(res.sizeBytes / 1024)} KB, hash ${res.coreBundleHash})`
              );
            }
          })
          .catch((err) => {
            console.warn('[Hesba Vault] Background core template warm-up skipped:', err);
          });
      }, 1500);
    }
  });

  httpServer.on('error', (err) => {
    console.error('[Hesba Server] Listen error:', err);
    process.exit(1);
  });

  let shuttingDown = false;
  const gracefulShutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Hesba Server] Received ${signal}, shutting down cleanly...`);
    const forceTimer = setTimeout(() => {
      process.exit(0);
    }, 2500);
    forceTimer.unref();

    Promise.resolve()
      .then(() => (activeViteServer ? activeViteServer.close() : undefined))
      .catch(() => {})
      .finally(() => {
        httpServer.close(() => {
          clearTimeout(forceTimer);
          process.exit(0);
        });
      });
  };

  process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.once('SIGINT', () => gracefulShutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('[Hesba Server] Fatal startup error:', err);
  process.exit(1);
});
