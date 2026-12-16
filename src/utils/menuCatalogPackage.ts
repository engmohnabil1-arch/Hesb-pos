// SECURITY (audit 2.5 + E-01): the vision endpoint requires owner, active store-sync, or bridge auth.
import { getCloudApiAuthHeaders } from './directPrinter';
import { getSavedLanServerOrigin } from './lanClient';
import { sanitizeImageUrl } from './urlSecurity';
import {
  BusinessActivityMode,
  DynamicMenuCategory,
  Product,
  ProductModifierGroup,
  ProductVariant,
} from '../types';

export interface HesbaMenuCatalogPackage {
  format: 'HESBA_MENU_CATALOG_V1';
  version: 1;
  storeName?: string;
  businessType: BusinessActivityMode | string;
  createdAtIso: string;
  replaceDefaultCatalog?: boolean;
  categories: DynamicMenuCategory[];
  products: Product[];
}

export interface ParsedMenuParseResponse {
  ok: boolean;
  storeName?: string;
  categories: DynamicMenuCategory[];
  products: Product[];
  summary?: {
    totalCategories: number;
    totalProducts: number;
    totalVariants: number;
    needsReviewCount: number;
  };
  error?: string;
}

export function normalizeArabicDigits(raw: string): string {
  return raw
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

export function slugifyCategoryId(name: string, index: number): string {
  const ascii = normalizeArabicDigits(name)
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!ascii) return `cat_${index + 1}`;
  return `cat_${ascii.slice(0, 28)}_${index + 1}`;
}

export function buildHesbaMenuPackage(params: {
  storeName?: string;
  businessType?: string;
  categories: DynamicMenuCategory[];
  products: Product[];
  replaceDefaultCatalog?: boolean;
}): HesbaMenuCatalogPackage {
  return {
    format: 'HESBA_MENU_CATALOG_V1',
    version: 1,
    storeName: params.storeName?.trim() || undefined,
    businessType: params.businessType || 'restaurant_cafe',
    createdAtIso: new Date().toISOString(),
    replaceDefaultCatalog: params.replaceDefaultCatalog ?? true,
    categories: params.categories,
    products: params.products,
  };
}

export function downloadHesbaMenuPackage(
  pkg: HesbaMenuCatalogPackage,
  filePrefix = 'Hesba-Menu-Catalog'
): string {
  const safeStore = (pkg.storeName || pkg.businessType || 'client')
    .replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const fileName = `${filePrefix}-${safeStore || 'store'}.hesbamenu`;
  const jsonStr = JSON.stringify(pkg, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return fileName;
}

function sanitizeVariants(raw: unknown, fallbackCostPct: number, skuPrefix: string): ProductVariant[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const out: ProductVariant[] = [];
  raw.forEach((v, idx) => {
    if (!v || typeof v !== 'object') return;
    const obj = v as Record<string, unknown>;
    const label = String(obj.label || '').trim();
    const price = Number(obj.price);
    if (!label || !Number.isFinite(price) || price < 0) return;
    const hasOwnCost = typeof obj.cost === 'number' && Number.isFinite(obj.cost);
    const cost =
      hasOwnCost && typeof obj.cost === 'number'
        ? Number(obj.cost.toFixed(2))
        : Number((price * (fallbackCostPct / 100)).toFixed(2));
    out.push({
      id: String(obj.id || `var_${idx + 1}_${Math.random().toString(36).slice(2, 6)}`),
      label,
      price: Number(price.toFixed(2)),
      cost,
      ...(hasOwnCost ? {} : { costEstimated: true }),
      sku: String(obj.sku || `${skuPrefix}-V${idx + 1}`),
      barcode: obj.barcode ? String(obj.barcode) : undefined,
    });
  });
  return out.length > 0 ? out : undefined;
}

function sanitizeModifiers(raw: unknown): ProductModifierGroup[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const out: ProductModifierGroup[] = [];
  raw.forEach((g, idx) => {
    if (!g || typeof g !== 'object') return;
    const obj = g as Record<string, unknown>;
    const name = String(obj.name || '').trim();
    const rawOpts = Array.isArray(obj.options) ? obj.options : [];
    const options = rawOpts
      .map((opt, oIdx) => {
        if (!opt || typeof opt !== 'object') return null;
        const o = opt as Record<string, unknown>;
        const optName = String(o.name || '').trim();
        const priceDelta = Number(o.priceDelta ?? 0);
        if (!optName) return null;
        return {
          id: String(o.id || `mod_${idx}_${oIdx}`),
          name: optName,
          priceDelta: Number.isFinite(priceDelta) ? Number(priceDelta.toFixed(2)) : 0,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    if (name && options.length > 0) {
      out.push({
        id: String(obj.id || `modgrp_${idx + 1}`),
        name,
        required: Boolean(obj.required),
        maxSelect: typeof obj.maxSelect === 'number' ? obj.maxSelect : undefined,
        options,
      });
    }
  });
  return out.length > 0 ? out : undefined;
}

export function parseHesbaMenuPackage(
  rawText: string
): { ok: true; pkg: HesbaMenuCatalogPackage } | { ok: false; error: string } {
  try {
    const clean = rawText.replace(/^\uFEFF/, '').trim();
    if (!clean) return { ok: false, error: 'الملف فارغ ولا يحتوي على بيانات.' };
    const parsed = JSON.parse(clean) as Record<string, unknown>;
    if (
      !parsed ||
      parsed.format !== 'HESBA_MENU_CATALOG_V1' ||
      !Array.isArray(parsed.products)
    ) {
      return {
        ok: false,
        error: 'صيغة الملف غير مدعومة — يجب اختيار ملف باقة منيو (.hesbamenu) معتمد من حِسبة.',
      };
    }

    const categories: DynamicMenuCategory[] = Array.isArray(parsed.categories)
      ? parsed.categories
          .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
          .map((c, idx) => ({
            id: String(c.id || slugifyCategoryId(String(c.nameAr || `قسم ${idx + 1}`), idx)),
            nameAr: String(c.nameAr || `قسم ${idx + 1}`).trim(),
            nameEn: c.nameEn ? String(c.nameEn).trim() : undefined,
            color: c.color ? String(c.color) : undefined,
            sortOrder: typeof c.sortOrder === 'number' ? c.sortOrder : idx,
            sourcePage:
              c.sourcePage === 'front' ||
              c.sourcePage === 'back' ||
              c.sourcePage === 'both' ||
              c.sourcePage === 'manual'
                ? c.sourcePage
                : 'both',
          }))
      : [];

    const catMap = new Map(categories.map((c) => [c.id, c]));

    const products: Product[] = parsed.products
      .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
      .map((p, idx) => {
        const nameAr = String(p.nameAr || p.nameEg || `صنف ${idx + 1}`).trim();
        const catId = String(p.category || categories[0]?.id || 'specialty_beans');
        const catMeta = catMap.get(catId);
        const sku = String(p.sku || `MNU-${String(idx + 1).padStart(3, '0')}`);
        const variants = sanitizeVariants(p.variants, 45, sku);
        const rawPrice = Number(p.price ?? variants?.[0]?.price ?? 0);
        const safePrice = Number.isFinite(rawPrice) && rawPrice >= 0 ? Number(rawPrice.toFixed(2)) : 0;
        const hasOwnCost = typeof p.cost === 'number' && Number.isFinite(p.cost);
        const rawCost = Number(p.cost ?? safePrice * 0.45);
        const safeCost = Number.isFinite(rawCost) && rawCost >= 0 ? Number(rawCost.toFixed(2)) : 0;
        const rawId = String(p.id || `prod-menu-${Date.now()}-${idx}`);
        const safeId = rawId.startsWith('prod-') ? rawId : `prod-menu-${rawId}`;

        return {
          id: safeId,
          sku,
          barcode: String(p.barcode || `6229${String(100000 + idx)}`),
          nameAr,
          nameEg: String(p.nameEg || nameAr).trim(),
          nameEn: String(p.nameEn || nameAr).trim(),
          category: catId,
          categoryNameAr: String(p.categoryNameAr || catMeta?.nameAr || catId),
          categoryNameEn: p.categoryNameEn
            ? String(p.categoryNameEn)
            : catMeta?.nameEn,
          description: p.description ? String(p.description).trim() : undefined,
          price: safePrice,
          cost: safeCost,
          ...(hasOwnCost ? { costSource: 'entered' as const } : { costEstimated: true, costSource: 'menu_import_default' as const }),
          stock: typeof p.stock === 'number' && Number.isFinite(p.stock) ? p.stock : 100,
          unit: String(p.unit || 'طلب'),
          variants,
          modifiers: sanitizeModifiers(p.modifiers),
          needsPriceReview: Boolean(p.needsPriceReview),
          reviewNote: p.reviewNote ? String(p.reviewNote) : undefined,
          imageUrl: sanitizeImageUrl(p.imageUrl),
          lowStockThreshold:
            typeof p.lowStockThreshold === 'number' ? p.lowStockThreshold : 5,
          availableSizes: variants?.map((v) => v.label),
        };
      });

    if (products.length === 0) {
      return { ok: false, error: 'باقة المنيو لا تحتوي على أي أصناف صالحة.' };
    }

    return {
      ok: true,
      pkg: {
        format: 'HESBA_MENU_CATALOG_V1',
        version: 1,
        storeName: parsed.storeName ? String(parsed.storeName) : undefined,
        businessType: String(parsed.businessType || 'restaurant_cafe'),
        createdAtIso: String(parsed.createdAtIso || new Date().toISOString()),
        replaceDefaultCatalog:
          typeof parsed.replaceDefaultCatalog === 'boolean'
            ? parsed.replaceDefaultCatalog
            : true,
        categories,
        products,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `تعذر قراءة ملف المنيو: ${err.message}`
          : 'ملف المنيو تالف أو غير صالح.',
    };
  }
}

export function resolveResolvedCategories(
  products: Product[],
  legacyLabels: Record<string, string>,
  customCategories: DynamicMenuCategory[] = []
): Array<{ id: string; label: string; count: number; isCustom: boolean; color?: string }> {
  const counts = new Map<string, number>();
  const productDerivedNames = new Map<string, string>();

  for (const p of products) {
    counts.set(p.category, (counts.get(p.category) || 0) + 1);
    if (p.categoryNameAr && !productDerivedNames.has(p.category)) {
      productDerivedNames.set(p.category, p.categoryNameAr);
    }
  }

  const seenIds = new Set<string>();
  const ordered: Array<{ id: string; label: string; count: number; isCustom: boolean; color?: string }> = [];

  // 1. Custom ordered categories saved from scanned / imported menu
  const sortedCustom = [...customCategories].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
  );
  for (const cat of sortedCustom) {
    const cnt = counts.get(cat.id) || 0;
    if (cnt === 0 && products.length > 0 && !sortedCustom.some((c) => (counts.get(c.id) || 0) > 0)) {
      continue;
    }
    seenIds.add(cat.id);
    ordered.push({
      id: cat.id,
      label: cat.nameAr,
      count: cnt,
      isCustom: true,
      color: cat.color,
    });
  }

  // 2. Any category found directly on products that wasn't in customCategories
  const legacyOrder = ['specialty_beans', 'espresso_drinks', 'cold_signature', 'pastries', 'gear'];
  for (const legId of legacyOrder) {
    if (seenIds.has(legId)) continue;
    const cnt = counts.get(legId) || 0;
    // If store uses custom menu categories with items, hide empty legacy buckets to keep UI clean
    if (cnt === 0 && ordered.length > 0) continue;
    seenIds.add(legId);
    ordered.push({
      id: legId,
      label: productDerivedNames.get(legId) || legacyLabels[legId] || legId,
      count: cnt,
      isCustom: false,
    });
  }

  // 3. Remaining ad-hoc category IDs on products
  for (const [catId, cnt] of counts.entries()) {
    if (seenIds.has(catId)) continue;
    seenIds.add(catId);
    ordered.push({
      id: catId,
      label: productDerivedNames.get(catId) || legacyLabels[catId] || catId,
      count: cnt,
      isCustom: true,
    });
  }

  return [
    { id: 'all', label: 'كل الأصناف', count: products.length, isCustom: false },
    ...ordered,
  ];
}

export function getProductPriceSummary(product: Product): {
  minPrice: number;
  maxPrice: number;
  hasVariants: boolean;
  variantsCount: number;
} {
  const vars = product.variants || [];
  if (vars.length === 0) {
    return {
      minPrice: product.price,
      maxPrice: product.price,
      hasVariants: false,
      variantsCount: 0,
    };
  }
  const prices = vars.map((v) => v.price).filter((n) => Number.isFinite(n));
  const minPrice = prices.length ? Math.min(...prices) : product.price;
  const maxPrice = prices.length ? Math.max(...prices) : product.price;
  return {
    minPrice,
    maxPrice,
    hasVariants: true,
    variantsCount: vars.length,
  };
}

export interface OptimizedMenuPageFile {
  fileName: string;
  mimeType: string;
  dataUrl: string;
  base64Data: string;
  sizeKb: number;
}

function readRawFileAsDataUrl(file: File): Promise<OptimizedMenuPageFile> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      if (!dataUrl || commaIdx === -1) {
        reject(new Error(`تعذر قراءة الملف: ${file.name}`));
        return;
      }
      const mimeMatch = dataUrl.slice(0, commaIdx).match(/^data:([^;]+);base64$/i);
      const mimeType = mimeMatch?.[1] || file.type || 'image/jpeg';
      const base64Data = dataUrl.slice(commaIdx + 1);
      resolve({
        fileName: file.name,
        mimeType,
        dataUrl,
        base64Data,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
      });
    };
    reader.onerror = () => reject(new Error(`فشل تحميل الملف: ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export async function optimizeMenuFileForVision(
  file: File
): Promise<OptimizedMenuPageFile> {
  if (file.type === 'application/pdf' && file.size > 8 * 1024 * 1024) {
    throw new Error(`حجم ملف PDF (${file.name}) يتجاوز ٨ ميجابايت — يرجى تقسيمه أو ضغطه قبل الرفع.`);
  }
  const raw = await readRawFileAsDataUrl(file);
  if (!raw.mimeType.startsWith('image/') || raw.mimeType === 'image/svg+xml') {
    return raw;
  }
  // Compress smartphone camera photos progressively to keep menu text legible under tight payload limits
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1400;
        let { width, height } = img;
        if (width <= maxDim && height <= maxDim && raw.sizeKb <= 700) {
          resolve(raw);
          return;
        }
        if (width > height && width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(raw);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const qualities = [0.82, 0.70, 0.58];
        let bestDataUrl = '';
        let bestBase64 = '';
        for (const q of qualities) {
          const candidate = canvas.toDataURL('image/jpeg', q);
          const cIdx = candidate.indexOf(',');
          const b64 = cIdx >= 0 ? candidate.slice(cIdx + 1) : '';
          if (!b64) continue;
          bestDataUrl = candidate;
          bestBase64 = b64;
          const kb = Math.round(((b64.length * 3) / 4) / 1024);
          if (kb <= 700) break;
        }
        if (!bestBase64) {
          resolve(raw);
          return;
        }
        const approxBytes = Math.round((bestBase64.length * 3) / 4);
        resolve({
          fileName: file.name,
          mimeType: 'image/jpeg',
          dataUrl: bestDataUrl,
          base64Data: bestBase64,
          sizeKb: Math.max(1, Math.round(approxBytes / 1024)),
        });
      } catch {
        resolve(raw);
      }
    };
    img.onerror = () => resolve(raw);
    img.src = raw.dataUrl;
  });
}

export function isStandaloneOfflineFileShell(): boolean {
  if (typeof window === 'undefined') return false;
  const proto = window.location.protocol;
  if (proto === 'file:' || proto === 'capacitor:' || proto === 'ionic:') {
    return true;
  }
  const win = window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
    __HESBA_CLIENT_BUNDLE__?: boolean;
  };
  if (win.Capacitor?.isNativePlatform?.()) return true;
  if (win.__HESBA_CLIENT_BUNDLE__ && proto !== 'http:' && proto !== 'https:') {
    return true;
  }
  return false;
}

function getMenuVisionEndpointCandidates(): string[] {
  if (typeof window === 'undefined') return ['/api/menu/parse-images'];

  const isLocalShell = isStandaloneOfflineFileShell();
  if (!isLocalShell && /^https?:$/i.test(window.location.protocol)) {
    return ['/api/menu/parse-images'];
  }

  const win = window as unknown as {
    __HESBA_SHARED_ORIGIN__?: string;
    __HESBA_API_ORIGIN__?: string;
  };

  // SECURITY (audit ANDROID-PHASE3): the Android tablet's shop-PC LAN origin is tried first.
  const lanOrigin = (() => {
    try { return getSavedLanServerOrigin() || ''; } catch { return ''; }
  })();
  let savedOrigin = '';
  try {
    savedOrigin = (localStorage.getItem('hisba_cloud_api_origin_v1') || '').trim();
  } catch {
    savedOrigin = '';
  }

  const rawOrigins = [
    lanOrigin,
    savedOrigin,
    win.__HESBA_SHARED_ORIGIN__ || '',
    win.__HESBA_API_ORIGIN__ || '',
    'http://localhost:3000',
  ];

  const endpoints: string[] = [];
  for (const raw of rawOrigins) {
    const clean = raw.trim().replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(clean)) continue;
    const url = `${clean}/api/menu/parse-images`;
    if (!endpoints.includes(url)) endpoints.push(url);
  }
  return endpoints;
}

function mapVisionHttpErrorAr(status: number, serverError?: string, code?: string): string {
  if (serverError && serverError.trim()) {
    return serverError.trim();
  }
  if (status === 401 || status === 403) {
    return 'انتهت صلاحية الجلسة أو الحساب غير مصرح له — أعد تسجيل الدخول وحاول مجدداً.';
  }
  if (status === 413) {
    return 'حجم الصور المرفوعة كبير جداً — قلل عدد الصفحات إلى 2–4 صور وحاول مرة أخرى.';
  }
  if (status === 429) {
    return 'تم تجاوز حد الطلبات المؤقت لخدمة الذكاء الاصطناعي — انتظر دقيقة ثم أعد المحاولة.';
  }
  if (status === 503 || code === 'GEMINI_KEY_MISSING') {
    return 'مفتاح GEMINI_API_KEY غير مفعّل على الخادم — أضفه في Settings > Secrets ثم أعد المحاولة.';
  }
  if (status === 504 || code === 'VISION_TIMEOUT') {
    return 'انتهت مهلة تحليل المنيو على الخادم — قلل عدد الصور وحاول مرة أخرى.';
  }
  return `فشل تحليل صور المنيو (HTTP ${status}).`;
}

export async function parseMenuImagesDirect(payload: {
  pages: Array<{ label: string; mimeType: string; base64Data: string }>;
  businessType: string;
  storeName?: string;
  defaultCostPct?: number;
}): Promise<ParsedMenuParseResponse> {
  const isLocalShell = isStandaloneOfflineFileShell();

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error(
      isLocalShell
        ? 'الجهاز غير متصل بالإنترنت حالياً وأنت تفتح نسخة الملف الأوفلاين. قم بتوصيل الإنترنت أو ارفع ملف منيو جاهز (.hesbamenu) من الزر بالأعلى.'
        : 'لا يوجد اتصال بالإنترنت حالياً — تأكد من الشبكة وأعد المحاولة.'
    );
  }

  const endpoints = getMenuVisionEndpointCandidates();
  if (endpoints.length === 0) {
    throw new Error(
      'أنت تفتح حالياً نسخة الملف المستقل (file://) بدون خادم ذكاء اصطناعي محلي. لتحليل صور المنيو افتح المنظومة من رابط الويب المباشر ثم نزّل المنيو أو صدّره بصيغة (.hesbamenu) وارفعه هنا.'
    );
  }

  const bodyStr = JSON.stringify(payload);
  if (bodyStr.length > 25_000_000) {
    throw new Error(
      'إجمالي حجم الصور المرفوعة كبير جداً (يتجاوز الحد المسموح) — يرجى تقليل عدد الصفحات والمحاولة على دفعتين.'
    );
  }

  let lastNetworkOrCorsErr = false;

  for (const url of endpoints) {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 60_000);
    try {
      const visionHeaders = await getCloudApiAuthHeaders();
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...visionHeaders },
        signal: controller.signal,
        body: bodyStr,
      });

      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('application/json')) {
        // Likely an auth redirect or HTML proxy page when called cross-origin from file://
        lastNetworkOrCorsErr = true;
        continue;
      }

      let data: ParsedMenuParseResponse & { code?: string };
      try {
        data = (await resp.json()) as ParsedMenuParseResponse & { code?: string };
      } catch {
        throw new Error(`تعذر قراءة استجابة الخادم (HTTP ${resp.status})`);
      }

      if (!resp.ok || !data.ok) {
        throw new Error(mapVisionHttpErrorAr(resp.status, data.error, data.code));
      }
      return data;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (timedOut) {
          throw new Error(
            'انتهت مهلة تحليل المنيو (٦٠ ثانية) — حاول تقليل عدد الصفحات إلى ٢–٣ صور أو اختيار صور أوضح.'
          );
        }
        throw new Error('تم إلغاء تحليل صور المنيو.');
      }
      if (err instanceof TypeError) {
        lastNetworkOrCorsErr = true;
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  if (isLocalShell || lastNetworkOrCorsErr) {
    if (isLocalShell) {
      throw new Error(
        'تعذر الوصول لخادم تحليل الصور من ملف الكمبيوتر المحلي (file://). قم بتحليل الصور من رابط المنظومة المباشر على الإنترنت ثم اضغط "حفظ ملف (.hesbamenu)"، وبعدها ارفع الملف هنا عبر زر "ملف (.hesbamenu) جاهز" بالأعلى.'
      );
    }
    throw new Error(
      'تعذر الاتصال بخادم التحليل (تأكد من استقرار الإنترنت أو جرب تقليل عدد الصور وحاول مرة أخرى).'
    );
  }

  throw new Error('تعذر تحليل صور المنيو حالياً.');
}
