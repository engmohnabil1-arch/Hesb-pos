// Printer transport layer (packaging phase).
//
// One place that answers three questions for every printer, on every platform:
//   * what printers does this machine actually have?
//   * can this address be reached?
//   * how do I explain a failure to a shop owner in plain Arabic?
//
// It deliberately does NOT format receipts — the ESC/POS builders in directPrinter.ts already do
// that. Transport stays dumb: bytes in, bytes out.
import { getLocalBridgeAuthHeaders } from './directPrinter';
import { isAndroidApp, isElectronShell } from './platformBridge';
import { resolveApiUrl } from './lanClient';
import {
  printBytesViaAndroidTcp,
  probeAndroidTcpPrinter,
  scanAndroidTcpSubnet,
} from './androidPrinter';

export type PrinterTransport =
  | 'windows-driver'
  | 'windows-raw'
  | 'network'
  | 'android-bluetooth'
  | 'android-tcp'
  | 'system-print';

export interface AvailablePrinter {
  name: string;
  displayName: string;
  description: string;
  isDefault: boolean;
  status: number;
}

export interface ProbeResult {
  ok: boolean;
  code: string;
  message: string;
}

export interface ScanResult {
  ok: boolean;
  hosts: string[];
  message: string;
}

const FAILURE_TEXT: Record<string, string> = {
  PRINTER_NAME_REQUIRED: 'لم يتم اختيار طابعة. اختر طابعة من القائمة أولاً.',
  PAYLOAD_EMPTY: 'بيانات الفاتورة فارغة — لم يُرسل شيء للطابعة.',
  PAYLOAD_TOO_LARGE: 'حجم الفاتورة أكبر من الحد المسموح.',
  RAW_HELPER_MISSING: 'أداة الطباعة الخام غير موجودة في نسخة البرنامج. أعد تثبيت النسخة.',
  RAW_HELPER_START_FAILED: 'تعذّر تشغيل أداة الطباعة. جرّب تشغيل البرنامج كمسؤول.',
  RAW_PRINT_FAILED: 'الطابعة رفضت البيانات. تأكد أنها متصلة وتحتوي ورقة، وأن التعريف صحيح.',
  RAW_PRINT_EXCEPTION: 'خطأ غير متوقع أثناء إرسال البيانات للطابعة.',
  PRINTER_NOT_INSTALLED: 'هذه الطابعة غير مثبتة في ويندوز. ثبّت التعريف أولاً.',
  INVALID_TARGET: 'العنوان غير صالح. استخدم عنواناً داخلياً مثل 192.168.1.50.',
  UNREACHABLE: 'لا يوجد جهاز يستجيب على هذا العنوان والمنفذ.',
  REACHABLE: 'الطابعة تستجيب على العنوان والمنفذ — جاهزة للطباعة.',
  HARDWARE_TOKEN_MISSING: 'جلسة الأجهزة غير مفعّلة. أعد تحميل التطبيق.',
  NETWORK_ERROR: 'تعذّر الوصول إلى خدمة الطباعة المحلية.',
  ELECTRON_ONLY: 'هذه الميزة تحتاج نسخة سطح المكتب (exe).',
  ANDROID_ONLY: 'هذه الميزة تعمل داخل تطبيق الأندرويد المثبّت فقط.',
  BLUETOOTH_UNSUPPORTED: 'هذا الجهاز لا يدعم البلوتوث.',
  BLUETOOTH_OFF: 'البلوتوث مغلق على الجهاز — فعّله أولاً.',
  PERMISSION_REQUIRED: 'يرجى السماح بصلاحية البلوتوث في أندرويد.',
  INVALID_PRINTER_ADDRESS: 'عنوان طابعة البلوتوث غير صالح أو لم تُختَر طابعة بعد.',
  BLUETOOTH_PRINT_FAILED: 'فشلت الطباعة عبر البلوتوث — تأكد من تشغيل الطابعة واقترابها.',
  NETWORK_PRINT_FAILED: 'فشلت الطباعة المباشرة على طابعة الشبكة.',
};

export function describePrintFailure(code: string | undefined, fallback = 'فشلت الطباعة لسبب غير معروف.'): string {
  if (!code) return fallback;
  return FAILURE_TEXT[code] || fallback;
}

export function isDesktopShell(): boolean {
  return isElectronShell();
}

export async function listAvailablePrinters(): Promise<AvailablePrinter[]> {
  if (!isDesktopShell()) return [];
  try {
    const printers = await window.electronAPI!.getPrinters();
    return printers.map((p) => ({
      name: p.name,
      displayName: p.displayName || p.name,
      description: p.description || '',
      isDefault: Boolean(p.isDefault),
      status: Number(p.status) || 0,
    }));
  } catch {
    return [];
  }
}

async function postHardware(path: string, body: unknown): Promise<Response> {
  return fetch(resolveApiUrl(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getLocalBridgeAuthHeaders() },
    body: JSON.stringify(body),
  });
}

export async function probeNetworkPrinter(ip: string, port: number): Promise<ProbeResult> {
  if (isAndroidApp()) {
    const res = await probeAndroidTcpPrinter(ip, port);
    return { ok: res.ok, code: res.code, message: res.message };
  }
  try {
    const response = await postHardware('/api/hardware/probe', { ip, port });
    if (response.status === 403) {
      return { ok: false, code: 'HARDWARE_TOKEN_MISSING', message: describePrintFailure('HARDWARE_TOKEN_MISSING') };
    }
    const payload = await response.json().catch(() => ({}));
    if (payload && payload.code) {
      return { ok: Boolean(payload.ok), code: String(payload.code), message: describePrintFailure(String(payload.code)) };
    }
    return { ok: false, code: 'INVALID_TARGET', message: describePrintFailure('INVALID_TARGET') };
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: describePrintFailure('NETWORK_ERROR') };
  }
}

export async function scanPrintersOnSubnet(subnet: string, port = 9100): Promise<ScanResult> {
  if (isAndroidApp()) {
    return scanAndroidTcpSubnet(subnet, port);
  }
  try {
    const response = await postHardware('/api/hardware/scan', { subnet, port });
    if (response.status === 403) {
      return { ok: false, hosts: [], message: describePrintFailure('HARDWARE_TOKEN_MISSING') };
    }
    const payload = await response.json().catch(() => ({}));
    if (!payload || !Array.isArray(payload.hosts)) {
      return { ok: false, hosts: [], message: describePrintFailure('INVALID_TARGET') };
    }
    const hosts: string[] = payload.hosts;
    return {
      ok: true,
      hosts,
      message: hosts.length
        ? `تم العثور على ${hosts.length} جهاز يستجيب على المنفذ ${port}.`
        : `لم يُعثر على أجهزة على الشبكة ${subnet}.x والمنفذ ${port}.`,
    };
  } catch {
    return { ok: false, hosts: [], message: describePrintFailure('NETWORK_ERROR') };
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function sendRawToInstalledPrinter(
  printerName: string,
  bytes: Uint8Array
): Promise<ProbeResult> {
  if (!isDesktopShell() || typeof window.electronAPI?.printRaw !== 'function') {
    return { ok: false, code: 'ELECTRON_ONLY', message: describePrintFailure('ELECTRON_ONLY') };
  }
  try {
    const result = await window.electronAPI.printRaw({
      printerName,
      base64: bytesToBase64(bytes),
    });
    return {
      ok: Boolean(result && result.ok),
      code: String(result?.code || (result?.ok ? 'SENT' : 'RAW_PRINT_FAILED')),
      message: result?.ok
        ? 'تم إرسال البيانات للطابعة بنجاح.'
        : describePrintFailure(String(result?.code || 'RAW_PRINT_FAILED')),
    };
  } catch {
    return { ok: false, code: 'RAW_PRINT_EXCEPTION', message: describePrintFailure('RAW_PRINT_EXCEPTION') };
  }
}

export async function sendRawOverNetwork(ip: string, port: number, bytes: Uint8Array): Promise<ProbeResult> {
  if (isAndroidApp()) {
    const res = await printBytesViaAndroidTcp(ip, port, bytes);
    return { ok: res.ok, code: res.code, message: res.message };
  }
  try {
    const response = await postHardware('/api/hardware/print-network', {
      ip,
      port,
      data: bytesToBase64(bytes),
    });
    const payload = await response.json().catch(() => ({}));
    if (response.ok && payload && payload.ok) {
      return { ok: true, code: 'SENT', message: `تمت الطباعة على ${ip}:${port}.` };
    }
    const errorText = String(payload?.error || '');
    return {
      ok: false,
      code: 'NETWORK_PRINT_FAILED',
      message: errorText ? `فشلت الطباعة: ${errorText}` : 'فشلت الطباعة على طابعة الشبكة.',
    };
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: describePrintFailure('NETWORK_ERROR') };
  }
}
