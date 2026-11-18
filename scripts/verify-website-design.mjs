#!/usr/bin/env node
/**
 * Website design gate.
 *
 * The public site used nineteen different font sizes, hand-written spacing
 * values and a POS daylight theme that leaked into the marketing pages.
 * This gate fails the build when any of those regressions come back.
 *
 *   node scripts/verify-website-design.mjs
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
let failures = 0;
let checks = 0;

const ok = (msg) => { checks++; console.log(`  ✓ ${msg}`); };
const bad = (msg) => { checks++; failures++; console.error(`  ✗ ${msg}`); };
const read = (p) => (existsSync(join(ROOT, p)) ? readFileSync(join(ROOT, p), 'utf8') : '');

console.log('\n=== website design gate ===\n');

// ---------------------------------------------------------------- 1. the css
console.log('[1/6] the website design system');
const css = read('src/website.css');
if (!css) {
  bad('src/website.css is missing — the website design system was removed');
} else {
  ok('src/website.css exists');
  const steps = ['display', 'h1', 'h2', 'h3', 'h4', 'h5', 'body', 'body-lg', 'small', 'caption'];
  const missing = steps.filter((s) => !css.includes(`--web-type-${s}:`));
  if (missing.length) bad(`the type scale is missing steps: ${missing.join(', ')}`);
  else ok(`the type scale has all ${steps.length} steps`);

  const primitives = ['web-btn', 'web-card', 'web-chip', 'web-container', 'web-section', 'web-stack'];
  const missingP = primitives.filter((p) => !css.includes(`.${p}`));
  if (missingP.length) bad(`the component primitives are missing: ${missingP.join(', ')}`);
  else ok(`the component primitives are all defined: ${primitives.join(', ')}`);

  if (!css.includes('prefers-reduced-motion')) bad('the reduced-motion contract is missing');
  else ok('the reduced-motion contract is present');

  if (!/focus-visible/.test(css)) bad('the focus-visible ring is missing');
  else ok('the focus-visible ring is present');
}

// --------------------------------------------------- 2. the theme containment
console.log('\n[2/6] the theme containment');
const indexCss = read('src/index.css');
if (!indexCss) {
  bad('src/index.css is missing');
} else {
  // The daylight POS theme used bare-element selectors, which painted a white
  // box behind the marketing navigation. Every one of them must be scoped.
  const bare = [];
  const re = /(^|\})\s*((?:header|nav|input|select|textarea)\s*(?::not\([^)]*\))?\s*\{)/gm;
  let m;
  while ((m = re.exec(indexCss))) bare.push(m[2].trim());
  if (bare.length) {
    bad(`${bare.length} unscoped element selector(s) leak the POS theme into the site:\n      ${bare.join('\n      ')}`);
  } else {
    ok('no bare header/nav/input/select/textarea selectors in index.css');
  }
  if (!indexCss.includes('.hesba-app-shell')) bad('the POS theme is not scoped to .hesba-app-shell');
  else ok('the POS daylight theme is scoped to .hesba-app-shell');
}

// ---------------------------------------------------------- 3. the shell marks
console.log('\n[3/6] the shell markers');
const mainTsx = read('src/main.tsx');
const erpMainTsx = read('src/erp-main.tsx');
if (!mainTsx.includes('hesba-public-site')) bad('main.tsx does not mark the public site');
else ok('main.tsx marks the public site with hesba-public-site');
if (!erpMainTsx.includes('hesba-app-shell')) bad('erp-main.tsx does not mark the application shell');
else ok('erp-main.tsx marks the application shell with hesba-app-shell');

// ------------------------------------------------------- 4. the type scale use
console.log('\n[4/6] the type scale is actually used');
const siteFiles = [
  'src/components/SoulLandingView.tsx',
  'src/components/website/WebsiteSections.tsx',
  'src/components/website/WebsiteTryPage.tsx',
];
let used = 0;
let adHoc = [];
for (const f of siteFiles) {
  const t = read(f);
  if (!t) { bad(`${f} is missing`); continue; }
  const hits = (t.match(/web-type-(display|h1|h2|h3|h4|h5|body-lg|body|small|caption)\b/g) || []).length;
  used += hits;
  const strays = (t.match(/text-\[[0-9.]+px\]/g) || []);
  if (strays.length) adHoc.push(`${f} (${strays.length})`);
}
if (used < 50) bad(`the type scale is barely used (${used} applications) — the site still styles text ad hoc`);
else ok(`the type scale is applied ${used} times across the site`);
if (adHoc.length) {
  console.error(`      note: ${adHoc.length} file(s) still hold ad-hoc pixel sizes: ${adHoc.join(', ')}`);
}

// ------------------------------------------------- 5. the ad-hoc size inventory
console.log('\n[5/6] the ad-hoc font size inventory');
const sizes = new Map();
const walk = (dir) => {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) { walk(full); continue; }
    if (!/\.tsx?$/.test(entry)) continue;
    const t = readFileSync(full, 'utf8');
    for (const m of t.matchAll(/text-\[([0-9.]+)px\]/g)) {
      sizes.set(m[1], (sizes.get(m[1]) || 0) + 1);
    }
  }
};
walk(join(ROOT, 'src/components/website'));
for (const f of siteFiles) {
  const t2 = read(f);
  for (const m of t2.matchAll(/text-\[([0-9.]+)px\]/g)) sizes.set(m[1], (sizes.get(m[1]) || 0) + 1);
}
const distinct = sizes.size;
if (distinct > 8) {
  bad(`the site still uses ${distinct} distinct ad-hoc font sizes (${[...sizes.keys()].sort((a, b) => a - b).join(', ')})`);
} else {
  ok(`the ad-hoc font sizes are down to ${distinct} (${[...sizes.keys()].sort((a, b) => a - b).join(', ') || 'none'})`);
}

// -------------------------------------------------------- 6. the scale ceiling
console.log('\n[6/6] the scale never grows a step');
// Every step must render no larger than the ad-hoc size it replaced, or a
// narrow column silently re-flows. The ceilings are pinned in website.css.
const ceilings = { h1: 36, h2: 28, h3: 26, h4: 22, h5: 19, 'body-lg': 16, body: 13 };
let tooBig = [];
for (const [step, max] of Object.entries(ceilings)) {
  const re = new RegExp(`--web-type-${step}:\\s*([^;]+);`);
  const m = css.match(re);
  if (!m) { tooBig.push(`${step}: not found`); continue; }
  const rems = [...m[1].matchAll(/([0-9.]+)rem/g)].map((x) => parseFloat(x[1]) * 16);
  if (!rems.length) { tooBig.push(`${step}: no rem value`); continue; }
  // the largest value the step can render
  const px = Math.max(...rems);
  if (px > max) tooBig.push(`${step}: ${px}px > ${max}px`);
}
const required = ['small', 'caption', 'micro'];
for (const step of required) {
  if (!css.includes(`--web-type-${step}:`)) tooBig.push(`${step}: not found`);
}
if (tooBig.length) bad(`the type scale exceeds its ceiling: ${tooBig.join(', ')}`);
else ok('every step stays within its ceiling');

console.log(`\n${failures ? '✗ FAILED' : '✓ PASSED'} — ${checks - failures}/${checks} checks\n`);
process.exit(failures ? 1 : 0);
