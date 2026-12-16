/**
 * Regression tests for scale-barcode parsing (weighed goods pricing), product
 * lookup and license validity helpers.
 *
 * Run with: bun run test
 */
import { createSuite } from './support';
import {
  createBarcodeIndex,
  findProductByBarcodeOrSku,
  isWeightBasedProduct,
  parseScaleBarcodeEan13Fast,
} from '../src/utils/barcode';
import { calculateExpiryDateFromDays, inspectSignedLicenseToken, verifyCustomerLicenseKey } from '../src/utils/licenseManager';
import {
  getSectorScopedHubKeys,
  getSectorScopedHubStorageKey,
  isSectorHubStorageKey,
  readSectorScopedHubState,
  writeSectorScopedHubState,
  type SectorScopedBaseKey,
} from '../src/utils/sectorHubSync';
import {
  executeDemoDataReset,
  isDemoTransactionsClearedFor,
  setResetInProgressGuard,
} from '../src/services/resetService';
import {
  partitionAuditLogsForHotStorage,
  partitionOrdersForHotStorage,
} from '../src/utils/offlineStorageProtection';
import {
  buildCsvContent,
  formatCsvCell,
  sanitizeCsvCellValue,
} from '../src/utils/csv';
import {
  formatWhatsappPhoneIntl,
  resolveOwnerWhatsappPhone,
} from '../src/utils/formatters';
import { isSafeImageUrl, sanitizeImageUrl } from '../src/utils/urlSecurity';
import { parseHesbaMenuPackage } from '../src/utils/menuCatalogPackage';
import type { Product } from '../src/types';

const suite = createSuite('utility core');
const { test, assertMoney, assertEqual } = suite;

const product = (overrides: Partial<Product>): Product =>
  ({
    id: 'p-1',
    nameAr: 'لحمة بلدي',
    nameEg: 'لحمة بلدي',
    price: 200,
    cost: 150,
    unit: 'كيلو',
    category: 'meat',
    barcode: '',
    sku: '',
    ...overrides,
  } as unknown as Product);

// ---------------------------------------------------------------------------
// Scale barcodes: prefix 20-27 carries weight, 28-29 carries price
// ---------------------------------------------------------------------------

test('weight-embedded barcode prices 1.5 kg at the per-kilo rate', () => {
  const meat = product({ barcode: '123' });
  const parsed = parseScaleBarcodeEan13Fast('200012301500', [meat]);
  assertEqual(parsed === null, false, 'parsed');
  if (!parsed) return;
  assertEqual(parsed.weightGrams, 1500, 'weightGrams');
  assertMoney(parsed.weightKg, 1.5, 'weightKg');
  assertMoney(parsed.calculatedPrice, 300, 'calculatedPrice');
  assertMoney(parsed.scaledProduct.price, 300, 'scaled price');
});

test('price-embedded barcode keeps the printed price and derives the weight', () => {
  const cheese = product({ barcode: '123', price: 200, unit: 'كيلو' });
  const parsed = parseScaleBarcodeEan13Fast('280012300045', [cheese]);
  assertEqual(parsed === null, false, 'parsed');
  if (!parsed) return;
  assertMoney(parsed.calculatedPrice, 45, 'calculatedPrice');
  assertEqual(parsed.weightGrams, 225, 'weightGrams');
});

test('price-embedded barcode above 100 is read as piasters', () => {
  const nuts = product({ barcode: '123', price: 500, unit: 'كيلو' });
  const parsed = parseScaleBarcodeEan13Fast('290012301250', [nuts]);
  assertEqual(parsed === null, false, 'parsed');
  if (!parsed) return;
  assertMoney(parsed.calculatedPrice, 12.5, 'calculatedPrice');
});

test('a 50 g slice never prices below one pound', () => {
  const spice = product({ barcode: '123', price: 10, unit: 'كيلو' });
  const parsed = parseScaleBarcodeEan13Fast('200012300050', [spice]);
  assertEqual(parsed === null, false, 'parsed');
  if (!parsed) return;
  assertMoney(parsed.calculatedPrice, 1, 'calculatedPrice');
});

test('non-scale barcodes, unknown PLUs and zero weight are rejected', () => {
  const meat = product({ barcode: '123' });
  assertEqual(parseScaleBarcodeEan13Fast('123456789012', [meat]), null, 'normal EAN');
  assertEqual(parseScaleBarcodeEan13Fast('200999901500', [meat]), null, 'unknown PLU');
  assertEqual(parseScaleBarcodeEan13Fast('200012300000', [meat]), null, 'zero weight');
  assertEqual(parseScaleBarcodeEan13Fast('200012301500', []), null, 'empty catalog');
});

test('weight detection follows the unit and category heuristics', () => {
  assertEqual(isWeightBasedProduct(product({ unit: 'كيلو' })), true, 'kilo unit');
  assertEqual(isWeightBasedProduct(product({ unit: 'قطعة', category: 'meat' })), false, 'piece unit wins');
  assertEqual(isWeightBasedProduct(product({ unit: '', category: 'produce' })), true, 'produce category');
  assertEqual(
    isWeightBasedProduct(product({ unit: 'قطعة', category: 'retail', soldByWeight: true } as Partial<Product>)),
    true,
    'explicit soldByWeight flag'
  );
});

// ---------------------------------------------------------------------------
// Catalog lookup
// ---------------------------------------------------------------------------

test('indexed lookup prefers exact barcode then lower-cased SKU', () => {
  const byBarcode = product({ id: 'a', barcode: '6221031' });
  const bySku = product({ id: 'b', sku: 'SKU-9' });
  const index = createBarcodeIndex([byBarcode, bySku]);

  assertEqual(findProductByBarcodeOrSku('6221031', [byBarcode, bySku], index)?.id, 'a', 'exact barcode');
  assertEqual(findProductByBarcodeOrSku('sku-9', [byBarcode, bySku], index)?.id, 'b', 'case-insensitive SKU');
  assertEqual(findProductByBarcodeOrSku('000000', [byBarcode, bySku], index), null, 'miss');
});

// ---------------------------------------------------------------------------
// License validity helpers
// ---------------------------------------------------------------------------

test('null or zero days grants a lifetime license', () => {
  const lifetime = calculateExpiryDateFromDays(null);
  assertEqual(lifetime.expiresAtIso, null, 'expiresAtIso');
  assertEqual(lifetime.durationLabelAr, 'ترخيص نهائي مدى الحياة', 'label');

  const zero = calculateExpiryDateFromDays(0);
  assertEqual(zero.expiresAtIso, null, 'zero-days expiresAtIso');
});

test('day-based licenses get an expiry date and a labelled duration', () => {
  const monthly = calculateExpiryDateFromDays(30);
  assertEqual(/^\d{8}$/.test(monthly.expiryCode), true, 'expiryCode shape');
  assertEqual(/^\d{4}-\d{2}-\d{2}$/.test(monthly.expiresAtIso ?? ''), true, 'expiresAtIso shape');
  assertEqual(monthly.durationLabelAr, 'اشتراك شهري (30 يوم)', 'monthly label');
  assertEqual(calculateExpiryDateFromDays(365).durationLabelAr, 'اشتراك سنوي (سنة كاملة)', 'yearly label');
});

test('malformed license tokens are rejected without throwing', () => {
  assertEqual(inspectSignedLicenseToken('').valid, false, 'empty token');
  assertEqual(inspectSignedLicenseToken('not-a-token').valid, false, 'garbage token');
  assertEqual(inspectSignedLicenseToken('HSB2.abc.def').valid, false, 'wrong signature length');
  assertEqual(inspectSignedLicenseToken('HSB1.abc.def').valid, false, 'wrong prefix');

  const check = verifyCustomerLicenseKey('HSB-AAAA-BBBB', 'HSB2.abc.def');
  assertEqual(check.valid, false, 'invalid customer key');
  assertEqual(check.activityMode, null, 'activityMode null on invalid key');
});

// ---------------------------------------------------------------------------
// Sector & salon gender storage isolation
// ---------------------------------------------------------------------------

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
  (globalThis as { localStorage?: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.has(k) ? store.get(k)! : null;
    },
    key(idx: number) {
      return Array.from(store.keys())[idx] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
    setItem(k: string, v: string) {
      store.set(k, String(v));
    },
  };
  return {
    store,
    restore() {
      if (prevStorage === undefined) {
        delete (globalThis as { localStorage?: Storage }).localStorage;
      } else {
        (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
      }
    },
  };
}

test('sectorHubSync isolates operational keys across sectors and men/women salons', () => {
  const mem = installMemoryLocalStorage();
  try {
    const scopedKeys: SectorScopedBaseKey[] = [
      'hisba_pos_86_items_v1',
      'hisba_table_reservations_v1',
      'hisba_staff_adjustments_v1',
      'hisba_staff_paid_v1',
      'hisba_aggregator_commissions',
      'hisba_aggregator_settlements',
      'hisba_salon_appointments_v2',
      'hisba_inventory_wastage_v2',
      'hisba_patisserie_cake_orders_v1',
      'hisba_gym_alert_days_v1',
      'hesba_timed_promos',
    ];

    for (const baseKey of scopedKeys) {
      const restKey = getSectorScopedHubStorageKey(baseKey, 'restaurant_cafe');
      const menKey = getSectorScopedHubStorageKey(baseKey, 'beauty_salon', 'men_barber');
      const womenKey = getSectorScopedHubStorageKey(baseKey, 'beauty_salon', 'women_salon');

      assertEqual(restKey !== menKey, true, `${baseKey} restaurant != men`);
      assertEqual(menKey !== womenKey, true, `${baseKey} men != women`);
      assertEqual(isSectorHubStorageKey(restKey), true, `${restKey} recognized`);
      assertEqual(isSectorHubStorageKey(womenKey), true, `${womenKey} recognized`);

      writeSectorScopedHubState(baseKey, 'beauty_salon', { tag: 'men' }, 'men_barber');
      writeSectorScopedHubState(baseKey, 'beauty_salon', { tag: 'women' }, 'women_salon');

      assertEqual(
        readSectorScopedHubState<{ tag: string } | null>(baseKey, 'beauty_salon', null, 'men_barber')?.tag,
        'men',
        `${baseKey} men read`
      );
      assertEqual(
        readSectorScopedHubState<{ tag: string } | null>(baseKey, 'beauty_salon', null, 'women_salon')?.tag,
        'women',
        `${baseKey} women read`
      );
    }

    const womenList = getSectorScopedHubKeys('beauty_salon', 'women_salon');
    assertEqual(womenList.includes('hisba_pos_86_items_v1_beauty_salon_women'), true, 'women 86 key listed');
    assertEqual(womenList.includes('hisba_inventory_wastage_v2_beauty_salon_women'), true, 'women wastage key listed');
    assertEqual(womenList.includes('hesba_timed_promos_beauty_salon_women'), true, 'women timed promos key listed');
    assertEqual(isSectorHubStorageKey('hisba_loyalty_customers_v1_beauty_salon_women_salon'), true, 'loyalty hub key recognized');
    assertEqual(isSectorHubStorageKey('hisba_held_orders_v1_beauty_salon_women_salon'), true, 'held orders hub key recognized');
  } finally {
    mem.restore();
  }
});

test('partitionOrdersForHotStorage retains recent window, pending orders, and unpaid credit receivables', () => {
  const nowMs = Date.parse('2026-12-01T12:00:00.000Z');
  const oldSettledIso = '2026-01-01T12:00:00.000Z';
  const recentIso = '2026-11-25T12:00:00.000Z';

  const oldCreditDue = {
    id: 'ord-old-credit',
    createdAtIso: oldSettledIso,
    status: 'completed',
    paymentMethod: 'credit',
    total: 500,
    paidAmount: 100,
    creditDueAmount: 400,
  };
  const oldPending = {
    id: 'ord-old-pending',
    createdAtIso: oldSettledIso,
    status: 'pending',
    paymentMethod: 'cash',
    total: 100,
  };
  const recentOrders = Array.from({ length: 22 }, (_, i) => ({
    id: `ord-recent-${i}`,
    createdAtIso: recentIso,
    status: 'completed',
    paymentMethod: 'cash',
    total: 50,
  }));
  const oldSettled = Array.from({ length: 10 }, (_, i) => ({
    id: `ord-old-settled-${i}`,
    createdAtIso: oldSettledIso,
    status: 'completed',
    paymentMethod: 'cash',
    total: 50,
  }));

  const { hotOrders, archivedOrders } = partitionOrdersForHotStorage(
    [...recentOrders, oldCreditDue, oldPending, ...oldSettled],
    { maxHotCount: 20, hotWindowDays: 60, nowMs }
  );

  const hotIds = new Set(hotOrders.map((o) => o.id));
  const archivedIds = new Set(archivedOrders.map((o) => o.id));

  assertEqual(hotIds.has('ord-old-credit'), true, 'old unpaid credit receivable stays hot');
  assertEqual(hotIds.has('ord-old-pending'), true, 'old pending order stays hot');
  assertEqual(hotIds.has('ord-recent-0'), true, 'recent order stays hot');
  assertEqual(archivedIds.has('ord-old-settled-0'), true, 'old settled order beyond window archives cleanly');
  assertEqual(hotOrders.length + archivedOrders.length, 34, 'partition is lossless');

  const logs = Array.from({ length: 80 }, (_, i) => ({ id: `log-${i}` }));
  const logPart = partitionAuditLogsForHotStorage(logs, 50);
  assertEqual(logPart.hotLogs.length, 50, 'hot logs capped cleanly');
  assertEqual(logPart.archivedLogs.length, 30, 'older logs sent to archive');
});

test('CSV serialization enforces RFC-4180 quoting and neutralizes spreadsheet formula injection', () => {
  assertEqual(sanitizeCsvCellValue('=1+1'), "'=1+1", 'leading = neutralized');
  assertEqual(sanitizeCsvCellValue('+cmd|calc'), "'+cmd|calc", 'leading + neutralized');
  assertEqual(sanitizeCsvCellValue('@SUM(A1:A2)'), "'@SUM(A1:A2)", 'leading @ neutralized');
  assertEqual(sanitizeCsvCellValue('\t=HYPERLINK()'), "'\t=HYPERLINK()", 'leading tab neutralized');
  assertEqual(sanitizeCsvCellValue("-cmd|'/C calc'!A0"), "'-cmd|'/C calc'!A0", 'non-numeric minus neutralized');
  assertEqual(sanitizeCsvCellValue('-125.50'), '-125.50', 'negative numeric value stays unprefixed');
  assertEqual(formatCsvCell('شاي "أبو عوف"، 250جم'), '"شاي ""أبو عوف""، 250جم"', 'embedded quotes escaped');

  const csv = buildCsvContent(['البيان', 'المبلغ'], [['=cmd()', -45.5]]);
  assertEqual(csv.startsWith('\uFEFF'), true, 'UTF-8 BOM preserved');
  assertEqual(csv.includes('"\'=cmd()"'), true, 'formula payload escaped inside cell');
  assertEqual(csv.includes('"-45.5"'), true, 'negative number intact inside cell');
});

test('WhatsApp phone normalizer formats Egyptian and international numbers without corrupting prefixes', () => {
  assertEqual(formatWhatsappPhoneIntl('01012345678'), '201012345678', 'local Egyptian mobile');
  assertEqual(formatWhatsappPhoneIntl('+20 101 234 5678'), '201012345678', 'plus 20 formatted');
  assertEqual(formatWhatsappPhoneIntl('00201012345678'), '201012345678', '0020 normalized');
  assertEqual(formatWhatsappPhoneIntl('201012345678'), '201012345678', 'already 20 prefixed');
  assertEqual(formatWhatsappPhoneIntl('1012345678'), '201012345678', 'missing leading zero');
  assertEqual(formatWhatsappPhoneIntl('٠١٠١٢٣٤٥٦٧٨'), '201012345678', 'Arabic-Indic numerals normalized');
  assertEqual(formatWhatsappPhoneIntl('966501234567'), '966501234567', 'Saudi number preserved');
  assertEqual(formatWhatsappPhoneIntl('+966 50 123 4567'), '966501234567', 'Saudi formatted preserved');
  assertEqual(formatWhatsappPhoneIntl('123'), '', 'short invalid input yields empty');
  assertEqual(formatWhatsappPhoneIntl(''), '', 'empty input yields empty');

  const mem = installMemoryLocalStorage();
  try {
    assertEqual(resolveOwnerWhatsappPhone(), '201000000000', 'default fallback');
    mem.store.set('hisba_owner_whatsapp', '01122334455');
    assertEqual(resolveOwnerWhatsappPhone(), '201122334455', 'reads legacy key and normalizes');
    mem.store.set('hisba_owner_whatsapp_phone', '01234567890');
    assertEqual(resolveOwnerWhatsappPhone(), '201234567890', 'prefers settings phone key');
    assertEqual(resolveOwnerWhatsappPhone('+971501234567'), '971501234567', 'explicit override wins');
  } finally {
    mem.restore();
  }
});

test('image URL allowlist allows safe protocols and rejects script/SVG/protocol-relative payloads', () => {
  // Allowed inputs
  assertEqual(sanitizeImageUrl('https://cdn.example.com/coffee.png'), 'https://cdn.example.com/coffee.png', 'https url');
  assertEqual(sanitizeImageUrl('http://localhost:3000/img.jpg'), 'http://localhost:3000/img.jpg', 'http url');
  assertEqual(sanitizeImageUrl('/product-imgs/coffee.svg'), '/product-imgs/coffee.svg', 'same-origin relative path');
  assertEqual(
    sanitizeImageUrl('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg=='),
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
    'raster png data URI'
  );
  assertEqual(isSafeImageUrl(''), true, 'empty URL accepted in optional field check');
  assertEqual(isSafeImageUrl('https://cdn.example.com/a.webp'), true, 'https URL valid');

  // Rejected inputs
  const malicious = [
    'javascript:alert(1)',
    '  JaVaScRiPt:alert(1)',
    'java\tscript:alert(1)',
    'vbscript:msgbox(1)',
    'data:text/html,<script>alert(1)</script>',
    'data:image/svg+xml,<svg onload="alert(1)">',
    '//evil.com/steal.png',
    '/\\evil.com/share.png',
    'file:///etc/passwd',
  ];
  for (const payload of malicious) {
    assertEqual(sanitizeImageUrl(payload), '', `sanitizeImageUrl rejects ${JSON.stringify(payload)}`);
    assertEqual(isSafeImageUrl(payload), false, `isSafeImageUrl rejects ${JSON.stringify(payload)}`);
  }
  assertEqual(isSafeImageUrl(123), false, 'non-string rejected');
  assertEqual(sanitizeImageUrl(null), '', 'null yields empty string');

  const pkg = parseHesbaMenuPackage(
    JSON.stringify({
      format: 'HESBA_MENU_CATALOG_V1',
      version: 1,
      products: [
        { id: 'prod-bad', nameAr: 'صنف خطير', price: 25, imageUrl: 'javascript:alert(1)' },
        { id: 'prod-svg', nameAr: 'شعار svg', price: 30, imageUrl: 'data:image/svg+xml;base64,PHN2Zz4=' },
        { id: 'prod-ok', nameAr: 'قهوة', price: 35, imageUrl: '/product-imgs/coffee.svg' },
      ],
    })
  );
  assertEqual(pkg.ok, true, 'valid catalog package parses');
  if (pkg.ok) {
    assertEqual(pkg.pkg.products[0].imageUrl, '', 'javascript URL stripped on menu import');
    assertEqual(pkg.pkg.products[1].imageUrl, '', 'SVG data URI stripped on menu import');
    assertEqual(pkg.pkg.products[2].imageUrl, '/product-imgs/coffee.svg', 'safe relative path preserved');
  }
});

suite.run();

// Async check for executeDemoDataReset wiping newly scoped sector/gender keys
const resetMem = installMemoryLocalStorage();
try {
  resetMem.store.set('hisba_pos_86_items_v1_beauty_salon_women', JSON.stringify({ p1: true }));
  resetMem.store.set('hisba_table_reservations_v1_beauty_salon_women', JSON.stringify([{ id: 'r1' }]));
  resetMem.store.set('hisba_staff_adjustments_v1_beauty_salon_women', JSON.stringify([{ id: 'adj1' }]));
  resetMem.store.set('hisba_staff_paid_v1_beauty_salon_women', JSON.stringify(['emp1']));
  resetMem.store.set('hisba_aggregator_commissions_beauty_salon_women', JSON.stringify({ talabat: 14 }));
  resetMem.store.set('hisba_aggregator_settlements_beauty_salon_women', JSON.stringify([{ id: 's1' }]));
  resetMem.store.set('hesba_timed_promos_beauty_salon_women', JSON.stringify([{ id: 'tp-w1' }]));
  resetMem.store.set('hisba_salon_appointments_v2_beauty_salon_women', JSON.stringify([{ id: 'apt1' }]));
  resetMem.store.set('hisba_inventory_wastage_v2_beauty_salon_women', JSON.stringify([{ id: 'w1' }]));
  resetMem.store.set('hisba_patisserie_cake_orders_v1_beauty_salon_women', JSON.stringify([{ id: 'ck1' }]));
  resetMem.store.set('hisba_gym_alert_days_v1_beauty_salon_women', '5');
  resetMem.store.set('hisba_loyalty_customers_v1_beauty_salon_women_salon', JSON.stringify([{ id: 'loy1' }]));
  resetMem.store.set('hisba_held_orders_v1_beauty_salon_women_salon', JSON.stringify([{ id: 'held1' }]));
  resetMem.store.set('hisba_ws_seq_beauty_salon_women_B2B_2026', '12');

  await executeDemoDataReset({
    businessType: 'beauty_salon',
    salonGender: 'women_salon',
    resetScope: 'factory_blank_store',
    reloadPage: false,
  });

  if (!isDemoTransactionsClearedFor('beauty_salon', 'women_salon')) {
    throw new Error('Expected isDemoTransactionsClearedFor(beauty_salon, women_salon) to be true');
  }
  if (resetMem.store.get('hisba_pos_86_items_v1_beauty_salon_women') !== '{}') {
    throw new Error('Expected scoped 86 items to reset to {}');
  }
  if (resetMem.store.has('hisba_aggregator_commissions_beauty_salon_women')) {
    throw new Error('Expected scoped aggregator commissions to be removed');
  }
  if (resetMem.store.has('hisba_gym_alert_days_v1_beauty_salon_women')) {
    throw new Error('Expected scoped gym alert days setting to be removed');
  }
  if (resetMem.store.has('hisba_ws_seq_beauty_salon_women_B2B_2026')) {
    throw new Error('Expected scoped wholesale sequence counter to be removed');
  }
  const emptyArrayKeys = [
    'hisba_table_reservations_v1_beauty_salon_women',
    'hisba_staff_adjustments_v1_beauty_salon_women',
    'hisba_staff_paid_v1_beauty_salon_women',
    'hisba_aggregator_settlements_beauty_salon_women',
    'hesba_timed_promos_beauty_salon_women',
    'hisba_salon_appointments_v2_beauty_salon_women',
    'hisba_inventory_wastage_v2_beauty_salon_women',
    'hisba_patisserie_cake_orders_v1_beauty_salon_women',
    'hisba_loyalty_customers_v1_beauty_salon_women_salon',
    'hisba_held_orders_v1_beauty_salon_women_salon',
  ];
  for (const k of emptyArrayKeys) {
    if (resetMem.store.get(k) !== '[]') {
      throw new Error(`Expected ${k} to reset to [], got ${resetMem.store.get(k)}`);
    }
  }
  console.log('  ok   executeDemoDataReset wipes and resets all scoped salon-gender & sector keys');
} finally {
  setResetInProgressGuard(false);
  resetMem.restore();
}
