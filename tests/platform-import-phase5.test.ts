// Phase 5 guard: Salla/Zid platform CSV import is header-driven.
// Legacy Hesba positional CSV must keep working via parseProductsFromCsv;
// platform sheets (any column order, extra columns) must map by header
// aliases, match existing products by SKU/barcode/name, and never zero-out
// existing values for empty cells.
import { parsePlatformProductsCsv } from '../src/utils/platformImport.ts';
import { parseProductsFromCsv } from '../src/utils/dataImportExport.ts';
import type { Product } from '../src/types';

const failures: string[] = [];
function check(name: string, cond: boolean, detail = '') {
  if (!cond) failures.push(detail ? `${name} — ${detail}` : name);
}

const existing: Product[] = [
  {
    id: 'p1',
    sku: 'ABC-1',
    barcode: '622111',
    nameAr: 'كابتشينو',
    nameEg: 'كابتشينو',
    nameEn: 'Cappuccino',
    category: 'espresso_drinks',
    price: 45,
    cost: 18,
    stock: 100,
    unit: 'كوب',
    imageUrl: '',
    lowStockThreshold: 10,
  },
];

// Salla-flavoured sheet: shuffled order + extra columns (weight, images, HS code)
const sallaCsv = [
  'اسم المنتج,الكمية,سعر البيع,الكود,الوزن,الباركود,القسم,HS Code',
  'كابتشينو,80,50,,0.5,,',
  'شاي أخضر,30,25,TEA-9,0.2,622222,مشروبات,0902',
  '',
].join('\n');

const r1 = parsePlatformProductsCsv(sallaCsv, existing);
check('salla: one update by name', r1.updatedCount === 1, String(r1.updatedCount));
check('salla: one add', r1.addedCount === 1, String(r1.addedCount));
check('salla: detected salla', r1.detected === 'salla', r1.detected);
check('salla: weight column ignored', r1.ignoredColumns.includes('الوزن'));
const cap = r1.importedProducts.find((p) => p.id === 'p1');
check('salla: price updated', cap?.price === 50, String(cap?.price));
check('salla: stock updated', cap?.stock === 80, String(cap?.stock));
check('salla: empty cost cell keeps existing', cap?.cost === 18, String(cap?.cost));
check('salla: empty sku keeps existing', cap?.sku === 'ABC-1');
const tea = r1.importedProducts.find((p) => p.sku === 'TEA-9');
check('salla: new product barcode kept', tea?.barcode === '622222');
check('salla: new product category label', tea?.categoryNameAr === 'مشروبات');
check('salla: no mutation of input', existing[0].price === 45);

// Zid-flavoured sheet: English headers + SKU match updates price only
const zidCsv = [
  'SKU,Name,Price,Cost,Quantity,Barcode',
  'abc-1,Cappuccino XL,55,,120,',
].join('\n');
const r2 = parsePlatformProductsCsv(zidCsv, existing);
check('zid: matched by case-insensitive sku', r2.updatedCount === 1);
const cap2 = r2.importedProducts.find((p) => p.id === 'p1');
check('zid: price updated', cap2?.price === 55);
check('zid: stock updated', cap2?.stock === 120);
check('zid: cost preserved on empty', cap2?.cost === 18);
check('zid: name updated', cap2?.nameAr === 'Cappuccino XL');

// Arabic-Indic digits + thousands separators
const arCsv = ['الاسم,السعر,الكمية', 'منتج جديد,١٢٥٠,٤٥'].join('\n');
const r3 = parsePlatformProductsCsv(arCsv, existing);
const ar = r3.importedProducts.find((p) => p.nameAr === 'منتج جديد');
check('arabic digits price', ar?.price === 1250, String(ar?.price));
check('arabic digits stock', ar?.stock === 45, String(ar?.stock));

// Empty-name rows are skipped and counted
const skipCsv = ['الاسم,السعر', ',10', 'منتج,20'].join('\n');
const r4 = parsePlatformProductsCsv(skipCsv, existing);
check('empty-name row skipped', r4.skippedRows === 1 && r4.addedCount === 1);

// Headerless/unknown sheet → honest zero-import, no crash
const r5 = parsePlatformProductsCsv('foo,bar\n1,2', existing);
check('unknown headers: zero import', r5.addedCount === 0 && r5.updatedCount === 0);
check('unknown headers: products untouched', r5.importedProducts.length === 1);

// Legacy Hesba positional template still parses (regression guard)
const legacyCsv = [
  'ID,الكود (SKU),الاسم (Name),القسم (Category),السعر (Price),التكلفة (Cost),الرصيد (Stock),الوحدة (Unit),الباركود (Barcode),حد النواقص (LowStock)',
  'p1,ABC-1,كابتشينو,espresso_drinks,60,20,90,كوب,622111,10',
].join('\n');
const legacy = parseProductsFromCsv(legacyCsv, existing);
const legacyCap = legacy.importedProducts.find((p) => p.id === 'p1');
check('legacy parser still updates price', legacyCap?.price === 60, String(legacyCap?.price));
check('legacy parser counts update', legacy.updatedCount === 1);

if (failures.length) {
  console.error('platform import phase5: FAIL\n' + failures.join('\n'));
  process.exit(1);
}
console.log('platform import phase5: 23/23 passed');
