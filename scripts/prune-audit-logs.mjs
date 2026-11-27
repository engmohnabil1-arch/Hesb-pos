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
import { cliFlag, connect, databaseRoot, resolveTarget } from "./lib/firebase-rest.mjs";
import { planAuditLogPruning } from "./lib/retention.mjs";

const { project, database } = resolveTarget();
const days = Number(cliFlag("days", 365));
const keep = Number(cliFlag("keep", 2000));
const apply = process.argv.slice(2).includes("--apply");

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

const PAGE_SIZE = 300;

const fieldText = (doc, key) => {
  const value = doc.fields?.[key];
  if (!value) return "";
  return String(value.stringValue ?? value.integerValue ?? value.timestampValue ?? "");
};

/** Every audit log in the project (all stores), newest first, in the planner's shape. */
async function listAuditLogs(api, dbRoot) {
  const logs = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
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
    logs.push(
      ...page.map((doc) => ({
        name: doc.name,
        storeId: fieldText(doc, "storeId"),
        createdAtIso: fieldText(doc, "createdAtIso"),
      }))
    );
    if (page.length < PAGE_SIZE) return logs;
  }
}

async function main() {
  const api = await connect(project);
  const dbRoot = databaseRoot(project, database);
  const cutoffIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const logs = await listAuditLogs(api, dbRoot);
  const plan = planAuditLogPruning(logs, { cutoffIso, keep });

  console.log(`Audit-log retention: ${project} / ${database}`);
  console.log(`  scanned    : ${logs.length} log(s) across ${plan.stores} store(s)`);
  console.log(`  cutoff     : createdAtIso < ${cutoffIso} (older than ${days} days)`);
  console.log(`  newest kept: ${keep} per store`);
  console.log(`  to delete  : ${plan.targets.length} (age ${plan.expired}, over limit ${plan.overLimit})`);

  if (plan.targets.length === 0) {
    console.log("Nothing to prune.");
    return;
  }
  if (!apply) {
    for (const name of plan.targets.slice(0, 10)) console.log(`  - would delete ${name}`);
    if (plan.targets.length > 10) console.log(`  … and ${plan.targets.length - 10} more`);
    console.log("Dry run. Nothing was deleted. Re-run with --apply to delete.");
    return;
  }

  const BATCH = 400;
  let deleted = 0;
  for (let i = 0; i < plan.targets.length; i += BATCH) {
    const batch = plan.targets.slice(i, i + BATCH);
    await api(`${dbRoot}:commit`, {
      method: "POST",
      body: { writes: batch.map((name) => ({ delete: name })) },
    });
    deleted += batch.length;
    console.log(`  deleted ${deleted}/${plan.targets.length}`);
  }
  console.log(`Done: ${deleted} audit log(s) deleted.`);
}

try {
  await main();
} catch (err) {
  console.error(String(err?.message || err));
  process.exit(1);
}
