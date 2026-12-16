import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import http from 'node:http';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';
import * as ed from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';
import { registerStoreSyncRoutes } from '../server/storeSyncRoutes.ts';
import { StoreSyncRoomStore } from '../server/storeSyncRoomStore.ts';
import { registerSaasRoutes } from '../server/saasRoutes.ts';
import { registerVaultRoutes } from '../server/vaultRoutes.ts';
import { signLicenseTokenWithOwnerKey } from '../server/licenseSigner.ts';
import { isBootstrapOwnerEmail, isOwnerEmail } from '../server/ownerAllowlist.ts';
import { authorizeBootstrapOwnerUser } from '../server/ownerAuth.ts';
import type { VerifiedOwnerUser } from '../server/ownerAuth.ts';
import type { OwnerPrivateKeyPayload, SigningKeyStatus } from '../server/signingKeyResolver.ts';

ed.hashes.sha512 = sha512;

function expect(cond: boolean, label: string): void {
  assert.ok(cond, label);
}

const tmpRoot = mkdtempSync(path.join(tmpdir(), 'hesba-sec-dfh-'));
const syncDir = path.join(tmpRoot, 'sync');
mkdirSync(syncDir, { recursive: true });

// Generate an isolated Ed25519 signing keypair for this test suite
const privBytes = crypto.randomBytes(32);
const pubBytes = ed.getPublicKey(privBytes);
const privHex = Buffer.from(privBytes).toString('hex');
const pubHex = Buffer.from(pubBytes).toString('hex');

const ownerKeyPayload: OwnerPrivateKeyPayload & { source: 'local_file' } = {
  privateKeyHex: privHex,
  publicKeyHex: pubHex,
  source: 'local_file',
};

const keyStatus: SigningKeyStatus = {
  signingKeyConfigured: true,
  signingKeySource: 'local_file',
  publicKeyHex: pubHex,
  matchesDefaultPublicKey: false,
};

const resolveUser = (req: express.Request): VerifiedOwnerUser | null => {
  const hdr = String(req.headers.authorization || '').trim();
  if (hdr === 'Bearer bootstrap-token') {
    return {
      uid: 'uid-bootstrap',
      email: 'engmohnabil1@gmail.com',
      emailVerified: true,
      ownerRole: 'bootstrap',
    };
  }
  if (hdr === 'Bearer readonly-token') {
    return {
      uid: 'uid-readonly',
      email: 'auditor-extra@example.com',
      emailVerified: true,
      ownerRole: 'readonly',
    };
  }
  return null;
};

const requireVerifiedOwnerMw: express.RequestHandler = (req, res, next) => {
  const user = resolveUser(req);
  if (!user) {
    res.status(401).json({ ok: false, error: 'Unauthorized' });
    return;
  }
  (req as express.Request & { ownerUser?: VerifiedOwnerUser }).ownerUser = user;
  next();
};

const requireBootstrapOwnerMw: express.RequestHandler = (req, res, next) => {
  const user = resolveUser(req);
  if (!user) {
    res.status(401).json({ ok: false, error: 'Unauthorized' });
    return;
  }
  const allowed = authorizeBootstrapOwnerUser(user, res);
  if (!allowed) return;
  (req as express.Request & { ownerUser?: VerifiedOwnerUser }).ownerUser = allowed;
  next();
};

const app = express();
app.use(express.json());

const roomStore = new StoreSyncRoomStore(syncDir);
const sseSubscribers = new Map();

registerStoreSyncRoutes(app, {
  readSyncRoom: (c, s) => roomStore.readSyncRoom(c, s),
  writeSyncRoomAtomic: (r) => roomStore.writeSyncRoomAtomic(r),
  mutateSyncRoom: (c, s, m) => roomStore.mutateSyncRoom(c, s, m),
  formatConnectedDevicesList: (r) => roomStore.formatConnectedDevicesList(r),
  sseRoomSubscribers: sseSubscribers,
  requireVerifiedOwner: requireVerifiedOwnerMw,
  syncDir,
});

registerVaultRoutes(app, {
  rootDir: tmpRoot,
  isProd: false,
  requireVerifiedOwner: requireVerifiedOwnerMw,
  requireBootstrapOwner: requireBootstrapOwnerMw,
  resolveOwnerPrivateKeyPayload: () => ownerKeyPayload,
  getSigningKeyStatus: () => keyStatus,
  persistLocalSigningKeyFile: () => ownerKeyPayload,
  localPrivateKeyPath: path.join(tmpRoot, 'private.key'),
});

registerSaasRoutes(app, {
  resolveOwnerPrivateKeyPayload: () => ownerKeyPayload,
  getSigningKeyStatus: () => keyStatus,
  requireVerifiedOwner: requireVerifiedOwnerMw,
  requireBootstrapOwner: requireBootstrapOwnerMw,
  syncDir,
});

const server = http.createServer(app);
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
const { port } = server.address() as AddressInfo;
const baseUrl = `http://127.0.0.1:${port}`;

try {
  // ---------------------------------------------------------------------------
  // 1) Finding F: Sovereign bootstrap owner vs read-only HESBA_OWNER_EMAILS
  // ---------------------------------------------------------------------------
  expect(isBootstrapOwnerEmail('engmohnabil1@gmail.com'), 'F1: primary owner is bootstrap');
  expect(isOwnerEmail('mohamedgapir19850921@gmail.com'), 'F1b: second bootstrap email is owner');
  expect(!isBootstrapOwnerEmail('extra-viewer@example.com'), 'F1c: extra email is never bootstrap');

  const readonlyOverview = await fetch(`${baseUrl}/api/saas/admin/overview`, {
    headers: { Authorization: 'Bearer readonly-token' },
  });
  expect(readonlyOverview.status === 200, 'F2: readonly extra owner can read SaaS overview');

  const readonlyVaultStatus = await fetch(`${baseUrl}/api/vault/status?autoBuild=0`, {
    headers: { Authorization: 'Bearer readonly-token' },
  });
  expect(readonlyVaultStatus.status === 200, 'F2b: readonly extra owner can read vault status');

  const readonlyIssueLicense = await fetch(`${baseUrl}/api/vault/issue-license`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer readonly-token',
    },
    body: JSON.stringify({ serial: 'HSB-TEST-7701', activityCode: 'RST', days: 365 }),
  });
  const readonlyIssueJson = (await readonlyIssueLicense.json()) as { code?: string };
  expect(
    readonlyIssueLicense.status === 403 && readonlyIssueJson.code === 'OWNER_READONLY_FORBIDDEN',
    'F3: readonly owner blocked from POST /api/vault/issue-license',
  );

  const readonlyRenew = await fetch(`${baseUrl}/api/saas/admin/renew-device`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer readonly-token',
    },
    body: JSON.stringify({ deviceSerial: 'HSB-TEST-7701', planId: 'annual_365' }),
  });
  const readonlyRenewJson = (await readonlyRenew.json()) as { code?: string };
  expect(
    readonlyRenew.status === 403 && readonlyRenewJson.code === 'OWNER_READONLY_FORBIDDEN',
    'F3b: readonly owner blocked from POST /api/saas/admin/renew-device',
  );

  const bootstrapRenew = await fetch(`${baseUrl}/api/saas/admin/renew-device`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer bootstrap-token',
    },
    body: JSON.stringify({
      deviceSerial: 'HSB-TEST-7701',
      planId: 'annual_365',
      activityCode: 'RST',
      customerName: 'عميل تجريبي',
    }),
  });
  const bootstrapRenewJson = (await bootstrapRenew.json()) as {
    ok?: boolean;
    device?: { signedToken?: string };
  };
  expect(
    bootstrapRenew.status === 200 && Boolean(bootstrapRenewJson.device?.signedToken),
    'F4: bootstrap owner succeeds on POST /api/saas/admin/renew-device',
  );

  // ---------------------------------------------------------------------------
  // 2) Finding H: Ed25519 x-hesba-license-key possession proof (no enumeration oracle)
  // ---------------------------------------------------------------------------
  const validToken = String(bootstrapRenewJson.device?.signedToken || '');
  const wrongSerialToken = signLicenseTokenWithOwnerKey(ownerKeyPayload, {
    serial: 'HSB-OTHR-9999',
    activityCode: 'RST',
    days: 365,
  }).token!;

  const anonStatus = await fetch(`${baseUrl}/api/saas/device-status?deviceSerial=HSB-TEST-7701`);
  const anonJson = (await anonStatus.json()) as { found?: boolean; authenticated?: boolean };
  expect(
    anonStatus.status === 200 && anonJson.found === false && anonJson.authenticated === false,
    'H1: anonymous probe receives uniform unauthenticated response (no oracle)',
  );

  const mismatchedProof = await fetch(`${baseUrl}/api/saas/device-status?deviceSerial=HSB-TEST-7701`, {
    headers: { 'x-hesba-license-key': wrongSerialToken },
  });
  const mismatchedJson = (await mismatchedProof.json()) as { found?: boolean; authenticated?: boolean };
  expect(
    mismatchedProof.status === 200 &&
      mismatchedJson.found === false &&
      mismatchedJson.authenticated === false,
    'H2: token signed for a different serial does not authenticate',
  );

  const validProofActive = await fetch(`${baseUrl}/api/saas/device-status?deviceSerial=HSB-TEST-7701`, {
    headers: { 'x-hesba-license-key': validToken },
  });
  const validProofActiveJson = (await validProofActive.json()) as {
    found?: boolean;
    authenticated?: boolean;
    status?: string;
    revoked?: boolean;
    signedToken?: string | null;
  };
  expect(
    validProofActive.status === 200 &&
      validProofActiveJson.found === true &&
      validProofActiveJson.authenticated === true &&
      validProofActiveJson.revoked === false &&
      Boolean(validProofActiveJson.signedToken),
    'H3: valid Ed25519 x-hesba-license-key authenticates active SaaS status without claimToken',
  );

  // ---------------------------------------------------------------------------
  // 3) Finding D: Store-sync rejects suspended/revoked SaaS devices server-side
  // ---------------------------------------------------------------------------
  const pairActiveResp = await fetch(`${baseUrl}/api/store-sync/pair`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      storeCode: 'REVOKETEST',
      syncPin: '9876',
      action: 'create',
      sectorKey: 'restaurant_cafe',
      deviceId: 'pos-serial-1',
      deviceSerial: 'HSB-TEST-7701',
      deviceRole: 'full',
    }),
  });
  const pairActiveJson = (await pairActiveResp.json()) as { ok?: boolean; sessionToken?: string };
  expect(
    pairActiveResp.status === 200 && Boolean(pairActiveJson.sessionToken),
    'D1: active serial HSB-TEST-7701 pairs successfully',
  );
  const storeToken = String(pairActiveJson.sessionToken || '');

  const pushActiveResp = await fetch(`${baseUrl}/api/store-sync/push`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${storeToken}`,
    },
    body: JSON.stringify({
      storeCode: 'REVOKETEST',
      sectorKey: 'restaurant_cafe',
      deviceId: 'pos-serial-1',
      data: { orders: [] },
    }),
  });
  expect(pushActiveResp.status === 200, 'D1b: active device can push');

  // Suspend device HSB-TEST-7701 via bootstrap owner
  const suspendResp = await fetch(`${baseUrl}/api/saas/admin/device-status`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer bootstrap-token',
    },
    body: JSON.stringify({ deviceSerial: 'HSB-TEST-7701', action: 'suspend' }),
  });
  expect(suspendResp.status === 200, 'D2: bootstrap owner suspends HSB-TEST-7701');

  // H check while suspended: x-hesba-license-key still informs the genuine device of revocation
  const validProofSuspended = await fetch(
    `${baseUrl}/api/saas/device-status?deviceSerial=HSB-TEST-7701`,
    { headers: { 'x-hesba-license-key': validToken } },
  );
  const validProofSuspendedJson = (await validProofSuspended.json()) as {
    found?: boolean;
    authenticated?: boolean;
    revoked?: boolean;
    status?: string;
    signedToken?: string | null;
  };
  expect(
    validProofSuspendedJson.found === true &&
      validProofSuspendedJson.authenticated === true &&
      validProofSuspendedJson.revoked === true &&
      validProofSuspendedJson.signedToken === null,
    'H4: valid offline key receives revoked=true and signedToken=null when suspended',
  );

  // Push WITHOUT passing deviceSerial must still be blocked via bound sessionTokenSerials
  const pushSuspendedResp = await fetch(`${baseUrl}/api/store-sync/push`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${storeToken}`,
    },
    body: JSON.stringify({
      storeCode: 'REVOKETEST',
      sectorKey: 'restaurant_cafe',
      deviceId: 'pos-serial-1',
      data: { orders: [{ id: 'ord-blocked', total: 10, updatedAt: new Date().toISOString() }] },
    }),
  });
  const pushSuspendedJson = (await pushSuspendedResp.json()) as { code?: string };
  expect(
    pushSuspendedResp.status === 403 && pushSuspendedJson.code === 'DEVICE_LICENSE_REVOKED',
    'D3: suspended device blocked on /push even when omitting deviceSerial',
  );

  const stateSuspendedResp = await fetch(
    `${baseUrl}/api/store-sync/state?storeCode=REVOKETEST&sectorKey=restaurant_cafe`,
    { headers: { Authorization: `Bearer ${storeToken}` } },
  );
  const stateSuspendedJson = (await stateSuspendedResp.json()) as { code?: string };
  expect(
    stateSuspendedResp.status === 403 && stateSuspendedJson.code === 'DEVICE_LICENSE_REVOKED',
    'D4: suspended device blocked on /state',
  );

  const sseSuspendedResp = await fetch(`${baseUrl}/api/store-sync/sse-ticket`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-hesba-sync-token': storeToken,
    },
    body: JSON.stringify({
      storeCode: 'REVOKETEST',
      sectorKey: 'restaurant_cafe',
      deviceId: 'pos-serial-1',
    }),
  });
  expect(sseSuspendedResp.status === 403, 'D5: suspended device blocked on /sse-ticket');

  const pairSuspendedResp = await fetch(`${baseUrl}/api/store-sync/pair`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      storeCode: 'REVOKETEST',
      syncPin: '9876',
      sectorKey: 'restaurant_cafe',
      deviceId: 'pos-serial-1',
      deviceSerial: 'HSB-TEST-7701',
      sessionToken: storeToken,
    }),
  });
  expect(pairSuspendedResp.status === 403, 'D6: suspended device blocked on /pair');

  // Reactivate -> /push works again
  const reactivateResp = await fetch(`${baseUrl}/api/saas/admin/device-status`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer bootstrap-token',
    },
    body: JSON.stringify({ deviceSerial: 'HSB-TEST-7701', action: 'reactivate' }),
  });
  expect(reactivateResp.status === 200, 'D7: reactivate succeeds');

  const pushReactivatedResp = await fetch(`${baseUrl}/api/store-sync/push`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${storeToken}`,
    },
    body: JSON.stringify({
      storeCode: 'REVOKETEST',
      sectorKey: 'restaurant_cafe',
      deviceId: 'pos-serial-1',
      data: {},
    }),
  });
  expect(pushReactivatedResp.status === 200, 'D8: reactivated device resumes /push');

  // ---------------------------------------------------------------------------
  // 4) Source regression guards for client offline-license preservation & sync headers
  // ---------------------------------------------------------------------------
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const appSource = readFileSync(path.join(repoRoot, 'src/App.tsx'), 'utf8');
  const licSource = readFileSync(path.join(repoRoot, 'src/utils/licenseManager.ts'), 'utf8');
  const fbSource = readFileSync(path.join(repoRoot, 'src/utils/firebaseSync.ts'), 'utf8');
  const wsSource = readFileSync(path.join(repoRoot, 'src/utils/webStoreSync.ts'), 'utf8');

  expect(
    fbSource.includes('isPermissionDeniedError') && fbSource.includes('permissionDenied: true'),
    'H5: firebaseSync distinguishes Firestore PERMISSION_DENIED from missing doc',
  );
  expect(
    licSource.includes("portalHeaders['x-hesba-license-key']") &&
      licSource.includes('cloudRes.permissionDenied'),
    'H6: licenseManager attaches x-hesba-license-key and treats permissionDenied as offline',
  );
  expect(
    !/status\s*===\s*'not_found'[\s\S]{0,600}clearActivatedCustomerLicense/.test(appSource),
    'H7: App.tsx never wipes valid offline .hesbalic activations on not_found',
  );
  expect(
    wsSource.includes("'x-hesba-device-serial'") && wsSource.includes('getOrCreateDeviceSerial'),
    'D9: webStoreSync attaches x-hesba-device-serial to store-sync requests',
  );

  console.log('security-d-f-h: 19/19 passed');
} finally {
  server.close();
  rmSync(tmpRoot, { recursive: true, force: true });
}
