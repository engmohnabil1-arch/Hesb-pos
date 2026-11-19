import fs from 'fs';
import path from 'path';
import { ensurePrivateCoreTemplateBuilt } from './privateCoreBuilder.ts';

async function main() {
  const rootDir = process.cwd();
  console.log('[Hesba Native Prep] Building protected ERP core into private-vault/erp-dist...');
  const res = await ensurePrivateCoreTemplateBuilt(rootDir, { rebuildIfStale: true });

  const erpDistDir = path.join(rootDir, 'private-vault', 'erp-dist');
  const erpHtml = path.join(erpDistDir, 'erp-core.html');
  const indexHtml = path.join(erpDistDir, 'index.html');

  if (!fs.existsSync(indexHtml) && fs.existsSync(erpHtml)) {
    fs.copyFileSync(erpHtml, indexHtml);
  }

  if (!fs.existsSync(indexHtml)) {
    throw new Error('Missing private-vault/erp-dist/index.html after native build.');
  }

  console.log(
    `[Hesba Native Prep] Ready -> index.html verified | core hash=${res.coreBundleHash} | size=${Math.round(res.sizeBytes / 1024)} KB | rebuilt=${res.rebuilt}`
  );
}

main().catch((err) => {
  console.error('[Hesba Native Prep] Failed:', err);
  process.exit(1);
});
