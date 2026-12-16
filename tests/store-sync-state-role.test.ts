/**
 * Store-sync read-side role scoping (audit H-02).
 *
 * /state and the /push 409-conflict body used to return the whole room to any valid token,
 * so a KDS/POS device could read staff, receipt configuration and financial keys it is not
 * allowed to write. Source guards: the role comes from the token binding (never a client
 * claim), legacy tokens without one default to 'pos', and both read paths filter.
 * Run with: bun tests/store-sync-state-role.test.ts
 */
import { readFileSync } from 'node:fs';
import { createSuite } from './support';

const suite = createSuite('store-sync state role filter (audit H-02)');
const { test, assertEqual } = suite;

const source = readFileSync(new URL('../server/storeSyncRoutes.ts', import.meta.url), 'utf8');

test('/state resolves the token-bound role and filters the room data', () => {
  const stateRoute = source.split("app.get('/api/store-sync/state'")[1]?.split("app.post('/api/store-sync/push'")[0] || '';
  assertEqual(stateRoute.length > 0, true, 'state route found');
  assertEqual(
    stateRoute.includes('resolveBoundSyncRole(room, getPresentedSyncToken(req))'),
    true,
    '/state role comes from the presented token binding'
  );
  assertEqual(
    stateRoute.includes('filterSyncDataForRole(room.data || {}, readerRole)'),
    true,
    '/state filters room data by reader role'
  );
  assertEqual(stateRoute.includes('data: room.data || {}'), false, '/state no longer returns raw room data');
});

test('the /push 409 conflict body is filtered to the pushing role', () => {
  assertEqual(
    source.includes('data: filterSyncDataForRole(outcome.data, deviceRole)'),
    true,
    'conflict body filtered by deviceRole'
  );
  assertEqual(
    source.includes('data: outcome.data,'),
    false,
    'conflict body no longer returns raw server data'
  );
});

test('legacy tokens without a binding default to pos, never full', () => {
  const resolver = source.split('const resolveBoundSyncRole')[1]?.split('const filterSyncDataForRole')[0] || '';
  assertEqual(resolver.length > 0, true, 'resolver found');
  assertEqual(resolver.includes("return requestedRole === 'kds' ? 'kds' : 'pos'"), true, 'unbound token defaults to pos');
  const fallback = resolver.split("return requestedRole === 'kds' ? 'kds' : 'pos'")[1]?.split(';')[0] || '';
  assertEqual(fallback.includes("'full'"), false, 'resolver fallback never grants full from an unbound token');
});

test('protected key sets match the write-side protections', () => {
  for (const key of ['employees', 'receiptSettings', 'suppliers', 'wholesaleCustomers', 'drivers', 'expenses', 'zReports', 'pairedDevices']) {
    assertEqual(source.includes(`'${key}'`), true, `protected key ${key} declared`);
  }
  assertEqual(
    source.includes('const protectedKeysForRole = protectedKeysForSyncRole(deviceRole)'),
    true,
    '/push write protection reads the shared role-protected sets'
  );
});

suite.run();
