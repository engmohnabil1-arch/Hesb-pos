// Hesb POS desktop shell.
//
// Design decisions:
//  * The app is SERVED by its own Express server, exactly as in production, so every /api route,
//    licence check and offline sync behaves identically in the desktop build.
//  * The server runs in a separate child process (Electron binary in node mode), so a crash in
//    the server shows a clear error window instead of taking the window down with it.
//  * The renderer gets no Node access: contextIsolation on, nodeIntegration off, sandbox on, and
//    only the whitelisted bridge in preload.cjs.
const { app, BrowserWindow, Menu, dialog, ipcMain, session, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const net = require('node:net');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

const IS_PACKAGED = app.isPackaged;
// Headless self-test used by the build pipeline: boot, confirm the UI actually loaded, exit 0.
// It proves the shell + bundled server + renderer work together without a human watching.
const SMOKE_TEST = process.env.HESBA_DESKTOP_SMOKE === '1';
const APP_ORIGIN_HOST = '127.0.0.1';

let mainWindow = null;
let serverProcess = null;
let serverOrigin = '';
let isQuitting = false;

const userDataDir = app.getPath('userData');
const logsDir = path.join(userDataDir, 'logs');
const serverLogPath = path.join(logsDir, 'server.log');

function ensureDirs() {
  fs.mkdirSync(logsDir, { recursive: true });
  fs.mkdirSync(path.join(userDataDir, 'store-sync'), { recursive: true });
}

function rotateLogIfNeeded() {
  try {
    if (fs.existsSync(serverLogPath) && fs.statSync(serverLogPath).size > 5 * 1024 * 1024) {
      fs.renameSync(serverLogPath, `${serverLogPath}.1`);
    }
  } catch {
    /* a locked log file must never stop the app from starting */
  }
}

function logLine(text) {
  const line = `[${new Date().toISOString()}] ${text}\n`;
  try {
    fs.appendFileSync(serverLogPath, line, 'utf8');
  } catch {
    /* ignore */
  }
}

function unpackedRoot() {
  // electron-dist is unpacked from the asar so native helpers can read it from disk.
  if (IS_PACKAGED) return path.join(process.resourcesPath, 'app.asar.unpacked');
  return path.join(__dirname, '..');
}

function resolveServerEntry() {
  return path.join(unpackedRoot(), 'electron-dist', 'server.mjs');
}

function pickFreePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.once('error', reject);
    probe.listen(0, APP_ORIGIN_HOST, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

function waitForServer(port, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  const probe = () =>
    new Promise((resolve) => {
      const socket = net.connect(port, APP_ORIGIN_HOST);
      socket.setTimeout(1500);
      socket.once('connect', () => {
        socket.destroy();
        resolve(true);
      });
      socket.once('timeout', () => {
        socket.destroy();
        resolve(false);
      });
      socket.once('error', () => resolve(false));
    });

  return (async () => {
    while (Date.now() < deadline) {
      if (await probe()) return true;
      if (serverProcess && serverProcess.exitCode !== null) return false;
      await new Promise((r) => setTimeout(r, 350));
    }
    return false;
  })();
}

async function startServer() {
  const entry = resolveServerEntry();
  if (!fs.existsSync(entry)) {
    throw new Error(
      'ملف الخادم الداخلي غير موجود (' +
        entry +
        '). شغّل `bun run desktop:prepare` أولاً لبناء حزمة التطبيق.'
    );
  }

  const port = await pickFreePort();
  const hardwareToken = crypto.randomBytes(24).toString('hex');
  serverOrigin = `http://${APP_ORIGIN_HOST}:${port}`;

  rotateLogIfNeeded();
  logLine(`starting server on ${serverOrigin}`);

  serverProcess = spawn(process.execPath, [entry], {
    cwd: path.dirname(entry),
    windowsHide: true,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      NODE_ENV: 'production',
      PORT: String(port),
      HOST: APP_ORIGIN_HOST,
      HESBA_DESKTOP: '1',
      HESBA_HW_TOKEN: hardwareToken,
      // Writable location: the install directory (Program Files / asar) is read-only.
      HESBA_SYNC_DIR: path.join(userDataDir, 'store-sync'),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  serverProcess.stdout.on('data', (chunk) => logLine(`[server] ${String(chunk).trimEnd()}`));
  serverProcess.stderr.on('data', (chunk) => logLine(`[server:err] ${String(chunk).trimEnd()}`));
  serverProcess.on('exit', (code, signal) => {
    logLine(`server exited code=${code} signal=${signal}`);
    serverProcess = null;
    if (isQuitting) return;
    const message = `توقف خادم Hesb POS الداخلي فجأة (code=${code}).\n\nسجل الأخطاء:\n${serverLogPath}`;
    dialog.showErrorBox('Hesb POS — توقف غير متوقع', message);
    app.quit();
  });

  const ready = await waitForServer(port, 60000);
  if (!ready) {
    throw new Error(`لم يستجب الخادم الداخلي على ${serverOrigin} خلال المهلة. راجع:\n${serverLogPath}`);
  }
  logLine('server ready');
  return hardwareToken;
}

function windowStatePath() {
  return path.join(userDataDir, 'window-state.json');
}

function readWindowState() {
  try {
    const raw = JSON.parse(fs.readFileSync(windowStatePath(), 'utf8'));
    if (raw && Number.isFinite(raw.width) && Number.isFinite(raw.height)) return raw;
  } catch {
    /* first run */
  }
  return { width: 1440, height: 900, maximized: true };
}

function saveWindowState() {
  if (!mainWindow) return;
  try {
    const bounds = mainWindow.getNormalBounds();
    fs.writeFileSync(
      windowStatePath(),
      JSON.stringify({ ...bounds, maximized: mainWindow.isMaximized() }),
      'utf8'
    );
  } catch {
    /* ignore */
  }
}

function createWindow(state) {
  mainWindow = new BrowserWindow({
    width: state.width,
    height: state.height,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    backgroundColor: '#111827',
    autoHideMenuBar: true,
    title: 'Hesb POS',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
      navigateOnDragDrop: false,
      spellcheck: false,
    },
  });

  Menu.setApplicationMenu(null);

  mainWindow.once('ready-to-show', () => {
    if (SMOKE_TEST) return;
    if (state.maximized) mainWindow.maximize();
    mainWindow.show();
  });

  if (SMOKE_TEST) {
    mainWindow.webContents.once('did-finish-load', () => {
      console.log(`[desktop-smoke] loaded ${serverOrigin}`);
      setTimeout(() => {
        isQuitting = true;
        app.quit();
      }, 600);
    });
    mainWindow.webContents.once('did-fail-load', (_e, code, desc) => {
      console.error(`[desktop-smoke] failed ${code} ${desc}`);
      isQuitting = true;
      app.exit(1);
    });
  }

  mainWindow.on('close', saveWindowState);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // The window may only ever show the app's own origin. Anything else is opened in the real
  // browser instead of inside a trusted frame (no remote content can borrow the bridge).
  const isAppUrl = (target) => {
    try {
      return new URL(target).origin === serverOrigin;
    } catch {
      return false;
    }
  };

  mainWindow.webContents.on('will-navigate', (event, target) => {
    if (!isAppUrl(target)) {
      event.preventDefault();
      if (/^https?:/i.test(target)) shell.openExternal(target).catch(() => {});
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    logLine(`renderer gone: ${details.reason}`);
    dialog.showErrorBox(
      'Hesb POS — توقف العرض',
      'تعطلت واجهة التطبيق. سيُعاد فتحها الآن. إذا تكرر ذلك راجع سجل النظام.'
    );
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.reload();
  });

  mainWindow.loadURL(serverOrigin);
  return mainWindow;
}

function applySessionPolicy() {
  const ses = session.defaultSession;
  // No page may silently ask for the camera/mic/location. Barcode scanning needs the camera and
  // only from our own origin; everything else is denied.
  ses.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const requestingUrl = details?.requestingUrl || webContents.getURL();
    const fromApp = (() => {
      try {
        return new URL(requestingUrl).origin === serverOrigin;
      } catch {
        return false;
      }
    })();
    callback(fromApp && permission === 'media');
  });
  ses.setPermissionCheckHandler((_wc, permission, requestingOrigin) => {
    return permission === 'media' && requestingOrigin === serverOrigin;
  });
}

function hardwareId() {
  const file = path.join(userDataDir, 'hardware-id.txt');
  try {
    const existing = fs.readFileSync(file, 'utf8').trim();
    if (/^[a-f0-9]{32}$/i.test(existing)) return existing.toUpperCase();
  } catch {
    /* first run */
  }
  const fresh = crypto.randomBytes(16).toString('hex').toUpperCase();
  try {
    fs.writeFileSync(file, fresh, 'utf8');
  } catch {
    /* ignore */
  }
  return fresh;
}

function printHtml({ html, printerName, silent = true, printBackground = true, copies = 1 }) {
  return new Promise((resolve) => {
    if (!html || typeof html !== 'string') {
      resolve({ success: false, failureReason: 'PRINT_HTML_MISSING' });
      return;
    }
    let printWindow = null;
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        if (printWindow && !printWindow.isDestroyed()) printWindow.destroy();
      } catch {
        /* ignore */
      }
      resolve(result);
    };
    const timer = setTimeout(() => finish({ success: false, failureReason: 'PRINT_TIMEOUT' }), 30000);

    try {
      printWindow = new BrowserWindow({
        show: false,
        webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
      });
      printWindow.webContents.once('did-finish-load', () => {
        setTimeout(() => {
          try {
            printWindow.webContents.print(
              {
                silent: Boolean(silent),
                printBackground: Boolean(printBackground),
                copies: Math.max(1, Math.min(10, Number(copies) || 1)),
                deviceName: printerName ? String(printerName) : undefined,
              },
              (success, reason) => finish({ success, failureReason: success ? undefined : reason })
            );
          } catch (err) {
            finish({ success: false, failureReason: String(err && err.message ? err.message : err) });
          }
        }, 120);
      });
      printWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html)).catch((err) => {
        finish({ success: false, failureReason: String(err && err.message ? err.message : err) });
      });
    } catch (err) {
      finish({ success: false, failureReason: String(err && err.message ? err.message : err) });
    }
  });
}

function sendRawToPrinter(options) {
  // Raw bytes straight to a Windows printer queue. This is the only path that can open a cash
  // drawer reliably (it needs an ESC/POS pulse) and the only path that prints the Arabic receipt
  // as an image on printers with no Arabic code page.
  return new Promise(async (resolve) => {
    let tempFile = '';
    const cleanup = () => {
      if (!tempFile) return;
      try {
        fs.unlinkSync(tempFile);
      } catch {
        /* the spooler may still hold it; leaving a temp file is harmless */
      }
    };

    try {
      let printerName = String(options && options.printerName ? options.printerName : '').trim();
      const buffer = Buffer.from(String((options && options.base64) || ''), 'base64');
      if (!printerName) {
        // No printer chosen: fall back to the Windows default queue, the same one the user would
        // pick in any other application.
        const window = BrowserWindow.getAllWindows()[0];
        const known = window ? window.webContents.getPrintersAsync() : Promise.resolve([]);
        const printers = known && typeof known.then === 'function' ? await known : [];
        const preferred = printers.find((item) => item.isDefault) || printers[0];
        printerName = preferred ? String(preferred.name || '').trim() : '';
      }
      if (!printerName) {
        resolve({ ok: false, code: 'PRINTER_NAME_REQUIRED' });
        return;
      }
      if (!buffer.length) {
        resolve({ ok: false, code: 'PAYLOAD_EMPTY' });
        return;
      }
      if (buffer.length > 512 * 1024) {
        resolve({ ok: false, code: 'PAYLOAD_TOO_LARGE' });
        return;
      }
      const script = path.join(unpackedRoot(), 'electron-dist', 'raw-print.ps1');
      if (!fs.existsSync(script)) {
        resolve({ ok: false, code: 'RAW_HELPER_MISSING' });
        return;
      }

      tempFile = path.join(app.getPath('temp'), `hesba-raw-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.bin`);
      fs.writeFileSync(tempFile, buffer);

      const child = spawn(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          script,
          '-PrinterName',
          printerName,
          '-PayloadPath',
          tempFile,
        ],
        { windowsHide: true }
      );
      let stderr = '';
      child.stderr.on('data', (chunk) => {
        stderr += String(chunk);
      });
      child.on('error', (err) => {
        cleanup();
        resolve({ ok: false, code: 'RAW_HELPER_START_FAILED', detail: String(err.message || err) });
      });
      child.on('exit', (code) => {
        cleanup();
        if (code === 0) resolve({ ok: true, code: 'SENT' });
        else resolve({ ok: false, code: 'RAW_PRINT_FAILED', detail: stderr.trim().slice(0, 400) });
      });
    } catch (err) {
      cleanup();
      resolve({ ok: false, code: 'RAW_PRINT_EXCEPTION', detail: String(err && err.message ? err.message : err) });
    }
  });
}

function registerIpc(hardwareToken) {
  ipcMain.on('hesba:hw-token', (event) => {
    event.returnValue = hardwareToken;
  });

  ipcMain.handle('hesba:hardware-id', () => hardwareId());

  ipcMain.handle('hesba:printers', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return [];
    const list = await mainWindow.webContents.getPrintersAsync();
    return list.map((p) => ({
      name: p.name,
      displayName: p.displayName,
      description: p.description,
      status: p.status,
      isDefault: p.isDefault,
    }));
  });

  ipcMain.handle('hesba:print', async (_event, options) => printHtml(options || {}));

  ipcMain.handle('hesba:print-raw', async (_event, options) => sendRawToPrinter(options || {}));

  ipcMain.handle('hesba:drawer', async (_event, printerName) => {
    // Best effort: a bare driver print to the receipt printer is what actually opens most cash
    // drawers (they are wired to the printer's RJ11 port). Printers that need a raw ESC/POS pulse
    // must be configured on their own driver.
    const drawerHtml =
      '<html><head><meta charset="utf-8"><style>@page{margin:0;size:80mm auto}body{margin:0;height:8mm}</style></head><body></body></html>';
    return printHtml({ html: drawerHtml, printerName: printerName ? String(printerName) : '', silent: true });
  });

  ipcMain.handle('hesba:kiosk', async (_event, enable) => {
    if (!mainWindow || mainWindow.isDestroyed()) return false;
    const next = typeof enable === 'boolean' ? enable : !mainWindow.isKiosk();
    mainWindow.setKiosk(next);
    return next;
  });

  ipcMain.handle('hesba:window', async (_event, action) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (action === 'minimize') mainWindow.minimize();
    if (action === 'maximize') {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    }
  });

  ipcMain.handle('hesba:quit', async () => {
    isQuitting = true;
    app.quit();
  });
}

function stopServer() {
  if (!serverProcess) return;
  const child = serverProcess;
  serverProcess = null;
  try {
    if (process.platform === 'win32' && child.pid) {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    /* ignore */
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.setAppUserModelId('com.hesba.pos');

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    ensureDirs();
    try {
      const hardwareToken = await startServer();
      applySessionPolicy();
      registerIpc(hardwareToken);
      createWindow(readWindowState());
    } catch (err) {
      logLine(`fatal: ${err && err.stack ? err.stack : err}`);
      dialog.showErrorBox(
        'Hesb POS — تعذّر التشغيل',
        `${err && err.message ? err.message : err}\n\nسجل الأخطاء:\n${serverLogPath}`
      );
      app.quit();
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('before-quit', () => {
    isQuitting = true;
    saveWindowState();
    stopServer();
  });

  app.on('will-quit', stopServer);
}