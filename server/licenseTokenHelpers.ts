// License-token helpers (Phase 7 extraction from server.ts).
// Pure logic: base64url encoding for HSB2/HSB2U tokens and activity-code
// normalization for licence issuance. Behaviour is byte-identical to the
// inline originals; the guard test pins both.

export function toB64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export const VALID_ISSUE_ACTIVITIES: ReadonlySet<string> = new Set([
  'RST', 'CAF', 'SWT', 'MIL', 'MKT', 'FAS',
  'GYM', 'ELC', 'BKS', 'PRF', 'VEG',
  'SLN', 'SAL-MEN', 'SAL-WOMEN',
]);

export function normalizeIssueActivityCode(rawCode: string): string {
  const clean = String(rawCode || 'RST').trim().toUpperCase();
  if (clean === 'REST') return 'RST';
  if (clean === 'SAL') return 'SLN';
  if (clean === 'SLN-MEN') return 'SAL-MEN';
  if (clean === 'SLN-WOMEN' || clean === 'SLN-WOM') return 'SAL-WOMEN';
  return clean;
}
