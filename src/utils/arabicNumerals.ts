import type { Dialect } from '../types';

/**
 * Arabic-Indic digits for the Arabic interface.
 *
 * The money formatter already used the `ar-EG` locale, so the amounts were
 * printed with Arabic digits while the counters next to them (the quantity
 * steppers, the discount percentage, the number of items) kept the Western
 * ones — the same screen showed two different number systems.
 *
 * These helpers give every display the same convention.
 */

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (digit) => ARABIC_INDIC_DIGITS[Number(digit)]);
}

export function isEnglishDialect(dialect: Dialect | undefined | null): boolean {
  return dialect === 'en' || dialect === 'english';
}

/**
 * A number rendered with the convention of the current interface language:
 * Arabic-Indic digits for Arabic, Western digits for English.
 */
export function formatDisplayNumber(
  value: number,
  dialect?: Dialect | null,
  options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }
): string {
  const safe = Number.isFinite(value) ? value : 0;
  const min = options?.minimumFractionDigits ?? 0;
  const max = options?.maximumFractionDigits ?? min;
  const formatted = safe.toLocaleString(isEnglishDialect(dialect) ? 'en-US' : 'ar-EG', {
    minimumFractionDigits: min,
    maximumFractionDigits: max,
  });
  return isEnglishDialect(dialect) ? formatted : toArabicDigits(formatted);
}

/**
 * A money amount with the currency symbol — the single convention used by
 * the whole interface.
 */
export function formatDisplayMoney(
  value: number,
  dialect?: Dialect | null,
  currencySymbol = 'ج.م'
): string {
  const formatted = formatDisplayNumber(value, dialect, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${currencySymbol}`;
}
