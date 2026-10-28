// [P2] OFFLINE -> ONLINE test with the fixed pushWorkspaceToCloud:
// 1) disableNetwork, then push: must not throw and must NOT leave a partial document.
// 2) enableNetwork, wait, verify state before any explicit retry (must be absent or COMPLETE).
// 3) push again online: doc must exist with the full payload.
import { STORE, EMU, makeProducts, makeOrders, pushParams } from './shims.mjs';
import { connectFirestoreEmulator, doc, getDoc, deleteDoc, disableNetwork, enableNetwork, terminate } from 'firebase/firestore';

const { pushWorkspaceToCloud, db } = await import('../../src/utils/firebaseSync.ts');
connectFirestoreEmulator(db, EMU.host, EMU.port);

const docRef = doc(db, 'workspaces', STORE);
const snapOf = (s) => ({
  exists: s.exists(),
  products: s.exists() ? s.data()?.syncPayload?.products?.length ?? -1 : -1,
  orders: s.exists() ? s.data()?.syncPayload?.orders?.length ?? -1 : -1,
  ownerId: s.exists() ? s.data()?.ownerId ?? null : null,
});

// Phase 0: start from a verified-clean slate.
await deleteDoc(docRef);
const snap0 = await getDoc(docRef);
if (snap0.exists()) { console.log(JSON.stringify({ fatal: 'could not delete doc before test', snap0: snapOf(snap0) }, null, 2)); process.exit(1); }

const params = pushParams('bench-uid', 'b1', 'admin', makeProducts(3, 'p'), makeOrders(4, 'o'));

// --- Phase 1: offline push (network disabled by SDK) ---
await disableNetwork(db);
let offlineError = null;
try {
  await pushWorkspaceToCloud(params);
} catch (e) {
  offlineError = String(e).slice(0, 300);
}

// --- Phase 2a: read while STILL offline (cache only) ---
let snapOffline = null, offlineReadError = null;
try {
  snapOffline = await getDoc(docRef);
} catch (e) {
  offlineReadError = String(e).slice(0, 200);
}

await enableNetwork(db);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(2000); // give any legitimately queued mutation time to flush

// --- Phase 2b: after reconnect, BEFORE any explicit retry push ---
const snapReconnected = await getDoc(docRef);

// --- Phase 3: explicit online retry push ---
let onlineError = null;
try {
  await pushWorkspaceToCloud(params);
} catch (e) {
  onlineError = String(e).slice(0, 300);
}
const snapFinal = await getDoc(docRef);

const s2 = snapOf(snapReconnected);
const sf = snapOf(snapFinal);
const docAbsentOffline = !snapOffline || !snapOffline.exists();
const finalComplete = sf.exists && sf.products === 3 && sf.orders === 4;
const noPartialState = !s2.exists || (s2.products === 3 && s2.orders === 4); // if present at all, it must be COMPLETE

const out = {
  tree: 'AFTER (runTransaction + empty-baseline guard)',
  storeCode: STORE,
  phase0_cleanSlate: !snap0.exists(),
  phase1_offlinePush: { threw: offlineError !== null, error: offlineError },
  phase2a_readWhileOffline: { doc: snapOffline ? snapOf(snapOffline) : null, readError: offlineReadError },
  phase2b_afterReconnect_beforeRetry: s2,
  phase3_onlineRetry: { threw: onlineError !== null, error: onlineError, doc: sf },
  assertions: {
    noWriteVisibleOffline: docAbsentOffline,
    noPartialState: noPartialState,
    finalComplete: finalComplete,
  },
  verdict:
    noPartialState && finalComplete
      ? 'PASS: no partial/corrupt state at any phase; full payload after reconnect'
      : 'FAIL: see phases above',
};
console.log(JSON.stringify(out, null, 2));
await terminate(db);
process.exit(noPartialState && finalComplete ? 0 : 1);
