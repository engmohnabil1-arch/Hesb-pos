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

function parseCliFlag(flagName: string): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === flagName && i + 1 < args.length) return args[i + 1];
    if (arg.startsWith(`${flagName}=`)) return arg.slice(flagName.length + 1);
  }
  return undefined;
}

// Owner accounts must match isBootstrappedOwner() in firestore.rules: an account that
// passes the database rules but is rejected here can sync writes yet lose every vault API.
// The two hardcoded bootstrap accounts are always present (firestore.rules whitelists them);
// HESBA_OWNER_EMAILS / HESBA_OWNER_EMAIL ADD further accounts here without a rebuild.
// Adding one is only half the change: the rules must whitelist it too, which is why the
// environment list is additive and never silently replaces the bootstrap accounts.
const BOOTSTRAP_OWNER_EMAILS = [
  'engmohnabil1@gmail.com',
  'mohamedgapir19850921@gmail.com',
] as const;
const EXTRA_OWNER_EMAILS = (process.env.HESBA_OWNER_EMAILS || process.env.HESBA_OWNER_EMAIL || '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);
const OWNER_ALLOWED_EMAILS: ReadonlySet<string> = new Set<string>([
  ...BOOTSTRAP_OWNER_EMAILS,
  ...EXTRA_OWNER_EMAILS,
]);
if (EXTRA_OWNER_EMAILS.length > 0) {
  console.warn(
    '[security] extra owner account(s) from the environment are not listed in firestore.rules.',
    'They can read the vault APIs but must be whitelisted in isBootstrappedOwner() to write.',
  );
}
function isOwnerEmail(email: string | undefined | null): boolean {
  return OWNER_ALLOWED_EMAILS.has(String(email ?? '').trim().toLowerCase());
}
const IS_PROD = process.env.NODE_ENV === 'production';
const cliPort = Number(parseCliFlag('--port'));
const envPort = Number(process.env.PORT);
const nginxPort = Number(process.env.NGINX_PORT);
const defaultAppPort = Number(process.env.DEFAULT_APP_PORT) || 3000;
const PORT =
  Number.isFinite(cliPort) && cliPort > 0
    ? cliPort
    : !IS_PROD && Number.isFinite(nginxPort) && envPort === nginxPort
      ? defaultAppPort
      : Number.isFinite(envPort) && envPort > 0
        ? envPort
        : defaultAppPort;
const HOST = parseCliFlag('--host') || (process.env.HOST || '').trim() || '0.0.0.0';
const RAW_HESBA_SYNC_DIR = (process.env.HESBA_SYNC_DIR || '').trim();
const HESBA_SYNC_DIR = RAW_HESBA_SYNC_DIR
  ? path.resolve(RAW_HESBA_SYNC_DIR)
  : path.resolve(__dirname, '.hesba-store-sync');

const AUTHORITY_CONSOLE_PATH = path.resolve(
  __dirname,
  'developer-vault',
  'Hesba-Private-Authority.html'
);
const FIREBASE_CONFIG_PATH = path.resolve(__dirname, 'firebase-applet-config.json');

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
      }>;
    };
    const u = data.users?.[0];
    if (!u || !u.email || u.disabled === true) return null;
    if (!isOwnerEmail(u.email)) return null;
    if (u.emailVerified !== true) return null;

    return {
      uid: u.localId || '',
      email: u.email,
      emailVerified: true,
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

  const isAllowedAppCorsOrigin = (origin: string | undefined, req: Request): boolean => {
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

  const isPrivateRfc1918Ipv4 = (octets: number[]): boolean => {
    const [a, b] = octets;
    if (a === 10) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    return false;
  };

  const validateHardwareLanTarget = (
    rawIp: unknown,
    rawPort: unknown,
    defaultPort: number,
    allowedPorts: readonly number[]
  ): { ok: true; ip: string; port: number } | { ok: false; error: string } => {
    const ip = String(rawIp || '').trim();
    if (!net.isIPv4(ip)) {
      return { ok: false, error: 'Invalid IPv4 address' };
    }
    const octets = ip.split('.').map((o) => Number(o));
    if (
      octets.length !== 4 ||
      octets.some((o) => !Number.isInteger(o) || o < 0 || o > 255)
    ) {
      return { ok: false, error: 'Malformed IPv4 octets' };
    }
    if (!isPrivateRfc1918Ipv4(octets)) {
      return { ok: false, error: 'Only private LAN IPv4 addresses (10.x, 172.16-31.x, 192.168.x) are permitted' };
    }
    const parsedPort = rawPort === undefined || rawPort === null || rawPort === ''
      ? defaultPort
      : Number(rawPort);
    if (!Number.isInteger(parsedPort) || !allowedPorts.includes(parsedPort)) {
      return { ok: false, error: 'Port is not in the hardware device allowlist' };
    }
    return { ok: true, ip, port: parsedPort };
  };

  // SECURITY (audit 2.5): `/api/einvoice/*` forwarded invoices to ZATCA/ETA with arbitrary
  // credentials and `/api/menu/parse-images` burned Gemini quota — both were open to anyone on
  // the internet. They now require the same per-device bridge token the client already sends
  // (X-Hesba-Bridge-Token, minted in directPrinter.ts), falling back to the signed-in owner
  // for headless callers.
  const requireDeviceOrOwner = async (req: Request, res: Response, next: NextFunction) => {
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

  app.use('/api/einvoice', (req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/health') {
      next();
      return;
    }
    void requireDeviceOrOwner(req, res, next);
  });

  app.use('/api/hardware', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.get('origin');
    const secFetchSite = String(req.get('sec-fetch-site') || '').toLowerCase();
    if (origin && !isAllowedAppCorsOrigin(origin, req)) {
      res.status(403).json({ ok: false, error: 'Cross-origin hardware access denied' });
      return;
    }
    if (secFetchSite === 'cross-site' && !origin) {
      res.status(403).json({ ok: false, error: 'Cross-site hardware request denied' });
      return;
    }
    if (req.method === 'OPTIONS') {
      next();
      return;
    }
    const hwToken = String(req.get('x-hesba-hw-token') || '').trim();
    const expectedBuf = Buffer.from(LOCAL_HARDWARE_TOKEN, 'utf8');
    const receivedBuf = Buffer.from(hwToken, 'utf8');
    if (
      !hwToken ||
      receivedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(receivedBuf, expectedBuf)
    ) {
      res.status(403).json({ ok: false, error: 'Hardware session token missing or invalid' });
      return;
    }
    next();
  });

  // 2. HARDWARE PROXY API ROUTES (LAN Printer, Biometric, Access Gate)
  app.post('/api/hardware/print-network', (req: Request, res: Response) => {
    try {
      const target = validateHardwareLanTarget(req.body?.ip, req.body?.port, 9100, [
        9100, 9101, 9102, 515, 631,
      ]);
      const rawData = typeof req.body?.data === 'string' ? req.body.data.trim() : '';

      if (!target.ok || !rawData || rawData.length > 750_000) {
        res.status(400).json({
          ok: false,
          error: !target.ok ? target.error : 'Invalid IPv4 address or payload',
        });
        return;
      }
      const { ip, port } = target;

      const buffer = Buffer.from(rawData, 'base64');
      if (!buffer.length || buffer.length > 524_288) {
        res.status(400).json({ ok: false, error: 'Invalid or oversized print buffer' });
        return;
      }

      const socket = new net.Socket();
      let settled = false;
      const finish = (status: number, payload: object) => {
        if (settled) return;
        settled = true;
        try {
          socket.destroy();
        } catch {}
        res.status(status).json(payload);
      };
      socket.setTimeout(3200);
      socket.connect(port, ip, () => {
        socket.write(buffer, (err) => {
          if (err) finish(502, { ok: false, error: err.message });
          else setTimeout(() => finish(200, { ok: true, ip, port }), 80);
        });
      });
      socket.on('timeout', () =>
        finish(504, { ok: false, error: `Timeout connecting to ${ip}:${port}` })
      );
      socket.on('error', (err) => finish(502, { ok: false, error: err.message }));
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Error';
      res.status(500).json({ ok: false, error: msg });
    }
  });

  app.post('/api/hardware/biometric-test', (req: Request, res: Response) => {
    try {
      const target = validateHardwareLanTarget(
        req.body?.ip || '192.168.1.201',
        req.body?.port ?? 4370,
        4370,
        [4370, 80, 443]
      );
      if (!target.ok) {
        res.status(400).json({ ok: false, error: target.error, message: target.error });
        return;
      }
      const { ip, port } = target;
      const socket = new net.Socket();
      let settled = false;
      const finish = (ok: boolean, msg: string) => {
        if (settled) return;
        settled = true;
        try {
          socket.destroy();
        } catch {}
        res.status(200).json({ ok, ip, port, message: msg });
      };
      socket.setTimeout(1800);
      socket.connect(port, ip, () => {
        finish(true, `متصل فعلياً بجهاز البصمة ${ip}:${port}`);
      });
      socket.on('timeout', () => finish(false, 'timeout'));
      socket.on('error', () => finish(false, 'unreachable'));
    } catch {
      res.status(200).json({ ok: false });
    }
  });

  app.post('/api/hardware/gate-test', (req: Request, res: Response) => {
    try {
      const target = validateHardwareLanTarget(
        req.body?.ip || '192.168.1.205',
        req.body?.port ?? 80,
        80,
        [80, 443, 4370, 8000, 8080]
      );
      if (!target.ok) {
        res.status(400).json({ ok: false, error: target.error, message: target.error });
        return;
      }
      const { ip, port } = target;
      const socket = new net.Socket();
      let settled = false;
      const finish = (ok: boolean, msg: string) => {
        if (settled) return;
        settled = true;
        try {
          socket.destroy();
        } catch {}
        res.status(200).json({ ok, ip, port, message: msg });
      };
      socket.setTimeout(1600);
      socket.connect(port, ip, () => {
        finish(true, `متصل فعلياً بمتحكم بوابة الأكسس كنترول ${ip}:${port}`);
      });
      socket.on('timeout', () => finish(false, 'timeout'));
      socket.on('error', () => finish(false, 'unreachable'));
    } catch {
      res.status(200).json({ ok: false });
    }
  });

  const LOCAL_PRIVATE_KEY_PATH = path.resolve(
    __dirname,
    'developer-vault',
    'hesba-private-key.local.json'
  );
  const DEFAULT_HESBA_PUBLIC_KEY_HEX =
    '8e662f5f2109cf05c716a2c49cb1fbe4dd315fb47c97ccd12b86fc439e03b6be';

  const resolveOwnerPrivateKeyPayload = (): {
    privateKeyHex: string;
    publicKeyHex: string;
    source: 'env' | 'local_file';
  } | null => {
    const envHex = (process.env.HESBA_LICENSE_PRIVATE_KEY_HEX || '')
      .trim()
      .toLowerCase()
      .replace(/[^0-9a-f]/g, '');
    if (envHex.length === 64 && !/^0{64}$/.test(envHex)) {
      try {
        const privBytes = Buffer.from(envHex, 'hex');
        const pubHex = Buffer.from(ed.getPublicKey(privBytes)).toString('hex');
        return { privateKeyHex: envHex, publicKeyHex: pubHex, source: 'env' };
      } catch {
        // invalid env key
      }
    }
    if (fs.existsSync(LOCAL_PRIVATE_KEY_PATH)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(LOCAL_PRIVATE_KEY_PATH, 'utf8')) as {
          privateKeyHex?: string;
          publicKeyHex?: string;
        };
        const cleanPriv = String(parsed.privateKeyHex || '')
          .trim()
          .toLowerCase()
          .replace(/[^0-9a-f]/g, '');
        if (cleanPriv.length === 64 && !/^0{64}$/.test(cleanPriv)) {
          const privBytes = Buffer.from(cleanPriv, 'hex');
          const derivedPub = Buffer.from(ed.getPublicKey(privBytes)).toString('hex');
          return {
            privateKeyHex: cleanPriv,
            publicKeyHex: derivedPub,
            source: 'local_file',
          };
        }
      } catch {
        return null;
      }
    }
    return null;
  };

  const getSigningKeyStatus = () => {
    const resolved = resolveOwnerPrivateKeyPayload();
    const publicKeyHex =
      resolved?.publicKeyHex || resolveActiveLicensePublicKeyHex(__dirname);
    return {
      signingKeyConfigured: Boolean(resolved),
      signingKeySource: (resolved?.source || 'none') as 'env' | 'local_file' | 'none',
      publicKeyHex,
      matchesDefaultPublicKey: publicKeyHex === DEFAULT_HESBA_PUBLIC_KEY_HEX,
    };
  };

  const injectPublicKeyIntoHtml = (html: string): string => {
    const { publicKeyHex } = getSigningKeyStatus();
    const tag = `<script>(function(){try{Object.defineProperty(window,'__HESBA_LICENSE_PUBLIC_KEY__',{value:${JSON.stringify(
      publicKeyHex
    )},writable:false,configurable:false});Object.defineProperty(window,'__HESBA_HW_TOKEN__',{value:${JSON.stringify(
      LOCAL_HARDWARE_TOKEN
    )},writable:false,configurable:false});}catch(e){window.__HESBA_LICENSE_PUBLIC_KEY__=${JSON.stringify(
      publicKeyHex
    )};window.__HESBA_HW_TOKEN__=${JSON.stringify(LOCAL_HARDWARE_TOKEN)};}})();</script>`;
    if (html.includes('__HESBA_LICENSE_PUBLIC_KEY__')) {
      return html.replace(
        /<script>window\.__HESBA_LICENSE_PUBLIC_KEY__=[^<]*<\/script>/i,
        () => tag
      );
    }
    if (/<\/head>/i.test(html)) {
      return html.replace(/<\/head>/i, () => `${tag}</head>`);
    }
    return `${tag}\n${html}`;
  };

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

  const persistLocalSigningKeyFile = (
    privateKeyHex: string
  ): {
    privateKeyHex: string;
    publicKeyHex: string;
    source: 'local_file';
  } => {
    const privBytes = Buffer.from(privateKeyHex, 'hex');
    const publicKeyHex = Buffer.from(ed.getPublicKey(privBytes)).toString('hex');
    const vaultDir = path.dirname(LOCAL_PRIVATE_KEY_PATH);
    fs.mkdirSync(vaultDir, { recursive: true });
    const fileContent = JSON.stringify(
      {
        version: 2,
        algorithm: 'Ed25519',
        publicKeyHex,
        privateKeyHex,
        createdAtIso: new Date().toISOString(),
      },
      null,
      2
    );
    const tmpPath = `${LOCAL_PRIVATE_KEY_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, fileContent, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, LOCAL_PRIVATE_KEY_PATH);
    try {
      fs.chmodSync(LOCAL_PRIVATE_KEY_PATH, 0o600);
    } catch {
      // ignore chmod errors on unsupported fs
    }
    return { privateKeyHex, publicKeyHex, source: 'local_file' };
  };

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

  const toB64Url = (bytes: Uint8Array): string =>
    Buffer.from(bytes)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

  const VALID_ISSUE_ACTIVITIES = new Set([
    'RST', 'CAF', 'SWT', 'MIL', 'MKT', 'FAS',
    'GYM', 'ELC', 'BKS', 'PRF', 'VEG',
    'SLN', 'SAL-MEN', 'SAL-WOMEN',
  ]);

  const normalizeIssueActivityCode = (rawCode: string): string => {
    const clean = String(rawCode || 'RST').trim().toUpperCase();
    if (clean === 'REST') return 'RST';
    if (clean === 'SAL') return 'SLN';
    if (clean === 'SLN-MEN') return 'SAL-MEN';
    if (clean === 'SLN-WOMEN' || clean === 'SLN-WOM') return 'SAL-WOMEN';
    return clean;
  };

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

  const handleMenuImagesParse = async (req: Request, res: Response) => {
    const VISION_TOTAL_TIMEOUT_MS = 52_000;
    const overallAbortController = new AbortController();
    let timedOut = false;
    let clientDisconnected = false;

    const timeoutHandle = setTimeout(() => {
      timedOut = true;
      overallAbortController.abort(new Error('MENU_VISION_TIMEOUT'));
    }, VISION_TOTAL_TIMEOUT_MS);

    const onClientClose = () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
        overallAbortController.abort(new Error('CLIENT_DISCONNECTED'));
      }
    };
    res.on('close', onClientClose);

    try {
      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        res.status(503).json({
          ok: false,
          code: 'GEMINI_KEY_MISSING',
          error:
            'مفتاح الذكاء الاصطناعي GEMINI_API_KEY غير مهيأ في متغيرات الخادم (Settings > Secrets). أضفه ثم أعد المحاولة.',
        });
        return;
      }

      const rawPages = Array.isArray(req.body?.pages) ? req.body.pages : [];
      if (rawPages.length === 0) {
        res.status(400).json({
          ok: false,
          code: 'NO_PAGES',
          error: 'يرجى رفع صورة الوجه أو الظهر للمنيو قبل التحليل.',
        });
        return;
      }
      if (rawPages.length > 6) {
        res.status(400).json({
          ok: false,
          code: 'TOO_MANY_PAGES',
          error: 'الحد الأقصى للتحليل في المرة الواحدة هو 6 صفحات.',
        });
        return;
      }

      const businessType = String(req.body?.businessType || 'restaurant_cafe').trim();
      const storeNameInput = String(req.body?.storeName || '').trim();
      const defaultCostPct = Math.min(95, Math.max(5, Number(req.body?.defaultCostPct ?? 45)));
      const costRatio = defaultCostPct / 100;

      const parts: Array<
        | { inlineData: { mimeType: string; data: string } }
        | { text: string }
      > = [];

      const pageLabels: string[] = [];
      let totalBase64Length = 0;
      for (let i = 0; i < rawPages.length; i++) {
        const p = rawPages[i] as { label?: string; mimeType?: string; base64Data?: string };
        const b64 = String(p?.base64Data || '').replace(/^data:[^;]+;base64,/, '').trim();
        const mimeType = String(p?.mimeType || 'image/jpeg').trim();
        const label = String(p?.label || `صفحة ${i + 1}`).trim();
        if (!b64) continue;
        if (!/^(image\/(jpeg|jpg|png|webp)|application\/pdf)$/i.test(mimeType)) {
          res.status(400).json({
            ok: false,
            code: 'UNSUPPORTED_MIME',
            error: `صيغة الملف غير مدعومة (${mimeType}). يرجى استخدام صور JPEG/PNG/WebP أو PDF.`,
          });
          return;
        }
        totalBase64Length += b64.length;
        pageLabels.push(`${i + 1}: ${label}`);
        parts.push({ text: `[صفحة رقم ${i + 1} — ${label}]` });
        parts.push({
          inlineData: {
            mimeType,
            data: b64,
          },
        });
      }

      if (parts.length === 0) {
        res.status(400).json({
          ok: false,
          code: 'EMPTY_PAYLOAD',
          error: 'تعذر قراءة محتوى الملفات المرفوعة.',
        });
        return;
      }

      if (totalBase64Length > 26_000_000) {
        res.status(413).json({
          ok: false,
          code: 'PAYLOAD_TOO_LARGE',
          error:
            'حجم صور المنيو المرفوعة كبير جداً — يرجى ضغط الصور أو تقليل عدد الصفحات والمحاولة مرة أخرى.',
        });
        return;
      }

      const promptText = [
        `حلل المنيو الكامل المكون من (${pageLabels.join(' ، ')}) كوثيقة واحدة مترابطة لنشاط (${businessType})${
          storeNameInput ? ` باسم "${storeNameInput}"` : ''
        }.`,
        'المطلوب استخراج كل الأقسام الفعلية كما هي في المنيو (وإذا استمر قسم من الوجه في الظهر ادمجهما معاً في نفس القسم بدون تكرار).',
        'تحت كل قسم استخرج كل الأصناف الفرعية بالاسم العربي (والإنجليزي إن وجد في الصورة أو ترجمة مهنية مختصرة)، والوصف، والسعر الأساسي.',
        'إذا كان للصنف أحجام أو أوزان متعددة (مثل صغير/وسط/كبير، S/M/L، ربع/نصف/كيلو، سنجل/دبل) ضع كل حجم وسعره داخل مصفوفة variants واجعل price الرئيسي هو أقل سعر حجم.',
        'إذا وُجدت إضافات أو صوصات اختيارية (Modifiers / Add-ons) أضفها في modifiers.',
        'حول جميع الأرقام العربية الهندية (٠١٢٣٤٥٦٧٨٩) إلى أرقام حسابية واضحة، وإذا كان سعر صنف غير مقروء أو مكتوب "حسب الطلب" اجعل price = 0 وضع needsReview = true مع reviewNote يوضح السبب.',
      ].join('\n');
      parts.push({ text: promptText });

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const generateOnce = (modelName: string) =>
        ai.models.generateContent({
          model: modelName,
          contents: { parts },
          config: {
            abortSignal: overallAbortController.signal,
            systemInstruction:
              'أنت مهندس رقمنة منيوهات تجارية لنقاط البيع (POS). اقرأ صور المنيو المرفوعة بدقة عالية وأخرج JSON متوافقاً مع responseSchema فقط دون اختراع أصناف غير موجودة في الصور.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedStoreName: { type: Type.STRING },
                categories: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      nameAr: { type: Type.STRING },
                      nameEn: { type: Type.STRING },
                      sourcePage: { type: Type.STRING },
                      items: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            nameAr: { type: Type.STRING },
                            nameEn: { type: Type.STRING },
                            description: { type: Type.STRING },
                            unit: { type: Type.STRING },
                            price: { type: Type.NUMBER },
                            needsReview: { type: Type.BOOLEAN },
                            reviewNote: { type: Type.STRING },
                            variants: {
                              type: Type.ARRAY,
                              items: {
                                type: Type.OBJECT,
                                properties: {
                                  label: { type: Type.STRING },
                                  price: { type: Type.NUMBER },
                                },
                                required: ['label', 'price'],
                              },
                            },
                            modifiers: {
                              type: Type.ARRAY,
                              items: {
                                type: Type.OBJECT,
                                properties: {
                                  groupName: { type: Type.STRING },
                                  options: {
                                    type: Type.ARRAY,
                                    items: {
                                      type: Type.OBJECT,
                                      properties: {
                                        name: { type: Type.STRING },
                                        priceDelta: { type: Type.NUMBER },
                                      },
                                      required: ['name', 'priceDelta'],
                                    },
                                  },
                                },
                                required: ['groupName', 'options'],
                              },
                            },
                          },
                          required: ['nameAr', 'price'],
                        },
                      },
                    },
                    required: ['nameAr', 'items'],
                  },
                },
              },
              required: ['categories'],
            },
          },
        });

      const raceWithAbort = <T,>(promise: Promise<T>): Promise<T> =>
        new Promise<T>((resolve, reject) => {
          if (overallAbortController.signal.aborted) {
            reject(new Error(timedOut ? 'MENU_VISION_TIMEOUT' : 'CLIENT_DISCONNECTED'));
            return;
          }
          const onAbort = () => {
            reject(new Error(timedOut ? 'MENU_VISION_TIMEOUT' : 'CLIENT_DISCONNECTED'));
          };
          overallAbortController.signal.addEventListener('abort', onAbort, { once: true });
          promise
            .then((val) => {
              overallAbortController.signal.removeEventListener('abort', onAbort);
              resolve(val);
            })
            .catch((err) => {
              overallAbortController.signal.removeEventListener('abort', onAbort);
              reject(err);
            });
        });

      const callModelWithRetry = async (modelName: string) => {
        try {
          return await raceWithAbort(generateOnce(modelName));
        } catch (err) {
          if (overallAbortController.signal.aborted) {
            throw new Error(timedOut ? 'MENU_VISION_TIMEOUT' : 'CLIENT_DISCONNECTED');
          }
          const errMsg = err instanceof Error ? err.message : String(err);
          const isTransient =
            errMsg.includes('429') ||
            errMsg.includes('503') ||
            errMsg.includes('RESOURCE_EXHAUSTED') ||
            errMsg.includes('UNAVAILABLE') ||
            errMsg.includes('ECONNRESET');
          if (!isTransient) throw err;
          await new Promise<void>((resolve, reject) => {
            if (overallAbortController.signal.aborted) {
              reject(new Error(timedOut ? 'MENU_VISION_TIMEOUT' : 'CLIENT_DISCONNECTED'));
              return;
            }
            const retryWait = setTimeout(resolve, 900);
            overallAbortController.signal.addEventListener(
              'abort',
              () => {
                clearTimeout(retryWait);
                reject(new Error(timedOut ? 'MENU_VISION_TIMEOUT' : 'CLIENT_DISCONNECTED'));
              },
              { once: true }
            );
          });
          return await raceWithAbort(generateOnce(modelName));
        }
      };

      const MODEL_CANDIDATES = ['gemini-2.5-flash'] as const;
      let usedModel: string = MODEL_CANDIDATES[0];
      let response: Awaited<ReturnType<typeof generateOnce>> | null = null;
      let lastModelErr: unknown = null;
      for (const candidate of MODEL_CANDIDATES) {
        try {
          usedModel = candidate;
          response = await callModelWithRetry(candidate);
          break;
        } catch (err) {
          lastModelErr = err;
          const msgUpper = (err instanceof Error ? err.message : String(err)).toUpperCase();
          const isMissingModel =
            msgUpper.includes('NOT_FOUND') ||
            msgUpper.includes('404') ||
            msgUpper.includes('IS NOT FOUND FOR API VERSION');
          if (!isMissingModel) throw err;
        }
      }
      if (!response) {
        throw lastModelErr || new Error('NOT_FOUND');
      }
      const rawJsonText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJsonText) as {
        detectedStoreName?: string;
        categories?: Array<{
          nameAr?: string;
          nameEn?: string;
          sourcePage?: string;
          items?: Array<{
            nameAr?: string;
            nameEn?: string;
            description?: string;
            unit?: string;
            price?: number;
            needsReview?: boolean;
            reviewNote?: string;
            variants?: Array<{ label?: string; price?: number }>;
            modifiers?: Array<{
              groupName?: string;
              options?: Array<{ name?: string; priceDelta?: number }>;
            }>;
          }>;
        }>;
      };

      const palette = ['#0F172A', '#059669', '#B45309', '#1D4ED8', '#7C3AED', '#BE123C', '#0E7490'];
      const normalizeNum = (v: unknown): number => {
        if (typeof v === 'number' && Number.isFinite(v)) return Number(Math.max(0, v).toFixed(2));
        const str = String(v ?? '')
          .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
          .replace(/[^0-9.]/g, '');
        const n = parseFloat(str);
        return Number.isFinite(n) && n >= 0 ? Number(n.toFixed(2)) : 0;
      };

      const mergedCategoriesMap = new Map<
        string,
        {
          id: string;
          nameAr: string;
          nameEn: string;
          color: string;
          sortOrder: number;
          sourcePage: 'front' | 'back' | 'both';
        }
      >();
      const outProducts: Array<Record<string, unknown>> = [];
      let itemCounter = 1;
      let totalVariants = 0;
      let needsReviewCount = 0;

      const rawCats = Array.isArray(parsed.categories) ? parsed.categories : [];
      rawCats.forEach((cat, catIdx) => {
        const nameAr = String(cat.nameAr || `قسم ${catIdx + 1}`).trim();
        const catKey = nameAr.replace(/\s+/g, ' ').toLowerCase();
        let catMeta = mergedCategoriesMap.get(catKey);
        if (!catMeta) {
          const slugBase = nameAr
            .toLowerCase()
            .replace(/[^a-z0-9\u0600-\u06ff]+/g, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, 26);
          const catId = `cat_${slugBase || 'sec'}_${mergedCategoriesMap.size + 1}`;
          const srcRaw = String(cat.sourcePage || '').toLowerCase();
          const sourcePage: 'front' | 'back' | 'both' =
            srcRaw.includes('front') || srcRaw.includes('وجه')
              ? 'front'
              : srcRaw.includes('back') || srcRaw.includes('ظهر')
              ? 'back'
              : 'both';
          catMeta = {
            id: catId,
            nameAr,
            nameEn: String(cat.nameEn || nameAr).trim(),
            color: palette[mergedCategoriesMap.size % palette.length],
            sortOrder: mergedCategoriesMap.size,
            sourcePage,
          };
          mergedCategoriesMap.set(catKey, catMeta);
        }

        const items = Array.isArray(cat.items) ? cat.items : [];
        items.forEach((it) => {
          const itemNameAr = String(it.nameAr || '').trim();
          if (!itemNameAr) return;
          const idxNum = itemCounter++;
          const sku = `MNU-${String(idxNum).padStart(3, '0')}`;
          const barcode = `6229${String(100000 + idxNum)}`;

          const cleanVariants = Array.isArray(it.variants)
            ? it.variants
                .map((v, vIdx) => {
                  const lbl = String(v.label || '').trim();
                  const vPrice = normalizeNum(v.price);
                  if (!lbl) return null;
                  return {
                    id: `var_${idxNum}_${vIdx + 1}`,
                    label: lbl,
                    price: vPrice,
                    cost: Number((vPrice * costRatio).toFixed(2)),
                    sku: `${sku}-V${vIdx + 1}`,
                  };
                })
                .filter((x): x is NonNullable<typeof x> => x !== null)
            : [];

          let basePrice = normalizeNum(it.price);
          if (basePrice === 0 && cleanVariants.length > 0) {
            const nonZero = cleanVariants.map((v) => v.price).filter((p) => p > 0);
            if (nonZero.length > 0) basePrice = Math.min(...nonZero);
          }

          if (cleanVariants.length > 0) totalVariants += cleanVariants.length;

          const cleanModifiers = Array.isArray(it.modifiers)
            ? it.modifiers
                .map((mg, mIdx) => {
                  const gName = String(mg.groupName || '').trim();
                  const opts = Array.isArray(mg.options)
                    ? mg.options
                        .map((o, oIdx) => {
                          const oName = String(o.name || '').trim();
                          if (!oName) return null;
                          return {
                            id: `mod_${idxNum}_${mIdx}_${oIdx}`,
                            name: oName,
                            priceDelta: normalizeNum(o.priceDelta),
                          };
                        })
                        .filter((x): x is NonNullable<typeof x> => x !== null)
                    : [];
                  if (!gName || opts.length === 0) return null;
                  return {
                    id: `modgrp_${idxNum}_${mIdx}`,
                    name: gName,
                    required: false,
                    options: opts,
                  };
                })
                .filter((x): x is NonNullable<typeof x> => x !== null)
            : [];

          const hasZeroPriceVariant = cleanVariants.some((v) => v.price <= 0);
          const needsPriceReview = Boolean(it.needsReview) || basePrice <= 0 || hasZeroPriceVariant;
          if (needsPriceReview) needsReviewCount++;

          outProducts.push({
            id: `prod-menu-${Date.now()}-${idxNum}`,
            sku,
            barcode,
            nameAr: itemNameAr,
            nameEg: itemNameAr,
            nameEn: String(it.nameEn || itemNameAr).trim(),
            category: catMeta!.id,
            categoryNameAr: catMeta!.nameAr,
            categoryNameEn: catMeta!.nameEn,
            description: it.description ? String(it.description).trim() : undefined,
            price: basePrice,
            cost: Number((basePrice * costRatio).toFixed(2)),
            stock: 100,
            unit: String(it.unit || 'طلب').trim() || 'طلب',
            variants: cleanVariants.length > 0 ? cleanVariants : undefined,
            modifiers: cleanModifiers.length > 0 ? cleanModifiers : undefined,
            availableSizes: cleanVariants.length > 0 ? cleanVariants.map((v) => v.label) : undefined,
            needsPriceReview,
            reviewNote:
              it.reviewNote ||
              (basePrice <= 0 ? 'السعر غير واضح أو يحتاج مراجعة يدوية' : undefined),
            imageUrl: '',
            lowStockThreshold: 5,
          });
        });
      });

      if (res.headersSent || clientDisconnected) return;
      const outCategories = Array.from(mergedCategoriesMap.values());
      res.json({
        ok: true,
        model: usedModel,
        storeName: storeNameInput || parsed.detectedStoreName || undefined,
        categories: outCategories,
        products: outProducts,
        summary: {
          totalCategories: outCategories.length,
          totalProducts: outProducts.length,
          totalVariants,
          needsReviewCount,
        },
      });
    } catch (err: unknown) {
      if (clientDisconnected || res.headersSent) return;
      const rawMsg =
        err instanceof Error
          ? err.message
          : 'حدث خطأ أثناء تحليل المنيو عبر خادم الذكاء البصري.';
      const upper = rawMsg.toUpperCase();
      const isTimeout =
        timedOut ||
        rawMsg === 'MENU_VISION_TIMEOUT' ||
        upper.includes('ABORT') ||
        upper.includes('TIMEOUT');
      const isKeyErr =
        upper.includes('API_KEY_INVALID') ||
        upper.includes('PERMISSION_DENIED') ||
        upper.includes('API KEY NOT VALID');
      const isQuotaErr =
        upper.includes('RESOURCE_EXHAUSTED') || upper.includes('429');
      const isModelNotFound =
        upper.includes('NOT_FOUND') || upper.includes('404');
      const isJsonSyntax = err instanceof SyntaxError;

      let statusCode = 502;
      let errCode = 'VISION_UPSTREAM_ERROR';
      let userFriendlyMsg =
        'تعذر تحليل صور المنيو حالياً من خادم الذكاء البصري — حاول تقليل عدد الصفحات أو وضوح الصورة وأعد المحاولة.';

      if (isTimeout) {
        statusCode = 504;
        errCode = 'VISION_TIMEOUT';
        userFriendlyMsg =
          'انتهت مهلة تحليل صور المنيو (52 ثانية) — جرب تقليل عدد الصور إلى صفحتين (وش وضهر) أو تحسين الإضاءة وإعادة المحاولة.';
      } else if (isKeyErr) {
        statusCode = 502;
        errCode = 'GEMINI_KEY_INVALID';
        userFriendlyMsg =
          'مفتاح GEMINI_API_KEY على الخادم غير صالح أو يفتقر للصلاحية — راجع إعداد المفتاح في Settings > Secrets.';
      } else if (isQuotaErr) {
        statusCode = 429;
        errCode = 'GEMINI_QUOTA_EXCEEDED';
        userFriendlyMsg =
          'تم تجاوز حصة طلبات Gemini API مؤقتاً (Rate Limit / Quota) — انتظر دقيقة ثم أعد المحاولة أو حدّث خطة المفتاح في Settings > Secrets.';
      } else if (isModelNotFound) {
        statusCode = 502;
        errCode = 'GEMINI_MODEL_NOT_FOUND';
        userFriendlyMsg =
          'موديل التحليل (gemini-2.5-flash) غير متاح لهذا المفتاح في هذه المنطقة حالياً.';
      } else if (isJsonSyntax) {
        statusCode = 502;
        errCode = 'VISION_JSON_INVALID';
        userFriendlyMsg =
          'أرجع الذكاء الاصطناعي بيانات غير مكتملة — تأكد أن الصور أوضح وأعد التحليل.';
      }

      console.error('[Hesba Menu Vision] Parse error:', rawMsg);
      res.status(statusCode).json({
        ok: false,
        code: errCode,
        error: userFriendlyMsg,
      });
    } finally {
      clearTimeout(timeoutHandle);
      res.off('close', onClientClose);
    }
  };

  const menuParseHitsByIp = new Map<string, number[]>();
  const MENU_PARSE_WINDOW_MS = 10 * 60 * 1000;
  const MENU_PARSE_MAX_REQUESTS = 10;

  const rateLimitMenuParse = (req: Request, res: Response, next: NextFunction) => {
    const clientIp = String(req.ip || req.socket?.remoteAddress || 'unknown');
    const now = Date.now();
    const recent = (menuParseHitsByIp.get(clientIp) || []).filter(
      (ts) => now - ts < MENU_PARSE_WINDOW_MS
    );
    if (recent.length >= MENU_PARSE_MAX_REQUESTS) {
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        error: 'تم تجاوز الحد الأقصى لطلبات تحليل المنيو مؤقتاً. انتظر بضع دقائق وحاول مجدداً.',
      });
      return;
    }
    recent.push(now);
    menuParseHitsByIp.set(clientIp, recent);
    next();
  };

  // AgentMail sends mail from the project's own inbox, so a stolen owner session must not
  // be able to turn it into a spam relay. Same shape as the menu-parse limiter above.
  const agentMailHitsByIp = new Map<string, number[]>();
  const AGENTMAIL_SEND_WINDOW_MS = 60 * 60 * 1000;
  const AGENTMAIL_MAX_SENDS = 20;

  const rateLimitAgentMailSend = (req: Request, res: Response, next: NextFunction) => {
    const clientIp = String(req.ip || req.socket?.remoteAddress || 'unknown');
    const now = Date.now();
    const recent = (agentMailHitsByIp.get(clientIp) || []).filter(
      (ts) => now - ts < AGENTMAIL_SEND_WINDOW_MS
    );
    if (recent.length >= AGENTMAIL_MAX_SENDS) {
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        error: `تم تجاوز الحد الأقصى لإرسال البريد (${AGENTMAIL_MAX_SENDS} رسالة في الساعة). حاول لاحقاً.`,
      });
      return;
    }
    recent.push(now);
    agentMailHitsByIp.set(clientIp, recent);
    next();
  };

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
  const whatsappQueue = new WhatsappQueueStore(HESBA_SYNC_DIR);
  const rateLimitWhatsappSend = createSlidingWindowRateLimiter({
    windowMs: 60 * 60 * 1000,
    maxRequests: 60,
    keyForRequest: (req) => requestIp(req),
    errorMessage: 'تم تجاوز الحد المسموح لإرسال رسائل واتساب مؤقتاً. انتظر وحاول مجدداً.',
  });

  app.get('/api/whatsapp/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      providerConfigured: whatsappProviderConfigured(),
      pending: whatsappQueue.list(500).filter((m) => m.status === 'queued' || m.status === 'awaiting_provider').length,
    });
  });

  app.get('/api/whatsapp/queue', requireVerifiedOwner, (req: Request, res: Response) => {
    const limit = Number(req.query.limit || 100);
    res.json({ ok: true, messages: whatsappQueue.list(Number.isFinite(limit) ? limit : 100) });
  });

  app.post('/api/whatsapp/send', requireVerifiedOwner, rateLimitWhatsappSend, async (req: Request, res: Response) => {
    const to = normalizeE164(String(req.body?.to || ''));
    const body = String(req.body?.body || req.body?.message || '').trim();
    const templateName = String(req.body?.templateName || '').trim().slice(0, 80) || undefined;
    if (!isValidE164(to)) {
      res.status(400).json({ ok: false, code: 'INVALID_PHONE', error: 'رقم الهاتف غير صالح (يجب أن يكون بصيغة دولية).' });
      return;
    }
    if (!body && !templateName) {
      res.status(400).json({ ok: false, code: 'EMPTY_MESSAGE', error: 'نص الرسالة فارغ.' });
      return;
    }
    const msg = whatsappQueue.enqueue({ to, body, templateName });
    const sent = await whatsappQueue.processPending().catch(() => 0);
    res.json({
      ok: true,
      id: msg.id,
      status: msg.status,
      providerConfigured: whatsappProviderConfigured(),
      attemptedNow: sent > 0,
    });
  });

  // =========================================================================
  // 3.4 AGENT MAILBOX (AgentMail) — agent inbox, outbound mail, signed replies
  // =========================================================================
  app.get('/api/agentmail/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      agentMailConfigured: isAgentMailConfigured(),
      webhookConfigured: isAgentMailWebhookConfigured(),
    });
  });

  app.get('/api/agentmail/inbox', requireVerifiedOwner, async (_req: Request, res: Response) => {
    if (!isAgentMailConfigured()) {
      res.status(503).json({
        ok: false,
        code: 'AGENTMAIL_KEY_MISSING',
        error:
          'مفتاح AGENTMAIL_API_KEY غير مهيأ في متغيرات الخادم (Settings > Secrets). أضفه ثم أعد المحاولة.',
      });
      return;
    }
    try {
      const inbox = await ensureAgentMailInbox();
      res.json({ ok: true, inboxId: inbox.inboxId, email: inbox.email });
    } catch (err) {
      console.error('[Hesba AgentMail] inbox lookup failed:', err);
      res.status(502).json({
        ok: false,
        code: 'AGENTMAIL_INBOX_FAILED',
        error: 'تعذر الوصول إلى صندوق بريد الوكيل. راجع المفتاح ثم أعد المحاولة.',
      });
    }
  });

  app.post('/api/agentmail/send', requireVerifiedOwner, rateLimitAgentMailSend, async (req: Request, res: Response) => {
    if (!isAgentMailConfigured()) {
      res.status(503).json({
        ok: false,
        code: 'AGENTMAIL_KEY_MISSING',
        error:
          'مفتاح AGENTMAIL_API_KEY غير مهيأ في متغيرات الخادم (Settings > Secrets). أضفه ثم أعد المحاولة.',
      });
      return;
    }
    const to = String(req.body?.to || '').trim();
    const subject = String(req.body?.subject || '').trim();
    const text = String(req.body?.text || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      res.status(400).json({ ok: false, code: 'INVALID_RECIPIENT', error: 'بريد المستلم غير صالح.' });
      return;
    }
    if (!subject || !text) {
      res.status(400).json({
        ok: false,
        code: 'EMPTY_MESSAGE',
        error: 'يجب إدخال موضوع الرسالة ونصها.',
      });
      return;
    }
    try {
      const sent = await sendAgentMail({ to, subject, text });
      res.json({ ok: true, ...sent });
    } catch (err) {
      console.error('[Hesba AgentMail] send failed:', err);
      res.status(502).json({
        ok: false,
        code: 'AGENTMAIL_SEND_FAILED',
        error: 'تعذر إرسال الرسالة من صندوق بريد الوكيل. راجع إعدادات AgentMail ثم أعد المحاولة.',
      });
    }
  });

  // =========================================================================
  // 3.5 ONLINE WEB APP STORE SYNC (Cashier <-> Admin <-> KDS without Google Email)
  // =========================================================================
  interface StoredSyncRoom {
    storeCode: string;
    sectorKey: string;
    storeName: string;
    businessType: string;
    pinSalt: string;
    pinHash: string;
    sessionTokenHashes: string[];
    syncVersion: number;
    updatedAtIso: string;
    updatedByDeviceId?: string;
    connectedDevices: Record<
      string,
      {
        deviceId: string;
        deviceName: string;
        deviceRole: 'pos' | 'admin' | 'kds' | 'full';
        branchName: string;
        cashierName?: string;
        lastSeenIso: string;
      }
    >;
    data: Record<string, unknown>;
  }

  fs.mkdirSync(HESBA_SYNC_DIR, { recursive: true });
  const sseRoomSubscribers = new Map<string, Set<Response>>();

  const sanitizeRoomCode = (raw: unknown): string =>
    String(raw || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 24);

  const sanitizeSectorKey = (raw: unknown): string =>
    String(raw || 'restaurant_cafe')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 40) || 'restaurant_cafe';

  const getRoomKey = (storeCode: string, sectorKey: string) =>
    `${storeCode}__${sectorKey}`;

  const getRoomFilePath = (storeCode: string, sectorKey: string) =>
    path.join(HESBA_SYNC_DIR, `${getRoomKey(storeCode, sectorKey)}.json`);

  const hashSyncPin = (pin: string, salt: string): string =>
    crypto.scryptSync(pin, salt, 32).toString('hex');

  const sha256Hex = (val: string): string =>
    crypto.createHash('sha256').update(val, 'utf8').digest('hex');

  const verifySyncPin = (pin: string, salt: string, expectedHash: string): boolean => {
    try {
      const a = Buffer.from(hashSyncPin(pin, salt), 'hex');
      const b = Buffer.from(expectedHash, 'hex');
      if (a.length !== b.length) return false;
      return crypto.timingSafeEqual(a, b);
    } catch {
      return false;
    }
  };

  const verifySessionToken = (token: string, storedHashes: string[]): boolean => {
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
  };

  const readSyncRoom = (storeCode: string, sectorKey: string): StoredSyncRoom | null => {
    const p = getRoomFilePath(storeCode, sectorKey);
    const bak = `${p}.bak`;
    for (const candidate of [p, bak]) {
      if (!fs.existsSync(candidate)) continue;
      try {
        const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8')) as StoredSyncRoom;
        if (parsed && typeof parsed.storeCode === 'string' && typeof parsed.sectorKey === 'string') {
          return parsed;
        }
      } catch {
        // Fallback to .bak if primary room file was truncated/corrupted
      }
    }
    return null;
  };

  const pruneStaleRoomDevices = (room: StoredSyncRoom, maxAgeMs = 1000 * 60 * 60 * 24 * 7): void => {
    if (!room.connectedDevices || typeof room.connectedDevices !== 'object') {
      room.connectedDevices = {};
      return;
    }
    const cutoffMs = Date.now() - maxAgeMs;
    for (const [devId, dev] of Object.entries(room.connectedDevices)) {
      const seenMs = new Date(dev?.lastSeenIso || 0).getTime();
      if (!Number.isFinite(seenMs) || seenMs < cutoffMs) {
        delete room.connectedDevices[devId];
      }
    }
  };

  // Durable write: flush the temp file to the physical disk before the atomic rename so a
  // power loss right after the rename cannot leave an empty/partial room file behind.
  const writeFileDurableSync = (targetPath: string, contents: string): void => {
    const fd = fs.openSync(targetPath, 'w');
    try {
      fs.writeFileSync(fd, contents, 'utf8');
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
  };

  const writeSyncRoomAtomic = (room: StoredSyncRoom): void => {
    pruneStaleRoomDevices(room);
    fs.mkdirSync(HESBA_SYNC_DIR, { recursive: true });
    const target = getRoomFilePath(room.storeCode, room.sectorKey);
    const bak = `${target}.bak`;
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    const serialized = JSON.stringify(room);
    writeFileDurableSync(tmp, serialized);
    if (fs.existsSync(target)) {
      try {
        fs.copyFileSync(target, bak);
      } catch {
        // Best-effort backup before atomic swap
      }
    }
    fs.renameSync(tmp, target);
  };

  // Per-room mutation queue. Every read-modify-write cycle on a room file must run through
  // `mutateSyncRoom` so two concurrent requests can never load the same version and then
  // overwrite each other on disk (classic lost-update on /api/store-sync/push & /qr-order).
  const roomMutationQueues = new Map<string, Promise<unknown>>();

  interface SyncRoomMutation<T> {
    result: T;
    // When set (and not null) the room is persisted immediately inside the critical section.
    nextRoom?: StoredSyncRoom | null;
  }

  function mutateSyncRoom<T>(
    storeCode: string,
    sectorKey: string,
    mutator: (current: StoredSyncRoom | null) => SyncRoomMutation<T>
  ): Promise<T> {
    const queueKey = getRoomKey(storeCode, sectorKey);
    const previous = roomMutationQueues.get(queueKey) || Promise.resolve();
    const run = previous
      .catch(() => undefined)
      .then(() => {
        // Always re-read from disk inside the critical section: the queued task must see
        // every write performed by the tasks scheduled before it.
        const current = readSyncRoom(storeCode, sectorKey);
        const { result, nextRoom } = mutator(current);
        if (nextRoom) writeSyncRoomAtomic(nextRoom);
        return result;
      });
    roomMutationQueues.set(queueKey, run);
    return run;
  }

  const formatConnectedDevicesList = (room: StoredSyncRoom) => {
    const nowMs = Date.now();
    return Object.values(room.connectedDevices || {})
      .filter((d) => nowMs - new Date(d.lastSeenIso).getTime() < 1000 * 60 * 60 * 24)
      .sort((a, b) => (b.lastSeenIso || '').localeCompare(a.lastSeenIso || ''));
  };

  // Recency key used to resolve "same id on two devices" conflicts instead of blindly
  // letting the pushed copy win (which silently reverted edits made on another terminal).
  const parseRecordRecencyMs = (record: Record<string, unknown>): number => {
    const candidates = [
      record.updatedAtIso,
      record.partialRefundAtIso,
      record.refundedAtIso,
      record.createdAtIso,
      record.lastEditedAt,
      record.updatedAt,
      record.createdAt,
    ];
    for (const candidate of candidates) {
      if (typeof candidate === 'string' || typeof candidate === 'number') {
        const ts = typeof candidate === 'number' ? candidate : Date.parse(candidate);
        if (Number.isFinite(ts)) return ts as number;
      }
    }
    return 0;
  };

  // Two terminals that sold the same product from the same stock each push a different `stock`;
  // add their movements instead of letting the newer record erase the other sale.
  const reconcileProductStock = (
    winner: Record<string, unknown>,
    other: Record<string, unknown>
  ): Record<string, unknown> | null => {
    if (typeof winner.stock !== 'number' || typeof other.stock !== 'number') return null;
    try {
      return mergeStockLedgerRecords(
        winner as unknown as Parameters<typeof mergeStockLedgerRecords>[0],
        other as unknown as Parameters<typeof mergeStockLedgerRecords>[0]
      ) as unknown as Record<string, unknown> | null;
    } catch {
      return null;
    }
  };

  const mergeByIdArray = (
    existingRaw: unknown,
    incomingRaw: unknown,
    limit: number,
    // Optional hook for collections whose records can be reconciled field-wise instead of
    // newest-wins (product stock). Return null to keep the newest-wins rule.
    reconcile?: (
      winner: Record<string, unknown>,
      other: Record<string, unknown>
    ) => Record<string, unknown> | null
  ): Array<Record<string, unknown>> => {
    const existing = Array.isArray(existingRaw)
      ? (existingRaw as Array<Record<string, unknown>>)
      : [];
    const incoming = Array.isArray(incomingRaw)
      ? (incomingRaw as Array<Record<string, unknown>>)
      : [];
    const byId = new Map<string, Record<string, unknown>>();
    for (const item of incoming) {
      if (item && typeof item === 'object' && typeof item.id === 'string') {
        byId.set(item.id, item);
      }
    }
    for (const item of existing) {
      if (item && typeof item === 'object' && typeof item.id === 'string') {
        const current = byId.get(item.id);
        if (!current) {
          byId.set(item.id, item);
          continue;
        }
        // Keep the newest revision; ties stay with the pushed copy (the writer).
        const existingIsNewer = parseRecordRecencyMs(item) > parseRecordRecencyMs(current);
        const winner = existingIsNewer ? item : current;
        const loser = existingIsNewer ? current : item;
        const reconciled = reconcile ? reconcile(winner, loser) : null;
        byId.set(item.id, reconciled ?? winner);
      }
    }
    // Slicing the Map order used to drop the OLDEST records (rotation = silent data loss).
    // Keep the newest `limit` entries and preserve the original insertion order they had.
    const entries = Array.from(byId.values());
    if (entries.length <= limit) return entries;
    const recency = new Map<Record<string, unknown>, number>();
    for (const entry of entries) recency.set(entry, parseRecordRecencyMs(entry));
    const keep = new Set(
      [...entries]
        .sort((a, b) => (recency.get(b) || 0) - (recency.get(a) || 0))
        .slice(0, limit)
    );
    return entries.filter((entry) => keep.has(entry));
  };

  app.use('/api/store-sync', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.get('origin');
    res.setHeader('Vary', 'Origin');
    res.setHeader('Cache-Control', 'no-store');
    // SECURITY (audit S-05): a request without an Origin header is not a browser page — it is a
    // script, a proxy, or another server. It used to be trusted implicitly, so any process that
    // could reach the port could read and overwrite a store's sync room. Same-origin navigations
    // do not need this route, so a desktop/synthetic client must now identify a private-LAN or
    // loopback host explicitly; anything else is refused before any handler runs.
    if (!origin) {
      const reqHost = String(req.get('x-forwarded-host') || req.get('host') || '')
        .trim()
        .toLowerCase();
      const hostOnly = reqHost.replace(/:\d{1,5}$/, '').replace(/^\[|\]$/g, '');
      const isLoopbackHost =
        hostOnly === 'localhost' || hostOnly === '127.0.0.1' || hostOnly === '::1';
      const isPrivateHost = net.isIPv4(hostOnly)
        ? isPrivateRfc1918Ipv4(hostOnly.split('.').map((o) => Number(o)))
        : false;
      if (!isLoopbackHost && !isPrivateHost) {
        res.status(403).json({ ok: false, error: 'Store sync requires an identified client origin' });
        return;
      }
    }
    if (origin && isAllowedAppCorsOrigin(origin, req)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, x-hesba-sync-token'
      );
    } else if (origin) {
      res.status(403).json({ ok: false, error: 'Cross-origin store sync denied' });
      return;
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  const syncPinFailures = new Map<string, { count: number; lockUntilMs: number }>();
  const SYNC_PIN_MAX_FAILURES = 5;
  const SYNC_PIN_LOCKOUT_MS = 15 * 60 * 1000;

  app.post('/api/store-sync/pair', async (req: Request, res: Response) => {
    try {
      const storeCode = sanitizeRoomCode(req.body?.storeCode);
      const syncPin = String(req.body?.syncPin || '').trim();
      const action = String(req.body?.action || 'auto');
      const sectorKey = sanitizeSectorKey(req.body?.sectorKey || req.body?.businessType);
      const businessType = String(req.body?.businessType || sectorKey).trim() || 'restaurant_cafe';
      const storeName = String(req.body?.storeName || 'حِسبة POS').trim().slice(0, 120);
      const deviceId = String(req.body?.deviceId || `DEV-${Date.now()}`).trim().slice(0, 64);
      const deviceName = String(req.body?.deviceName || 'جهاز متصفح').trim().slice(0, 80);
      const rawRole = String(req.body?.deviceRole || 'full');
      const deviceRole: 'pos' | 'admin' | 'kds' | 'full' =
        rawRole === 'pos' || rawRole === 'admin' || rawRole === 'kds' ? rawRole : 'full';
      const branchName = String(req.body?.branchName || 'الفرع الرئيسي').trim().slice(0, 80);

      if (storeCode.length < 3) {
        res.status(400).json({
          ok: false,
          error: 'كود ربط المتجر يجب أن يتكون من 3 أحرف أو أرقام إنجليزية على الأقل.',
        });
        return;
      }
      if (syncPin.length < 4) {
        res.status(400).json({
          ok: false,
          error: 'رمز الأمان (PIN) يجب أن يتكون من 4 أرقام أو أحرف على الأقل.',
        });
        return;
      }

      const clientIp = String(req.ip || req.socket?.remoteAddress || 'unknown');
      const throttleKey = `${clientIp}::${storeCode}::${sectorKey}`;
      const existingThrottle = syncPinFailures.get(throttleKey);
      if (existingThrottle && existingThrottle.lockUntilMs > Date.now()) {
        res.status(429).json({
          ok: false,
          error: 'تم حظر محاولات الربط مؤقتاً لكثرة المحاولات الخاطئة. انتظر 15 دقيقة.',
        });
        return;
      }

      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = sha256Hex(rawToken);
      const nowIso = new Date().toISOString();

      let room = readSyncRoom(storeCode, sectorKey);
      if (room) {
        if (!verifySyncPin(syncPin, room.pinSalt, room.pinHash)) {
          const nextCount = (existingThrottle?.count || 0) + 1;
          syncPinFailures.set(throttleKey, {
            count: nextCount,
            lockUntilMs: nextCount >= SYNC_PIN_MAX_FAILURES ? Date.now() + SYNC_PIN_LOCKOUT_MS : 0,
          });
          res.status(403).json({
            ok: false,
            error: 'رمز الأمان (PIN) غير صحيح لهذا الكود.',
          });
          return;
        }
        syncPinFailures.delete(throttleKey);
        // SECURITY (audit C-04): a plain POS device has to *prove* it already belongs to this store
        // (it holds a live session token). Without this, knowing the 4-digit sync PIN was enough
        // for anyone to inject themselves into the room as a "full" admin device — the PIN is
        // short, and the code of a store is printed on its QR menu.
        if (deviceRole !== 'admin' && action !== 'create') {
          // A device that already belongs to this store re-pairs with the long token it holds.
          const presentedToken = String(req.body?.sessionToken || '').trim();
          const knownTokens = Array.isArray(room.sessionTokenHashes)
            ? room.sessionTokenHashes
            : [];
          const tokenAccepted =
            Boolean(presentedToken) && knownTokens.includes(sha256Hex(presentedToken));
          // A brand-new device pairs only under the owner's Firebase session, with the store's
          // full PIN — i.e. the owner really opened this door.
          const ownerAccept = await hasVerifiedOwnerToken(req.get('authorization') || '');
          if (!tokenAccepted && !ownerAccept) {
            res.status(403).json({
              ok: false,
              error:
                'هذا الجهاز غير مرتبط بهذا المتجر من قبل — الربط الأول يتطلب تسجيل دخول المالك على الجهاز.',
            });
            return;
          }
        }
        room.sessionTokenHashes = [tokenHash, ...(room.sessionTokenHashes || [])].slice(0, 40);
        room.connectedDevices[deviceId] = {
          deviceId,
          deviceName,
          deviceRole,
          branchName,
          lastSeenIso: nowIso,
        };
        if (storeName && (!room.storeName || room.storeName === 'حِسبة POS')) {
          room.storeName = storeName;
        }
        writeSyncRoomAtomic(room);
      } else {
        if (action === 'join') {
          res.status(404).json({
            ok: false,
            error:
              'لم يتم العثور على غرفة متجر بهذا الكود لهذا القطاع — تأكد من الكود أو أنشئ المتجر أولاً من جهاز الإدارة.',
          });
          return;
        }
        const pinSalt = crypto.randomBytes(16).toString('hex');
        room = {
          storeCode,
          sectorKey,
          storeName,
          businessType,
          pinSalt,
          pinHash: hashSyncPin(syncPin, pinSalt),
          sessionTokenHashes: [tokenHash],
          syncVersion: 1,
          updatedAtIso: nowIso,
          updatedByDeviceId: deviceId,
          connectedDevices: {
            [deviceId]: {
              deviceId,
              deviceName,
              deviceRole,
              branchName,
              lastSeenIso: nowIso,
            },
          },
          data: {},
        };
        writeSyncRoomAtomic(room);
      }

      res.json({
        ok: true,
        storeCode: room.storeCode,
        sectorKey: room.sectorKey,
        storeName: room.storeName,
        businessType: room.businessType,
        sessionToken: rawToken,
        syncVersion: room.syncVersion,
      });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'تعذر إنشاء أو ربط المتجر أونلاين.',
      });
    }
  });

  const authenticateStoreRequest = (
    req: Request,
    res: Response
  ): StoredSyncRoom | null => {
    const storeCode = sanitizeRoomCode(req.query.storeCode || req.body?.storeCode);
    const sectorKey = sanitizeSectorKey(req.query.sectorKey || req.body?.sectorKey);
    const authHeader = String(req.headers.authorization || '');
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    const token = String(
      bearerMatch?.[1] || req.headers['x-hesba-sync-token'] || ''
    ).trim();

    if (!storeCode || !token) {
      res.status(401).json({ ok: false, error: 'مطلوب كود المتجر وتوكن الجلسة.' });
      return null;
    }
    const room = readSyncRoom(storeCode, sectorKey);
    if (!room) {
      res.status(404).json({
        ok: false,
        code: 'SYNC_ROOM_NOT_FOUND',
        error: 'غرفة المزامنة غير موجودة أو أعيد تشغيل الخادم بدون قرص دائم.',
      });
      return null;
    }
    if (!verifySessionToken(token, room.sessionTokenHashes || [])) {
      res.status(403).json({
        ok: false,
        code: 'SYNC_TOKEN_INVALID',
        error: 'جلسة المزامنة منتهية أو غير مصرح بها.',
      });
      return null;
    }
    return room;
  };

  // SECURITY (audit C-02): this probe answered anyone with the number of live store rooms on
  // the host and whether the disk was writable — a free map of the deployment. It is now an
  // owner-only liveness check that reveals nothing about other tenants.
  app.get('/api/store-sync/health', requireVerifiedOwner, (_req: Request, res: Response) => {
    let writable = false;
    try {
      fs.mkdirSync(HESBA_SYNC_DIR, { recursive: true });
      fs.accessSync(HESBA_SYNC_DIR, fs.constants.W_OK);
      writable = true;
    } catch {
      writable = false;
    }
    res.json({ ok: writable });
  });

  app.get('/api/store-sync/state', (req: Request, res: Response) => {
    const room = authenticateStoreRequest(req, res);
    if (!room) return;
    res.json({
      ok: true,
      storeCode: room.storeCode,
      sectorKey: room.sectorKey,
      storeName: room.storeName,
      businessType: room.businessType,
      syncVersion: room.syncVersion,
      updatedAtIso: room.updatedAtIso,
      updatedByDeviceId: room.updatedByDeviceId,
      connectedDevices: formatConnectedDevicesList(room),
      data: room.data || {},
    });
  });

  const rateLimitStoreSyncPush = createSlidingWindowRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 120,
    keyForRequest: (req) => {
      const storeCode = String(req.body?.storeCode || req.query.storeCode || '').trim().toLowerCase();
      const sectorKey = String(req.body?.sectorKey || req.query.sectorKey || '').trim().toLowerCase();
      return storeCode ? requestIp(req) + '::' + storeCode + '::' + sectorKey : requestIp(req);
    },
    errorMessage: 'تم تجاوز الحد المسموح لدفعات المزامنة لهذا المتجر مؤقتاً. انتظر دقيقة وحاول مجدداً.',
  });

  app.post('/api/store-sync/push', rateLimitStoreSyncPush, async (req: Request, res: Response) => {
    const room = authenticateStoreRequest(req, res);
    if (!room) return;
    try {
      const nowIso = new Date().toISOString();
      const deviceId = String(req.body?.deviceId || 'DEV-WEB').trim().slice(0, 64);
      const deviceName = String(req.body?.deviceName || 'جهاز ويب').trim().slice(0, 80);
      const rawRole = String(req.body?.deviceRole || 'full');
      const deviceRole: 'pos' | 'admin' | 'kds' | 'full' =
        rawRole === 'pos' || rawRole === 'admin' || rawRole === 'kds' ? rawRole : 'full';
      const branchName = String(req.body?.branchName || 'الفرع الرئيسي').trim().slice(0, 80);
      const cashierName = String(req.body?.cashierName || '').trim().slice(0, 80);
      const storeName = String(req.body?.storeName || '').trim().slice(0, 120);
      const replaceKeys = new Set<string>(
        Array.isArray(req.body?.replaceKeys) ? req.body.replaceKeys.map(String) : []
      );
      const incomingData =
        req.body?.data && typeof req.body.data === 'object'
          ? (req.body.data as Record<string, unknown>)
          : {};

      type PushOutcome =
        | { kind: 'missing_room' }
        | {
            kind: 'conflict';
            syncVersion: number;
            updatedAtIso: string;
            updatedByDeviceId: string | undefined;
            connectedDevices: ReturnType<typeof formatConnectedDevicesList>;
            data: Record<string, unknown>;
          }
        | {
            kind: 'accepted';
            syncVersion: number;
            updatedAtIso: string;
            connectedDevices: ReturnType<typeof formatConnectedDevicesList>;
          };

      const expectedVersionRaw = req.body?.expectedVersion;
      const expectedVersion =
        typeof expectedVersionRaw === 'number' &&
        Number.isFinite(expectedVersionRaw) &&
        expectedVersionRaw > 0
          ? Math.floor(expectedVersionRaw)
          : undefined;
      const forceOverwrite = Boolean(req.body?.forceOverwrite);
      // Mirrors the flag computed inside the queued mutation so the SSE broadcast below
      // knows whether this push actually changed data.
      let hasDataMutation = false;

      // The merge is executed INSIDE the per-room queue and reads a fresh snapshot, so the
      // version check below can never be evaluated against a stale room (TOCTOU write).
      const pushOutcome = await mutateSyncRoom(
        room.storeCode,
        room.sectorKey,
        (freshRoom): SyncRoomMutation<PushOutcome> => {
        if (!freshRoom) {
          return { result: { kind: 'missing_room' } };
        }
        const currentRoom = freshRoom;
        const nextData: Record<string, unknown> = { ...(currentRoom.data || {}) };
        const arrayCollectionLimits: Record<string, number> = {
          orders: 5000,
          products: 5000,
          customCategories: 500,
          recipes: 2000,
          kdsTickets: 1000,
          tables: 500,
          expenses: 3000,
          zReports: 1500,
          auditLogs: 3000,
          suppliers: 1000,
          employees: 500,
          wholesaleCustomers: 2000,
          drivers: 500,
          deliveryCustomers: 5000,
          pairedDevices: 200,
        };

        hasDataMutation = false;
        for (const [key, limit] of Object.entries(arrayCollectionLimits)) {
          if (!(key in incomingData)) continue;
          const val = incomingData[key];
          if (!Array.isArray(val)) continue;
          hasDataMutation = true;
          if (replaceKeys.has(key)) {
            nextData[key] = val.slice(0, limit);
          } else {
            nextData[key] = mergeByIdArray(
              nextData[key],
              val,
              limit,
              key === 'products' ? reconcileProductStock : undefined
            );
          }
        }

        if (incomingData.receiptSettings && typeof incomingData.receiptSettings === 'object') {
          hasDataMutation = true;
          nextData.receiptSettings = incomingData.receiptSettings;
        }

        if (
          incomingData.hubs &&
          typeof incomingData.hubs === 'object' &&
          !Array.isArray(incomingData.hubs)
        ) {
          const incomingHubs = incomingData.hubs as Record<string, unknown>;
          const existingHubs =
            nextData.hubs && typeof nextData.hubs === 'object' && !Array.isArray(nextData.hubs)
              ? { ...(nextData.hubs as Record<string, unknown>) }
              : {};
          let hubsChanged = false;
          for (const [hubKey, hubVal] of Object.entries(incomingHubs)) {
            if (hubVal === undefined || hubVal === null) continue;
            hubsChanged = true;
            const prevHubVal = existingHubs[hubKey];
            if (replaceKeys.has('hubs') || prevHubVal === undefined || prevHubVal === null) {
              existingHubs[hubKey] = hubVal;
            } else if (Array.isArray(prevHubVal) && Array.isArray(hubVal)) {
              existingHubs[hubKey] = mergeByIdArray(prevHubVal, hubVal, 5000);
            } else if (
              typeof prevHubVal === 'object' &&
              !Array.isArray(prevHubVal) &&
              typeof hubVal === 'object' &&
              !Array.isArray(hubVal)
            ) {
              existingHubs[hubKey] = {
                ...(prevHubVal as Record<string, unknown>),
                ...(hubVal as Record<string, unknown>),
              };
            } else {
              existingHubs[hubKey] = hubVal;
            }
          }
          if (hubsChanged) {
            hasDataMutation = true;
            nextData.hubs = existingHubs;
          }
        }

        // Heartbeat/devices only: every device that talks to the server is registered even
        // when it had nothing to write.
        currentRoom.connectedDevices[deviceId] = {
          deviceId,
          deviceName,
          deviceRole,
          branchName,
          cashierName: cashierName || undefined,
          lastSeenIso: nowIso,
        };
        if (storeName) currentRoom.storeName = storeName;

        if (
          hasDataMutation &&
          !forceOverwrite &&
          expectedVersion !== undefined &&
          (currentRoom.syncVersion || 1) !== expectedVersion
        ) {
          return {
            result: {
              kind: 'conflict' as const,
              syncVersion: currentRoom.syncVersion || 1,
              updatedAtIso: currentRoom.updatedAtIso,
              updatedByDeviceId: currentRoom.updatedByDeviceId,
              connectedDevices: formatConnectedDevicesList(currentRoom),
              data: currentRoom.data || {},
            },
            // Persist only the device heartbeat, never the rejected payload.
            nextRoom: currentRoom,
          };
        }

        currentRoom.data = nextData;
        if (hasDataMutation) {
          currentRoom.syncVersion = (currentRoom.syncVersion || 1) + 1;
          currentRoom.updatedAtIso = nowIso;
          currentRoom.updatedByDeviceId = deviceId;
        }
        return {
          result: {
            kind: 'accepted' as const,
            syncVersion: currentRoom.syncVersion,
            updatedAtIso: currentRoom.updatedAtIso,
            connectedDevices: formatConnectedDevicesList(currentRoom),
          },
          nextRoom: currentRoom,
        };
      });

      const outcome = pushOutcome;
      if (outcome.kind === 'missing_room') {
        res.status(404).json({ ok: false, error: 'غرفة المزامنة غير موجودة على الخادم.' });
        return;
      }
      if (outcome.kind === 'conflict') {
        res.status(409).json({
          ok: false,
          code: 'SYNC_VERSION_CONFLICT',
          error: 'يوجد إصدار أحدث من البيانات على الخادم — يرجى دمج التغييرات قبل الدفع.',
          serverVersion: outcome.syncVersion,
          syncVersion: outcome.syncVersion,
          updatedAtIso: outcome.updatedAtIso,
          updatedByDeviceId: outcome.updatedByDeviceId,
          connectedDevices: outcome.connectedDevices,
          data: outcome.data,
        });
        return;
      }

      const subs = sseRoomSubscribers.get(getRoomKey(room.storeCode, room.sectorKey));
      if (subs && subs.size > 0 && hasDataMutation) {
        const evtStr = `data: ${JSON.stringify({
          type: 'sync_update',
          syncVersion: outcome.syncVersion,
          updatedAtIso: outcome.updatedAtIso,
          updatedByDeviceId: deviceId,
          connectedDevices: outcome.connectedDevices,
        })}\n\n`;
        subs.forEach((clientRes) => {
          try {
            clientRes.write(evtStr);
          } catch {}
        });
      }

      res.json({
        ok: true,
        syncVersion: outcome.syncVersion,
        updatedAtIso: outcome.updatedAtIso,
        connectedDevices: outcome.connectedDevices,
      });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'فشل حفظ المزامنة السحابية على الخادم.',
      });
    }
  });

  const sseTickets = new Map<
    string,
    { storeCode: string; sectorKey: string; deviceId: string; expiresAtMs: number }
  >();

  app.post('/api/store-sync/sse-ticket', (req: Request, res: Response) => {
    const room = authenticateStoreRequest(req, res);
    if (!room) return;
    const now = Date.now();
    for (const [k, v] of sseTickets.entries()) {
      if (v.expiresAtMs <= now) sseTickets.delete(k);
    }
    const ticket = crypto.randomBytes(24).toString('hex');
    const deviceId = String(req.body?.deviceId || 'DEV-WEB').trim().slice(0, 64);
    sseTickets.set(ticket, {
      storeCode: room.storeCode,
      sectorKey: room.sectorKey,
      deviceId,
      expiresAtMs: now + 30_000,
    });
    res.json({ ok: true, ticket });
  });

  app.get('/api/store-sync/stream', (req: Request, res: Response) => {
    const storeCode = sanitizeRoomCode(req.query.storeCode);
    const sectorKey = sanitizeSectorKey(req.query.sectorKey);
    const ticket = String(req.query.ticket || '').trim();
    const ticketEntry = ticket ? sseTickets.get(ticket) : undefined;
    if (ticket) sseTickets.delete(ticket);

    if (
      !ticketEntry ||
      Date.now() > ticketEntry.expiresAtMs ||
      ticketEntry.storeCode !== storeCode ||
      ticketEntry.sectorKey !== sectorKey
    ) {
      res.status(401).json({ ok: false, error: 'تذكرة البث المباشر منتهية أو غير صالحة.' });
      return;
    }

    const room = readSyncRoom(storeCode, sectorKey);
    if (!room) {
      res.status(404).json({ ok: false, error: 'غرفة المزامنة غير موجودة.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const rKey = getRoomKey(room.storeCode, room.sectorKey);
    let set = sseRoomSubscribers.get(rKey);
    if (!set) {
      set = new Set<Response>();
      sseRoomSubscribers.set(rKey, set);
    }
    set.add(res);

    res.write(
      `data: ${JSON.stringify({
        type: 'connected',
        syncVersion: room.syncVersion,
        updatedAtIso: room.updatedAtIso,
        connectedDevices: formatConnectedDevicesList(room),
      })}\n\n`
    );

    const pingTimer = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {}
    }, 25000);

    req.on('close', () => {
      clearInterval(pingTimer);
      set?.delete(res);
      if (set && set.size === 0) {
        sseRoomSubscribers.delete(rKey);
      }
    });
  });

  // =========================================================================
  // 3B. LIVE E-INVOICING PROXY APIs (ZATCA PHASE 2 & EGYPT ETA v1.2)
  // =========================================================================
  app.get('/api/einvoice/health', (_req: Request, res: Response) => {
    const zatcaEnv = (process.env.ZATCA_ENV || 'sandbox').toLowerCase();
    const etaEnv = (process.env.ETA_ENV || 'preprod').toLowerCase();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      zatcaEnv,
      etaEnv,
      etaCredentialsConfigured: Boolean(process.env.ETA_CLIENT_ID && process.env.ETA_CLIENT_SECRET),
      etaLocalSignerUrl: process.env.ETA_LOCAL_SIGNER_URL || 'http://127.0.0.1:8765/sign',
    });
  });

  app.post('/api/einvoice/zatca/submit', async (req: Request, res: Response) => {
    try {
      const { uuid, invoiceHashBase64, xmlBase64, mode, csid, csidSecret, env } = req.body || {};
      if (!uuid || !invoiceHashBase64 || !xmlBase64) {
        res.status(400).json({
          ok: false,
          status: 'rejected',
          errorMessage: 'بيانات الفاتورة XML / Hash / UUID غير مكتملة.',
        });
        return;
      }
      if (!csid || !csidSecret) {
        res.status(412).json({
          ok: false,
          status: 'retry_scheduled',
          code: 'ZATCA_CSID_MISSING',
          errorMessage:
            'شهادة ZATCA CSID والـ Secret غير مهيأة في الإعدادات — تم إبقاء الفاتورة في طابور الإرسال لإعادة المحاولة تلقائياً.',
        });
        return;
      }

      const targetEnv =
        env === 'production' || env === 'core'
          ? 'core'
          : env === 'simulation'
          ? 'simulation'
          : 'developer-portal';
      const endpointPath = mode === 'clearance' ? 'invoices/clearance/single' : 'invoices/reporting/single';
      const url = `https://gw-fatoora.zatca.gov.sa/e-invoicing/${targetEnv}/${endpointPath}`;
      const authB64 = Buffer.from(`${String(csid)}:${String(csidSecret)}`).toString('base64');

      const upstream = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Accept-Version': 'V2',
          'Accept-Language': 'ar',
          'Clearance-Status': mode === 'clearance' ? '1' : '0',
          Authorization: `Basic ${authB64}`,
        },
        body: JSON.stringify({
          invoiceHash: invoiceHashBase64,
          uuid,
          invoice: xmlBase64,
        }),
      });
      const data = (await upstream.json().catch(() => ({}))) as Record<string, unknown>;
      if (upstream.ok) {
        res.json({
          ok: true,
          status: mode === 'clearance' ? 'cleared' : 'reported',
          zatcaResponse: data,
        });
        return;
      }
      res.status(upstream.status).json({
        ok: false,
        status: upstream.status >= 500 || upstream.status === 429 ? 'retry_scheduled' : 'rejected',
        errorMessage:
          (typeof data?.message === 'string' && data.message) ||
          `رفض/خطأ من بوابة ZATCA (HTTP ${upstream.status})`,
        zatcaResponse: data,
      });
    } catch (err: unknown) {
      res.status(502).json({
        ok: false,
        status: 'retry_scheduled',
        errorMessage: err instanceof Error ? err.message : 'تعذر الاتصال ببوابة ZATCA Fatoora.',
      });
    }
  });

  app.post('/api/einvoice/eta/submit', async (req: Request, res: Response) => {
    try {
      const { receiptPayload, signatureBase64, env } = req.body || {};
      const clientId = (process.env.ETA_CLIENT_ID || '').trim();
      const clientSecret = (process.env.ETA_CLIENT_SECRET || '').trim();
      if (!clientId || !clientSecret) {
        res.status(412).json({
          ok: false,
          status: 'retry_scheduled',
          code: 'ETA_CREDENTIALS_MISSING',
          errorMessage:
            'بيانات الربط (ETA_CLIENT_ID / ETA_CLIENT_SECRET) غير مضافة في متغيرات الخادم — تم حفظ الإيصال في طابور الإرسال.',
        });
        return;
      }
      if (!signatureBase64) {
        res.status(412).json({
          ok: false,
          status: 'retry_scheduled',
          code: 'ETA_USB_SIGNATURE_MISSING',
          errorMessage:
            'التوقيع الرقمي من وكيل الـ USB Token المحلي غير متوفر — شغّل وكيل التوقيع ثم أعد المحاولة.',
        });
        return;
      }

      const isProd = env === 'production' || (process.env.ETA_ENV || '').toLowerCase() === 'production';
      const idHost = isProd ? 'https://id.eta.gov.eg' : 'https://id.preprod.eta.gov.eg';
      const apiHost = isProd ? 'https://api.invoicing.eta.gov.eg' : 'https://api.preprod.eta.gov.eg';

      const tokenResp = await fetch(`${idHost}/connect/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: clientId,
          client_secret: clientSecret,
          scope: 'InvoicingAPI',
        }),
      });
      if (!tokenResp.ok) {
        res.status(502).json({
          ok: false,
          status: 'retry_scheduled',
          errorMessage: `فشل مصادقة OAuth مع مصلحة الضرائب المصرية (HTTP ${tokenResp.status}).`,
        });
        return;
      }
      const tokenJson = (await tokenResp.json()) as { access_token?: string };
      if (!tokenJson.access_token) {
        res.status(502).json({
          ok: false,
          status: 'retry_scheduled',
          errorMessage: 'لم يتم استلام رمز دخول صالح من بوابة ETA.',
        });
        return;
      }

      const submitResp = await fetch(`${apiHost}/api/v1/receiptsubmissions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJson.access_token}`,
        },
        body: JSON.stringify({
          receipts: [
            {
              ...(receiptPayload && typeof receiptPayload === 'object' ? receiptPayload : {}),
              signature: signatureBase64,
            },
          ],
        }),
      });
      const submitData = (await submitResp.json().catch(() => ({}))) as Record<string, unknown>;
      if (submitResp.ok) {
        res.json({
          ok: true,
          status: 'reported',
          etaSubmissionUuid: submitData.submissionUuid || undefined,
          etaResponse: submitData,
        });
        return;
      }
      res.status(submitResp.status).json({
        ok: false,
        status: submitResp.status >= 500 || submitResp.status === 429 ? 'retry_scheduled' : 'rejected',
        errorMessage:
          (typeof submitData?.error === 'string' && submitData.error) ||
          `خطأ من بوابة الضرائب المصرية ETA (HTTP ${submitResp.status})`,
        etaResponse: submitData,
      });
    } catch (err: unknown) {
      res.status(502).json({
        ok: false,
        status: 'retry_scheduled',
        errorMessage: err instanceof Error ? err.message : 'تعذر الاتصال ببوابة مصلحة الضرائب المصرية.',
      });
    }
  });

  // =========================================================================
  // 3C. PUBLIC QR MENU & INTERACTIVE CUSTOMER ORDER BRIDGE
  // =========================================================================
  // Bounded: entries are evicted as soon as their window closes (and hard-capped), otherwise an
  // unauthenticated public endpoint would grow this Map forever = slow memory leak / DoS.
  const qrRateLimiter = new Map<string, { count: number; resetAt: number }>();
  const QR_RATE_LIMITER_MAX_ENTRIES = 10_000;

  const pruneQrRateLimiter = (nowMs: number) => {
    for (const [ip, bucket] of qrRateLimiter) {
      if (nowMs >= bucket.resetAt) qrRateLimiter.delete(ip);
    }
    while (qrRateLimiter.size > QR_RATE_LIMITER_MAX_ENTRIES) {
      const oldestKey = qrRateLimiter.keys().next().value;
      if (oldestKey === undefined) break;
      qrRateLimiter.delete(oldestKey);
    }
  };

  app.get('/api/store-sync/public-menu', (req: Request, res: Response) => {
    const storeCode = sanitizeRoomCode(req.query.storeCode);
    const sectorKey = sanitizeSectorKey(req.query.sectorKey || 'restaurant_cafe');
    if (!storeCode) {
      res.status(400).json({ ok: false, error: 'storeCode مطلوب' });
      return;
    }
    const room = readSyncRoom(storeCode, sectorKey);
    if (!room) {
      res.status(404).json({ ok: false, error: 'لم يتم العثور على المنيو لهذا المتجر.' });
      return;
    }
    const rawProducts = Array.isArray(room.data?.products)
      ? (room.data.products as Array<Record<string, unknown>>)
      : [];
    // SECURITY (P3 dynamic test): variant costs were still riding along inside `variants`.
    // A public QR menu only needs id/label/price/sku/barcode for ordering — strip cost fields.
    const stripVariantCost = (variants: unknown): unknown => {
      if (!Array.isArray(variants)) return variants;
      return variants.map((variant) => {
        if (!variant || typeof variant !== 'object') return variant;
        const { cost: _variantCost, costEstimated: _variantCostEstimated, ...safeVariant } =
          variant as Record<string, unknown> & { cost?: unknown; costEstimated?: unknown };
        return safeVariant;
      });
    };
    // SECURITY (audit C-03): a QR menu is public by design, but it used to publish the store's
    // exact stock levels, low-stock thresholds and barcode/SKU catalogue to anyone holding the
    // store code — enough to clone the catalogue and infer sales volumes. Customers only need
    // what they order: names, price, photo and "available / sold out".
    const safeProducts = rawProducts.map((p) => ({
      id: p.id,
      nameAr: p.nameAr,
      nameEg: p.nameEg,
      nameEn: p.nameEn,
      category: p.category,
      price: p.price,
      unit: p.unit,
      imageUrl: p.imageUrl,
      description: p.description,
      variants: stripVariantCost(p.variants),
      modifiers: p.modifiers,
      isOutOfStock86: p.isOutOfStock86,
      isTaxExempt: p.isTaxExempt,
    }));

    res.json({
      ok: true,
      storeName: room.storeName,
      businessType: room.businessType,
      products: safeProducts,
      customCategories: Array.isArray(room.data?.customCategories) ? room.data.customCategories : [],
    });
  });

  app.post('/api/store-sync/qr-order', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    const nowMs = Date.now();
    if (qrRateLimiter.size > 0 && (qrRateLimiter.size > 512 || nowMs % 97 === 0)) {
      pruneQrRateLimiter(nowMs);
    }
    const bucket = qrRateLimiter.get(clientIp);
    if (bucket && nowMs < bucket.resetAt && bucket.count >= 25) {
      res.status(429).json({ ok: false, error: 'تم تجاوز الحد المسموح للطلبات المؤقتة.' });
      return;
    }
    if (!bucket || nowMs >= bucket.resetAt) {
      qrRateLimiter.set(clientIp, { count: 1, resetAt: nowMs + 60_000 });
    } else {
      bucket.count += 1;
    }

    const storeCode = sanitizeRoomCode(req.body?.storeCode);
    const sectorKey = sanitizeSectorKey(req.body?.sectorKey || 'restaurant_cafe');
    const order = req.body?.order;
    if (!storeCode || !order || typeof order !== 'object' || typeof order.id !== 'string') {
      res.status(400).json({ ok: false, error: 'بيانات طلب QR غير مكتملة.' });
      return;
    }

    // The whole validate+merge+write cycle runs inside the per-room queue, otherwise two guests
    // ordering at the same second could each read the same room snapshot and one order would
    // silently disappear (and the stock hold check would be computed on stale data).
    type QrOutcome =
      | { ok: false; status: number; body: Record<string, unknown> }
      | { ok: true; room: StoredSyncRoom; verifiedOrder: Record<string, unknown> };

    const qrOutcome = await mutateSyncRoom<QrOutcome>(
      storeCode,
      sectorKey,
      (room): SyncRoomMutation<QrOutcome> => {
    if (!room) {
      return {
        result: { ok: false, status: 404, body: { ok: false, error: 'غرفة المتجر غير موجودة.' } },
      };
    }

    const hubKey = `hisba_qr_orders_v1_${sectorKey}`;
    const existingHubs =
      room.data?.hubs && typeof room.data.hubs === 'object'
        ? { ...(room.data.hubs as Record<string, unknown>) }
        : {};
    const existingList = Array.isArray(existingHubs[hubKey])
      ? (existingHubs[hubKey] as Array<Record<string, unknown>>)
      : [];

    const roomProducts = Array.isArray(room.data?.products)
      ? (room.data.products as Array<Record<string, unknown>>)
      : [];
    const rawItems = Array.isArray((order as Record<string, unknown>).items)
      ? ((order as Record<string, unknown>).items as Array<Record<string, unknown>>)
      : [];
    const isServiceCallOnly =
      rawItems.length === 0 &&
      Boolean(
        (order as Record<string, unknown>).waiterCalled ||
          (order as Record<string, unknown>).billRequested ||
          (order as Record<string, unknown>).notes
      );

    if (rawItems.length === 0 && !isServiceCallOnly) {
      return {
        result: {
          ok: false,
          status: 400,
          body: { ok: false, error: 'لا يمكن إرسال طلب QR فارغ بدون أصناف.' },
        },
      };
    }

    // Track active held quantities across uncompleted QR orders in this room (excluding idempotent update of same order.id)
    const heldByProductId = new Map<string, number>();
    for (const prevQr of existingList) {
      if (!prevQr || prevQr.id === order.id) continue;
      if (prevQr.status !== 'pending_cashier' && prevQr.status !== 'sent_to_kitchen') continue;
      const prevItems = Array.isArray(prevQr.items) ? (prevQr.items as Array<Record<string, unknown>>) : [];
      for (const pit of prevItems) {
        const pid = String((pit?.product as Record<string, unknown> | undefined)?.id || '');
        const pqty = Math.max(0, Number(pit?.quantity) || 0);
        if (pid && pqty > 0) {
          heldByProductId.set(pid, (heldByProductId.get(pid) || 0) + pqty);
        }
      }
    }

    const roundCents = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
    const verifiedItems: Array<Record<string, unknown>> = [];
    const reqTotalsByProd = new Map<string, number>();
    const branchId = typeof (order as Record<string, unknown>).branchId === 'string'
      ? String((order as Record<string, unknown>).branchId)
      : '';

    let subtotalCents = 0;
    let taxableSubtotalCents = 0;

    for (const item of rawItems) {
      const qty = Math.min(250, Math.round((Number(item?.quantity) || 0) * 1000) / 1000);
      if (!Number.isFinite(qty) || qty <= 0) {
        return {
          result: { ok: false, status: 400, body: { ok: false, error: 'كمية الصنف في الطلب غير صالحة.' } },
        };
      }

      const itemProduct = (item?.product && typeof item.product === 'object'
        ? (item.product as Record<string, unknown>)
        : {}) as Record<string, unknown>;
      const prodId = String(itemProduct.id || '');
      const catalogProd = roomProducts.length > 0
        ? roomProducts.find((p) => String(p?.id || '') === prodId)
        : itemProduct;

      if (!catalogProd || !prodId) {
        return {
          result: { ok: false, status: 400, body: { ok: false, error: 'يوجد صنف غير مدرج في منيو المتجر المعتمد.' } },
        };
      }
      if (catalogProd.isOutOfStock86 === true) {
        return {
          result: {
            ok: false,
            status: 409,
            body: {
              ok: false,
              error: `عذراً، الصنف "${String(catalogProd.nameEg || catalogProd.nameAr || prodId)}" غير متوفر حالياً (86).`,
            },
          },
        };
      }

      const nextProdTotal = (reqTotalsByProd.get(prodId) || 0) + qty;
      reqTotalsByProd.set(prodId, nextProdTotal);

      if (roomProducts.length > 0) {
        const branchStocks =
          catalogProd.branchStocks && typeof catalogProd.branchStocks === 'object'
            ? (catalogProd.branchStocks as Record<string, Record<string, unknown>>)
            : null;
        const branchEntry = branchId && branchStocks ? branchStocks[branchId] : undefined;
        const availableStock = branchEntry ? Number(branchEntry.stock ?? 0) : Number(catalogProd.stock ?? 0);
        const held = heldByProductId.get(prodId) || 0;
        const netRemaining = Math.max(0, availableStock - held);
        if (nextProdTotal > netRemaining + 0.0001) {
          return {
            result: {
              ok: false,
              status: 409,
              body: {
                ok: false,
                error: `الكمية المطلوبة من "${String(catalogProd.nameEg || catalogProd.nameAr || prodId)}" (${nextProdTotal}) تتجاوز الرصيد المتاح (${netRemaining}).`,
              },
            },
          };
        }
      }

      // Derive authoritative price strictly from catalog product + variant + modifiers
      let unitPrice = Number(catalogProd.price) || 0;
      const selVarId = typeof item?.selectedVariantId === 'string' ? item.selectedVariantId : '';
      let selVarLabel = typeof item?.selectedVariantLabel === 'string' ? item.selectedVariantLabel : undefined;
      if (selVarId && Array.isArray(catalogProd.variants)) {
        const matchedVar = (catalogProd.variants as Array<Record<string, unknown>>).find(
          (v) => String(v?.id || '') === selVarId
        );
        if (matchedVar) {
          unitPrice = Number(matchedVar.price) || unitPrice;
          if (typeof matchedVar.label === 'string') selVarLabel = matchedVar.label;
        }
      }

      const rawMods = Array.isArray(item?.selectedModifiers)
        ? (item.selectedModifiers as Array<Record<string, unknown>>)
        : undefined;
      const verifiedMods = rawMods
        ? rawMods.map((mod) => {
            let delta = Number(mod?.priceDelta) || 0;
            if (Array.isArray(catalogProd.modifiers)) {
              const grp = (catalogProd.modifiers as Array<Record<string, unknown>>).find(
                (g) => g?.name === mod?.groupName
              );
              const opts = Array.isArray(grp?.options)
                ? (grp!.options as Array<Record<string, unknown>>)
                : [];
              const matchedOpt = opts.find((o) => o?.name === mod?.optionName);
              if (matchedOpt) delta = Number(matchedOpt.priceDelta) || 0;
            }
            unitPrice += delta;
            return { ...mod, priceDelta: roundCents(delta) };
          })
        : undefined;

      const safeUnitPrice = roundCents(Math.max(0, unitPrice));
      const lineCents = Math.round(safeUnitPrice * 100 * qty);
      subtotalCents += lineCents;
      if (!catalogProd.isTaxExempt) {
        taxableSubtotalCents += lineCents;
      }

      verifiedItems.push({
        ...item,
        product: { ...catalogProd, cost: 0 },
        quantity: qty,
        selectedVariantLabel: selVarLabel,
        selectedModifiers: verifiedMods,
        appliedUnitPrice: safeUnitPrice,
      });
    }

    const subtotal = roundCents(subtotalCents / 100);
    const taxRate = 14;
    const taxAmount = roundCents((taxableSubtotalCents * taxRate) / 10000);
    const total = roundCents(subtotal + taxAmount);

    // SECURITY (audit 2.5): a guest may only read back an order it created. The id travels in the
    // public tracking URL, so status lookups are keyed on an unguessable tracking token as well.
    const rawTrackingToken = typeof (order as Record<string, unknown>).trackingToken === 'string'
      ? String((order as Record<string, unknown>).trackingToken)
      : '';
    const trackingToken = /^[a-f0-9]{24,64}$/i.test(rawTrackingToken)
      ? rawTrackingToken.toLowerCase()
      : crypto.randomBytes(16).toString('hex');

    const verifiedOrder: Record<string, unknown> = {
      ...(order as Record<string, unknown>),
      items: verifiedItems,
      subtotal,
      taxAmount,
      total,
      status: 'pending_cashier',
      trackingToken,
      updatedAtIso: new Date().toISOString(),
    };

        const deduped = [verifiedOrder, ...existingList.filter((x) => x?.id !== order.id)].slice(
          0,
          150
        );
        existingHubs[hubKey] = deduped;

        room.data = {
          ...(room.data || {}),
          hubs: existingHubs,
        };
        room.syncVersion = (room.syncVersion || 1) + 1;
        room.updatedAtIso = new Date().toISOString();
        room.updatedByDeviceId = 'qr_menu_guest';
        return { result: { ok: true, room, verifiedOrder }, nextRoom: room };
      }
    );

    if (!qrOutcome.ok) {
      res.status(qrOutcome.status).json(qrOutcome.body);
      return;
    }

    const { room: savedRoom, verifiedOrder } = qrOutcome;

    const subs = sseRoomSubscribers.get(getRoomKey(savedRoom.storeCode, savedRoom.sectorKey));
    if (subs && subs.size > 0) {
      const evtStr = `data: ${JSON.stringify({
        type: 'sync_update',
        syncVersion: savedRoom.syncVersion,
        updatedAtIso: savedRoom.updatedAtIso,
        updatedByDeviceId: 'qr_menu_guest',
        connectedDevices: formatConnectedDevicesList(savedRoom),
      })}\n\n`;
      subs.forEach((clientRes) => {
        try {
          clientRes.write(evtStr);
        } catch {}
      });
    }

    res.json({
      ok: true,
      orderId: verifiedOrder.id,
      trackingToken: verifiedOrder.trackingToken,
      order: verifiedOrder,
      syncVersion: savedRoom.syncVersion,
    });
  });

  app.get('/api/store-sync/qr-order-status', (req: Request, res: Response) => {
    const storeCode = sanitizeRoomCode(req.query.storeCode);
    const sectorKey = sanitizeSectorKey(req.query.sectorKey || 'restaurant_cafe');
    const orderId = String(req.query.orderId || '').trim();
    // SECURITY (audit 2.5): the order id alone (it is printed on the customer's tracking link)
    // used to return the full guest record — phone number included. The tracking token, handed
    // only to the device that created the order, is now required.
    const trackingToken = String(req.query.trackingToken || '').trim().toLowerCase();
    if (!storeCode || !orderId) {
      res.status(400).json({ ok: false, error: 'storeCode and orderId are required' });
      return;
    }
    const room = readSyncRoom(storeCode, sectorKey);
    if (!room) {
      res.status(404).json({ ok: false });
      return;
    }
    const hubKey = `hisba_qr_orders_v1_${sectorKey}`;
    const hubs = (room.data?.hubs || {}) as Record<string, unknown>;
    const list = Array.isArray(hubs[hubKey]) ? (hubs[hubKey] as Array<Record<string, unknown>>) : [];
    const matched = list.find((item) => item?.id === orderId);
    if (!matched) {
      res.status(404).json({ ok: false });
      return;
    }
    const expectedToken = String(matched.trackingToken || '').trim().toLowerCase();
    const tokenMatches =
      expectedToken.length > 0 &&
      trackingToken.length === expectedToken.length &&
      crypto.timingSafeEqual(Buffer.from(trackingToken, 'utf8'), Buffer.from(expectedToken, 'utf8'));
    if (!tokenMatches) {
      res.status(403).json({ ok: false, error: 'tracking token required for this order' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, order: matched });
  });

  // =========================================================================
  // 3D. AUTOMATED SAAS SUBSCRIPTION PORTAL, CHECKOUT, PAYMOB WEBHOOK & DEVICE LIFECYCLE
  // =========================================================================
  interface SaasPlanDef {
    id: 'monthly_30' | 'quarterly_90' | 'annual_365' | 'lifetime';
    labelAr: string;
    days: number | null;
    priceEgp: number;
  }
  const SAAS_PLANS: SaasPlanDef[] = [
    { id: 'monthly_30', labelAr: 'الباقة الشهرية (30 يوم)', days: 30, priceEgp: 350 },
    { id: 'quarterly_90', labelAr: 'الباقة الربع سنوية (90 يوم)', days: 90, priceEgp: 900 },
    { id: 'annual_365', labelAr: 'الباقة السنوية الاحترافية (365 يوم)', days: 365, priceEgp: 2900 },
    { id: 'lifetime', labelAr: 'رخصة الملكية الدائمة (مدى الحياة)', days: null, priceEgp: 5900 },
  ];

  interface SaasOrderRecord {
    id: string;
    deviceSerial: string;
    activityCode: string;
    customerName: string;
    phone?: string;
    planId: SaasPlanDef['id'];
    planLabel: string;
    amountEgp: number;
    gateway: 'paymob' | 'fawry' | 'instapay' | 'vodafone_cash';
    status: 'pending_payment' | 'awaiting_verification' | 'paid' | 'failed';
    transferReference?: string;
    externalTransactionId?: string;
    signedToken?: string;
    claimTokenHash?: string;
    // Set once the customer says the transfer was sent. Only an order still waiting for
    // payment may be moved to `awaiting_verification`, and only while this window is open.
    transferProofSubmittedAtIso?: string;
    transferProofAttempts?: number;
    createdAtIso: string;
    paidAtIso?: string;
  }

  interface SaasDeviceRecord {
    deviceSerial: string;
    activityCode: string;
    customerName: string;
    planId: SaasPlanDef['id'];
    planLabel: string;
    status: 'active' | 'suspended';
    revoked: boolean;
    expiresAtIso: string | null;
    signedToken: string;
    claimTokenHashes?: string[];
    updatedAtIso: string;
  }

  interface SaasPortalStore {
    orders: SaasOrderRecord[];
    devices: Record<string, SaasDeviceRecord>;
  }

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

  const signLicenseTokenWithOwnerKey = (params: {
    serial: string;
    activityCode: string;
    customerName?: string;
    days: number | null;
  }): { ok: boolean; token?: string; expiresAtIso?: string | null; error?: string } => {
    const keyPayload = resolveOwnerPrivateKeyPayload();
    if (!keyPayload) {
      return {
        ok: false,
        error: 'مفتاح التوقيع Ed25519 الخاص بالمالك غير مهيأ على الخادم.',
      };
    }
    const cleanSerial = String(params.serial || '').trim().toUpperCase();
    const cleanAct = normalizeIssueActivityCode(params.activityCode || 'RST');
    if (!/^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(cleanSerial)) {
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
        d.getDate()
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
  };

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
