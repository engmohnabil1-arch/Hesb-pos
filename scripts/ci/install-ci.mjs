#!/usr/bin/env node
/**
 * Installs the CI pipeline into .github/workflows/ci.yml.
 *
 * The workflow file lives here because it could not be committed directly to
 * .github/workflows/ from the tooling that wrote this branch. Run once:
 *
 *   node scripts/ci/install-ci.mjs
 *
 * After that the file is tracked in .github/workflows/ci.yml and this script
 * can be deleted.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const source = path.join(here, 'github-actions-ci.yml');
const targetDir = path.resolve(here, '..', '..', '.github', 'workflows');
const target = path.join(targetDir, 'ci.yml');

if (!fs.existsSync(source)) {
  console.error(`[install-ci] source not found: ${source}`);
  process.exit(1);
}

fs.mkdirSync(targetDir, { recursive: true });
fs.copyFileSync(source, target);

console.log(`[install-ci] installed -> ${path.relative(process.cwd(), target)}`);
console.log('[install-ci] the pipeline runs on every push and pull request:');
console.log('           tsc --noEmit  ->  vite build  ->  bundle security gate  ->  bench:load');
