import { BusinessActivityMode, Product } from '../types';
import cafeShowcaseImg from '../assets/images/cafe_pos_showcase_1791029889114.jpg';
import posHeroBannerImg from '../assets/images/pos_hero_banner_1791029875685.jpg';
import { downloadCsvFile } from './csv';
import { sanitizeImageUrl } from './urlSecurity';
import {
  applySectorHubsSnapshot,
  collectSectorHubsSnapshot,
  isSectorHubStorageKey,
} from './sectorHubSync';
import {
  RECOVERY_ENVELOPE_PREFIX,
  openBackupWithRecoveryKey,
  sealBackupWithRecoveryKey,
  sha256HexUtf8,
} from './securityEngine';

// SECURITY (audit L-17): a backup file is an unsigned JSON blob that the operator is asked to
// import. A digest cannot stop a determined attacker who rewrites both the payload and the
// digest, but it does make silent corruption and casual tampering (a swapped key, an edited
// PIN, a truncated download) impossible to miss, and it gives the restore path something
// concrete to refuse. Sealed (.hsbrec) files are additionally authenticated by AES-GCM.
const BACKUP_INTEGRITY_KEY = '__integrity';

function computeBackupDigest(dataWithoutSeal: Record<string, unknown>): string {
  return sha256HexUtf8(JSON.stringify(dataWithoutSeal));
}

/**
 * Generates a UTF-8 BOM CSV string of all products so Microsoft Excel opens Arabic text cleanly.
 */
export function exportProductsToCsv(
  products: Product[],
  businessType: BusinessActivityMode = 'restaurant_cafe'
): void {
  const headers = [
    'ID',
    'الكود (SKU)',
    'الاسم (Name)',
    'القسم (Category)',
    'السعر (Price)',
    'التكلفة (Cost)',
    'الرصيد (Stock)',
    'الوحدة (Unit)',
    'الباركود (Barcode)',
    'حد النواقص (LowStock)',
    'تتبع المخزون (TrackStock)',
  ];

  const rows = products.map((p) => {
    const isTracked = p.trackStock !== false;
    return [
      p.id,
      p.sku,
      p.nameEg || p.nameAr,
      p.category,
      p.price,
      p.cost,
      isTracked ? p.stock : 0,
      p.unit,
      p.barcode || '',
      isTracked ? p.lowStockThreshold || 5 : 0,
      isTracked ? 'true' : 'false',
    ];
  });

  downloadCsvFile(
    `hesba-${businessType}-catalog-${new Date().toISOString().slice(0, 10)}.csv`,
    headers,
    rows
  );
}

/**
 * Returns activity-specific Excel/CSV template sample rows for the active business type.
 */
export function getMenuCsvSamples(
  businessType: BusinessActivityMode = 'restaurant_cafe'
): Product[] {
  const samplesByActivity: Record<string, Product[]> = {
    electrical_hardware: [
      {
        id: 'elc_sample_1',
        sku: 'ELC-101',
        barcode: '622400101',
        nameAr: 'لفة سلك السويدي 3 مم أصلي (100 متر)',
        nameEg: 'لفة سلك السويدي 3 مم أصلي (100 متر)',
        nameEn: 'El Sewedy Wire 3mm Roll',
        category: 'specialty_beans',
        price: 2650,
        cost: 2350,
        stock: 30,
        unit: 'لفة 100م',
        lowStockThreshold: 5,
        imageUrl: '',
      },
      {
        id: 'elc_sample_2',
        sku: 'ELC-102',
        barcode: '622400102',
        nameAr: 'كشاف ليد فينوس غاطس 18 وات وورم ضمان 3 سنوات',
        nameEg: 'كشاف ليد فينوس غاطس 18 وات وورم ضمان 3 سنوات',
        nameEn: 'Venus LED Panel 18W',
        category: 'espresso_drinks',
        price: 185,
        cost: 135,
        stock: 80,
        unit: 'قطعة',
        lowStockThreshold: 10,
        imageUrl: '',
      },
    ],
    bookstore_stationary: [
      {
        id: 'bks_sample_1',
        sku: 'BKS-101',
        barcode: '978977101',
        nameAr: 'كتاب المعاصر لغة إنجليزية — الصف الثالث الثانوي',
        nameEg: 'كتاب المعاصر لغة إنجليزية — الصف الثالث الثانوي',
        nameEn: 'El Moasser English G12',
        category: 'specialty_beans',
        price: 310,
        cost: 245,
        stock: 50,
        unit: 'نسخة',
        lowStockThreshold: 10,
        imageUrl: '',
      },
      {
        id: 'bks_sample_2',
        sku: 'BKS-102',
        barcode: '978977102',
        nameAr: 'رزمة ورق تصوير A4 دبل إيه 80 جرام (500 ورقة)',
        nameEg: 'رزمة ورق تصوير A4 دبل إيه 80 جرام (500 ورقة)',
        nameEn: 'Double A Paper A4 Ream',
        category: 'pastries',
        price: 265,
        cost: 215,
        stock: 60,
        unit: 'رزمة',
        lowStockThreshold: 10,
        imageUrl: '',
      },
    ],
    gym_fitness: [
      {
        id: 'gym_sample_1',
        sku: 'GYM-101',
        barcode: '622900101',
        nameAr: 'اشتراك جيم ربع سنوي (3 شهور شامل الكارديو والحديد)',
        nameEg: 'اشتراك جيم ربع سنوي (3 شهور شامل الكارديو والحديد)',
        nameEn: '3-Month Gym Membership',
        category: 'services',
        price: 1800,
        cost: 0,
        costEstimated: true,
        costSource: 'service_line',
        stock: 0,
        trackStock: false,
        unit: 'عضوية 90 يوم',
        lowStockThreshold: 0,
        imageUrl: '',
      },
      {
        id: 'gym_sample_2',
        sku: 'GYM-102',
        barcode: '622900102',
        nameAr: 'سكوب واي بروتين أيزوليت جولد ستاندرد',
        nameEg: 'سكوب واي بروتين أيزوليت جولد ستاندرد',
        nameEn: 'Whey Protein Isolate Scoop',
        category: 'cold_signature',
        price: 95,
        cost: 55,
        stock: 120,
        unit: 'سكوب',
        lowStockThreshold: 15,
        imageUrl: '',
      },
    ],
    retail_fashion: [
      {
        id: 'fsh_sample_1',
        sku: 'FSH-101',
        barcode: '622500101',
        nameAr: 'قميص كاجوال قطن سليم فيت (مقاس L / XL)',
        nameEg: 'قميص كاجوال قطن سليم فيت (مقاس L / XL)',
        nameEn: 'Slim Fit Cotton Shirt',
        category: 'specialty_beans',
        price: 750,
        cost: 460,
        stock: 35,
        unit: 'قطعة',
        lowStockThreshold: 5,
        imageUrl: '',
      },
      {
        id: 'fsh_sample_2',
        sku: 'FSH-102',
        barcode: '622500102',
        nameAr: 'بنطلون جينز ليكرا تركي أزرق غامق',
        nameEg: 'بنطلون جينز ليكرا تركي أزرق غامق',
        nameEn: 'Turkish Denim Jeans',
        category: 'espresso_drinks',
        price: 890,
        cost: 540,
        stock: 40,
        unit: 'قطعة',
        lowStockThreshold: 6,
        imageUrl: '',
      },
    ],
    supermarket: [
      {
        id: 'spm_sample_1',
        sku: 'SPM-101',
        barcode: '622300101',
        nameAr: 'أرز مصري الضحى فاخر (كيس 1 كجم)',
        nameEg: 'أرز مصري الضحى فاخر (كيس 1 كجم)',
        nameEn: 'El Doha Rice 1Kg',
        category: 'specialty_beans',
        price: 42,
        cost: 34,
        stock: 150,
        unit: 'كيس 1 كجم',
        lowStockThreshold: 20,
        imageUrl: '',
      },
      {
        id: 'spm_sample_2',
        sku: 'SPM-102',
        barcode: '622300102',
        nameAr: 'زيت عباد الشمس كريستال (زجاجة 1.6 لتر)',
        nameEg: 'زيت عباد الشمس كريستال (زجاجة 1.6 لتر)',
        nameEn: 'Crystal Sunflower Oil 1.6L',
        category: 'espresso_drinks',
        price: 165,
        cost: 142,
        stock: 80,
        unit: 'زجاجة',
        lowStockThreshold: 12,
        imageUrl: '',
      },
    ],
    coffee_mill_only: [
      {
        id: 'mil_sample_1',
        sku: 'MIL-101',
        barcode: '622700101',
        nameAr: 'كرواسون فرنسي بالزبدة الطبيعية والجبنة الرومي (قطعة)',
        nameEg: 'كرواسون فرنسي بالزبدة الطبيعية والجبنة الرومي (قطعة)',
        nameEn: 'Fresh Oven Butter & Roumy Cheese Croissant',
        category: 'specialty_beans',
        price: 55,
        cost: 24,
        stock: 85,
        unit: 'قطعة',
        lowStockThreshold: 12,
        imageUrl: '',
      },
      {
        id: 'mil_sample_2',
        sku: 'MIL-102',
        barcode: '622700102',
        nameAr: 'ميني بيتزا ومعجنات ساليزون وباتون ساليه مشكل (كيلو)',
        nameEg: 'ميني بيتزا ومعجنات ساليزون وباتون ساليه مشكل (كيلو)',
        nameEn: 'Assorted Mini Pizza & Savory Bakery 1Kg',
        category: 'pastries',
        price: 310,
        cost: 165,
        stock: 45,
        unit: 'كجم',
        lowStockThreshold: 6,
        imageUrl: '',
      },
    ],
    produce_market: [
      {
        id: 'veg_sample_1',
        sku: 'VEG-101',
        barcode: '622910101',
        nameAr: 'طماطم بلدي فرز أول طازجة (كيلو بالوزن)',
        nameEg: 'طماطم بلدي فرز أول طازجة (كيلو بالوزن)',
        nameEn: 'Fresh Tomatoes 1Kg',
        category: 'specialty_beans',
        price: 20,
        cost: 13,
        stock: 150,
        unit: 'كجم',
        lowStockThreshold: 20,
        imageUrl: '',
      },
      {
        id: 'veg_sample_2',
        sku: 'VEG-102',
        barcode: '622910102',
        nameAr: 'مانجو عويس إسماعلاوي سكري (كيلو بالوزن)',
        nameEg: 'مانجو عويس إسماعلاوي سكري (كيلو بالوزن)',
        nameEn: 'Owais Mango 1Kg',
        category: 'espresso_drinks',
        price: 85,
        cost: 60,
        stock: 80,
        unit: 'كجم',
        lowStockThreshold: 15,
        imageUrl: '',
      },
    ],
    beauty_salon: [
      {
        id: 'sln_sample_1',
        sku: 'SLN-MEN-101',
        barcode: '622920101',
        nameAr: 'قص وتدريج شعر رجالي + تحديد ذقن واستشوار',
        nameEg: 'قص وتدريج شعر رجالي + تحديد ذقن واستشوار',
        nameEn: 'Men Haircut & Beard Trim',
        category: 'services',
        price: 160,
        cost: 25,
        stock: 0,
        trackStock: false,
        unit: 'حلاقة رجالي 💈',
        lowStockThreshold: 0,
        imageUrl: '',
      },
      {
        id: 'sln_sample_2',
        sku: 'SLN-WOM-102',
        barcode: '622920102',
        nameAr: 'غسيل وسشوار وويفي شعر حريمي + سيروم أرجان',
        nameEg: 'غسيل وسشوار وويفي شعر حريمي + سيروم أرجان',
        nameEn: 'Women Hair Blow-Dry & Styling',
        category: 'services',
        price: 250,
        cost: 45,
        stock: 0,
        trackStock: false,
        unit: 'كوافير حريمي 💇‍♀️',
        lowStockThreshold: 0,
        imageUrl: '',
      },
    ],
    perfumery: [
      {
        id: 'prf_sample_1',
        sku: 'PRF-101',
        barcode: '622930101',
        nameAr: 'عطر سوفاج ديور تركيب خاص (زجاجة 50 مل - تركيز 35%)',
        nameEg: 'عطر سوفاج ديور تركيب خاص (زجاجة 50 مل - تركيز 35%)',
        nameEn: 'Sauvage Custom Perfume 50ml',
        category: 'specialty_beans',
        price: 350,
        cost: 120,
        stock: 60,
        unit: 'زجاجة 50 مل',
        lowStockThreshold: 10,
        imageUrl: '',
      },
    ],
    patisserie_sweets: [
      {
        id: 'swt_sample_1',
        sku: 'SWT-101',
        barcode: '622940101',
        nameAr: 'بسبوسة بالسمن البلدي والبندق المحمص (كيلو صافي)',
        nameEg: 'بسبوسة بالسمن البلدي والبندق المحمص (كيلو صافي)',
        nameEn: 'Ghee & Hazelnut Basbousa 1Kg',
        category: 'specialty_beans',
        price: 340,
        cost: 185,
        stock: 30,
        unit: 'كجم',
        lowStockThreshold: 5,
        imageUrl: '',
      },
      {
        id: 'swt_sample_2',
        sku: 'SWT-102',
        barcode: '622940102',
        nameAr: 'تورتة نوتيلا وفيريرو روشيه (مقاس 24 - 10 أفراد)',
        nameEg: 'تورتة نوتيلا وفيريرو روشيه (مقاس 24 - 10 أفراد)',
        nameEn: 'Nutella & Ferrero Rocher Cake 24cm',
        category: 'cold_signature',
        price: 520,
        cost: 280,
        stock: 12,
        unit: 'تورتة',
        lowStockThreshold: 3,
        imageUrl: '',
      },
    ],
  };

  const defaultSamples: Product[] = [
    {
      id: 'p_sample_1',
      sku: 'ITEM-001',
      barcode: '6221001',
      nameAr: 'وجبة ميكس جريل مشويات ملكي',
      nameEg: 'وجبة ميكس جريل مشويات ملكي',
      nameEn: 'Royal Mix Grill Meal',
      category: 'specialty_beans',
      price: 360,
      cost: 195,
      stock: 100,
      unit: 'وجبة',
      lowStockThreshold: 15,
      imageUrl: '',
    },
    {
      id: 'p_sample_2',
      sku: 'ITEM-002',
      barcode: '6221002',
      nameAr: 'سبانش لاتيه بارد دبل شوت',
      nameEg: 'سبانش لاتيه بارد دبل شوت',
      nameEn: 'Iced Spanish Latte',
      category: 'cold_signature',
      price: 95,
      cost: 32,
      stock: 200,
      unit: 'كوب',
      lowStockThreshold: 20,
      imageUrl: '',
    },
  ];

  return samplesByActivity[businessType] || defaultSamples;
}

/**
 * Downloads an activity-specific Excel/CSV template with realistic sample rows for the active business type.
 */
export function downloadMenuCsvTemplate(
  businessType: BusinessActivityMode = 'restaurant_cafe'
): void {
  const selectedSamples = getMenuCsvSamples(businessType);
  exportProductsToCsv(selectedSamples, businessType);
}

/**
 * Parses an uploaded CSV file into Product objects for bulk menu import/update.
 */
export function parseProductsFromCsv(
  csvText: string,
  existingProducts: Product[]
): {
  importedProducts: Product[];
  addedCount: number;
  updatedCount: number;
} {
  const cleanText = csvText.replace(/^\uFEFF/, '').trim();
  const lines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { importedProducts: existingProducts, addedCount: 0, updatedCount: 0 };
  }

  const parseCsvLine = (line: string): string[] => {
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
  };

  const normalizeCsvNum = (raw: string | undefined): number | null => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return null;
    const latin = trimmed
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[،,\u066C\s]/g, '')
      .replace(/\u066B/g, '.');
    const parsed = Number(latin);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const mapById = new Map<string, Product>();
  const usedBarcodes = new Set<string>();
  const usedSkus = new Set<string>();
  existingProducts.forEach((p) => {
    mapById.set(p.id, p);
    if (p.barcode) usedBarcodes.add(p.barcode.trim());
    if (p.sku) usedSkus.add(p.sku.trim().toLowerCase());
  });

  let addedCount = 0;
  let updatedCount = 0;

  const validCategories: Product['category'][] = [
    'specialty_beans',
    'espresso_drinks',
    'cold_signature',
    'pastries',
    'gear',
    'services',
  ];

  const batchStamp = Date.now().toString().slice(-6);

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    if (cols.length < 5) continue;
    const [
      rawId,
      rawSku,
      rawName,
      rawCategory,
      rawPrice,
      rawCost,
      rawStock,
      rawUnit,
      rawBarcode,
      rawLowStock,
      rawTrackStock,
    ] = cols;
    const name = (rawName || '').trim();
    if (!name) continue;

    const id = (rawId || '').trim() || `prod-csv-${Date.now()}-${i}`;
    const existing = mapById.get(id);

    let sku = (rawSku || '').trim() || `SKU-${batchStamp}-${i}`;
    if (!existing && usedSkus.has(sku.toLowerCase())) {
      sku = `${sku}-${i}`;
    }
    usedSkus.add(sku.toLowerCase());

    const catClean = (rawCategory || '').trim() as Product['category'];
    const category: Product['category'] = validCategories.includes(catClean)
      ? catClean
      : existing?.category || 'espresso_drinks';

    const parsedPrice = normalizeCsvNum(rawPrice);
    const price = Math.max(0, parsedPrice ?? (existing?.price ?? 0));

    const parsedCost = normalizeCsvNum(rawCost);
    const cost = Math.max(0, parsedCost ?? (existing?.cost ?? 0));

    const trackToken = (rawTrackStock || '').trim().toLowerCase();
    const trackStock: boolean =
      trackToken === 'false' || trackToken === '0' || trackToken === 'no' || trackToken === 'لا'
        ? false
        : trackToken === 'true' || trackToken === '1' || trackToken === 'yes' || trackToken === 'نعم'
        ? true
        : category === 'services'
        ? false
        : existing?.trackStock ?? true;

    const parsedStock = normalizeCsvNum(rawStock);
    const stock = trackStock ? Math.max(0, parsedStock ?? (existing?.stock ?? 0)) : 0;

    const unit = (rawUnit || existing?.unit || 'قطعة').trim();

    let barcode = (rawBarcode || '').trim();
    if (!barcode) {
      barcode = existing?.barcode || `622${batchStamp}${String(i).padStart(4, '0')}`;
    }
    while (!existing && usedBarcodes.has(barcode)) {
      barcode = `${barcode}${i}`;
    }
    usedBarcodes.add(barcode);

    const parsedLowStock = normalizeCsvNum(rawLowStock);
    const lowStockThreshold = trackStock
      ? Math.max(1, parsedLowStock ?? (existing?.lowStockThreshold ?? 10))
      : 0;

    if (existing) {
      mapById.set(id, {
        ...existing,
        sku,
        nameAr: name,
        nameEg: name,
        category,
        price,
        cost,
        stock,
        trackStock,
        unit,
        barcode,
        lowStockThreshold,
        imageUrl: sanitizeImageUrl(existing.imageUrl),
      });
      updatedCount++;
    } else {
      mapById.set(id, {
        id,
        sku,
        barcode,
        nameAr: name,
        nameEg: name,
        nameEn: name,
        category,
        price,
        cost,
        stock,
        trackStock,
        unit,
        lowStockThreshold,
        imageUrl:
          category === 'specialty_beans'
            ? posHeroBannerImg
            : cafeShowcaseImg,
      });
      addedCount++;
    }
  }

  return {
    importedProducts: Array.from(mapById.values()),
    addedCount,
    updatedCount,
  };
}

/**
 * Exports all localStorage ERP keys and active state into a single timestamped JSON backup file.
 */
export function downloadFullSystemBackup(
  extraMeta?: Record<string, unknown>,
  recoveryKey?: string
): void {
  const storageObj: Record<string, unknown> = {};
  const rawStorageObj: Record<string, string> = {};

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (
      key &&
      (key.startsWith('hesba_') ||
        key.startsWith('hisba_') ||
        key.startsWith('royal_') ||
        key.startsWith('bunni_') ||
        key.startsWith('roastery_'))
    ) {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        rawStorageObj[key] = raw;
      }
      try {
        storageObj[key] = raw ? JSON.parse(raw) : raw;
      } catch {
        storageObj[key] = raw;
      }
    }
  }

  const backupData: Record<string, unknown> = {
    __backupVersion: '3.1',
    __exportedAt: new Date().toISOString(),
    ...extraMeta,
    hubs: collectSectorHubsSnapshot(
      typeof extraMeta?.businessType === 'string' ? extraMeta.businessType : undefined
    ),
    storage: storageObj,
    rawStorage: rawStorageObj,
  };
  // The seal is computed over everything EXCEPT itself and appended last, so a restored file
  // can be verified by deleting the field and re-hashing the same object.
  backupData[BACKUP_INTEGRITY_KEY] = {
    algo: 'SHA-256',
    digest: computeBackupDigest(backupData),
  };

  const actTag =
    extraMeta && typeof extraMeta.businessType === 'string'
      ? `-${extraMeta.businessType}`
      : '';
  // OWNER DECISION (recovery key): when a recovery key is supplied the whole file is sealed.
  // Without this, the encrypted records inside are only openable by THIS device's serial.
  const cleanRecoveryKey = String(recoveryKey || '').trim();
  const isSealed = cleanRecoveryKey.length > 0;
  const fileBody = isSealed
    ? sealBackupWithRecoveryKey(JSON.stringify(backupData), cleanRecoveryKey)
    : JSON.stringify(backupData, null, 2);
  const blob = new Blob([fileBody], {
    type: isSealed ? 'text/plain;charset=utf-8;' : 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = isSealed
    ? `hesba-erp-sealed-backup${actTag}-${new Date().toISOString().slice(0, 10)}.hsbrec`
    : `hesba-erp-full-backup${actTag}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Restores a full JSON backup into localStorage and returns true if valid.
 */
export function restoreFullSystemBackupFromJson(
  jsonText: string,
  recoveryKey?: string
): {
  ok: boolean;
  keysRestored: number;
  message: string;
  needsRecoveryKey?: boolean;
} {
  try {
    // OWNER DECISION (recovery key): a sealed backup opens on ANY machine with the key, and is
    // refused (never half-restored) without it.
    let payloadText = String(jsonText || '').trim();
    if (payloadText.startsWith(RECOVERY_ENVELOPE_PREFIX)) {
      const opened = openBackupWithRecoveryKey(payloadText, String(recoveryKey || ''));
      if (opened === null) {
        return {
          ok: false,
          keysRestored: 0,
          needsRecoveryKey: true,
          message: String(recoveryKey || '').trim()
            ? 'مفتاح الاسترجاع غير صحيح أو الملف تم التلاعب به. لم يتم تعديل أي بيانات.'
            : 'هذا الملف مُشفَّر بمفتاح استرجاع. أدخل مفتاح الاسترجاع (12 حرفاً) لفتحه.',
        };
      }
      payloadText = opened;
    }
    const parsed = JSON.parse(payloadText);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      (!parsed.storage && !parsed.rawStorage && !parsed.hubs)
    ) {
      return {
        ok: false,
        keysRestored: 0,
        message: 'ملف النسخة الاحتياطية غير صالح أو لا يحتوي على بيانات النظام.',
      };
    }

    const isAllowedKey = (key: string) =>
      key.startsWith('hesba_') ||
      key.startsWith('hisba_') ||
      key.startsWith('royal_') ||
      key.startsWith('bunni_') ||
      key.startsWith('roastery_');

    // SECURITY (audit L-17): verify the export seal BEFORE touching a single key.
    const seal = (parsed as Record<string, unknown>)[BACKUP_INTEGRITY_KEY];
    if (seal && typeof seal === 'object') {
      const claimed = String((seal as { digest?: unknown }).digest || '').toUpperCase();
      const unsigned: Record<string, unknown> = { ...(parsed as Record<string, unknown>) };
      delete unsigned[BACKUP_INTEGRITY_KEY];
      if (!claimed || claimed !== computeBackupDigest(unsigned)) {
        return {
          ok: false,
          keysRestored: 0,
          message:
            'ملف النسخة الاحتياطية تلف أو تم تعديله بعد التصدير (فشل التحقق من البصمة). لم يتم تعديل أي بيانات.',
        };
      }
    }

    // OPS (audit L-17): keep a rollback copy of the live store before overwriting it, so a wrong
    // file (or a foreign store's backup) can be undone from this device.
    try {
      const snapshot: Record<string, string> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !isAllowedKey(key)) continue;
        const value = localStorage.getItem(key);
        if (value !== null) snapshot[key] = value;
      }
      localStorage.setItem(
        'hisba_pre_restore_snapshot_v1',
        JSON.stringify({ savedAt: new Date().toISOString(), data: snapshot })
      );
    } catch {
      // ignore quota/private-mode failures — the restore itself must still proceed
    }

    let keysRestored = 0;
    const restoredHubKeys: string[] = [];

    // 1. If rawStorage is available (v3.0+), restore exact localStorage strings verbatim
    if (parsed.rawStorage && typeof parsed.rawStorage === 'object') {
      const rawMap = parsed.rawStorage as Record<string, unknown>;
      for (const [key, rawVal] of Object.entries(rawMap)) {
        if (isAllowedKey(key) && typeof rawVal === 'string') {
          try {
            localStorage.setItem(key, rawVal);
          } catch {
            // A damaged/quota-limited key must not abort the whole restore.
            continue;
          }
          keysRestored++;
          if (isSectorHubStorageKey(key)) restoredHubKeys.push(key);
        }
      }
    } else if (parsed.storage && typeof parsed.storage === 'object') {
      // 2. Legacy v2.0 backup compatibility: ensure JSON-parsed strings like PINs are properly JSON-stringified
      const RAW_PLAIN_STRING_KEYS = new Set([
        'hisba_session_role_v1',
        'hisba_dedicated_app_mode_v1',
        'hisba_bt_printer_name',
        'hisba_network_printer_ip',
        'hisba_network_printer_port',
        'hisba_printer_verified_ok',
        'hisba_explicit_empty_catalog_v2',
        'hisba_clean_initialized_v2',
        'hisba_store_cloud_code_v1',
      ]);

      const storageObj = parsed.storage as Record<string, unknown>;
      for (const [key, val] of Object.entries(storageObj)) {
        if (!isAllowedKey(key) || val === undefined || val === null) continue;
        if (
          key === 'bunni_admin_pin_v1' ||
          key === 'bunni_manager_pin_v1' ||
          key === 'bunni_cashier_pin_v1'
        ) {
          // AUDIT L-17: restore the credential as a bare string, never JSON-quoted.
          localStorage.setItem(key, String(val));
        } else if (RAW_PLAIN_STRING_KEYS.has(key)) {
          localStorage.setItem(key, String(val));
        } else {
          localStorage.setItem(key, JSON.stringify(val));
        }
        keysRestored++;
        if (isSectorHubStorageKey(key)) restoredHubKeys.push(key);
      }
    }

    if (parsed.hubs && typeof parsed.hubs === 'object') {
      // rawStorage restores the exact on-disk envelope per key. Re-applying the decoded `hubs`
      // map on top would rewrite those same keys from a possibly stale/foreign snapshot, so it
      // is only used as a fallback for legacy backups that carry no raw strings.
      const appliedHubs = applySectorHubsSnapshot(
        parsed.hubs as Record<string, unknown>,
        {
          merge: Boolean(parsed.rawStorage) ? false : Boolean(parsed.storage),
          skipExisting: Boolean(parsed.rawStorage),
          notify: true,
        }
      );
      keysRestored += appliedHubs.updatedKeys.length;
    } else if (restoredHubKeys.length > 0 && typeof window !== 'undefined') {
      try {
        window.dispatchEvent(
          new CustomEvent('hesba-hubs-updated', { detail: { updatedKeys: restoredHubKeys } })
        );
      } catch {}
    }

    // SECURITY/OPS (audit L-17): role PINs are stored as BARE strings (an AES blob or an S3
    // digest). This block used to JSON-encode them on every restore, which turned the credential
    // into "HSB$..." — unreadable by the verifier, i.e. a locked-out owner after a restore.
    // It now only removes that legacy quoting and never adds any.
    for (const pinKey of [
      'bunni_admin_pin_v1',
      'bunni_manager_pin_v1',
      'bunni_cashier_pin_v1',
    ]) {
      const cur = localStorage.getItem(pinKey);
      if (cur === null) continue;
      let bare = cur.trim();
      if (bare.startsWith('"') && bare.endsWith('"')) {
        try {
          const parsedPin = JSON.parse(bare);
          if (typeof parsedPin === 'string') bare = parsedPin.trim();
        } catch {
          // leave as-is: a non-JSON value is already bare
        }
      }
      if (bare !== cur) localStorage.setItem(pinKey, bare);
    }

    return {
      ok: true,
      keysRestored,
      message: seal
        ? `تمت استعادة ${keysRestored} سجل وملف بيانات بنجاح (البصمة مطابقة) — وحُفظت نسخة أمان من الحالة السابقة على الجهاز. سيتم تحديث النظام الآن.`
        : `تمت استعادة ${keysRestored} سجل وملف بيانات. تنبيه: هذه نسخة قديمة بلا بصمة تحقق — تأكد من مصدرها. سيتم تحديث النظام الآن.`,
    };
  } catch (err) {
    return {
      ok: false,
      keysRestored: 0,
      message: err instanceof Error ? err.message : 'تعذر قراءة ملف النسخة الاحتياطية',
    };
  }
}
