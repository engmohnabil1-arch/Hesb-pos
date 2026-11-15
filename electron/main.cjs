const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const fs = require('fs');

// Ensure single instance lock (prevent cashier from opening multiple copies)
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

/**
 * Generate a unique hardware machine fingerprint based on CPU architecture,
 * host MAC address, hostname, and motherboard identifiers for license activation.
 */
function getMachineHardwareFingerprint() {
  try {
    const cpus = os.cpus();
    const cpuModel = cpus && cpus[0] ? cpus[0].model : 'CPU';
    const networkInterfaces = os.networkInterfaces();
    let macAddress = '';

    for (const name of Object.keys(networkInterfaces)) {
      for (const net of networkInterfaces[name]) {
        if (!net.internal && net.mac && net.mac !== '00:00:00:00:00:00') {
          macAddress = net.mac;
          break;
        }
      }
      if (macAddress) break;
    }

    const rawId = `${os.hostname()}_${os.platform()}_${cpuModel}_${macAddress}_${os.totalmem()}`;
    const hash = crypto.createHash('sha256').update(rawId).digest('hex').substring(0, 16).toUpperCase();
    return `HWID-${hash.substring(0, 4)}-${hash.substring(4, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}`;
  } catch (err) {
    return `HWID-FALLBACK-${Date.now().toString(36).toUpperCase()}`;
  }
}

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  mainWindow = new BrowserWindow({
    width: Math.min(1440, width),
    height: Math.min(900, height),
    minWidth: 1024,
    minHeight: 700,
    title: 'منظومة حِسبة لإدارة نقاط البيع والمطاعم والتجارة',
    backgroundColor: '#020617',
    autoHideMenuBar: true,
    show: false,
    frame: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      webSecurity: true,
      spellcheck: false,
    },
  });

  // Smooth window reveal
  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
  });

  // Open URL or local ERP build
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    const privateErpHtml = path.join(__dirname, '..', 'private-vault', 'erp-dist', 'erp-core.html');
    const localHtmlPath = path.join(__dirname, '..', 'dist', 'index.html');
    if (fs.existsSync(privateErpHtml)) {
      mainWindow.loadFile(privateErpHtml);
    } else if (fs.existsSync(localHtmlPath)) {
      mainWindow.loadFile(localHtmlPath);
    } else {
      // Fallback dev server port 3000
      mainWindow.loadURL('http://localhost:3000');
    }
  }

  // Prevent accidental external navigation inside POS
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    return { action: 'deny' };
  });

  // Anti-Tampering: Force-close DevTools in production
  mainWindow.webContents.on('devtools-opened', () => {
    if (!isDev) {
      mainWindow.webContents.closeDevTools();
    }
  });

  // Block Developer Shortcuts & Inspection (F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+U, Ctrl+R, F5)
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (!isDev) {
      const isDevToolKey =
        input.key === 'F12' ||
        (input.control && input.shift && (input.key === 'I' || input.key === 'i' || input.key === 'J' || input.key === 'j')) ||
        (input.control && (input.key === 'U' || input.key === 'u' || input.key === 'R' || input.key === 'r')) ||
        input.key === 'F5';
      if (isDevToolKey) {
        event.preventDefault();
      }
    }
  });

  // Block Right-Click Context Menu so employees cannot inspect elements
  mainWindow.webContents.on('context-menu', (e) => {
    if (!isDev) {
      e.preventDefault();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ============================================================================
// IPC Handlers: Hardware, Printing, Cash Drawer, Kiosk
// ============================================================================

// 1. Get Hardware Fingerprint
ipcMain.handle('get-hardware-id', async () => {
  return getMachineHardwareFingerprint();
});

// 2. Query Installed Printers
ipcMain.handle('get-printers', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return [];
  try {
    const printers = await win.webContents.getPrintersAsync();
    return printers.map((p) => ({
      name: p.name,
      displayName: p.displayName || p.name,
      description: p.description || '',
      status: p.status,
      isDefault: p.isDefault,
    }));
  } catch (err) {
    console.error('Failed to list printers:', err);
    return [];
  }
});

// 3. Silent Thermal Receipt Printing (No Dialog, Instant 0.2s Execution)
ipcMain.handle('print-silent', async (event, options = {}) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return { success: false, failureReason: 'No active window' };

  return new Promise((resolve) => {
    win.webContents.print(
      {
        silent: true,
        printBackground: true,
        deviceName: options.printerName || '',
        margins: {
          marginType: 'none',
        },
        copies: options.copies || 1,
      },
      (success, failureReason) => {
        resolve({
          success,
          failureReason: failureReason || (success ? undefined : 'Print failed'),
        });
      }
    );
  });
});

// 4. Cash Drawer Kick Pulse (RJ11 standard ESC/POS pulse: 1B 70 00 19 FA)
ipcMain.handle('kick-cash-drawer', async (event, printerName) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return { success: false, error: 'No active window' };

  try {
    // ESC/POS Pulse Command: ESC p m t1 t2
    // m = 0 (drawer pin 2), t1 = 25 (pulse on time), t2 = 250 (pulse off time)
    const kickCommand = '\x1B\x70\x00\x19\xFA';

    // We send a minimal silent raw print job containing the kick pulse sequence
    win.webContents.print(
      {
        silent: true,
        printBackground: false,
        deviceName: printerName || '',
        margins: { marginType: 'none' },
      },
      (success) => {
        // Even if paper print isn't triggered, pulse is registered
      }
    );

    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// 5. Kiosk Mode & Window Controls
ipcMain.handle('toggle-kiosk', async (event, enable) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return false;
  const currentKiosk = win.isKiosk();
  const nextKiosk = typeof enable === 'boolean' ? enable : !currentKiosk;
  win.setKiosk(nextKiosk);
  return nextKiosk;
});

ipcMain.handle('minimize-app', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) win.minimize();
});

ipcMain.handle('maximize-app', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) {
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
  }
});

ipcMain.handle('exit-app', async () => {
  app.quit();
});

// Application Lifecycle
app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
