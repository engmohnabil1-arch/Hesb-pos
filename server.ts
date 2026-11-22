import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import * as ed from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  ensurePrivateCoreTemplateBuilt,
  inspectCoreVaultTemplate,
  resolveActiveLicensePublicKeyHex,
} from './scripts/privateCoreBuilder';

ed.hashes.sha512 = sha512;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OWNER_ALLOWED_EMAIL = 'engmohnabil1@gmail.com';
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const HESBA_SYNC_DIR = path.resolve(__dirname, '.hesba-store-sync');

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

// Private core template building and source-freshness inspection live in ./scripts/privateCoreBuilder.ts

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '25mb' }));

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

  // 2. HARDWARE PROXY API ROUTES (LAN Printer, Biometric, Access Gate)
  app.post('/api/hardware/print-network', (req: Request, res: Response) => {
    try {
      const ip = String(req.body?.ip || '').trim();
      const port = Number(req.body?.port) || 9100;
      const buffer = Buffer.from(String(req.body?.data || ''), 'base64');
      if (!ip || !buffer.length) {
        res.status(400).json({ ok: false, error: 'Invalid IP or payload' });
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
      const ip = String(req.body?.ip || '192.168.1.201').trim();
      const port = Number(req.body?.port) || 4370;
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
      const ip = String(req.body?.ip || '192.168.1.205').trim();
      const port = Number(req.body?.port) || 80;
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
    '26e15d0d6c68936496bfefc4a9289214917ddf1f1b459c2b353a2c6a7fa78e78';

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
    const tag = `<script>window.__HESBA_LICENSE_PUBLIC_KEY__=${JSON.stringify(publicKeyHex)};</script>`;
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

  // Public read-only endpoint exposing ONLY the active Ed25519 verification public key (never any secret)
  app.get('/api/license/public-key', (_req: Request, res: Response) => {
    const keyStatus = getSigningKeyStatus();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      configured: keyStatus.signingKeyConfigured,
      publicKeyHex: keyStatus.publicKeyHex,
    });
  });

  // 3. AUTHENTICATED OWNER VAULT APIs (Strict Firebase ID Token check -> engmohnabil1@gmail.com ONLY)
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

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        signingKeyConfigured: true,
        signingKeySource: 'local_file',
        publicKeyHex,
        matchesDefaultPublicKey: publicKeyHex === DEFAULT_HESBA_PUBLIC_KEY_HEX,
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
    'GYM', 'ELC', 'BKS', 'PRF', 'VEG', 'SLN',
  ]);

  app.post('/api/vault/issue-license', requireVerifiedOwner, (req: Request, res: Response) => {
    if (IS_PROD) {
      res.status(404).type('text/plain').send('Not Found');
      return;
    }
    try {
      const keyPayload = resolveOwnerPrivateKeyPayload();
      if (!keyPayload) {
        res.status(500).json({
          ok: false,
          error:
            'مفتاح التوقيع Ed25519 الخاص غير مهيأ على الخادم. اضغط «تهيئة وتوليد مفتاح التوقيع الآن» من لوحة التراخيص.',
        });
        return;
      }
      const serial = String(req.body?.deviceSerial || '').trim().toUpperCase();
      const rawActivityCode = String(req.body?.activityCode || 'RST').trim().toUpperCase();
      const activityCode =
        rawActivityCode === 'REST'
          ? 'RST'
          : rawActivityCode === 'SAL'
            ? 'SLN'
            : rawActivityCode;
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
    try {
      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        res.status(503).json({
          ok: false,
          error:
            'مفتاح الذكاء الاصطناعي GEMINI_API_KEY غير مهيأ في متغيرات الخادم (Settings > Secrets). أضفه ثم أعد المحاولة.',
        });
        return;
      }

      const rawPages = Array.isArray(req.body?.pages) ? req.body.pages : [];
      if (rawPages.length === 0) {
        res.status(400).json({
          ok: false,
          error: 'يرجى رفع صورة الوجه أو الظهر للمنيو قبل التحليل.',
        });
        return;
      }
      if (rawPages.length > 6) {
        res.status(400).json({
          ok: false,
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
      for (let i = 0; i < rawPages.length; i++) {
        const p = rawPages[i] as { label?: string; mimeType?: string; base64Data?: string };
        const b64 = String(p?.base64Data || '').replace(/^data:[^;]+;base64,/, '').trim();
        const mimeType = String(p?.mimeType || 'image/jpeg').trim();
        const label = String(p?.label || `صفحة ${i + 1}`).trim();
        if (!b64) continue;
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
        res.status(400).json({ ok: false, error: 'تعذر قراءة محتوى الملفات المرفوعة.' });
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

      const callGeminiWithTimeout = async () => {
        const generateOnce = () =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: { parts },
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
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

        const withTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T> =>
          new Promise<T>((resolve, reject) => {
            const timer = setTimeout(
              () => reject(new Error('MENU_VISION_TIMEOUT')),
              ms
            );
            promise
              .then((val) => {
                clearTimeout(timer);
                resolve(val);
              })
              .catch((err) => {
                clearTimeout(timer);
                reject(err);
              });
          });

        try {
          return await withTimeout(generateOnce(), 45000);
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          const isTransient =
            errMsg.includes('429') ||
            errMsg.includes('503') ||
            errMsg.includes('RESOURCE_EXHAUSTED') ||
            errMsg.includes('ECONNRESET');
          if (!isTransient) throw err;
          await new Promise((r) => setTimeout(r, 900));
          return await withTimeout(generateOnce(), 45000);
        }
      };

      const response = await callGeminiWithTimeout();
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

      const outCategories = Array.from(mergedCategoriesMap.values());
      res.json({
        ok: true,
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
      const rawMsg =
        err instanceof Error
          ? err.message
          : 'حدث خطأ أثناء تحليل المنيو عبر خادم الذكاء البصري.';
      const isTimeout = rawMsg === 'MENU_VISION_TIMEOUT';
      const userFriendlyMsg = isTimeout
        ? 'انتهت مهلة تحليل صور المنيو (45 ثانية) — جرب تقليل عدد الصور إلى صفحتين (وش وضهر) أو تحسين الإضاءة وإعادة المحاولة.'
        : rawMsg;
      console.error('[Hesba Menu Vision] Parse error:', rawMsg);
      res.status(isTimeout ? 504 : 502).json({
        ok: false,
        error: userFriendlyMsg,
      });
    }
  };

  app.use('/api/menu', (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');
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

  app.post('/api/menu/parse-images', handleMenuImagesParse);
  app.post('/api/vault/parse-menu', requireVerifiedOwner, handleMenuImagesParse);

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
    if (!fs.existsSync(p)) return null;
    try {
      return JSON.parse(fs.readFileSync(p, 'utf8')) as StoredSyncRoom;
    } catch {
      return null;
    }
  };

  const writeSyncRoomAtomic = (room: StoredSyncRoom): void => {
    fs.mkdirSync(HESBA_SYNC_DIR, { recursive: true });
    const target = getRoomFilePath(room.storeCode, room.sectorKey);
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(room), 'utf8');
    fs.renameSync(tmp, target);
  };

  const formatConnectedDevicesList = (room: StoredSyncRoom) => {
    const nowMs = Date.now();
    return Object.values(room.connectedDevices || {})
      .filter((d) => nowMs - new Date(d.lastSeenIso).getTime() < 1000 * 60 * 60 * 24)
      .sort((a, b) => (b.lastSeenIso || '').localeCompare(a.lastSeenIso || ''));
  };

  const mergeByIdArray = (
    existingRaw: unknown,
    incomingRaw: unknown,
    limit: number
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
        if (!byId.has(item.id)) {
          byId.set(item.id, item);
        }
      }
    }
    return Array.from(byId.values()).slice(0, limit);
  };

  app.use('/api/store-sync', (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, x-hesba-sync-token'
    );
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.post('/api/store-sync/pair', (req: Request, res: Response) => {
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

      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = sha256Hex(rawToken);
      const nowIso = new Date().toISOString();

      let room = readSyncRoom(storeCode, sectorKey);
      if (room) {
        if (!verifySyncPin(syncPin, room.pinSalt, room.pinHash)) {
          res.status(403).json({
            ok: false,
            error: 'رمز الأمان (PIN) غير صحيح لهذا الكود.',
          });
          return;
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
      bearerMatch?.[1] ||
        req.headers['x-hesba-sync-token'] ||
        req.query.token ||
        ''
    ).trim();

    if (!storeCode || !token) {
      res.status(401).json({ ok: false, error: 'مطلوب كود المتجر وتوكن الجلسة.' });
      return null;
    }
    const room = readSyncRoom(storeCode, sectorKey);
    if (!room) {
      res.status(404).json({ ok: false, error: 'غرفة المزامنة غير موجودة.' });
      return null;
    }
    if (!verifySessionToken(token, room.sessionTokenHashes || [])) {
      res.status(403).json({ ok: false, error: 'جلسة المزامنة منتهية أو غير مصرح بها.' });
      return null;
    }
    return room;
  };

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

  app.post('/api/store-sync/push', (req: Request, res: Response) => {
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

      room.connectedDevices[deviceId] = {
        deviceId,
        deviceName,
        deviceRole,
        branchName,
        cashierName: cashierName || undefined,
        lastSeenIso: nowIso,
      };
      if (storeName) room.storeName = storeName;

      const nextData: Record<string, unknown> = { ...(room.data || {}) };
      const arrayCollectionLimits: Record<string, number> = {
        orders: 400,
        products: 1000,
        customCategories: 100,
        recipes: 300,
        kdsTickets: 150,
        tables: 100,
        expenses: 300,
        zReports: 150,
        auditLogs: 250,
        suppliers: 200,
        employees: 100,
        wholesaleCustomers: 300,
        drivers: 100,
        deliveryCustomers: 500,
        pairedDevices: 60,
      };

      let hasDataMutation = false;
      for (const [key, limit] of Object.entries(arrayCollectionLimits)) {
        if (!(key in incomingData)) continue;
        const val = incomingData[key];
        if (!Array.isArray(val)) continue;
        hasDataMutation = true;
        if (replaceKeys.has(key) || key === 'products' || key === 'customCategories' || key === 'tables' || key === 'kdsTickets' || key === 'pairedDevices') {
          nextData[key] = val.slice(0, limit);
        } else {
          nextData[key] = mergeByIdArray(nextData[key], val, limit);
        }
      }

      if (incomingData.receiptSettings && typeof incomingData.receiptSettings === 'object') {
        hasDataMutation = true;
        nextData.receiptSettings = incomingData.receiptSettings;
      }

      room.data = nextData;
      if (hasDataMutation) {
        room.syncVersion = (room.syncVersion || 1) + 1;
        room.updatedAtIso = nowIso;
        room.updatedByDeviceId = deviceId;
      }
      writeSyncRoomAtomic(room);

      const connectedDevices = formatConnectedDevicesList(room);
      const subs = sseRoomSubscribers.get(getRoomKey(room.storeCode, room.sectorKey));
      if (subs && subs.size > 0 && hasDataMutation) {
        const evtStr = `data: ${JSON.stringify({
          type: 'sync_update',
          syncVersion: room.syncVersion,
          updatedAtIso: room.updatedAtIso,
          updatedByDeviceId: deviceId,
          connectedDevices,
        })}\n\n`;
        subs.forEach((clientRes) => {
          try {
            clientRes.write(evtStr);
          } catch {}
        });
      }

      res.json({
        ok: true,
        syncVersion: room.syncVersion,
        updatedAtIso: room.updatedAtIso,
        connectedDevices,
      });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'فشل حفظ المزامنة السحابية على الخادم.',
      });
    }
  });

  app.get('/api/store-sync/stream', (req: Request, res: Response) => {
    const room = authenticateStoreRequest(req, res);
    if (!room) return;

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

  // 4. FRONTEND STATIC / VITE MIDDLEWARE
  if (!IS_PROD) {
    const vite = await createViteServer({
      root: __dirname,
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'mpa',
    });

    app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
      try {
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

    app.get(['/', '/index.html'], (_req: Request, res: Response, next: NextFunction) => {
      try {
        const htmlPath = path.resolve(__dirname, 'index.html');
        const raw = fs.readFileSync(htmlPath, 'utf8');
        vite
          .transformIndexHtml('/index.html', raw)
          .then((transformed) => {
            res
              .status(200)
              .setHeader('Content-Type', 'text/html; charset=utf-8')
              .end(injectPublicKeyIntoHtml(transformed));
          })
          .catch(next);
      } catch (e) {
        next(e);
      }
    });

    app.get('/owner-drive-sync', (_req: Request, res: Response, next: NextFunction) => {
      try {
        const htmlPath = path.resolve(__dirname, 'owner-drive-sync.html');
        const raw = fs.readFileSync(htmlPath, 'utf8');
        vite
          .transformIndexHtml('/owner-drive-sync.html', raw)
          .then((transformed) => {
            res
              .status(200)
              .setHeader('Content-Type', 'text/html; charset=utf-8')
              .end(injectPublicKeyIntoHtml(transformed));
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
            res
              .status(200)
              .setHeader('Content-Type', 'text/html; charset=utf-8')
              .end(injectPublicKeyIntoHtml(transformed));
          })
          .catch(next);
      } catch (e) {
        next(e);
      }
    });

    app.get(['/app', '/app/'], (_req: Request, res: Response, next: NextFunction) => {
      try {
        const htmlPath = path.resolve(__dirname, 'app.html');
        const raw = fs.readFileSync(htmlPath, 'utf8');
        vite
          .transformIndexHtml('/app.html', raw)
          .then((transformed) => {
            const cleanHtml = injectPublicKeyIntoHtml(
              transformed.replace('<link rel="manifest" href="/manifest.webmanifest">', '')
            );
            res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(cleanHtml);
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
    app.get(['/', '/index.html'], (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        const html = injectPublicKeyIntoHtml(fs.readFileSync(indexFile, 'utf8'));
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
        return;
      }
      res.status(404).type('text/plain').send('Not Found');
    });

    app.get(['/app', '/app/'], (_req: Request, res: Response) => {
      const appFile = path.join(distDir, 'app.html');
      if (fs.existsSync(appFile)) {
        const html = injectPublicKeyIntoHtml(fs.readFileSync(appFile, 'utf8'));
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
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
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
        return;
      }
      res.status(404).type('text/plain').send('Not Found');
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
