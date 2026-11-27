#!/usr/bin/env bun
/**
 * Post-deploy smoke test for the published Firestore rules.
 *
 * Reads the real project with no credentials: every collection the app uses must answer
 * 403/401. A 200 would mean the deployed rules no longer deny anonymous callers, which
 * is the regression we care about most after a `firebase deploy --only firestore:rules`.
 *
 * Usage:
 *   bun scripts/verify-rules-live.mjs [--project <id>] [--database <db>]
 *
 * Runs against the emulator too (then the expectation flips to "no rule check"), so CI
 * can exercise the script itself.
 */
import { cliFlag, databaseRoot, firestoreBase, resolveTarget } from "./lib/firebase-rest.mjs";

const { project, database } = resolveTarget();
if (!project) {
  console.error("No project id. Pass --project <id> or set a default in .firebaserc.");
  process.exit(2);
}

const dbRoot = databaseRoot(project, database);
const base = firestoreBase();
const onEmulator = /^http:\/\//.test(base);

const targets = [
  { label: "workspaces", collectionId: "workspaces" },
  { label: "stores", collectionId: "stores" },
  { label: "stores/*/orders", collectionId: "orders", allDescendants: true },
  { label: "issued_licenses", collectionId: "issued_licenses" },
  { label: "device_activations", collectionId: "device_activations" },
];

let failures = 0;
for (const target of targets) {
  const res = await fetch(`${base}/${dbRoot}:runQuery`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      structuredQuery: {
        from: [
          {
            collectionId: target.collectionId,
            ...(target.allDescendants ? { allDescendants: true } : {}),
          },
        ],
        limit: 1,
      },
    }),
  });

  const denied = res.status === 403 || res.status === 401;
  const ok = onEmulator ? res.ok || denied : denied;
  if (!ok) failures += 1;
  console.log(
    `  ${ok ? "ok  " : "FAIL"} ${target.label}: HTTP ${res.status}${
      onEmulator ? " (emulator: rule checks are informational)" : " (expected 403)"
    }`
  );
}

console.log(`\nrules smoke: ${targets.length - failures}/${targets.length} denied as expected`);
if (failures > 0) {
  console.error("The deployed rules let an anonymous caller in — redeploy firestore.rules.");
  process.exit(1);
}
