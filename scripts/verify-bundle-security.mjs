#!/usr/bin/env node
/**
 * verify-bundle-security.mjs
 *
 * Gate for the published client bundle.
 *
 * The bundle that Hesba ships to customers is a public, downloadable file.
 * Everything it contains is readable by every customer, so this gate fails
 * the build when a server side secret leaks into it.
 *
 * The licence system itself is safe by design: the client only ever holds the
 * Ed25519 PUBLIC key and verifies signatures offline, so no secret has to live
 * on the server either. This gate protects that property.
 *
 * Usage:
 *   node scripts/verify-bundle-security.mjs [distDir]
 *
 * Exit code 0 = clean, 1 = finding.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_DIR = path.resolve(process.argv[2] || 'dist');

/**
 * Rules.
 *
 * `needle`     the literal that must not appear in the bundle.
 * `nearby`     optional. When present the needle only counts as a finding if
 *               one of these primitives appears in the same window around it.
 *               This keeps instructional text (the owner facing help screens
 *               mention the private key file by name) from failing the build
 *               while still catching code that actually LOADS that file.
 */
const FORBIDDEN = [
  {
    id: 'legacy-license-salt-bytes',
    what: 'the legacy master license salt byte array (_S_XOR)',
    needle: '18,36,59,45,55,80,182,187,160,175,141,226',
  },
  {
    id: 'legacy-license-salt-plaintext',
    what: 'the de-obfuscated legacy master license salt',
    needle: 'HESBA-2026-ENG-MOHAMED-NABIL-SECRET',
  },
  {
    id: 'legacy-developer-digest-prefix',
    what: 'the legacy developer portal credential digest prefix',
    needle: 'HSB#2026$',
  },
  {
    id: 'legacy-developer-digest-salt',
    what: 'the legacy developer portal credential salt',
    needle: 'NABIL!99',
  },
  {
    id: 'private-key-file-load',
    what: 'client code that loads the local private key file',
    needle: 'hesba-private-key.local.json',
    nearby: ['fetch(', 'readAsText', 'readFile', 'XMLHttpRequest', 'import(', '.open(', 'require('],
  },
  {
    id: 'private-key-material',
    what: 'private signing key material',
    needle: 'PRIVATE_KEY_HEX',
  },
  {
    id: 'private-key-pem-block',
    what: 'a PEM encoded private key',
    needle: 'BEGIN PRIVATE KEY',
  },
  {
    id: 'private-key-pem-block-rsa',
    what: 'a PEM encoded RSA private key',
    needle: 'BEGIN RSA PRIVATE KEY',
  },
  {
    id: 'firebase-admin-in-client',
    what: 'the Firebase admin SDK (server side only) inside the client bundle',
    needle: 'firebase-admin',
  },
  {
    id: 'service-account-private-key',
    what: 'a Firebase service account private key',
    needle: 'private_key_id',
  },
];

/**
 * Files that must not be part of the published output at all.
 *
 * The authority console can mint certificates, so publishing it would hand the
 * signing capability to every visitor of the marketing site.
 */
const FORBIDDEN_FILES = [
  'Hesba-Private-Authority.html',
  'Hesba-Developer-Keygen.html',
  'Hesba-Developer-Keygen.html.gz',
  'developer.html',
  'authority-core.ts',
  'issue-license.mjs',
  'build-authority-html.mjs',
  'start-authority.mjs',
];

const findings = [];

function listFiles(dir) {
  const out = [];
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

/**
 * Standalone bundles embed the application as gzip+base64 inside an atob()
 * call. Decode those so the scan sees the real code.
 *
 * A gzip member needs at least 10 bytes of header plus the deflate stream, so
 * any real payload encodes to well over 32 base64 characters. The threshold is
 * kept low on purpose: a high one would silently skip smaller embedded
 * payloads and give a false "all clear".
 */
function decodeEmbeddedPayloads(text) {
  const payloads = [];
  const pattern = /atob\(\s*"([A-Za-z0-9+/=\s]{32,})"\s*\)/g;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    try {
      const raw = Buffer.from(match[1].replace(/\s+/g, ''), 'base64');
      if (raw[0] === 0x1f && raw[1] === 0x8b) {
        payloads.push(zlib.gunzipSync(raw).toString('utf8'));
      }
    } catch {
      /* not a gzip payload - ignore */
    }
  }
  return payloads;
}

/**
 * Every occurrence of the needle is checked, not only the first one, so a
 * clean mention cannot hide a later real one.
 */
function checkRule(chunk, rule, where) {
  if (!rule.needle) return;
  let from = 0;
  for (;;) {
    const idx = chunk.indexOf(rule.needle, from);
    if (idx === -1) break;
    from = idx + rule.needle.length;
    if (rule.nearby) {
      const window = chunk.slice(
        Math.max(0, idx - 300),
        idx + rule.needle.length + 300
      );
      if (!rule.nearby.some((p) => window.includes(p))) continue;
    }
    findings.push({ rule: rule.id, file: where, detail: rule.what });
  }
}

if (!fs.existsSync(DIST_DIR)) {
  console.error(`[verify:security] dist directory not found: ${DIST_DIR}`);
  console.error('[verify:security] run the build first.');
  process.exit(1);
}

const files = listFiles(DIST_DIR);
if (files.length === 0) {
  console.error(`[verify:security] no files found under ${DIST_DIR}`);
  process.exit(1);
}

for (const file of files) {
  const relative = path.relative(DIST_DIR, file);

  const base = path.basename(file);
  if (FORBIDDEN_FILES.includes(base)) {
    findings.push({
      rule: 'non-publishable-file',
      file: relative,
      detail: 'this file must never be deployed to the public site',
    });
  }

  if (!/\.(js|mjs|css|html|json|txt|map)$/i.test(file)) continue;

  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    continue;
  }

  const scanned = [text, ...decodeEmbeddedPayloads(text)];
  scanned.forEach((chunk, index) => {
    const where = index === 0 ? relative : `${relative} (decoded payload #${index})`;
    for (const rule of FORBIDDEN) checkRule(chunk, rule, where);
  });
}

if (findings.length > 0) {
  console.error('\n[verify:security] FAILED - server secrets are present in the client bundle:\n');
  for (const f of findings) {
    console.error(`  - [${f.rule}] ${f.file}`);
    console.error(`      ${f.detail}`);
  }
  console.error('\nThe client bundle is a public download. Move the secret to the server.');
  process.exit(1);
}

console.log(
  `[verify:security] OK - scanned ${files.length} files under ${DIST_DIR}; no server secrets found.`
);
