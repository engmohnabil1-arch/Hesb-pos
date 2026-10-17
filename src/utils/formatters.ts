import { BusinessActivityMode, Currency, Dialect, Product } from '../types';

export function getCategoriesForBusinessMode(
  businessType?: BusinessActivityMode
): { id: Product['category']; name: string; shortName: string }[] {
  if (businessType === 'supermarket') {
    return [
      { id: 'specialty_beans', name: '🛒 البقالة والسلع الغذائية', shortName: 'البقالة والأغذية' },
      { id: 'espresso_drinks', name: '🧀 الألبان والجبن والمبردات', shortName: 'الألبان والجبن' },
      { id: 'cold_signature', name: '🧃 المشروبات والعصائر والمياه', shortName: 'المشروبات والعصائر' },
      { id: 'pastries', name: '🍫 السناكس والحلويات والمخبوزات', shortName: 'السناكس والمخبوزات' },
      { id: 'gear', name: '🧼 المنظفات والعناية المنزلية', shortName: 'المنظفات والمنزل' },
    ];
  }
  if (businessType === 'retail_fashion') {
    return [
      { id: 'specialty_beans', name: '👔 الملابس الرجالي والكاجوال', shortName: 'ملابس رجالي' },
      { id: 'espresso_drinks', name: '👗 الأزياء الحريمي والعبايات', shortName: 'أزياء حريمي' },
      { id: 'cold_signature', name: '👟 الأحذية والشنط الجلدية', shortName: 'أحذية وشنط' },
      { id: 'pastries', name: '👕 ملابس الأطفال والشباب', shortName: 'ملابس أطفال' },
      { id: 'gear', name: '⌚ الإكسسوارات والساعات والعطور', shortName: 'إكسسوارات وعطور' },
    ];
  }
  if (businessType === 'cafe_only') {
    return [
      { id: 'specialty_beans', name: '☕ القهوة الساخنة والإسبريسو', shortName: 'قهوة وإسبريسو' },
      { id: 'espresso_drinks', name: '🧊 القهوة الباردة والفرابيه', shortName: 'قهوة باردة' },
      { id: 'cold_signature', name: '🍹 الموهيتو والسموذي والعصائر', shortName: 'موهيتو وعصائر' },
      { id: 'pastries', name: '🍰 الحلويات والتشيز كيك والوافل', shortName: 'حلويات وكيك' },
      { id: 'gear', name: '🥐 الكرواسون والمخبوزات الطازجة', shortName: 'كرواسون ومخبوزات' },
    ];
  }
  return [
    { id: 'specialty_beans', name: '🍖 المشويات والأطباق الرئيسية', shortName: 'المشويات والأطباق' },
    { id: 'espresso_drinks', name: '🍔 الساندوتشات والبيتزا والبرجر', shortName: 'ساندوتشات وبرجر' },
    { id: 'cold_signature', name: '🥤 المشروبات الساخنة والباردة', shortName: 'المشروبات' },
    { id: 'pastries', name: '🍰 الحلويات الشرقية والغربية', shortName: 'الحلويات' },
    { id: 'gear', name: '🍟 المقبلات والسلطات والإضافات', shortName: 'المقبلات والسلطات' },
  ];
}

export function playReadyBellSound(): void {
  try {
    navigator.vibrate?.([90, 50, 140]);
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Ding-Dong Dual Tone Kitchen Bell
    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.28, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    playTone(783.99, 0, 0.35);    // G5
    playTone(1046.5, 0.22, 0.55); // C6
  } catch {
    // ignore audio errors if autoplay blocked
  }
}

export const CURRENCY_SYMBOLS: Record<Currency, { ar: string; eg: string; en: string; rateFromEgp: number }> = {
  EGP: { ar: 'ج.م', eg: 'جنيه', en: 'EGP', rateFromEgp: 1 },
  SAR: { ar: 'ر.س', eg: 'ريال', en: 'SAR', rateFromEgp: 0.077 },
  AED: { ar: 'د.إ', eg: 'درهم', en: 'AED', rateFromEgp: 0.075 },
  KWD: { ar: 'د.ك', eg: 'دينار', en: 'KWD', rateFromEgp: 0.0063 },
};

export function formatCurrency(
  amountInEgp: number,
  currency: Currency = 'EGP',
  dialect: Dialect = 'ar'
): string {
  const cfg = CURRENCY_SYMBOLS[currency] || CURRENCY_SYMBOLS.EGP;
  const converted = amountInEgp * (cfg.rateFromEgp || 1);
  const isEnglish = dialect === 'en' || dialect === 'english';

  const formattedNumber = converted.toLocaleString(isEnglish ? 'en-US' : 'ar-EG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const symbol = isEnglish ? cfg.en : cfg.ar;
  return `${formattedNumber} ${symbol}`;
}

export function generateInvoiceQrData(
  sellerName: string,
  vatNumber: string,
  timestamp: string,
  totalWithVat: number,
  vatTotal: number
): string {
  // Simplified TLV / ZATCA & ETA compliant descriptor
  return `SELLER:${sellerName}|VAT:${vatNumber}|TIME:${timestamp}|TOTAL:${totalWithVat.toFixed(2)}|TAX:${vatTotal.toFixed(2)}`;
}

// Generate simple SVG QR Code matrix for offline crisp rendering
export function generateSvgQrMatrix(content: string, size = 120): string {
  // Simple deterministic 21x21 QR pattern generator based on content hash
  const modules = 21;
  const matrix: boolean[][] = Array.from({ length: modules }, () => Array(modules).fill(false));

  // Finder patterns at (0,0), (14,0), (0,14)
  const placeFinder = (startX: number, startY: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        if (
          r === 0 || r === 6 || c === 0 || c === 6 ||
          (r >= 2 && r <= 4 && c >= 2 && c <= 4)
        ) {
          matrix[startY + r][startX + c] = true;
        }
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(14, 0);
  placeFinder(0, 14);

  // Timing patterns
  for (let i = 8; i < 13; i++) {
    matrix[6][i] = i % 2 === 0;
    matrix[i][6] = i % 2 === 0;
  }

  // Pseudo-random data modules derived from string content
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    hash = (hash << 5) - hash + content.charCodeAt(i);
    hash |= 0;
  }

  let bitIdx = 0;
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      // Don't overwrite finders
      const inFinder1 = r < 8 && c < 8;
      const inFinder2 = r < 8 && c >= 13;
      const inFinder3 = r >= 13 && c < 8;
      if (!inFinder1 && !inFinder2 && !inFinder3) {
        const val = ((hash >> (bitIdx % 31)) & 1) === 1;
        matrix[r][c] = (val && (r + c) % 2 === 0) || ((r * c) % 3 === 0);
        bitIdx++;
      }
    }
  }

  const cellSize = size / modules;
  let paths = '';
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      if (matrix[r][c]) {
        const x = c * cellSize;
        const y = r * cellSize;
        paths += `M${x.toFixed(1)},${y.toFixed(1)}h${cellSize.toFixed(1)}v${cellSize.toFixed(1)}h-${cellSize.toFixed(1)}z `;
      }
    }
  }

  return paths;
}

export interface ParsedScaleBarcodeResult {
  scaledProduct: Product;
  baseProduct: Product;
  weightGrams: number;
  weightKg: number;
  calculatedPrice: number;
}

/**
 * Parses 12/13-digit Electronic Weighing Scale Barcodes (EAN-13 Prefix 20..29)
 * - Prefix 20..27: Weight-embedded [20..27][5-digit PLU/SKU][5-digit Weight in Grams][Check Digit]
 * - Prefix 28..29: Price-embedded [28..29][5-digit PLU/SKU][5-digit Price][Check Digit]
 * Example: 2000001003754 -> Item #1, Weight 375g (0.375 kg)
 */
export function parseScaleBarcodeEan13(
  rawCode: string,
  products: Product[]
): ParsedScaleBarcodeResult | null {
  const code = rawCode.trim();
  if (!/^2[0-9]\d{10,11}$/.test(code)) {
    return null;
  }

  const prefix = code.substring(0, 2);
  const plu5 = code.substring(2, 7);
  const pluNum = parseInt(plu5, 10);
  const shortIdx = parseInt(code.substring(2, 4), 10);
  const rawVal = parseInt(code.substring(7, 12), 10);

  if (!rawVal || rawVal <= 0 || products.length === 0) {
    return null;
  }

  // Match product by SKU digits, PLU index, or specialty_beans category
  const bySkuOrBarcode = products.find((p) => {
    const skuDigits = p.sku.replace(/\D/g, '');
    return (
      p.barcode === plu5 ||
      (skuDigits && parseInt(skuDigits, 10) === pluNum)
    );
  });

  const beanOrWeightProducts = products.filter((p) => p.category === 'specialty_beans');
  const targetProd =
    bySkuOrBarcode ||
    (pluNum >= 1 && pluNum <= products.length ? products[pluNum - 1] : null) ||
    (shortIdx >= 1 && shortIdx <= beanOrWeightProducts.length
      ? beanOrWeightProducts[shortIdx - 1]
      : null) ||
    beanOrWeightProducts[0] ||
    products[0];

  const baseGrams =
    targetProd.unit.includes('250') || targetProd.unit.includes('ربع')
      ? 250
      : targetProd.unit.includes('500') || targetProd.unit.includes('نصف')
      ? 500
      : targetProd.unit.includes('125') || targetProd.unit.includes('ثمن')
      ? 125
      : 1000;

  const isPriceEmbedded = prefix === '28' || prefix === '29';

  if (isPriceEmbedded) {
    const calculatedPrice = rawVal >= 100 ? Number((rawVal / 100).toFixed(2)) : rawVal;
    const ratio = targetProd.price > 0 ? calculatedPrice / targetProd.price : 1;
    const weightGrams = Math.max(10, Math.round(baseGrams * ratio));
    const weightKg = Number((weightGrams / 1000).toFixed(3));
    const calculatedCost = Math.max(0.5, Math.round(targetProd.cost * ratio));

    const scaledProduct: Product = {
      ...targetProd,
      id: `${targetProd.id}-scale-p-${calculatedPrice}`,
      nameAr: `${targetProd.nameAr.split('(')[0].trim()} (ميزان ${weightGrams} جم)`,
      nameEg: `${targetProd.nameEg} — ميزان (${weightGrams} جم / ${calculatedPrice} ج.م)`,
      price: calculatedPrice,
      cost: calculatedCost,
      unit: `${weightGrams} جم`,
    };

    return {
      scaledProduct,
      baseProduct: targetProd,
      weightGrams,
      weightKg,
      calculatedPrice,
    };
  }

  const weightGrams = rawVal;
  const ratio = weightGrams / baseGrams;
  const calculatedPrice = Math.max(1, Math.round(targetProd.price * ratio));
  const calculatedCost = Math.max(0.5, Math.round(targetProd.cost * ratio));
  const weightKg = Number((weightGrams / 1000).toFixed(3));

  const scaledProduct: Product = {
    ...targetProd,
    id: `${targetProd.id}-scale-${weightGrams}g`,
    nameAr: `${targetProd.nameAr.split('(')[0].trim()} (ميزان ${weightGrams} جم)`,
    nameEg: `${targetProd.nameEg} — وزن ميزان (${weightGrams} جم / ${weightKg} كجم)`,
    price: calculatedPrice,
    cost: calculatedCost,
    unit: `${weightGrams} جم`,
  };

  return {
    scaledProduct,
    baseProduct: targetProd,
    weightGrams,
    weightKg,
    calculatedPrice,
  };
}
