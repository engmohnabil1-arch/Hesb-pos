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
    const cost =
      typeof obj.cost === 'number' && Number.isFinite(obj.cost)
        ? Number(obj.cost.toFixed(2))
        : Number((price * (fallbackCostPct / 100)).toFixed(2));
    out.push({
      id: String(obj.id || `var_${idx + 1}_${Math.random().toString(36).slice(2, 6)}`),
      label,
      price: Number(price.toFixed(2)),
      cost,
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
          stock: typeof p.stock === 'number' && Number.isFinite(p.stock) ? p.stock : 100,
          unit: String(p.unit || 'طلب'),
          variants,
          modifiers: sanitizeModifiers(p.modifiers),
          needsPriceReview: Boolean(p.needsPriceReview),
          reviewNote: p.reviewNote ? String(p.reviewNote) : undefined,
          imageUrl: typeof p.imageUrl === 'string' ? p.imageUrl : '',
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
