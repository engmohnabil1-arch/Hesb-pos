#!/usr/bin/env bun
/**
 * Firestore backup / restore for Hesba POS.
 *
 * Auth: uses the Firebase CLI session already on the machine
 * (~/.config/configstore/firebase-tools.json) or GOOGLE_OAUTH_ACCESS_TOKEN.
 * With FIRESTORE_EMULATOR_HOST set, both modes talk to the local emulator instead.
 *
 * Every dump file is AES-256-GCM encrypted with the key in HESBA_BACKUP_KEY_FILE
 * (default ~/.hesba/backup.key, created on first use) because backups carry customer
 * data and usually live in a cloud-synced folder. `--no-encrypt` opts out.
 *
 * Usage:
 *   bun scripts/firestore-backup.mjs backup [--out backups] [--keep 30] [--no-encrypt]
 *   bun scripts/firestore-backup.mjs restore --from backups/<stamp> --project <id> [--apply]
 *
 * Backup is read-only and keeps the newest `--keep` snapshots (default 30) by
 * deleting older timestamped folders in the output directory. Restore is a
 * dry-run unless --apply is passed.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { cliFlag, connect, databaseRoot, resolveTarget } from "./lib/firebase-rest.mjs";
import { decryptBuffer, encryptText, loadKey, loadOrCreateKey } from "./lib/backup-crypto.mjs";
import { pruneOldBackups } from "./lib/retention.mjs";

// ---------- args ----------
const argv = process.argv.slice(2);
const mode = argv[0] === "restore" ? "restore" : "backup";

// ---------- project / database defaults from the repo config ----------
const { project, database } = resolveTarget();
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);

if (!project) {
  console.error("No project id. Pass --project <id> or set a default in .firebaserc.");
  process.exit(2);
}

const dbRoot = databaseRoot(project, database);
const lastSegment = (p) => String(p).split("/").filter(Boolean).pop();

// ---------- backup files ----------
const backupFiles = (docsDir) =>
  readdirSync(docsDir).filter((f) => f.endsWith(".json") || f.endsWith(".json.enc"));

/** Reads back a docs/ folder, decrypting when needed — used by both integrity and restore. */
function readBackupDocs(docsDir, key) {
  const docs = [];
  for (const file of backupFiles(docsDir)) {
    const full = join(docsDir, file);
    const text = file.endsWith(".enc")
      ? decryptBuffer(readFileSync(full), key)
      : readFileSync(full, "utf8");
    docs.push(...JSON.parse(String(text)));
  }
  return docs;
}

// ---------- REST ----------
async function listCollectionIds(api, parentPath) {
  const ids = [];
  let pageToken;
  do {
    const body = { pageSize: 300, ...(pageToken ? { pageToken } : {}) };
    const out = await api(`${parentPath}:listCollectionIds`, { method: "POST", body });
    ids.push(...(out.collectionIds || []));
    pageToken = out.nextPageToken;
  } while (pageToken);
  return ids;
}

async function listDocuments(api, collectionPath) {
  const docs = [];
  let pageToken;
  do {
    const qs = new URLSearchParams({ pageSize: "300" });
    if (pageToken) qs.set("pageToken", pageToken);
    const out = await api(`${collectionPath}?${qs}`);
    docs.push(...(out.documents || []));
    pageToken = out.nextPageToken;
  } while (pageToken);
  return docs;
}

async function serverCount(api, collectionPath) {
  const parent = collectionPath.slice(0, collectionPath.length - lastSegment(collectionPath).length - 1);
  const out = await api(`${parent || dbRoot}:runAggregationQuery`, {
    method: "POST",
    body: {
      structuredAggregationQuery: {
        structuredQuery: { from: [{ collectionId: lastSegment(collectionPath) }], select: {} },
        aggregations: [{ alias: "total", count: {} }],
      },
    },
  });
  const row = out?.[0]?.result?.aggregateFields?.total;
  if (!row) return null;
  return Number(row.integerValue ?? row.doubleValue ?? NaN);
}

// ---------- backup ----------
async function backup(api) {
  const outDir = String(cliFlag("out", "backups"));
  const target = join(outDir, stamp);
  const docsDir = join(target, "docs");
  mkdirSync(docsDir, { recursive: true });

  const encrypt = !argv.includes("--no-encrypt");
  const key = encrypt ? loadOrCreateKey() : null;

  const collections = [];
  let totalDocs = 0;
  const verify = [];

  async function walkCollection(collectionPath) {
    const docs = await listDocuments(api, collectionPath);
    const rel = collectionPath.replace(`${dbRoot}/`, "").split("/").join("__");
    const payload = JSON.stringify(docs);
    if (encrypt) writeFileSync(join(docsDir, `${rel}.json.enc`), encryptText(payload, key));
    else writeFileSync(join(docsDir, `${rel}.json`), payload);
    totalDocs += docs.length;

    let count = null;
    try {
      count = await serverCount(api, collectionPath);
    } catch (err) {
      verify.push({ path: rel, docs: docs.length, server: null, note: String(err.message).slice(0, 200) });
    }
    if (count !== null) verify.push({ path: rel, docs: docs.length, server: count });
    collections.push({ path: rel, documents: docs.length });

    for (const doc of docs) {
      for (const sub of await listCollectionIds(api, doc.name)) {
        await walkCollection(`${doc.name}/${sub}`);
      }
    }
  }

  const rootCollections = await listCollectionIds(api, dbRoot);
  for (const id of rootCollections) await walkCollection(`${dbRoot}/${id}`);

  const manifest = {
    createdAt: new Date().toISOString(),
    project,
    database,
    encrypted: encrypt,
    rootCollections: rootCollections.length,
    documents: totalDocs,
    collections,
    verification: verify,
  };
  writeFileSync(join(target, "manifest.json"), JSON.stringify(manifest, null, 2));

  // integrity: the files on disk must decrypt back to the manifest total
  const onDisk = readBackupDocs(docsDir, key).length;
  const mismatched = verify.filter((v) => v.server !== null && v.server !== v.docs);

  console.log(`Backup written to ${target}`);
  console.log(`  project  : ${project}`);
  console.log(`  database : ${database}`);
  console.log(`  encrypted: ${encrypt ? `yes (${key.length * 8}-bit AES-GCM)` : "NO (--no-encrypt)"}`);
  console.log(`  roots    : ${rootCollections.length}`);
  console.log(`  documents: ${totalDocs} (on disk: ${onDisk})`);
  for (const v of verify) {
    const mark = v.server === null ? "?" : v.server === v.docs ? "ok" : "MISMATCH";
    console.log(`  - ${v.path}: ${v.docs}${v.server === null ? " (server count unavailable)" : ` / server ${v.server}`} [${mark}]`);
  }
  if (onDisk !== totalDocs) {
    console.error("Integrity check failed: files on disk do not match the manifest total.");
    process.exit(1);
  }
  if (mismatched.length) {
    console.error(`Integrity check failed: ${mismatched.length} collection(s) differ from the server count.`);
    process.exit(1);
  }
  console.log("Integrity check passed.");

  const keep = Number(cliFlag("keep", 30));
  if (Number.isFinite(keep) && keep >= 1) {
    const removed = pruneOldBackups(outDir, Math.floor(keep));
    console.log(`Retention: newest ${keep} snapshot(s) kept in ${outDir}; removed ${removed.length}.`);
    for (const name of removed) console.log(`  - removed ${name}`);
  }
}

// ---------- restore ----------
async function restore(api) {
  const from = String(cliFlag("from", join("backups", stamp)));
  const docsDir = join(from, "docs");
  const apply = argv.includes("--apply");
  if (!existsSync(docsDir)) {
    console.error(`No backup found at ${from} (missing docs/).`);
    process.exit(2);
  }
  if (database === "(default)" && !argv.includes("--project")) {
    console.error("Refusing to restore into the (default) database without an explicit --project.");
    process.exit(2);
  }

  const files = backupFiles(docsDir);
  const needsKey = files.some((f) => f.endsWith(".enc"));
  const key = needsKey ? loadKey() : null;
  const docs = readBackupDocs(docsDir, key);

  const writes = docs.map((doc) => ({
    update: {
      name: doc.name.replace(
        /^projects\/[^/]+\/databases\/[^/]+\//,
        `projects/${project}/databases/${database}/`
      ),
      fields: doc.fields || {},
    },
  }));

  console.log(
    `Restore plan: ${writes.length} document(s) from ${from} -> ${project} / ${database}${
      needsKey ? " (decrypted)" : ""
    }`
  );
  if (!apply) {
    console.log("Dry run. Nothing was written. Re-run with --apply to write.");
    return;
  }

  const BATCH = 400;
  let written = 0;
  for (let i = 0; i < writes.length; i += BATCH) {
    const chunk = writes.slice(i, i + BATCH);
    await api(`${dbRoot}:commit`, { method: "POST", body: { writes: chunk } });
    written += chunk.length;
    console.log(`  written ${written}/${writes.length}`);
  }
  console.log(`Restore complete: ${written} document(s).`);
}

// ---------- main ----------
try {
  const api = await connect(project);
  if (mode === "backup") await backup(api);
  else await restore(api);
} catch (err) {
  console.error(String(err?.message || err));
  process.exit(1);
}
