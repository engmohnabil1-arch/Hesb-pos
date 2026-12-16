// Printer Lab guard (packaging phase): subnet discovery must never become a general port scanner,
// and the raw-print bridge must exist in the shipped shell on both sides of the IPC boundary.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parsePrivateSubnetPrefix } from '../server/hardwareRoutes.ts';

const failures: string[] = [];
function expect(cond: boolean, msg: string) {
  if (!cond) failures.push(msg);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative: string) => fs.readFileSync(path.join(ROOT, relative), 'utf8');

// --- discovery stays inside the shop's own private network ---
for (const good of ['192.168.1', '10.0.0', '172.20.5', '169.254.10']) {
  expect(parsePrivateSubnetPrefix(good) === good, 'private subnet rejected: ' + good);
}
for (const bad of ['8.8.8', '127.0.0', '192.169.1', '172.32.0', '1.2.3.4', '', 'abc', '192.168.1.1']) {
  expect(parsePrivateSubnetPrefix(bad) === null, 'non-private subnet accepted: ' + bad);
}
expect(parsePrivateSubnetPrefix(' 192.168.2 ') === '192.168.2', 'surrounding spaces should be trimmed');
expect(parsePrivateSubnetPrefix('192.168.999') === null, 'octet above 255 must be rejected');

// --- the routes exist and are mounted behind the hardware gate ---
const hardwareRoutes = read('server/hardwareRoutes.ts');
expect(hardwareRoutes.includes("'/api/hardware/probe'"), 'probe route missing');
expect(hardwareRoutes.includes("'/api/hardware/scan'"), 'scan route missing');
expect(hardwareRoutes.includes('PRINTER_LAB_MAX_HOSTS'), 'host cap missing');
expect(hardwareRoutes.includes('PRINTER_LAB_CONCURRENCY'), 'concurrency cap missing');
const serverSource = read('server.ts');
expect(serverSource.includes('registerPrinterLabRoutes'), 'printer lab routes not registered');
const gateIndex = serverSource.indexOf('registerHardwareRoutes(');
const labIndex = serverSource.indexOf('registerPrinterLabRoutes(');
expect(gateIndex >= 0 && labIndex > gateIndex, 'printer lab must be mounted after the hardware gate');

// --- raw printing reaches the Windows spooler from the shell ---
const mainSource = read('electron/main.cjs');
expect(mainSource.includes("'hesba:print-raw'"), 'raw print IPC missing');
expect(mainSource.includes('raw-print.ps1'), 'raw print helper not invoked');
expect(mainSource.includes('PAYLOAD_TOO_LARGE'), 'raw print payload cap missing');
expect(read('electron/preload.cjs').includes('printRaw'), 'preload does not expose printRaw');
expect(fs.existsSync(path.join(ROOT, 'electron/raw-print.ps1')), 'raw print helper file missing');
expect(read('scripts/build-desktop.mjs').includes('raw-print.ps1'), 'helper is not shipped with the build');

import {
  isAllowedPrinterPort,
  isValidBluetoothMac,
  validatePrivateSubnetPrefix as validateAndroidSubnetPrefix,
  validatePrivateTcpTarget,
} from '../src/utils/androidPrinter.ts';

// --- the renderer transport explains every failure code it can raise ---
const transportSource = read('src/utils/printTransport.ts');
for (const code of [
  'RAW_PRINT_FAILED',
  'RAW_HELPER_MISSING',
  'INVALID_TARGET',
  'UNREACHABLE',
  'HARDWARE_TOKEN_MISSING',
  'BLUETOOTH_OFF',
  'PERMISSION_REQUIRED',
  'INVALID_PRINTER_ADDRESS',
  'BLUETOOTH_PRINT_FAILED',
  'NETWORK_PRINT_FAILED',
]) {
  expect(transportSource.includes(code), 'failure text missing for ' + code);
}

// --- Android native Bluetooth (SPP/BLE) + TCP 9100 bridge & manifest permissions ---
const pluginPath = 'android/app/src/main/java/com/hesba/pos/HesbaPrinterPlugin.java';
expect(fs.existsSync(path.join(ROOT, pluginPath)), 'HesbaPrinterPlugin.java missing');
const pluginSource = read(pluginPath);
for (const token of [
  '00001101-0000-1000-8000-00805F9B34FB',
  'BluetoothGattCallback',
  'getBluetoothDevices',
  'printBluetooth',
  'probeTcp',
  'printTcp',
  'scanTcpSubnet',
  'isPrivateLanIpv4',
  'isPrivateSubnetPrefix',
]) {
  expect(pluginSource.includes(token), 'Android plugin missing ' + token);
}
expect(
  read('android/app/src/main/java/com/hesba/pos/MainActivity.java').includes('registerPlugin(HesbaPrinterPlugin.class)'),
  'MainActivity.java must register HesbaPrinterPlugin'
);
const manifestSource = read('android/app/src/main/AndroidManifest.xml');
for (const perm of ['BLUETOOTH_CONNECT', 'BLUETOOTH_SCAN', 'BLUETOOTH_ADMIN', 'neverForLocation']) {
  expect(manifestSource.includes(perm), 'AndroidManifest.xml missing ' + perm);
}

// --- Android TypeScript validator rejects public IPs, disallowed ports & invalid MACs ---
expect(validatePrivateTcpTarget('192.168.1.50', 9100).ok === true, 'private LAN IP + 9100 should pass');
expect(validatePrivateTcpTarget('8.8.8.8', 9100).ok === false, 'public IP must fail');
expect(validatePrivateTcpTarget('192.168.1.50', 22).ok === false, 'non-printer port 22 must fail');
expect(isAllowedPrinterPort(9100) && isAllowedPrinterPort(631) && !isAllowedPrinterPort(80), 'printer port allowlist check');
expect(validateAndroidSubnetPrefix('192.168.1') === '192.168.1', 'private subnet should pass');
expect(validateAndroidSubnetPrefix('8.8.8') === null, 'public subnet must fail');
expect(isValidBluetoothMac('AA:BB:CC:11:22:33') && !isValidBluetoothMac('not-a-mac'), 'MAC validation check');

if (failures.length) {
  console.error('printer lab guard failures:');
  for (const failure of failures) console.error(' - ' + failure);
  process.exit(1);
}
console.log('printer lab guard: all checks passed');