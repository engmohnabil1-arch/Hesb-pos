import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  ensurePrivateCoreTemplateBuilt,
  inspectCoreVaultTemplate,
} from './scripts/privateCoreBuilder';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OWNER_ALLOWED_EMAIL = 'engmohnabil1@gmail.com';
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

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
    });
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

  const handleMenuImagesParse = async (req: Request, res: Response) => {
    try {
      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        res.status(500).json({
          ok: false,
          error: 'مفتاح Gemini API غير مهيأ على الخادم (Settings > Secrets).',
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

      const callGeminiWithRetry = async () => {
        const retryDelaysMs = [700, 1600];
        let lastErr: unknown;
        for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
          try {
            return await ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: { parts },
              config: {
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
          } catch (err) {
            lastErr = err;
            const errMsg = err instanceof Error ? err.message : String(err);
            const isTransient =
              errMsg.includes('429') ||
              errMsg.includes('503') ||
              errMsg.includes('500') ||
              errMsg.includes('RESOURCE_EXHAUSTED') ||
              errMsg.includes('ECONNRESET');
            if (!isTransient || attempt === retryDelaysMs.length) {
              throw err;
            }
            await new Promise((r) => setTimeout(r, retryDelaysMs[attempt]));
          }
        }
        throw lastErr;
      };

      const response = await callGeminiWithRetry();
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
      const msg =
        err instanceof Error
          ? err.message
          : 'حدث خطأ أثناء تحليل المنيو عبر خادم الذكاء البصري.';
      console.error('[Hesba Menu Vision] Parse error:', msg);
      res.status(502).json({
        ok: false,
        error: msg,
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

    app.get(['/app', '/app/'], (_req: Request, res: Response, next: NextFunction) => {
      try {
        const htmlPath = path.resolve(__dirname, 'app.html');
        const raw = fs.readFileSync(htmlPath, 'utf8');
        vite
          .transformIndexHtml('/app.html', raw)
          .then((transformed) => {
            const cleanHtml = transformed.replace(
              '<link rel="manifest" href="/manifest.webmanifest">',
              ''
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
    app.use(
      express.static(distDir, {
        index: ['index.html'],
        extensions: ['html'],
      })
    );

    app.get(['/app', '/app/'], (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'app.html'));
    });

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
