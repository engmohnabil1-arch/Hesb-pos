const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,

  getPlatformInfo: () => ipcRenderer.invoke('get-platform-info'),

  readClientConfig: () => ipcRenderer.invoke('read-client-config'),

  getHardwareId: () => ipcRenderer.invoke('get-hardware-id'),

  getPrinters: () => ipcRenderer.invoke('get-printers'),

  printSilent: (options) => ipcRenderer.invoke('print-silent', options),

  kickCashDrawer: (printerName) => ipcRenderer.invoke('kick-cash-drawer', printerName),

  toggleKiosk: (enable) => ipcRenderer.invoke('toggle-kiosk', enable),

  minimizeApp: () => ipcRenderer.invoke('minimize-app'),

  maximizeApp: () => ipcRenderer.invoke('maximize-app'),

  exitApp: () => ipcRenderer.invoke('exit-app'),
});
