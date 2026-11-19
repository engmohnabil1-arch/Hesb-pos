#!/usr/bin/env node
/**
 * verify-rtl-logical.mjs
 *
 * The interface is Arabic and RTL. A CSS declaration that names a physical
 * side (left, right, ml, mr, pl, pr) is a bug waiting to happen: it renders
 * on the wrong side as soon as the layout, or the language, changes.
 *
 * This gate fails the build when a physical direction utility is used
 * without an explicit exemption.
 *
 * Usage:
 *   node scripts/verify-rtl-logical.mjs [srcDir]
 *
 * Exit code 0 = clean, 1 = finding.
 */
import fs from 'node:fs';
import path from 'node:path';

const SRC_DIR = path.resolve(process.argv[2] || 'src');

/**
 * The physical utilities, each with the logical form that replaces it.
 *
 * The two families are different on purpose:
 *   - a POSITION is named after the edge, and in RTL the right edge is the
 *     inline start, so right-N becomes start-N;
 *   - a SPACING is named after the side it adds room to, and in RTL the left
 *     side is the inline end, so pl-N becomes pe-N.
 */
const PHYSICAL = [
  // position
  { pattern: /(?<![\w-])left-(?:\d|\[|full|auto)/, logical: 'end-*', kind: 'position' },
  { pattern: /(?<![\w-])right-(?:\d|\[|full|auto)/, logical: 'start-*', kind: 'position' },
  { pattern: /(?<![\w-])inset-l-/, logical: 'inset-e-*', kind: 'position' },
  { pattern: /(?<![\w-])inset-r-/, logical: 'inset-s-*', kind: 'position' },
  // spacing
  { pattern: /(?<![\w-])ml-/, logical: 'me-*', kind: 'spacing' },
  { pattern: /(?<![\w-])mr-/, logical: 'ms-*', kind: 'spacing' },
  { pattern: /(?<![\w-])pl-/, logical: 'pe-*', kind: 'spacing' },
  { pattern: /(?<![\w-])pr-/, logical: 'ps-*', kind: 'spacing' },
  // alignment
  { pattern: /(?<![\w-])text-left(?![-\w])/, logical: 'text-end', kind: 'alignment' },
  { pattern: /(?<![\w-])text-right(?![-\w])/, logical: 'text-start', kind: 'alignment' },
  // borders and radii
  { pattern: /(?<![\w-])border-l(?![-\w])/, logical: 'border-e-*', kind: 'border' },
  { pattern: /(?<![\w-])border-r(?![-\w])/, logical: 'border-s-*', kind: 'border' },
  { pattern: /(?<![\w-])rounded-l(?![-\w])/, logical: 'rounded-e-*', kind: 'radius' },
  { pattern: /(?<![\w-])rounded-r(?![-\w])/, logical: 'rounded-s-*', kind: 'radius' },
  { pattern: /(?<![\w-])origin-l-/, logical: 'origin-e-*', kind: 'origin' },
  { pattern: /(?<![\w-])origin-r-/, logical: 'origin-s-*', kind: 'origin' },
  { pattern: /(?<![\w-])divide-l-/, logical: 'divide-e-*', kind: 'divide' },
  { pattern: /(?<![\w-])divide-r-/, logical: 'divide-s-*', kind: 'divide' },
];

/** The physical CSS properties, with their logical replacement. */
const PHYSICAL_CSS = [
  { property: 'margin-left', logical: 'margin-inline-end' },
  { property: 'margin-right', logical: 'margin-inline-start' },
  { property: 'padding-left', logical: 'padding-inline-end' },
  { property: 'padding-right', logical: 'padding-inline-start' },
  { property: 'border-left', logical: 'border-inline-end' },
  { property: 'border-right', logical: 'border-inline-start' },
  { property: 'left', logical: 'inset-inline-end' },
  { property: 'right', logical: 'inset-inline-start' },
];

/** A line can opt out with this marker, for the rare genuine exception. */
const ALLOW_MARKER = 'rtl-allow';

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

if (!fs.existsSync(SRC_DIR)) {
  console.error(`[verify:rtl] directory not found: ${SRC_DIR}`);
  process.exit(1);
}

const files = listFiles(SRC_DIR).filter((f) => /\.(tsx?|css)$/i.test(f));
if (files.length === 0) {
  console.error(`[verify:rtl] no source files under ${SRC_DIR}`);
  process.exit(1);
}

const findings = [];
let logicalCount = 0;

for (const file of files) {
  const relative = path.relative(SRC_DIR, file);
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split('\n');

  lines.forEach((line, index) => {
    if (line.includes(ALLOW_MARKER)) return;

    for (const rule of PHYSICAL) {
      const match = rule.pattern.exec(line);
      if (!match) continue;
      findings.push({
        file: relative,
        line: index + 1,
        found: match[0].trim(),
        logical: rule.logical,
        kind: rule.kind,
      });
    }

    if (file.endsWith('.css')) {
      for (const rule of PHYSICAL_CSS) {
        const pattern = new RegExp(`(^|[;{\\s])${rule.property}\\s*:`, 'm');
        const match = pattern.exec(line);
        if (match) {
          findings.push({
            file: relative,
            line: index + 1,
            found: rule.property,
            logical: rule.logical,
            kind: 'css-property',
          });
        }
      }
    }
  });

  // count the logical utilities so the report shows the ratio
  logicalCount += (text.match(/(?<![\w-])(?:start|end|ms|me|ps|pe)-(?:\d|\[)/g) || []).length;
  logicalCount += (text.match(/(?<![\w-])(?:text-start|text-end)(?![-\w])/g) || []).length;
  logicalCount += (text.match(/(?<![\w-])(?:border|rounded)-(?:s|e)(?![-\w])/g) || []).length;
}

if (findings.length > 0) {
  console.error('\n[verify:rtl] FAILED - physical direction utilities are still in use:\n');
  for (const f of findings) {
    console.error(`  - ${f.file}:${f.line}  "${f.found}"  →  use ${f.logical}`);
  }
  console.error(
    `\nThe interface is RTL: left and right are mirrored. A physical utility renders on the wrong side.`
  );
  console.error(`If a case genuinely needs it, add the marker "${ALLOW_MARKER}" on that line.`);
  process.exit(1);
}

console.log(
  `[verify:rtl] OK - scanned ${files.length} files under ${SRC_DIR}; ` +
    `no physical direction utilities (${logicalCount} logical utilities in use).`
);
