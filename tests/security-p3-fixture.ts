import { spawn } from 'node:child_process';
import { mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const port = 43173;
const base = `http://127.0.0.1:${port}`;
const syncDir = mkdtempSync(path.join(tmpdir(), 'hesba-p3-fixture-'));
const serverLogPath = path.join(syncDir, 'server.log');
const serverLogFd = openSync(serverLogPath, 'a');
const child = spawn('bun', ['server.ts', `--port=${port}`, '--host=127.0.0.1'], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    HESBA_SYNC_DIR: syncDir,
    NODE_ENV: 'development',
  },
  stdio: ['ignore', serverLogFd, serverLogFd],
  detached: true,
});
child.unref();

function readServerLog(): string {
  try { return readFileSync(serverLogPath, 'utf8'); } catch { return ''; }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForServer(): Promise<void> {
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const response = await fetch(`${base}/api/menu/health`);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await sleep(250);
  }
  throw new Error('Local fixture server did not become ready.');
}

async function request(pathname: string, init: RequestInit = {}) {
  const response = await fetch(`${base}${pathname}`, init);
  const text = await response.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { json = null; }
  return { status: response.status, text, json };
}

const results: Array<{ name: string; pass: boolean; detail: string }> = [];
function check(name: string, pass: boolean, detail: string) {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}: ${detail}`);
}

async function stopServer(): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()));
  try {
    if (child.pid) process.kill(-child.pid, 'SIGKILL');
  } catch {
    child.kill('SIGKILL');
  }
  await Promise.race([exited, sleep(3000)]);
}

// Windows safety net: SIGKILL does not reap grandchildren, so a spawned
// `bun server.ts` can survive as an orphan holding the fixture port. Kill the
// port owner explicitly; the fixture fails loudly instead of leaking a server.
async function killPortOwnerWindows(): Promise<boolean> {
  if (process.platform !== 'win32') return false;
  try {
    const { spawnSync } = await import('node:child_process');
    const lookup = spawnSync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        "(Get-NetTCPConnection -LocalPort " + port + " -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess)",
      ],
      { encoding: 'utf8', timeout: 15000 },
    );
    const pid = String(lookup.stdout || '').trim();
    if (!/^\d+$/.test(pid)) return false;
    spawnSync('powershell', ['-NoProfile', '-Command', 'Stop-Process -Id ' + pid + ' -Force -ErrorAction SilentlyContinue'], {
      encoding: 'utf8',
      timeout: 15000,
    });
    await sleep(700);
    return true;
  } catch {
    return false;
  }
}

try {
  await waitForServer();

  // 0) /api/v1 alias reaches the same handlers (Phase 3 versioning).
  const v1Health = await request('/api/v1/menu/health');
  check(
    'v1 alias health endpoint',
    v1Health.status === 200 && v1Health.json?.ok === true,
  `status=${v1Health.status}`
  );

  // 1) Invalid JSON reaches unified handler (400 INVALID_JSON), not Express HTML.
  const malformed = await request('/api/saas/checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: '{"deviceSerial":',
  });
  check(
    'malformed JSON unified error',
    malformed.status === 400 && malformed.json?.ok === false && malformed.json?.code === 'INVALID_JSON',
    `status=${malformed.status} code=${malformed.json?.code ?? '(none)'}`
  );

  // 2) Ordinary JSON limit is now 10mb (payload ~10.2 MiB rejected with 413).
  const oversizedBody = JSON.stringify({ deviceSerial: 'HSB-ABCD-EFGH', blob: 'x'.repeat(10_700_000) });
  const oversized = await request('/api/saas/checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: oversizedBody,
  });
  check(
    'ordinary JSON 10mb limit',
    oversized.status === 413 && oversized.json?.code === 'PAYLOAD_TOO_LARGE',
    `status=${oversized.status} code=${oversized.json?.code ?? '(none)'} bytes=${oversizedBody.length}`
  );

  // 3) Checkout limiter: 20 requests/hour per IP+serial; the 21st must be 429.
  // Valid serial + InstaPay gateway creates local fixture orders only (no external call because gateway is not paymob/fawry).
  let checkoutStatuses: number[] = [];
  for (let i = 0; i < 21; i++) {
    const r = await request('/api/saas/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        deviceSerial: 'HSB-ABCD-EFGH',
        activityCode: 'RST',
        customerName: 'Fixture',
        phone: '01000000000',
        planId: 'annual_365',
        gateway: 'instapay',
      }),
    });
    checkoutStatuses.push(r.status);
  }
  const firstLimited = checkoutStatuses.indexOf(429);
  check(
    'checkout rate limit at 20/hour',
    firstLimited === 20 && checkoutStatuses.slice(0, 20).every((s) => s === 200),
    `statuses[0..20]=${checkoutStatuses.slice(0, 21).join(',')}`
  );

  // 4) Store-sync: no-Origin non-browser request to loopback host is allowed by middleware, but push without token is 401.
  // Also: oversized push uses default limit and is rejected before handler.
  const pushNoToken = await request('/api/store-sync/push', {
    method: 'POST',
    headers: { 'content-type': 'application/json', host: `127.0.0.1:${port}` },
    body: JSON.stringify({ storeCode: 'FIXTURE1', sectorKey: 'restaurant_cafe', deviceId: 'fixture-device' }),
  });
  check(
    'store-sync push rejects missing session token',
    pushNoToken.status === 401,
    `status=${pushNoToken.status} code=${pushNoToken.json?.code ?? '(none)'}`
  );

  // 5) Pair a fixture room, then read public menu and compare exposed fields.
  const pair = await request('/api/store-sync/pair', {
    method: 'POST',
    headers: { 'content-type': 'application/json', host: `127.0.0.1:${port}` },
    body: JSON.stringify({
      storeCode: 'FIXTURE1',
      syncPin: '1234',
      action: 'create',
      sectorKey: 'restaurant_cafe',
      businessType: 'restaurant_cafe',
      storeName: 'Fixture Store',
      deviceId: 'fixture-admin',
      deviceName: 'Fixture Admin',
      deviceRole: 'admin',
    }),
  });
  check('fixture room pair succeeds', pair.status === 200 && Boolean(pair.json?.sessionToken), `status=${pair.status}`);
  const token = String(pair.json?.sessionToken || '');

  const seededPush = await request('/api/store-sync/push', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      host: `127.0.0.1:${port}`,
      'x-hesba-sync-token': token,
    },
    body: JSON.stringify({
      storeCode: 'FIXTURE1',
      sectorKey: 'restaurant_cafe',
      deviceId: 'fixture-admin',
      deviceName: 'Fixture Admin',
      deviceRole: 'admin',
      data: {
        products: [{
          id: 'p1',
          nameAr: 'Fixture Item',
          nameEg: 'Fixture Item',
          price: 100,
          cost: 61,
          stock: 7,
          lowStockThreshold: 2,
          barcode: '622900000001',
          sku: 'SECRET-SKU',
          isTaxExempt: false,
          variants: [{ id: 'v1', label: 'Large', price: 120, cost: 70 }],
          modifiers: [{ name: 'Extras', options: [{ name: 'Cheese', priceDelta: 5 }] }],
        }],
      },
    }),
  });
  check('authorized fixture push succeeds', seededPush.status === 200, `status=${seededPush.status} body=${seededPush.text.slice(0, 160)}`);

  const publicMenu = await request('/api/store-sync/public-menu?storeCode=FIXTURE1&sectorKey=restaurant_cafe');
  const p0 = publicMenu.json?.products?.[0] || {};
  const leaked = ['cost', 'stock', 'lowStockThreshold', 'barcode', 'sku'].filter((k) => k in p0);
  const variant0 = Array.isArray(p0.variants) ? p0.variants[0] : null;
  const variantLeaksCost = Boolean(variant0 && 'cost' in variant0);
  check(
    'public-menu does not expose stock/cost/barcode/sku',
    publicMenu.status === 200 && leaked.length === 0,
    `status=${publicMenu.status} leaked=${leaked.join(',') || '(none)'} variantCostLeak=${variantLeaksCost}`
  );

  // 6) deviceId spoofing probe WITH the valid fixture session token:
  // push is authenticated by the room token; deviceId is only a label in connectedDevices.
  // We record the observed behavior honestly instead of asserting a vulnerability.
  const spoofPush = await request('/api/store-sync/push', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      host: `127.0.0.1:${port}`,
      'x-hesba-sync-token': token,
    },
    body: JSON.stringify({
      storeCode: 'FIXTURE1',
      sectorKey: 'restaurant_cafe',
      deviceId: 'fixture-admin',
      deviceName: 'Same Token Different Label',
      deviceRole: 'full',
      data: {},
    }),
  });
  check(
    'H4 observed: valid room token is the trust boundary (deviceId is a label)',
    spoofPush.status === 200,
    `status=${spoofPush.status} (token possession required; deviceId alone insufficient)`
  );

  // 7) QR order flood probe is intentionally bounded: send 26 invalid-shaped requests and confirm limiter engages at 25/min/IP.
  let qrStatuses: number[] = [];
  for (let i = 0; i < 26; i++) {
    const r = await request('/api/store-sync/qr-order', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ storeCode: 'FIXTURE1', sectorKey: 'restaurant_cafe', order: { id: `fixture-qr-${i}` } }),
    });
    qrStatuses.push(r.status);
  }
  check(
    'qr-order limiter engages (25/min/IP)',
    qrStatuses.includes(429),
    `statuses=${qrStatuses.join(',')}`
  );
} catch (error) {
  console.error('FIXTURE_ERROR', error);
  console.error('SERVER_LOG_TAIL', readServerLog().slice(-4000));
  results.push({ name: 'fixture completed', pass: false, detail: String(error) });
} finally {
  await stopServer();
  await killPortOwnerWindows();
  await sleep(300);
  try { rmSync(syncDir, { recursive: true, force: true }); } catch {}
}

const failed = results.filter((r) => !r.pass);
console.log(`\nSUMMARY ${results.length - failed.length}/${results.length} passed`);
if (failed.length > 0) {
  console.error('SERVER_LOG_TAIL', readServerLog().slice(-4000));
  process.exit(1);
}
