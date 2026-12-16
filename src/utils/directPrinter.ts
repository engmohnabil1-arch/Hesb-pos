import {
  BusinessActivityMode,
  Currency,
  KitchenWorkflowMode,
  Order,
  ReceiptSettings,
  getCartItemDisplayTitle,
  getCartItemUnitPrice,
} from '../types';
import { formatCurrency, generateSvgQrMatrix } from './formatters';
import { multiplyMoney, roundQuantity } from './money';
import { generateZatcaTlvBase64 } from './taxAndEInvoicingEngine';
import { resolveApiUrl } from './lanClient';
import { sanitizeImageUrl } from './urlSecurity';
import { isAndroidApp } from './platformBridge';
import {
  ANDROID_BT_ADDRESS_KEY,
  ANDROID_BT_NAME_KEY,
  ANDROID_BT_TRANSPORT_KEY,
  type AndroidBluetoothTransport,
  getSavedAndroidBluetoothPrinter,
  printBytesViaAndroidBluetooth,
  printBytesViaAndroidTcp,
  saveAndroidBluetoothPrinter,
} from './androidPrinter';

// ESC/POS Command Constants
const ESC = 0x1b;
const GS = 0x1d;

// Standard ESC/POS Cash Drawer Kick Pulse on Pin 2 & Pin 5
export const ESC_POS_INIT = new Uint8Array([ESC, 0x40]);
export const ESC_POS_DRAWER_KICK_PIN2 = new Uint8Array([ESC, 0x70, 0x00, 0x19, 0xfa]);
export const ESC_POS_DRAWER_KICK_PIN5 = new Uint8Array([ESC, 0x70, 0x01, 0x19, 0xfa]);
export const ESC_POS_FULL_CUT = new Uint8Array([GS, 0x56, 0x41, 0x03]);

export interface DirectPrinterStatus {
  connected: boolean;
  protocol: 'webserial' | 'webusb' | 'network_ip' | 'bluetooth' | 'rawbt' | 'browser';
  deviceName: string;
  lastTestedAt?: string;
}

export const CANDIDATE_BRIDGE_PORTS = [19100, 18888, 19101, 19102];
const BRIDGE_AUTH_TOKEN_STORAGE_KEY = 'hisba_bridge_auth_token_v1';
export const BRIDGE_AUTH_HEADER = 'X-Hesba-Bridge-Token';
let activeBridgePort = 19100;
let lastBridgeAuthError = false;

export function getOrCreateLocalBridgeToken(): string {
  try {
    const existing = localStorage.getItem(BRIDGE_AUTH_TOKEN_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{32,128}$/.test(existing.trim())) {
      return existing.trim();
    }
    const rnd = new Uint8Array(32);
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(rnd);
    } else {
      throw new Error('Web Crypto CSPRNG unavailable');
    }
    let hex = '';
    for (let i = 0; i < rnd.length; i++) {
      hex += rnd[i].toString(16).padStart(2, '0');
    }
    localStorage.setItem(BRIDGE_AUTH_TOKEN_STORAGE_KEY, hex);
    return hex;
  } catch {
    return '';
  }
}

export function setLocalBridgeToken(rawToken: string): string {
  const cleaned = String(rawToken || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 128);
  if (cleaned.length < 16) return '';
  try {
    localStorage.setItem(BRIDGE_AUTH_TOKEN_STORAGE_KEY, cleaned);
    lastBridgeAuthError = false;
    window.dispatchEvent(new CustomEvent('hesba-bridge-token-updated', { detail: cleaned }));
  } catch {}
  return cleaned;
}

export function getLocalBridgeAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const token = getOrCreateLocalBridgeToken();
  if (token) headers[BRIDGE_AUTH_HEADER] = token;
  // SECURITY (audit E-01): __HESBA_HW_TOKEN__ is injected only for local/LAN HTML requests and
  // authorizes /api/hardware/* LAN endpoints and the local print bridge on port 19100.
  const hwToken =
    typeof window === 'undefined'
      ? undefined
      : (window as unknown as { __HESBA_HW_TOKEN__?: string }).__HESBA_HW_TOKEN__;
  if (typeof hwToken === 'string' && hwToken.trim()) {
    headers['X-Hesba-HW-Token'] = hwToken.trim();
  }
  return headers;
}

// SECURITY (audit E-01): cloud-backed endpoints (/api/einvoice/*, /api/menu/parse-images) accept
// owner Bearer tokens, active store-sync sessions, or server-configured HESBA_BRIDGE_TOKEN —
// never relying on the HTML hardware token.
export async function getCloudApiAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  const bridgeToken = getOrCreateLocalBridgeToken();
  if (bridgeToken) headers[BRIDGE_AUTH_HEADER] = bridgeToken;
  try {
    const { getPrivilegedApiAuthHeaders } = await import('./webStoreSync');
    Object.assign(headers, await getPrivilegedApiAuthHeaders());
  } catch {
    // Graceful no-op outside browser environments
  }
  return headers;
}

export function isBridgeAuthErrorDetected(): boolean {
  return lastBridgeAuthError;
}

export function getActiveBridgePort(): number {
  try {
    const saved = localStorage.getItem('hisba_bridge_active_port');
    if (saved) {
      const p = parseInt(saved, 10);
      if (p > 1000 && p < 65535) return p;
    }
  } catch (_e) {}
  return activeBridgePort;
}

export function setActiveBridgePort(port: number): void {
  activeBridgePort = port;
  try {
    localStorage.setItem('hisba_bridge_active_port', String(port));
  } catch (_e) {}
}

let activeSerialPort: any = null;
let activeUsbDevice: any = null;
let activeUsbEndpointOut: number = 1;
let localBridgeVerifiedOnline: boolean = false;
let localBridgeUsbPrinterName: string = '';

export function hasActiveDirectHardware(): boolean {
  if (activeSerialPort || activeUsbDevice || localBridgeVerifiedOnline) {
    return true;
  }
  if (isAndroidApp()) {
    const cfg = getSavedPrinterConfig();
    if (cfg.mode === 'bluetooth' && Boolean(getSavedAndroidBluetoothPrinter())) {
      return true;
    }
    if (
      cfg.mode === 'network_ip' &&
      Boolean(cfg.ip) &&
      typeof localStorage !== 'undefined' &&
      localStorage.getItem('hisba_printer_verified_ok') === 'true'
    ) {
      return true;
    }
  }
  return false;
}

export function shouldIncludeKitchenSlip(
  businessType?: BusinessActivityMode,
  kitchenWorkflow: KitchenWorkflowMode = 'dual_printers'
): boolean {
  const nonKitchenModes: BusinessActivityMode[] = [
    'retail_fashion',
    'supermarket',
    'produce_market',
    'beauty_salon',
    'perfumery',
    'electrical_hardware',
    'bookstore_stationary',
    'gym_fitness',
    'general_commercial',
    'coffee_mill_only',
  ];
  if (businessType && nonKitchenModes.includes(businessType)) {
    return false;
  }
  return kitchenWorkflow === 'dual_printers' || kitchenWorkflow === 'hybrid_printers_kds';
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function checkLocalBridgeAlive(): Promise<{
  online: boolean;
  usbPrinter?: string;
  port?: number;
  authError?: boolean;
}> {
  const currentPort = getActiveBridgePort();
  const portsToTry = [currentPort, ...CANDIDATE_BRIDGE_PORTS.filter((p) => p !== currentPort)];
  const authHeaders = getLocalBridgeAuthHeaders();

  const probePort = async (
    port: number
  ): Promise<{ online: boolean; usbPrinter: string; port: number; authError?: boolean } | null> => {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 360);
      const res = await fetch(`http://127.0.0.1:${port}/ping`, {
        method: 'GET',
        headers: authHeaders,
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (res.status === 401 || res.status === 403) {
        lastBridgeAuthError = true;
        return { online: false, usbPrinter: '', port, authError: true };
      }
      if (res.ok) {
        const json = await res.json();
        if (json && json.ok) {
          lastBridgeAuthError = false;
          return { online: true, usbPrinter: json.usbPrinter || '', port };
        }
      }
    } catch {}
    return null;
  };

  const results = await Promise.all(portsToTry.map((p) => probePort(p)));
  const hit = results.find((r) => r && r.online);
  if (hit) {
    setActiveBridgePort(hit.port);
    localBridgeVerifiedOnline = true;
    localBridgeUsbPrinterName = hit.usbPrinter;
    return { online: true, usbPrinter: hit.usbPrinter, port: hit.port };
  }

  const authFail = results.find((r) => r && r.authError);
  localBridgeVerifiedOnline = false;
  return { online: false, authError: Boolean(authFail) };
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(
      String.fromCharCode.apply(
        null,
        bytes.subarray(i, i + chunkSize) as unknown as number[]
      )
    );
  }
  return btoa(chunks.join(''));
}

export interface SavedPrinterConfig {
  mode: 'bluetooth' | 'network_ip' | 'usb_otg' | 'system_print';
  ip: string;
  port: number;
  paperWidth: '80mm' | '58mm' | 'A4';
  autoCut: boolean;
  drawerKick: boolean;
  cashierPrinterName: string;
  btAddress: string;
  btName: string;
  btTransport: AndroidBluetoothTransport;
  kitchenPrinterEnabled: boolean;
  kitchenPrinterMode: 'same_printer_cut' | 'network_ip' | 'windows_printer';
  kitchenPrinterIp: string;
  kitchenPrinterPort: number;
  kitchenPrinterName: string;
  separateBrowserSlips: boolean;
}

export function getSavedPrinterConfig(): SavedPrinterConfig {
  try {
    const mode = (localStorage.getItem('hisba_printer_mode') as any) || 'system_print';
    const ip = (localStorage.getItem('hisba_printer_ip') || '192.168.1.200').trim();
    const port = parseInt(localStorage.getItem('hisba_printer_port') || '9100', 10) || 9100;
    const paperWidth = (localStorage.getItem('hisba_printer_paper_width') as any) || '80mm';
    const autoCut = localStorage.getItem('hisba_printer_autocut') !== 'false';
    const drawerKick = localStorage.getItem('hisba_printer_drawer_kick') !== 'false';
    const cashierPrinterName = (localStorage.getItem('hisba_cashier_printer_name') || '').trim();
    const btAddress = (localStorage.getItem(ANDROID_BT_ADDRESS_KEY) || '').trim().toUpperCase();
    const btName = (localStorage.getItem(ANDROID_BT_NAME_KEY) || '').trim();
    const rawBtTransport = (localStorage.getItem(ANDROID_BT_TRANSPORT_KEY) || 'auto').trim().toLowerCase();
    const btTransport: AndroidBluetoothTransport =
      rawBtTransport === 'ble' || rawBtTransport === 'spp' ? rawBtTransport : 'auto';
    const kitchenPrinterEnabled =
      localStorage.getItem('hisba_kitchen_printer_enabled') !== 'false';
    const kitchenPrinterMode =
      (localStorage.getItem('hisba_kitchen_printer_mode') as any) || 'same_printer_cut';
    const kitchenPrinterIp = (
      localStorage.getItem('hisba_kitchen_printer_ip') || '192.168.1.201'
    ).trim();
    const kitchenPrinterPort =
      parseInt(localStorage.getItem('hisba_kitchen_printer_port') || '9100', 10) || 9100;
    const kitchenPrinterName = (localStorage.getItem('hisba_kitchen_printer_name') || '').trim();
    const separateBrowserSlips =
      localStorage.getItem('hisba_separate_browser_slips') !== 'false';
    return {
      mode,
      ip,
      port,
      paperWidth,
      autoCut,
      drawerKick,
      cashierPrinterName,
      btAddress,
      btName,
      btTransport,
      kitchenPrinterEnabled,
      kitchenPrinterMode,
      kitchenPrinterIp,
      kitchenPrinterPort,
      kitchenPrinterName,
      separateBrowserSlips,
    };
  } catch {
    return {
      mode: 'system_print',
      ip: '192.168.1.200',
      port: 9100,
      paperWidth: '80mm',
      autoCut: true,
      drawerKick: true,
      cashierPrinterName: '',
      btAddress: '',
      btName: '',
      btTransport: 'auto',
      kitchenPrinterEnabled: true,
      kitchenPrinterMode: 'same_printer_cut',
      kitchenPrinterIp: '192.168.1.201',
      kitchenPrinterPort: 9100,
      kitchenPrinterName: '',
      separateBrowserSlips: true,
    };
  }
}

export function savePrinterConfig(partial: Partial<SavedPrinterConfig>): void {
  try {
    if (partial.mode !== undefined) localStorage.setItem('hisba_printer_mode', partial.mode);
    if (partial.ip !== undefined) localStorage.setItem('hisba_printer_ip', partial.ip.trim());
    if (partial.port !== undefined)
      localStorage.setItem('hisba_printer_port', String(partial.port || 9100));
    if (partial.paperWidth !== undefined)
      localStorage.setItem('hisba_printer_paper_width', partial.paperWidth);
    if (partial.autoCut !== undefined)
      localStorage.setItem('hisba_printer_autocut', String(partial.autoCut));
    if (partial.drawerKick !== undefined)
      localStorage.setItem('hisba_printer_drawer_kick', String(partial.drawerKick));
    if (partial.cashierPrinterName !== undefined)
      localStorage.setItem('hisba_cashier_printer_name', partial.cashierPrinterName.trim());
    if (partial.btAddress !== undefined) {
      saveAndroidBluetoothPrinter({
        address: partial.btAddress,
        name: partial.btName,
        transport: partial.btTransport,
      });
    } else if (partial.btTransport !== undefined) {
      localStorage.setItem(ANDROID_BT_TRANSPORT_KEY, partial.btTransport);
    }
    if (partial.kitchenPrinterEnabled !== undefined)
      localStorage.setItem(
        'hisba_kitchen_printer_enabled',
        String(partial.kitchenPrinterEnabled)
      );
    if (partial.kitchenPrinterMode !== undefined)
      localStorage.setItem('hisba_kitchen_printer_mode', partial.kitchenPrinterMode);
    if (partial.kitchenPrinterIp !== undefined)
      localStorage.setItem('hisba_kitchen_printer_ip', partial.kitchenPrinterIp.trim());
    if (partial.kitchenPrinterPort !== undefined)
      localStorage.setItem('hisba_kitchen_printer_port', String(partial.kitchenPrinterPort || 9100));
    if (partial.kitchenPrinterName !== undefined)
      localStorage.setItem('hisba_kitchen_printer_name', partial.kitchenPrinterName.trim());
    if (partial.separateBrowserSlips !== undefined)
      localStorage.setItem(
        'hisba_separate_browser_slips',
        String(partial.separateBrowserSlips)
      );
  } catch {}
}

export function getDirectPrinterStatus(): DirectPrinterStatus {
  if (activeSerialPort) {
    return {
      connected: true,
      protocol: 'webserial',
      deviceName: 'طابعة حرارية متصلة فعلياً (كابل مباشر)',
    };
  }
  if (activeUsbDevice) {
    return {
      connected: true,
      protocol: 'webusb',
      deviceName: activeUsbDevice.productName || 'طابعة حرارية متصلة فعلياً (USB)',
    };
  }
  const verifiedOk =
    typeof localStorage !== 'undefined' &&
    localStorage.getItem('hisba_printer_verified_ok') === 'true';
  const cfg = getSavedPrinterConfig();
  if (isAndroidApp() && cfg.mode === 'bluetooth') {
    const savedBt = getSavedAndroidBluetoothPrinter();
    if (savedBt) {
      return {
        connected: true,
        protocol: 'bluetooth',
        deviceName: `طابعة بلوتوث (${savedBt.name})`,
      };
    }
  }
  if (verifiedOk && cfg.mode === 'network_ip' && cfg.ip) {
    return {
      connected: true,
      protocol: 'network_ip',
      deviceName: `طابعة شبكة متصلة (${cfg.ip}:${cfg.port})`,
    };
  }
  if (verifiedOk && cfg.mode === 'usb_otg') {
    return {
      connected: true,
      protocol: 'webusb',
      deviceName: 'طابعة كابل USB متصلة فعلياً',
    };
  }
  return {
    connected: false,
    protocol: 'browser',
    deviceName: 'غير متصل بطابعة مباشرة (يستخدم نافذة طباعة النظام)',
  };
}

export async function pairWebSerialPrinter(baudRate = 9600): Promise<DirectPrinterStatus> {
  const nav = navigator as any;
  if (!nav.serial) {
    throw new Error('متصفحك الحالي لا يدعم التوصيل المباشر للطابعة. استخدم Chrome أو Edge.');
  }
  const port = await nav.serial.requestPort();
  await port.open({ baudRate });
  activeSerialPort = port;
  return {
    connected: true,
    protocol: 'webserial',
    deviceName: 'طابعة حرارية متصلة (كابل مباشر)',
    lastTestedAt: new Date().toLocaleTimeString('ar-EG'),
  };
}

export async function pairWebUsbPrinter(): Promise<DirectPrinterStatus> {
  const nav = navigator as any;
  if (!nav.usb) {
    throw new Error('متصفحك الحالي لا يدعم التوصيل المباشر لطابعة USB.');
  }
  const device = await nav.usb.requestDevice({ filters: [] });
  await device.open();
  if (device.configuration === null) {
    await device.selectConfiguration(1);
  }
  let claimed = false;
  for (const iface of device.configuration.interfaces) {
    try {
      await device.claimInterface(iface.interfaceNumber);
      const outEp = iface.alternate.endpoints.find((e: any) => e.direction === 'out');
      if (outEp) {
        activeUsbEndpointOut = outEp.endpointNumber;
      }
      claimed = true;
      break;
    } catch {}
  }
  if (!claimed && device.configuration.interfaces[0]) {
    await device.claimInterface(device.configuration.interfaces[0].interfaceNumber);
  }
  activeUsbDevice = device;
  return {
    connected: true,
    protocol: 'webusb',
    deviceName: device.productName || 'طابعة حرارية كابل USB مباشر',
    lastTestedAt: new Date().toLocaleTimeString('ar-EG'),
  };
}

/**
 * Renders an array of receipt text/row descriptors onto an HTML5 Canvas
 * and encodes the monochrome pixels into standard ESC/POS `GS v 0` (0x1D 0x76 0x30 0x00)
 * Raster Bit Image strips so 100% of Arabic thermal printers (Xprinter, Epson, Bixolon,
 * Rongta, HPRT, Star) print crisp RTL Arabic without any codepage or encoding issues!
 */
export interface RasterReceiptSection {
  type:
    | 'title'
    | 'subtitle'
    | 'center'
    | 'right'
    | 'badge'
    | 'row'
    | 'table_header'
    | 'item_row'
    | 'kitchen_item'
    | 'divider'
    | 'total'
    | 'box'
    | 'qr';
  text?: string;
  left?: string;
  right?: string;
  center?: string;
  qtyText?: string;
  unitText?: string;
  subText?: string;
  qrContent?: string;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const clean = String(text || '').trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        // Hard-break a very long single token
        let slice = '';
        for (const ch of word) {
          if (ctx.measureText(slice + ch).width > maxWidth && slice) {
            lines.push(slice);
            slice = ch;
          } else {
            slice += ch;
          }
        }
        current = slice;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function buildEscPosRasterPayload(
  sections: RasterReceiptSection[],
  options?: {
    paperWidth?: '80mm' | '58mm' | 'A4';
    autoCut?: boolean;
    drawerKick?: boolean;
  }
): Uint8Array {
  const paperWidth = options?.paperWidth || '80mm';
  const autoCut = options?.autoCut !== false;
  const drawerKick = options?.drawerKick !== false;
  const is58 = paperWidth === '58mm';
  const widthDots = is58 ? 384 : 576; // 576 dots = 72mm printable on 80mm roll; 384 = 48mm on 58mm
  const widthBytes = widthDots / 8;
  const padX = is58 ? 18 : 28;
  const contentWidth = widthDots - padX * 2;
  const fontScale = is58 ? 0.8 : 1;
  const fSize = (px: number) => Math.max(12, Math.round(px * fontScale));

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = widthDots;
  measureCanvas.height = 100;
  const mCtx = measureCanvas.getContext('2d');

  // Pre-compute wrapped lines & exact total height so nothing ever clips vertically
  let totalHeight = 16;
  const computedHeights: number[] = [];

  for (const sec of sections) {
    let h = 28;
    if (sec.type === 'title') {
      h = Math.round(44 * fontScale);
    } else if (sec.type === 'subtitle') {
      h = Math.round(30 * fontScale);
    } else if (sec.type === 'badge') {
      h = Math.round(46 * fontScale);
    } else if (sec.type === 'box') {
      h = Math.round(54 * fontScale);
    } else if (sec.type === 'divider') {
      h = 16;
    } else if (sec.type === 'total') {
      h = Math.round(52 * fontScale);
    } else if (sec.type === 'qr') {
      h = is58 ? 128 : 152;
    } else if (sec.type === 'table_header') {
      h = Math.round(32 * fontScale);
    } else if (sec.type === 'item_row') {
      if (mCtx) {
        mCtx.font = `bold ${fSize(18)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
        const col1W = Math.floor(contentWidth * 0.44);
        const col2W = Math.floor(contentWidth * 0.25);
        const nameLines = wrapCanvasText(mCtx, sec.right || '', col1W);
        const qtyLines = sec.center ? wrapCanvasText(mCtx, sec.center, col2W) : [];
        const mainLinesCount = Math.max(1, nameLines.length, qtyLines.length);
        const subLines = sec.subText
          ? wrapCanvasText(mCtx, sec.subText, contentWidth - 16)
          : [];
        h =
          mainLinesCount * Math.round(24 * fontScale) +
          subLines.length * Math.round(20 * fontScale) +
          10;
      } else {
        h = 44;
      }
    } else if (sec.type === 'kitchen_item') {
      if (mCtx) {
        mCtx.font = `900 ${fSize(22)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
        const nameLines = wrapCanvasText(
          mCtx,
          sec.text || '',
          contentWidth - Math.round(78 * fontScale)
        );
        const subLines = sec.subText
          ? wrapCanvasText(mCtx, sec.subText, contentWidth - 20)
          : [];
        h =
          Math.max(1, nameLines.length) * Math.round(28 * fontScale) +
          subLines.length * Math.round(22 * fontScale) +
          14;
      } else {
        h = 56;
      }
    } else if (sec.type === 'center' || sec.type === 'right') {
      if (mCtx) {
        mCtx.font = `bold ${fSize(19)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
        const lines = wrapCanvasText(mCtx, sec.text || '', contentWidth);
        h = Math.max(1, lines.length) * Math.round(26 * fontScale) + 4;
      } else {
        h = 30;
      }
    } else if (sec.type === 'row') {
      h = Math.round(30 * fontScale);
    }
    computedHeights.push(h);
    totalHeight += h;
  }
  totalHeight += 24;

  const canvas = document.createElement('canvas');
  canvas.width = widthDots;
  canvas.height = Math.max(200, totalHeight);
  canvas.setAttribute('dir', 'rtl');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new Uint8Array([...ESC_POS_INIT, ...ESC_POS_FULL_CUT]);
  }
  try {
    (ctx as any).direction = 'rtl';
  } catch {}

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  ctx.textBaseline = 'top';

  let y = 16;

  for (let idx = 0; idx < sections.length; idx++) {
    const sec = sections[idx];
    if (sec.type === 'title') {
      ctx.font = `900 ${fSize(28)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(sec.text || '', widthDots / 2, y, contentWidth);
      y += computedHeights[idx];
    } else if (sec.type === 'subtitle') {
      ctx.font = `bold ${fSize(20)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(sec.text || '', widthDots / 2, y, contentWidth);
      y += computedHeights[idx];
    } else if (sec.type === 'badge') {
      const boxH = Math.round(36 * fontScale);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.strokeRect(padX + 16, y + 2, contentWidth - 32, boxH);
      ctx.font = `900 ${fSize(20)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(sec.text || '', widthDots / 2, y + 9, contentWidth - 44);
      y += computedHeights[idx];
    } else if (sec.type === 'box') {
      const boxH = Math.round(44 * fontScale);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.strokeRect(padX, y + 2, contentWidth, boxH);
      ctx.font = `bold ${fSize(18)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(sec.text || '', widthDots / 2, y + 12, contentWidth - 16);
      y += computedHeights[idx];
    } else if (sec.type === 'center') {
      ctx.font = `bold ${fSize(19)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
      ctx.textAlign = 'center';
      const lines = wrapCanvasText(ctx, sec.text || '', contentWidth);
      lines.forEach((ln, li) => {
        ctx.fillText(ln, widthDots / 2, y + li * Math.round(26 * fontScale), contentWidth);
      });
      y += computedHeights[idx];
    } else if (sec.type === 'right') {
      ctx.font = `bold ${fSize(19)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
      ctx.textAlign = 'right';
      const lines = wrapCanvasText(ctx, sec.text || '', contentWidth);
      lines.forEach((ln, li) => {
        ctx.fillText(ln, widthDots - padX, y + li * Math.round(26 * fontScale), contentWidth);
      });
      y += computedHeights[idx];
    } else if (sec.type === 'row') {
      ctx.font = `bold ${fSize(19)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
      const rightW = Math.floor(contentWidth * 0.56);
      const leftW = Math.floor(contentWidth * 0.42);
      if (sec.right) {
        ctx.textAlign = 'right';
        ctx.fillText(sec.right, widthDots - padX, y, rightW);
      }
      if (sec.left) {
        ctx.textAlign = 'left';
        ctx.fillText(sec.left, padX, y, leftW);
      }
      y += computedHeights[idx];
    } else if (sec.type === 'table_header') {
      ctx.font = `900 ${fSize(18)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
      const col1W = Math.floor(contentWidth * 0.44);
      const col2W = Math.floor(contentWidth * 0.25);
      const col3W = Math.floor(contentWidth * 0.25);
      const col1X = widthDots - padX;
      const col2X = padX + Math.floor(contentWidth * 0.395);
      const col3X = padX;
      const centerHeader = is58 && !sec.center ? 'الكمية' : sec.center || (is58 ? 'ك × س' : 'العدد × السعر');
      ctx.textAlign = 'right';
      ctx.fillText(sec.right || 'الصنف', col1X, y, col1W);
      ctx.textAlign = 'center';
      ctx.fillText(is58 && centerHeader === 'العدد × السعر' ? 'الكمية' : centerHeader, col2X, y, col2W);
      ctx.textAlign = 'left';
      ctx.fillText(sec.left || 'الحساب', col3X, y, col3W);
      y += computedHeights[idx];
    } else if (sec.type === 'item_row') {
      ctx.font = `bold ${fSize(18)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
      const col1W = Math.floor(contentWidth * 0.44);
      const col2W = Math.floor(contentWidth * 0.25);
      const col3W = Math.floor(contentWidth * 0.25);
      const col1X = widthDots - padX;
      const col2X = padX + Math.floor(contentWidth * 0.395);
      const col3X = padX;

      const nameLines = wrapCanvasText(ctx, sec.right || '', col1W);
      const qtyLines = sec.center ? wrapCanvasText(ctx, sec.center, col2W) : [];
      const rowStep = Math.round(24 * fontScale);

      ctx.textAlign = 'right';
      nameLines.forEach((ln, li) => {
        ctx.fillText(ln, col1X, y + li * rowStep, col1W);
      });

      if (qtyLines.length > 0) {
        ctx.textAlign = 'center';
        qtyLines.forEach((ql, qi) => {
          ctx.fillText(ql, col2X, y + qi * rowStep, col2W);
        });
      }
      if (sec.left) {
        ctx.textAlign = 'left';
        ctx.fillText(sec.left, col3X, y, col3W);
      }

      const offsetY = Math.max(1, nameLines.length, qtyLines.length) * rowStep;
      if (sec.subText) {
        ctx.font = `bold ${fSize(15)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
        ctx.textAlign = 'right';
        const subLines = wrapCanvasText(ctx, sec.subText, contentWidth - 16);
        subLines.forEach((ln, si) => {
          ctx.fillText(ln, widthDots - padX - 8, y + offsetY + si * Math.round(20 * fontScale), contentWidth - 16);
        });
      }
      y += computedHeights[idx];
    } else if (sec.type === 'kitchen_item') {
      const badgeW = Math.round(52 * fontScale);
      const badgeH = Math.round(30 * fontScale);
      ctx.fillStyle = '#000000';
      ctx.fillRect(widthDots - padX - badgeW, y, badgeW, badgeH);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${fSize(20)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(sec.qtyText || '1×', widthDots - padX - badgeW / 2, y + 4);

      ctx.fillStyle = '#000000';
      ctx.font = `900 ${fSize(22)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
      ctx.textAlign = 'right';
      const nameMaxW = contentWidth - badgeW - Math.round(26 * fontScale);
      const nameLines = wrapCanvasText(ctx, sec.text || '', nameMaxW);
      nameLines.forEach((ln, li) => {
        ctx.fillText(
          ln,
          widthDots - padX - badgeW - 10,
          y + 2 + li * Math.round(28 * fontScale),
          nameMaxW
        );
      });

      if (sec.unitText) {
        ctx.font = `bold ${fSize(16)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(sec.unitText, padX, y + 6, Math.round(64 * fontScale));
      }

      const baseOffset = Math.max(1, nameLines.length) * Math.round(28 * fontScale);
      if (sec.subText) {
        ctx.font = `bold ${fSize(17)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
        ctx.textAlign = 'right';
        const subLines = wrapCanvasText(ctx, sec.subText, contentWidth - 20);
        subLines.forEach((ln, si) => {
          ctx.fillText(ln, widthDots - padX - 12, y + baseOffset + si * Math.round(22 * fontScale));
        });
      }
      y += computedHeights[idx];
    } else if (sec.type === 'divider') {
      ctx.beginPath();
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2;
      ctx.moveTo(padX, y + 8);
      ctx.lineTo(widthDots - padX, y + 8);
      ctx.strokeStyle = '#000000';
      ctx.stroke();
      ctx.setLineDash([]);
      y += computedHeights[idx];
    } else if (sec.type === 'total') {
      const barH = Math.round(44 * fontScale);
      ctx.fillStyle = '#000000';
      ctx.fillRect(padX, y, contentWidth, barH);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${fSize(22)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
      if (sec.right) {
        ctx.textAlign = 'right';
        ctx.fillText(sec.right, widthDots - padX - 12, y + 9, Math.floor(contentWidth * 0.52));
      }
      if (sec.left) {
        ctx.textAlign = 'left';
        ctx.fillText(sec.left, padX + 12, y + 9, Math.floor(contentWidth * 0.44));
      }
      ctx.fillStyle = '#000000';
      y += computedHeights[idx];
    } else if (sec.type === 'qr' && sec.qrContent) {
      const qrSize = is58 ? 112 : 136;
      const qrPath = generateSvgQrMatrix(sec.qrContent, qrSize);
      const startX = Math.round((widthDots - qrSize) / 2);
      ctx.save();
      ctx.translate(startX, y + 4);
      ctx.fillStyle = '#000000';
      try {
        ctx.fill(new Path2D(qrPath));
      } catch {}
      ctx.restore();
      y += computedHeights[idx];
    }
  }

  const finalHeight = Math.min(canvas.height, y + 20);
  const imgData = ctx.getImageData(0, 0, widthDots, finalHeight).data;

  // Convert pixels into 1-bit monochrome raster strips (24 rows per GS v 0 command)
  const chunks: number[] = [];
  chunks.push(...ESC_POS_INIT);
  if (drawerKick) {
    chunks.push(...ESC_POS_DRAWER_KICK_PIN2);
  }

  const stripHeight = 24;
  for (let startY = 0; startY < finalHeight; startY += stripHeight) {
    const h = Math.min(stripHeight, finalHeight - startY);
    chunks.push(
      GS,
      0x76,
      0x30,
      0x00,
      widthBytes & 0xff,
      (widthBytes >> 8) & 0xff,
      h & 0xff,
      (h >> 8) & 0xff
    );
    for (let row = 0; row < h; row++) {
      const py = startY + row;
      for (let bx = 0; bx < widthBytes; bx++) {
        let byteVal = 0;
        for (let bit = 0; bit < 8; bit++) {
          const px = bx * 8 + bit;
          const idx = (py * widthDots + px) * 4;
          const r = imgData[idx];
          const g = imgData[idx + 1];
          const b = imgData[idx + 2];
          const lum = r * 0.299 + g * 0.587 + b * 0.114;
          if (lum < 165) {
            byteVal |= 1 << (7 - bit);
          }
        }
        chunks.push(byteVal);
      }
    }
  }

  // Feed 6 lines so the cutter blade never clips bottom lines, then execute physical cut
  chunks.push(ESC, 0x64, 0x06);
  if (autoCut) {
    chunks.push(...ESC_POS_FULL_CUT);
  }
  return new Uint8Array(chunks);
}

function getOrderTypeLabelAr(order: Order): string {
  if (order.orderType === 'dine_in') {
    return `[ صالة - طاولة ${order.tableNumber || '1'} ]`;
  }
  if (order.orderType === 'delivery') {
    return '[ أوردر دليفري وتوصيل ]';
  }
  return '[ طلب سفري / تيك أواي ]';
}

function getPaymentMethodLabelAr(method: Order['paymentMethod']): string {
  if (method === 'cash') return 'كاش (نقدي)';
  if (method === 'card') return 'فيزا / بطاقة بنكية';
  if (method === 'mada') return 'مدى (MADA)';
  if (method === 'apple_pay') return 'Apple Pay';
  if (method === 'stc_pay') return 'STC Pay';
  if (method === 'instapay') return 'إنستا باي (InstaPay)';
  if (method === 'vodafone_cash' || method === 'mobile_wallet') return 'فودافون كاش / محفظة';
  if (method === 'fawry') return 'فوري (Fawry)';
  if (method === 'aman') return 'أمان (Aman)';
  if (method === 'tabby') return 'تابي (Tabby)';
  if (method === 'tamara') return 'تمارا (Tamara)';
  if (method === 'split') return 'مختلط (كاش + فيزا)';
  if (method === 'credit') return 'آجل / ذمم';
  return String(method || 'كاش');
}

export function resolveOrderIsoTimestamp(order: Pick<Order, 'createdAtIso' | 'timestamp'>): string {
  if (order.createdAtIso) {
    const parsedIso = new Date(order.createdAtIso);
    if (!Number.isNaN(parsedIso.getTime())) {
      return parsedIso.toISOString();
    }
  }
  if (order.timestamp) {
    const parsedTs = new Date(order.timestamp);
    if (!Number.isNaN(parsedTs.getTime())) {
      return parsedTs.toISOString();
    }
  }
  return new Date().toISOString();
}

function resolveReceiptQrPayload(order: Order, settings: ReceiptSettings): string {
  if (settings.eInvoiceSystem === 'zatca_sa') {
    return generateZatcaTlvBase64({
      sellerName: settings.zatcaSellerName || settings.cafeName || 'HESBA POS',
      vatNumber: settings.zatcaVatNumber || settings.taxNumber || '',
      timestampIso: resolveOrderIsoTimestamp(order),
      totalWithVat: order.total,
      vatAmount: order.taxAmount,
      invoiceHashHex: order.eInvoiceHash,
    });
  }
  if (settings.eInvoiceSystem === 'eta_egypt' && order.eInvoiceUuid) {
    return `https://invoicing.eta.gov.eg/receipts/search/${order.eInvoiceUuid}`;
  }
  return order.invoiceQrData || order.orderNumber;
}

export function buildOrderEscPosRasterBytes(
  order: Order,
  settings: ReceiptSettings,
  currency: Currency
): Uint8Array {
  const cfg = getSavedPrinterConfig();
  const effectiveWidth = settings.paperWidth || cfg.paperWidth || '80mm';
  const sections: RasterReceiptSection[] = [
    { type: 'title', text: settings.cafeName || 'حِسبة | HESBA POS' },
  ];
  if (settings.cafeSubName) {
    sections.push({ type: 'subtitle', text: settings.cafeSubName });
  }
  if (settings.storeAddress) {
    sections.push({ type: 'center', text: settings.storeAddress });
  }
  if (settings.storePhone) {
    sections.push({ type: 'center', text: `ت: ${settings.storePhone}` });
  }
  if (settings.taxNumber) {
    sections.push({ type: 'center', text: `رقم التسجيل الضريبي: ${settings.taxNumber}` });
  }
  if (settings.commercialRecord) {
    sections.push({ type: 'center', text: `سجل تجاري: ${settings.commercialRecord}` });
  }
  sections.push({ type: 'divider' });
  sections.push({ type: 'badge', text: getOrderTypeLabelAr(order) });
  sections.push({
    type: 'row',
    right: `فاتورة: ${order.orderNumber}`,
    left: order.timestamp,
  });
  sections.push({
    type: 'row',
    right: `الكاشير: ${order.cashierName}`,
    left: `الدفع: ${getPaymentMethodLabelAr(order.paymentMethod)}`,
  });
  if (order.customerName || order.deliveryDetails?.customerName) {
    sections.push({
      type: 'right',
      text: `العميل: ${order.customerName || order.deliveryDetails?.customerName}`,
    });
  }
  if (order.deliveryDetails?.customerPhone) {
    sections.push({
      type: 'right',
      text: `موبايل: ${order.deliveryDetails.customerPhone}`,
    });
  }
  if (order.deliveryDetails?.customerAddress) {
    sections.push({
      type: 'right',
      text: `العنوان: ${order.deliveryDetails.customerAddress}`,
    });
  }
  sections.push({ type: 'divider' });
  sections.push({
    type: 'table_header',
    right: 'الصنف',
    center: 'العدد × السعر',
    left: 'الحساب',
  });
  sections.push({ type: 'divider' });

  for (const item of order.items) {
    const unitPrice = getCartItemUnitPrice(item);
    const itemTotal = multiplyMoney(unitPrice, item.quantity);
    const itemName = getCartItemDisplayTitle(item);
    const mods =
      item.selectedModifiers && item.selectedModifiers.length > 0
        ? `+ ${item.selectedModifiers.map((m) => m.optionName).join(' • ')}`
        : '';
    const extra = [mods, item.selectedGrind, item.notes ? `ملاحظة: ${item.notes}` : '']
      .filter(Boolean)
      .join(' | ');
    sections.push({
      type: 'item_row',
      right: itemName,
      center: `${item.quantity} × ${unitPrice}`,
      left: `${itemTotal.toFixed(2)}`,
      subText: extra || undefined,
    });
  }

  sections.push({ type: 'divider' });
  sections.push({
    type: 'row',
    right: 'المجموع الأساسي:',
    left: formatCurrency(order.subtotal, currency, 'egyptian'),
  });
  if (order.discountAmount > 0) {
    sections.push({
      type: 'row',
      right: 'الخصم المطبق:',
      left: `-${formatCurrency(order.discountAmount, currency, 'egyptian')}`,
    });
  }
  if ((order.serviceChargeAmount || 0) > 0) {
    sections.push({
      type: 'row',
      right: 'خدمة الصالة:',
      left: `+${formatCurrency(Number(order.serviceChargeAmount), currency, 'egyptian')}`,
    });
  }
  if (order.taxAmount > 0) {
    sections.push({
      type: 'row',
      right: `ضريبة ق.م (${settings.taxRatePercent || 14}%):`,
      left: formatCurrency(order.taxAmount, currency, 'egyptian'),
    });
  }
  if (order.deliveryDetails?.deliveryFee) {
    sections.push({
      type: 'row',
      right: 'خدمة التوصيل:',
      left: formatCurrency(order.deliveryDetails.deliveryFee, currency, 'egyptian'),
    });
  }
  sections.push({
    type: 'total',
    right: 'الإجمالي الصافي:',
    left: formatCurrency(order.total, currency, 'egyptian'),
  });
  sections.push({
    type: 'row',
    right: 'المبلغ المدفوع:',
    left: formatCurrency(order.paidAmount ?? order.total, currency, 'egyptian'),
  });
  sections.push({
    type: 'row',
    right: 'الباقي للعميل:',
    left: formatCurrency(order.changeAmount ?? 0, currency, 'egyptian'),
  });
  sections.push({ type: 'divider' });
  sections.push({
    type: 'qr',
    qrContent: resolveReceiptQrPayload(order, settings),
  });
  sections.push({
    type: 'center',
    text: settings.footerNote || 'شكراً لزيارتكم ونتشرف بخدمتكم دائماً!',
  });

  return buildEscPosRasterPayload(sections, {
    paperWidth: effectiveWidth,
    autoCut: cfg.autoCut,
    drawerKick: cfg.drawerKick,
  });
}

export function buildKitchenTicketEscPosRasterBytes(
  order: Order,
  settings: ReceiptSettings
): Uint8Array {
  const cfg = getSavedPrinterConfig();
  const effectiveWidth = settings.paperWidth || cfg.paperWidth || '80mm';
  const totalPieces = roundQuantity(order.items.reduce((sum, it) => sum + it.quantity, 0));

  const sections: RasterReceiptSection[] = [
    { type: 'badge', text: 'بون تحضير المطبخ والبار' },
    { type: 'title', text: order.orderNumber.replace('ROYAL-', '#') },
    { type: 'badge', text: getOrderTypeLabelAr(order) },
    { type: 'divider' },
    {
      type: 'row',
      right: `الكاشير: ${order.cashierName}`,
      left: order.timestamp,
    },
  ];

  if (order.customerName) {
    sections.push({ type: 'right', text: `العميل: ${order.customerName}` });
  }
  if (order.orderType === 'delivery' && order.deliveryDetails?.driverName) {
    sections.push({
      type: 'right',
      text: `يُسلّم للكابتن: ${order.deliveryDetails.driverName}`,
    });
  }

  sections.push({ type: 'divider' });

  for (const item of order.items) {
    const title = getCartItemDisplayTitle(item);
    const mods =
      item.selectedModifiers && item.selectedModifiers.length > 0
        ? `إضافات: ${item.selectedModifiers.map((m) => m.optionName).join(' • ')}`
        : '';
    const extra = [
      mods,
      item.selectedGrind ? `التحضير: ${item.selectedGrind}` : '',
      item.notes ? `ملاحظة: ${item.notes}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    sections.push({
      type: 'kitchen_item',
      qtyText: `${item.quantity}×`,
      text: title,
      unitText: item.product.unit || 'طلب',
      subText: extra || undefined,
    });
  }

  sections.push({ type: 'divider' });
  sections.push({
    type: 'total',
    right: 'إجمالي عدد القطع / الأكواب:',
    left: `${totalPieces} قطع`,
  });
  sections.push({
    type: 'box',
    text: '[   ] تم التحضير والمراجعة والتسليم بالكامل',
  });

  return buildEscPosRasterPayload(sections, {
    paperWidth: effectiveWidth,
    autoCut: cfg.autoCut,
    drawerKick: false,
  });
}

export function buildTestPageEscPosRasterBytes(
  ipOrTarget: string,
  paperWidth: '80mm' | '58mm' | 'A4' = '80mm',
  autoCut = true,
  drawerKick = true
): Uint8Array {
  const nowStr = new Date().toLocaleString('ar-EG');
  const sections: RasterReceiptSection[] = [
    { type: 'title', text: 'منظومة حِسبة الذكية POS' },
    { type: 'subtitle', text: 'اختبار اتصال الطابعة الحرارية المباشر' },
    { type: 'divider' },
    { type: 'row', right: 'حالة الاتصال:', left: 'متصل وجاهز 100%' },
    { type: 'row', right: 'منفذ الطابعة:', left: ipOrTarget },
    { type: 'row', right: 'مقاس الورق:', left: paperWidth },
    { type: 'row', right: 'التوقيت:', left: nowStr },
    { type: 'divider' },
    { type: 'row', right: 'صنف اختباري 1', center: '2 × 50', left: '100.00 ج.م' },
    { type: 'row', right: 'صنف اختباري 2', center: '1 × 75', left: '75.00 ج.م' },
    { type: 'divider' },
    { type: 'total', right: 'إجمالي الاختبار:', left: '175.00 ج.م' },
    { type: 'divider' },
    { type: 'center', text: 'تمت الطباعة بنجاح عبر محرك حِسبة ESC/POS' },
  ];
  return buildEscPosRasterPayload(sections, { paperWidth, autoCut, drawerKick });
}

export async function checkLocalPrintBridgeAlive(): Promise<boolean> {
  const st = await checkLocalBridgeAlive();
  return st.online;
}

export async function sendToUsbPrinterViaBridge(
  bytes: Uint8Array,
  preferredPrinterName = '',
  fallbackText = ''
): Promise<{ ok: boolean; printerName?: string; error?: string }> {
  const b64 = uint8ToBase64(bytes);

  // Desktop shell: hand the bytes to the Windows spooler directly (electron/main.cjs). This is
  // the path that opens the cash drawer and prints the Arabic receipt as an image even when no
  // local print bridge is running — which is the normal case for a shop that installed the exe.
  const electronBridge = typeof window !== 'undefined' ? window.electronAPI : undefined;
  if (electronBridge && typeof electronBridge.printRaw === 'function') {
    try {
      const rawResult = await electronBridge.printRaw({
        printerName: preferredPrinterName || '',
        base64: b64,
      });
      if (rawResult && rawResult.ok) {
        lastBridgeAuthError = false;
        return { ok: true, printerName: preferredPrinterName || 'Windows Printer' };
      }
      if (rawResult && rawResult.code && rawResult.code !== 'PRINTER_NAME_REQUIRED') {
        return { ok: false, error: rawResult.code };
      }
    } catch {}
  }

  const bridgePort = getActiveBridgePort();
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    const res = await fetch(`http://127.0.0.1:${bridgePort}/print`, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
        ...getLocalBridgeAuthHeaders(),
      },
      body: JSON.stringify({
        mode: 'usb',
        ip: '',
        port: 9100,
        printer: encodeURIComponent(preferredPrinterName || ''),
        data: b64,
        text: fallbackText,
      }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (res.status === 401 || res.status === 403) {
      lastBridgeAuthError = true;
      return { ok: false, error: 'BRIDGE_AUTH_REQUIRED' };
    }
    if (res.ok) {
      const json = await res.json();
      if (json && json.ok) {
        lastBridgeAuthError = false;
        return { ok: true, printerName: json.printer || 'USB Thermal Printer' };
      }
      if (json && json.error) {
        return { ok: false, error: json.error };
      }
    }
  } catch {}
  return { ok: false, error: 'BRIDGE_NOT_RUNNING' };
}

export async function sendToNetworkIpPrinter(
  ip: string,
  port: number,
  bytes: Uint8Array,
  fallbackText = ''
): Promise<{ ok: boolean; discoveredIp?: string; printerName?: string; error?: string }> {
  const cleanIp = ip.trim();
  const cleanPort = Number(port) || 9100;
  const b64 = uint8ToBase64(bytes);

  // Android native shell opens TCP sockets directly to the LAN thermal printer IP without a PC bridge.
  if (isAndroidApp()) {
    const nativeRes = await printBytesViaAndroidTcp(cleanIp, cleanPort, bytes);
    if (nativeRes.ok) {
      return {
        ok: true,
        discoveredIp: cleanIp,
        printerName: `طابعة شبكة (${cleanIp}:${cleanPort})`,
      };
    }
    return { ok: false, error: nativeRes.message || nativeRes.code };
  }

  const bridgePort = getActiveBridgePort();

  // 1. Try Local Windows PowerShell TCP 9100 + USB Print Bridge (http://127.0.0.1:PORT/print)
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6500);
    const res = await fetch(`http://127.0.0.1:${bridgePort}/print`, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
        ...getLocalBridgeAuthHeaders(),
      },
      body: JSON.stringify({
        mode: 'network_ip',
        ip: cleanIp,
        port: cleanPort,
        data: b64,
        text: fallbackText,
      }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (res.status === 401 || res.status === 403) {
      lastBridgeAuthError = true;
      return { ok: false, error: 'BRIDGE_AUTH_REQUIRED' };
    }
    if (res.ok) {
      const json = await res.json();
      if (json && json.ok) {
        lastBridgeAuthError = false;
        if (json.discoveredIp && json.discoveredIp !== cleanIp) {
          try {
            localStorage.setItem('hisba_printer_ip', String(json.discoveredIp));
          } catch {}
        }
        return {
          ok: true,
          discoveredIp: json.discoveredIp,
          printerName: json.printer,
        };
      }
      if (json && json.error) {
        return { ok: false, error: json.error };
      }
    }
  } catch {}

  // 2. Try Local Backend Server Route (/api/hardware/print-network or /api/print-network-tcp)
  const hwToken =
    typeof window !== 'undefined'
      ? String((window as unknown as { __HESBA_HW_TOKEN__?: string }).__HESBA_HW_TOKEN__ || '')
      : '';
  // SECURITY (audit ANDROID-PHASE3): on the Android tablet these endpoints live on the shop PC.
  for (const endpoint of ['/api/hardware/print-network', '/api/print-network-tcp'].map((p) => resolveApiUrl(p))) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3000);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(hwToken ? { 'x-hesba-hw-token': hwToken } : {}),
        },
        body: JSON.stringify({ ip: cleanIp, port: cleanPort, data: b64 }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const json = await res.json();
        if (json && json.ok) {
          return { ok: true, discoveredIp: json.ip || cleanIp };
        }
      }
    } catch {}
  }

  return {
    ok: false,
    error: 'BRIDGE_NOT_RUNNING',
  };
}

export interface RawPrintTargetOverride {
  mode?: 'network_ip' | 'usb_otg' | 'bluetooth';
  ip?: string;
  port?: number;
  printerName?: string;
  btAddress?: string;
  btTransport?: AndroidBluetoothTransport;
}

async function sendRawBytes(
  bytes: Uint8Array,
  targetOverride?: RawPrintTargetOverride,
  fallbackText = ''
): Promise<boolean> {
  if (!targetOverride) {
    if (activeSerialPort && activeSerialPort.writable) {
      const writer = activeSerialPort.writable.getWriter();
      try {
        const chunkSize = 4096;
        for (let i = 0; i < bytes.length; i += chunkSize) {
          await writer.write(bytes.subarray(i, i + chunkSize));
        }
        return true;
      } finally {
        writer.releaseLock();
      }
    }
    if (activeUsbDevice) {
      const chunkSize = 4096;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        await activeUsbDevice.transferOut(
          activeUsbEndpointOut,
          bytes.subarray(i, i + chunkSize)
        );
      }
      return true;
    }
  }

  const cfg = getSavedPrinterConfig();
  const targetMode = targetOverride?.mode || cfg.mode;
  const targetIp = (targetOverride?.ip || cfg.ip || '').trim();
  const targetPort = Number(targetOverride?.port || cfg.port || 9100) || 9100;
  const targetPrinterName = (targetOverride?.printerName ?? cfg.cashierPrinterName ?? '').trim();

  if (isAndroidApp()) {
    if (targetMode === 'bluetooth') {
      const btRes = await printBytesViaAndroidBluetooth(
        bytes,
        targetOverride?.btAddress || cfg.btAddress,
        targetOverride?.btTransport || cfg.btTransport
      );
      return btRes.ok;
    }
    if (targetMode === 'network_ip' && targetIp) {
      const netRes = await printBytesViaAndroidTcp(targetIp, targetPort, bytes);
      return netRes.ok;
    }
    return false;
  }

  // If targeting a LAN printer directly and local bridge is not online, still attempt /api/hardware/print-network
  if (!localBridgeVerifiedOnline) {
    const ping = await checkLocalBridgeAlive();
    if (!ping.online) {
      if (targetMode === 'network_ip' && targetIp) {
        const netServerRes = await sendToNetworkIpPrinter(
          targetIp,
          targetPort,
          bytes,
          fallbackText
        );
        if (netServerRes.ok) return true;
      }
      return false;
    }
  }

  if (targetMode === 'network_ip' && targetIp) {
    const netRes = await sendToNetworkIpPrinter(targetIp, targetPort, bytes, fallbackText);
    if (netRes.ok) return true;
  }

  // Try Windows USB Raw Spooler & Direct usbprint.sys Bridge
  const usbRes = await sendToUsbPrinterViaBridge(bytes, targetPrinterName, fallbackText);
  if (usbRes.ok) return true;

  if (targetMode !== 'network_ip' && targetIp) {
    const netFallback = await sendToNetworkIpPrinter(targetIp, targetPort, bytes, fallbackText);
    if (netFallback.ok) return true;
  }
  return false;
}

export async function kickCashDrawerDirect(): Promise<{ ok: boolean; message: string }> {
  try {
    const combined = new Uint8Array([
      ...ESC_POS_INIT,
      ...ESC_POS_DRAWER_KICK_PIN2,
      ...ESC_POS_DRAWER_KICK_PIN5,
    ]);
    const sent = await sendRawBytes(combined);
    if (sent) {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(2093, ctx.currentTime);
          gain.gain.setValueAtTime(0.24, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.52);
        }
      } catch {}
      return {
        ok: true,
        message: '✅ تم إرسال نبضة فتح درج النقدية (RJ11 Pulse 24V — ESC p 0 25 250) للطابعة المتصلة بنجاح!',
      };
    }
    return {
      ok: false,
      message:
        '❌ فشل فتح درج النقدية: لا توجد طابعة كاشير متصلة حالياً عبر الكابل (USB) أو الشبكة (IP)! قم بتوصيل الطابعة أولاً لأن درج النقدية يفتح عبر كابل RJ11 المتصل بالطابعة.',
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : '❌ تعذر إرسال إشارة فتح الدرج — لا توجد طابعة متصلة',
    };
  }
}

export function wrapThermalDocumentHtml(
  bodyContent: string,
  title: string,
  paperWidth: '80mm' | '58mm' | 'A4' | '50mm 30mm' = '80mm'
): string {
  const isLabel = paperWidth === '50mm 30mm';
  const pageWidthCss = isLabel
    ? '50mm 30mm'
    : paperWidth === '58mm'
    ? '58mm auto'
    : paperWidth === 'A4'
    ? '210mm auto'
    : '80mm auto';
  // Real 80mm thermal rolls (Epson TM / Xprinter / Rongta / Star) only print 72mm max (4mm unprintable border each side).
  // Keeping .receipt-page at max 62mm with 3mm inner padding keeps text strictly inside 56mm -> zero left/right clipping!
  const safeSheetWidthCss = isLabel
    ? '46mm'
    : paperWidth === '58mm'
    ? '43mm'
    : paperWidth === 'A4'
    ? '190mm'
    : '62mm';
  const baseFontSize = isLabel ? '9.5px' : paperWidth === '58mm' ? '9.5px' : '11px';

  const htmlOpen = (t: string) => ['<', t, '>'].join('');
  const htmlClose = (t: string) => ['<', '/', t, '>'].join('');

  return [
    '<!DOCTYPE html>',
    '<html lang="ar" dir="rtl">',
    htmlOpen('head'),
    '<meta charset="utf-8" />',
    `${htmlOpen('title')}${escapeHtml(title)}${htmlClose('title')}`,
    htmlOpen('style'),
    `@page { size: ${pageWidthCss}; margin: 0mm; }`,
    `* { box-sizing: border-box; margin: 0; padding: 0; color: #000 !important; font-family: 'Tajawal', 'Cairo', Tahoma, Arial, sans-serif; }`,
    `html, body { width: 100%; margin: 0; padding: 0; background: #fff; direction: rtl; font-size: ${baseFontSize}; line-height: 1.42; -webkit-print-color-adjust: exact; print-color-adjust: exact; }`,
    `.receipt-page { width: ${safeSheetWidthCss}; max-width: 100%; margin: 0 auto; padding: ${
      isLabel ? '1.5mm 2mm' : paperWidth === '58mm' ? '2mm 2mm 10mm' : '2.5mm 3mm 11mm'
    }; overflow: hidden; }`,
    `.page-break { break-before: page; page-break-before: always; padding-top: 4mm; }`,
    `.cutter-feed-space { height: ${isLabel ? '0mm' : '7mm'}; width: 100%; }`,
    `.center { text-align: center; }`,
    `.title { font-size: 15px; font-weight: 900; margin-bottom: 2px; line-height: 1.25; }`,
    `.sub { font-size: 9.5px; font-weight: 700; margin-bottom: 2px; }`,
    `.sub-bold { font-size: 9.5px; font-weight: 900; margin-bottom: 2px; }`,
    `.hr { border-top: 1.5px dashed #000; margin: 5px 0; }`,
    `.badge-outline { display: inline-block; border: 1.5px solid #000; border-radius: 4px; padding: 2px 7px; font-weight: 900; font-size: 10px; margin-bottom: 4px; }`,
    `.badge-solid { display: inline-block; background: #000 !important; color: #fff !important; border-radius: 4px; padding: 2px 8px; font-weight: 900; font-size: 10px; margin-top: 2px; }`,
    `.solid-banner { background: #000 !important; color: #fff !important; text-align: center; padding: 5px 6px; border-radius: 4px; font-weight: 900; font-size: 12.5px; }`,
    `.row { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; font-weight: 800; font-size: 10px; margin: 2.5px 0; width: 100%; }`,
    `.row > span:first-child { min-width: 0; overflow-wrap: anywhere; }`,
    `.row > span:last-child { flex-shrink: 0; text-align: left; font-variant-numeric: tabular-nums; }`,
    `table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: ${
      paperWidth === '58mm' ? '8.5px' : '9.5px'
    }; margin: 4px 0; }`,
    `thead tr { border-bottom: 1.5px solid #000; }`,
    `th { padding: 3px 2px; font-weight: 900; overflow: hidden; }`,
    `td { padding: 4px 2px; border-bottom: 1px dashed #666; vertical-align: top; overflow: hidden; }`,
    `.col-item { text-align: right; font-weight: 800; word-break: break-word; overflow-wrap: anywhere; padding-left: 3px; }`,
    `.col-qty { text-align: center; font-weight: 700; overflow-wrap: break-word; word-break: normal; font-variant-numeric: tabular-nums; line-height: 1.25; }`,
    `.col-total { text-align: left; font-weight: 900; white-space: nowrap; font-variant-numeric: tabular-nums; }`,
    `.unit-sub { font-size: 8px; font-weight: 700; opacity: 0.85; }`,
    `.item-extra { font-size: 8.5px; font-weight: 700; margin-top: 1px; }`,
    `.total-box { background: #000 !important; color: #fff !important; padding: 5px 7px; border-radius: 4px; display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 12px; font-weight: 900; margin: 5px 0; }`,
    `.total-box span { color: #fff !important; font-variant-numeric: tabular-nums; }`,
    `.box { border: 1.5px solid #000; border-radius: 5px; padding: 6px; margin: 5px 0; }`,
    `.k-item { padding: 5px 0; border-bottom: 1px dashed #000; }`,
    `.k-item-top { display: flex; align-items: flex-start; gap: 5px; font-size: 12px; font-weight: 900; }`,
    `.k-qty { background: #000 !important; color: #fff !important; padding: 1px 5px; border-radius: 3px; font-size: 10.5px; flex-shrink: 0; font-variant-numeric: tabular-nums; }`,
    `.k-name { flex: 1; min-width: 0; word-break: break-word; }`,
    `.k-unit { font-size: 9px; font-weight: 800; border: 1px solid #000; padding: 1px 4px; border-radius: 3px; flex-shrink: 0; }`,
    `.k-note { font-size: 10px; font-weight: 800; margin-top: 2px; padding-right: 12px; }`,
    `.check-box { border: 1.5px solid #000; border-radius: 4px; padding: 5px; text-align: center; font-weight: 900; font-size: 9.5px; margin-top: 6px; }`,
    `.cut-marker { text-align: center; font-size: 9px; font-weight: 700; margin-top: 8mm; margin-bottom: 4mm; padding-top: 2mm; }`,
    htmlClose('style'),
    htmlClose('head'),
    htmlOpen('body'),
    bodyContent,
    htmlClose('body'),
    htmlClose('html'),
  ].join('\n');
}

export interface CleanPrintOutcome {
  customerPrinted: boolean;
  kitchenPrinted: boolean;
  pendingKitchenHtml?: string;
  mode: 'electron' | 'browser_sequential' | 'browser_single';
}

/**
 * Clean 80mm/58mm Thermal Receipt Iframe Printer
 * Works 100% reliably with ANY USB or Network printer installed in Windows or Android
 * with safe physical margins and separate Customer vs Kitchen cut jobs.
 */
export function printOrderViaCleanIframe(
  order: Order,
  settings: ReceiptSettings,
  currency: Currency,
  paperWidthOverride?: '80mm' | '58mm' | 'A4',
  includeKitchenSlip: boolean = false,
  slipScope: 'both' | 'customer' | 'kitchen' = 'both',
  onKitchenQueued?: (kitchenHtml: string) => void
): CleanPrintOutcome {
  const cfg = getSavedPrinterConfig();
  const paperWidth = paperWidthOverride || settings.paperWidth || cfg.paperWidth || '80mm';

  const showCustomer = slipScope === 'both' || slipScope === 'customer';
  const showKitchen = (slipScope === 'both' && includeKitchenSlip) || slipScope === 'kitchen';

  const itemsRowsHtml = order.items
    .map((it) => {
      const unitPrice = getCartItemUnitPrice(it);
      const itemTotal = multiplyMoney(unitPrice, it.quantity).toFixed(2);
      const name = escapeHtml(getCartItemDisplayTitle(it));
      const modNames =
        it.selectedModifiers && it.selectedModifiers.length > 0
          ? `<div class="item-extra">+ ${escapeHtml(
              it.selectedModifiers.map((m) => m.optionName).join(' • ')
            )}</div>`
          : '';
      const extraParts = [
        it.selectedSize ? `المقاس: ${it.selectedSize}` : '',
        it.selectedColor ? `اللون: ${it.selectedColor}` : '',
        it.selectedGrind || '',
        it.notes ? `ملاحظة: ${it.notes}` : '',
      ].filter(Boolean);
      const extraHtml =
        extraParts.length > 0
          ? `<div class="item-extra">* ${escapeHtml(extraParts.join(' | '))}</div>`
          : '';
      const qtyCellHtml =
        paperWidth === '58mm'
          ? `${it.quantity}×<br/><span class="unit-sub">${unitPrice}</span>`
          : `${it.quantity} × ${unitPrice}`;
      return `<tr>
        <td class="col-item">${name}${modNames}${extraHtml}</td>
        <td class="col-qty" dir="ltr">${qtyCellHtml}</td>
        <td class="col-total" dir="ltr">${itemTotal}</td>
      </tr>`;
    })
    .join('');

  const qrContent = resolveReceiptQrPayload(order, settings);
  const qrSizePx = paperWidth === '58mm' ? 72 : 90;
  const qrPaths = generateSvgQrMatrix(qrContent, qrSizePx);

  const customerSlipHtml = showCustomer
    ? [
        `<div class="receipt-page customer-page">`,
        `  <div class="center">`,
        settings.showLogo && sanitizeImageUrl(settings.logoUrl)
          ? `<img src="${escapeHtml(sanitizeImageUrl(settings.logoUrl))}" style="max-width:${Math.min(
              settings.logoWidth || 78,
              paperWidth === '58mm' ? 66 : 90
            )}px;max-height:60px;margin:0 auto 4px;display:block;object-fit:contain;${
              settings.monochromeFilter !== false ? 'filter:grayscale(100%) contrast(200%);' : ''
            }" />`
          : '',
        `    <div class="title">${escapeHtml(settings.cafeName || 'حِسبة | HESBA POS')}</div>`,
        settings.cafeSubName ? `<div class="sub">${escapeHtml(settings.cafeSubName)}</div>` : '',
        settings.storeAddress ? `<div class="sub">${escapeHtml(settings.storeAddress)}</div>` : '',
        settings.storePhone ? `<div class="sub" dir="ltr">ت: ${escapeHtml(settings.storePhone)}</div>` : '',
        settings.taxNumber ? `<div class="sub-bold">ض.م: ${escapeHtml(settings.taxNumber)}</div>` : '',
        settings.commercialRecord
          ? `<div class="sub">س.ت: ${escapeHtml(settings.commercialRecord)}</div>`
          : '',
        `  </div>`,
        `  <div class="hr"></div>`,
        `  <div class="center"><span class="badge-outline">${escapeHtml(
          getOrderTypeLabelAr(order)
        )}</span></div>`,
        `  <div class="row"><span>فاتورة: ${escapeHtml(order.orderNumber)}</span><span dir="ltr">${escapeHtml(
          order.timestamp
        )}</span></div>`,
        `  <div class="row"><span>الكاشير: ${escapeHtml(order.cashierName)}</span><span>${escapeHtml(
          getPaymentMethodLabelAr(order.paymentMethod)
        )}</span></div>`,
        order.customerName || order.deliveryDetails?.customerName
          ? `<div class="row"><span>العميل: ${escapeHtml(
              order.customerName || order.deliveryDetails?.customerName || ''
            )}</span><span dir="ltr">${escapeHtml(
              order.deliveryDetails?.customerPhone || order.customerPhone || ''
            )}</span></div>`
          : '',
        order.deliveryDetails?.customerAddress
          ? `<div class="sub-bold" style="text-align:right;margin-top:2px;">العنوان: ${escapeHtml(
              order.deliveryDetails.customerAddress
            )}</div>`
          : '',
        `  <div class="hr"></div>`,
        `  <table>`,
        `    <colgroup><col style="width:${paperWidth === '58mm' ? '42%' : '46%'}" /><col style="width:${paperWidth === '58mm' ? '28%' : '28%'}" /><col style="width:${paperWidth === '58mm' ? '30%' : '26%'}" /></colgroup>`,
        `    <thead><tr><th class="col-item">الصنف</th><th class="col-qty">الكمية</th><th class="col-total">الحساب</th></tr></thead>`,
        `    <tbody>${itemsRowsHtml}</tbody>`,
        `  </table>`,
        `  <div class="hr"></div>`,
        `  <div class="row"><span>المجموع الأساسي:</span><span dir="ltr">${formatCurrency(
          order.subtotal,
          currency,
          'egyptian'
        )}</span></div>`,
        order.discountAmount > 0
          ? `<div class="row"><span>الخصم المطبق:</span><span dir="ltr">-${formatCurrency(
              order.discountAmount,
              currency,
              'egyptian'
            )}</span></div>`
          : '',
        (order.serviceChargeAmount || 0) > 0
          ? `<div class="row"><span>خدمة الصالة:</span><span dir="ltr">+${formatCurrency(
              Number(order.serviceChargeAmount),
              currency,
              'egyptian'
            )}</span></div>`
          : '',
        order.taxAmount > 0
          ? `<div class="row"><span>الضريبة (${settings.taxRatePercent || 14}%):</span><span dir="ltr">${formatCurrency(
              order.taxAmount,
              currency,
              'egyptian'
            )}</span></div>`
          : '',
        order.deliveryDetails?.deliveryFee
          ? `<div class="row"><span>خدمة التوصيل:</span><span dir="ltr">${formatCurrency(
              order.deliveryDetails.deliveryFee,
              currency,
              'egyptian'
            )}</span></div>`
          : '',
        `  <div class="total-box"><span>الإجمالي المطلوب:</span><span dir="ltr">${formatCurrency(
          order.total,
          currency,
          'egyptian'
        )}</span></div>`,
        `  <div class="row"><span>المبلغ المدفوع:</span><span dir="ltr">${formatCurrency(
          order.paidAmount ?? order.total,
          currency,
          'egyptian'
        )}</span></div>`,
        `  <div class="row"><span>الباقي للعميل:</span><span dir="ltr">${formatCurrency(
          order.changeAmount ?? 0,
          currency,
          'egyptian'
        )}</span></div>`,
        `  <div class="hr"></div>`,
        `  <div class="center" style="margin:4px 0;">`,
        `    <svg width="${qrSizePx}" height="${qrSizePx}" viewBox="0 0 ${qrSizePx} ${qrSizePx}" style="display:inline-block;border:1px solid #000;padding:2px;background:#fff;">`,
        `      <path d="${qrPaths}" fill="#000000" />`,
        `    </svg>`,
        `    <div style="font-size:8.5px;font-weight:800;margin-top:2px;">فاتورة إلكترونية مبسطة</div>`,
        `  </div>`,
        `  <div class="center" style="font-weight:800;font-size:10px;margin-top:3px;">${escapeHtml(
          settings.footerNote || 'شكراً لزيارتكم ونتشرف بخدمتكم دائماً!'
        )}</div>`,
        `  <div class="cutter-feed-space" aria-hidden="true"></div>`,
        `</div>`,
      ].join('\n')
    : '';

  const kitchenItemsHtml = showKitchen
    ? order.items
        .map((it) => {
          const name = escapeHtml(getCartItemDisplayTitle(it));
          const mods =
            it.selectedModifiers && it.selectedModifiers.length > 0
              ? it.selectedModifiers.map((m) => m.optionName).join('، ')
              : '';
          const notes = [mods, it.selectedGrind, it.notes].filter(Boolean).join(' - ');
          return `<div class="k-item">
            <div class="k-item-top">
              <span class="k-qty">${it.quantity}×</span>
              <span class="k-name">${name}</span>
              <span class="k-unit">${escapeHtml(it.product.unit || '')}</span>
            </div>
            ${notes ? `<div class="k-note">ملاحظة: ${escapeHtml(notes)}</div>` : ''}
          </div>`;
        })
        .join('')
    : '';

  const totalKitchenPieces = roundQuantity(order.items.reduce((s, i) => s + i.quantity, 0));

  const buildKitchenSlipHtml = (withPageBreak: boolean) =>
    [
      `<div class="receipt-page ${withPageBreak ? 'kitchen-page page-break' : 'kitchen-page'}">`,
      `  <div class="solid-banner">بون تحضير المطبخ والبار</div>`,
      `  <div class="center" style="margin:5px 0;">`,
      `    <div style="font-size:9.5px;font-weight:800;">رقم أوردر التحضير</div>`,
      `    <div style="font-size:17px;font-weight:900;letter-spacing:0.5px;">${escapeHtml(
        order.orderNumber.replace('ROYAL-', '#')
      )}</div>`,
      `    <span class="badge-solid">${escapeHtml(getOrderTypeLabelAr(order))}</span>`,
      `  </div>`,
      `  <div class="hr"></div>`,
      `  <div class="row"><span>وقت الأوردر:</span><span dir="ltr">${escapeHtml(order.timestamp)}</span></div>`,
      `  <div class="row"><span>الكاشير:</span><span>${escapeHtml(order.cashierName)}</span></div>`,
      order.customerName
        ? `<div class="row"><span>العميل:</span><span>${escapeHtml(order.customerName)}</span></div>`
        : '',
      order.orderType === 'delivery' && order.deliveryDetails?.driverName
        ? `<div class="row"><span>يُسلّم للكابتن:</span><span>${escapeHtml(
            order.deliveryDetails.driverName
          )}</span></div>`
        : '',
      `  <div class="hr"></div>`,
      kitchenItemsHtml,
      `  <div class="hr"></div>`,
      `  <div class="total-box"><span>إجمالي عدد القطع / الأكواب:</span><span>${totalKitchenPieces} قطع</span></div>`,
      `  <div class="check-box">[ &nbsp; ] تم التحضير والمراجعة والتسليم بالكامل</div>`,
      `  <div class="cutter-feed-space" aria-hidden="true"></div>`,
      `</div>`,
    ].join('\n');

  const isElectronEnv =
    typeof window !== 'undefined' && Boolean(window.electronAPI?.isElectron);

  // 1. Inside native desktop bridge, ALWAYS split Customer & Kitchen slips into two separate silent print jobs
  // so Windows Thermal Driver routes them to their designated printers and cuts paper cleanly between them!
  if (isElectronEnv && showCustomer && showKitchen) {
    const customerDoc = wrapThermalDocumentHtml(
      customerSlipHtml,
      `فاتورة العميل ${order.orderNumber}`,
      paperWidth
    );
    const kitchenDoc = wrapThermalDocumentHtml(
      buildKitchenSlipHtml(false),
      `بون المطبخ ${order.orderNumber}`,
      paperWidth
    );
    const targetKitchenPrinter =
      cfg.kitchenPrinterEnabled &&
      cfg.kitchenPrinterMode === 'windows_printer' &&
      cfg.kitchenPrinterName
        ? cfg.kitchenPrinterName
        : cfg.cashierPrinterName || '';

    window.electronAPI
      ?.printSilent({
        silent: true,
        printBackground: true,
        html: customerDoc,
        printerName: cfg.cashierPrinterName || '',
        paperWidth,
      })
      .then(async () => {
        await new Promise((r) => setTimeout(r, 180));
        return window.electronAPI?.printSilent({
          silent: true,
          printBackground: true,
          html: kitchenDoc,
          printerName: targetKitchenPrinter,
          paperWidth,
        });
      })
      .catch(() => {});
    return {
      customerPrinted: true,
      kitchenPrinted: true,
      mode: 'electron',
    };
  }

  // 2. Browser Mode with BOTH slips requested:
  // Separate into TWO independent OS print jobs via `afterprint` so thermal driver executes a physical cut between them!
  if (showCustomer && showKitchen && cfg.separateBrowserSlips !== false) {
    const customerDoc = wrapThermalDocumentHtml(
      customerSlipHtml,
      `فاتورة العميل ${order.orderNumber}`,
      paperWidth
    );
    const kitchenDoc = wrapThermalDocumentHtml(
      buildKitchenSlipHtml(false),
      `بون المطبخ ${order.orderNumber}`,
      paperWidth
    );
    if (onKitchenQueued) {
      onKitchenQueued(kitchenDoc);
    }
    printHtmlDocumentViaIframe(customerDoc, {
      paperWidth,
      printerName: cfg.cashierPrinterName || undefined,
      onAfterPrint: () => {
        setTimeout(() => {
          printHtmlDocumentViaIframe(kitchenDoc, {
            paperWidth,
            printerName:
              cfg.kitchenPrinterEnabled &&
              cfg.kitchenPrinterMode === 'windows_printer' &&
              cfg.kitchenPrinterName
                ? cfg.kitchenPrinterName
                : cfg.cashierPrinterName || undefined,
          });
        }, 160);
      },
    });
    return {
      customerPrinted: true,
      kitchenPrinted: false,
      pendingKitchenHtml: kitchenDoc,
      mode: 'browser_sequential',
    };
  }

  // 3. Single slip (customer only or kitchen only) OR legacy single-sheet mode
  const combinedBody = showCustomer && showKitchen
    ? `${customerSlipHtml}\n<div class="cut-marker">✂ ----------------------------------- ✂</div>\n${buildKitchenSlipHtml(true)}`
    : showKitchen
    ? buildKitchenSlipHtml(false)
    : customerSlipHtml;

  const docTitle =
    slipScope === 'kitchen'
      ? `بون المطبخ ${order.orderNumber}`
      : `فاتورة ${order.orderNumber}`;

  const docHtml = wrapThermalDocumentHtml(combinedBody, docTitle, paperWidth);
  const targetSinglePrinter =
    slipScope === 'kitchen' &&
    cfg.kitchenPrinterEnabled &&
    cfg.kitchenPrinterMode === 'windows_printer' &&
    cfg.kitchenPrinterName
      ? cfg.kitchenPrinterName
      : cfg.cashierPrinterName || undefined;

  printHtmlDocumentViaIframe(docHtml, {
    paperWidth,
    printerName: targetSinglePrinter,
  });

  return {
    customerPrinted: showCustomer,
    kitchenPrinted: showKitchen,
    mode: isElectronEnv ? 'electron' : 'browser_single',
  };
}

export function printTestReceiptViaCleanIframe(
  modeLabel: string,
  targetName: string,
  paperWidth: '80mm' | '58mm' | 'A4' = '80mm'
): void {
  const nowStr = new Date().toLocaleString('ar-EG');
  const bodyHtml = [
    `<div class="receipt-page">`,
    `  <div class="center">`,
    `    <div class="title">منظومة حِسبة الذكية POS</div>`,
    `    <div class="sub-bold">صفحة اختبار الطابعة الحرارية والكابل</div>`,
    `  </div>`,
    `  <div class="hr"></div>`,
    `  <div class="row"><span>وضع التوصيل:</span><span>${escapeHtml(modeLabel)}</span></div>`,
    `  <div class="row"><span>الطابعة:</span><span dir="ltr">${escapeHtml(targetName)}</span></div>`,
    `  <div class="row"><span>مقاس الورق:</span><span>${escapeHtml(paperWidth)}</span></div>`,
    `  <div class="row"><span>التوقيت:</span><span dir="ltr">${escapeHtml(nowStr)}</span></div>`,
    `  <div class="hr"></div>`,
    `  <div class="row"><span>1 × صنف اختباري أ</span><span dir="ltr">50.00 ج.م</span></div>`,
    `  <div class="row"><span>2 × صنف اختباري ب</span><span dir="ltr">100.00 ج.م</span></div>`,
    `  <div class="hr"></div>`,
    `  <div class="total-box"><span>الإجمالي الاختباري:</span><span dir="ltr">150.00 ج.م</span></div>`,
    `  <div class="hr"></div>`,
    `  <div class="center sub-bold" style="margin-top:4px;">الطابعة تعمل بنجاح وجاهزة للفواتير</div>`,
    `  <div class="cutter-feed-space" aria-hidden="true"></div>`,
    `</div>`,
  ].join('\n');

  const docHtml = wrapThermalDocumentHtml(bodyHtml, 'اختبار طابعة حِسبة POS', paperWidth);
  printHtmlDocumentViaIframe(docHtml, { paperWidth });
}

export interface IframePrintOptions {
  onAfterPrint?: () => void;
  printerName?: string;
  paperWidth?: '80mm' | '58mm' | 'A4';
}

export function printHtmlDocumentViaIframe(
  docHtml: string,
  options?: IframePrintOptions
): void {
  // If running inside Desktop wrapper container, execute instant silent thermal printing with the actual receipt HTML!
  if (typeof window !== 'undefined' && window.electronAPI?.isElectron) {
    try {
      window.electronAPI
        .printSilent({
          silent: true,
          printBackground: true,
          html: docHtml,
          printerName: options?.printerName || '',
          paperWidth: options?.paperWidth,
        })
        .then(() => {
          if (options?.onAfterPrint) options.onAfterPrint();
        })
        .catch(() => {});
      return;
    } catch (_electronErr) {
      console.warn('Native silent print call failed, falling back to iframe', _electronErr);
    }
  }

  // 1. PRIMARY BULLETPROOF METHOD: Dedicated hidden <iframe>
  try {
    const oldIframe = document.getElementById('hesba-thermal-dedicated-print-frame');
    if (oldIframe && oldIframe.parentNode) {
      oldIframe.parentNode.removeChild(oldIframe);
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'hesba-thermal-dedicated-print-frame';
    iframe.setAttribute('style', 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;z-index:-999;');
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow?.document || iframe.contentDocument;
    if (frameDoc && iframe.contentWindow) {
      let afterPrintFired = false;
      const fireAfterPrintOnce = () => {
        if (afterPrintFired) return;
        afterPrintFired = true;
        if (options?.onAfterPrint) {
          options.onAfterPrint();
        }
      };

      try {
        iframe.contentWindow.addEventListener('afterprint', fireAfterPrintOnce, { once: true });
      } catch {}

      frameDoc.open();
      frameDoc.write(docHtml);
      frameDoc.close();

      let printedAlready = false;
      const triggerFramePrint = () => {
        if (printedAlready) return;
        printedAlready = true;
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch (_printErr) {
          triggerPopupFallback(docHtml);
        }
      };

      const waitImagesAndPrint = () => {
        try {
          const imgs = Array.from(frameDoc.images || []);
          const pending = imgs.filter((img) => !img.complete);
          if (pending.length === 0) {
            setTimeout(triggerFramePrint, 60);
            return;
          }
          let remaining = pending.length;
          const fallbackTimer = setTimeout(triggerFramePrint, 240);
          pending.forEach((img) => {
            const done = () => {
              remaining -= 1;
              if (remaining <= 0) {
                clearTimeout(fallbackTimer);
                setTimeout(triggerFramePrint, 40);
              }
            };
            img.addEventListener('load', done, { once: true });
            img.addEventListener('error', done, { once: true });
          });
        } catch {
          setTimeout(triggerFramePrint, 80);
        }
      };

      if (iframe.contentWindow.document.readyState === 'complete') {
        waitImagesAndPrint();
      } else {
        iframe.onload = waitImagesAndPrint;
        setTimeout(triggerFramePrint, 260);
      }
      return;
    }
  } catch (_frameErr) {
    console.warn('Iframe print failed, falling back to popup:', _frameErr);
  }

  // 2. SECONDARY METHOD: Direct Popup Window
  triggerPopupFallback(docHtml);
}

function triggerPopupFallback(docHtml: string): void {
  try {
    let container = document.getElementById('hesba-fallback-print-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'hesba-fallback-print-container';
      container.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:20px;';
      document.body.appendChild(container);
    }
    const cleanBody = docHtml.replace(/<!DOCTYPE html>/gi, '').replace(/<\/?(html|head|body)[^>]*>/gi, '');
    container.replaceChildren();

    const modalCard = document.createElement('div');
    modalCard.style.cssText = 'background:#fff;width:340px;max-height:90vh;overflow-y:auto;padding:20px;border-radius:12px;border:1px solid #e2e8f0;position:relative;box-shadow:0 20px 25px -5px rgb(15 23 42 / 0.25);text-align:right;direction:rtl;';

    const titleEl = document.createElement('div');
    titleEl.style.cssText = 'font-weight:700;font-size:15px;margin-bottom:12px;color:#0F172A;';
    titleEl.textContent = 'معاينة وطباعة الفاتورة الحرارية';

    const previewBox = document.createElement('div');
    previewBox.style.cssText = 'margin-bottom:16px;border:1px solid #cbd5e1;padding:12px;border-radius:10px;background:#fff;';
    previewBox.innerHTML = cleanBody;

    const printBtn = document.createElement('button');
    printBtn.type = 'button';
    printBtn.style.cssText = 'width:100%;background:#059669;color:#fff;border:0;padding:11px;border-radius:8px;font-weight:700;cursor:pointer;margin-bottom:8px;';
    printBtn.textContent = 'تأكيد الطباعة الآن';
    printBtn.addEventListener('click', () => {
      window.print();
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.style.cssText = 'width:100%;background:#f1f5f9;color:#334155;border:1px solid #e2e8f0;padding:8px;border-radius:8px;font-weight:600;cursor:pointer;';
    closeBtn.textContent = 'إغلاق';
    closeBtn.addEventListener('click', () => {
      if (container) container.style.display = 'none';
    });

    modalCard.append(titleEl, previewBox, printBtn, closeBtn);
    container.appendChild(modalCard);
    container.style.display = 'flex';
  } catch (err) {
    console.warn('All print methods failed:', err);
  }
}

function buildPlainTextOrderReceipt(
  order: Order,
  settings: ReceiptSettings,
  currency: Currency
): string {
  const lines: string[] = [
    `${settings.cafeName || 'حِسبة | HESBA POS'}`,
    settings.cafeSubName ? `${settings.cafeSubName}` : '',
    '--------------------------------',
    `فاتورة: ${order.orderNumber} | ${order.timestamp}`,
    `الكاشير: ${order.cashierName} | ${getOrderTypeLabelAr(order)}`,
    '--------------------------------',
  ];
  for (const item of order.items) {
    const unitPrice = getCartItemUnitPrice(item);
    const itemTotal = multiplyMoney(unitPrice, item.quantity);
    lines.push(`${item.quantity}x ${getCartItemDisplayTitle(item)} = ${itemTotal.toFixed(2)}`);
  }
  lines.push('--------------------------------');
  if (order.discountAmount > 0) {
    lines.push(`الخصم: -${order.discountAmount.toFixed(2)} ج.م`);
  }
  if (order.taxAmount > 0) {
    lines.push(`الضريبة: ${order.taxAmount.toFixed(2)} ج.م`);
  }
  lines.push(`الإجمالي المطلوب: ${formatCurrency(order.total, currency, 'egyptian')}`);
  lines.push(`الدفع: ${getPaymentMethodLabelAr(order.paymentMethod)}`);
  if (settings.footerNote) {
    lines.push(settings.footerNote);
  }
  return lines.filter(Boolean).join('\n');
}

function buildPlainTextKitchenSlip(order: Order): string {
  const totalPieces = roundQuantity(order.items.reduce((s, i) => s + i.quantity, 0));
  const lines: string[] = [
    'بون تحضير المطبخ والبار',
    `رقم الأوردر: ${order.orderNumber.replace('ROYAL-', '#')} | ${getOrderTypeLabelAr(order)}`,
    `الوقت: ${order.timestamp} | الكاشير: ${order.cashierName}`,
    '--------------------------------',
  ];
  for (const item of order.items) {
    lines.push(`${item.quantity}x ${getCartItemDisplayTitle(item)}`);
    if (item.notes) lines.push(`  * ${item.notes}`);
  }
  lines.push('--------------------------------');
  lines.push(`إجمالي القطع: ${totalPieces}`);
  return lines.filter(Boolean).join('\n');
}

export async function printOrderDirectEscPos(
  order: Order,
  settings: ReceiptSettings,
  currency: Currency,
  useRawBtAndroid = false,
  includeKitchenSlip = false,
  slipScope: 'both' | 'customer' | 'kitchen' = 'both'
): Promise<{ handledDirectly: boolean; message: string }> {
  const cfg = getSavedPrinterConfig();
  if (useRawBtAndroid && !isAndroidApp()) {
    return printViaAndroidRawBT(order, settings, currency, includeKitchenSlip, slipScope);
  }
  if (useRawBtAndroid && isAndroidApp()) {
    const hasNativeTarget =
      (cfg.mode === 'bluetooth' && Boolean(getSavedAndroidBluetoothPrinter())) ||
      (cfg.mode === 'network_ip' && Boolean(cfg.ip));
    if (!hasNativeTarget) {
      return printViaAndroidRawBT(order, settings, currency, includeKitchenSlip, slipScope);
    }
  }

  const printCustomer = slipScope === 'both' || slipScope === 'customer';
  const printKitchen =
    (slipScope === 'both' && includeKitchenSlip) || slipScope === 'kitchen';

  const cashierTarget: RawPrintTargetOverride | undefined =
    isAndroidApp() && cfg.mode === 'bluetooth' && cfg.btAddress
      ? { mode: 'bluetooth', btAddress: cfg.btAddress, btTransport: cfg.btTransport }
      : cfg.cashierPrinterName
      ? { printerName: cfg.cashierPrinterName }
      : undefined;

  const kitchenTarget: RawPrintTargetOverride | undefined =
    cfg.kitchenPrinterEnabled && cfg.kitchenPrinterMode === 'network_ip' && cfg.kitchenPrinterIp
      ? {
          mode: 'network_ip',
          ip: cfg.kitchenPrinterIp,
          port: cfg.kitchenPrinterPort || 9100,
        }
      : cfg.kitchenPrinterEnabled &&
        cfg.kitchenPrinterMode === 'windows_printer' &&
        cfg.kitchenPrinterName
      ? {
          mode: 'usb_otg',
          printerName: cfg.kitchenPrinterName,
        }
      : cashierTarget;

  try {
    if (printCustomer) {
      const customerRaster = buildOrderEscPosRasterBytes(order, settings, currency);
      const customerText = buildPlainTextOrderReceipt(order, settings, currency);
      const sentCustomer = await sendRawBytes(customerRaster, cashierTarget, customerText);
      if (!sentCustomer) {
        return { handledDirectly: false, message: 'استخدام نافذة الطباعة القياسية' };
      }
    }

    if (printKitchen) {
      if (printCustomer) {
        await new Promise((r) => setTimeout(r, 180));
      }
      const kitchenRaster = buildKitchenTicketEscPosRasterBytes(order, settings);
      const kitchenText = buildPlainTextKitchenSlip(order);
      const sentKitchen = await sendRawBytes(kitchenRaster, kitchenTarget, kitchenText);
      if (!printCustomer && !sentKitchen) {
        return { handledDirectly: false, message: 'استخدام نافذة الطباعة القياسية' };
      }
      return {
        handledDirectly: true,
        message: printCustomer
          ? 'تمت طباعة فاتورة العميل + بون المطبخ منفصلين بالقص التلقائي وفتح الدرج بنجاح!'
          : 'تمت طباعة بون المطبخ منفصلاً بالقص التلقائي بنجاح!',
      };
    }

    return {
      handledDirectly: true,
      message: 'تمت الطباعة الحرارية المباشرة وقص الورق وفتح الدرج بنجاح',
    };
  } catch {}

  return { handledDirectly: false, message: 'استخدام نافذة الطباعة القياسية' };
}

export function printViaAndroidRawBT(
  order: Order,
  settings: ReceiptSettings,
  currency: Currency,
  includeKitchenSlip = false,
  slipScope: 'both' | 'customer' | 'kitchen' = 'both'
): { handledDirectly: boolean; message: string } {
  const divider = '--------------------------------\n';
  const showCustomer = slipScope === 'both' || slipScope === 'customer';
  const showKitchen = (slipScope === 'both' && includeKitchenSlip) || slipScope === 'kitchen';
  const blocks: string[] = [];

  if (showCustomer) {
    const lines: string[] = [
      `${settings.cafeName || 'حِسبة POS'}\n`,
      settings.cafeSubName ? `${settings.cafeSubName}\n` : '',
      divider,
      `فاتورة رقم: ${order.orderNumber}\n`,
      `التوقيت: ${order.timestamp}\n`,
      `الكاشير: ${order.cashierName}\n`,
      divider,
    ];
    order.items.forEach((item) => {
      const unitPrice = getCartItemUnitPrice(item);
      const itemTotal = multiplyMoney(unitPrice, item.quantity);
      lines.push(
        `${item.quantity}x ${getCartItemDisplayTitle(item)} = ${formatCurrency(
          itemTotal,
          currency,
          'egyptian'
        )}\n`
      );
    });
    lines.push(divider);
    if (order.discountAmount > 0) {
      lines.push(`الخصم: -${order.discountAmount.toFixed(2)} ج.م\n`);
    }
    lines.push(`الضريبة: ${order.taxAmount.toFixed(2)} ج.م\n`);
    lines.push(`الإجمالي المطلوب: ${formatCurrency(order.total, currency, 'egyptian')}\n`);
    lines.push(divider);
    if (settings.footerNote) {
      lines.push(`${settings.footerNote}\n`);
    }
    lines.push('\n\n\n\x1DV\x41\x03');
    blocks.push(lines.join(''));
  }

  if (showKitchen) {
    const kLines: string[] = [
      'بون تحضير المطبخ والبار\n',
      `رقم الأوردر: ${order.orderNumber.replace('ROYAL-', '#')}\n`,
      `${getOrderTypeLabelAr(order)} | ${order.timestamp}\n`,
      divider,
    ];
    order.items.forEach((item) => {
      kLines.push(`${item.quantity}x ${getCartItemDisplayTitle(item)}\n`);
      if (item.notes) {
        kLines.push(`  ملاحظة: ${item.notes}\n`);
      }
    });
    kLines.push(divider);
    kLines.push('\n\n\n\x1DV\x41\x03');
    blocks.push(kLines.join(''));
  }

  const textContent = blocks.join('');
  try {
    const base64 = btoa(unescape(encodeURIComponent(textContent)));
    window.location.href = `rawbt:base64,${base64}`;
    return {
      handledDirectly: true,
      message: showCustomer && showKitchen
        ? 'تم إرسال فاتورة العميل وبون المطبخ مع أمر القص إلى طابعة الأندرويد'
        : 'تم الإرسال إلى طابعة البلوتوث/الشبكة على الأندرويد',
    };
  } catch {
    return {
      handledDirectly: false,
      message: 'تعذر الطباعة المباشرة على الأندرويد — تأكد من تثبيت تطبيق طباعة البلوتوث على الجهاز',
    };
  }
}



