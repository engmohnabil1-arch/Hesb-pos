// Phase 1: seed the workspace doc with a 10-product admin catalog while online.
// fresh-wipe.mjs then verifies an unreachable-server push cannot wipe it.
import { STORE, EMU, makeProducts, makeOrders, pushParams } from './shims.mjs';
import { connectFirestoreEmulator, doc, getDoc, terminate } from 'firebase/firestore';

const { pushWorkspaceToCloud, db } = await import('../../src/utils/firebaseSync.ts');
connectFirestoreEmulator(db, EMU.host, EMU.port);

const params = pushParams('owner-uid', 'b1', 'admin', makeProducts(10, 'admin'), makeOrders(10, 'seed'));
await pushWorkspaceToCloud(params);

const snap = await getDoc(doc(db, 'workspaces', STORE));
console.log(JSON.stringify({
  phase: 'seed',
  docExists: snap.exists(),
  productsInCatalog: snap.exists() ? snap.data()?.syncPayload?.products?.length ?? -1 : -1,
}, null, 2));
await terminate(db);
process.exit(snap.exists() && snap.data()?.syncPayload?.products?.length === 10 ? 0 : 1);
