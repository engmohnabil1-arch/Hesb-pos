#!/usr/bin/env bun
/**
 * Audit-log retention for Hesba POS.
 *
 * Security audit logs are append-only from the client (rules deny update/delete),
 * so trimming them is a maintenance job that runs with the project owner's CLI
 * session. Two rules are applied per store:
 *   1. age   — anything older than --days is deleted (default 365 days);
 *   2. count — only the newest --keep entries are kept per store (default 2000).
 *
 * Usage:
 *   bun scripts/prune-audit-logs.mjs                        # dry run, prints the plan
 *   bun scripts/prune-audit-logs.mjs --days 365 --keep 2000
 *   bun scripts/prune-audit-logs.mjs --apply                # actually delete
 *
 * Nothing is deleted unless --apply is passed.
 */
import { accessToken, databaseRoot, makeApi, resolveTarget } from "./lib/firebase-rest.mjs";

const argv = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = argv[i + 1];
  return v && !v.startsWith("--") ? v : true;
};

const { project, database } = resolveTarget(flag, argv);
const days = Number(flag("days", 365));
const keep = Number(flag("keep", 2000));
const apply = argv.includes("--apply");

if (!project) {
  console.error("No project id. Pass --project <id> or set a default in .firebaserc.");
  process.exit(2);
}
if (!Number.isFinite(days) || days < 1) {
  console.error("--days must be a positive number of days.");
  process.exit(2);
}
if (!Number.isFinite(keep) || keep < 1) {
  console.error("--keep must be a positive number of entries per store.");
  process.exit(2);
}

const dbRoot = databaseRoot(project, database);
let TOKEN = "";
const api = makeApi({ project, getToken: () => TOKEN });

const PAGE_SIZE = 300;

/** Reads every audit log in the project (all stores), newest first. */
async function listAuditLogs() {
  const docs = [];
  let offset = 0;
  for (;;) {
    const rows = await api(`${dbRoot}:runQuery`, {
      method: "POST",
      body: {
        structuredQuery: {
          from: [{ collectionId: "audit_logs", allDescendants: true }],
          orderBy: [{ field: { fieldPath: "createdAtIso" }, direction: "DESCENDING" }],
          limit: PAGE_SIZE,
          offset,
        },
      },
    });
    const page = rows.filter((row) => row.document).map((row) => row.document);
    docs.push(...page);
    if (page.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }
  return docs;
}

const fieldText = (doc, key) => {
  const value = doc.fields?.[key];
  if (!value) return "";
  return String(value.stringValue ?? value.integerValue ?? value.timestampValue ?? "");
};

async function main() {
  TOKEN = await accessToken();
  const cutoffIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const docs = await listAuditLogs();

  const seenPerStore = new Map();
  const targets = [];
  const reasons = { age: 0, count: 0 };

  for (const doc of docs) {
    const storeId = fieldText(doc, "storeId") || "(unknown store)";
    const iso = fieldText(doc, "createdAtIso");
    const seen = (seenPerStore.get(storeId) || 0) + 1;
    seenPerStore.set(storeId, seen);

    if (iso && iso < cutoffIso) {
      targets.push(doc.name);
      reasons.age += 1;
    } else if (seen > keep) {
      targets.push(doc.name);
      reasons.count += 1;
    }
  }

  console.log(`Audit-log retention: ${project} / ${database}`);
  console.log(`  scanned   : ${docs.length} log(s) across ${seenPerStore.size} store(s)`);
  console.log(`  cutoff    : createdAtIso < ${cutoffIso} (older than ${days} days)`);
  console.log(`  keep/newest: ${keep} per store`);
  console.log(`  to delete : ${targets.length} (age ${reasons.age}, over limit ${reasons.count})`);

  if (targets.length === 0) {
    console.log("Nothing to prune.");
    return;
  }
  if (!apply) {
    for (const name of targets.slice(0, 10)) console.log(`  - would delete ${name}`);
    if (targets.length > 10) console.log(`  … and ${targets.length - 10} more`);
    console.log("Dry run. Nothing was deleted. Re-run with --apply to delete.");
    return;
  }

  const BATCH = 400;
  let deleted = 0;
  for (let i = 0; i < targets.length; i += BATCH) {
    const batch = targets.slice(i, i + BATCH);
    await api(`${dbRoot}:commit`, {
      method: "POST",
      body: { writes: batch.map((name) => ({ delete: name })) },
    });
    deleted += batch.length;
    console.log(`  deleted ${deleted}/${targets.length}`);
  }
  console.log(`Done: ${deleted} audit log(s) deleted.`);
}

try {
  await main();
} catch (err) {
  console.error(String(err?.message || err));
  process.exit(1);
}
