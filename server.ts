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
import { registerSaasRoutes } from './server/saasRoutes.ts';
import { registerVaultRoutes } from './server/vaultRoutes.ts';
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

  // Licence public-key + vault routes live in server/vaultRoutes.ts (Phase 7 extraction).
  registerVaultRoutes(app, {
    rootDir: __dirname,
    isProd: IS_PROD,
    requireVerifiedOwner,
    resolveOwnerPrivateKeyPayload,
    getSigningKeyStatus,
    persistLocalSigningKeyFile,
    localPrivateKeyPath: LOCAL_PRIVATE_KEY_PATH,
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

  // SaaS portal routes live in server/saasRoutes.ts (Phase 7 extraction).
  registerSaasRoutes(app, {
    resolveOwnerPrivateKeyPayload,
    getSigningKeyStatus,
    requireVerifiedOwner,
    syncDir: HESBA_SYNC_DIR,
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
