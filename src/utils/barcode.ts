import { Product } from '../types/Product';
import { multiplyMoney, roundMoney } from './money';

export interface BarcodeIndex {
  byExactBarcode: Map<string, Product>;
  byLowerSku: Map<string, Product>;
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

export function createBarcodeIndex(products: readonly Product[]): BarcodeIndex {
  const byExactBarcode = new Map<string, Product>();
  const byLowerSku = new Map<string, Product>();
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
    if (product.category === 'specialty_beans') {
      weightCatalog.push(product);
    }
  }

  return {
    byExactBarcode,
    byLowerSku,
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
      null
    );
  }

  const lowerCode = cleanCode.toLowerCase();
  return (
    products.find(
      (product) =>
        product.barcode === cleanCode ||
        (product.sku && product.sku.toLowerCase() === lowerCode)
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

  const weightProducts = index ? index.weightCatalog : products.filter((p) => p.category === 'specialty_beans');
  const matchedProduct =
    (index ? index.byExactBarcode.get(pluCode) || index.byPluDigits.get(pluNumber) : null) ||
    products.find((product) => {
      const digits = product.sku.replace(/\D/g, '');
      return product.barcode === pluCode || (digits !== '' && parseInt(digits, 10) === pluNumber);
    }) ||
    (pluNumber >= 1 && pluNumber <= products.length ? products[pluNumber - 1] : null) ||
    (shortPluIndex >= 1 && shortPluIndex <= weightProducts.length
      ? weightProducts[shortPluIndex - 1]
      : null) ||
    weightProducts[0] ||
    products[0];

  const baseGrams =
    matchedProduct.unit.includes('250') || matchedProduct.unit.includes('ربع')
      ? 250
      : matchedProduct.unit.includes('500') || matchedProduct.unit.includes('نصف')
      ? 500
      : matchedProduct.unit.includes('125') || matchedProduct.unit.includes('ثمن')
      ? 125
      : 1000;

  const isPriceEmbedded = prefix === '28' || prefix === '29';

  if (isPriceEmbedded) {
    const calculatedPrice = roundMoney(rawMetricValue >= 100 ? rawMetricValue / 100 : rawMetricValue);
    const weightRatio = matchedProduct.price > 0 ? calculatedPrice / matchedProduct.price : 1;
    const weightGrams = Math.max(10, Math.round(baseGrams * weightRatio));
    const weightKg = Number((weightGrams / 1000).toFixed(3));
    const calculatedCost = Math.max(0.5, multiplyMoney(matchedProduct.cost, weightRatio));

    return {
      scaledProduct: {
        ...matchedProduct,
        id: `${matchedProduct.id}-scale-p-${calculatedPrice}`,
        nameAr: `${matchedProduct.nameAr.split('(')[0].trim()} (ميزان ${weightGrams} جم)`,
        nameEg: `${matchedProduct.nameEg} — ميزان (${weightGrams} جم / ${calculatedPrice} ج.م)`,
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
  const calculatedCost = Math.max(0.5, roundMoney(multiplyMoney(matchedProduct.cost, weightRatio)));
  const weightKg = Number((weightGrams / 1000).toFixed(3));

  return {
    scaledProduct: {
      ...matchedProduct,
      id: `${matchedProduct.id}-scale-${weightGrams}g`,
      nameAr: `${matchedProduct.nameAr.split('(')[0].trim()} (ميزان ${weightGrams} جم)`,
      nameEg: `${matchedProduct.nameEg} — وزن ميزان (${weightGrams} جم / ${weightKg} كجم)`,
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
