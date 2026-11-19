/**
 * THE STATIC BLOCKLIST — what the server refuses to serve.
 *
 * The server serves the built app AND the repository it was built from.
 * Anything in the repository that is not part of the app is a secret waiting
 * to be downloaded: the Firebase config, the licence authority, the signing
 * material, the source maps.
 *
 * The rules are pure so they can be tested. The old rule set was a list of
 * prefixes in the middle of the server file, which meant nobody could tell
 * what it covered and a new sensitive file was simply forgotten.
 */

// ===========================================================================
// The rules
// ===========================================================================

/** Directories that are never served, whatever the file inside them is. */
export const BLOCKED_PREFIXES = [
  '/private-vault',
  '/developer-vault',
  '/electron',
  '/scripts',
  '/tools',
  '/bench',
  '/node_modules',
  '/.git',
  '/.github',
  '/.aistudio',
  '/.vscode',
  '/.idea',
];

/** Exact paths that are never served. */
export const BLOCKED_EXACT = [
  '/.env',
  '/.env.local',
  '/.env.production',
  '/.env.development',
  '/firebase-applet-config.json',
  '/firestore.rules',
  '/firebase.json',
  '/firebase-blueprint.json',
  '/tsconfig.json',
  '/bun.lock',
  '/bun.lockb',
  '/package-lock.json',
  '/yarn.lock',
  '/vite.config.ts',
  '/server.ts',
  '/index.ts',
  '/electron-builder.json',
  '/hesba-core-tpl.bin',
  '/assets/hesba-core-tpl.bin',
  '/hesba-official-website.html',
  '/hesba-website-standalone.html',
];

/** File extensions that never leave the machine. */
export const BLOCKED_EXTENSIONS = [
  // source maps leak the whole original source
  '.map',
  // licence and key material
  '.hesbalic',
  '.lic',
  '.licence',
  '.license',
  '.pem',
  '.key',
  '.crt',
  '.cer',
  '.p12',
  '.pfx',
  '.jks',
  '.keystore',
  // archives that may contain the source or the config
  '.zip',
  '.tar',
  '.gz',
  '.tgz',
  '.7z',
  '.rar',
  // editors and leftovers
  '.bak',
  '.old',
  '.orig',
  '.swp',
  '.swo',
  // database dumps
  '.sqlite',
  '.sqlite3',
  '.db',
];

/** Exact file names that never leave the machine. */
export const BLOCKED_FILENAMES = [
  'id_rsa',
  'id_ed25519',
  'id_ecdsa',
  '.npmrc',
  '.netrc',
  '.git-credentials',
  'credentials.json',
  'service-account.json',
  '.htpasswd',
  'known_hosts',
];

/** Paths that are only blocked in production. */
export const PROD_ONLY_PREFIXES = [
  '/src/drive-sync',
  '/api/vault',
  '/owner-vault',
  '/owner-drive-sync',
  '/owner-drive-sync.html',
  '/preview-erp',
  '/erp-core.html',
];

export interface BlocklistOptions {
  /** True in a production build. */
  isProd?: boolean;
}

// ===========================================================================
// The matcher
// ===========================================================================

/**
 * Decode a path enough to catch the tricks.
 *
 * A browser can send `%2e%2e%2f` (encoded `../`) and even double encode it
 * (`%252e%252e%252f`). A naive prefix check misses both, so the path is
 * decoded twice before it is compared.
 */
export function normalizeRequestPath(rawPath: string): string {
  let path = String(rawPath || '');
  for (let i = 0; i < 2; i++) {
    try {
      const decoded = decodeURIComponent(path);
      if (decoded === path) break;
      path = decoded;
    } catch {
      break;
    }
  }
  // strip the query and the fragment
  path = path.split('?')[0].split('#')[0];
  // collapse the duplicate slashes
  path = path.replace(/\/{2,}/g, '/');
  // a path traversal is never legitimate for a static request
  if (path.includes('..')) {
    path = '/' + path.split('/').filter((seg) => seg && seg !== '..' && seg !== '.').join('/');
  }
  return path.toLowerCase();
}

/** True when the path must not be served. */
export function isBlockedPath(rawPath: string, options: BlocklistOptions = {}): boolean {
  const path = normalizeRequestPath(rawPath);
  if (!path || path === '/') return false;

  const matchesPrefix = (prefix: string) => path === prefix || path.startsWith(`${prefix}/`);
  const matchesBlocked = (prefix: string) =>
    path === prefix || path.startsWith(`${prefix}/`);

  if (BLOCKED_PREFIXES.some(matchesBlocked)) return true;
  if (BLOCKED_EXACT.includes(path)) return true;

  if (options.isProd && PROD_ONLY_PREFIXES.some(matchesPrefix)) return true;

  const fileName = path.split('/').pop() || '';
  if (BLOCKED_FILENAMES.includes(fileName)) return true;

  const dot = fileName.lastIndexOf('.');
  if (dot > 0) {
    const ext = fileName.slice(dot);
    if (BLOCKED_EXTENSIONS.includes(ext)) return true;
  }
  // a file that ends with a tilde is an editor leftover
  if (fileName.endsWith('~')) return true;

  return false;
}

/** The reason a path was blocked, for the log. */
export function blockReason(rawPath: string, options: BlocklistOptions = {}): string | null {
  const path = normalizeRequestPath(rawPath);
  if (!isBlockedPath(rawPath, options)) return null;
  if (BLOCKED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) return 'blocked prefix';
  if (BLOCKED_EXACT.includes(path)) return 'blocked exact path';
  if (options.isProd && PROD_ONLY_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`)))
    return 'production only path';
  const fileName = path.split('/').pop() || '';
  if (BLOCKED_FILENAMES.includes(fileName)) return 'blocked file name';
  const dot = fileName.lastIndexOf('.');
  if (dot > 0 && BLOCKED_EXTENSIONS.includes(fileName.slice(dot))) return 'blocked extension';
  return 'blocked';
}

// ===========================================================================
// The security headers
// ===========================================================================

export interface SecurityHeaders {
  'X-Content-Type-Options': string;
  'X-Frame-Options': string;
  'Referrer-Policy': string;
  'X-XSS-Protection': string;
  'Permissions-Policy': string;
  'Cross-Origin-Opener-Policy': string;
}

/**
 * The headers every response carries.
 *
 * There is no Content-Security-Policy here on purpose: the app loads
 * Firebase, the PWA worker and inline styles, and a strict CSP would break
 * it. The other headers stop the cheap attacks — sniffing, framing,
 * referrer leaking — without touching the app.
 */
export const SECURITY_HEADERS: SecurityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-XSS-Protection': '0',
  'Permissions-Policy': 'geolocation=(self), microphone=(), camera=(self), payment=(self)',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
};
