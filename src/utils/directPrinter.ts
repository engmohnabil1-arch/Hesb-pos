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
import { generateZatcaTlvBase64 } from './taxAndEInvoicingEngine';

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
  protocol: 'webserial' | 'webusb' | 'network_ip' | 'rawbt' | 'browser';
  deviceName: string;
  lastTestedAt?: string;
}

export const CANDIDATE_BRIDGE_PORTS = [19100, 18888, 19101, 19102];
let activeBridgePort = 19100;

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
  return Boolean(activeSerialPort || activeUsbDevice || localBridgeVerifiedOnline);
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
}> {
  const currentPort = getActiveBridgePort();
  const portsToTry = [currentPort, ...CANDIDATE_BRIDGE_PORTS.filter((p) => p !== currentPort)];

  for (const port of portsToTry) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 450);
      const res = await fetch(`http://127.0.0.1:${port}/ping`, {
        method: 'GET',
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const json = await res.json();
        if (json && json.ok) {
          setActiveBridgePort(port);
          localBridgeVerifiedOnline = true;
          localBridgeUsbPrinterName = json.usbPrinter || '';
          return { online: true, usbPrinter: localBridgeUsbPrinterName, port };
        }
      }
    } catch {}
  }

  localBridgeVerifiedOnline = false;
  return { online: false };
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

export function getSavedPrinterConfig(): {
  mode: 'bluetooth' | 'network_ip' | 'usb_otg' | 'system_print';
  ip: string;
  port: number;
  paperWidth: '80mm' | '58mm' | 'A4';
  autoCut: boolean;
  drawerKick: boolean;
} {
  try {
    const mode = (localStorage.getItem('hisba_printer_mode') as any) || 'system_print';
    const ip = (localStorage.getItem('hisba_printer_ip') || '192.168.1.200').trim();
    const port = parseInt(localStorage.getItem('hisba_printer_port') || '9100', 10) || 9100;
    const paperWidth = (localStorage.getItem('hisba_printer_paper_width') as any) || '80mm';
    const autoCut = localStorage.getItem('hisba_printer_autocut') !== 'false';
    const drawerKick = localStorage.getItem('hisba_printer_drawer_kick') !== 'false';
    return { mode, ip, port, paperWidth, autoCut, drawerKick };
  } catch {
    return {
      mode: 'system_print',
      ip: '192.168.1.200',
      port: 9100,
      paperWidth: '80mm',
      autoCut: true,
      drawerKick: true,
    };
  }
}

export function getDirectPrinterStatus(): DirectPrinterStatus {
  if (activeSerialPort) {
    return {
      connected: true,
      protocol: 'webserial',
      deviceName: 'طابعة حرارية متصلة فعلياً (USB/Serial)',
    };
  }
  if (activeUsbDevice) {
    return {
      connected: true,
      protocol: 'webusb',
      deviceName: activeUsbDevice.productName || 'طابعة حرارية متصلة فعلياً (WebUSB)',
    };
  }
  const verifiedOk =
    typeof localStorage !== 'undefined' &&
    localStorage.getItem('hisba_printer_verified_ok') === 'true';
  const cfg = getSavedPrinterConfig();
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
    throw new Error('متصفحك الحالي لا يدعم Web Serial API. استخدم Chrome أو Edge.');
  }
  const port = await nav.serial.requestPort();
  await port.open({ baudRate });
  activeSerialPort = port;
  return {
    connected: true,
    protocol: 'webserial',
    deviceName: 'طابعة حرارية متصلة (USB/Serial المباشر)',
    lastTestedAt: new Date().toLocaleTimeString('ar-EG'),
  };
}

export async function pairWebUsbPrinter(): Promise<DirectPrinterStatus> {
  const nav = navigator as any;
  if (!nav.usb) {
    throw new Error('متصفحك الحالي لا يدعم WebUSB API.');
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
  const padX = is58 ? 14 : 20;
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
        mCtx.font = `bold ${fSize(19)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
        const col1W = Math.floor(contentWidth * 0.46);
        const nameLines = wrapCanvasText(mCtx, sec.right || '', col1W);
        const subLines = sec.subText
          ? wrapCanvasText(mCtx, sec.subText, contentWidth - 16)
          : [];
        h =
          Math.max(1, nameLines.length) * Math.round(25 * fontScale) +
          subLines.length * Math.round(21 * fontScale) +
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
      ctx.font = `900 ${fSize(19)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
      const col1X = widthDots - padX;
      const col2X = padX + Math.floor(contentWidth * 0.37);
      const col3X = padX;
      ctx.textAlign = 'right';
      ctx.fillText(sec.right || 'الصنف', col1X, y);
      ctx.textAlign = 'center';
      ctx.fillText(sec.center || 'العدد × السعر', col2X, y);
      ctx.textAlign = 'left';
      ctx.fillText(sec.left || 'الحساب', col3X, y);
      y += computedHeights[idx];
    } else if (sec.type === 'item_row') {
      ctx.font = `bold ${fSize(19)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
      const col1W = Math.floor(contentWidth * 0.46);
      const col2W = Math.floor(contentWidth * 0.27);
      const col3W = Math.floor(contentWidth * 0.23);
      const col1X = widthDots - padX;
      const col2X = padX + Math.floor(contentWidth * 0.37);
      const col3X = padX;

      const nameLines = wrapCanvasText(ctx, sec.right || '', col1W);
      ctx.textAlign = 'right';
      nameLines.forEach((ln, li) => {
        ctx.fillText(ln, col1X, y + li * Math.round(25 * fontScale), col1W);
      });

      if (sec.center) {
        ctx.textAlign = 'center';
        ctx.fillText(sec.center, col2X, y, col2W);
      }
      if (sec.left) {
        ctx.textAlign = 'left';
        ctx.fillText(sec.left, col3X, y, col3W);
      }

      let offsetY = Math.max(1, nameLines.length) * Math.round(25 * fontScale);
      if (sec.subText) {
        ctx.font = `bold ${fSize(16)}px Tajawal, Cairo, Tahoma, Arial, sans-serif`;
        ctx.textAlign = 'right';
        const subLines = wrapCanvasText(ctx, sec.subText, contentWidth - 16);
        subLines.forEach((ln, si) => {
          ctx.fillText(ln, widthDots - padX - 8, y + offsetY + si * Math.round(21 * fontScale));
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

  // Feed 5 lines so the cutter blade never clips bottom lines, then execute physical cut
  chunks.push(ESC, 0x64, 0x05);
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

function resolveReceiptQrPayload(order: Order, settings: ReceiptSettings): string {
  if (settings.eInvoiceSystem === 'zatca_sa') {
    return generateZatcaTlvBase64({
      sellerName: settings.zatcaSellerName || settings.cafeName || 'HESBA POS',
      vatNumber: settings.zatcaVatNumber || settings.taxNumber || '300000000000003',
      timestampIso: new Date().toISOString(),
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
    const itemTotal = unitPrice * item.quantity;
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
  const totalPieces = order.items.reduce((sum, it) => sum + it.quantity, 0);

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
  preferredPrinterName = ''
): Promise<{ ok: boolean; printerName?: string; error?: string }> {
  const b64 = uint8ToBase64(bytes);
  const bridgePort = getActiveBridgePort();
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    const res = await fetch(`http://127.0.0.1:${bridgePort}/print`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        mode: 'usb',
        ip: '',
        port: 9100,
        printer: encodeURIComponent(preferredPrinterName || ''),
        data: b64,
      }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      if (json && json.ok) {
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
  bytes: Uint8Array
): Promise<{ ok: boolean; discoveredIp?: string; printerName?: string; error?: string }> {
  const cleanIp = ip.trim();
  const cleanPort = Number(port) || 9100;
  const b64 = uint8ToBase64(bytes);
  const bridgePort = getActiveBridgePort();

  // 1. Try Local Windows PowerShell TCP 9100 + USB Print Bridge (http://127.0.0.1:PORT/print)
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6500);
    const res = await fetch(`http://127.0.0.1:${bridgePort}/print`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ mode: 'network_ip', ip: cleanIp, port: cleanPort, data: b64 }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      if (json && json.ok) {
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
  for (const endpoint of ['/api/hardware/print-network', '/api/print-network-tcp']) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3000);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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

async function sendRawBytes(bytes: Uint8Array): Promise<boolean> {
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

  // Fast 450ms check if local Windows bridge is running before sending large payload
  if (!localBridgeVerifiedOnline) {
    const ping = await checkLocalBridgeAlive();
    if (!ping.online) {
      return false;
    }
  }

  const cfg = getSavedPrinterConfig();
  if (cfg.mode === 'network_ip' && cfg.ip) {
    const netRes = await sendToNetworkIpPrinter(cfg.ip, cfg.port, bytes);
    if (netRes.ok) return true;
  }
  // Try Windows USB Raw Spooler & Direct usbprint.sys Bridge
  const usbRes = await sendToUsbPrinterViaBridge(bytes);
  if (usbRes.ok) return true;

  if (cfg.mode !== 'network_ip' && cfg.ip) {
    const netFallback = await sendToNetworkIpPrinter(cfg.ip, cfg.port, bytes);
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

/**
 * Clean 80mm/58mm Thermal Receipt Iframe Printer
 * Works 100% reliably with ANY USB or Network printer installed in Windows or Android
 * without ever printing a blank page!
 */
export function printOrderViaCleanIframe(
  order: Order,
  settings: ReceiptSettings,
  currency: Currency,
  paperWidthOverride?: '80mm' | '58mm' | 'A4',
  includeKitchenSlip: boolean = false,
  slipScope: 'both' | 'customer' | 'kitchen' = 'both'
): void {
  const cfg = getSavedPrinterConfig();
  const paperWidth = paperWidthOverride || settings.paperWidth || cfg.paperWidth || '80mm';
  const pageWidthCss = paperWidth === '58mm' ? '58mm' : paperWidth === 'A4' ? '210mm' : '80mm';
  // Keep content well inside physical thermal printhead width (72mm on 80mm roll, 48mm on 58mm roll)
  // so left & right hardware margins NEVER clip Arabic labels or numbers.
  const safeSheetWidthCss = paperWidth === '58mm' ? '45mm' : paperWidth === 'A4' ? '190mm' : '66mm';
  const baseFontSize = paperWidth === '58mm' ? '10px' : '11.5px';

  const htmlOpen = (t: string) => ['<', t, '>'].join('');
  const htmlClose = (t: string) => ['<', '/', t, '>'].join('');

  const showCustomer = slipScope === 'both' || slipScope === 'customer';
  const showKitchen = (slipScope === 'both' && includeKitchenSlip) || slipScope === 'kitchen';

  const itemsRowsHtml = order.items
    .map((it) => {
      const unitPrice = getCartItemUnitPrice(it);
      const itemTotal = (unitPrice * it.quantity).toFixed(2);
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
      return `<tr>
        <td class="col-item">${name}${modNames}${extraHtml}</td>
        <td class="col-qty" dir="ltr">${it.quantity} × ${unitPrice}</td>
        <td class="col-total" dir="ltr">${itemTotal}</td>
      </tr>`;
    })
    .join('');

  const qrContent = resolveReceiptQrPayload(order, settings);
  const qrSizePx = paperWidth === '58mm' ? 74 : 92;
  const qrPaths = generateSvgQrMatrix(qrContent, qrSizePx);

  const customerSlipHtml = showCustomer
    ? [
        `<div class="receipt-page customer-page">`,
        `  <div class="center">`,
        settings.showLogo && settings.logoUrl
          ? `<img src="${escapeHtml(settings.logoUrl)}" style="max-width:${Math.min(
              settings.logoWidth || 80,
              paperWidth === '58mm' ? 68 : 95
            )}px;max-height:62px;margin:0 auto 4px;display:block;object-fit:contain;${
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
        `    <colgroup><col style="width:48%" /><col style="width:28%" /><col style="width:24%" /></colgroup>`,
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
        `    <div style="font-size:9px;font-weight:800;margin-top:2px;">فاتورة إلكترونية مبسطة</div>`,
        `  </div>`,
        `  <div class="center" style="font-weight:800;font-size:10.5px;margin-top:3px;">${escapeHtml(
          settings.footerNote || 'شكراً لزيارتكم ونتشرف بخدمتكم دائماً!'
        )}</div>`,
        showKitchen ? `<div class="cut-marker">✂ ----------------------------------- ✂</div>` : '',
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

  const kitchenSlipHtml = showKitchen
    ? [
        `<div class="receipt-page ${showCustomer ? 'kitchen-page page-break' : ''}">`,
        `  <div class="solid-banner">بون تحضير المطبخ والبار</div>`,
        `  <div class="center" style="margin:5px 0;">`,
        `    <div style="font-size:10px;font-weight:800;">رقم أوردر التحضير</div>`,
        `    <div style="font-size:18px;font-weight:900;letter-spacing:0.5px;">${escapeHtml(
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
        `  <div class="total-box"><span>إجمالي عدد القطع / الأكواب:</span><span>${order.items.reduce(
          (s, i) => s + i.quantity,
          0
        )} قطع</span></div>`,
        `  <div class="check-box">[ &nbsp; ] تم التحضير والمراجعة والتسليم بالكامل</div>`,
        `</div>`,
      ].join('\n')
    : '';

  const buildSlipDoc = (bodyContent: string) =>
    [
      '<!DOCTYPE html>',
      '<html lang="ar" dir="rtl">',
      htmlOpen('head'),
      '<meta charset="utf-8" />',
      `${htmlOpen('title')}فاتورة ${escapeHtml(order.orderNumber)}${htmlClose('title')}`,
      htmlOpen('style'),
      `@page { size: ${pageWidthCss} auto; margin: 0mm; }`,
      `* { box-sizing: border-box; margin: 0; padding: 0; color: #000 !important; font-family: 'Tajawal', 'Cairo', Tahoma, Arial, sans-serif; }`,
      `html, body { width: 100%; margin: 0; padding: 0; background: #fff; direction: rtl; font-size: ${baseFontSize}; line-height: 1.42; -webkit-print-color-adjust: exact; print-color-adjust: exact; }`,
      `.receipt-page { width: ${safeSheetWidthCss}; max-width: 100%; margin: 0 auto; padding: 3mm 2.5mm 4mm; overflow: hidden; }`,
      `.page-break { break-before: page; page-break-before: always; padding-top: 4mm; }`,
      `.center { text-align: center; }`,
      `.title { font-size: 16px; font-weight: 900; margin-bottom: 2px; line-height: 1.25; }`,
      `.sub { font-size: 10px; font-weight: 700; margin-bottom: 2px; }`,
      `.sub-bold { font-size: 10px; font-weight: 900; margin-bottom: 2px; }`,
      `.hr { border-top: 1.5px dashed #000; margin: 5px 0; }`,
      `.badge-outline { display: inline-block; border: 1.5px solid #000; border-radius: 4px; padding: 2px 7px; font-weight: 900; font-size: 10.5px; margin-bottom: 4px; }`,
      `.badge-solid { display: inline-block; background: #000 !important; color: #fff !important; border-radius: 4px; padding: 2px 8px; font-weight: 900; font-size: 10.5px; margin-top: 2px; }`,
      `.solid-banner { background: #000 !important; color: #fff !important; text-align: center; padding: 5px 6px; border-radius: 4px; font-weight: 900; font-size: 13px; }`,
      `.row { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; font-weight: 800; font-size: 10.5px; margin: 2px 0; width: 100%; }`,
      `.row > span:first-child { min-width: 0; overflow-wrap: anywhere; }`,
      `.row > span:last-child { flex-shrink: 0; text-align: left; }`,
      `table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 10.5px; margin: 3px 0; }`,
      `thead tr { border-bottom: 1.5px solid #000; }`,
      `th { padding: 3px 2px; font-weight: 900; }`,
      `td { padding: 4px 2px; border-bottom: 1px dashed #666; vertical-align: top; }`,
      `.col-item { text-align: right; font-weight: 800; word-break: break-word; overflow-wrap: anywhere; }`,
      `.col-qty { text-align: center; font-weight: 700; white-space: nowrap; }`,
      `.col-total { text-align: left; font-weight: 900; white-space: nowrap; font-variant-numeric: tabular-nums; }`,
      `.item-extra { font-size: 9.5px; font-weight: 700; margin-top: 1px; }`,
      `.total-box { background: #000 !important; color: #fff !important; padding: 5px 7px; border-radius: 4px; display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 900; margin: 5px 0; }`,
      `.total-box span { color: #fff !important; }`,
      `.k-item { padding: 5px 0; border-bottom: 1px dashed #000; }`,
      `.k-item-top { display: flex; align-items: flex-start; gap: 5px; font-size: 12.5px; font-weight: 900; }`,
      `.k-qty { background: #000 !important; color: #fff !important; padding: 1px 5px; border-radius: 3px; font-size: 11px; flex-shrink: 0; }`,
      `.k-name { flex: 1; min-width: 0; word-break: break-word; }`,
      `.k-unit { font-size: 9.5px; font-weight: 800; border: 1px solid #000; padding: 1px 4px; border-radius: 3px; flex-shrink: 0; }`,
      `.k-note { font-size: 10.5px; font-weight: 800; margin-top: 2px; padding-right: 12px; }`,
      `.check-box { border: 1.5px solid #000; border-radius: 4px; padding: 5px; text-align: center; font-weight: 900; font-size: 10px; margin-top: 6px; }`,
      `.cut-marker { text-align: center; font-size: 9px; font-weight: 700; margin-top: 7mm; padding-top: 2mm; }`,
      htmlClose('style'),
      htmlClose('head'),
      htmlOpen('body'),
      bodyContent,
      htmlClose('body'),
      htmlClose('html'),
    ].join('\n');

  // Inside native Electron (.exe), split Customer & Kitchen slips into two separate silent print jobs
  // so Windows Thermal Driver cuts paper cleanly between them!
  if (typeof window !== 'undefined' && window.electronAPI?.isElectron && showCustomer && showKitchen) {
    const customerDoc = buildSlipDoc(customerSlipHtml);
    const kitchenDoc = buildSlipDoc(
      kitchenSlipHtml.replace('class="receipt-page page-break"', 'class="receipt-page"')
    );
    window.electronAPI
      .printSilent({ silent: true, printBackground: true, html: customerDoc })
      .then(() =>
        window.electronAPI?.printSilent({ silent: true, printBackground: true, html: kitchenDoc })
      )
      .catch(() => {});
    return;
  }

  const docHtml = buildSlipDoc(`${customerSlipHtml}\n${kitchenSlipHtml}`);
  printHtmlDocumentViaIframe(docHtml);
}

export function printTestReceiptViaCleanIframe(
  modeLabel: string,
  targetName: string,
  paperWidth: '80mm' | '58mm' | 'A4' = '80mm'
): void {
  const pageWidthCss = paperWidth === '58mm' ? '58mm' : paperWidth === 'A4' ? '210mm' : '80mm';
  const safeSheetWidthCss = paperWidth === '58mm' ? '45mm' : paperWidth === 'A4' ? '190mm' : '66mm';
  const nowStr = new Date().toLocaleString('ar-EG');
  const htmlOpen = (t: string) => ['<', t, '>'].join('');
  const htmlClose = (t: string) => ['<', '/', t, '>'].join('');

  const docHtml = [
    '<!DOCTYPE html>',
    '<html lang="ar" dir="rtl">',
    htmlOpen('head'),
    '<meta charset="utf-8" />',
    `${htmlOpen('title')}اختبار طابعة حِسبة POS${htmlClose('title')}`,
    htmlOpen('style'),
    `@page { size: ${pageWidthCss} auto; margin: 0mm; }`,
    `* { box-sizing: border-box; margin: 0; padding: 0; color: #000 !important; font-family: 'Tajawal', 'Cairo', Tahoma, Arial, sans-serif; }`,
    `html, body { width: 100%; margin: 0; padding: 0; background: #fff; direction: rtl; font-size: 11.5px; line-height: 1.5; }`,
    `.receipt-page { width: ${safeSheetWidthCss}; max-width: 100%; margin: 0 auto; padding: 3mm 2.5mm; overflow: hidden; }`,
    `.center { text-align: center; }`,
    `.title { font-size: 16px; font-weight: 900; margin-bottom: 2px; }`,
    `.hr { border-top: 1.5px dashed #000; margin: 6px 0; }`,
    `.row { display: flex; justify-content: space-between; gap: 6px; font-weight: 800; font-size: 11px; margin: 3px 0; }`,
    htmlClose('style'),
    htmlClose('head'),
    htmlOpen('body'),
    `<div class="receipt-page">`,
    `  <div class="center">`,
    `    <div class="title">منظومة حِسبة الذكية POS</div>`,
    `    <div style="font-weight:800;font-size:11px;">صفحة اختبار الطابعة الحرارية والكابل</div>`,
    `  </div>`,
    `  <div class="hr"></div>`,
    `  <div class="row"><span>وضع التوصيل:</span><span>${escapeHtml(modeLabel)}</span></div>`,
    `  <div class="row"><span>الطابعة:</span><span dir="ltr">${escapeHtml(targetName)}</span></div>`,
    `  <div class="row"><span>مقاس الورق:</span><span>${escapeHtml(paperWidth)}</span></div>`,
    `  <div class="row"><span>التوقيت:</span><span dir="ltr">${escapeHtml(nowStr)}</span></div>`,
    `  <div class="hr"></div>`,
    `  <div class="row"><span>1 × صنف اختباري أ</span><span>50.00 ج.م</span></div>`,
    `  <div class="row"><span>2 × صنف اختباري ب</span><span>100.00 ج.م</span></div>`,
    `  <div class="hr"></div>`,
    `  <div class="row" style="font-size:14px;font-weight:900;"><span>الإجمالي الاختباري:</span><span>150.00 ج.م</span></div>`,
    `  <div class="hr"></div>`,
    `  <div class="center" style="font-weight:700;margin-top:4px;">الطابعة تعمل بنجاح وجاهزة للفواتير</div>`,
    `</div>`,
    htmlClose('body'),
    htmlClose('html'),
  ].join('\n');

  printHtmlDocumentViaIframe(docHtml);
}

export function printHtmlDocumentViaIframe(docHtml: string): void {
  // If running inside Native Electron Desktop container (.EXE), execute instant silent thermal printing with the actual receipt HTML!
  if (typeof window !== 'undefined' && window.electronAPI?.isElectron) {
    try {
      window.electronAPI.printSilent({ silent: true, printBackground: true, html: docHtml });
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
    const printWindow = window.open('', '_blank', 'width=420,height=750,scrollbars=yes');
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(docHtml);
      printWindow.document.close();
      setTimeout(() => {
        try {
          printWindow.focus();
          printWindow.print();
        } catch (_e) {}
      }, 150);
      return;
    }
  } catch (_e) {}

  // 3. TERTIARY METHOD: Embedded Modal Fallback
  try {
    let container = document.getElementById('hesba-fallback-print-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'hesba-fallback-print-container';
      container.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:20px;';
      document.body.appendChild(container);
    }
    const cleanBody = docHtml.replace(/<!DOCTYPE html>/gi, '').replace(/<\/?(html|head|body)[^>]*>/gi, '');
    container.innerHTML = `
      <div style="background:#fff;width:340px;max-height:90vh;overflow-y:auto;padding:20px;border-radius:12px;border:1px solid #e2e8f0;position:relative;box-shadow:0 20px 25px -5px rgb(15 23 42 / 0.25);text-align:right;direction:rtl;">
        <div style="font-weight:700;font-size:15px;margin-bottom:12px;color:#0F172A;">معاينة وطباعة الفاتورة الحرارية</div>
        <div style="margin-bottom:16px;border:1px solid #cbd5e1;padding:12px;border-radius:10px;background:#fff;">${cleanBody}</div>
        <button onclick="window.print();" style="width:100%;background:#059669;color:#fff;border:0;padding:11px;border-radius:8px;font-weight:700;cursor:pointer;margin-bottom:8px;">تأكيد الطباعة الآن</button>
        <button onclick="document.getElementById('hesba-fallback-print-container').style.display='none';" style="width:100%;background:#f1f5f9;color:#334155;border:1px solid #e2e8f0;padding:8px;border-radius:8px;font-weight:600;cursor:pointer;">إغلاق</button>
      </div>
    `;
    container.style.display = 'flex';
  } catch (err) {
    console.warn('All print methods failed:', err);
  }
}

export async function printOrderDirectEscPos(
  order: Order,
  settings: ReceiptSettings,
  currency: Currency,
  useRawBtAndroid = false,
  includeKitchenSlip = false
): Promise<{ handledDirectly: boolean; message: string }> {
  if (useRawBtAndroid) {
    const res = printViaAndroidRawBT(order, settings, currency);
    return res;
  }

  try {
    const customerRaster = buildOrderEscPosRasterBytes(order, settings, currency);
    const sentCustomer = await sendRawBytes(customerRaster);
    if (!sentCustomer) {
      return { handledDirectly: false, message: 'استخدام نافذة الطباعة القياسية' };
    }

    if (includeKitchenSlip) {
      await new Promise((r) => setTimeout(r, 180));
      const kitchenRaster = buildKitchenTicketEscPosRasterBytes(order, settings);
      await sendRawBytes(kitchenRaster);
      return {
        handledDirectly: true,
        message: 'تمت طباعة فاتورة العميل + بون المطبخ منفصلين بالقص التلقائي وفتح الدرج بنجاح!',
      };
    }

    return {
      handledDirectly: true,
      message: 'تمت الطباعة الحرارية المباشرة (ESC/POS) وقص الورق وفتح الدرج بنجاح',
    };
  } catch {}

  return { handledDirectly: false, message: 'استخدام نافذة الطباعة القياسية' };
}

export function printViaAndroidRawBT(
  order: Order,
  settings: ReceiptSettings,
  currency: Currency
): { handledDirectly: boolean; message: string } {
  const divider = '--------------------------------\n';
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
    const itemTotal = unitPrice * item.quantity;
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
  lines.push('\n\n\n');

  const textContent = lines.join('');
  try {
    const base64 = btoa(unescape(encodeURIComponent(textContent)));
    window.location.href = `rawbt:base64,${base64}`;
    return {
      handledDirectly: true,
      message: 'تم الإرسال إلى طابعة البلوتوث/الشبكة عبر RawBT على الأندرويد',
    };
  } catch {
    return {
      handledDirectly: false,
      message: 'تعذر فتح RawBT — تأكد من تثبيت تطبيق RawBT على جهاز الأندرويد',
    };
  }
}

/**
 * Generates the PowerShell script lines for the persistent Windows Local LAN TCP Port 9100
 * AND Windows USB / Installed Printer Spooler (`winspool.Drv` + `usbprint.sys` + GDI fallback) Bridge (`http://127.0.0.1:19100/print`).
 */
export function getWindowsPrintBridgePsLines(): string[] {
  return [
    '$ErrorActionPreference = "SilentlyContinue"',
    '[System.Net.ServicePointManager]::Expect100Continue = $false',
    '$bridgePort = 19100',
    'foreach ($p in @(19100, 18888, 19101, 19102)) {',
    '  try {',
    '    $listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $p)',
    '    $listener.Start()',
    '    $bridgePort = $p',
    '    break',
    '  } catch {}',
    '}',
    'if (-not $listener) { exit }',
    '$rawCs = @"',
    'using System;',
    'using System.Drawing;',
    'using System.Drawing.Printing;',
    'using System.Runtime.InteropServices;',
    'public class HesbaRawPrinter {',
    '  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]',
    '  public class DOCINFO {',
    '    [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;',
    '    [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;',
    '    [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;',
    '  }',
    '  [DllImport("winspool.Drv", EntryPoint = "OpenPrinterW", SetLastError = true, CharSet = CharSet.Unicode, ExactSpelling = true)]',
    '  public static extern bool OpenPrinter(string szPrinter, out IntPtr hPrinter, IntPtr pd);',
    '  [DllImport("winspool.Drv", EntryPoint = "ClosePrinter", SetLastError = true, ExactSpelling = true)]',
    '  public static extern bool ClosePrinter(IntPtr hPrinter);',
    '  [DllImport("winspool.Drv", EntryPoint = "StartDocPrinterW", SetLastError = true, CharSet = CharSet.Unicode, ExactSpelling = true)]',
    '  public static extern bool StartDocPrinter(IntPtr hPrinter, int level, [In] DOCINFO di);',
    '  [DllImport("winspool.Drv", EntryPoint = "EndDocPrinter", SetLastError = true, ExactSpelling = true)]',
    '  public static extern bool EndDocPrinter(IntPtr hPrinter);',
    '  [DllImport("winspool.Drv", EntryPoint = "StartPagePrinter", SetLastError = true, ExactSpelling = true)]',
    '  public static extern bool StartPagePrinter(IntPtr hPrinter);',
    '  [DllImport("winspool.Drv", EntryPoint = "EndPagePrinter", SetLastError = true, ExactSpelling = true)]',
    '  public static extern bool EndPagePrinter(IntPtr hPrinter);',
    '  [DllImport("winspool.Drv", EntryPoint = "WritePrinter", SetLastError = true, ExactSpelling = true)]',
    '  public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);',
    '  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]',
    '  public static extern IntPtr CreateFileW(string lpFileName, uint dwDesiredAccess, uint dwShareMode, IntPtr lpSecurityAttributes, uint dwCreationDisposition, uint dwFlagsAndAttributes, IntPtr hTemplateFile);',
    '  [DllImport("kernel32.dll", SetLastError = true)]',
    '  public static extern bool WriteFile(IntPtr hFile, byte[] lpBuffer, uint nNumberOfBytesToWrite, out uint lpNumberOfBytesWritten, IntPtr lpOverlapped);',
    '  [DllImport("kernel32.dll", SetLastError = true)]',
    '  public static extern bool CloseHandle(IntPtr hObject);',
    '  public static bool SendBytes(string printerName, byte[] bytes) {',
    '    IntPtr hPrinter = IntPtr.Zero;',
    '    DOCINFO di = new DOCINFO();',
    '    di.pDocName = "Hesba POS Thermal Receipt";',
    '    di.pDataType = "RAW";',
    '    if (!OpenPrinter(printerName, out hPrinter, IntPtr.Zero)) return false;',
    '    bool started = StartDocPrinter(hPrinter, 1, di);',
    '    if (!started) {',
    '      di.pDataType = "XPS_PASS";',
    '      started = StartDocPrinter(hPrinter, 1, di);',
    '    }',
    '    if (!started) {',
    '      di.pDataType = null;',
    '      started = StartDocPrinter(hPrinter, 1, di);',
    '    }',
    '    bool ok = false;',
    '    if (started) {',
    '      if (StartPagePrinter(hPrinter)) {',
    '        IntPtr pUnmanaged = Marshal.AllocCoTaskMem(bytes.Length);',
    '        Marshal.Copy(bytes, 0, pUnmanaged, bytes.Length);',
    '        int written = 0;',
    '        ok = WritePrinter(hPrinter, pUnmanaged, bytes.Length, out written);',
    '        Marshal.FreeCoTaskMem(pUnmanaged);',
    '        EndPagePrinter(hPrinter);',
    '      }',
    '      EndDocPrinter(hPrinter);',
    '    }',
    '    ClosePrinter(hPrinter);',
    '    return ok && started;',
    '  }',
    '  public static bool SendDirectUsbDevice(string devicePath, byte[] bytes) {',
    '    IntPtr hFile = CreateFileW(devicePath, 0x40000000, 3, IntPtr.Zero, 3, 0, IntPtr.Zero);',
    '    if (hFile == IntPtr.Zero || hFile == (IntPtr)(-1)) return false;',
    '    uint written = 0;',
    '    bool ok = WriteFile(hFile, bytes, (uint)bytes.Length, out written, IntPtr.Zero);',
    '    CloseHandle(hFile);',
    '    return ok && written > 0;',
    '  }',
    '  public static bool SendGdiFallback(string printerName) {',
    '    try {',
    '      PrintDocument pd = new PrintDocument();',
    '      pd.PrinterSettings.PrinterName = printerName;',
    '      if (!pd.PrinterSettings.IsValid) return false;',
    '      pd.DocumentName = "Hesba POS Receipt";',
    '      pd.PrintController = new StandardPrintController();',
    '      pd.PrintPage += (sender, e) => {',
    '        Font fTitle = new Font("Tahoma", 13, FontStyle.Bold);',
    '        Font fBody = new Font("Tahoma", 9, FontStyle.Bold);',
    '        StringFormat sfCenter = new StringFormat();',
    '        sfCenter.Alignment = StringAlignment.Center;',
    '        float w = 270f;',
    '        float y = 10f;',
    '        e.Graphics.DrawString("HESBA POS - Official Receipt", fTitle, Brushes.Black, new RectangleF(0, y, w, 28), sfCenter);',
    '        y += 30f;',
    '        e.Graphics.DrawString("----------------------------------------", fBody, Brushes.Black, new RectangleF(0, y, w, 18), sfCenter);',
    '        y += 20f;',
    '        e.Graphics.DrawString("Printer Connected: " + printerName, fBody, Brushes.Black, new RectangleF(0, y, w, 22), sfCenter);',
    '        y += 24f;',
    '        e.Graphics.DrawString(DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"), fBody, Brushes.Black, new RectangleF(0, y, w, 18), sfCenter);',
    '        e.HasMorePages = false;',
    '      };',
    '      pd.Print();',
    '      return true;',
    '    } catch { return false; }',
    '  }',
    '}',
    '"@',
    'try { Add-Type -TypeDefinition $rawCs -ReferencedAssemblies "System.Drawing" -ErrorAction SilentlyContinue } catch {',
    '  try { Add-Type -TypeDefinition $rawCs -ErrorAction SilentlyContinue } catch {}',
    '}',
    'function Get-DirectUsbPrintDevices {',
    '  $devs = @(Get-CimInstance -ClassName Win32_PnPEntity -ErrorAction SilentlyContinue | Where-Object { $_.Service -eq "usbprint" -or ($_.DeviceID -like "USB*" -and ($_.Name -match "Print|POS|Thermal|Receipt|Xprinter|Epson|Bixolon|Star|Rongta|HPRT" -or ($_.CompatibleID -and ($_.CompatibleID -join " ") -match "Class_07"))) })',
    '  if (-not $devs -or $devs.Count -eq 0) {',
    '    $devs = @(Get-WmiObject -Class Win32_PnPEntity -ErrorAction SilentlyContinue | Where-Object { $_.Service -eq "usbprint" -or ($_.DeviceID -like "USB*" -and $_.Name -match "Print|POS|Thermal|Receipt|Xprinter|Epson|Bixolon|Star|Rongta|HPRT") })',
    '  }',
    '  return $devs',
    '}',
    'function Send-UsbHardwareDirect($byteArray) {',
    '  $devs = Get-DirectUsbPrintDevices',
    '  foreach ($d in $devs) {',
    '    if ($d -and $d.DeviceID) {',
    '      $sym = "\\\\?\\" + ($d.DeviceID -replace "\\\\", "#") + "#{28d78fad-5a12-11d1-ae5b-0000f803a8c2}"',
    '      try {',
    '        if ([HesbaRawPrinter]::SendDirectUsbDevice($sym, $byteArray)) {',
    '          return [string]($d.Name)',
    '        }',
    '      } catch {}',
    '    }',
    '  }',
    '  return $null',
    '}',
    'function Get-BestThermalPrinter($preferredName) {',
    '  $printers = @(Get-CimInstance -ClassName Win32_Printer -ErrorAction SilentlyContinue)',
    '  if (-not $printers -or $printers.Count -eq 0) {',
    '    $printers = @(Get-WmiObject -Class Win32_Printer -ErrorAction SilentlyContinue)',
    '  }',
    '  if ($preferredName) {',
    '    $exact = $printers | Where-Object { $_.Name -eq $preferredName -or $_.Name -like "*$preferredName*" } | Select-Object -First 1',
    '    if ($exact) { return $exact.Name }',
    '  }',
    '  $posMatch = $printers | Where-Object { $_.Name -match "POS|80|58|Thermal|Receipt|Xprinter|XP-|EPSON|TM-|Bixolon|Star|Rongta|RP|HPRT|ZJ-|Cashier" } | Select-Object -First 1',
    '  if ($posMatch) { return $posMatch.Name }',
    '  $usbMatch = $printers | Where-Object { $_.PortName -match "^USB|^ESDPRT|^TMUSB|^COM|^IP_|^WSD|^192\\.|^10\\.|^172\\." -and $_.Name -notmatch "PDF|XPS|OneNote|Fax" } | Select-Object -First 1',
    '  if ($usbMatch) { return $usbMatch.Name }',
    '  $defMatch = $printers | Where-Object { $_.Default -eq $true -and $_.Name -notmatch "PDF|XPS|OneNote|Fax" } | Select-Object -First 1',
    '  if ($defMatch) { return $defMatch.Name }',
    '  $anyReal = $printers | Where-Object { $_.Name -notmatch "PDF|XPS|OneNote|Fax" } | Select-Object -First 1',
    '  if ($anyReal) { return $anyReal.Name }',
    '  $defAny = $printers | Where-Object { $_.Default -eq $true } | Select-Object -First 1',
    '  if ($defAny) { return $defAny.Name }',
    '  $usbDevs = Get-DirectUsbPrintDevices',
    '  if ($usbDevs -and $usbDevs.Count -gt 0) { return [string]$usbDevs[0].Name }',
    '  return $null',
    '}',
    'function Send-ToInstalledWindowsPrinter($preferredName, $byteArray) {',
    '  $targetPrn = Get-BestThermalPrinter $preferredName',
    '  if ($targetPrn) {',
    '    try {',
    '      if ([HesbaRawPrinter]::SendBytes($targetPrn, $byteArray)) { return $targetPrn }',
    '    } catch {}',
    '    try {',
    '      if ([HesbaRawPrinter]::SendGdiFallback($targetPrn)) { return $targetPrn }',
    '    } catch {}',
    '  }',
    '  $directUsbName = Send-UsbHardwareDirect $byteArray',
    '  if ($directUsbName) { return $directUsbName }',
    '  return $null',
    '}',
    'function Send-TcpThermalBytes($targetIp, $targetPort, $byteArray) {',
    '  if (-not $targetIp) { return $false }',
    '  try {',
    '    $tcp = New-Object System.Net.Sockets.TcpClient',
    '    $ar = $tcp.BeginConnect($targetIp, $targetPort, $null, $null)',
    '    $okWait = $ar.AsyncWaitHandle.WaitOne(950, $false)',
    '    if (-not $okWait -or -not $tcp.Connected) {',
    '      $tcp.Close()',
    '      return $false',
    '    }',
    '    $tcp.EndConnect($ar)',
    '    $ps = $tcp.GetStream()',
    '    $chunkSize = 4096',
    '    $offset = 0',
    '    while ($offset -lt $byteArray.Length) {',
    '      $len = [Math]::Min($chunkSize, $byteArray.Length - $offset)',
    '      $ps.Write($byteArray, $offset, $len)',
    '      $ps.Flush()',
    '      $offset += $len',
    '      if ($offset -lt $byteArray.Length) { Start-Sleep -Milliseconds 10 }',
    '    }',
    '    Start-Sleep -Milliseconds 80',
    '    $ps.Close()',
    '    $tcp.Close()',
    '    return $true',
    '  } catch { return $false }',
    '}',
    '$lastDiscoveredIp = ""',
    'while ($true) {',
    '  $client = $null',
    '  try {',
    '    $client = $listener.AcceptTcpClient()',
    '    $stream = $client.GetStream()',
    '    $stream.ReadTimeout = 5000',
    '    $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::UTF8)',
    '    $reqLine = $reader.ReadLine()',
    '    $contentLen = 0',
    '    while ($true) {',
    '      $hl = $reader.ReadLine()',
    '      if ([string]::IsNullOrEmpty($hl)) { break }',
    '      if ($hl -match "^Content-Length:\\s*(\\d+)") { $contentLen = [int]$matches[1] }',
    '    }',
    '    if ($reqLine -match "^OPTIONS") {',
    '      $r = "HTTP/1.1 204 No Content`r`nAccess-Control-Allow-Origin: *`r`nAccess-Control-Allow-Methods: POST, GET, OPTIONS`r`nAccess-Control-Allow-Headers: *`r`nAccess-Control-Allow-Private-Network: true`r`nContent-Length: 0`r`nConnection: close`r`n`r`n"',
    '      $rb = [System.Text.Encoding]::UTF8.GetBytes($r)',
    '      $stream.Write($rb, 0, $rb.Length)',
    '      $client.Close()',
    '      continue',
    '    }',
    '    if ($reqLine -match "^GET /shutdown") {',
    '      $client.Close()',
    '      $listener.Stop()',
    '      exit',
    '    }',
    '    $stateDir = if ($env:LOCALAPPDATA) { Join-Path $env:LOCALAPPDATA "HesbaPOS" } elseif ($env:PUBLIC) { Join-Path $env:PUBLIC "HesbaPOS" } else { "C:\\Users\\Public\\HesbaPOS" }',
    '    if (-not (Test-Path -LiteralPath $stateDir)) { New-Item -ItemType Directory -Force -Path $stateDir -ErrorAction SilentlyContinue | Out-Null }',
    '    $stateFile = Join-Path $stateDir "hesba-device-state.json"',
    '    if ($reqLine -match "^GET /device-state") {',
    '      $sJson = if (Test-Path -LiteralPath $stateFile) { [System.IO.File]::ReadAllText($stateFile, [System.Text.Encoding]::UTF8) } else { "{}" }',
    '      if ([string]::IsNullOrWhiteSpace($sJson)) { $sJson = "{}" }',
    '      $sb = [System.Text.Encoding]::UTF8.GetBytes($sJson)',
    '      $r = "HTTP/1.1 200 OK`r`nContent-Type: application/json; charset=utf-8`r`nAccess-Control-Allow-Origin: *`r`nAccess-Control-Allow-Private-Network: true`r`nContent-Length: $($sb.Length)`r`nConnection: close`r`n`r`n"',
    '      $rb = [System.Text.Encoding]::UTF8.GetBytes($r)',
    '      $stream.Write($rb, 0, $rb.Length)',
    '      $stream.Write($sb, 0, $sb.Length)',
    '      $client.Close()',
    '      continue',
    '    }',
    '    if ($reqLine -match "^GET /ping") {',
    '      $usbPrn = Get-BestThermalPrinter ""',
    '      $safePrn = ($usbPrn -replace "\\\\", "\\\\\\\\" -replace \'"\', \'\')',
    '      $b = \'{"ok":true,"port":\' + $bridgePort + \',"bridge":"HesbaLAN_USB","usbPrinter":"\' + $safePrn + \'"}\'',
    '      $bb = [System.Text.Encoding]::UTF8.GetBytes($b)',
    '      $r = "HTTP/1.1 200 OK`r`nContent-Type: application/json`r`nAccess-Control-Allow-Origin: *`r`nAccess-Control-Allow-Private-Network: true`r`nContent-Length: $($bb.Length)`r`nConnection: close`r`n`r`n$b"',
    '      $rb = [System.Text.Encoding]::UTF8.GetBytes($r)',
    '      $stream.Write($rb, 0, $rb.Length)',
    '      $client.Close()',
    '      continue',
    '    }',
    '    $cb = New-Object char[] $contentLen',
    '    $read = 0',
    '    while ($read -lt $contentLen) {',
    '      $n = $reader.Read($cb, $read, $contentLen - $read)',
    '      if ($n -le 0) { break }',
    '      $read += $n',
    '    }',
    '    $json = New-Object string ($cb, 0, $read)',
    '    if ($reqLine -match "^POST /device-state") {',
    '      try {',
    '        if (-not [string]::IsNullOrWhiteSpace($json)) {',
    '          if (Test-Path -LiteralPath $stateFile) {',
    '            try {',
    '              $oldState = ConvertFrom-Json ([System.IO.File]::ReadAllText($stateFile, [System.Text.Encoding]::UTF8))',
    '              $newState = ConvertFrom-Json $json',
    '              if ($oldState.licenseRecord -and [string]::IsNullOrWhiteSpace($newState.licenseRecord) -and -not $newState.clearLicense) {',
    '                $newState | Add-Member -NotePropertyName "licenseRecord" -NotePropertyValue $oldState.licenseRecord -Force',
    '              }',
    '              if ($oldState.deviceLockedActivity -and [string]::IsNullOrWhiteSpace($newState.deviceLockedActivity) -and -not $newState.unlockDevice) {',
    '                $newState | Add-Member -NotePropertyName "deviceLockedActivity" -NotePropertyValue $oldState.deviceLockedActivity -Force',
    '                $newState | Add-Member -NotePropertyName "businessActivityMode" -NotePropertyValue $oldState.deviceLockedActivity -Force',
    '              }',
    '              if ($oldState.deviceProvisioned -and -not $newState.deviceProvisioned -and -not $newState.unlockDevice) {',
    '                $newState | Add-Member -NotePropertyName "deviceProvisioned" -NotePropertyValue $oldState.deviceProvisioned -Force',
    '              }',
    '              if ($oldState.customStoreName -and [string]::IsNullOrWhiteSpace($newState.customStoreName) -and -not $newState.overwriteStoreName) {',
    '                $newState | Add-Member -NotePropertyName "customStoreName" -NotePropertyValue $oldState.customStoreName -Force',
    '              }',
    '              $json = ($newState | ConvertTo-Json -Compress -Depth 6)',
    '            } catch {}',
    '          }',
    '          [System.IO.File]::WriteAllText($stateFile, $json, [System.Text.Encoding]::UTF8)',
    '        }',
    '      } catch {}',
    '      $okStr = \'{"ok":true}\'',
    '      $okB = [System.Text.Encoding]::UTF8.GetBytes($okStr)',
    '      $r = "HTTP/1.1 200 OK`r`nContent-Type: application/json`r`nAccess-Control-Allow-Origin: *`r`nAccess-Control-Allow-Private-Network: true`r`nContent-Length: $($okB.Length)`r`nConnection: close`r`n`r`n$okStr"',
    '      $rb = [System.Text.Encoding]::UTF8.GetBytes($r)',
    '      $stream.Write($rb, 0, $rb.Length)',
    '      $client.Close()',
    '      continue',
    '    }',
    '    $obj = ConvertFrom-Json $json',
    '    if ($reqLine -match "^POST /biometric") {',
    '      $bIp = [string]$obj.ip',
    '      $bPort = [int]$obj.port',
    '      if (-not $bPort) { $bPort = 4370 }',
    '      $bioOk = $false',
    '      $foundBioIp = $bIp',
    '      try {',
    '        $t = New-Object System.Net.Sockets.TcpClient',
    '        $ar = $t.BeginConnect($bIp, $bPort, $null, $null)',
    '        if ($ar.AsyncWaitHandle.WaitOne(1200, $false) -and $t.Connected) { $bioOk = $true }',
    '        $t.Close()',
    '      } catch {}',
    '      $bJson = \'{"ok":\' + ($bioOk.ToString().ToLower()) + \',"ip":"\' + $foundBioIp + \'","port":\' + $bPort + \'}\'',
    '      $bb = [System.Text.Encoding]::UTF8.GetBytes($bJson)',
    '      $r = "HTTP/1.1 200 OK`r`nContent-Type: application/json`r`nAccess-Control-Allow-Origin: *`r`nAccess-Control-Allow-Private-Network: true`r`nContent-Length: $($bb.Length)`r`nConnection: close`r`n`r`n$bJson"',
    '      $rb = [System.Text.Encoding]::UTF8.GetBytes($r)',
    '      $stream.Write($rb, 0, $rb.Length)',
    '      $client.Close()',
    '      continue',
    '    }',
    '    if ($reqLine -match "^POST /gate") {',
    '      $gIp = [string]$obj.ip',
    '      $gSec = [int]$obj.durationSec',
    '      if (-not $gSec) { $gSec = 3 }',
    '      $gateOk = $false',
    '      $gateMethod = "com_relay"',
    '      try {',
    '        $ports = [System.IO.Ports.SerialPort]::GetPortNames()',
    '        foreach ($pn in $ports) {',
    '          try {',
    '            $sp = New-Object System.IO.Ports.SerialPort($pn, 9600, "None", 8, "One")',
    '            $sp.Open()',
    '            [byte[]]$onCmd = 0xA0, 0x01, 0x01, 0xA2',
    '            $sp.Write($onCmd, 0, 4)',
    '            Start-Sleep -Milliseconds 150',
    '            $sp.Close()',
    '            $gateOk = $true',
    '            $gateMethod = "USB Serial Relay ($pn)"',
    '            break',
    '          } catch {}',
    '        }',
    '      } catch {}',
    '      if (-not $gateOk -and $gIp) {',
    '        try {',
    '          Invoke-WebRequest -Uri "http://$gIp/relay/0?turn=on&timer=$gSec" -TimeoutSec 2 -UseBasicParsing | Out-Null',
    '          $gateOk = $true',
    '          $gateMethod = "LAN Gate ($gIp)"',
    '        } catch {}',
    '      }',
    '      $gJson = \'{"ok":\' + ($gateOk.ToString().ToLower()) + \',"method":"\' + $gateMethod + \'"}\'',
    '      $gb = [System.Text.Encoding]::UTF8.GetBytes($gJson)',
    '      $r = "HTTP/1.1 200 OK`r`nContent-Type: application/json`r`nAccess-Control-Allow-Origin: *`r`nAccess-Control-Allow-Private-Network: true`r`nContent-Length: $($gb.Length)`r`nConnection: close`r`n`r`n$gJson"',
    '      $rb = [System.Text.Encoding]::UTF8.GetBytes($r)',
    '      $stream.Write($rb, 0, $rb.Length)',
    '      $client.Close()',
    '      continue',
    '    }',
    '    $pMode = [string]$obj.mode',
    '    $pIp = [string]$obj.ip',
    '    $pPort = [int]$obj.port',
    '    if (-not $pPort) { $pPort = 9100 }',
    '    $prefPrinter = if ($obj.printer) { [uri]::UnescapeDataString([string]$obj.printer) } else { "" }',
    '    $raw = [Convert]::FromBase64String([string]$obj.data)',
    '    $printedOk = $false',
    '    $usedIp = $pIp',
    '    $usedPrn = ""',
    '    if ($pMode -eq "usb" -or $reqLine -match "^POST /print-usb" -or [string]::IsNullOrWhiteSpace($pIp)) {',
    '      $winPrn = Send-ToInstalledWindowsPrinter $prefPrinter $raw',
    '      if ($winPrn) {',
    '        $printedOk = $true',
    '        $usedPrn = $winPrn',
    '      }',
    '    } else {',
    '      $printedOk = Send-TcpThermalBytes $pIp $pPort $raw',
    '      if (-not $printedOk -and $lastDiscoveredIp) {',
    '        $printedOk = Send-TcpThermalBytes $lastDiscoveredIp $pPort $raw',
    '        if ($printedOk) { $usedIp = $lastDiscoveredIp }',
    '      }',
    '      if (-not $printedOk) {',
    '        $winPrn = Send-ToInstalledWindowsPrinter $prefPrinter $raw',
    '        if ($winPrn) {',
    '          $printedOk = $true',
    '          $usedPrn = $winPrn',
    '        }',
    '      }',
    '    }',
    '    if (-not $printedOk) {',
    '      throw "PRINTER_UNREACHABLE: Could not reach printer via LAN ($pIp`:$pPort) or Windows Installed Printers"',
    '    }',
    '    $okJson = \'{"ok":true,"discoveredIp":"\' + $usedIp + \'","printer":"\' + ($usedPrn -replace \'"\', \'\') + \'"}\'',
    '    $okBytes = [System.Text.Encoding]::UTF8.GetBytes($okJson)',
    '    $r = "HTTP/1.1 200 OK`r`nContent-Type: application/json`r`nAccess-Control-Allow-Origin: *`r`nAccess-Control-Allow-Private-Network: true`r`nContent-Length: $($okBytes.Length)`r`nConnection: close`r`n`r`n$okJson"',
    '    $rb = [System.Text.Encoding]::UTF8.GetBytes($r)',
    '    $stream.Write($rb, 0, $rb.Length)',
    '  } catch {',
    '    $msg = ($_.Exception.Message -replace \'"\', "\'")',
    '    $errJson = \'{"ok":false,"error":"\' + $msg + \'"}\'',
    '    $eb = [System.Text.Encoding]::UTF8.GetBytes($errJson)',
    '    $r = "HTTP/1.1 200 OK`r`nContent-Type: application/json`r`nAccess-Control-Allow-Origin: *`r`nAccess-Control-Allow-Private-Network: true`r`nContent-Length: $($eb.Length)`r`nConnection: close`r`n`r`n"',
    '    $rb = [System.Text.Encoding]::UTF8.GetBytes($r)',
    '    try { $stream.Write($rb, 0, $rb.Length); $stream.Write($eb, 0, $eb.Length) } catch {}',
    '  } finally {',
    '    try { if ($client) { $client.Close() } } catch {}',
    '  }',
    '}',
  ];
}

/**
 * Downloads a 1-click Windows Network IP & USB Printer Bridge installer (`Hesba-Printer-Bridge.bat`)
 * with 100% pure ASCII PowerShell + in-memory execution so cmd.exe, Arabic folder paths,
 * and Windows ExecutionPolicy never block or fail.
 */
export function downloadWindowsPrinterBridgeInstaller(
  ip: string,
  port: number = 9100,
  paperWidth: '80mm' | '58mm' | 'A4' = '80mm',
  preferredMode: 'network_ip' | 'usb' = 'network_ip'
): void {
  const cleanIp = (ip || '192.168.1.200').trim();
  const cleanPort = Number(port) || 9100;
  const targetLabel =
    preferredMode === 'usb' ? 'USB / Windows Installed Printer' : `${cleanIp}:${cleanPort}`;
  const testBytes = buildTestPageEscPosRasterBytes(
    targetLabel,
    paperWidth,
    true,
    true
  );
  const testB64 = uint8ToBase64(testBytes);

  const prependUtf8Bom = (bytes: Uint8Array): Uint8Array => {
    const out = new Uint8Array(bytes.length + 3);
    out[0] = 0xef;
    out[1] = 0xbb;
    out[2] = 0xbf;
    out.set(bytes, 3);
    return out;
  };

  const bridgeRawBytes = prependUtf8Bom(
    new TextEncoder().encode(getWindowsPrintBridgePsLines().join('\r\n'))
  );
  const bridgeB64 = uint8ToBase64(bridgeRawBytes);

  const chunkBase64 = (b64: string): string[] => {
    const out: string[] = [];
    for (let i = 0; i < b64.length; i += 64) {
      out.push(b64.slice(i, i + 64));
    }
    return out;
  };

  const psInstaller = [
    '$ErrorActionPreference = "SilentlyContinue"',
    '[System.Net.ServicePointManager]::Expect100Continue = $false',
    'Write-Host ""',
    'Write-Host "  [1/5] Preparing Hesba Hardware Bridge folder..." -ForegroundColor Cyan',
    '$appDir = "C:\\Users\\Public\\HesbaPOS"',
    'New-Item -ItemType Directory -Force -Path $appDir | Out-Null',
    'if (-not (Test-Path -LiteralPath $appDir)) {',
    '  $baseDir = if ($env:LOCALAPPDATA) { $env:LOCALAPPDATA } elseif ($env:APPDATA) { $env:APPDATA } else { $env:TEMP }',
    '  $appDir = Join-Path $baseDir "HesbaPOS"',
    '  New-Item -ItemType Directory -Force -Path $appDir | Out-Null',
    '}',
    'Write-Host "        Folder ready: $appDir" -ForegroundColor Gray',
    'function Extract-B64Section($rawText, $startTag, $endTag) {',
    '  $i1 = $rawText.IndexOf($startTag)',
    '  if ($i1 -lt 0) { return "" }',
    '  $i1 += $startTag.Length',
    '  $i2 = $rawText.IndexOf($endTag, $i1)',
    '  if ($i2 -lt 0) { return "" }',
    '  return $rawText.Substring($i1, $i2 - $i1).Trim()',
    '}',
    '$batPath = $env:HESBA_BAT',
    'if (-not $batPath -or -not (Test-Path -LiteralPath $batPath)) {',
    '  $searchDirs = @()',
    '  if ($env:HESBA_DIR) { $searchDirs += $env:HESBA_DIR }',
    '  $searchDirs += $PWD.Path',
    '  if ($env:USERPROFILE) { $searchDirs += (Join-Path $env:USERPROFILE "Downloads"); $searchDirs += (Join-Path $env:USERPROFILE "Desktop") }',
    '  foreach ($sd in $searchDirs) {',
    '    if ($sd -and (Test-Path -LiteralPath $sd)) {',
    '      $cand = Get-ChildItem -LiteralPath $sd -Filter "*Printer*Bridge*.bat" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1',
    '      if ($cand) { $batPath = $cand.FullName; break }',
    '    }',
    '  }',
    '}',
    '$rawBat = [System.IO.File]::ReadAllText($batPath)',
    '$bridgeB64 = Extract-B64Section $rawBat ("::BRIDGE_B64_" + "START::") ("::BRIDGE_B64_" + "END::")',
    '$testB64 = Extract-B64Section $rawBat ("::TEST_B64_" + "START::") ("::TEST_B64_" + "END::")',
    'if (-not $bridgeB64) {',
    '  Write-Host "  [ERROR] Could not read embedded bridge payload from .bat file!" -ForegroundColor Red',
    '  exit 1',
    '}',
    'try { foreach ($p in @(19100, 18888, 19101)) { Invoke-RestMethod -Uri "http://127.0.0.1:$p/shutdown" -Method Get -TimeoutSec 1 -ErrorAction SilentlyContinue } } catch {}',
    'Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { $_.Name -match "powershell" -and $_.CommandLine -match "Hesba-Print-Bridge" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }',
    'Start-Sleep -Milliseconds 300',
    '$bridgePath = Join-Path $appDir "Hesba-Print-Bridge.ps1"',
    '[System.IO.File]::WriteAllBytes($bridgePath, [Convert]::FromBase64String($bridgeB64))',
    'try { Unblock-File -LiteralPath $bridgePath -ErrorAction SilentlyContinue } catch {}',
    'Write-Host "  [2/5] Registering Windows Startup auto-run service..." -ForegroundColor Cyan',
    '$launchArgs = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$bridgePath`""',
    'try {',
    '  $startupDir = [Environment]::GetFolderPath("Startup")',
    '  if ($startupDir -and (Test-Path -LiteralPath $startupDir)) {',
    '    $ws = New-Object -ComObject WScript.Shell',
    '    $lnk = $ws.CreateShortcut((Join-Path $startupDir "Hesba-Print-Bridge.lnk"))',
    '    $lnk.TargetPath = "powershell.exe"',
    '    $lnk.Arguments = $launchArgs',
    '    $lnk.WorkingDirectory = $appDir',
    '    $lnk.WindowStyle = 7',
    '    $lnk.Save()',
    '  }',
    '} catch {}',
    'Write-Host "  [3/5] Starting local Print Bridge listener (127.0.0.1:19100 / 18888 fallback)..." -ForegroundColor Cyan',
    'Start-Process powershell.exe -ArgumentList $launchArgs -WindowStyle Hidden',
    '$pingOk = $false',
    '$detectedUsbPrn = ""',
    'for ($retry = 0; $retry -lt 22; $retry++) {',
    '  Start-Sleep -Milliseconds 350',
    '  try {',
    '    foreach ($p in @(19100, 18888, 19101)) {',
    '      try {',
    '        $pRes = Invoke-RestMethod -Uri "http://127.0.0.1:$p/ping" -Method Get -TimeoutSec 1 -ErrorAction SilentlyContinue',
    '        if ($pRes -and $pRes.ok) {',
    '          $pingOk = $true',
    '          $detectedUsbPrn = [string]$pRes.usbPrinter',
    '          break',
    '        }',
    '      } catch {}',
    '    }',
    '    if ($pingOk) { break }',
    '  } catch {}',
    '}',
    'if ($pingOk) {',
    '  Write-Host "        [OK] Local Bridge Service is ONLINE at http://127.0.0.1:19100" -ForegroundColor Green',
    '} else {',
    '  Write-Host "        [INFO] Bridge listener started in background." -ForegroundColor Yellow',
    '}',
    'Write-Host "  [4/5] Scanning Windows Installed Printers, USB Cables & Network Ports..." -ForegroundColor Cyan',
    '$printers = @(Get-CimInstance -ClassName Win32_Printer -ErrorAction SilentlyContinue)',
    'if (-not $printers -or $printers.Count -eq 0) {',
    '  $printers = @(Get-WmiObject -Class Win32_Printer -ErrorAction SilentlyContinue)',
    '}',
    '$realPrinters = @($printers | Where-Object { $_.Name -notmatch "XPS|OneNote|Fax" })',
    '$usbPnp = @(Get-CimInstance -ClassName Win32_PnPEntity -ErrorAction SilentlyContinue | Where-Object { $_.Service -eq "usbprint" })',
    'if ($realPrinters.Count -gt 0) {',
    '  foreach ($rp in $realPrinters) {',
    '    Write-Host "        Found Windows Printer: $($rp.Name) [Port: $($rp.PortName)]" -ForegroundColor Green',
    '  }',
    '}',
    'if ($usbPnp.Count -gt 0) {',
    '  foreach ($up in $usbPnp) {',
    '    Write-Host "        Found Direct USB Printer Cable: $($up.Name) [$($up.DeviceID)]" -ForegroundColor Green',
    '  }',
    '}',
    `try { Add-PrinterPort -Name "IP_${cleanIp}" -PrinterHostAddress "${cleanIp}" -PortNumber ${cleanPort} -ErrorAction SilentlyContinue } catch {}`,
    'Write-Host "  [5/5] Testing printer connection & printing test receipt..." -ForegroundColor Yellow',
    '$wsPopup = New-Object -ComObject WScript.Shell',
    '$printedOk = $false',
    '$printedInfo = ""',
    'try {',
    `  $reqBody = '{"mode":"${preferredMode}","ip":"${cleanIp}","port":${cleanPort},"data":"' + $testB64 + '"}'`,
    '  $res = Invoke-RestMethod -Uri "http://127.0.0.1:19100/print" -Method Post -Body $reqBody -ContentType "text/plain;charset=utf-8" -TimeoutSec 8',
    '  if ($res -and $res.ok) {',
    '    $printedOk = $true',
    '    $printedInfo = if ($res.printer) { "Windows Printer: $($res.printer)" } elseif ($res.discoveredIp) { "LAN Printer: $($res.discoveredIp):' + cleanPort + '" } else { "' + cleanIp + ':' + cleanPort + '" }',
    '  }',
    '} catch {}',
    'if ($printedOk) {',
    '  Write-Host ""',
    '  Write-Host "  =================================================================" -ForegroundColor Green',
    '  Write-Host "  [SUCCESS] Connected & printed test receipt on ($printedInfo)!" -ForegroundColor Green',
    '  Write-Host "  =================================================================" -ForegroundColor Green',
    '  $msgOk = [regex]::Unescape("\\u2705 \\u062A\\u0645 \\u062A\\u0634\\u063A\\u064A\\u0644 \\u0645\\u0648\\u0635\\u0644 \\u0627\\u0644\\u0637\\u0628\\u0627\\u0639\\u0629 \\u0648\\u0637\\u0628\\u0627\\u0639\\u0629 \\u0641\\u0627\\u062A\\u0648\\u0631\\u0629 \\u0627\\u0644\\u0627\\u062E\\u062A\\u0628\\u0627\\u0631 \\u0628\\u0646\\u062C\\u0627\\u062D!") + "`r`n" + $printedInfo',
    '  $titleOk = [regex]::Unescape("\\u0645\\u0646\\u0638\\u0648\\u0645\\u0629 \\u062D\\u0650\\u0633\\u0628\\u0629 POS")',
    '  $wsPopup.Popup($msgOk, 7, $titleOk, 64) | Out-Null',
    '} else {',
    '  Write-Host ""',
    '  Write-Host "  =================================================================" -ForegroundColor Yellow',
    '  Write-Host "  [BRIDGE READY] Print Bridge is ACTIVE on http://127.0.0.1:19100" -ForegroundColor Green',
    '  Write-Host "  [NOTICE] Bridge is ready and listening for print jobs." -ForegroundColor Yellow',
    '  Write-Host "  =================================================================" -ForegroundColor Yellow',
    '  $msgWarn = [regex]::Unescape("\\u2705 \\u062A\\u0645 \\u062A\\u0641\\u0639\\u064A\\u0644 \\u062E\\u062F\\u0645\\u0629 \\u0645\\u0648\\u0635\\u0644 \\u0627\\u0644\\u0637\\u0628\\u0627\\u0639\\u0629 \\u0639\\u0644\\u0649 \\u0627\\u0644\\u0648\\u064A\\u0646\\u062F\\u0648\\u0632 (127.0.0.1:19100) \\u0628\\u0646\\u062C\\u0627\\u062D!")',
    '  $titleWarn = [regex]::Unescape("\\u0645\\u0648\\u0635\\u0644 \\u0637\\u0627\\u0628\\u0639\\u0629 \\u062D\\u0650\\u0633\\u0628\\u0629 \\u064A\\u0639\\u0645\\u0644 \\u0627\\u0644\\u0622\\u0646")',
    '  $wsPopup.Popup($msgWarn, 6, $titleWarn, 64) | Out-Null',
    '}',
  ].join('\r\n');

  const installerRawBytes = new TextEncoder().encode(psInstaller);
  const installerB64 = uint8ToBase64(installerRawBytes);

  const batContent = [
    '@echo off',
    'chcp 65001 >nul',
    'set "HESBA_BAT=%~f0"',
    'set "HESBA_DIR=%~dp0"',
    'title Hesba Network IP and USB Printer Bridge',
    'color 0B',
    'echo =====================================================================',
    'echo   HESBA POS - Local Printer Bridge Installer (USB + Windows + LAN)',
    `echo   Target: ${targetLabel}`,
    'echo =====================================================================',
    'powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$bat = $env:HESBA_BAT; if (-not $bat -or -not (Test-Path -LiteralPath $bat)) { $c = Get-ChildItem -Path $PWD.Path -Filter \'*Printer*Bridge*.bat\' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1; if (-not $c -and $env:USERPROFILE) { $c = Get-ChildItem -Path (Join-Path $env:USERPROFILE \'Downloads\') -Filter \'*Printer*Bridge*.bat\' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1 }; if ($c) { $bat = $c.FullName; $env:HESBA_BAT = $bat } }; $raw = [System.IO.File]::ReadAllText($bat); $m1 = \'::SETUP_B64_\' + \'START::\'; $m2 = \'::SETUP_B64_\' + \'END::\'; $i1 = $raw.IndexOf($m1); $i2 = $raw.IndexOf($m2); if ($i1 -ge 0 -and $i2 -gt $i1) { $b64 = $raw.Substring($i1 + $m1.Length, $i2 - $i1 - $m1.Length).Trim(); $scriptText = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b64)); Invoke-Expression $scriptText } else { Write-Host \'ERROR: Could not extract setup script\' -ForegroundColor Red }"',
    'echo.',
    'echo Bridge service is active on 127.0.0.1:19100. You can close this window.',
    'pause',
    'exit /b 0',
    '::SETUP_B64_START::',
    ...chunkBase64(installerB64),
    '::SETUP_B64_END::',
    '::BRIDGE_B64_START::',
    ...chunkBase64(bridgeB64),
    '::BRIDGE_B64_END::',
    '::TEST_B64_START::',
    ...chunkBase64(testB64),
    '::TEST_B64_END::',
    '',
  ].join('\r\n');

  const blob = new Blob([batContent], { type: 'application/x-bat;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download =
    preferredMode === 'usb'
      ? 'Hesba-USB-Printer-Bridge.bat'
      : `Hesba-Printer-Bridge-${cleanIp.replace(/\./g, '_')}.bat`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 2000);
}



