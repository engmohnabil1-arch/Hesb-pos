/**
 * Guardrails for the maintenance jobs.
 *
 * These cover the parts that destroy data (backup retention, audit-log pruning) and the
 * coupling that silently breaks the app in production: every bounded feed query needs a
 * composite index, and nothing else checks that they still match.
 *
 * Run with: bun tests/maintenance.mjs
 */
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { planAuditLogPruning, pruneOldBackups } from "../scripts/lib/retention.mjs";

let passed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ok   ${name}`);
  } catch (err) {
    failures.push(`${name}\n       ${err instanceof Error ? err.message : String(err)}`);
    console.log(`  FAIL ${name}`);
  }
}

const tempDir = () => mkdtempSync(join(tmpdir(), "hesba-maintenance-"));

// ---------------------------------------------------------------------------
// backup retention
// ---------------------------------------------------------------------------

test("retention keeps the newest N snapshots and removes the rest", () => {
  const dir = tempDir();
  try {
    for (const stamp of ["2026-01-01T00-00-00", "2026-02-01T00-00-00", "2026-03-01T00-00-00"]) {
      mkdirSync(join(dir, stamp));
    }
    const removed = pruneOldBackups(dir, 2);
    assert.deepEqual(removed, ["2026-01-01T00-00-00"]);
    assert.deepEqual(readdirSync(dir).sort(), ["2026-02-01T00-00-00", "2026-03-01T00-00-00"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("retention never deletes when the limit is zero or invalid", () => {
  const dir = tempDir();
  try {
    mkdirSync(join(dir, "2026-01-01T00-00-00"));
    assert.deepEqual(pruneOldBackups(dir, 0), []);
    assert.deepEqual(pruneOldBackups(dir, Number.NaN), []);
    assert.deepEqual(readdirSync(dir), ["2026-01-01T00-00-00"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("retention ignores files that are not snapshots", () => {
  const dir = tempDir();
  try {
    mkdirSync(join(dir, "2026-01-01T00-00-00"));
    writeFileSync(join(dir, "scheduled-backup.log"), "log");
    writeFileSync(join(dir, "2026-01-02T00-00-00.bak"), "not a snapshot folder");
    pruneOldBackups(dir, 1);
    assert.deepEqual(readdirSync(dir).sort(), ["2026-01-01T00-00-00", "2026-01-02T00-00-00.bak", "scheduled-backup.log"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// audit-log pruning plan
// ---------------------------------------------------------------------------

const log = (name, storeId, createdAtIso) => ({ name, storeId, createdAtIso });

test("pruning drops logs older than the cutoff and keeps the newest per store", () => {
  const cutoffIso = "2025-11-27T00:00:00.000Z";
  const logs = [
    log("s1/newest", "s1", "2026-11-26T00:00:00.000Z"),
    log("s1/old-but-recent", "s1", "2026-11-20T00:00:00.000Z"),
    log("s1/past-window", "s1", "2025-01-01T00:00:00.000Z"),
    log("s2/only", "s2", "2026-11-25T00:00:00.000Z"),
    log("s2/past-window", "s2", "2025-10-01T00:00:00.000Z"),
  ];

  const plan = planAuditLogPruning(logs, { cutoffIso, keep: 5 });
  assert.deepEqual(plan.targets, ["s1/past-window", "s2/past-window"]);
  assert.equal(plan.expired, 2);
  assert.equal(plan.overLimit, 0);
  assert.equal(plan.stores, 2);
});

test("the per-store count limit applies after the age rule", () => {
  const cutoffIso = "2025-11-27T00:00:00.000Z";
  const logs = [
    log("s1/a", "s1", "2026-11-26T00:00:00.000Z"),
    log("s1/b", "s1", "2026-11-25T00:00:00.000Z"),
    log("s1/c", "s1", "2026-11-24T00:00:00.000Z"),
    log("s2/a", "s2", "2026-11-26T00:00:00.000Z"),
  ];

  const plan = planAuditLogPruning(logs, { cutoffIso, keep: 2 });
  assert.deepEqual(plan.targets, ["s1/c"]);
  assert.equal(plan.overLimit, 1);
});

test("nothing is pruned when every log is recent and under the limit", () => {
  const plan = planAuditLogPruning([log("s1/a", "s1", "2026-11-26T00:00:00.000Z")], {
    cutoffIso: "2025-11-27T00:00:00.000Z",
    keep: 3,
  });
  assert.deepEqual(plan.targets, []);
});

// ---------------------------------------------------------------------------
// feed queries ↔ composite indexes
// ---------------------------------------------------------------------------

const indexesConfig = JSON.parse(readFileSync(new URL("../firestore.indexes.json", import.meta.url), "utf8"));
const firebaseConfig = JSON.parse(readFileSync(new URL("../firebase.json", import.meta.url), "utf8"));
const syncSource = readFileSync(new URL("../src/utils/firebaseSync.ts", import.meta.url), "utf8");

const feedNames = [...syncSource.matchAll(/storeFeedQuery\(storeId, [a-zA-Z0-9_]+, '([a-zA-Z]+)'\)/g)].map((m) => m[1]);
const collectionsBlock = syncSource.match(/const FEED_COLLECTIONS[^{]*{([\s\S]*?)};/);
const feedToCollection = new Map(
  [...(collectionsBlock ? collectionsBlock[1] : "").matchAll(/([a-zA-Z]+):\s*'([a-z_]+)'/g)].map((m) => [
    m[1],
    m[2],
  ])
);
const indexedCollections = new Map(
  (indexesConfig.indexes || []).map((index) => [
    index.collectionGroup,
    (index.fields || []).map((field) => `${field.fieldPath}:${field.order}`),
  ])
);

test("firebase.json deploys the index file", () => {
  assert.equal(firebaseConfig.firestore?.indexes, "firestore.indexes.json");
});

test("every feed maps to the collection it queries", () => {
  assert.equal(feedNames.length, 6, `expected 6 bounded feeds, found ${feedNames.length}`);
  assert.equal(feedToCollection.size, 6, "FEED_COLLECTIONS must cover every feed");
  for (const name of feedNames) {
    assert.ok(feedToCollection.has(name), `no collection mapped for the ${name} feed`);
  }
});

test("every bounded feed query has a matching composite index", () => {
  for (const name of feedNames) {
    const collection = feedToCollection.get(name);
    const fields = indexedCollections.get(collection);
    assert.ok(fields, `no index for ${collection} (${name})`);
    assert.deepEqual(fields, ["ownerId:ASCENDING", "createdAt:DESCENDING"], `${collection} index fields`);
  }
});

test("indexes only cover collections the app actually queries", () => {
  const queried = new Set(feedToCollection.values());
  for (const collectionGroup of indexedCollections.keys()) {
    assert.ok(queried.has(collectionGroup), `stale index for ${collectionGroup}`);
  }
});

// ---------------------------------------------------------------------------

console.log(`\nmaintenance scripts: ${passed}/${passed + failures.length} passed`);
if (failures.length > 0) {
  console.error(`\n${failures.length} failing:\n${failures.map((f) => `  - ${f}`).join("\n\n")}`);
  process.exit(1);
}
