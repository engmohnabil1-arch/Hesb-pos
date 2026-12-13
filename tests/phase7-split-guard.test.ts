// Phase 7 guard: unified id factory uniqueness + hardware LAN allowlist
// extracted from server.ts (extracted logic must behave identically).
import { shortId, codeId, uuidId } from '../src/utils/generateId.ts';
import {
  isPrivateRfc1918Ipv4,
  validateHardwareLanTarget,
} from '../server/hardwareLanTarget.ts';
import { SAAS_PLANS } from '../server/saasPlans.ts';

const failures: string[] = [];
function expect(cond: boolean, msg: string) {
  if (!cond) failures.push(msg);
}

// --- shortId: 5000 ids minted in the same millisecond must all differ ---
const seen = new Set<string>();
for (let i = 0; i < 5000; i++) seen.add(shortId('t'));
expect(seen.size === 5000, 'shortId collisions: ' + (5000 - seen.size) + ' duplicates');
expect([...seen].every((id) => id.startsWith('t-')), 'shortId prefix missing');
expect([...seen].every((id) => id.length >= 12), 'shortId too short');

// --- codeId: prefixed, optional sequence, still unique ---
const codes = new Set<string>();
for (let i = 0; i < 2000; i++) codes.add(codeId('SWT'));
expect(codes.size === 2000, 'codeId collisions: ' + (2000 - codes.size));
expect(codeId('SWT').startsWith('SWT-'), 'codeId prefix missing');
expect(codeId('SWT', 42).startsWith('SWT-42-'), 'codeId sequence missing');

// --- uuidId: RFC4122 v4 shape ---
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const uuids = new Set<string>();
for (let i = 0; i < 500; i++) uuids.add(uuidId());
expect(uuids.size === 500, 'uuidId duplicates: ' + (500 - uuids.size));
expect([...uuids].every((u) => uuidRe.test(u)), 'uuidId shape wrong');

// --- RFC1918 ranges ---
expect(isPrivateRfc1918Ipv4([10, 5, 0, 9]), '10.x must be private');
expect(isPrivateRfc1918Ipv4([172, 20, 0, 9]), '172.20.x must be private');
expect(isPrivateRfc1918Ipv4([172, 31, 255, 255]), '172.31.x must be private');
expect(!isPrivateRfc1918Ipv4([172, 15, 0, 9]), '172.15.x must be public');
expect(!isPrivateRfc1918Ipv4([172, 32, 0, 9]), '172.32.x must be public');
expect(isPrivateRfc1918Ipv4([192, 168, 1, 5]), '192.168.x must be private');
expect(!isPrivateRfc1918Ipv4([8, 8, 8, 8]), '8.8.8.8 must be public');
expect(!isPrivateRfc1918Ipv4([127, 0, 0, 1]), 'loopback is not RFC1918 LAN');

// --- validateHardwareLanTarget: same decisions as the inline original ---
const ports = [9100, 9101, 9102, 515, 631] as const;
const okDefault = validateHardwareLanTarget('192.168.1.50', undefined, 9100, ports);
expect(okDefault.ok === true && okDefault.port === 9100, 'default port must apply');
const okNamed = validateHardwareLanTarget('10.0.0.7', '515', 9100, ports);
expect(okNamed.ok === true && okNamed.port === 515, 'listed port must pass');
const badPub = validateHardwareLanTarget('8.8.8.8', 9100, 9100, ports);
expect(badPub.ok === false, 'public IP must be rejected');
const badPort = validateHardwareLanTarget('192.168.1.50', 22, 9100, ports);
expect(badPort.ok === false, 'unlisted port must be rejected');
const badIp = validateHardwareLanTarget('not-an-ip', 9100, 9100, ports);
expect(badIp.ok === false, 'garbage IP must be rejected');
const badOctet = validateHardwareLanTarget('192.168.1.999', 9100, 9100, ports);
expect(badOctet.ok === false, 'octet >255 must be rejected');
const emptyPort = validateHardwareLanTarget('172.16.8.8', '', 9100, ports);
expect(emptyPort.ok === true && emptyPort.port === 9100, 'empty port must use default');

// --- SaaS catalogue extraction fidelity ---
expect(SAAS_PLANS.length === 4, 'SAAS_PLANS must keep 4 plans');
expect(
  SAAS_PLANS.map((p) => p.id).join(',') === 'monthly_30,quarterly_90,annual_365,lifetime',
  'plan ids changed',
);
expect(SAAS_PLANS[0].priceEgp === 350 && SAAS_PLANS[0].days === 30, 'monthly price/days changed');
expect(SAAS_PLANS[1].priceEgp === 900 && SAAS_PLANS[1].days === 90, 'quarterly price/days changed');
expect(SAAS_PLANS[2].priceEgp === 2900 && SAAS_PLANS[2].days === 365, 'annual price/days changed');
expect(SAAS_PLANS[3].priceEgp === 5900 && SAAS_PLANS[3].days === null, 'lifetime price/days changed');
const totalDays = SAAS_PLANS.reduce((s, p) => s + (p.days ?? 0), 0);
expect(totalDays === 485, 'plan days total changed: ' + totalDays);


// --- Owner allowlist extraction fidelity ---
import { BOOTSTRAP_OWNER_EMAILS, OWNER_ALLOWED_EMAILS, isOwnerEmail } from '../server/ownerAllowlist.ts';
expect(BOOTSTRAP_OWNER_EMAILS.length === 2, 'bootstrap owners must stay 2');
expect(BOOTSTRAP_OWNER_EMAILS[0] === 'engmohnabil1@gmail.com', 'bootstrap owner 1 changed');
expect(BOOTSTRAP_OWNER_EMAILS[1] === 'mohamedgapir19850921@gmail.com', 'bootstrap owner 2 changed');
expect(isOwnerEmail('engmohnabil1@gmail.com'), 'bootstrap owner 1 must be allowed');
expect(isOwnerEmail('  MohamedGapir19850921@Gmail.com '), 'owner match must trim + lowercase');
expect(!isOwnerEmail('nobody@example.com'), 'stranger must be rejected');
expect(!isOwnerEmail(''), 'empty email must be rejected');
expect(!isOwnerEmail(undefined), 'undefined email must be rejected');
expect(!isOwnerEmail(null), 'null email must be rejected');
expect(!isOwnerEmail('engmohnabil1@gmail.com.evil.com'), 'suffix trick must be rejected');
expect(OWNER_ALLOWED_EMAILS.has('engmohnabil1@gmail.com'), 'allowlist set missing bootstrap');


// --- License-token helpers extraction fidelity ---
import {
  VALID_ISSUE_ACTIVITIES,
  normalizeIssueActivityCode,
  toB64Url,
} from '../server/licenseTokenHelpers.ts';
expect(toB64Url(new TextEncoder().encode('hello')) === 'aGVsbG8', 'b64url hello');
expect(toB64Url(new Uint8Array([251, 255, 254])) === '-__-', 'b64url must map +/ to -_');
expect(toB64Url(new Uint8Array(0)) === '', 'b64url empty');
expect(!toB64Url(new TextEncoder().encode('pad me please')).includes('='), 'b64url must strip padding');
expect(normalizeIssueActivityCode('RST') === 'RST', 'RST passthrough');
expect(normalizeIssueActivityCode('rest') === 'RST', 'REST alias -> RST');
expect(normalizeIssueActivityCode(' sal ') === 'SLN', 'SAL alias -> SLN with trim');
expect(normalizeIssueActivityCode('SLN-MEN') === 'SAL-MEN', 'SLN-MEN alias');
expect(normalizeIssueActivityCode('sln-women') === 'SAL-WOMEN', 'SLN-WOMEN alias');
expect(normalizeIssueActivityCode('SLN-WOM') === 'SAL-WOMEN', 'SLN-WOM alias');
expect(normalizeIssueActivityCode('') === 'RST', 'empty defaults to RST');
expect(normalizeIssueActivityCode('gym') === 'GYM', 'gym uppercases');
expect(normalizeIssueActivityCode('UNKNOWN') === 'UNKNOWN', 'unknown passes through for caller validation');
expect(VALID_ISSUE_ACTIVITIES.size === 14, 'valid activities count changed');
expect(VALID_ISSUE_ACTIVITIES.has('SAL-MEN') && VALID_ISSUE_ACTIVITIES.has('SAL-WOMEN'), 'salon variants kept');
expect(!VALID_ISSUE_ACTIVITIES.has('REST') && !VALID_ISSUE_ACTIVITIES.has('SAL'), 'aliases must not be in valid set');


// --- Store-sync room helpers extraction fidelity ---
import {
  getRoomFilePath,
  getRoomKey,
  hashSyncPin,
  sanitizeRoomCode,
  sanitizeSectorKey,
  sha256Hex,
  verifySessionToken,
  verifySyncPin,
} from '../server/storeSyncRooms.ts';
expect(sanitizeRoomCode(' ab-c_19 ') === 'AB-C_19', 'room code trim+upper');
expect(sanitizeRoomCode('a!b@c#d') === 'ABCD', 'room code strips invalid chars');
expect(sanitizeRoomCode('') === '', 'room code empty');
expect(sanitizeRoomCode(null) === '', 'room code null');
expect(sanitizeRoomCode('x'.repeat(40)).length === 24, 'room code capped at 24');
expect(sanitizeSectorKey('Restaurant_Cafe') === 'restaurant_cafe', 'sector lowercases');
expect(sanitizeSectorKey('') === 'restaurant_cafe', 'sector empty defaults');
expect(sanitizeSectorKey(null) === 'restaurant_cafe', 'sector null defaults');
expect(sanitizeSectorKey('y'.repeat(40)) === 'y'.repeat(40), 'sector accepts a 40-char key');
expect(sanitizeSectorKey('y'.repeat(60)) === 'restaurant_cafe', 'over-long sector falls back');
// SECURITY (audit H-03): the sector key is concatenated into a filesystem path.
expect(sanitizeSectorKey('../../etc/passwd') === 'restaurant_cafe', 'sector path traversal blocked');
expect(sanitizeSectorKey('..\\..\\windows') === 'restaurant_cafe', 'sector backslash traversal blocked');
expect(sanitizeSectorKey('restaurant.cafe') === 'restaurant_cafe', 'sector dots rejected');
expect(!getRoomFilePath('/sync', 'STORE1', sanitizeSectorKey('../../pwn')).includes('..'), 'room path stays inside the sync dir');
expect(getRoomKey('STORE1', 'restaurant_cafe') === 'STORE1__restaurant_cafe', 'room key joins with __');
expect(getRoomFilePath('/sync', 'STORE1', 'restaurant_cafe').endsWith('STORE1__restaurant_cafe.json'), 'room file path suffix');
expect(sha256Hex('') === 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'sha256 empty vector');
expect(sha256Hex('abc') === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'sha256 abc vector');
const pinHash = hashSyncPin('1234', 'salt-1');
expect(pinHash.length === 64 && /^[0-9a-f]+$/.test(pinHash), 'scrypt pin hash shape');
expect(hashSyncPin('1234', 'salt-1') === pinHash, 'pin hash deterministic');
expect(hashSyncPin('1234', 'salt-2') !== pinHash, 'pin hash salt-sensitive');
expect(verifySyncPin('1234', 'salt-1', pinHash), 'pin verify accepts correct');
expect(!verifySyncPin('9999', 'salt-1', pinHash), 'pin verify rejects wrong pin');
expect(!verifySyncPin('1234', 'salt-1', 'zz-not-hex'), 'pin verify rejects garbage hash');
expect(!verifySyncPin('1234', 'salt-1', pinHash.slice(0, 30)), 'pin verify rejects truncated hash');
const tokHash = sha256Hex('session-token-1');
expect(verifySessionToken('session-token-1', [sha256Hex('other'), tokHash]), 'session token accepted');
expect(!verifySessionToken('wrong', [tokHash]), 'session token rejected');
expect(!verifySessionToken('session-token-1', []), 'session token empty list rejected');
expect(!verifySessionToken('session-token-1', ['garbage']), 'session token garbage entry rejected');


// --- StoreSyncRoomStore extraction fidelity (temp dir round-trip) ---
import { StoreSyncRoomStore, mergeByIdArray, parseRecordRecencyMs, reconcileProductStock } from '../server/storeSyncRoomStore.ts';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const tmpRoomDir = mkdtempSync(join(tmpdir(), 'hesb-roomstore-'));
const roomStoreT = new StoreSyncRoomStore(tmpRoomDir);
const roomFixtures: Record<string, unknown> = { storeCode: 'STORE1', sectorKey: 'restaurant_cafe', storeName: 'Test', businessType: 'restaurant_cafe', pinSalt: 's', pinHash: 'h', sessionTokenHashes: [], syncVersion: 1, updatedAtIso: '2026-01-01T00:00:00.000Z', connectedDevices: {}, data: { orders: [] } };
roomStoreT.writeSyncRoomAtomic(roomFixtures as never);
const readBack = roomStoreT.readSyncRoom('STORE1', 'restaurant_cafe');
expect(readBack !== null && readBack.storeCode === 'STORE1', 'room round-trip write/read');
expect(readBack !== null && readBack.syncVersion === 1, 'room syncVersion preserved');
expect(roomStoreT.readSyncRoom('NOPE', 'restaurant_cafe') === null, 'missing room reads null');
roomStoreT.writeSyncRoomAtomic(roomFixtures as never);
// .bak fallback: corrupt the primary, the backup must rescue the room
const roomPathT = join(tmpRoomDir, 'STORE1__restaurant_cafe.json');
writeFileSync(roomPathT, '{corrupt json', 'utf8');
const rescued = roomStoreT.readSyncRoom('STORE1', 'restaurant_cafe');
expect(rescued !== null && rescued.storeCode === 'STORE1', 'corrupt primary falls back to .bak');
expect(existsSync(roomPathT + '.bak'), 'backup file exists after second write');
// stale device pruning
const pruneRoom: Record<string, unknown> = { ...roomFixtures, connectedDevices: { fresh: { deviceId: 'fresh', deviceName: 'F', deviceRole: 'pos', branchName: 'B', lastSeenIso: new Date().toISOString() }, stale: { deviceId: 'stale', deviceName: 'S', deviceRole: 'pos', branchName: 'B', lastSeenIso: '2000-01-01T00:00:00.000Z' }, nodate: { deviceId: 'nodate', deviceName: 'N', deviceRole: 'pos', branchName: 'B' } } };
roomStoreT.pruneStaleRoomDevices(pruneRoom as never);
expect(Object.keys((pruneRoom.connectedDevices as Record<string, unknown>)).join(',') === 'fresh', 'prune keeps only fresh devices');
// mutation queue: sequential read-modify-write never lost-updates
const mut1 = await roomStoreT.mutateSyncRoom('STORE1', 'restaurant_cafe', (cur) => ({ result: 'a', nextRoom: cur ? { ...cur, syncVersion: cur.syncVersion + 1 } : null }));
const mut2 = await roomStoreT.mutateSyncRoom('STORE1', 'restaurant_cafe', (cur) => ({ result: 'b', nextRoom: cur ? { ...cur, syncVersion: cur.syncVersion + 1 } : null }));
expect(mut1 === 'a' && mut2 === 'b', 'mutation queue returns results in order');
const afterMut = roomStoreT.readSyncRoom('STORE1', 'restaurant_cafe');
expect(afterMut !== null && afterMut.syncVersion === 3, 'mutation queue persisted both increments (got ' + (afterMut && afterMut.syncVersion) + ')');
// concurrent mutations on the same room serialize without lost updates
await Promise.all([0, 1, 2, 3, 4].map(() => roomStoreT.mutateSyncRoom('STORE1', 'restaurant_cafe', (cur) => ({ result: 0, nextRoom: cur ? { ...cur, syncVersion: cur.syncVersion + 1 } : null }))));
const afterConc = roomStoreT.readSyncRoom('STORE1', 'restaurant_cafe');
expect(afterConc !== null && afterConc.syncVersion === 8, 'concurrent mutations all persisted (got ' + (afterConc && afterConc.syncVersion) + ')');
// recency + merge rules
expect(parseRecordRecencyMs({ updatedAtIso: '2026-01-02T00:00:00.000Z' }) === Date.parse('2026-01-02T00:00:00.000Z'), 'recency parses updatedAtIso');
expect(parseRecordRecencyMs({ createdAt: '2026-01-03T00:00:00.000Z' }) === Date.parse('2026-01-03T00:00:00.000Z'), 'recency falls back to createdAt');
expect(parseRecordRecencyMs({}) === 0, 'recency empty is 0');
const mergedNewer = mergeByIdArray([{ id: '1', v: 'old', updatedAtIso: '2026-01-01T00:00:00.000Z' }], [{ id: '1', v: 'new', updatedAtIso: '2026-01-02T00:00:00.000Z' }], 10);
expect(mergedNewer.length === 1 && mergedNewer[0].v === 'new', 'merge keeps newest revision');
const mergedTie = mergeByIdArray([{ id: '1', v: 'existing' }], [{ id: '1', v: 'pushed' }], 10);
expect(mergedTie[0].v === 'pushed', 'merge tie stays with pushed copy');
const mergedUnion = mergeByIdArray([{ id: '1' }, { id: '2' }], [{ id: '2' }, { id: '3' }], 10);
expect(mergedUnion.length === 3, 'merge unions ids');
const mergedNull = mergeByIdArray(null as never, undefined as never, 10);
expect(Array.isArray(mergedNull) && mergedNull.length === 0, 'merge tolerates null inputs');
  // Plain numeric stocks WITHOUT ledger movements cannot be reconciled safely;
  // the shared ledger returns null and the caller falls back to newest-wins.
  expect(reconcileProductStock({ stock: 5 }, { stock: 3 }) === null, 'plain stocks without movements stay newest-wins');
  // With a shared base + movements the ledgers merge by adding movements.
  const ledgerA = { stock: 8, stockBases: { '*': 10 }, stockMovements: [{ txKey: 't1', slot: '*', delta: -2, atMs: 1 }] };
  const ledgerB = { stock: 7, stockBases: { '*': 10 }, stockMovements: [{ txKey: 't2', slot: '*', delta: -3, atMs: 2 }] };
  const stockReconciled = reconcileProductStock(ledgerA, ledgerB);
  expect(stockReconciled !== null && stockReconciled.stock === 5, 'ledger stocks merge by adding movements (10-2-3=5), got ' + (stockReconciled && stockReconciled.stock));
expect(reconcileProductStock({ stock: '5' }, { stock: 3 }) === null, 'stock reconcile rejects non-numeric');
rmSync(tmpRoomDir, { recursive: true, force: true });


// --- SigningKeyResolver extraction fidelity ---
import { SigningKeyResolver, DEFAULT_HESBA_PUBLIC_KEY_HEX } from '../server/signingKeyResolver.ts';
import * as ed from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';
ed.hashes.sha512 = sha512;
const savedEnvKey = process.env.HESBA_LICENSE_PRIVATE_KEY_HEX;
delete process.env.HESBA_LICENSE_PRIVATE_KEY_HEX;
const signTmp = mkdtempSync(join(tmpdir(), 'hesb-signing-'));
const resolver = new SigningKeyResolver(signTmp, 'hw-token-test');
expect(DEFAULT_HESBA_PUBLIC_KEY_HEX === 'f36a99c5affcf056990a05d6dfec1d59fdc00a05949baef6636e9e0afa8bc6da', 'default public key constant unchanged');
expect(resolver.resolveOwnerPrivateKeyPayload() === null, 'no env/no file resolves null');
const st0 = resolver.getSigningKeyStatus();
expect(st0.signingKeyConfigured === false && st0.signingKeySource === 'none', 'unconfigured status');
expect(st0.publicKeyHex === DEFAULT_HESBA_PUBLIC_KEY_HEX && st0.matchesDefaultPublicKey === true, 'fallback public key is the pinned default');
// env key wins over everything
const envPriv = Buffer.alloc(32, 7).toString('hex');
process.env.HESBA_LICENSE_PRIVATE_KEY_HEX = envPriv.toUpperCase();
const fromEnv = resolver.resolveOwnerPrivateKeyPayload();
expect(fromEnv !== null && fromEnv.source === 'env' && fromEnv.privateKeyHex === envPriv, 'env key resolves (upper-case input cleaned)');
const expectedPub = Buffer.from(ed.getPublicKey(Buffer.from(envPriv, 'hex'))).toString('hex');
expect(fromEnv !== null && fromEnv.publicKeyHex === expectedPub, 'env public key derived correctly');
// zero key is never usable
process.env.HESBA_LICENSE_PRIVATE_KEY_HEX = '0'.repeat(64);
expect(resolver.resolveOwnerPrivateKeyPayload() === null, 'all-zero env key rejected');
delete process.env.HESBA_LICENSE_PRIVATE_KEY_HEX;
// local file round-trip via persist (mode 0600 on POSIX)
const genPriv = Buffer.alloc(32, 9).toString('hex');
const persisted = resolver.persistLocalSigningKeyFile(genPriv);
expect(persisted.publicKeyHex === Buffer.from(ed.getPublicKey(Buffer.from(genPriv, 'hex'))).toString('hex'), 'persist derives public key');
expect(existsSync(resolver.localPrivateKeyPath), 'persisted key file exists');
const fileJson = JSON.parse(readFileSync(resolver.localPrivateKeyPath, 'utf8'));
expect(fileJson.privateKeyHex === genPriv && fileJson.algorithm === 'Ed25519' && fileJson.version === 2, 'persisted file shape');
if (process.platform !== 'win32') {
  expect((statSync(resolver.localPrivateKeyPath).mode & 0o777) === 0o600, 'persisted key file is 0600');
}
const fromFile = resolver.resolveOwnerPrivateKeyPayload();
expect(fromFile !== null && fromFile.source === 'local_file' && fromFile.privateKeyHex === genPriv, 'local file resolves after persist');
// corrupt local file resolves null (never throws)
writeFileSync(resolver.localPrivateKeyPath, '{broken', 'utf8');
expect(resolver.resolveOwnerPrivateKeyPayload() === null, 'corrupt key file resolves null');
// html injection
const htmlIn = '<html><head><title>x</title></head><body>hi</body></html>';
const htmlOut = resolver.injectPublicKeyIntoHtml(htmlIn);
expect(htmlOut.includes('__HESBA_LICENSE_PUBLIC_KEY__') && htmlOut.includes('__HESBA_HW_TOKEN__'), 'injected tag defines both globals');
expect(htmlOut.includes('hw-token-test'), 'injected tag carries hardware token');
const htmlPublicOnly = resolver.injectPublicKeyIntoHtml(htmlIn, { includeHardwareToken: false });
expect(htmlPublicOnly.includes('__HESBA_LICENSE_PUBLIC_KEY__') && !htmlPublicOnly.includes('__HESBA_HW_TOKEN__') && !htmlPublicOnly.includes('hw-token-test'), 'public-only HTML omits hardware token');
expect(htmlOut.indexOf('__HESBA_LICENSE_PUBLIC_KEY__') < htmlOut.indexOf('</head>'), 'injected before </head>');
const htmlOut2 = resolver.injectPublicKeyIntoHtml(htmlOut);
expect((htmlOut2.match(/__HESBA_LICENSE_PUBLIC_KEY__/g) || []).length === (htmlOut.match(/__HESBA_LICENSE_PUBLIC_KEY__/g) || []).length, 're-injection replaces instead of duplicating');
const htmlBare = resolver.injectPublicKeyIntoHtml('<div>no head</div>');
expect(htmlBare.startsWith('<script>'), 'no-head html gets tag prepended');
if (savedEnvKey === undefined) { delete process.env.HESBA_LICENSE_PRIVATE_KEY_HEX; } else { process.env.HESBA_LICENSE_PRIVATE_KEY_HEX = savedEnvKey; }
rmSync(signTmp, { recursive: true, force: true });


// --- Licence signer extraction fidelity (sign + verify round-trip) ---
import { signLicenseTokenWithOwnerKey } from '../server/licenseSigner.ts';
const signKeyHex = Buffer.alloc(32, 11).toString('hex');
const signPubHex = Buffer.from(ed.getPublicKey(Buffer.from(signKeyHex, 'hex'))).toString('hex');
const signKeyPayload = { privateKeyHex: signKeyHex, publicKeyHex: signPubHex, source: 'env' as const };
const noKeyRes = signLicenseTokenWithOwnerKey(null, { serial: 'HSB-ABCD-1234', activityCode: 'RST', days: 30 });
expect(noKeyRes.ok === false && !!noKeyRes.error, 'signer refuses without key');
const badSerialRes = signLicenseTokenWithOwnerKey(signKeyPayload, { serial: 'XXXX', activityCode: 'RST', days: 30 });
expect(badSerialRes.ok === false, 'signer rejects malformed serial');
const badActRes = signLicenseTokenWithOwnerKey(signKeyPayload, { serial: 'HSB-ABCD-1234', activityCode: 'NOPE', days: 30 });
expect(badActRes.ok === false && (badActRes.error || '').includes('NOPE'), 'signer rejects unknown activity');
const aliasRes = signLicenseTokenWithOwnerKey(signKeyPayload, { serial: 'hsb-abcd-1234', activityCode: 'rest', days: null });
expect(aliasRes.ok === true, 'signer accepts lowercase serial/alias activity');
expect(aliasRes.expiresAtIso === null, 'lifetime (days null) has no expiry');
const signedRes = signLicenseTokenWithOwnerKey(signKeyPayload, { serial: 'HSB-ABCD-1234', activityCode: 'GYM', customerName: '  عميل اختبار  ', days: 365 });
expect(signedRes.ok === true && typeof signedRes.token === 'string', 'signer issues token');
const parts = (signedRes.token || '').split('.');
expect(parts.length === 3 && parts[0] === 'HSB2', 'token shape HSB2.payload.sig');
const payloadJson = JSON.parse(Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
expect(payloadJson.v === 2 && payloadJson.ser === 'HSB-ABCD-1234' && payloadJson.act === 'GYM', 'payload fields');
expect(payloadJson.name === 'عميل اختبار', 'payload name trimmed');
expect(payloadJson.id.startsWith('LIC-'), 'payload id prefix');
expect(typeof payloadJson.exp === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(payloadJson.exp) && payloadJson.exp === signedRes.expiresAtIso, 'payload expiry matches result');
const verifiedNow = ed.verify(Buffer.from(parts[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64'), new TextEncoder().encode('HESBA_LIC_V2|' + parts[1]), Buffer.from(signPubHex, 'hex'));
expect(verifiedNow === true, 'signature verifies with owner public key');
const forged = ed.verify(Buffer.from(parts[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64'), new TextEncoder().encode('HESBA_LIC_V2|tampered'), Buffer.from(signPubHex, 'hex'));
expect(forged === false, 'forged payload fails verification');
const clampRes = signLicenseTokenWithOwnerKey(signKeyPayload, { serial: 'HSB-ABCD-1234', activityCode: 'RST', days: 99999 });
const nowPlus10y = new Date(); nowPlus10y.setDate(nowPlus10y.getDate() + 3650);
const clampExpected = nowPlus10y.getFullYear() + '-' + String(nowPlus10y.getMonth() + 1).padStart(2, '0') + '-' + String(nowPlus10y.getDate()).padStart(2, '0');
expect(clampRes.expiresAtIso === clampExpected, 'days clamped to 3650 max');
const oneDayRes = signLicenseTokenWithOwnerKey(signKeyPayload, { serial: 'HSB-ABCD-1234', activityCode: 'RST', days: 0.4 });
expect(oneDayRes.ok === true && oneDayRes.expiresAtIso !== null, 'fractional days round up through clamp (min 1)');


// --- Owner auth extraction fidelity (token shape + owner-only gate) ---
import { verifyOwnerFirebaseIdToken as verifyOwnerToken, hasVerifiedOwnerToken as hasOwnerToken, requireVerifiedOwner as gateOwner } from '../server/ownerAuth.ts';
expect(await verifyOwnerToken('') === null, 'empty token rejected');
expect(await verifyOwnerToken('short') === null, 'short token rejected');
expect(await hasOwnerToken('') === false, 'missing bearer header rejected');
expect(await hasOwnerToken('Bearer short') === false, 'short bearer rejected');
expect(await hasOwnerToken('Token abcdefghijklmnopqrstuvwxyz0123456789') === false, 'non-bearer scheme rejected');
// A fake long token must fail closed (no firebase config apiKey in test env, or Google rejects it) — never authenticate.
const fakeVerified = await verifyOwnerToken('A'.repeat(64));
expect(fakeVerified === null, 'fabricated token never authenticates');
// The Express gate: missing header -> 401, unverifiable token -> 403, and next() is never called for either.
type FakeRes = { statusCode: number; body: unknown; status: (c: number) => FakeRes; json: (b: unknown) => FakeRes };
const makeFakeRes = (): FakeRes => { const r: FakeRes = { statusCode: 0, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } }; return r; };
let gateNextCalls = 0;
const gateNext = () => { gateNextCalls++; };
const resNoHeader = makeFakeRes();
await gateOwner({ headers: {} } as never, resNoHeader as never, gateNext as never);
expect(resNoHeader.statusCode === 401 && gateNextCalls === 0, 'gate 401 without token, no next');
expect(JSON.stringify(resNoHeader.body).includes('ok') && JSON.stringify(resNoHeader.body).includes('error'), 'gate 401 body carries ok/error');
const resFakeToken = makeFakeRes();
await gateOwner({ headers: { authorization: 'Bearer ' + 'A'.repeat(64) } } as never, resFakeToken as never, gateNext as never);
expect(resFakeToken.statusCode === 403 && gateNextCalls === 0, 'gate 403 for fabricated token, no next');


// --- PosView types extraction fidelity (module shape, no JSX needed) ---
import { DISCOUNT_UNLOCK_TTL_MS as POS_TTL } from '../src/components/pos/posViewTypes.ts';
expect(POS_TTL === 3 * 60 * 1000, 'discount unlock TTL is 3 minutes');
const posTypesSrc = readFileSync(join(process.cwd(), 'src/components/pos/posViewTypes.ts'), 'utf8');
expect(posTypesSrc.includes('interface HeldCartOrder'), 'HeldCartOrder lives in posViewTypes');
expect(posTypesSrc.includes('interface PosViewProps'), 'PosViewProps lives in posViewTypes');
expect(posTypesSrc.includes('export type { HeldCartOrder, PosViewProps }'), 'types re-exported from posViewTypes');
const posViewSrc = readFileSync(join(process.cwd(), 'src/components/PosView.tsx'), 'utf8');
expect(!posViewSrc.includes('interface HeldCartOrder'), 'HeldCartOrder removed from PosView.tsx');
expect(!posViewSrc.includes('interface PosViewProps'), 'PosViewProps removed from PosView.tsx');
expect(posViewSrc.includes("from './pos/posViewTypes'"), 'PosView imports extracted types');
expect(posViewSrc.includes('export const PosView'), 'PosView component still exported from PosView.tsx');


// --- POS scan wiring extraction fidelity (hook shape + verbatim lookup order) ---
import { usePosScanWiring } from '../src/components/pos/usePosScanWiring.ts';
expect(typeof usePosScanWiring === 'function', 'usePosScanWiring is a function');
const wiringSrc = readFileSync(join(process.cwd(), 'src/components/pos/usePosScanWiring.ts'), 'utf8');
expect(wiringSrc.includes('const handleSearchKeyDown'), 'search Enter handler lives in the hook');
expect(wiringSrc.includes('useBarcodeScanner({'), 'hardware scanner wiring lives in the hook');
expect(wiringSrc.includes('parseScaleBarcodeEan13Fast(rawCode, products, barcodeIndex)'), 'scale-barcode path stays first in Enter handler');
expect(wiringSrc.includes('findProductByBarcodeOrSku(rawCode, products, barcodeIndex)'), 'exact lookup stays second in Enter handler');
expect(wiringSrc.indexOf('parseScaleBarcodeEan13Fast(rawCode') < wiringSrc.indexOf('findProductByBarcodeOrSku(rawCode'), 'lookup order preserved (scale before exact)');
expect(wiringSrc.includes('return { handleSearchKeyDown };'), 'hook returns the Enter handler');
const posViewAfterScan = readFileSync(join(process.cwd(), 'src/components/PosView.tsx'), 'utf8');
expect(!posViewAfterScan.includes('const handleSearchKeyDown'), 'Enter handler removed from PosView.tsx');
expect(posViewAfterScan.includes('usePosScanWiring({'), 'PosView calls the wiring hook');
expect(posViewAfterScan.includes("from './pos/usePosScanWiring'"), 'PosView imports the wiring hook');


// --- App audit-log hook extraction fidelity (entry shape + realtime push) ---
import { useAppAuditLog } from '../src/hooks/useAppAuditLog.ts';
expect(typeof useAppAuditLog === 'function', 'useAppAuditLog is a function');
const auditHookSrc = readFileSync(join(process.cwd(), 'src/hooks/useAppAuditLog.ts'), 'utf8');
expect(auditHookSrc.includes('const handleAddAuditLog'), 'audit handler lives in the hook');
expect(auditHookSrc.includes("id: shortId('aud')"), 'audit id uses unified shortId');
expect(auditHookSrc.includes("entry.title || entry.description || 'حركة رقابية'"), 'audit title fallback preserved');
expect(auditHookSrc.includes('setAuditLogs((prev) => [newEntry, ...prev])'), 'audit entry prepended to state');
expect(auditHookSrc.includes('pushStoreAuditLogRealtime({'), 'audit realtime push preserved');
expect(auditHookSrc.includes("receiptSettings.cafeName || 'حِسبة POS'"), 'brand fallback preserved');
expect(auditHookSrc.includes('return { handleAddAuditLog };'), 'hook returns the handler');
const appAfterAudit = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
expect(!appAfterAudit.includes('const handleAddAuditLog = (entry: Omit<AuditLogEntry'), 'audit handler removed from App.tsx');
expect(appAfterAudit.includes('useAppAuditLog({'), 'App calls the audit hook');
expect(appAfterAudit.includes("from './hooks/useAppAuditLog'"), 'App imports the audit hook');


// --- App paired-devices hook extraction fidelity (persist + reactivate by code) ---
import { useAppPairedDevices } from '../src/hooks/useAppPairedDevices.ts';
expect(typeof useAppPairedDevices === 'function', 'useAppPairedDevices is a function');
const devicesHookSrc = readFileSync(join(process.cwd(), 'src/hooks/useAppPairedDevices.ts'), 'utf8');
expect(devicesHookSrc.includes('const handleUpdatePairedDevices'), 'update handler lives in the hook');
expect(devicesHookSrc.includes('const handleReactivateDeviceWithCode'), 'reactivate handler lives in the hook');
expect(devicesHookSrc.includes("localStorage.setItem('hisba_paired_devices_v1'"), 'device list persisted under the same key');
expect(devicesHookSrc.includes("d.deviceType === 'cashier_pos' && d.activationCode === cleanCode"), 'reactivate matches cashier POS by code');
expect(devicesHookSrc.includes("status: 'active' as const, isOnline: true"), 'reactivate marks device active/online');
expect(devicesHookSrc.includes('return { handleUpdatePairedDevices, handleReactivateDeviceWithCode };'), 'hook returns both handlers');
const appAfterDevices = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
expect(!appAfterDevices.includes('const handleUpdatePairedDevices = (nextDevices'), 'update handler removed from App.tsx');
expect(appAfterDevices.includes('useAppPairedDevices({'), 'App calls the devices hook');
expect(appAfterDevices.includes("from './hooks/useAppPairedDevices'"), 'App imports the devices hook');


// --- App branches hook extraction fidelity (switch rebase + add with dedupe) ---
import { useAppBranches } from '../src/hooks/useAppBranches.ts';
expect(typeof useAppBranches === 'function', 'useAppBranches is a function');
const branchesHookSrc = readFileSync(join(process.cwd(), 'src/hooks/useAppBranches.ts'), 'utf8');
expect(branchesHookSrc.includes('const handleSelectActiveBranch'), 'select handler lives in the hook');
expect(branchesHookSrc.includes('const handleAddBranch'), 'add handler lives in the hook');
expect(branchesHookSrc.includes('switchActiveBranchProducts({'), 'branch switch rebases stock');
expect(branchesHookSrc.includes('persistProductsSafely(switched)'), 'switched products persisted');
expect(branchesHookSrc.includes('prev.some((b) => b.name === trimmed)'), 'duplicate branch names rejected');
expect(branchesHookSrc.includes("localStorage.setItem('hesba_branches_v3'"), 'branches persisted under the same key');
expect(branchesHookSrc.includes('return { handleSelectActiveBranch, handleAddBranch };'), 'hook returns both handlers');
const appAfterBranches = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
expect(!appAfterBranches.includes('const handleSelectActiveBranch = (nextBranch'), 'select handler removed from App.tsx');
expect(appAfterBranches.includes('useAppBranches({'), 'App calls the branches hook');
expect(appAfterBranches.includes("from './hooks/useAppBranches'"), 'App imports the branches hook');


// --- IP rate limiters extraction fidelity (caps + 429 shape, per-IP windows) ---
import { rateLimitMenuParse as menuLimiter, rateLimitAgentMailSend as mailLimiter, MENU_PARSE_MAX_REQUESTS as MENU_CAP, AGENTMAIL_MAX_SENDS as MAIL_CAP } from '../server/ipRateLimiters.ts';
expect(MENU_CAP === 10, 'menu parse cap is 10 per window');
expect(MAIL_CAP === 20, 'agentmail cap is 20 per hour');
type FakeRes2 = { statusCode: number; body: { ok?: boolean; code?: string; error?: string } | null; status: (c: number) => FakeRes2; json: (b: never) => FakeRes2 };
const makeLimiterRes = (): FakeRes2 => { const r: FakeRes2 = { statusCode: 0, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b as never; return this; } }; return r; };
const fakeReq = (ip: string) => ({ ip, socket: {} } as never);
// Menu limiter: 10 pass from one IP, 11th is 429 RATE_LIMITED, other IP unaffected.
let menuNext = 0;
const menuNextFn = () => { menuNext++; };
for (let i = 0; i < 10; i++) { const r = makeLimiterRes(); menuLimiter(fakeReq('10.0.0.1'), r as never, menuNextFn as never); expect(r.statusCode === 0, 'menu request ' + (i + 1) + ' passes'); }
expect(menuNext === 10, 'menu next called 10 times');
const menuBlocked = makeLimiterRes();
menuLimiter(fakeReq('10.0.0.1'), menuBlocked as never, menuNextFn as never);
expect(menuBlocked.statusCode === 429 && menuBlocked.body?.code === 'RATE_LIMITED', 'menu 11th request rate-limited');
expect(menuNext === 10, 'blocked menu request does not call next');
const menuOther = makeLimiterRes();
menuLimiter(fakeReq('10.0.0.2'), menuOther as never, menuNextFn as never);
expect(menuOther.statusCode === 0 && menuNext === 11, 'menu limiter is per-IP (other IP passes)');
// AgentMail limiter: 20 pass, 21st blocked with the Arabic hourly message.
let mailNext = 0;
const mailNextFn = () => { mailNext++; };
for (let i = 0; i < 20; i++) { const r = makeLimiterRes(); mailLimiter(fakeReq('10.0.1.1'), r as never, mailNextFn as never); }
expect(mailNext === 20, 'mail next called 20 times');
const mailBlocked = makeLimiterRes();
mailLimiter(fakeReq('10.0.1.1'), mailBlocked as never, mailNextFn as never);
expect(mailBlocked.statusCode === 429 && (mailBlocked.body?.error || '').includes('البريد') && (mailBlocked.body?.error || '').includes('20'), 'mail 21st blocked with hourly Arabic message');
expect(mailNext === 20, 'blocked mail request does not call next');
const limiterSrc = readFileSync(join(process.cwd(), 'server/ipRateLimiters.ts'), 'utf8');
expect(limiterSrc.includes('export const rateLimitMenuParse'), 'menu limiter exported from module');
expect(limiterSrc.includes('export const rateLimitAgentMailSend'), 'mail limiter exported from module');
const serverAfterLimiters = readFileSync(join(process.cwd(), 'server.ts'), 'utf8');
expect(!serverAfterLimiters.includes('const menuParseHitsByIp'), 'menu hits map removed from server.ts');
expect(!serverAfterLimiters.includes('const agentMailHitsByIp'), 'mail hits map removed from server.ts');
expect(serverAfterLimiters.includes("from './server/ipRateLimiters.ts'"), 'server imports the limiters');


// --- QR order limiter extraction fidelity (25/min window, prune, hard cap) ---
import { QrOrderRateLimiter, QR_ORDER_MAX_PER_WINDOW as QR_CAP, QR_ORDER_WINDOW_MS as QR_WINDOW, QR_RATE_LIMITER_MAX_ENTRIES as QR_MAX_ENTRIES } from '../server/qrOrderLimiter.ts';
expect(QR_CAP === 25, 'qr cap is 25 per window');
expect(QR_WINDOW === 60_000, 'qr window is 60 seconds');
expect(QR_MAX_ENTRIES === 10_000, 'qr hard cap is 10000 entries');
const qrLim = new QrOrderRateLimiter();
let qrAllowed = 0;
for (let i = 0; i < 30; i++) { if (qrLim.consume('1.2.3.4', 1000 + i)) qrAllowed++; }
expect(qrAllowed === 25, 'first 25 qr orders allowed, rest blocked');
expect(qrLim.consume('1.2.3.4', 1000 + 30) === false, '26th+ still blocked inside window');
expect(qrLim.consume('5.6.7.8', 1000 + 30) === true, 'other IP unaffected');
expect(qrLim.consume('1.2.3.4', 1000 + QR_WINDOW + 1) === true, 'window resets after 60s');
// Prune evicts expired buckets.
const qrLim2 = new QrOrderRateLimiter();
qrLim2.consume('9.9.9.9', 0);
expect(qrLim2.size === 1, 'one bucket before prune');
qrLim2.prune(QR_WINDOW + 1);
expect(qrLim2.size === 0, 'expired bucket pruned');
// Hard cap: flooding distinct IPs then pruning keeps size <= cap.
const qrLim3 = new QrOrderRateLimiter();
for (let i = 0; i < QR_MAX_ENTRIES + 50; i++) qrLim3.consume('ip-' + i, 5000);
qrLim3.prune(5000);
expect(qrLim3.size <= QR_MAX_ENTRIES, 'hard cap enforced after prune');
const qrLimSrc = readFileSync(join(process.cwd(), 'server/qrOrderLimiter.ts'), 'utf8');
expect(qrLimSrc.includes('export class QrOrderRateLimiter'), 'limiter class exported');
const serverAfterQr = readFileSync(join(process.cwd(), 'server.ts'), 'utf8');
expect(!serverAfterQr.includes('const qrRateLimiter = new Map'), 'old qr map removed from server.ts');
expect(!serverAfterQr.includes('pruneQrRateLimiter'), 'old prune fn removed from server.ts');
const ssQrSrc = readFileSync(join(process.cwd(), 'server/storeSyncRoutes.ts'), 'utf8');
expect(ssQrSrc.includes('qrRateLimiterObj.consume(clientIp, nowMs)'), 'route consumes via the class');


// --- Server config extraction fidelity (CLI flags + path retargeting) ---
import { parseCliFlag as parseFlag, PORT as SERVER_PORT, HOST as SERVER_HOST, HESBA_SYNC_DIR as SYNC_DIR_VALUE, AUTHORITY_CONSOLE_PATH as AUTH_CONSOLE_PATH } from '../server/serverConfig.ts';
expect(parseFlag('--port', ['--port', '4000']) === '4000', 'flag value after space');
expect(parseFlag('--port', ['--port=4000']) === '4000', 'flag value after equals');
expect(parseFlag('--port', ['--host', 'x']) === undefined, 'missing flag is undefined');
expect(parseFlag('--port', ['--port']) === undefined, 'flag without value is undefined');
expect(typeof SERVER_PORT === 'number' && SERVER_PORT > 0, 'port resolved positive');
expect(typeof SERVER_HOST === 'string' && SERVER_HOST.length > 0, 'host resolved');
expect(SYNC_DIR_VALUE.endsWith('.hesba-store-sync'), 'sync dir default suffix');
expect(AUTH_CONSOLE_PATH.includes('developer-vault') && AUTH_CONSOLE_PATH.endsWith('Hesba-Private-Authority.html'), 'authority console path retargeted');
const serverCfgSrc = readFileSync(join(process.cwd(), 'server/serverConfig.ts'), 'utf8');
expect(serverCfgSrc.includes('export function parseCliFlag'), 'parseCliFlag exported');
expect(serverCfgSrc.includes('export const PORT'), 'PORT exported');
const serverAfterCfg = readFileSync(join(process.cwd(), 'server.ts'), 'utf8');
expect(!serverAfterCfg.includes('function parseCliFlag(flagName: string): string | undefined {'), 'parseCliFlag removed from server.ts');
expect(serverAfterCfg.includes("from './server/serverConfig.ts'"), 'server imports its config');


// --- CORS + device gate extraction fidelity (allowlist + bridge-token shape) ---
import { isAllowedAppCorsOrigin as corsOk, createRequireDeviceOrOwner as makeGate } from '../server/corsAndDeviceGate.ts';
const fakeCorsReq = (host: string) => ({ get: (h: string) => (h.toLowerCase() === 'host' ? host : undefined) } as never);
expect(corsOk(undefined, fakeCorsReq('shop.example.com')) === true, 'no origin allowed (non-browser)');
expect(corsOk('null', fakeCorsReq('shop.example.com')) === false, 'null origin denied');
expect(corsOk('https://shop.example.com', fakeCorsReq('shop.example.com')) === true, 'same-host https allowed');
expect(corsOk('http://shop.example.com', fakeCorsReq('shop.example.com')) === true, 'same-host http allowed');
expect(corsOk('https://evil.example.com', fakeCorsReq('shop.example.com')) === false, 'foreign origin denied');
expect(corsOk('http://localhost:3000', fakeCorsReq('shop.example.com')) === true, 'localhost dev allowed');
expect(corsOk('http://127.0.0.1:5173', fakeCorsReq('shop.example.com')) === true, 'loopback dev allowed');
expect(corsOk('capacitor://localhost', fakeCorsReq('shop.example.com')) === true, 'capacitor origin allowed');
expect(corsOk('https://ais-dev-abc123.europe-west3.run.app', fakeCorsReq('shop.example.com')) === true, 'ais dev preview allowed');
expect(corsOk('https://ais-prod-abc123.europe-west3.run.app', fakeCorsReq('shop.example.com')) === false, 'ais non-dev preview denied');
// Device gate: a token is only accepted when it matches a secret THIS server issued.
// SECURITY (audit C-01): the old test asserted that any 32-char shape passed — that was the
// vulnerability. The cases below pin the fixed behaviour instead.
type GateRes = { statusCode: number; body: { code?: string } | null; status: (c: number) => GateRes; json: (b: never) => GateRes };
const makeGateRes = (): GateRes => { const r: GateRes = { statusCode: 0, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b as never; return this; } }; return r; };
const gateReq = (token: string, auth = '', hwToken = '') => ({ get: (h: string) => {
  const name = h.toLowerCase();
  if (name === 'x-hesba-bridge-token') return token;
  if (name === 'x-hesba-hw-token') return hwToken;
  return undefined;
}, headers: { authorization: auth } } as never);
const ISSUED_SECRET = 's'.repeat(48);
const gateNoOwner = makeGate(async () => false, [ISSUED_SECRET]);
const gateNoSecrets = makeGate(async () => false, []);
const gateWithOwner = makeGate(async (h: string) => h === 'Bearer good-owner-token', []);
let gatePasses = 0;
const gateNextFn = () => { gatePasses++; };
const shapeOnlyRes = makeGateRes();
await gateNoOwner(gateReq('A'.repeat(32)), shapeOnlyRes as never, gateNextFn as never);
expect(shapeOnlyRes.statusCode === 401 && shapeOnlyRes.body?.code === 'DEVICE_TOKEN_REQUIRED' && gatePasses === 0, 'shape-only bridge token rejected');
await gateNoOwner(gateReq(ISSUED_SECRET), makeGateRes() as never, gateNextFn as never);
expect(gatePasses === 1, 'server-issued bridge secret passes');
await gateNoOwner(gateReq('', '', ISSUED_SECRET), makeGateRes() as never, gateNextFn as never);
expect(gatePasses === 2, 'server-issued hardware token passes');
const shortRes = makeGateRes();
await gateNoOwner(gateReq('short'), shortRes as never, gateNextFn as never);
expect(shortRes.statusCode === 401 && shortRes.body?.code === 'DEVICE_TOKEN_REQUIRED' && gatePasses === 2, 'short token 401 without next');
const tooLongRes = makeGateRes();
await gateNoOwner(gateReq('A'.repeat(129)), tooLongRes as never, gateNextFn as never);
expect(tooLongRes.statusCode === 401, 'over-long token 401');
const noSecretRes = makeGateRes();
await gateNoSecrets(gateReq('A'.repeat(48)), noSecretRes as never, gateNextFn as never);
expect(noSecretRes.statusCode === 401 && gatePasses === 2, 'gate fails closed with no configured secret');
await gateWithOwner(gateReq('', 'Bearer good-owner-token'), makeGateRes() as never, gateNextFn as never);
expect(gatePasses === 3, 'verified owner fallback passes');
const badOwnerRes = makeGateRes();
await gateWithOwner(gateReq('', 'Bearer wrong'), badOwnerRes as never, gateNextFn as never);
expect(badOwnerRes.statusCode === 401 && gatePasses === 3, 'unverified owner 401');
const corsGateSrc = readFileSync(join(process.cwd(), 'server/corsAndDeviceGate.ts'), 'utf8');
expect(corsGateSrc.includes('export const isAllowedAppCorsOrigin'), 'cors fn exported');
expect(corsGateSrc.includes('export function createRequireDeviceOrOwner'), 'gate factory exported');
const serverAfterGate = readFileSync(join(process.cwd(), 'server.ts'), 'utf8');
expect(!serverAfterGate.includes('const isAllowedAppCorsOrigin = (origin'), 'cors fn removed from server.ts');
expect(!serverAfterGate.includes('const requireDeviceOrOwner = async'), 'gate removed from server.ts');
expect(serverAfterGate.includes("from './server/corsAndDeviceGate.ts'"), 'server imports cors+gate');


// --- Menu vision handler extraction fidelity (missing-key fail + code mapping) ---
import { handleMenuImagesParse as menuVisionHandler } from '../server/menuImagesParse.ts';
expect(typeof menuVisionHandler === 'function', 'menu handler is a function');
type MenuRes = { statusCode: number; body: { ok?: boolean; code?: string; error?: string } | null; status: (c: number) => MenuRes; json: (b: never) => MenuRes; writableEnded?: boolean; off?: (e: string, f: never) => void; on?: (e: string, f: never) => void };
const makeMenuRes = (): MenuRes => { const r: MenuRes = { statusCode: 0, body: null, writableEnded: false, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b as never; return this; }, off(_e, _f) {}, on(_e, _f) {} }; return r; };
const savedGeminiKey = process.env.GEMINI_API_KEY;
delete process.env.GEMINI_API_KEY;
const menuNoKeyRes = makeMenuRes();
const menuNoKeyReq = { body: { images: ['data:image/png;base64,AAAA'] } } as never;
await menuVisionHandler(menuNoKeyReq, menuNoKeyRes as never);
expect(menuNoKeyRes.statusCode === 503 && menuNoKeyRes.body?.code === 'GEMINI_KEY_MISSING', 'missing key -> 503 GEMINI_KEY_MISSING');
expect((menuNoKeyRes.body?.error || '').includes('GEMINI_API_KEY'), 'missing-key message names the env var');
if (savedGeminiKey !== undefined) process.env.GEMINI_API_KEY = savedGeminiKey;
// Empty payload (before key check order per original code) still fails closed without a key-shaped call.
const menuEmptyRes = makeMenuRes();
const menuEmptyReq = { body: {} } as never;
await menuVisionHandler(menuEmptyReq, menuEmptyRes as never);
expect(menuEmptyRes.statusCode !== 200, 'empty payload never 200');
const menuSrc = readFileSync(join(process.cwd(), 'server/menuImagesParse.ts'), 'utf8');
expect(menuSrc.includes('export async function handleMenuImagesParse'), 'handler exported from module');
expect(menuSrc.includes('VISION_TOTAL_TIMEOUT_MS = 52_000'), '52s total timeout preserved');
expect(menuSrc.includes('MODEL_CANDIDATES'), 'model fallback list preserved');
expect(menuSrc.includes('MENU_VISION_TIMEOUT'), 'timeout abort code preserved');
expect(menuSrc.includes('VISION_JSON_INVALID') && menuSrc.includes('GEMINI_MODEL_NOT_FOUND'), 'vision error code mapping preserved');
const serverAfterMenu = readFileSync(join(process.cwd(), 'server.ts'), 'utf8');
expect(!serverAfterMenu.includes('const handleMenuImagesParse = async'), 'handler removed from server.ts');
expect(serverAfterMenu.includes("from './server/menuImagesParse.ts'"), 'server imports the handler');
expect(serverAfterMenu.includes('rateLimitMenuParse, handleMenuImagesParse'), 'routes still use the handler');


// --- E-invoice routes extraction fidelity (health shape + validation rejects) ---
import { registerEinvoiceRoutes } from '../server/einvoiceRoutes.ts';
expect(typeof registerEinvoiceRoutes === 'function', 'registerEinvoiceRoutes is a function');
type CapturedRoute = { method: string; path: string; handler: (req: never, res: never) => unknown };
const capturedEinvoice: CapturedRoute[] = [];
const fakeEinvoiceApp = {
  get(path: string, handler: CapturedRoute['handler']) { capturedEinvoice.push({ method: 'GET', path, handler }); },
  post(path: string, handler: CapturedRoute['handler']) { capturedEinvoice.push({ method: 'POST', path, handler }); },
} as never;
registerEinvoiceRoutes(fakeEinvoiceApp);
expect(capturedEinvoice.length === 3, 'three einvoice routes registered');
expect(capturedEinvoice.map(r => r.method + ' ' + r.path).join('|') === 'GET /api/einvoice/health|POST /api/einvoice/zatca/submit|POST /api/einvoice/eta/submit', 'route paths/order preserved');
type EinvRes = { statusCode: number; body: Record<string, unknown> | null; headers: Record<string, string>; status: (c: number) => EinvRes; json: (b: never) => EinvRes; setHeader: (k: string, v: string) => void };
const makeEinvRes = (): EinvRes => { const r: EinvRes = { statusCode: 0, body: null, headers: {}, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b as never; return this; }, setHeader(k, v) { this.headers[k] = v; } }; return r; };
const healthRes = makeEinvRes();
await capturedEinvoice[0].handler({} as never, healthRes as never);
expect(healthRes.body?.ok === true && typeof healthRes.body?.zatcaEnv === 'string' && typeof healthRes.body?.etaEnv === 'string', 'health reports envs');
expect(healthRes.headers['Cache-Control'] === 'no-store', 'health is no-store');
const zatcaEmptyRes = makeEinvRes();
await capturedEinvoice[1].handler({ body: {} } as never, zatcaEmptyRes as never);
expect(zatcaEmptyRes.statusCode === 400 && zatcaEmptyRes.body?.status === 'rejected', 'zatca missing fields rejected 400');
const zatcaNoCsidRes = makeEinvRes();
await capturedEinvoice[1].handler({ body: { uuid: 'u1', invoiceHashBase64: 'aGFzaA==', xmlBase64: 'PHhtbD4=' } } as never, zatcaNoCsidRes as never);
expect(zatcaNoCsidRes.statusCode === 412 && zatcaNoCsidRes.body?.code === 'ZATCA_CSID_MISSING', 'zatca missing CSID -> 412 retry');
const etaEmptyRes = makeEinvRes();
await capturedEinvoice[2].handler({ body: {} } as never, etaEmptyRes as never);
expect(etaEmptyRes.statusCode === 412 && etaEmptyRes.body?.code === 'ETA_CREDENTIALS_MISSING', 'eta missing credentials -> 412 retry (checked before payload)');
// With credentials planted (fake values, no network reached before signature check): missing USB signature still fails closed.
const savedEtaId = process.env.ETA_CLIENT_ID; const savedEtaSecret = process.env.ETA_CLIENT_SECRET;
process.env.ETA_CLIENT_ID = 'test-id'; process.env.ETA_CLIENT_SECRET = 'test-secret';
const etaNoSigRes = makeEinvRes();
await capturedEinvoice[2].handler({ body: { receiptPayload: { id: 'r1' } } } as never, etaNoSigRes as never);
expect(etaNoSigRes.body?.code === 'ETA_USB_SIGNATURE_MISSING', 'eta missing USB signature fails closed');
if (savedEtaId !== undefined) process.env.ETA_CLIENT_ID = savedEtaId; else delete process.env.ETA_CLIENT_ID;
if (savedEtaSecret !== undefined) process.env.ETA_CLIENT_SECRET = savedEtaSecret; else delete process.env.ETA_CLIENT_SECRET;
const einvSrc = readFileSync(join(process.cwd(), 'server/einvoiceRoutes.ts'), 'utf8');
expect(einvSrc.includes('export function registerEinvoiceRoutes'), 'register fn exported');
const serverAfterEinv = readFileSync(join(process.cwd(), 'server.ts'), 'utf8');
expect(!serverAfterEinv.includes("app.post('/api/einvoice/zatca/submit'"), 'zatca route removed from server.ts');
expect(serverAfterEinv.includes('registerEinvoiceRoutes(app);'), 'server registers einvoice module');
expect(serverAfterEinv.includes("from './server/einvoiceRoutes.ts'"), 'server imports einvoice module');


// --- WhatsApp + AgentMail routes extraction fidelity (health + validation rejects) ---
import { registerWhatsappRoutes } from '../server/whatsappRoutes.ts';
import { registerAgentMailRoutes } from '../server/agentMailRoutes.ts';
expect(typeof registerWhatsappRoutes === 'function' && typeof registerAgentMailRoutes === 'function', 'route registrars are functions');
type CapRoute = { method: string; path: string; handler: (req: never, res: never) => unknown };
const passThrough = (_req: never, _res: never, next: () => void) => next();
const captureApp = () => { const routes: CapRoute[] = []; const app = { get(path: string, ...h: unknown[]) { routes.push({ method: 'GET', path, handler: h[h.length - 1] as never }); }, post(path: string, ...h: unknown[]) { routes.push({ method: 'POST', path, handler: h[h.length - 1] as never }); } }; return { app: app as never, routes }; };
type SimpleRes = { statusCode: number; body: Record<string, unknown> | null; query: Record<string, unknown>; status: (c: number) => SimpleRes; json: (b: never) => SimpleRes };
const makeSimpleRes = (): SimpleRes => { const r: SimpleRes = { statusCode: 0, body: null, query: {}, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b as never; return this; } }; return r; };
const waCap = captureApp();
const tmpWaDir = mkdtempSync(join(tmpdir(), 'hesb-wa-routes-'));
registerWhatsappRoutes(waCap.app, { syncDir: tmpWaDir, requireVerifiedOwner: passThrough as never });
expect(waCap.routes.length === 3, 'whatsapp registers 3 routes');
const waHealthRes = makeSimpleRes();
await waCap.routes[0].handler({ query: {} } as never, waHealthRes as never);
expect(waHealthRes.body?.ok === true && typeof waHealthRes.body?.pending === 'number', 'whatsapp health shape (provider optional)');
const waBadPhoneRes = makeSimpleRes();
await waCap.routes[2].handler({ body: { to: '123', body: 'مرحبا' } } as never, waBadPhoneRes as never);
expect(waBadPhoneRes.statusCode === 400 && waBadPhoneRes.body?.code === 'INVALID_PHONE', 'whatsapp bad phone rejected 400');
const waEmptyRes = makeSimpleRes();
await waCap.routes[2].handler({ body: { to: '+201012345678' } } as never, waEmptyRes as never);
expect(waEmptyRes.statusCode === 400 && waEmptyRes.body?.code === 'EMPTY_MESSAGE', 'whatsapp empty message rejected 400');
rmSync(tmpWaDir, { recursive: true, force: true });
const mailCap = captureApp();
const neverLimit = (_req: never, _res: never, next: () => void) => next();
registerAgentMailRoutes(mailCap.app, { requireVerifiedOwner: passThrough as never, rateLimitAgentMailSend: neverLimit as never });
expect(mailCap.routes.length === 3, 'agentmail registers 3 routes');
const mailHealthRes = makeSimpleRes();
await mailCap.routes[0].handler({} as never, mailHealthRes as never);
expect(mailHealthRes.body?.ok === true && typeof mailHealthRes.body?.agentMailConfigured === 'boolean' && typeof mailHealthRes.body?.webhookConfigured === 'boolean', 'agentmail health shape');
const mailSrc = readFileSync(join(process.cwd(), 'server/agentMailRoutes.ts'), 'utf8');
expect(mailSrc.includes('export function registerAgentMailRoutes'), 'mail registrar exported');
expect(mailSrc.includes('EMPTY_MESSAGE'), 'mail empty-message validation preserved');
const waSrc = readFileSync(join(process.cwd(), 'server/whatsappRoutes.ts'), 'utf8');
expect(waSrc.includes('export function registerWhatsappRoutes'), 'whatsapp registrar exported');
expect(waSrc.includes('awaiting_provider'), 'awaiting_provider honesty preserved');
const serverAfterWaMail = readFileSync(join(process.cwd(), 'server.ts'), 'utf8');
expect(!serverAfterWaMail.includes("app.get('/api/whatsapp/health'"), 'whatsapp routes removed from server.ts');
expect(!serverAfterWaMail.includes("app.get('/api/agentmail/health'"), 'agentmail routes removed from server.ts');
expect(serverAfterWaMail.includes('registerWhatsappRoutes(app,'), 'server registers whatsapp module');
expect(serverAfterWaMail.includes('registerAgentMailRoutes(app,'), 'server registers agentmail module');
expect(serverAfterWaMail.includes('const roomStore = new StoreSyncRoomStore'), 'room store wiring intact in server.ts');


// --- step 24: hardware routes module (verbatim guard block + route registration shape) ---
const hwSrc = readFileSync(join(process.cwd(), 'server/hardwareRoutes.ts'), 'utf8');
import { isPrivateOrLoopbackAddress } from '../server/hardwareRoutes.ts';
expect(isPrivateOrLoopbackAddress('127.0.0.1'), 'loopback allowed');
expect(isPrivateOrLoopbackAddress('::1'), 'IPv6 loopback allowed');
expect(isPrivateOrLoopbackAddress('::ffff:192.168.1.9'), 'mapped LAN address allowed');
expect(isPrivateOrLoopbackAddress('10.1.2.3'), '10/8 allowed');
expect(isPrivateOrLoopbackAddress('172.16.4.4'), '172.16/12 allowed');
expect(!isPrivateOrLoopbackAddress('172.32.4.4'), '172.32 is public');
expect(!isPrivateOrLoopbackAddress('8.8.8.8'), 'public address denied');
expect(!isPrivateOrLoopbackAddress(''), 'empty address denied');
expect(hwSrc.includes('export function registerHardwareRoutes'), 'hw registrar exported');
expect(hwSrc.includes('Hardware session token missing or invalid'), 'hw token guard message preserved');
expect(hwSrc.includes('Cross-site hardware request denied'), 'hw cross-site guard preserved');
expect(hwSrc.includes('Cross-origin hardware access denied'), 'hw cross-origin guard preserved');
expect(hwSrc.includes("app.post('/api/hardware/print-network'"), 'print route preserved');
expect(hwSrc.includes("app.post('/api/hardware/biometric-test'"), 'biometric route preserved');
expect(hwSrc.includes("app.post('/api/hardware/gate-test'"), 'gate route preserved');
expect(hwSrc.includes('timingSafeEqual'), 'hw timing-safe token compare preserved');
const serverAfterHw = readFileSync(join(process.cwd(), 'server.ts'), 'utf8');
expect(!serverAfterHw.includes("app.post('/api/hardware/print-network'"), 'hardware routes removed from server.ts');
expect(serverAfterHw.includes('registerHardwareRoutes(app,'), 'server registers hardware module');

// --- step 25: store-sync routes module (verbatim guard block + route registration shape) ---
const ssSrc = readFileSync(join(process.cwd(), 'server/storeSyncRoutes.ts'), 'utf8');
expect(ssSrc.includes('export function registerStoreSyncRoutes'), 'ss registrar exported');
expect(ssSrc.includes("app.post('/api/store-sync/pair'"), 'pair route preserved');
expect(ssSrc.includes("app.get('/api/store-sync/health'"), 'health route preserved');
expect(ssSrc.includes("app.get('/api/store-sync/state'"), 'state route preserved');
expect(ssSrc.includes("app.post('/api/store-sync/push'"), 'push route preserved');
expect(ssSrc.includes("app.post('/api/store-sync/sse-ticket'"), 'sse-ticket route preserved');
expect(ssSrc.includes("app.get('/api/store-sync/stream'"), 'stream route preserved');
expect(ssSrc.includes("app.get('/api/store-sync/public-menu'"), 'public-menu route preserved');
expect(ssSrc.includes("app.post('/api/store-sync/qr-order'"), 'qr-order route preserved');
expect(ssSrc.includes("app.get('/api/store-sync/qr-order-status'"), 'qr-order-status route preserved');
expect(ssSrc.includes('tracking token required for this order'), 'qr tracking-token guard preserved');
expect(ssSrc.includes('storeCode مطلوب'), 'public-menu validation message preserved');
expect(ssSrc.includes('SYNC_PIN_MAX_FAILURES = 5'), 'pin lockout constants preserved');
expect(ssSrc.includes('syncPinFailures'), 'pin failure map preserved');
const serverAfterSs = readFileSync(join(process.cwd(), 'server.ts'), 'utf8');
expect(!serverAfterSs.includes("app.post('/api/store-sync/push'"), 'store-sync routes removed from server.ts');
expect(serverAfterSs.includes('registerStoreSyncRoutes(app,'), 'server registers store-sync module');
expect(serverAfterSs.includes('registerEinvoiceRoutes(app);'), 'einvoice registration order preserved in server.ts');
expect(serverAfterSs.includes('const roomStore = new StoreSyncRoomStore'), 'room store wiring intact in server.ts');

// --- step 26: SaaS portal routes module (verbatim guard block + registration shape) ---
const saasSrc = readFileSync(join(process.cwd(), 'server/saasRoutes.ts'), 'utf8');
expect(saasSrc.includes('export function registerSaasRoutes'), 'saas registrar exported');
expect(saasSrc.includes("app.get('/api/saas/plans'"), 'plans route preserved');
expect(saasSrc.includes("app.post('/api/saas/checkout'"), 'checkout route preserved');
expect(saasSrc.includes("app.post('/api/saas/submit-transfer-proof'"), 'transfer-proof route preserved');
expect(saasSrc.includes("app.post('/api/saas/webhook/paymob'"), 'paymob webhook preserved');
expect(saasSrc.includes("app.get('/api/saas/device-status'"), 'device-status route preserved');
expect(saasSrc.includes("app.get('/api/saas/admin/overview'"), 'admin overview preserved');
expect(saasSrc.includes("app.post('/api/saas/admin/approve-payment'"), 'approve-payment preserved');
expect(saasSrc.includes("app.post('/api/saas/admin/device-status'"), 'admin device-status preserved');
expect(saasSrc.includes("app.post('/api/saas/admin/renew-device'"), 'renew-device preserved');
expect(saasSrc.includes('PAYMOB_HMAC_SECRET not configured'), 'paymob fail-closed message preserved');
expect(saasSrc.includes('_saas_portal.json'), 'saas store path preserved');
const serverAfterSaas = readFileSync(join(process.cwd(), 'server.ts'), 'utf8');
expect(!serverAfterSaas.includes("app.post('/api/saas/checkout'"), 'saas routes removed from server.ts');
expect(serverAfterSaas.includes('registerSaasRoutes(app,'), 'server registers saas module');
expect(serverAfterSaas.includes('const roomStore = new StoreSyncRoomStore'), 'room store wiring intact in server.ts');

// --- step 27: vault routes module (verbatim guard block + registration shape) ---
const vaultSrc = readFileSync(join(process.cwd(), 'server/vaultRoutes.ts'), 'utf8');
expect(vaultSrc.includes('export function registerVaultRoutes'), 'vault registrar exported');
expect(vaultSrc.includes("app.get('/api/license/public-key'"), 'public-key route preserved');
expect(vaultSrc.includes("app.get('/api/vault/status'"), 'vault status preserved');
expect(vaultSrc.includes("app.post('/api/vault/init-signing-key'"), 'init-signing-key preserved');
expect(vaultSrc.includes("app.get('/api/vault/core-bundle'"), 'core-bundle preserved');
expect(vaultSrc.includes("app.get('/api/vault/authority-console'"), 'authority-console preserved');
expect(vaultSrc.includes("app.get('/api/vault/private-key'"), 'private-key route preserved');
expect(vaultSrc.includes("app.post('/api/vault/issue-license'"), 'issue-license preserved');
expect(vaultSrc.includes("app.post('/api/vault/issue-unlock'"), 'issue-unlock preserved');
expect(vaultSrc.includes('مطلوب تسجيل دخول لعرض حالة مفتاح التوقيع'), 'public-key sign-in gate message preserved');
expect(vaultSrc.includes('DEFAULT_HESBA_PUBLIC_KEY_HEX'), 'pinned key compare preserved');
const serverAfterVault = readFileSync(join(process.cwd(), 'server.ts'), 'utf8');
expect(!serverAfterVault.includes("app.get('/api/license/public-key'"), 'vault routes removed from server.ts');
expect(serverAfterVault.includes('registerVaultRoutes(app,'), 'server registers vault module');
expect(serverAfterVault.includes('const signingKeyResolver = new SigningKeyResolver'), 'signing resolver wiring stays in server.ts');
// SECURITY (audit E-01): frontendServing passes { includeHardwareToken } based on LAN/loopback check.
expect(readFileSync(join(process.cwd(), 'server/frontendServing.ts'), 'utf8').includes('injectPublicKeyIntoHtml(transformed'), 'SPA public-key injection intact in frontend module');

// --- step 28: frontend serving module (verbatim guard block + registration shape) ---
const feSrc = readFileSync(join(process.cwd(), 'server/frontendServing.ts'), 'utf8');
expect(feSrc.includes('export function registerFrontendServing'), 'frontend registrar exported');
expect(feSrc.includes("app.get('/@vite/client'"), 'vite client route preserved');
expect(feSrc.includes("app.get('/owner-drive-sync'"), 'owner-drive-sync page preserved');
expect(feSrc.includes("app.get('/preview-erp'"), 'preview-erp page preserved');
expect(feSrc.includes("app.get('/owner-vault'"), 'owner-vault 404 preserved');
expect(feSrc.includes('express.static(distDir'), 'prod static serving preserved');
expect(feSrc.includes("app.get('*'"), 'prod SPA fallback preserved');
expect(feSrc.includes('return activeViteServer;'), 'vite handle returned for shutdown');
expect(feSrc.includes('HMR WebSocket disabled'), 'HMR-off patch preserved');
const serverAfterFe = readFileSync(join(process.cwd(), 'server.ts'), 'utf8');
expect(!serverAfterFe.includes("app.get('/@vite/client'"), 'frontend serving removed from server.ts');
expect(serverAfterFe.includes('registerFrontendServing(app,'), 'server registers frontend module');
expect(serverAfterFe.includes('const activeViteServer = registerFrontendServing(app,'), 'vite handle captured for graceful shutdown');
expect(serverAfterFe.includes('app.use(apiErrorHandler);'), 'api error handler still last in server.ts');
expect(serverAfterFe.includes("app.get('/api/health'"), 'health endpoint stays in server.ts bootstrap');

// --- step 29: KDS ready banner component (verbatim App.tsx JSX + rewired callbacks) ---
const bannerSrc = readFileSync(join(process.cwd(), 'src/components/KdsReadyBanner.tsx'), 'utf8');
expect(bannerSrc.includes('export function KdsReadyBanner'), 'banner component exported');
expect(bannerSrc.includes('طلب جاهز للاستلام'), 'banner title text preserved');
expect(bannerSrc.includes('تم التسليم للعميل'), 'delivered button label preserved');
expect(bannerSrc.includes('إخفاء التنبيه'), 'dismiss title preserved');
expect(bannerSrc.includes('onDelivered(kdsReadyBannerTicket.id);'), 'delivered callback invocation preserved');
expect(bannerSrc.includes('onDismiss();'), 'dismiss callback invocation preserved');
expect(bannerSrc.includes('if (!ticket) return null;'), 'null-ticket renders nothing');
const appAfterBanner = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
expect(!appAfterBanner.includes('طلب جاهز للاستلام'), 'banner JSX removed from App.tsx');
expect(appAfterBanner.includes('<KdsReadyBanner'), 'App renders banner component');
expect(appAfterBanner.includes("handleUpdateKdsStatus(ticketId, 'delivered')"), 'delivered wiring identical in App');
expect(appAfterBanner.includes('setKdsReadyBannerTicket(null)'), 'banner state stays in App');

// --- step 30: drawer payout modal extracted into pos/DrawerPayoutModal (verbatim) ---
const payoutSrc = readFileSync(join(process.cwd(), 'src/components/pos/DrawerPayoutModal.tsx'), 'utf8');
expect(payoutSrc.includes('export function DrawerPayoutModal'), 'payout component exported');
expect(payoutSrc.includes('مصروفات الدرج اليومية وتصحيح المبالغ المسجلة'), 'payout aria-label preserved');
expect(payoutSrc.includes('تأكيد الصرف وخصمه من الدرج'), 'payout submit label preserved');
expect(payoutSrc.includes("setPayoutError('يرجى كتابة بيان المصروف ومبلغ صحيح أكبر من صفر')"), 'payout validation error preserved');
expect(payoutSrc.includes("verifyPinInput(payoutPin, adminPin, 'admin')"), 'payout PIN check preserved');
expect(payoutSrc.includes('onEditDrawerPayout('), 'edit callback invocation preserved');
expect(payoutSrc.includes('onDeleteDrawerPayout('), 'delete callback invocation preserved');
expect(payoutSrc.includes('if (!isPayoutModalOpen) return null;'), 'closed renders nothing');
expect(payoutSrc.includes('useEffect'), 'open-error reset effect present');
const posSrc = readFileSync(join(process.cwd(), 'src/components/PosView.tsx'), 'utf8');
expect(!posSrc.includes('تأكيد الصرف وخصمه من الدرج'), 'payout JSX removed from PosView');
expect(!posSrc.includes('const handlePayoutSubmit'), 'payout handler removed from PosView');
expect(posSrc.includes("React.lazy(() => import('./pos/DrawerPayoutModal')"), 'payout module lazy-loaded');
expect(posSrc.includes('<DrawerPayoutModalLazy'), 'PosView renders payout module');
expect(posSrc.includes('const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);'), 'open state stays in PosView');
expect(posSrc.includes('onEditDrawerPayout={onEditDrawerPayout}'), 'edit callback wired through');

// --- step 31: salon bookings modal extracted into pos/SalonBookingsModal (verbatim) ---
const salonSrc = readFileSync(join(process.cwd(), 'src/components/pos/SalonBookingsModal.tsx'), 'utf8');
expect(salonSrc.includes('export function SalonBookingsModal'), 'salon bookings component exported');
expect(salonSrc.includes('export interface SalonAppointmentRecord'), 'salon record type exported');
expect(salonSrc.includes('دفتر حجوزات الصالون والعربون'), 'salon aria-label preserved');
expect(salonSrc.includes("newBookingDeposit"), 'new-booking form fields moved with modal');
expect(salonSrc.includes('onSaveAppointments([newEntry, ...salonAppointments])'), 'save callback invocation preserved');
expect(salonSrc.includes('onBookingToCart((prev) => ['), 'booking-to-cart callback preserved');
expect(salonSrc.includes('formatWhatsappPhoneIntl'), 'whatsapp formatter used in module');
expect(salonSrc.includes('if (!isSalonBookingsModalOpen) return null;'), 'closed renders nothing');
const posSrc31 = readFileSync(join(process.cwd(), 'src/components/PosView.tsx'), 'utf8');
expect(!posSrc31.includes('تسجيل العربون ('), 'salon bookings JSX removed from PosView');
expect(!posSrc31.includes('const [newBookingClient'), 'booking form state removed from PosView');
expect(posSrc31.includes("React.lazy(() => import('./pos/SalonBookingsModal')"), 'salon module lazy-loaded');
expect(posSrc31.includes('<SalonBookingsModalLazy'), 'PosView renders salon module');
expect(posSrc31.includes('onSaveAppointments={saveSalonAppointments}'), 'save callback wired through');
expect(posSrc31.includes("import type { SalonAppointmentRecord } from './pos/SalonBookingsModal';"), 'record type imported in PosView');

// --- step 32: QR self-orders inbox extracted into pos/QrOrdersInboxModal (verbatim) ---
const qrSrc = readFileSync(join(process.cwd(), 'src/components/pos/QrOrdersInboxModal.tsx'), 'utf8');
expect(qrSrc.includes('export function QrOrdersInboxModal'), 'QR inbox component exported');
expect(qrSrc.includes('طلبات QR الذاتية الواردة من العملاء'), 'QR aria-label preserved');
expect(qrSrc.includes("updateQrSelfOrderStatus(qr.id, 'sent_to_kitchen'"), 'approve-to-kitchen status call preserved');
expect(qrSrc.includes('onLoadQrToCart(repriced.verifiedItems, qr, qr.id)'), 'load-to-cart callback preserved');
expect(qrSrc.includes('validateAndRepriceQrOrderItems'), 'reprice validation preserved');
expect(qrSrc.includes('اعتماد وإرسال للمطبخ والطاولة'), 'approve button label preserved');
expect(qrSrc.includes('فتح في الكاشير للتحصيل'), 'load button label preserved');
expect(qrSrc.includes('if (!isQrOrdersModalOpen) return null;'), 'closed renders nothing');
const posSrc32 = readFileSync(join(process.cwd(), 'src/components/PosView.tsx'), 'utf8');
expect(!posSrc32.includes('اعتماد وإرسال للمطبخ والطاولة'), 'QR inbox JSX removed from PosView');
expect(posSrc32.includes("React.lazy(() => import('./pos/QrOrdersInboxModal')"), 'QR module lazy-loaded');
expect(posSrc32.includes('<QrOrdersInboxModalLazy'), 'PosView renders QR module');
expect(posSrc32.includes('onLoadQrToCart={(items, qr, qrId) => {'), 'load callback wired through');
expect(posSrc32.includes('onQrAlert={setQrOrderAlertMessage}'), 'alert callback wired through');

// --- step 33: salon commission modal extracted into pos/SalonCommissionModal (verbatim) ---
const commSrc = readFileSync(join(process.cwd(), 'src/components/pos/SalonCommissionModal.tsx'), 'utf8');
expect(commSrc.includes('export function SalonCommissionModal'), 'commission component exported');
expect(commSrc.includes('تصفية يومية وعمولات الكراسي والمختصين'), 'commission aria-label preserved');
expect(commSrc.includes('صافي الصالون'), 'shop-net label preserved');
expect(commSrc.includes('عمولة المختص ({salonCommissionPercent}%)'), 'commission percent label preserved');
expect(commSrc.includes('export interface SalonChairInfo'), 'chair info type exported');
expect(commSrc.includes('if (!isSalonCommissionModalOpen) return null;'), 'closed renders nothing');
const posSrc33 = readFileSync(join(process.cwd(), 'src/components/PosView.tsx'), 'utf8');
expect(!posSrc33.includes('تصفية يومية وعمولات الكراسي والمختصين'), 'commission JSX removed from PosView');
expect(posSrc33.includes("React.lazy(() => import('./pos/SalonCommissionModal')"), 'commission module lazy-loaded');
expect(posSrc33.includes('<SalonCommissionModalLazy'), 'PosView renders commission module');
expect(posSrc33.includes('menBarberChairs={menBarberChairs}'), 'chairs wired through');
expect(posSrc33.includes('onSalonCommissionPercentChange={setSalonCommissionPercent}'), 'percent setter wired through');

// --- step 34: variant picker modal extracted into pos/VariantPickerModal (verbatim IIFE) ---
const varSrc = readFileSync(join(process.cwd(), 'src/components/pos/VariantPickerModal.tsx'), 'utf8');
expect(varSrc.includes('export function VariantPickerModal'), 'variant picker component exported');
expect(varSrc.includes('إضافة للفاتورة'), 'confirm button label preserved');
expect(varSrc.includes('const liveUnitTotal = addMoney(baseVarPrice, modsSum);'), 'live price computation preserved');
expect(varSrc.includes('React.Dispatch<React.SetStateAction<Record<string, string[]>>>'), 'modifiers setter signature preserved');
expect(varSrc.includes('if (!variantPickerProduct) return null;'), 'closed renders nothing');
const posSrc34 = readFileSync(join(process.cwd(), 'src/components/PosView.tsx'), 'utf8');
expect(!posSrc34.includes('const liveUnitTotal = addMoney(baseVarPrice, modsSum);'), 'variant picker JSX removed from PosView');
expect(posSrc34.includes("React.lazy(() => import('./pos/VariantPickerModal')"), 'variant module lazy-loaded');
expect(posSrc34.includes('<VariantPickerModalLazy'), 'PosView renders variant module');
expect(posSrc34.includes('onConfirm={handleConfirmVariantPicker}'), 'confirm handler wired through');
expect(posSrc34.includes('onClose={() => setVariantPickerProduct(null)}'), 'close setter wired through');

// --- step 35: partial refund modal extracted into pos/PartialRefundModal (verbatim) ---
const posSrc35 = readFileSync(join(process.cwd(), 'src/components/PosView.tsx'), 'utf8');
const refundSrc = readFileSync(join(process.cwd(), 'src/components/pos/PartialRefundModal.tsx'), 'utf8');
expect(refundSrc.includes('export function PartialRefundModal'), 'refund modal component exported');
expect(refundSrc.includes('نظام المرتجع الجزئي والاستبدال الفوري'), 'refund aria-label preserved');
expect(refundSrc.includes('calculatePartialRefundTotals('), 'refund totals computation preserved');
expect(refundSrc.includes('onApplyPartialRefundRestock?.({'), 'restock callback invocation preserved');
expect(refundSrc.includes('openExchangeCreditFromRefund({'), 'exchange-credit opener preserved');
expect(refundSrc.includes("setRefundQuantities({ 0: 1 })"), 'open-reset quantities preserved');
expect(refundSrc.includes('initialRefundOrderId'), 'initial refund order id prop present');
expect(refundSrc.includes('if (!isPartialRefundOpen) return null;'), 'closed renders nothing');
expect(!posSrc35.includes('نظام المرتجع الجزئي والاستبدال الفوري'), 'refund JSX removed from PosView');
expect(!posSrc35.includes('const [refundQuantities'), 'refund form state removed from PosView');
expect(!posSrc35.includes('setRefundQuantities'), 'refund setters removed from PosView');
expect(posSrc35.includes("React.lazy(() => import('./pos/PartialRefundModal')"), 'refund module lazy-loaded');
expect(posSrc35.includes('<PartialRefundModalLazy'), 'PosView renders refund module');
expect(posSrc35.includes('onApplyPartialRefundRestock={onApplyPartialRefundRestock}'), 'restock callback wired through');
expect(posSrc35.includes('initialRefundOrderId={lastOrder?.id'), 'initial order id wired through');
expect(posSrc35.includes('const handleOpenRefundModal = () => {'), 'refund opener stays in PosView');

// --- step 36: cashier tools menu + held-orders modal extracted into pos/CashierToolsModals (verbatim) ---
const toolsSrc = readFileSync(join(process.cwd(), 'src/components/pos/CashierToolsModals.tsx'), 'utf8');
expect(toolsSrc.includes('export function CashierToolsMenu'), 'tools menu component exported');
expect(toolsSrc.includes('export function HeldOrdersModal'), 'held-orders component exported');
expect(toolsSrc.includes('أدوات وعمليات الكاشير السريعة'), 'tools aria-label preserved');
expect(toolsSrc.includes('الفواتير المعلقة مؤقتاً'), 'held aria-label preserved');
expect(toolsSrc.includes("setComboLoyaltyInitialTab('combos')") || toolsSrc.includes("onOpenComboLoyalty('combos')"), 'combo tab alias preserved');
expect(toolsSrc.includes('props.onToggleTouchMode()'), 'touch toggle wiring preserved');
expect(toolsSrc.includes('handleRestoreHeldOrder'), 'restore handler wired');
expect(toolsSrc.includes('if (!isMoreToolsOpen) return null;'), 'tools closed renders nothing');
expect(toolsSrc.includes('if (!showHeldOrdersModal) return null;'), 'held closed renders nothing');
const posSrc36 = readFileSync(join(process.cwd(), 'src/components/PosView.tsx'), 'utf8');
expect(!posSrc36.includes('تكبير بطاقات الأصناف للمس'), 'tools menu JSX removed from PosView');
expect(!posSrc36.includes('لا توجد فواتير معلقة حالياً'), 'held modal JSX removed from PosView');
expect(posSrc36.includes("React.lazy(() => import('./pos/CashierToolsModals')"), 'tools module lazy-loaded');
expect(posSrc36.includes('<CashierToolsMenuLazy'), 'PosView renders tools menu');
expect(posSrc36.includes('<HeldOrdersModalLazy'), 'PosView renders held modal');
expect(posSrc36.includes('onToggleTouchMode={() => setIsTouchModeLarge((prev) => !prev)}'), 'touch toggle wired through');
expect(posSrc36.includes('onRestoreHeldOrder={handleRestoreHeldOrder}'), 'restore handler wired through');
expect(posSrc36.includes('const [isMoreToolsOpen, setIsMoreToolsOpen]'), 'tools open state stays in PosView');
expect(posSrc36.includes('const [showHeldOrdersModal, setShowHeldOrdersModal]'), 'held open state stays in PosView');

// --- step 37: sector hub panel + salon stylist strip extracted into pos/SectorHubPanel (verbatim) ---
const hubSrc37 = readFileSync(join(process.cwd(), 'src/components/pos/SectorHubPanel.tsx'), 'utf8');
expect(hubSrc37.includes('export function SectorHubPanel'), 'sector hub panel exported');
expect(hubSrc37.includes('export function SalonStylistStrip'), 'salon strip exported');
expect(hubSrc37.includes('لوحة خدمات وأدوات النشاط التخصصي'), 'hub header preserved');
expect(hubSrc37.includes('حجوزات العرسان والعربون'), 'salon bookings label preserved');
expect(hubSrc37.includes('عمولات الكراسي'), 'commission button preserved');
expect(hubSrc37.includes('if (!isSpecialHubOpen || !hasSpecialSectorHub) return null;'), 'hub closed renders nothing');
expect(hubSrc37.includes('if (!isVisible) return null;'), 'strip hidden renders nothing');
const posSrc37 = readFileSync(join(process.cwd(), 'src/components/PosView.tsx'), 'utf8');
expect(!posSrc37.includes('لوحة خدمات وأدوات النشاط التخصصي'), 'hub JSX removed from PosView');
expect(!posSrc37.includes("businessType === 'beauty_salon' && (() => {"), 'salon IIFE removed from PosView');
expect(posSrc37.includes("React.lazy(() => import('./pos/SectorHubPanel')"), 'hub module lazy-loaded');
expect(posSrc37.includes('<SectorHubPanelLazy'), 'PosView renders hub panel');
expect(posSrc37.includes('<SalonStylistStripLazy'), 'PosView renders salon strip');
expect(posSrc37.includes('const handleAddQuickItemToCart = (params: QuickItemInput) => {'), 'quick-item handler stays in PosView');
// AUDIT H-09: the handler no longer fabricates a product; the "unknown cost, never a guessed
// margin" rule moved into the pure builder and must still hold there.
const quickItemSrc = readFileSync(join(process.cwd(), 'src/services/quickItemService.ts'), 'utf8');
expect(quickItemSrc.includes('costEstimated: true'), 'unknown-cost flag preserved in quick item');
expect(!posSrc37.includes('stock: 999'), 'no phantom 999 stock in the quick-item path');
expect(posSrc37.includes('onOpenBookings={() => setIsSalonBookingsModalOpen(true)}'), 'bookings opener wired through');

// --- step 38: global alerts + factory-PIN gate extracted into components/GlobalAlerts (verbatim) ---
const gaSrc = readFileSync(join(process.cwd(), 'src/components/GlobalAlerts.tsx'), 'utf8');
expect(gaSrc.includes('export function GlobalAlerts'), 'global alerts exported');
expect(gaSrc.includes('export function FactoryPinGate'), 'factory pin gate exported');
expect(gaSrc.includes('إغلاق تنبيه التخزين'), 'storage alert label preserved');
expect(gaSrc.includes('تعذر تحديث المزامنة السحابية'), 'sync alert text preserved');
expect(gaSrc.includes('طباعة بون المطبخ'), 'kitchen reprint button preserved');
expect(gaSrc.includes('تأمين رموز الدخول الافتراضية'), 'pin gate title preserved');
// AUDIT M-14: the gate now personalises every role that still ships a factory code, so the
// submit label and the "nothing may stay on a shipped code" guard changed shape but not intent.
expect(gaSrc.includes('حفظ وتأمين الرموز'), 'pin gate submit preserved');
expect(gaSrc.includes('needsManager') && gaSrc.includes('needsCashier'), 'owner-decision guard preserved');
expect(gaSrc.includes('onSubmitManagerPin'), 'manager PIN is hardened by the gate');
const appSrc38 = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
expect(!appSrc38.includes('إغلاق تنبيه التخزين'), 'alerts JSX removed from App');
expect(!appSrc38.includes('تأمين رموز الدخول الافتراضية'), 'pin gate JSX removed from App');
expect(!appSrc38.includes('const [forcePinSetupInput'), 'pin form state removed from App');
expect(appSrc38.includes("React.lazy(() => import('./components/GlobalAlerts')"), 'alerts module lazy-loaded');
expect(appSrc38.includes('<GlobalAlertsLazy'), 'App renders global alerts');
expect(appSrc38.includes('<FactoryPinGateLazy'), 'App renders pin gate');
expect(appSrc38.includes('onDismissStorage={() => setStorageWriteError(null)}'), 'storage dismiss wired through');
expect(appSrc38.includes('onHardened={() => { markInitialPinHardened();'), 'hardened callback wired through');

// --- step 39: app-level modal wiring extracted into components/AppModals (verbatim) ---
const amSrc = readFileSync(join(process.cwd(), 'src/components/AppModals.tsx'), 'utf8');
expect(amSrc.includes('export function AppModals'), 'app modals exported');
expect(amSrc.includes('<ThermalReceiptModal'), 'thermal receipt wired in module');
expect(amSrc.includes('<ShiftClosingModal'), 'shift closing wired in module');
expect(amSrc.includes('<BarcodeScannerModal'), 'barcode scanner wired in module');
expect(amSrc.includes('<SmartQrMenuModal'), 'qr menu wired in module');
expect(amSrc.includes('<DeviceSetupWizardModal'), 'setup wizard wired in module');
expect(amSrc.includes('onSubmitCustomerQrOrder: (order: Order)'), 'qr submit keeps Order type');
expect(amSrc.includes('handleOrderCompleted'), 'qr submit routes through order completion');
const appSrc39 = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
expect(appSrc39.includes("React.lazy(() => import('./components/AppModals')"), 'app modals lazy-loaded');
expect(appSrc39.includes('<AppModalsLazy'), 'App renders app modals');
expect(appSrc39.includes('shiftExpenses={shiftDrawerExpenses}'), 'shift expenses wired through');
expect(appSrc39.includes('items: qrOrder.items,'), 'qr invoice carries items');

// --- step 40: operations views (tables/delivery/kds) extracted into components/OperationsViews (verbatim) ---
const ovSrc = readFileSync(join(process.cwd(), 'src/components/OperationsViews.tsx'), 'utf8');
expect(ovSrc.includes('export function OperationsViews'), 'operations views exported');
expect(ovSrc.includes('<TablesView'), 'tables view wired in module');
expect(ovSrc.includes('<DeliveryView'), 'delivery view wired in module');
expect(ovSrc.includes('<KdsView'), 'kds view wired in module');
expect(ovSrc.includes('onUpdateTicketStatus'), 'kds status callback preserved');
const appSrc40 = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
expect(appSrc40.includes("React.lazy(() => import('./components/OperationsViews')"), 'operations views lazy-loaded');
expect(appSrc40.includes('<OperationsViewsLazy'), 'App renders operations views');
expect(!appSrc40.includes('<TablesView'), 'tables JSX removed from App');
expect(!appSrc40.includes('<DeliveryView'), 'delivery JSX removed from App');
expect(!appSrc40.includes('<KdsView'), 'kds JSX removed from App');

// --- step 41: management views (dashboard + inventory) extracted into components/ManagementViews (verbatim) ---
const mvSrc = readFileSync(join(process.cwd(), 'src/components/ManagementViews.tsx'), 'utf8');
expect(mvSrc.includes('export function ManagementViews'), 'management views exported');
expect(mvSrc.includes('<DashboardView'), 'dashboard wired in module');
expect(mvSrc.includes('<InventoryView'), 'inventory wired in module');
expect(mvSrc.includes('onOpenQrMenuModal'), 'qr opener callback preserved');
const appSrc41 = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
expect(appSrc41.includes("React.lazy(() => import('./components/ManagementViews')"), 'management views lazy-loaded');
expect(appSrc41.includes('<ManagementViewsLazy'), 'App renders management views');
expect(!appSrc41.includes('<DashboardView'), 'dashboard JSX removed from App');
expect(!appSrc41.includes('<InventoryView'), 'inventory JSX removed from App');

// --- step 42: finance views (wholesale/suppliers/expenses) extracted into components/FinanceViews (verbatim) ---
const fvSrc = readFileSync(join(process.cwd(), 'src/components/FinanceViews.tsx'), 'utf8');
expect(fvSrc.includes('export function FinanceViews'), 'finance views exported');
expect(fvSrc.includes('<WholesaleView'), 'wholesale wired in module');
expect(fvSrc.includes('<SuppliersView'), 'suppliers wired in module');
expect(fvSrc.includes('<ExpensesView'), 'expenses wired in module');
const appSrc42 = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
expect(appSrc42.includes("React.lazy(() => import('./components/FinanceViews')"), 'finance views lazy-loaded');
expect(appSrc42.includes('<FinanceViewsLazy'), 'App renders finance views');
expect(!appSrc42.includes('<WholesaleView'), 'wholesale JSX removed from App');
expect(!appSrc42.includes('<SuppliersView'), 'suppliers JSX removed from App');
expect(!appSrc42.includes('<ExpensesView'), 'expenses JSX removed from App');

// --- step 43: admin views (staff/reports/permissions/about) extracted into components/AdminViews (verbatim) ---
const avSrc = readFileSync(join(process.cwd(), 'src/components/AdminViews.tsx'), 'utf8');
expect(avSrc.includes('export function AdminViews'), 'admin views exported');
expect(avSrc.includes('<StaffView'), 'staff wired in module');
expect(avSrc.includes('<ReportsView'), 'reports wired in module');
expect(avSrc.includes('<PermissionsView'), 'permissions wired in module');
expect(avSrc.includes('<AboutSoftwareView'), 'about wired in module');
const appSrc43 = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
expect(appSrc43.includes("React.lazy(() => import('./components/AdminViews')"), 'admin views lazy-loaded');
expect(appSrc43.includes('<AdminViewsLazy'), 'App renders admin views');
expect(!appSrc43.includes('<StaffView'), 'staff JSX removed from App');
expect(!appSrc43.includes('<ReportsView'), 'reports JSX removed from App');
expect(!appSrc43.includes('<PermissionsView'), 'permissions JSX removed from App');
expect(!appSrc43.includes('<AboutSoftwareView'), 'about JSX removed from App');

// --- step 44: app top bar (trial banner + header + mobile nav) extracted into components/AppTopBar (verbatim) ---
const tbSrc = readFileSync(join(process.cwd(), 'src/components/AppTopBar.tsx'), 'utf8');
expect(tbSrc.includes('export function AppTopBar'), 'top bar exported');
expect(tbSrc.includes('<Header'), 'header wired in module');
expect(tbSrc.includes('<Navigation'), 'navigation wired in module');
expect(tbSrc.includes('Unified Top Sticky Bar'), 'sticky bar comment preserved');
const appSrc44 = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
expect(appSrc44.includes("React.lazy(() => import('./components/AppTopBar')"), 'top bar lazy-loaded');
expect(appSrc44.includes('<AppTopBarLazy'), 'App renders top bar');
expect(!appSrc44.includes('<Header'), 'header JSX removed from App');

// --- step 45: PosView host wiring extracted into components/PosViewHost (verbatim) ---
const phSrc = readFileSync(join(process.cwd(), 'src/components/PosViewHost.tsx'), 'utf8');
expect(phSrc.includes('export function PosViewHost'), 'pos host exported');
expect(phSrc.includes('<PosView'), 'PosView rendered in host');
const appSrc45 = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
expect(appSrc45.includes('وضع نقطة البيع المباشر'), 'direct-mode banner preserved in App');
expect(appSrc45.includes("React.lazy(() => import('./components/PosViewHost')"), 'pos host lazy-loaded');
expect(appSrc45.includes('<PosViewHostLazy'), 'App renders pos host');
expect(appSrc45.includes('onUpdateOrderPaymentMethod={(orderId, newPaymentMethod) => {'), 'payment-method inline logic stays in App verbatim');
expect(!appSrc45.includes(String.fromCharCode(60)+'PosView'+String.fromCharCode(10)), 'direct PosView JSX removed from App');

// --- step 46: checkout finalization extracted into pos/usePosFinalize hook (verbatim) ---
const ufSrc = readFileSync(join(process.cwd(), 'src/components/pos/usePosFinalize.ts'), 'utf8');
expect(ufSrc.includes('export function usePosFinalize'), 'finalize hook exported');
expect(ufSrc.includes('executeAtomicSale'), 'atomic sale preserved in hook');
expect(ufSrc.includes('claimFinalizedInvoiceId'), 'invoice-id claim preserved in hook');
expect(ufSrc.includes('export interface UsePosFinalizeDeps'), 'deps contract exported');
const posSrc46 = readFileSync(join(process.cwd(), 'src/components/PosView.tsx'), 'utf8');
expect(posSrc46.includes('usePosFinalize({'), 'PosView calls finalize hook');
expect(!posSrc46.includes('const finalizeOrderCreation = (overridePaymentMethod'), 'inline finalize removed from PosView');
expect(!posSrc46.includes('const isFinalizingOrderRef'), 're-entrancy ref moved to hook');

// --- step 47: split-by-items payment extracted into pos/usePosSplitPayment hook (verbatim) ---
const spSrc = readFileSync(join(process.cwd(), 'src/components/pos/usePosSplitPayment.ts'), 'utf8');
expect(spSrc.includes('export function usePosSplitPayment'), 'split hook exported');
expect(spSrc.includes('executeSplitItemsSale'), 'split sale preserved in hook');
expect(spSrc.includes('getCartItemLineKey'), 'line-key subtraction preserved in hook');
const posSrc47 = readFileSync(join(process.cwd(), 'src/components/PosView.tsx'), 'utf8');
expect(posSrc47.includes('usePosSplitPayment({'), 'PosView calls split hook');
expect(!posSrc47.includes('const handleConfirmSplitByItemsPayment = ({'), 'inline split removed from PosView');

// --- step 48: inventory wastage log extracted into inventory/useInventoryWastage hook (verbatim) ---
const iwSrc = readFileSync(join(process.cwd(), 'src/components/inventory/useInventoryWastage.ts'), 'utf8');
expect(iwSrc.includes('export function useInventoryWastage'), 'wastage hook exported');
expect(iwSrc.includes('handleRecordWastageSubmit'), 'wastage submit preserved in hook');
expect(iwSrc.includes('buildInitialWastageHistory'), 'wastage history builder preserved in hook');
const invSrc48 = readFileSync(join(process.cwd(), 'src/components/InventoryView.tsx'), 'utf8');
expect(invSrc48.includes('useInventoryWastage({'), 'InventoryView calls wastage hook');
expect(!invSrc48.includes('const [wasteProductId, setWasteProductId]'), 'wastage state removed from InventoryView');

// --- step 49: reports owner-email state extracted into reports/useReportsEmail hook (verbatim) ---
const reSrc = readFileSync(join(process.cwd(), 'src/components/reports/useReportsEmail.ts'), 'utf8');
expect(reSrc.includes('export function useReportsEmail'), 'reports email hook exported');
expect(reSrc.includes('bunni_owner_alert_email'), 'owner email storage key preserved');
expect(reSrc.includes('handleSaveEmail'), 'email save handler preserved in hook');
const repSrc49 = readFileSync(join(process.cwd(), 'src/components/ReportsView.tsx'), 'utf8');
expect(repSrc49.includes('useReportsEmail({ initialOwnerEmail })'), 'ReportsView calls email hook');
expect(!repSrc49.includes("const [ownerEmail, setOwnerEmail]"), 'owner email state removed from ReportsView');

// --- step 50: reports alert dispatch extracted into reports/useReportsDispatch hook (verbatim) ---
const rdSrc = readFileSync(join(process.cwd(), 'src/components/reports/useReportsDispatch.ts'), 'utf8');
expect(rdSrc.includes('export function useReportsDispatch'), 'dispatch hook exported');
expect(rdSrc.includes('handleDispatchAlertEmail'), 'dispatch handler preserved in hook');
expect(rdSrc.includes('formsubmit.co'), 'owner email endpoint preserved in hook');
const repSrc50 = readFileSync(join(process.cwd(), 'src/components/ReportsView.tsx'), 'utf8');
expect(repSrc50.includes('useReportsDispatch({'), 'ReportsView calls dispatch hook');
expect(!repSrc50.includes('const handleDispatchAlertEmail = async'), 'inline dispatch removed from ReportsView');

// --- step 51: reports CSV export extracted into reports/useReportsExport hook (verbatim) ---
const rxSrc = readFileSync(join(process.cwd(), 'src/components/reports/useReportsExport.ts'), 'utf8');
expect(rxSrc.includes('export function useReportsExport'), 'export hook exported');
expect(rxSrc.includes('exportToExcel'), 'export handler preserved in hook');
expect(rxSrc.includes('downloadCsvFile'), 'csv download preserved in hook');
const repSrc51 = readFileSync(join(process.cwd(), 'src/components/ReportsView.tsx'), 'utf8');
expect(repSrc51.includes('useReportsExport({ filteredOrders })'), 'ReportsView calls export hook');
expect(!repSrc51.includes('const exportToExcel = () => {'), 'inline export removed from ReportsView');

// --- step 52: App delivery-customers handlers extracted into useAppDeliveryCustomers hook (verbatim) ---
import { useAppDeliveryCustomers } from '../src/hooks/useAppDeliveryCustomers.ts';
expect(typeof useAppDeliveryCustomers === 'function', 'useAppDeliveryCustomers is a function');
const dcSrc = readFileSync(join(process.cwd(), 'src/hooks/useAppDeliveryCustomers.ts'), 'utf8');
expect(dcSrc.includes('const handleSaveDeliveryCustomer'), 'save delivery customer handler lives in the hook');
expect(dcSrc.includes('const handleImportDeliveryCustomers'), 'import delivery customer handler lives in the hook');
expect(dcSrc.includes('const handleStartOrderForDeliveryCustomer'), 'start order handler lives in the hook');
expect(dcSrc.includes('c.phone === customer.phone'), 'upsert matches by phone');
expect(dcSrc.includes("setActiveTab('pos')"), 'start order switches to POS tab');
expect(dcSrc.includes('return { handleSaveDeliveryCustomer, handleImportDeliveryCustomers, handleStartOrderForDeliveryCustomer };'), 'hook returns all three handlers');
const appDc = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
expect(!appDc.includes('const handleSaveDeliveryCustomer = (customer'), 'save handler removed from App.tsx');
expect(appDc.includes('useAppDeliveryCustomers({'), 'App calls the delivery customers hook');
expect(appDc.includes("from './hooks/useAppDeliveryCustomers'"), 'App imports the delivery customers hook');

if (failures.length > 0) {
  console.error('phase7 split guard FAILED (' + failures.length + '):');
  for (const f of failures) console.error(' - ' + f);
  process.exit(1);
}
console.log('phase7 split guard: all checks passed (ids + LAN allowlist + SaaS plans)');
