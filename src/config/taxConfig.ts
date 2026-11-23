/**
 * Single source of truth for the tax profile of the store.
 *
 * Before this module every screen carried its own literal: `?? 14` in the
 * invoice builder, `|| 15` in the ZATCA generator, `|| 14` in the ETA
 * generator. A store running on 15% VAT (Saudi) was printing Egyptian VAT on
 * the invoice while the e-invoice carried 15% — the two documents disagreed.
 */

export type EInvoiceSystemId = 'eta_egypt' | 'zatca_sa' | 'standard';

/** Egypt — ETA standard VAT rate. */
export const EGYPT_VAT_RATE_PERCENT = 14;

/** Saudi Arabia — ZATCA standard VAT rate. */
export const SAUDI_VAT_RATE_PERCENT = 15;

/**
 * A Saudi VAT registration number is 15 digits and always starts with "3".
 * Anything else (Egyptian 15-digit numbers included) is not a Saudi taxpayer.
 */
export function isSaudiVatNumber(taxNumber?: string | null): boolean {
  const digits = (taxNumber ?? '').replace(/\D/g, '');
  return digits.length === 15 && digits.startsWith('3');
}

/**
 * The e-invoice system a store may actually use.
 *
 * ZATCA is only offered to a store that has a Saudi VAT number — a Saudi
 * seller cannot produce a compliant ZATCA invoice with an Egyptian tax
 * number, and vice-versa.
 */
export function resolveEInvoiceSystem(
  requested: EInvoiceSystemId | undefined | null,
  taxNumber?: string | null
): EInvoiceSystemId {
  const wanted = requested ?? 'standard';
  if (wanted === 'zatca_sa' && !isSaudiVatNumber(taxNumber)) {
    return 'standard';
  }
  if (wanted === 'eta_egypt' && isSaudiVatNumber(taxNumber)) {
    // A Saudi taxpayer cannot file an Egyptian ETA invoice.
    return 'zatca_sa';
  }
  return wanted;
}

/**
 * The VAT rate that belongs to the given e-invoice system.
 * `configuredRate` is only honoured for the "standard" (non e-invoice) mode.
 */
export function resolveTaxRatePercent(
  system: EInvoiceSystemId | undefined | null,
  configuredRate?: number | null
): number {
  const wanted = system ?? 'standard';
  if (wanted === 'zatca_sa') return SAUDI_VAT_RATE_PERCENT;
  if (wanted === 'eta_egypt') return EGYPT_VAT_RATE_PERCENT;
  if (typeof configuredRate === 'number' && Number.isFinite(configuredRate) && configuredRate >= 0) {
    return configuredRate;
  }
  return EGYPT_VAT_RATE_PERCENT;
}

/**
 * The currency of the tax document — never hard-coded inside the generators.
 */
export function taxCurrencyForSystem(system: EInvoiceSystemId | undefined | null): 'EGP' | 'SAR' {
  return system === 'zatca_sa' ? 'SAR' : 'EGP';
}

/**
 * A ready-made label for the settings screen.
 */
export function taxProfileLabel(
  system: EInvoiceSystemId | undefined | null,
  currency: string
): string {
  switch (system) {
    case 'zatca_sa':
      return `فاتورة ضريبية سعودية (ZATCA) — ${SAUDI_VAT_RATE_PERCENT}% — ${currency}`;
    case 'eta_egypt':
      return `فاتورة إلكترونية مصرية (ETA) — ${EGYPT_VAT_RATE_PERCENT}% — ${currency}`;
    default:
      return `فاتورة محلية — ${currency}`;
  }
}
