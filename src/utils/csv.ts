/**
 * RFC-4180 compliant CSV serialization and OWASP spreadsheet formula-injection
 * neutralization utility for all Hesba POS & ERP Excel/CSV exports.
 */

const DANGEROUS_FORMULA_LEADING_RE = /^[\t\r\s]*[=+@\t\r]/;
const NEGATIVE_FORMULA_LEADING_RE = /^[\t\r\s]*-/;
const SAFE_NUMERIC_STRING_RE = /^-?\d+(?:\.\d+)?$/;

export function sanitizeCsvCellValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  const raw = String(value).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (raw === '') return '';

  const trimmed = raw.trim();
  if (DANGEROUS_FORMULA_LEADING_RE.test(raw)) {
    return `'${raw}`;
  }
  if (NEGATIVE_FORMULA_LEADING_RE.test(raw) && !SAFE_NUMERIC_STRING_RE.test(trimmed)) {
    return `'${raw}`;
  }
  return raw;
}

export function formatCsvCell(value: unknown): string {
  const sanitized = sanitizeCsvCellValue(value);
  return `"${sanitized.replace(/"/g, '""')}"`;
}

export function buildCsvContent(
  headers: readonly string[],
  rows: readonly (readonly unknown[])[],
  includeUtf8Bom: boolean = true
): string {
  const headerLine = headers.map((h) => formatCsvCell(h)).join(',');
  const bodyLines = rows.map((row) => row.map((cell) => formatCsvCell(cell)).join(','));
  const body = [headerLine, ...bodyLines].join('\r\n');
  return includeUtf8Bom ? `\uFEFF${body}` : body;
}

export function downloadCsvFile(
  filename: string,
  headers: readonly string[],
  rows: readonly (readonly unknown[])[]
): void {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return;
  const csvContent = buildCsvContent(headers, rows, true);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
