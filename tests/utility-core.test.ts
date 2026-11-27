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

suite.run();
