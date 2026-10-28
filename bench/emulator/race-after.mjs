// [P2] RACE TEST — two concurrent pushes to the same workspace doc:
//   A = admin pushes master catalog (10 products) for branch b1
//   B = cashier pushes from branch b2 at the same moment
// With runTransaction the read+merge+write is atomic => A's catalog must survive.
//
// This REPRODUCED a lost update (catalog 10 -> 1) against the pre-fix code
// (getDoc -> setDoc without a transaction); with the fix the catalog survives.
// The launch order alternates per attempt (the ordering that triggered the race).
import { STORE, EMU, makeProducts, makeOrders, pushParams } from './shims.mjs';
import { connectFirestoreEmulator, doc, getDoc, deleteDoc, terminate } from 'firebase/firestore';

const { pushWorkspaceToCloud, db } = await import('../../src/utils/firebaseSync.ts');
connectFirestoreEmulator(db, EMU.host, EMU.port);

const docRef = doc(db, 'workspaces', STORE);

const pushA = (errors) =>
  pushWorkspaceToCloud(pushParams('branch-a-uid', 'b1', 'admin', makeProducts(10, 'admin'), makeOrders(10, 'a')))
    .catch((e) => errors.push('A:' + String(e).slice(0, 200)));
const pushB = (errors) =>
  pushWorkspaceToCloud(pushParams('branch-b-uid', 'b2', 'cashier', makeProducts(1, 'local'), makeOrders(5, 'b')))
    .catch((e) => errors.push('B:' + String(e).slice(0, 200)));

const results = [];
let reproduced = null;

for (let attempt = 1; attempt <= 10; attempt++) {
  await deleteDoc(docRef).catch(() => {});
  const errors = [];
  if (attempt % 2 === 1) {
    await Promise.all([pushA(errors), pushB(errors)]);
  } else {
    await Promise.all([pushB(errors), pushA(errors)]);
  }

  const snap = await getDoc(docRef);
  const d = snap.exists() ? snap.data() : null;
  const state = {
    attempt,
    exists: snap.exists(),
    productsInCatalog: d?.syncPayload?.products?.length ?? -1,
    ownerId: d?.ownerId ?? null,
    branchId: d?.branchId ?? null,
    ordersCount: d?.ordersCount ?? -1,
    totalRevenue: d?.totalRevenue ?? -1,
    errors,
  };
  results.push(state);
  // The lost update: admin pushed 10 products, a stale read would leave only 1.
  if (state.productsInCatalog === 1) {
    reproduced = state;
    break;
  }
  if (state.productsInCatalog === 10) break; // first attempt survived => pass
}

const out = {
  tree: 'AFTER (runTransaction + empty-baseline guard)',
  storeCode: STORE,
  lostUpdateDetected: reproduced !== null,
  attemptsRun: results.length,
  results,
  verdict: reproduced
    ? 'FAIL: admin catalog was overwritten by the concurrent cashier push'
    : 'PASS: catalog survived concurrent push (atomic read-merge-write)',
};
console.log(JSON.stringify(out, null, 2));
await terminate(db);
process.exit(reproduced ? 1 : 0);
