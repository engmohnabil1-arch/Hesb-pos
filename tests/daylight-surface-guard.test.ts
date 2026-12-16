// Daylight surface guard (audit M-05): the two hex backgrounds forbidden verbatim by
// ENGINEERING_GUIDE.md section 4.1 must never reappear as bg/text/border utilities in src.
// Contrast is enforced structurally by pairing surface tokens with their on-* tokens, so this
// source guard only has to keep the forbidden literals out.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures: string[] = [];
function expect(cond: boolean, msg: string) {
  if (!cond) failures.push(msg);
}

const FORBIDDEN = /(?:bg|text|border)-\[#(?:020617|0F172A)\]/i;
const SRC_DIRS = ['src'];

function* walk(dir: string): Generator<string> {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.isFile() && /\.(ts|tsx|css)$/i.test(entry.name)) yield full;
  }
}

let scanned = 0;
for (const rel of SRC_DIRS) {
  for (const file of walk(path.join(ROOT, rel))) {
    scanned++;
    const text = fs.readFileSync(file, 'utf8');
    const lines = text.split('\n');
    lines.forEach((line, idx) => {
      if (FORBIDDEN.test(line)) {
        failures.push(`${path.relative(ROOT, file)}:${idx + 1}: forbidden daylight hex utility: ${line.trim().slice(0, 160)}`);
      }
    });
  }
}
expect(scanned > 100, `source scan covered too few files (${scanned})`);

// The paired-token contract the conversions rely on must stay defined.
const css = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');
for (const token of [
  '--md-sys-color-surface-container-lowest',
  '--md-sys-color-on-surface',
  '--md-sys-color-primary',
  '--md-sys-color-on-primary',
  '--md-sys-color-primary-container',
  '--md-sys-color-on-primary-container',
]) {
  expect(css.includes(token + ':'), `design token missing in index.css: ${token}`);
}
expect(!/\.md3-dark-card\s*\{[^}]*#1B2330/.test(css), 'md3-dark-card regressed to the dark literal');

if (failures.length > 0) {
  console.error('daylight surface guard FAILED:');
  for (const f of failures) console.error('  - ' + f);
  process.exit(1);
}
console.log(`daylight surface guard: all checks passed (${scanned} files scanned)`);
