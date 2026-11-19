import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { build as viteBuild, createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OWNER_ALLOWED_EMAIL = 'engmohnabil1@gmail.com';
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const PRIVATE_VAULT_DIR = path.resolve(__dirname, 'private-vault');
const CORE_TEMPLATE_BIN_PATH = path.join(PRIVATE_VAULT_DIR, 'hesba-core-tpl.bin');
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
    if (u.email.toLowerCase() !== OWNER_ALLOWED_EMAIL) return null;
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

let pendingCoreBuild: Promise<void> | null = null;

async function ensurePrivateCoreTemplateBuilt(): Promise<string> {
  if (fs.existsSync(CORE_TEMPLATE_BIN_PATH)) {
    return CORE_TEMPLATE_BIN_PATH;
  }
  if (!pendingCoreBuild) {
    pendingCoreBuild = (async () => {
      try {
        process.env.HESBA_BUILDING_ERP_CORE = '1';
        await viteBuild({
          root: __dirname,
          logLevel: 'warn',
        });
      } finally {
        delete process.env.HESBA_BUILDING_ERP_CORE;
        pendingCoreBuild = null;
      }
    })();
  }
  await pendingCoreBuild;
  if (!fs.existsSync(CORE_TEMPLATE_BIN_PATH)) {
    throw new Error('تعذر بناء قالب النظام المحمي داخل private-vault');
  }
  return CORE_TEMPLATE_BIN_PATH;
}

// ===========================================================================
// HARDWARE PROXY HARDENING
// ===========================================================================
//
// The hardware proxy exists so the browser based POS can reach devices that
// sit on the shop LAN (receipt printer, biometric reader, access controller)
// when the browser itself cannot reach them.
//
// Left open it is a "write arbitrary bytes to any host this server can reach"
// endpoint, and the server listens on 0.0.0.0. Four rules apply:
//
//   1. LOCALHOST ONLY by default. The POS browser runs on the same machine as
//      this server, so a legitimate request always arrives from loopback.
//      Set HESBA_HARDWARE_ALLOW_LAN=1 to allow a second till on the shop
//      network to print.
//   2. TARGET ALLOWLIST. Only private LAN ranges are reachable. Loopback,
//      link-local (169.254.169.254 is the cloud metadata endpoint) and public
//      addresses are refused, so the proxy cannot be pointed at this server,
//      at cloud metadata, or at the internet.
//   3. PORT ALLOWLIST for the write endpoint. Only printer ports.
//   4. SIZE AND RATE LIMITS. A receipt is a few kilobytes, not four megabytes.

const HARDWARE_ALLOW_LAN = process.env.HESBA_HARDWARE_ALLOW_LAN === '1';
const HARDWARE_MAX_PRINT_BYTES = 64 * 1024;
const HARDWARE_WINDOW_MS = 10_000;
const HARDWARE_MAX_PER_WINDOW = 120;

const PRINTER_PORTS = new Set([9100, 9101, 515, 4000]);

const hardwareHits = new Map<string, number[]>();

/** Only private LAN IPv4 ranges are reachable targets. */
function isPrivateLanIPv4(ip: string): boolean {
  const m = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

function isLoopbackAddress(addr: string | undefined): boolean {
  if (!addr) return false;
  const ip = addr.replace(/^::ffff:/, '');
  return ip === '::1' || ip === '127.0.0.1' || ip.startsWith('127.');
}

/** Reject a request that did not come from this machine. */
function requireLocalOrigin(req: Request, res: Response, next: NextFunction): void {
  if (!HARDWARE_ALLOW_LAN && !isLoopbackAddress(req.socket?.remoteAddress)) {
    res.status(403).json({
      ok: false,
      error:
        'طلب العتاد مرفوض: هذا الوصل يعمل من الجهاز نفسه فقط. ' +
        'لتفعيل جهاز ثانٍ على الشبكة استخدم HESBA_HARDWARE_ALLOW_LAN=1.',
    });
    return;
  }
  next();
}

/** Simple fixed-window rate limit, per client address. */
function hardwareRateLimit(req: Request, res: Response, next: NextFunction): void {
  const key = String(req.socket?.remoteAddress || 'unknown');
  const now = Date.now();
  const hits = (hardwareHits.get(key) || []).filter((t) => now - t < HARDWARE_WINDOW_MS);
  if (hits.length >= HARDWARE_MAX_PER_WINDOW) {
    res.status(429).json({ ok: false, error: 'طلبات عتاد كثيرة جدًا، انتظر قليلًا.' });
    return;
  }
  hits.push(now);
  hardwareHits.set(key, hits);
  next();
}

/**
 * Validate the destination of a hardware call.
 * Returns the normalised target or writes the error response and returns null.
 */
function resolveHardwareTarget(
  req: Request,
  res: Response,
  allowedPorts: Set<number> | null
): { ip: string; port: number } | null {
  const ip = String(req.body?.ip || '').trim();
  const port = Number(req.body?.port) || 0;

  if (!ip || !/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
    res.status(400).json({ ok: false, error: 'عنوان الجهاز مطلوب (IPv4).' });
    return null;
  }
  if (!isPrivateLanIPv4(ip)) {
    res.status(403).json({
      ok: false,
      error: 'عنوان خارج الشبكة المحلية — مرفوض.',
    });
    return null;
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    res.status(400).json({ ok: false, error: 'منفذ غير صالح.' });
    return null;
  }
  if (allowedPorts && !allowedPorts.has(port)) {
    res.status(403).json({
      ok: false,
      error: `المنفذ ${port} غير مسموح لهذا الجهاز.`,
    });
    return null;
  }
  return { ip, port };
}


async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '4mb' }));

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
      '/hesba-official-website.html',
      '/hesba-website-standalone.html',
      '/.git',
      '/.env',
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

  // 2. HARDWARE PROXY API ROUTES (LAN Printer, Biometric, Access Gate)
  // ---- Paymob payment proxy (the API secret never leaves this machine) ----
  app.post('/api/payments/paymob/start', (req: Request, res: Response) => {
    void handlePaymobStart(req, res);
  });
  app.get('/api/payments/paymob/transaction/:id', (req: Request, res: Response) => {
    void handlePaymobTransaction(req, res);
  });
  app.post('/api/payments/paymob/refund', (req: Request, res: Response) => {
    void handlePaymobRefund(req, res);
  });

  app.post(
    '/api/hardware/print-network',
    requireLocalOrigin,
    hardwareRateLimit,
    (req: Request, res: Response) => {
    try {
      const target = resolveHardwareTarget(req, res, PRINTER_PORTS);
      if (!target) return;
      const { ip, port } = target;
      const buffer = Buffer.from(String(req.body?.data || ''), 'base64');
      if (!buffer.length) {
        res.status(400).json({ ok: false, error: 'Invalid IP or payload' });
        return;
      }
      if (buffer.length > HARDWARE_MAX_PRINT_BYTES) {
        res.status(413).json({
          ok: false,
          error: 'حجم بيانات الطباعة أكبر من الحد المسموح.',
        });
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

  app.post(
    '/api/hardware/biometric-test',
    requireLocalOrigin,
    hardwareRateLimit,
    (req: Request, res: Response) => {
    try {
      const target = resolveHardwareTarget(req, res, new Set([4370]));
      if (!target) return;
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

  app.post(
    '/api/hardware/gate-test',
    requireLocalOrigin,
    hardwareRateLimit,
    (req: Request, res: Response) => {
    try {
      const target = resolveHardwareTarget(req, res, new Set([80, 443, 8080, 9000]));
      if (!target) return;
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

// ===========================================================================
// PAYMOB PAYMENT PROXY
// ===========================================================================
//
// The client bundle is a public download, so the Paymob API SECRET key must
// never be in it. Every call that needs the secret is made here, on the shop
// machine, and the browser only ever talks to /api/payments/paymob/*.
//
// The key comes from the environment first (PAYMOB_SECRET_KEY) and falls back
// to the local applet config file. If neither is present the endpoints answer
// with a clear "not configured" error instead of failing at the gateway.

const PAYMOB_API_BASE = 'https://accept.paymob.com/api';

interface PaymobRuntimeConfig {
  secretKey: string;
  username?: string;
  password?: string;
}

function readPaymobRuntimeConfig(): PaymobRuntimeConfig {
  let secretKey = process.env.PAYMOB_SECRET_KEY || '';
  let username = process.env.PAYMOB_USERNAME || '';
  let password = process.env.PAYMOB_PASSWORD || '';
  if (!secretKey) {
    try {
      const raw = fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      secretKey = String(parsed['paymobSecretKey'] || '');
      username = String(parsed['paymobUsername'] || '');
      password = String(parsed['paymobPassword'] || '');
    } catch {
      /* no applet config */
    }
  }
  return { secretKey, username, password };
}

async function paymobAuthToken(cfg: PaymobRuntimeConfig): Promise<string> {
  if (cfg.username && cfg.password) {
    const res = await fetch(`${PAYMOB_API_BASE}/auth/tokens`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: cfg.username, password: cfg.password }),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(
        `فشل تسجيل الدخول إلى Paymob (${res.status}): ${(json['message'] as string) || 'بيانات دخول غير صحيحة'}`
      );
    }
    return (json['token'] as string) || '';
  }
  // The secret key works directly as a bearer token.
  return cfg.secretKey;
}

async function paymobJson<T>(
  path: string,
  init: RequestInit & { token: string }
): Promise<T> {
  const { token, ...rest } = init;
  const res = await fetch(`${PAYMOB_API_BASE}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      ...(rest.headers || {}),
    },
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* not json */
  }
  if (!res.ok) {
    throw new Error(
      `Paymob ${path} فشل (${res.status}): ${((json as Record<string, unknown>)?.['message'] as string) || text.slice(0, 160) || 'خطأ غير معروف'}`
    );
  }
  return json as T;
}

function paymobStatus(tx: Record<string, unknown>): string {
  if (tx['pending'] === true) return 'pending';
  if (tx['success'] === true) return 'completed';
  if (tx['is_refunded'] === true) return 'refunded';
  if (tx['is_voided'] === true) return 'declined';
  if (tx['error_occured'] === true) return 'failed';
  return 'unknown';
}

/**
 * Start a payment: create the order, the payment key and the payment token,
 * then hand the cashier the URL of the hosted payment page.
 */
async function handlePaymobStart(req: Request, res: Response): Promise<void> {
  try {
    const cfg = readPaymobRuntimeConfig();
    if (!cfg.secretKey) {
      res.status(503).json({
        ok: false,
        error: 'بوابة الدفع غير مهيأة: اضبط PAYMOB_SECRET_KEY على السيرفر.',
      });
      return;
    }
    const body = (req.body || {}) as {
      merchantOrderId?: string;
      amountCents?: number;
      items?: Array<{ name: string; amountCents: number; quantity: number }>;
      customer?: Record<string, string>;
      config?: Record<string, unknown>;
      extra?: Record<string, unknown>;
    };
    const amountCents = Math.round(Number(body.amountCents || 0));
    if (!amountCents || amountCents <= 0) {
      res.status(400).json({ ok: false, error: 'المبلغ غير صالح.' });
      return;
    }
    const integrationId = String(body.config?.integrationId || '');
    const iframeId = String(body.config?.iframeId || '');
    const currency = String(body.config?.currency || 'EGP');

    const token = await paymobAuthToken(cfg);

    const order = await paymobJson<{ id: number }>('/ecommerce/orders', {
      method: 'POST',
      token,
      body: JSON.stringify({
        delivery_needed: false,
        amount_cents: amountCents,
        currency,
        merchant_order_id: body.merchantOrderId || `hesba-${Date.now()}`,
        items: (body.items || []).map((it) => ({
          name: it.name,
          amount_cents: it.amountCents,
          quantity: it.quantity,
        })),
      }),
    });

    const billing = {
      first_name: body.customer?.firstName || 'عميل',
      last_name: body.customer?.lastName || 'حِسبة',
      email: body.customer?.email || 'billing@hesbapos.local',
      phone_number: body.customer?.phoneNumber || '+201000000000',
      apartment: 'NA',
      street: 'NA',
      building: 'NA',
      shipping_method: 'NA',
      postal_code: 'NA',
      city: 'NA',
      country: 'EG',
      state: 'NA',
    };

    const paymentKey = await paymobJson<{ token: string }>('/acceptance/payment_keys', {
      method: 'POST',
      token,
      body: JSON.stringify({
        amount_cents: amountCents,
        expiration: 3600,
        order_id: order.id,
        billing_data: billing,
        currency,
        integration_id: Number(integrationId) || integrationId,
        extra: body.extra || {},
      }),
    });

    const paymentToken = await paymobJson<{ token: string }>('/acceptance/payment_tokens', {
      method: 'POST',
      token,
      body: JSON.stringify({ payment_key: paymentKey.token }),
    });

    const redirectUrl = `https://accept.paymob.com/api/acceptance/iframes/${encodeURIComponent(
      iframeId
    )}?payment_token=${encodeURIComponent(paymentToken.token)}`;

    res.json({
      ok: true,
      redirectUrl,
      transaction: {
        id: '',
        orderId: String(order.id),
        amountCents,
        currency,
        status: 'pending',
        merchantOrderId: body.merchantOrderId || '',
      },
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر بدء عملية الدفع',
    });
  }
}

async function handlePaymobTransaction(req: Request, res: Response): Promise<void> {
  try {
    const cfg = readPaymobRuntimeConfig();
    if (!cfg.secretKey) {
      res.status(503).json({ ok: false, error: 'بوابة الدفع غير مهيأة.' });
      return;
    }
    const id = req.params.id || '';
    const token = await paymobAuthToken(cfg);
    const tx = await paymobJson<Record<string, unknown>>(
      `/acceptance/transactions/${encodeURIComponent(id)}`,
      { method: 'GET', token }
    );
    res.json({
      ok: true,
      transaction: {
        id: tx['id'] ?? id,
        orderId: tx['order_id'] ?? tx['order'] ?? '',
        amountCents: Number(tx['amount_cents'] || 0),
        currency: String(tx['currency'] || 'EGP'),
        status: paymobStatus(tx),
        sourceData: tx['source_data'] as Record<string, unknown> | undefined,
        isCashPayment: Boolean(tx['is_cash_payment']),
        createdAt: String(tx['created_at'] || ''),
      },
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر جلب حالة العملية',
    });
  }
}

async function handlePaymobRefund(req: Request, res: Response): Promise<void> {
  try {
    const cfg = readPaymobRuntimeConfig();
    if (!cfg.secretKey) {
      res.status(503).json({ ok: false, error: 'بوابة الدفع غير مهيأة.' });
      return;
    }
    const body = (req.body || {}) as {
      transactionId?: string;
      amountCents?: number;
      reason?: string;
    };
    if (!body.transactionId) {
      res.status(400).json({ ok: false, error: 'معرّف العملية مطلوب.' });
      return;
    }
    const token = await paymobAuthToken(cfg);
    const refund = await paymobJson<{ id: number }>('/acceptance/refunds', {
      method: 'POST',
      token,
      body: JSON.stringify({
        transaction_id: body.transactionId,
        amount_cents: body.amountCents,
        reason: body.reason || 'requested_by_customer',
      }),
    });
    res.json({ ok: true, transaction: { id: refund.id, status: 'refunded' } });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'فشل الاسترجاع',
    });
  }
}

  // 3. AUTHENTICATED OWNER VAULT APIs (Strict Firebase ID Token check -> engmohnabil1@gmail.com ONLY)
  app.get('/api/vault/status', requireVerifiedOwner, (req: Request, res: Response) => {
    const ownerUser = (req as Request & { ownerUser?: VerifiedOwnerUser }).ownerUser;
    const binExists = fs.existsSync(CORE_TEMPLATE_BIN_PATH);
    const binStat = binExists ? fs.statSync(CORE_TEMPLATE_BIN_PATH) : null;
    const authConsoleExists = fs.existsSync(AUTHORITY_CONSOLE_PATH);
    const authStat = authConsoleExists ? fs.statSync(AUTHORITY_CONSOLE_PATH) : null;

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      ownerEmail: ownerUser?.email,
      coreBundleReady: binExists,
      coreBundleSizeBytes: binStat ? binStat.size : 0,
      coreBundleUpdatedAt: binStat ? binStat.mtime.toISOString() : null,
      authorityConsoleReady: authConsoleExists,
      authorityConsoleSizeBytes: authStat ? authStat.size : 0,
    });
  });

  app.get('/api/vault/core-bundle', requireVerifiedOwner, async (_req: Request, res: Response) => {
    try {
      const binPath = await ensurePrivateCoreTemplateBuilt();
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.sendFile(binPath);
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
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Hesba-Private-Authority.html"'
    );
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.sendFile(AUTHORITY_CONSOLE_PATH);
  });

  app.get('/api/vault/private-key', requireVerifiedOwner, (_req: Request, res: Response) => {
    if (IS_PROD) {
      res.status(404).type('text/plain').send('Not Found');
      return;
    }
    const keyPath = path.resolve(__dirname, 'developer-vault', 'hesba-private-key.local.json');
    if (!fs.existsSync(keyPath)) {
      res.status(404).json({
        ok: false,
        error: 'ملف المفتاح الخاص hesba-private-key.local.json غير موجود داخل developer-vault/',
      });
      return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="hesba-private-key.local.json"'
    );
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.sendFile(keyPath);
  });

  // 4. FRONTEND STATIC / VITE MIDDLEWARE
  if (!IS_PROD) {
    const vite = await createViteServer({
      root: __dirname,
      server: { middlewareMode: true },
      appType: 'mpa',
    });

    app.get('/owner-drive-sync', (_req: Request, res: Response, next: NextFunction) => {
      try {
        const htmlPath = path.resolve(__dirname, 'owner-drive-sync.html');
        const raw = fs.readFileSync(htmlPath, 'utf8');
        vite
          .transformIndexHtml('/owner-drive-sync.html', raw)
          .then((transformed) => {
            res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(transformed);
          })
          .catch(next);
      } catch (e) {
        next(e);
      }
    });

    app.get('/preview-erp', (_req: Request, res: Response, next: NextFunction) => {
      try {
        const htmlPath = path.resolve(__dirname, 'erp-core.html');
        const raw = fs.readFileSync(htmlPath, 'utf8');
        vite
          .transformIndexHtml('/erp-core.html', raw)
          .then((transformed) => {
            res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(transformed);
          })
          .catch(next);
      } catch (e) {
        next(e);
      }
    });

    app.get('/owner-vault', (_req: Request, res: Response) => {
      res.status(404).type('text/plain').send('Not Found');
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        index: ['index.html'],
        extensions: ['html'],
      })
    );

    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ ok: false, error: 'Endpoint not found' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[Hesba Server] Listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'development'})`
    );
  });
}

startServer().catch((err) => {
  console.error('[Hesba Server] Fatal startup error:', err);
  process.exit(1);
});
