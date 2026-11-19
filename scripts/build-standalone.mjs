#!/usr/bin/env node
/**
 * Build the single file offline bundle.
 *
 * The result is ONE HTML file that runs the whole POS from the file system:
 * no server, no internet, no installation. It is what a customer receives
 * on a USB stick, and the quickest way for the owner to try the system.
 *
 *   node scripts/build-standalone.mjs
 *
 * The JavaScript has to be INLINED, not referenced: a module script that
 * imports another file is blocked by the browser on `file://`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist-standalone');
const htmlPath = path.join(distDir, 'standalone-pos.html');
const jsPath = path.join(distDir, 'app.js');
const cssPath = path.join(distDir, 'app.css');
const outPath = path.join(root, 'dist-standalone', 'Hesba-POS-Standalone.html');

for (const p of [htmlPath, jsPath, cssPath]) {
  if (!fs.existsSync(p)) {
    console.error(`[standalone] missing ${path.relative(root, p)}`);
    console.error('[standalone] run: npx vite build --config vite.standalone.config.ts');
    process.exit(1);
  }
}

let html = fs.readFileSync(htmlPath, 'utf8');
const js = fs.readFileSync(jsPath, 'utf8');
const css = fs.readFileSync(cssPath, 'utf8');

// The CSS may reference fonts or images that sit next to it. Those are
// turned into data URLs so the file stays self contained.
let inlinedCss = css;
const assetDir = path.join(distDir, 'assets');
if (fs.existsSync(assetDir)) {
  for (const name of fs.readdirSync(assetDir)) {
    const file = path.join(assetDir, name);
    if (!fs.statSync(file).isFile()) continue;
    const ext = path.extname(name).toLowerCase();
    const mime =
      ext === '.png' ? 'image/png'
      : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg'
      : ext === '.svg' ? 'image/svg+xml'
      : ext === '.woff2' ? 'font/woff2'
      : ext === '.woff' ? 'font/woff'
      : null;
    if (!mime) continue;
    const data = fs.readFileSync(file).toString('base64');
    inlinedCss = inlinedCss.split(name).join(`data:${mime};base64,${data}`);
  }
}

// the stylesheet
// The replacement is a FUNCTION, not a string: the JavaScript contains
// `$` sequences that a string replacement would treat as patterns.
html = html.replace(
  /<link[^>]+rel=["']stylesheet["'][^>]*>/gi,
  () => `<style>\n${inlinedCss}\n</style>`
);

// The script. A `</script>` INSIDE the JavaScript would close the tag early
// and dump the code into the page, so it has to be escaped.
const safeJs = js.split('</script>').join('<\\/script>').split('<!--').join('<\\!--');

html = html.replace(
  /<script[^>]+type=["']module["'][^>]*src=["'][^"']+["'][^>]*><\/script>/gi,
  () => `<script type="module">\n${safeJs}\n</script>`
);

// anything that is still an external reference would break the offline use
const leftovers = html.match(/(?:src|href)=["'](?!data:|#|https?:)[^"']+["']/gi) || [];
if (leftovers.length) {
  console.warn(`[standalone] ${leftovers.length} external reference(s) left:`);
  for (const l of leftovers.slice(0, 8)) console.warn(`  ${l}`);
}

fs.writeFileSync(outPath, html, 'utf8');
const size = fs.statSync(outPath).size;
console.log(
  `[standalone] ${path.relative(root, outPath)} — ${(size / 1024 / 1024).toFixed(2)} MB`
);
console.log('[standalone] open it by double clicking — it runs with no server and no internet.');
