import { Product } from '../types/Product';
import { multiplyMoney, roundMoney } from './money';

export interface BarcodeIndex {
  byExactBarcode: Map<string, Product>;
  byLowerSku: Map<string, Product>;
  byLowerSerial: Map<string, Product>;
  byPluDigits: Map<number, Product>;
  weightCatalog: Product[];
}

export interface ScaleBarcodeParseResult {
  scaledProduct: Product;
  baseProduct: Product;
  weightGrams: number;
  weightKg: number;
  calculatedPrice: number;
}

const EXPLICIT_WEIGHT_PHRASE_REGEX =
  /(يباع\s*بالوزن|يباع\s*بالجرام|بالوزن|بالجرام|كيلو\s*صافي|تولة|وقية|رطل)/i;
const FIXED_NON_WEIGHT_UNIT_REGEX =
  /(قطعة|كوب|وجبة|طقم|حذاء|زوج|اشتراك|تذكرة|جلسة|جهاز|رزمة|لمبة|قاطع|كشكول|باكت|شيكر|زجاجة|ساعة|مجلد|بكرة|لفة)/i;
const GENERAL_WEIGHT_UNIT_REGEX =
  /(كيلو|كجم|\bkg\b|جرام|\bجم\b|\bgrams?\b|ربع\s*كيلو|نصف\s*كيلو|ثمن\s*كيلو)/i;
const WEIGHT_CATEGORY_REGEX =
  /(produce|vegetable|fruit|deli|cheese|meat|poultry|butcher|nuts|spices|roastery|oriental_sweets|perfume_oils|oud|bulk_weight|خضار|فاكهة|خضروات|فواكه|لحوم|دواجن|أجبان|ألبان|مكسرات|بهارات|عطارة|بن|تحميص|حلويات|عطور|عود)/i;

/**
 * Determines whether a product is sold by weight/scale across all supported sectors
 * (produce market, patisserie/sweets, coffee/roastery, supermarket deli/meat/cheese/nuts, perfumery oils).
 */
export function isWeightBasedProduct(product: Product): boolean {
  if (!product) return false;
  const maybeWeightFlag = (product as Product & { soldByWeight?: boolean }).soldByWeight;
  if (maybeWeightFlag === true) return true;

  const unitText = (product.unit || '').trim();
  const categoryText = String(product.category || '').trim();

  if (EXPLICIT_WEIGHT_PHRASE_REGEX.test(unitText)) {
    return true;
  }
  if (FIXED_NON_WEIGHT_UNIT_REGEX.test(unitText)) {
    return false;
  }
  if (GENERAL_WEIGHT_UNIT_REGEX.test(unitText)) {
    return true;
  }
  if (WEIGHT_CATEGORY_REGEX.test(categoryText)) {
    return true;
  }
  return false;
}

export function createBarcodeIndex(products: readonly Product[]): BarcodeIndex {
  const byExactBarcode = new Map<string, Product>();
  const byLowerSku = new Map<string, Product>();
  const byLowerSerial = new Map<string, Product>();
  const byPluDigits = new Map<number, Product>();
  const weightCatalog: Product[] = [];

  for (const product of products) {
    const cleanBarcode = (product.barcode || '').trim();
    if (cleanBarcode) {
      byExactBarcode.set(cleanBarcode, product);
    }
    const cleanSku = (product.sku || '').trim().toLowerCase();
    if (cleanSku) {
      byLowerSku.set(cleanSku, product);
      const numericSku = parseInt(cleanSku.replace(/\D/g, ''), 10);
      if (Number.isFinite(numericSku) && numericSku > 0 && !byPluDigits.has(numericSku)) {
        byPluDigits.set(numericSku, product);
      }
    }
    for (const sn of product.serialNumbers || []) {
      const k = String(sn || "").trim().toLowerCase();
      if (k && !byLowerSerial.has(k)) byLowerSerial.set(k, product);
    }
    if (isWeightBasedProduct(product)) {
      weightCatalog.push(product);
    }
  }

  return {
    byExactBarcode,
    byLowerSku,
    byLowerSerial,
    byPluDigits,
    weightCatalog,
  };
}

export function findProductByBarcodeOrSku(
  rawCode: string,
  products: readonly Product[],
  index?: BarcodeIndex
): Product | null {
  const cleanCode = rawCode.trim();
  if (!cleanCode) return null;

  if (index) {
    return (
      index.byExactBarcode.get(cleanCode) ||
      index.byLowerSku.get(cleanCode.toLowerCase()) ||
      index.byLowerSerial.get(cleanCode.toLowerCase()) ||
      null
    );
  }

  const lowerCode = cleanCode.toLowerCase();
  return (
    products.find(
      (product) =>
        product.barcode === cleanCode ||
        (product.sku && product.sku.toLowerCase() === lowerCode) ||
        (product.serialNumbers || []).some((sn) => sn.toLowerCase() === lowerCode)
    ) || null
  );
}

export function parseScaleBarcodeEan13Fast(
  rawCode: string,
  products: readonly Product[],
  index?: BarcodeIndex
): ScaleBarcodeParseResult | null {
  const cleanCode = rawCode.trim();
  if (!/^2[0-9]\d{10,11}$/.test(cleanCode) || products.length === 0) {
    return null;
  }

  const prefix = cleanCode.substring(0, 2);
  const pluCode = cleanCode.substring(2, 7);
  const pluNumber = parseInt(pluCode, 10);
  const shortPluIndex = parseInt(cleanCode.substring(2, 4), 10);
  const rawMetricValue = parseInt(cleanCode.substring(7, 12), 10);

  if (!rawMetricValue || rawMetricValue <= 0) {
    return null;
  }

  const weightProducts = index
    ? index.weightCatalog
    : products.filter((p) => isWeightBasedProduct(p));

  const pluStr = Number.isFinite(pluNumber) && pluNumber > 0 ? String(pluNumber) : '';
  const directMatch =
    (index
      ? index.byExactBarcode.get(cleanCode) ||
        index.byExactBarcode.get(pluCode) ||
        (pluStr ? index.byExactBarcode.get(pluStr) : undefined) ||
        index.byPluDigits.get(pluNumber)
      : null) ||
    products.find((product) => {
      const digits = (product.sku || '').replace(/\D/g, '');
      return (
        product.barcode === cleanCode ||
        product.barcode === pluCode ||
        (pluStr !== '' && product.barcode === pluStr) ||
        (digits !== '' && parseInt(digits, 10) === pluNumber)
      );
    }) ||
    null;

  // Allow positional PLU lookup ONLY against verified weight products (no blind fallback to products[0])
  const positionalWeightMatch =
    !directMatch && weightProducts.length > 0
      ? pluNumber >= 1 && pluNumber <= weightProducts.length
        ? weightProducts[pluNumber - 1]
        : pluCode.endsWith('000') &&
          shortPluIndex >= 1 &&
          shortPluIndex <= weightProducts.length
        ? weightProducts[shortPluIndex - 1]
        : null
      : null;

  const matchedProduct = directMatch || positionalWeightMatch;
  if (!matchedProduct) {
    return null;
  }

  const unitStr = matchedProduct.unit || '';
  const baseGrams =
    unitStr.includes('250') || unitStr.includes('ربع')
      ? 250
      : unitStr.includes('500') || unitStr.includes('نصف')
      ? 500
      : unitStr.includes('125') || unitStr.includes('ثمن')
      ? 125
      : unitStr.includes('تولة') || unitStr.includes('12 جرام')
      ? 12
      : unitStr.includes('10 جرام')
      ? 10
      : 1000;

  const isPriceEmbedded = prefix === '28' || prefix === '29';

  const safeNameAr = (matchedProduct.nameAr || matchedProduct.nameEg || matchedProduct.nameEn || 'صنف ميزان').split('(')[0].trim();
  const safeNameEg = matchedProduct.nameEg || safeNameAr;
  const safeCost = Number(matchedProduct.cost) || 0;

  if (isPriceEmbedded) {
    const calculatedPrice = roundMoney(rawMetricValue >= 100 ? rawMetricValue / 100 : rawMetricValue);
    const weightRatio = matchedProduct.price > 0 ? calculatedPrice / matchedProduct.price : 1;
    const weightGrams = Math.max(1, Math.round(baseGrams * weightRatio));
    const weightKg = Number((weightGrams / 1000).toFixed(3));
    const calculatedCost = Math.max(0.5, multiplyMoney(safeCost, weightRatio));

    return {
      scaledProduct: {
        ...matchedProduct,
        id: `${matchedProduct.id}-scale-p-${calculatedPrice}`,
        nameAr: `${safeNameAr} (ميزان ${weightGrams} جم)`,
        nameEg: `${safeNameEg} — ميزان (${weightGrams} جم / ${calculatedPrice} ج.م)`,
        price: calculatedPrice,
        cost: calculatedCost,
        unit: `${weightGrams} جم`,
      },
      baseProduct: matchedProduct,
      weightGrams,
      weightKg,
      calculatedPrice,
    };
  }

  const weightGrams = rawMetricValue;
  const weightRatio = weightGrams / baseGrams;
  const calculatedPrice = Math.max(1, roundMoney(multiplyMoney(matchedProduct.price, weightRatio)));
  const calculatedCost = Math.max(0.5, roundMoney(multiplyMoney(safeCost, weightRatio)));
  const weightKg = Number((weightGrams / 1000).toFixed(3));

  return {
    scaledProduct: {
      ...matchedProduct,
      id: `${matchedProduct.id}-scale-${weightGrams}g`,
      nameAr: `${safeNameAr} (ميزان ${weightGrams} جم)`,
      nameEg: `${safeNameEg} — وزن ميزان (${weightGrams} جم / ${weightKg} كجم)`,
      price: calculatedPrice,
      cost: calculatedCost,
      unit: `${weightGrams} جم`,
    },
    baseProduct: matchedProduct,
    weightGrams,
    weightKg,
    calculatedPrice,
  };
}

export function searchCatalogFast(
  products: readonly Product[],
  rawQuery: string,
  selectedCategory: string,
  virtualBrandId: string = 'all'
): Product[] {
  const cleanQuery = rawQuery.trim().toLowerCase();
  const hasBrandFilter = virtualBrandId !== 'all';
  const hasCategoryFilter = selectedCategory !== 'all';

  if (!cleanQuery && !hasBrandFilter && !hasCategoryFilter) {
    return products as Product[];
  }

  return products.filter((product) => {
    if (hasBrandFilter && product.virtualBrandId && product.virtualBrandId !== virtualBrandId) {
      return false;
    }
    if (hasCategoryFilter && product.category !== selectedCategory) {
      return false;
    }
    if (!cleanQuery) return true;

    return (
      product.nameEg.toLowerCase().includes(cleanQuery) ||
      product.nameAr.toLowerCase().includes(cleanQuery) ||
      product.nameEn.toLowerCase().includes(cleanQuery) ||
      product.barcode.includes(cleanQuery) ||
      product.sku.toLowerCase().includes(cleanQuery)
    );
  });
}
