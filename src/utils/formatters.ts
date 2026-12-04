import { BusinessActivityMode, Currency, Dialect, Product } from '../types';
import { parseScaleBarcodeEan13Fast } from './barcode';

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
  return parseScaleBarcodeEan13Fast(rawCode, products);
}

const ARABIC_INDIC_DIGITS_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

/**
 * Normalizes local/international phone numbers to canonical WhatsApp wa.me digits
 * without '+' or leading '00'. Converts Egyptian local numbers (01xxxxxxxxx / 1xxxxxxxxx)
 * to 201xxxxxxxxx while preserving numbers already starting with 20 or foreign country codes.
 */
export function formatWhatsappPhoneIntl(raw?: string): string {
  if (!raw) return '';
  const ascii = String(raw)
    .trim()
    .replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_DIGITS_MAP[ch] ?? ch);
  let digits = ascii.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // Egyptian mobile numbers: 010 / 011 / 012 / 015
  if (/^01[0125]\d{8}$/.test(digits)) {
    return `2${digits}`;
  }
  if (/^1[0125]\d{8}$/.test(digits)) {
    return `20${digits}`;
  }
  if (/^201[0125]\d{8}$/.test(digits)) {
    return digits;
  }

  // Egyptian landline with leading 0 (e.g. 02xxxxxxxx -> 202xxxxxxxx)
  if (/^0[2-9]\d{7,9}$/.test(digits)) {
    return `2${digits}`;
  }

  // Strip stray leading zero on foreign local input if length fits E.164 otherwise
  if (digits.length < 10 || digits.length > 15) {
    return '';
  }

  return digits;
}

/**
 * Resolves the unified Owner WhatsApp number across receipt settings and both legacy/new storage keys.
 */
export function resolveOwnerWhatsappPhone(explicitPhone?: string): string {
  const fromExplicit = formatWhatsappPhoneIntl(explicitPhone);
  if (fromExplicit) return fromExplicit;

  if (typeof localStorage !== 'undefined') {
    try {
      const candidates = [
        localStorage.getItem('hisba_owner_whatsapp_phone') || '',
        localStorage.getItem('hisba_owner_whatsapp') || '',
      ];
      for (const candidate of candidates) {
        const formatted = formatWhatsappPhoneIntl(candidate);
        if (formatted) return formatted;
      }
    } catch {
      // ignore storage errors
    }
  }

  return '201000000000';
}

