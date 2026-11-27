/**
 * Retention rules for the maintenance jobs.
 *
 * Kept separate from the scripts so the decisions that delete data can be tested:
 * `pruneOldBackups` only ever removes timestamped sibling folders it recognises, and
 * `planAuditLogPruning` is pure — it returns what would be deleted and never touches
 * the database.
 */
import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const STAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}$/;

/** Deletes every timestamped backup folder except the newest `keep`. Returns the removed names. */
export function pruneOldBackups(outDir, keep) {
  if (!Number.isFinite(keep) || keep < 1) return [];
  let names = [];
  try {
    names = readdirSync(outDir).filter((name) => STAMP_PATTERN.test(name)).sort();
  } catch {
    return [];
  }
  const excess = names.slice(0, Math.max(0, names.length - keep));
  for (const name of excess) {
    rmSync(join(outDir, name), { recursive: true, force: true });
  }
  return excess;
}

/**
 * Audit logs to delete: everything older than `cutoffIso`, plus anything past the newest
 * `keep` entries of its store. Logs must arrive newest-first.
 */
export function planAuditLogPruning(logs, { cutoffIso, keep }) {
  const seenPerStore = new Map();
  const targets = [];
  let expired = 0;
  let overLimit = 0;

  for (const log of logs) {
    const storeId = log.storeId || "(unknown store)";
    const seen = (seenPerStore.get(storeId) || 0) + 1;
    seenPerStore.set(storeId, seen);

    if (log.createdAtIso < cutoffIso) {
      targets.push(log.name);
      expired += 1;
    } else if (seen > keep) {
      targets.push(log.name);
      overLimit += 1;
    }
  }

  return { targets, expired, overLimit, stores: seenPerStore.size };
}
