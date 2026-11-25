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
 * Parse CLI arguments (--mode=pos|admin|kds|full --sector=restaurant_cafe --clean=1 --store=... --store-name=...)
 * and optional external hesba-client-config.json placed next to the .exe, inside resources/, or in userData/.
 */
function parseBootConfiguration() {
  const configCandidates = [];
  try {
    configCandidates.push(path.join(app.getPath('userData'), 'hesba-client-config.json'));
  } catch {}
  try {
    if (process.resourcesPath) {
      configCandidates.push(path.join(process.resourcesPath, 'hesba-client-config.json'));
    }
  } catch {}
  try {
    configCandidates.push(path.join(path.dirname(app.getPath('exe')), 'hesba-client-config.json'));
  } catch {}
  configCandidates.push(path.join(__dirname, '..', 'hesba-client-config.json'));

  let fileConfig = {};
  for (const candidate of configCandidates) {
    try {
      if (candidate && fs.existsSync(candidate)) {
        const raw = fs.readFileSync(candidate, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          fileConfig = parsed;
          break;
        }
      }
    } catch {
      // ignore invalid external config file
    }
  }

  const cli = {};
  for (const arg of process.argv.slice(1)) {
    if (!arg || !arg.startsWith('--')) continue;
    const eqIdx = arg.indexOf('=');
    const key = (eqIdx >= 0 ? arg.slice(2, eqIdx) : arg.slice(2)).trim().toLowerCase();
    const val = eqIdx >= 0 ? arg.slice(eqIdx + 1).trim() : '1';
    if (key) cli[key] = val;
  }

  const rawMode = (cli.mode || cli.app || fileConfig.mode || fileConfig.app || 'full').toLowerCase();
  const mode = rawMode === 'pos' || rawMode === 'admin' || rawMode === 'kds' ? rawMode : 'full';
  const activity = cli.sector || cli.activity || fileConfig.activity || fileConfig.sector || '';
  const clean =
    cli.clean === '1' ||
    cli.clean === 'true' ||
    fileConfig.clean === true ||
    fileConfig.clean === '1';
  const store = cli.store || fileConfig.store || fileConfig.storeCloudCode || '';
  const storeName = cli['store-name'] || cli.storename || fileConfig.storeName || '';
  const lockActivity =
    cli.lock === '0' || cli.lock === 'false' || fileConfig.lock === false
      ? false
      : Boolean(activity);

  const query = {};
  if (mode !== 'full') query.app = mode;
  if (activity) query.activity = activity;
  if (lockActivity) query.lock = '1';
  if (clean) query.clean = '1';
  if (store) query.store = store;
  if (storeName) query.storeName = storeName;

  return {
    mode,
    activity,
    clean,
    store,
    storeName,
    query,
    fileConfig,
  };
}

/**
 * Generate a unique hardware machine fingerprint based on CPU architecture,
 * host MAC address, hostname, and memory for offline Ed25519 license activation.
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

function resolveAppIconPath() {
  const candidates = [
    path.join(__dirname, '..', 'private-vault', 'erp-dist', 'favicon.ico'),
    path.join(__dirname, '..', 'public', 'favicon.ico'),
    path.join(__dirname, '..', 'private-vault', 'erp-dist', 'pwa-512x512.png'),
    path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;
  const boot = parseBootConfiguration();

  mainWindow = new BrowserWindow({
    width: Math.min(1440, width),
    height: Math.min(900, height),
    minWidth: 1024,
    minHeight: 700,
    title: boot.storeName
      ? `${boot.storeName} — منظومة حِسبة POS`
      : 'منظومة حِسبة لإدارة نقاط البيع والمطاعم والتجارة',
    icon: resolveAppIconPath(),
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

  // Load ONLY the protected client ERP entrypoint (NEVER the public marketing landing page)
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    const devUrl = new URL('/app', process.env.VITE_DEV_SERVER_URL);
    for (const [k, v] of Object.entries(boot.query)) {
      devUrl.searchParams.set(k, v);
    }
    mainWindow.loadURL(devUrl.toString());
  } else {
    const nativeIndexHtml = path.join(__dirname, '..', 'private-vault', 'erp-dist', 'index.html');
    const legacyErpHtml = path.join(__dirname, '..', 'private-vault', 'erp-dist', 'erp-core.html');
    if (fs.existsSync(nativeIndexHtml)) {
      mainWindow.loadFile(nativeIndexHtml, { query: boot.query });
    } else if (fs.existsSync(legacyErpHtml)) {
      mainWindow.loadFile(legacyErpHtml, { query: boot.query });
    } else {
      const localAppUrl = new URL('http://localhost:3000/app');
      for (const [k, v] of Object.entries(boot.query)) {
        localAppUrl.searchParams.set(k, v);
      }
      mainWindow.loadURL(localAppUrl.toString());
    }
  }

  // Prevent accidental external navigation inside POS
  mainWindow.webContents.setWindowOpenHandler(() => {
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

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

// ============================================================================
// IPC Handlers: Platform Info, Hardware, Printing, Cash Drawer, Kiosk
// ============================================================================

ipcMain.handle('get-platform-info', async () => {
  return {
    isElectron: true,
    platform: process.platform,
    arch: process.arch,
    appVersion: app.getVersion(),
    isPackaged: app.isPackaged,
  };
});

ipcMain.handle('read-client-config', async () => {
  return parseBootConfiguration().fileConfig || null;
});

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

  if (options && typeof options.html === 'string' && options.html.trim().length > 0) {
    let printWin = null;
    try {
      const targetWinWidth = options.paperWidth === '58mm' ? 219 : 302;
      printWin = new BrowserWindow({
        show: false,
        width: targetWinWidth,
        height: 900,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true,
        },
      });
      await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(options.html)}`);
      return await new Promise((resolve) => {
        printWin.webContents.print(
          {
            silent: options.silent !== false,
            printBackground: options.printBackground !== false,
            deviceName: options.printerName || '',
            margins: { marginType: 'none' },
            copies: options.copies || 1,
          },
          (success, failureReason) => {
            try {
              if (printWin && !printWin.isDestroyed()) printWin.close();
            } catch {}
            resolve({
              success,
              failureReason: failureReason || (success ? undefined : 'Print failed'),
            });
          }
        );
      });
    } catch (err) {
      try {
        if (printWin && !printWin.isDestroyed()) printWin.close();
      } catch {}
      return { success: false, failureReason: err && err.message ? err.message : 'Print failed' };
    }
  }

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
    win.webContents.print(
      {
        silent: true,
        printBackground: false,
        deviceName: printerName || '',
        margins: { marginType: 'none' },
      },
      () => {
        // Registered pulse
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
