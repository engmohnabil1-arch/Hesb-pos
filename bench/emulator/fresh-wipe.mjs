// [P2] Deterministic unreachable-server test (fresh client, empty cache):
//   1. seed.mjs has written a 10-product catalog to workspaces/<STORE>.
//   2. This process connects the repo's Firestore instance to a DEAD port
//      (nothing listening => deterministic ECONNREFUSED) and calls the real
//      pushWorkspaceToCloud with a 1-product payload.
//   3. A second, independent Firestore instance on the LIVE emulator port
//      then reads the doc: it must still hold the 10-product catalog
//      (a blind create/replace from a phantom empty read would wipe it).
//
// Regression note: before the fix, an SDK-level network disable could make
// tx.get resolve a phantom "does not exist" from cache, the push would then
// blind-set, and the queued write replaced the server doc on reconnect
// (observed as a 10 -> 1 product wipe on the emulator).
import { STORE, EMU, makeProducts, makeOrders, pushParams } from './shims.mjs';
import { connectFirestoreEmulator, doc, getDoc, terminate, initializeFirestore } from 'firebase/firestore';
import { initializeApp } from 'firebase/app';
import { readFileSync } from 'node:fs';

const DEAD_PORT = 61999;
const { pushWorkspaceToCloud, db } = await import(process.env.TREE_MOD ?? '../../src/utils/firebaseSync.ts');
connectFirestoreEmulator(db, EMU.host, DEAD_PORT); // unreachable on purpose

let pushError = null;
try {
  await pushWorkspaceToCloud(pushParams('fresh-uid', 'b2', 'admin', makeProducts(1, 'fresh'), makeOrders(1, 'fresh')));
} catch (e) {
  pushError = String(e).slice(0, 200);
}

// Independent verifier on the LIVE emulator port (its own app instance).
const cfg = JSON.parse(readFileSync(new URL('../../firebase-applet-config.json', import.meta.url), 'utf8'));
const verifyApp = initializeApp(cfg, 'verify-app');
const verifyDb = initializeFirestore(
  verifyApp,
  { ignoreUndefinedProperties: true, experimentalAutoDetectLongPolling: true },
  cfg.firestoreDatabaseId
);
connectFirestoreEmulator(verifyDb, EMU.host, EMU.port);

const after = await getDoc(doc(verifyDb, 'workspaces', STORE));
const afterProducts = after.exists() ? after.data()?.syncPayload?.products?.length ?? -1 : -1;
const beforeProducts = 10; // set by seed.mjs

const out = {
  phase: 'unreachable-server push (fresh client, empty cache, dead port)',
  beforeProducts,
  pushError,
  afterProducts,
  catalogWiped: beforeProducts === 10 && afterProducts === 1,
  verdict:
    afterProducts === 10
      ? 'SAFE: unreachable push did not touch the server catalog'
      : afterProducts === 1
        ? 'WIPE CONFIRMED: unreachable push replaced the 10-product catalog with 1'
        : `UNEXPECTED: after=${afterProducts}`,
};
console.log(JSON.stringify(out, null, 2));
await terminate(db);
await terminate(verifyDb);
process.exit(afterProducts === 10 ? 0 : 1);
