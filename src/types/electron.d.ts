export interface ElectronPrinterInfo {
  name: string;
  displayName: string;
  description: string;
  status: number;
  isDefault: boolean;
}

export interface ElectronPrintOptions {
  printerName?: string;
  silent?: boolean;
  printBackground?: boolean;
  copies?: number;
  html?: string;
  paperWidth?: '80mm' | '58mm' | 'A4';
}

export interface ElectronPrintResult {
  success: boolean;
  failureReason?: string;
}

export interface ElectronRawPrintOptions {
  printerName: string;
  base64: string;
}

export interface ElectronRawPrintResult {
  ok: boolean;
  code?: string;
  detail?: string;
}

export interface ElectronHardwareAPI {
  isElectron: boolean;
  platform: string;
  getHardwareId: () => Promise<string>;
  getPrinters: () => Promise<ElectronPrinterInfo[]>;
  printSilent: (options?: ElectronPrintOptions) => Promise<ElectronPrintResult>;
  printRaw: (options: ElectronRawPrintOptions) => Promise<ElectronRawPrintResult>;
  kickCashDrawer: (printerName?: string) => Promise<{ success: boolean; error?: string }>;
  toggleKiosk: (enable?: boolean) => Promise<boolean>;
  minimizeApp: () => Promise<void>;
  maximizeApp: () => Promise<void>;
  exitApp: () => Promise<void>;
}

declare global {
  interface Window {
    electronAPI?: ElectronHardwareAPI;
  }
}
