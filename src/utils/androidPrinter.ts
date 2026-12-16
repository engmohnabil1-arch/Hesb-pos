// Native Android Thermal Printer Bridge (Classic Bluetooth SPP + BLE GATT + Direct LAN TCP/IP).
// Wraps the in-repo Capacitor plugin (`HesbaPrinterPlugin.java`) with strict private-LAN IP &
// MAC validation so Android tablets/phones print ESC/POS Arabic raster slips directly without
// external third-party bridge apps.
import { registerPlugin } from '@capacitor/core';
import { isPrivateIpv4 } from './lanClient';
import { isAndroidApp } from './platformBridge';

export type AndroidBluetoothTransport = 'auto' | 'spp' | 'ble';

export interface AndroidBluetoothDeviceInfo {
  name: string;
  address: string;
  transport: 'spp' | 'ble';
  bonded: boolean;
}

export interface AndroidPrinterOpResult {
  ok: boolean;
  code: string;
  message: string;
  transport?: 'spp' | 'ble' | 'tcp';
  ip?: string;
  port?: number;
  bytesSent?: number;
}

interface HesbaPrinterNativePlugin {
  checkPermissions(): Promise<{ bluetooth: boolean; bluetoothScan?: boolean }>;
  requestBluetoothPermissions(): Promise<{ granted: boolean; bluetooth: boolean; bluetoothScan?: boolean }>;
  getBluetoothDevices(options?: { scanBle?: boolean }): Promise<{
    ok: boolean;
    code: string;
    devices?: AndroidBluetoothDeviceInfo[];
  }>;
  printBluetooth(options: {
    address: string;
    data: string;
    transport?: AndroidBluetoothTransport;
  }): Promise<{ ok: boolean; code: string; transport?: 'spp' | 'ble'; bytesSent?: number; error?: string }>;
  probeTcp(options: { ip: string; port?: number; timeoutMs?: number }): Promise<{
    ok: boolean;
    code: string;
    ip?: string;
    port?: number;
    error?: string;
  }>;
  printTcp(options: { ip: string; port?: number; data: string }): Promise<{
    ok: boolean;
    code: string;
    ip?: string;
    port?: number;
    bytesSent?: number;
    error?: string;
  }>;
  scanTcpSubnet(options: { subnet: string; port?: number }): Promise<{
    ok: boolean;
    code: string;
    hosts?: string[];
  }>;
}

const HesbaPrinter = registerPlugin<HesbaPrinterNativePlugin>('HesbaPrinter');

export const ANDROID_BT_ADDRESS_KEY = 'hisba_bt_printer_address';
export const ANDROID_BT_NAME_KEY = 'hisba_bt_printer_name';
export const ANDROID_BT_TRANSPORT_KEY = 'hisba_bt_printer_transport';

const ALLOWED_PRINTER_PORTS = new Set([9100, 9101, 9102, 515, 631]);
const MAC_ADDRESS_RE = /^[0-9A-Fa-f]{2}(:[0-9A-Fa-f]{2}){5}$/;
const SUBNET_PREFIX_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

const ANDROID_FAILURE_AR: Record<string, string> = {
  ANDROID_ONLY: 'الطباعة المباشرة عبر البلوتوث/مقابس أندرويد تعمل داخل تطبيق الأندرويد المثبّت فقط.',
  BLUETOOTH_UNSUPPORTED: 'هذا الجهاز لا يدعم البلوتوث.',
  BLUETOOTH_OFF: 'البلوتوث مغلق على الجهاز — فعّل البلوتوث أولاً ثم أعد المحاولة.',
  PERMISSION_REQUIRED: 'يرجى السماح بصلاحية البلوتوث في أندرويد لاكتشاف الطابعة والطباعة عليها.',
  INVALID_PRINTER_ADDRESS: 'لم يتم اختيار طابعة بلوتوث مقترنة صالحة — اختر الطابعة أولاً.',
  BLUETOOTH_PRINT_FAILED: 'تعذّر إرسال البيانات لطابعة البلوتوث — تأكد من تشغيل الطابعة واقترابها.',
  INVALID_TARGET: 'عنوان طابعة الشبكة أو المنفذ غير صالح (مسموح بالشبكة المحلية ومنافذ 9100/9101/9102/515/631 فقط).',
  UNREACHABLE: 'لا توجد طابعة تستجيب على هذا العنوان والمنفذ داخل شبكة الواي فاي.',
  REACHABLE: 'طابعة الشبكة متصلة وتستجيب مباشرة من الأندرويد — جاهزة للطباعة.',
  NETWORK_PRINT_FAILED: 'فشل الإرسال المباشر لطابعة الشبكة — تأكد من الورق والاتصال بالراوتر.',
  PAYLOAD_EMPTY: 'بيانات الفاتورة فارغة — لم يُرسل شيء.',
  PAYLOAD_TOO_LARGE: 'حجم الفاتورة أكبر من الحد المسموح (512 كيلوبايت).',
};

export function describeAndroidPrinterCode(code?: string, fallback?: string): string {
  if (code && ANDROID_FAILURE_AR[code]) return ANDROID_FAILURE_AR[code];
  return fallback || 'تعذر تنفيذ عملية الطباعة على أندرويد.';
}

export function isValidBluetoothMac(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  return MAC_ADDRESS_RE.test(raw.trim());
}

export function isAllowedPrinterPort(port: unknown): boolean {
  const num = Number(port);
  return Number.isInteger(num) && ALLOWED_PRINTER_PORTS.has(num);
}

export function validatePrivateTcpTarget(
  rawIp: unknown,
  rawPort: unknown = 9100
): { ok: true; ip: string; port: number } | { ok: false; code: 'INVALID_TARGET' } {
  const ip = typeof rawIp === 'string' ? rawIp.trim() : '';
  const portNum = rawPort === undefined || rawPort === null || rawPort === '' ? 9100 : Number(rawPort);
  if (!isPrivateIpv4(ip) || !isAllowedPrinterPort(portNum)) {
    return { ok: false, code: 'INVALID_TARGET' };
  }
  return { ok: true, ip, port: portNum };
}

export function validatePrivateSubnetPrefix(rawSubnet: unknown): string | null {
  const clean = typeof rawSubnet === 'string' ? rawSubnet.trim() : '';
  const m = SUBNET_PREFIX_RE.exec(clean);
  if (!m) return null;
  const octets = m.slice(1).map((x) => Number(x));
  if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  const [a, b] = octets;
  if (a === 10) return clean;
  if (a === 192 && b === 168) return clean;
  if (a === 172 && b >= 16 && b <= 31) return clean;
  if (a === 169 && b === 254) return clean;
  return null;
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunk = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunk) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + chunk)));
  }
  return btoa(parts.join(''));
}

export interface SavedAndroidBluetoothPrinter {
  address: string;
  name: string;
  transport: AndroidBluetoothTransport;
}

export function getSavedAndroidBluetoothPrinter(): SavedAndroidBluetoothPrinter | null {
  try {
    const address = (localStorage.getItem(ANDROID_BT_ADDRESS_KEY) || '').trim().toUpperCase();
    if (!isValidBluetoothMac(address)) return null;
    const name = (localStorage.getItem(ANDROID_BT_NAME_KEY) || address).trim();
    const rawTransport = (localStorage.getItem(ANDROID_BT_TRANSPORT_KEY) || 'auto').trim().toLowerCase();
    const transport: AndroidBluetoothTransport =
      rawTransport === 'ble' || rawTransport === 'spp' ? rawTransport : 'auto';
    return { address, name, transport };
  } catch {
    return null;
  }
}

export function saveAndroidBluetoothPrinter(device: {
  address: string;
  name?: string;
  transport?: AndroidBluetoothTransport;
}): boolean {
  const cleanAddr = String(device.address || '').trim().toUpperCase();
  if (!isValidBluetoothMac(cleanAddr)) return false;
  try {
    localStorage.setItem(ANDROID_BT_ADDRESS_KEY, cleanAddr);
    localStorage.setItem(ANDROID_BT_NAME_KEY, (device.name || cleanAddr).trim());
    localStorage.setItem(ANDROID_BT_TRANSPORT_KEY, device.transport || 'auto');
    localStorage.setItem('hisba_printer_verified_ok', 'true');
    return true;
  } catch {
    return false;
  }
}

export function clearSavedAndroidBluetoothPrinter(): void {
  try {
    localStorage.removeItem(ANDROID_BT_ADDRESS_KEY);
    localStorage.removeItem(ANDROID_BT_TRANSPORT_KEY);
  } catch {}
}

export async function listAndroidBluetoothPrinters(options?: {
  scanBle?: boolean;
  requestPermission?: boolean;
}): Promise<{
  ok: boolean;
  code: string;
  message: string;
  devices: AndroidBluetoothDeviceInfo[];
}> {
  if (!isAndroidApp()) {
    return {
      ok: false,
      code: 'ANDROID_ONLY',
      message: describeAndroidPrinterCode('ANDROID_ONLY'),
      devices: [],
    };
  }
  try {
    const perms = await HesbaPrinter.checkPermissions();
    if (!perms.bluetooth && options?.requestPermission !== false) {
      const req = await HesbaPrinter.requestBluetoothPermissions();
      if (!req.granted) {
        return {
          ok: false,
          code: 'PERMISSION_REQUIRED',
          message: describeAndroidPrinterCode('PERMISSION_REQUIRED'),
          devices: [],
        };
      }
    }
    const res = await HesbaPrinter.getBluetoothDevices({ scanBle: Boolean(options?.scanBle) });
    const devices = Array.isArray(res.devices) ? res.devices : [];
    return {
      ok: Boolean(res.ok),
      code: String(res.code || (res.ok ? 'OK' : 'UNKNOWN')),
      message: res.ok
        ? devices.length
          ? `تم العثور على ${devices.length} جهاز بلوتوث.`
          : 'لم يتم العثور على طابعات مقترنة — قم بإقران الطابعة من إعدادات بلوتوث أندرويد أو فعّل مسح BLE.'
        : describeAndroidPrinterCode(res.code),
      devices,
    };
  } catch {
    return {
      ok: false,
      code: 'BLUETOOTH_PRINT_FAILED',
      message: describeAndroidPrinterCode('BLUETOOTH_PRINT_FAILED'),
      devices: [],
    };
  }
}

export async function printBytesViaAndroidBluetooth(
  bytes: Uint8Array,
  addressOverride?: string,
  transportOverride?: AndroidBluetoothTransport
): Promise<AndroidPrinterOpResult> {
  if (!isAndroidApp()) {
    return {
      ok: false,
      code: 'ANDROID_ONLY',
      message: describeAndroidPrinterCode('ANDROID_ONLY'),
    };
  }
  const saved = getSavedAndroidBluetoothPrinter();
  const address = (addressOverride || saved?.address || '').trim().toUpperCase();
  const transport: AndroidBluetoothTransport = transportOverride || saved?.transport || 'auto';
  if (!isValidBluetoothMac(address)) {
    return {
      ok: false,
      code: 'INVALID_PRINTER_ADDRESS',
      message: describeAndroidPrinterCode('INVALID_PRINTER_ADDRESS'),
    };
  }
  if (!bytes || bytes.length === 0) {
    return {
      ok: false,
      code: 'PAYLOAD_EMPTY',
      message: describeAndroidPrinterCode('PAYLOAD_EMPTY'),
    };
  }
  try {
    const perms = await HesbaPrinter.checkPermissions();
    if (!perms.bluetooth) {
      const req = await HesbaPrinter.requestBluetoothPermissions();
      if (!req.granted) {
        return {
          ok: false,
          code: 'PERMISSION_REQUIRED',
          message: describeAndroidPrinterCode('PERMISSION_REQUIRED'),
        };
      }
    }
    const res = await HesbaPrinter.printBluetooth({
      address,
      data: uint8ToBase64(bytes),
      transport,
    });
    if (res.ok) {
      return {
        ok: true,
        code: 'SENT',
        transport: res.transport || 'spp',
        bytesSent: res.bytesSent,
        message: 'تمت الطباعة مباشرة عبر بلوتوث أندرويد بنجاح.',
      };
    }
    return {
      ok: false,
      code: res.code || 'BLUETOOTH_PRINT_FAILED',
      message: describeAndroidPrinterCode(res.code, res.error),
    };
  } catch (err) {
    return {
      ok: false,
      code: 'BLUETOOTH_PRINT_FAILED',
      message: describeAndroidPrinterCode(
        'BLUETOOTH_PRINT_FAILED',
        err instanceof Error ? err.message : undefined
      ),
    };
  }
}

export async function probeAndroidTcpPrinter(
  ip: string,
  port = 9100
): Promise<AndroidPrinterOpResult> {
  if (!isAndroidApp()) {
    return {
      ok: false,
      code: 'ANDROID_ONLY',
      message: describeAndroidPrinterCode('ANDROID_ONLY'),
    };
  }
  const target = validatePrivateTcpTarget(ip, port);
  if (!target.ok) {
    return {
      ok: false,
      code: 'INVALID_TARGET',
      message: describeAndroidPrinterCode('INVALID_TARGET'),
    };
  }
  try {
    const res = await HesbaPrinter.probeTcp({ ip: target.ip, port: target.port, timeoutMs: 1800 });
    return {
      ok: Boolean(res.ok),
      code: res.code || (res.ok ? 'REACHABLE' : 'UNREACHABLE'),
      ip: target.ip,
      port: target.port,
      transport: 'tcp',
      message: describeAndroidPrinterCode(
        res.code || (res.ok ? 'REACHABLE' : 'UNREACHABLE'),
        res.error
      ),
    };
  } catch {
    return {
      ok: false,
      code: 'UNREACHABLE',
      ip: target.ip,
      port: target.port,
      message: describeAndroidPrinterCode('UNREACHABLE'),
    };
  }
}

export async function printBytesViaAndroidTcp(
  ip: string,
  port: number,
  bytes: Uint8Array
): Promise<AndroidPrinterOpResult> {
  if (!isAndroidApp()) {
    return {
      ok: false,
      code: 'ANDROID_ONLY',
      message: describeAndroidPrinterCode('ANDROID_ONLY'),
    };
  }
  const target = validatePrivateTcpTarget(ip, port);
  if (!target.ok) {
    return {
      ok: false,
      code: 'INVALID_TARGET',
      message: describeAndroidPrinterCode('INVALID_TARGET'),
    };
  }
  if (!bytes || bytes.length === 0) {
    return {
      ok: false,
      code: 'PAYLOAD_EMPTY',
      message: describeAndroidPrinterCode('PAYLOAD_EMPTY'),
    };
  }
  try {
    const res = await HesbaPrinter.printTcp({
      ip: target.ip,
      port: target.port,
      data: uint8ToBase64(bytes),
    });
    if (res.ok) {
      return {
        ok: true,
        code: 'SENT',
        transport: 'tcp',
        ip: target.ip,
        port: target.port,
        bytesSent: res.bytesSent,
        message: `تمت الطباعة مباشرة على طابعة الشبكة (${target.ip}:${target.port}).`,
      };
    }
    return {
      ok: false,
      code: res.code || 'NETWORK_PRINT_FAILED',
      ip: target.ip,
      port: target.port,
      message: describeAndroidPrinterCode(res.code, res.error),
    };
  } catch (err) {
    return {
      ok: false,
      code: 'NETWORK_PRINT_FAILED',
      ip: target.ip,
      port: target.port,
      message: describeAndroidPrinterCode(
        'NETWORK_PRINT_FAILED',
        err instanceof Error ? err.message : undefined
      ),
    };
  }
}

export async function scanAndroidTcpSubnet(
  subnet: string,
  port = 9100
): Promise<{ ok: boolean; hosts: string[]; message: string }> {
  if (!isAndroidApp()) {
    return {
      ok: false,
      hosts: [],
      message: describeAndroidPrinterCode('ANDROID_ONLY'),
    };
  }
  const cleanSubnet = validatePrivateSubnetPrefix(subnet);
  if (!cleanSubnet || !isAllowedPrinterPort(port)) {
    return {
      ok: false,
      hosts: [],
      message: describeAndroidPrinterCode('INVALID_TARGET'),
    };
  }
  try {
    const res = await HesbaPrinter.scanTcpSubnet({ subnet: cleanSubnet, port });
    const hosts = Array.isArray(res.hosts) ? res.hosts : [];
    return {
      ok: Boolean(res.ok),
      hosts,
      message: res.ok
        ? hosts.length
          ? `تم العثور على ${hosts.length} طابعة شبكة تستجيب على المنفذ ${port}.`
          : `لم يُعثر على أجهزة تستجيب على ${cleanSubnet}.x:${port}.`
        : describeAndroidPrinterCode(res.code),
    };
  } catch {
    return {
      ok: false,
      hosts: [],
      message: describeAndroidPrinterCode('NETWORK_PRINT_FAILED'),
    };
  }
}
