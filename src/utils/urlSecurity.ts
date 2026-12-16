/**
 * SECURITY (audit T14): Strict protocol allowlist for product images and store logos.
 * Permits only:
 *   1. Absolute http: / https: URLs
 *   2. Safe same-origin relative paths starting with a single '/' (e.g. '/product-imgs/coffee.svg')
 *   3. Safe raster base64 data URIs (png, jpeg, jpg, webp, gif) from local file uploads
 *
 * Explicitly blocks javascript:, vbscript:, data:text/html, data:image/svg+xml,
 * protocol-relative // URLs, and control-character obfuscated schemes.
 */

const SAFE_RASTER_DATA_URI_RE =
  /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\r\n]+$/i;

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/;

export function sanitizeImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Reject any control characters (tabs/newlines inside scheme like java\tscript:)
  if (CONTROL_CHARS_RE.test(trimmed) && !trimmed.startsWith('data:image/')) {
    return '';
  }

  // Same-origin relative asset paths (e.g. /product-imgs/coffee.svg or /assets/img.jpg)
  // Reject protocol-relative //evil.com and Windows UNC /\ paths
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
      return '';
    }
    return trimmed;
  }

  // Strictly allow raster base64 image uploads (no SVG, no HTML, no arbitrary MIME types)
  if (trimmed.toLowerCase().startsWith('data:')) {
    const compact = trimmed.replace(/[\r\n]+/g, '');
    return SAFE_RASTER_DATA_URI_RE.test(compact) ? compact : '';
  }

  // Allow only http: or https: network URLs
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

export function isSafeImageUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return sanitizeImageUrl(trimmed) !== '';
}
