// Platform CSV import (Salla / Zid exports) — phase 5.
//
// Salla and Zid both import/export product sheets whose columns follow the
// product page: names, SKU, prices and cost, weight, quantity, categories,
// publishing, images, tax, shipping (Zid Help Center, "Import and export
// products"). Column order and extra columns vary between platforms and
// template versions, so this parser is HEADER-DRIVEN: it recognizes name /
// sku / price / cost / quantity / barcode / category columns by alias
// (Arabic + English) instead of assuming fixed positions like the legacy
// Hesba-template parser (parseProductsFromCsv, which stays untouched).
//
// Mapping rules:
// - existing product matched by SKU (case-insensitive), then by barcode,
//   then by exact name; unmatched rows are added as new products.
// - missing/empty cells keep the existing value (never zero-out data).
// - prices/stocks reuse the Arabic-digit + thousands-separator tolerant
//   normalizer behaviour (latin + arabic-indic digits).
// - `indexOnly` fields (weight, images, tax, shipping...) are ignored on
//   import — Hesba products have no such fields; they are counted so the
//   caller can tell the user what was dropped.

import { Product } from '../types';
import { sanitizeImageUrl } from './urlSecurity';

export type PlatformKind = 'salla' | 'zid' | 'generic';

export interface PlatformImportResult {
  importedProducts: Product[];
  addedCount: number;
  updatedCount: number;
  skippedRows: number;
  /** Header names from the file that matched no known field. */
  ignoredColumns: string[];
  /** Detected platform flavour from header shape. */
  detected: PlatformKind;
}

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

function normalizeNum(raw: string | undefined): number | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  const latin = trimmed
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[،,\u066C\s]/g, '')
    .replace(/\u066B/g, '.');
  const parsed = Number(latin);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

type FieldKey =
  | 'id'
  | 'sku'
  | 'name'
  | 'price'
  | 'cost'
  | 'stock'
  | 'barcode'
  | 'category'
  | 'unit'
  | 'description';

const FIELD_ALIASES: Record<FieldKey, string[]> = {
  id: ['id', 'معرف', 'رقم المنتج', 'product id'],
  sku: ['sku', 'الكود', 'كود المنتج', 'الرمز', 'رمز المنتج'],
  name: [
    'name',
    'اسم المنتج',
    'الاسم',
    'product name',
    'الاسم بالعربية',
    'name (ar)',
    'name_ar',
  ],
  price: [
    'price',
    'السعر',
    'سعر البيع',
    'سعر المنتج',
    'sale price',
    'selling price',
    'retail price',
  ],
  cost: ['cost', 'التكلفة', 'سعر التكلفة', 'cost price'],
  stock: ['quantity', 'الكمية', 'الرصيد', 'المخزون', 'stock', 'qty'],
  barcode: ['barcode', 'الباركود', 'gtin', 'ean', 'upc'],
  category: ['category', 'القسم', 'التصنيف', 'categories', 'الفئة'],
  unit: ['unit', 'الوحدة'],
  description: ['description', 'الوصف', 'وصف المنتج'],
};

function headerKey(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[\uFEFF]/g, '')
    .replace(/\s+/g, ' ');
}

function matchField(header: string): FieldKey | null {
  const h = headerKey(header);
  if (!h) return null;
  for (const key of Object.keys(FIELD_ALIASES) as FieldKey[]) {
    if (FIELD_ALIASES[key].includes(h)) return key;
  }
  // substring fallback for headers like "سعر البيع (جنيه)" / "Price (EGP)"
  for (const key of Object.keys(FIELD_ALIASES) as FieldKey[]) {
    for (const alias of FIELD_ALIASES[key]) {
      if (h.includes(alias)) return key;
    }
  }
  return null;
}

function detectPlatform(headers: string[]): PlatformKind {
  const joined = headers.map(headerKey).join(' | ');
  // Zid quantity-update sheets carry inventory-operation flavoured headers;
  // Salla sheets carry discount-date / HS-code flavoured headers. We only
  // use this for reporting — parsing is identical.
  if (/hs code|رمز النظام|discount|خصم|تاريخ.*خصم|سلة|salla/.test(joined)) return 'salla';
  if (/inventory|عمليات المخزون|نوع العملية|operation|زد|zid/.test(joined)) return 'zid';
  return 'generic';
}

/**
 * Parse a Salla/Zid (or any headered) product CSV into Hesba products.
 * Headers must be present in row 1. Never mutates `existingProducts`.
 */
export function parsePlatformProductsCsv(
  csvText: string,
  existingProducts: Product[]
): PlatformImportResult {
  const cleanText = csvText.replace(/^\uFEFF/, '').trim();
  const lines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const base: PlatformImportResult['detected'] = 'generic';
  if (lines.length < 2) {
    return {
      importedProducts: existingProducts,
      addedCount: 0,
      updatedCount: 0,
      skippedRows: 0,
      ignoredColumns: [],
      detected: base,
    };
  }

  const headers = parseCsvLine(lines[0]);
  const colField: (FieldKey | null)[] = headers.map(matchField);
  const ignoredColumns = headers.filter((h, i) => !colField[i] && h.trim());
  const detected = detectPlatform(headers);

  const hasName = colField.includes('name');
  if (!hasName) {
    // Not a headered platform sheet — caller should fall back to the
    // legacy positional parser. Report zero-import honestly.
    return {
      importedProducts: existingProducts,
      addedCount: 0,
      updatedCount: 0,
      skippedRows: lines.length - 1,
      ignoredColumns,
      detected,
    };
  }

  const bySku = new Map<string, Product>();
  const byBarcode = new Map<string, Product>();
  const byName = new Map<string, Product>();
  const result = new Map<string, Product>();
  for (const p of existingProducts) {
    result.set(p.id, p);
    if (p.sku) bySku.set(p.sku.trim().toLowerCase(), p);
    if (p.barcode) byBarcode.set(p.barcode.trim(), p);
    byName.set(p.nameAr.trim().toLowerCase(), p);
    if (p.nameEg && p.nameEg !== p.nameAr) {
      byName.set(p.nameEg.trim().toLowerCase(), p);
    }
  }

  const validCategories: Product['category'][] = [
    'specialty_beans',
    'espresso_drinks',
    'cold_signature',
    'pastries',
    'gear',
  ];
  const batchStamp = Date.now().toString().slice(-6);
  let addedCount = 0;
  let updatedCount = 0;
  let skippedRows = 0;

  const cell = (cols: string[], field: FieldKey): string => {
    const idx = colField.indexOf(field);
    return idx >= 0 ? (cols[idx] || '').trim() : '';
  };

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const name = cell(cols, 'name');
    if (!name) {
      skippedRows++;
      continue;
    }

    const skuRaw = cell(cols, 'sku');
    const barcodeRaw = cell(cols, 'barcode');
    const existing =
      (skuRaw ? bySku.get(skuRaw.toLowerCase()) : undefined) ||
      (barcodeRaw ? byBarcode.get(barcodeRaw) : undefined) ||
      byName.get(name.toLowerCase()) ||
      undefined;

    const catRaw = cell(cols, 'category');
    const category: Product['category'] = validCategories.includes(
      catRaw as Product['category']
    )
      ? (catRaw as Product['category'])
      : existing?.category || 'espresso_drinks';

    const price = normalizeNum(cell(cols, 'price')) ?? existing?.price ?? 0;
    const cost = normalizeNum(cell(cols, 'cost')) ?? existing?.cost ?? 0;
    const stock = normalizeNum(cell(cols, 'stock')) ?? existing?.stock ?? 0;
    const unit = cell(cols, 'unit') || existing?.unit || 'قطعة';
    const description = cell(cols, 'description') || existing?.description;

    if (existing) {
      const updated: Product = {
        ...existing,
        sku: skuRaw || existing.sku,
        barcode: barcodeRaw || existing.barcode,
        nameAr: name,
        nameEg: existing.nameEg || name,
        category,
        categoryNameAr:
          catRaw && !validCategories.includes(catRaw as Product['category'])
            ? catRaw
            : existing.categoryNameAr,
        price: Math.max(0, price),
        cost: Math.max(0, cost),
        stock: Math.max(0, stock),
        unit,
        imageUrl: sanitizeImageUrl(existing.imageUrl),
        ...(description ? { description } : {}),
      };
      result.set(existing.id, updated);
      updatedCount++;
    } else {
      const id =
        cell(cols, 'id') || `prod-plat-${batchStamp}-${i}`;
      const product: Product = {
        id,
        sku: skuRaw || `SKU-${batchStamp}-${i}`,
        barcode:
          barcodeRaw || `622${batchStamp}${String(i).padStart(4, '0')}`,
        nameAr: name,
        nameEg: name,
        nameEn: name,
        category,
        ...(catRaw && !validCategories.includes(catRaw as Product['category'])
          ? { categoryNameAr: catRaw }
          : {}),
        price: Math.max(0, price),
        cost: Math.max(0, cost),
        stock: Math.max(0, stock),
        unit,
        imageUrl: '',
        lowStockThreshold: 10,
        ...(description ? { description } : {}),
      };
      result.set(id, product);
      addedCount++;
    }
  }

  return {
    importedProducts: [...result.values()],
    addedCount,
    updatedCount,
    skippedRows,
    ignoredColumns,
    detected,
  };
}
