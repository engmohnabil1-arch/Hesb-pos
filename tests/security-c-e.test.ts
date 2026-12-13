import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { registerStoreSyncRoutes } from '../server/storeSyncRoutes.ts';
import { StoreSyncRoomStore } from '../server/storeSyncRoomStore.ts';
import { sha256Hex, sanitizeRoomCode, sanitizeSectorKey, verifySessionToken } from '../server/storeSyncRooms.ts';
import { SigningKeyResolver } from '../server/signingKeyResolver.ts';
import { registerFrontendServing } from '../server/frontendServing.ts';
import { createRequireDeviceOrOwner } from '../server/corsAndDeviceGate.ts';

function expect(cond: boolean, label: string): void {
  assert.ok(cond, label);
}

const tmpRoot = mkdtempSync(path.join(tmpdir(), 'hesba-sec-ce-'));
const syncDir = path.join(tmpRoot, 'sync');
const distDir = path.join(tmpRoot, 'dist');
mkdirSync(distDir, { recursive: true });
writeFileSync(
  path.join(distDir, 'index.html'),
  '<!doctype html><html><head><title>Hesba Test</title></head><body>ok</body></html>',
  'utf8',
);

const HARDWARE_TOKEN = 'hw_local_secret_0123456789abcdef0123456789abcdef';
const BRIDGE_SECRET = 'bridge_env_secret_0123456789abcdef0123456789abcdef';

const app = express();
app.use(express.json());

const roomStore = new StoreSyncRoomStore(syncDir);
const sseSubscribers = new Map();
const noopMiddleware: express.RequestHandler = (_req, _res, next) => next();

registerStoreSyncRoutes(app, {
  readSyncRoom: (c, s) => roomStore.readSyncRoom(c, s),
  writeSyncRoomAtomic: (r) => roomStore.writeSyncRoomAtomic(r),
  mutateSyncRoom: (c, s, m) => roomStore.mutateSyncRoom(c, s, m),
  formatConnectedDevicesList: (r) => roomStore.formatConnectedDevicesList(r),
  sseRoomSubscribers: sseSubscribers,
  requireVerifiedOwner: noopMiddleware,
  syncDir,
});

const hasVerifiedStoreSessionForCloudApi = (req: express.Request): boolean => {
  const syncToken = String(req.get('x-hesba-sync-token') || '').trim();
  const storeCode = sanitizeRoomCode(req.get('x-hesba-store-code') || req.body?.storeCode || '');
  const sectorKey = sanitizeSectorKey(req.get('x-hesba-sector-key') || req.body?.sectorKey || '');
  if (!syncToken || !storeCode) return false;
  const room = roomStore.readSyncRoom(storeCode, sectorKey);
  if (!room || !verifySessionToken(syncToken, room.sessionTokenHashes || [])) return false;
  const role = room.sessionTokenRoles?.[sha256Hex(syncToken)] || 'pos';
  return role !== 'kds';
};

const cloudGate = createRequireDeviceOrOwner(
  async (authHeader) => authHeader === 'Bearer valid-owner-id-token',
  [BRIDGE_SECRET],
  hasVerifiedStoreSessionForCloudApi,
);

app.post('/api/einvoice/zatca/submit', cloudGate, (_req, res) => {
  res.json({ ok: true, reached: 'einvoice' });
});
app.post('/api/menu/parse-images', cloudGate, (_req, res) => {
  res.json({ ok: true, reached: 'menu' });
});

const signingKeyResolver = new SigningKeyResolver(tmpRoot, HARDWARE_TOKEN);
registerFrontendServing(app, {
  rootDir: tmpRoot,
  isProd: true,
  injectPublicKeyIntoHtml: (html, opts) => signingKeyResolver.injectPublicKeyIntoHtml(html, opts),
});

const server = http.createServer(app);
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
const { port } = server.address() as AddressInfo;
const baseUrl = `http://127.0.0.1:${port}`;

try {
  // ---------------------------------------------------------------------------
  // 1) Finding C: /pair role escalation blocked when re-pairing via sessionToken
  // ---------------------------------------------------------------------------
  const createKdsResp = await fetch(`${baseUrl}/api/store-sync/pair`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      storeCode: 'SECSTORE',
      syncPin: '4321',
      action: 'create',
      sectorKey: 'restaurant_cafe',
      deviceId: 'kds-1',
      deviceName: 'Kitchen Screen',
      deviceRole: 'kds',
    }),
  });
  const createKdsJson = (await createKdsResp.json()) as { ok: boolean; sessionToken?: string };
  expect(createKdsResp.status === 200 && Boolean(createKdsJson.sessionToken), 'C1: kds room creation succeeds');
  const kdsToken = String(createKdsJson.sessionToken || '');

  // Seed sensitive data as room state first so we can verify non-replaceKeys writes cannot overwrite it
  const initialRoom = roomStore.readSyncRoom('SECSTORE', 'restaurant_cafe');
  expect(Boolean(initialRoom), 'C1b: room persisted on disk');
  if (initialRoom) {
    initialRoom.data = {
      employees: [{ id: 'emp-1', name: 'أحمد' }],
      receiptSettings: { cafeName: 'الأصلية' },
    };
    roomStore.writeSyncRoomAtomic(initialRoom);
  }

  // Attempt to escalate KDS -> full during /pair using old kds sessionToken
  const escResp = await fetch(`${baseUrl}/api/store-sync/pair`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      storeCode: 'SECSTORE',
      syncPin: '4321',
      action: 'auto',
      sectorKey: 'restaurant_cafe',
      deviceId: 'kds-1',
      deviceName: 'Escalation Attempt',
      deviceRole: 'full',
      sessionToken: kdsToken,
    }),
  });
  const escJson = (await escResp.json()) as { ok: boolean; code?: string };
  expect(
    escResp.status === 403 && escJson.code === 'DEVICE_ROLE_ESCALATION_FORBIDDEN',
    'C2: /pair blocks kds -> full escalation without owner token',
  );

  // Re-pairing with omitted deviceRole keeps bound ceiling role ('kds')
  const refreshResp = await fetch(`${baseUrl}/api/store-sync/pair`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      storeCode: 'SECSTORE',
      syncPin: '4321',
      sectorKey: 'restaurant_cafe',
      deviceId: 'kds-1',
      sessionToken: kdsToken,
    }),
  });
  const refreshJson = (await refreshResp.json()) as { ok: boolean; sessionToken?: string };
  expect(refreshResp.status === 200 && Boolean(refreshJson.sessionToken), 'C3: kds re-pair with omitted role succeeds');
  const refreshedKdsToken = String(refreshJson.sessionToken || '');
  const roomAfterRefresh = roomStore.readSyncRoom('SECSTORE', 'restaurant_cafe');
  expect(
    roomAfterRefresh?.sessionTokenRoles?.[sha256Hex(refreshedKdsToken)] === 'kds',
    'C3b: refreshed token keeps kds role ceiling',
  );

  // Stealth non-replaceKeys push from kds must preserve kdsTickets while ignoring employees & receiptSettings
  const stealthKdsPush = await fetch(`${baseUrl}/api/store-sync/push`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-hesba-sync-token': refreshedKdsToken,
    },
    body: JSON.stringify({
      storeCode: 'SECSTORE',
      sectorKey: 'restaurant_cafe',
      deviceId: 'kds-1',
      deviceRole: 'full',
      data: {
        kdsTickets: [{ id: 'tk-1', status: 'ready', updatedAt: new Date().toISOString() }],
        employees: [{ id: 'emp-hack', name: 'مخترق', updatedAt: new Date().toISOString() }],
        receiptSettings: { cafeName: 'تم الاستيلاء' },
      },
    }),
  });
  expect(stealthKdsPush.status === 200, 'C4: normal KDS snapshot push does not 403');
  const roomAfterKdsPush = roomStore.readSyncRoom('SECSTORE', 'restaurant_cafe');
  expect(
    Array.isArray(roomAfterKdsPush?.data?.kdsTickets) &&
      (roomAfterKdsPush?.data?.kdsTickets as unknown[]).length === 1,
    'C4b: kdsTickets updated legitimately',
  );
  expect(
    (roomAfterKdsPush?.data?.employees as Array<{ id: string }>)?.length === 1 &&
      (roomAfterKdsPush?.data?.employees as Array<{ id: string }>)[0].id === 'emp-1',
    'C4c: kds token cannot merge into employees',
  );
  expect(
    (roomAfterKdsPush?.data?.receiptSettings as { cafeName?: string })?.cafeName === 'الأصلية',
    'C4d: kds token cannot overwrite receiptSettings',
  );

  // Inject legacy token (present in sessionTokenHashes, absent in sessionTokenRoles) -> must cap at 'pos'
  const legacyToken = 'legacy_pos_token_0123456789abcdef0123456789abcdef';
  const legacyHash = sha256Hex(legacyToken);
  if (roomAfterKdsPush) {
    roomAfterKdsPush.sessionTokenHashes = [legacyHash, ...(roomAfterKdsPush.sessionTokenHashes || [])];
    roomStore.writeSyncRoomAtomic(roomAfterKdsPush);
  }
  const legacyReplaceResp = await fetch(`${baseUrl}/api/store-sync/push`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-hesba-sync-token': legacyToken,
    },
    body: JSON.stringify({
      storeCode: 'SECSTORE',
      sectorKey: 'restaurant_cafe',
      deviceId: 'legacy-1',
      deviceRole: 'full',
      replaceKeys: ['employees'],
      data: { employees: [] },
    }),
  });
  expect(legacyReplaceResp.status === 403, 'C5: legacy token without boundRole is capped at pos and blocked from replacing employees');

  // Seed explicit POS token and verify escalation blocked on /pair
  const posToken = 'pos_device_token_0123456789abcdef0123456789abcdef';
  const roomBeforePos = roomStore.readSyncRoom('SECSTORE', 'restaurant_cafe');
  if (roomBeforePos) {
    const posHash = sha256Hex(posToken);
    roomBeforePos.sessionTokenHashes = [posHash, ...(roomBeforePos.sessionTokenHashes || [])];
    roomBeforePos.sessionTokenRoles = { ...(roomBeforePos.sessionTokenRoles || {}), [posHash]: 'pos' };
    roomStore.writeSyncRoomAtomic(roomBeforePos);
  }
  const posEscResp = await fetch(`${baseUrl}/api/store-sync/pair`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      storeCode: 'SECSTORE',
      syncPin: '4321',
      sectorKey: 'restaurant_cafe',
      deviceId: 'pos-1',
      deviceRole: 'admin',
      sessionToken: posToken,
    }),
  });
  expect(posEscResp.status === 403, 'C6: pos token cannot escalate to admin via /pair');

  // ---------------------------------------------------------------------------
  // 2) Finding E: Public HTML hides __HESBA_HW_TOKEN__ & Cloud APIs reject it
  // ---------------------------------------------------------------------------
  // Loopback HTTP request from 127.0.0.1 gets hardware token (LAN / localhost device)
  const localHtmlResp = await fetch(`${baseUrl}/`);
  const localHtml = await localHtmlResp.text();
  expect(
    localHtml.includes('__HESBA_LICENSE_PUBLIC_KEY__') &&
      localHtml.includes('__HESBA_HW_TOKEN__') &&
      localHtml.includes(HARDWARE_TOKEN),
    'E1: loopback HTML request retains __HESBA_HW_TOKEN__ for LAN hardware',
  );

  // Simulate public internet remoteAddress inside registerFrontendServing route handler directly
  const publicReq = {
    path: '/',
    socket: { remoteAddress: '203.0.113.45' },
  } as unknown as express.Request;
  let capturedPublicHtml = '';
  const publicRes = {
    status() { return this; },
    setHeader() { return this; },
    type() { return this; },
    send(body: string) { capturedPublicHtml = body; return this; },
  } as unknown as express.Response;
  // Trigger the registered GET '/' route handler manually with a public IP socket
  const routerStack = (app as unknown as { _router: { stack: Array<{ route?: { path: unknown; stack: Array<{ handle: Function }> } }> } })._router.stack;
  const rootLayer = routerStack.find(
    (layer) => layer.route && Array.isArray(layer.route.path) && layer.route.path.includes('/'),
  );
  expect(Boolean(rootLayer), 'E2a: root HTML route found in router stack');
  rootLayer?.route?.stack[0].handle(publicReq, publicRes, () => {});
  expect(
    capturedPublicHtml.includes('__HESBA_LICENSE_PUBLIC_KEY__') &&
      !capturedPublicHtml.includes('__HESBA_HW_TOKEN__') &&
      !capturedPublicHtml.includes(HARDWARE_TOKEN),
    'E2b: public internet HTML response omits __HESBA_HW_TOKEN__',
  );

  // Scraped LOCAL_HARDWARE_TOKEN MUST fail on /api/einvoice/* and /api/menu/parse-images
  const hwOnEinvoice = await fetch(`${baseUrl}/api/einvoice/zatca/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-hesba-hw-token': HARDWARE_TOKEN },
    body: JSON.stringify({}),
  });
  expect(hwOnEinvoice.status === 401, 'E3: scraped hardware token rejected on /api/einvoice/*');

  const hwOnMenu = await fetch(`${baseUrl}/api/menu/parse-images`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-hesba-hw-token': HARDWARE_TOKEN },
    body: JSON.stringify({}),
  });
  expect(hwOnMenu.status === 401, 'E4: scraped hardware token rejected on /api/menu/parse-images');

  // KDS store-sync token MUST fail on cloud APIs
  const kdsOnMenu = await fetch(`${baseUrl}/api/menu/parse-images`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-hesba-sync-token': refreshedKdsToken,
      'x-hesba-store-code': 'SECSTORE',
      'x-hesba-sector-key': 'restaurant_cafe',
    },
    body: JSON.stringify({}),
  });
  expect(kdsOnMenu.status === 401, 'E5: kds store-sync token rejected on cloud API');

  // POS store-sync token MUST pass on cloud APIs
  const posOnEinvoice = await fetch(`${baseUrl}/api/einvoice/zatca/submit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-hesba-sync-token': posToken,
      'x-hesba-store-code': 'SECSTORE',
      'x-hesba-sector-key': 'restaurant_cafe',
    },
    body: JSON.stringify({}),
  });
  expect(posOnEinvoice.status === 200, 'E6: authenticated non-KDS store session accepted on /api/einvoice/*');

  // Verified owner Bearer token MUST pass
  const ownerOnMenu = await fetch(`${baseUrl}/api/menu/parse-images`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer valid-owner-id-token',
    },
    body: JSON.stringify({}),
  });
  expect(ownerOnMenu.status === 200, 'E7: verified owner Bearer token accepted on /api/menu/parse-images');

  // Explicit server-env HESBA_BRIDGE_TOKEN MUST pass
  const bridgeOnMenu = await fetch(`${baseUrl}/api/menu/parse-images`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-hesba-bridge-token': BRIDGE_SECRET,
    },
    body: JSON.stringify({}),
  });
  expect(bridgeOnMenu.status === 200, 'E8: explicit HESBA_BRIDGE_TOKEN accepted on /api/menu/parse-images');

  console.log('SECURITY C+E CHECKS: ALL PASSED (14 assertions)');
} finally {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  rmSync(tmpRoot, { recursive: true, force: true });
}
