/**
 * Regression guard for the money engine.
 *
 * Run with:
 *   npm run check:money
 *
 * Every case below encodes a rule that the POS must never break:
 * the invoice total is the sum of its parts to the piastre, the exempt lines
 * never enter the VAT base, and the discount is shared proportionally.
 */
import { calculateInvoiceTotals, calculateCashChange } from '../src/utils/money';

let failures = 0;

function expectEqual(label: string, actual: number, expected: number) {
  if (Math.abs(actual - expected) > 0.001) {
    failures += 1;
    console.error(`✗ ${label}: expected ${expected}, got ${actual}`);
  } else {
    console.log(`✓ ${label}`);
  }
}

// --- 1. A plain invoice, VAT exclusive ------------------------------------
const plain = calculateInvoiceTotals({ subtotal: 100, taxRatePercent: 14 });
expectEqual('plain 100 @14% → tax', plain.taxAmount, 14);
expectEqual('plain 100 @14% → total', plain.total, 114);
expectEqual('plain 100 @14% → taxable base', plain.taxableAmount, 100);

// --- 2. A percentage discount ---------------------------------------------
const discounted = calculateInvoiceTotals({
  subtotal: 100,
  discountPercent: 10,
  taxRatePercent: 14,
});
expectEqual('100 -10% → tax', discounted.taxAmount, 12.6);
expectEqual('100 -10% → total', discounted.total, 102.6);

// --- 3. VAT inclusive ------------------------------------------------------
const inclusive = calculateInvoiceTotals({
  subtotal: 100,
  taxRatePercent: 14,
  taxPricingMode: 'tax_inclusive',
});
expectEqual('100 @14% inclusive → total stays 100', inclusive.total, 100);
expectEqual('100 @14% inclusive → tax', inclusive.taxAmount, 12.28);

// --- 4. Exempt lines stay out of the VAT base -----------------------------
const exempt = calculateInvoiceTotals({
  subtotal: 100,
  taxRatePercent: 14,
  taxExemptAmount: 40,
});
expectEqual('100 with 40 exempt → taxable base', exempt.taxableAmount, 60);
expectEqual('100 with 40 exempt → tax', exempt.taxAmount, 8.4);
expectEqual('100 with 40 exempt → total', exempt.total, 108.4);

// --- 5. The discount is shared proportionally between both bases -----------
const exemptDiscounted = calculateInvoiceTotals({
  subtotal: 100,
  discountPercent: 10,
  taxRatePercent: 14,
  taxExemptAmount: 40,
});
expectEqual('exempt + 10% discount → taxable base', exemptDiscounted.taxableAmount, 54);
expectEqual('exempt + 10% discount → tax', exemptDiscounted.taxAmount, 7.56);
expectEqual('exempt + 10% discount → total', exemptDiscounted.total, 97.56);

// --- 6. Service charge and delivery fee ------------------------------------
const withService = calculateInvoiceTotals({
  subtotal: 100,
  taxRatePercent: 14,
  serviceChargePercent: 12,
  enableServiceCharge: true,
});
expectEqual('service charge 12% → amount', withService.serviceChargeAmount, 12);
expectEqual('service charge 12% → total', withService.total, 126);

const withDelivery = calculateInvoiceTotals({
  subtotal: 100,
  taxRatePercent: 14,
  deliveryFee: 25,
});
expectEqual('delivery 25 → total', withDelivery.total, 139);

// --- 7. Cash tender --------------------------------------------------------
const overpaid = calculateCashChange(114, 200);
expectEqual('cash 200 for 114 → change', overpaid.change, 86);
expectEqual('cash 200 for 114 → not underpaid', overpaid.isUnderpaid ? 1 : 0, 0);

const underpaid = calculateCashChange(114, 100);
expectEqual('cash 100 for 114 → shortfall', underpaid.shortfall, 14);
expectEqual('cash 100 for 114 → underpaid', underpaid.isUnderpaid ? 1 : 0, 1);

const noInput = calculateCashChange(114, null);
expectEqual('cash without input → tendered equals total', noInput.tendered, 114);

// --- 8. Piastre precision --------------------------------------------------
const cents = calculateInvoiceTotals({ subtotal: 33.33, taxRatePercent: 14 });
expectEqual('33.33 @14% → tax', cents.taxAmount, 4.67);
expectEqual('33.33 @14% → total', cents.total, 38);

if (failures > 0) {
  console.error(`\n${failures} money check(s) failed.`);
  process.exit(1);
}
console.log('\nAll money checks passed.');
