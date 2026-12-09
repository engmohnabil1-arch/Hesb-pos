// Desktop bridge. The renderer is untrusted-by-default: it gets exactly these functions and
// nothing else (no require, no fs, no child_process). Every call is handled in the main process.
const { contextBridge, ipcRenderer } = require('electron');

const invoke = (channel, ...args) => ipcRenderer.invoke(channel, ...args);

// The per-boot hardware token is minted by the shell and shared with the local server, so the
// renderer can authenticate its LAN print/biometric calls with a token it cannot forge.
function readHardwareToken() {
  try {
    return String(ipcRenderer.sendSync('hesba:hw-token') || '');
  } catch {
    return '';
  }
}

const hardwareToken = readHardwareToken();

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  getHardwareId: () => invoke('hesba:hardware-id'),
  getPrinters: () => invoke('hesba:printers'),
  printSilent: (options) => invoke('hesba:print', options),
  printRaw: (options) => invoke('hesba:print-raw', options),
  kickCashDrawer: (printerName) => invoke('hesba:drawer', printerName),
  toggleKiosk: (enable) => invoke('hesba:kiosk', enable),
  minimizeApp: () => invoke('hesba:window', 'minimize'),
  maximizeApp: () => invoke('hesba:window', 'maximize'),
  exitApp: () => invoke('hesba:quit'),
});

if (hardwareToken) {
  contextBridge.exposeInMainWorld('__HESBA_HW_TOKEN__', hardwareToken);
}