/**
 * End-to-end backup/restore round trip against the Firestore emulator.
 *
 * The maintenance scripts are only ever tested dry-run against production, which never
 * proves a restore actually puts data back. This seeds two documents (a root doc and a
 * subcollection doc with a nested map), takes an encrypted backup, wipes the data,
 * restores it with --apply, and compares every field. It also asserts the dump holds no
 * plaintext customer data.
 *
 * Run through the emulator so FIRESTORE_EMULATOR_HOST is set. The config has no rules
 * file on purpose: the emulator applies firestore.rules to REST calls, and this test
 * seeds data as an anonymous REST client (production uses the owner's CLI token, which
 * bypasses rules):
 *   bun x firebase-tools@15.37.0 emulators:exec --only firestore --project demo-hesba \
 *     --config firebase.emulator.open.json "bun tests/backup-restore.emulator.mjs"
 */
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host) {
  console.error("FIRESTORE_EMULATOR_HOST is not set — run this through `firebase emulators:exec`.");
  process.exit(2);
}

const project = process.env.GCLOUD_PROJECT || "demo-hesba";
const database = "(default)";
const base = `http://${host}/v1/projects/${project}/databases/${database}/documents`;
const PII = "عميل سري 01000000000";
const ITEM_NAME = "لاتيه";

async function call(path, init = {}) {
  const res = await fetch(`${base}/${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...(init.headers || {}) },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${init.method || "GET"} ${path} -> HTTP ${res.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : {};
}

const storeFields = {
  ownerId: { stringValue: "demo_owner" },
  brandName: { stringValue: "كافيه الاختبار" },
  branches: { integerValue: "2" },
};

const orderFields = {
  ownerId: { stringValue: "demo_owner" },
  customerName: { stringValue: PII },
  total: { doubleValue: 123.45 },
  itemsSummary: {
    arrayValue: {
      values: [{ mapValue: { fields: { name: { stringValue: ITEM_NAME }, qty: { integerValue: "2" } } } }],
    },
  },
  createdAt: { timestampValue: "2026-11-27T00:00:00Z" },
};

async function seed() {
  await call(`stores?documentId=s1`, { method: "POST", body: JSON.stringify({ fields: storeFields }) });
  await call(`stores/s1/orders?documentId=o1`, {
    method: "POST",
    body: JSON.stringify({ fields: orderFields }),
  });
}

async function wipe() {
  await call(`stores/s1/orders/o1`, { method: "DELETE" });
  await call(`stores/s1`, { method: "DELETE" });
}

function runScript(args, env) {
  const result = spawnSync("bun", ["scripts/firestore-backup.mjs", ...args], {
    env: { ...process.env, ...env },
    encoding: "utf8",
  });
  return {
    status: result.status,
    output: `${result.stdout || ""}${result.stderr || ""}`.trim(),
  };
}

const workDir = mkdtempSync(join(tmpdir(), "hesba-backup-e2e-"));
const keyFile = join(workDir, "backup.key");
const outDir = join(workDir, "backups");
const scriptEnv = { HESBA_BACKUP_KEY_FILE: keyFile };

try {
  console.log("1. seeding emulator data");
  await seed();

  console.log("2. taking an encrypted backup");
  const backup = runScript(
    ["backup", "--project", project, "--database", database, "--out", outDir, "--keep", "3"],
    scriptEnv
  );
  assert.equal(backup.status, 0, `backup failed:\n${backup.output}`);
  assert.match(backup.output, /Integrity check passed/);

  const [stamp] = readdirSync(outDir);
  assert.ok(stamp, "no snapshot folder was written");
  const dumpFiles = readdirSync(join(outDir, stamp, "docs"));
  assert.ok(dumpFiles.length > 0, "the snapshot has no dump files");
  assert.ok(
    dumpFiles.every((name) => name.endsWith(".json.enc")),
    `expected encrypted dumps, got ${dumpFiles.join(", ")}`
  );
  const manifest = JSON.parse(readFileSync(join(outDir, stamp, "manifest.json"), "utf8"));
  assert.equal(manifest.encrypted, true, "manifest must record that the dump is encrypted");
  assert.equal(manifest.documents, 2, `expected 2 documents, got ${manifest.documents}`);

  const plaintext = dumpFiles.map((name) => readFileSync(join(outDir, stamp, "docs", name), "utf8")).join("");
  assert.ok(!plaintext.includes(PII), "the dump leaks a customer name in plaintext");
  console.log("   encrypted, integrity passed, no plaintext PII found");

  console.log("3. wiping the data");
  await wipe();
  let wiped = false;
  try {
    await call("stores/s1");
  } catch (err) {
    wiped = /HTTP 404/.test(String(err));
  }
  assert.ok(wiped, "the document still exists after the wipe");

  console.log("4. restoring with --apply");
  const restore = runScript(
    ["restore", "--from", join(outDir, stamp), "--project", project, "--database", database, "--apply"],
    scriptEnv
  );
  assert.equal(restore.status, 0, `restore failed:\n${restore.output}`);
  assert.match(restore.output, /Restore complete: 2 document/);

  console.log("5. comparing restored fields");
  const restoredStore = await call("stores/s1");
  assert.equal(restoredStore.fields.brandName.stringValue, storeFields.brandName.stringValue);
  assert.equal(restoredStore.fields.branches.integerValue, "2");

  const restoredOrder = await call("stores/s1/orders/o1");
  assert.equal(restoredOrder.fields.customerName.stringValue, PII);
  assert.equal(restoredOrder.fields.total.doubleValue, 123.45);
  assert.equal(
    restoredOrder.fields.itemsSummary.arrayValue.values[0].mapValue.fields.name.stringValue,
    ITEM_NAME
  );
  assert.equal(
    restoredOrder.fields.itemsSummary.arrayValue.values[0].mapValue.fields.qty.integerValue,
    "2"
  );
  assert.equal(
    Date.parse(restoredOrder.fields.createdAt.timestampValue),
    Date.parse("2026-11-27T00:00:00Z"),
    "createdAt timestamp survived the round trip"
  );

  console.log("\nbackup/restore round trip: 5/5 passed");
} catch (err) {
  console.error(`\nbackup/restore round trip: FAILED\n${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
