const { app, BrowserWindow, shell, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');

let mainWindow;

autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

function getDbDir() {
  const dataDir = path.join(app.getPath('userData'), 'Data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return dataDir;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 850,
    minWidth: 1024,
    minHeight: 700,
    title: 'Broasted Kozhi',
    icon: path.join(__dirname, '../public/favicon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
      preload: path.join(__dirname, 'preload.cjs')
    },
    autoHideMenuBar: false,
    show: false
  });

  const isDev = !app.isPackaged && process.env.NODE_ENV === 'development';

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.maximize();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http:') || url.startsWith('https:')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ── Native Direct Thermal Printing (Silent Print without Windows Dialog) ──
ipcMain.handle('get-printers', async () => {
  if (!mainWindow) return [];
  try {
    return await mainWindow.webContents.getPrintersAsync();
  } catch (err) {
    console.error('Error getting printers:', err);
    return [];
  }
});

function runWebContentsPrint(webContents, printOptions) {
  return new Promise((resolve) => {
    webContents.print(printOptions, (success, failureReason) => {
      if (!success) {
        resolve({ success: false, failureReason: failureReason || 'Print failed' });
      } else {
        resolve({ success: true });
      }
    });
  });
}

ipcMain.handle('print-silent', async (event, options = {}) => {
  if (!mainWindow) return { success: false, error: 'No active window' };

  let printWin = null;
  let tempHtmlPath = null;

  try {
    const printers = await mainWindow.webContents.getPrintersAsync();
    let targetDevice = options.deviceName;
    if (!targetDevice) {
      // Auto-detect POS thermal receipt printer or default printer
      const posPrinter = printers.find((p) =>
        /pos|80|thermal|receipt|billquick|bill|helett|xprinter|epson|tvs|citizen|bixolon/i.test(p.name)
      );
      const defaultPrinter = printers.find((p) => p.isDefault);
      targetDevice = posPrinter?.name || defaultPrinter?.name || '';
    }

    // Preferred path: render self-contained thermal receipt HTML in an isolated hidden window
    if (options.html && typeof options.html === 'string') {
      const tempName = `bk-receipt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.html`;
      tempHtmlPath = path.join(app.getPath('temp'), tempName);
      fs.writeFileSync(tempHtmlPath, options.html, 'utf8');

      printWin = new BrowserWindow({
        show: false,
        width: 320,
        height: 900,
        backgroundColor: '#ffffff',
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
        },
      });

      await printWin.loadFile(tempHtmlPath);

      const heightPx = await printWin.webContents.executeJavaScript(`
        (async () => {
          const imgs = Array.from(document.images || []);
          await Promise.all(imgs.map((img) => {
            if (img.complete) return Promise.resolve();
            return new Promise((res) => {
              img.addEventListener('load', res, { once: true });
              img.addEventListener('error', res, { once: true });
              setTimeout(res, 1500);
            });
          }));
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const root = document.getElementById('receipt-root') || document.body;
          return Math.ceil(root.getBoundingClientRect().height || root.scrollHeight || 400);
        })()
      `);

      const heightMicrons = Math.max(40000, Math.ceil((Number(heightPx) || 300) * 264.5833) + 2000);
      const isVirtualPrinter = /pdf|xps|onenote|fax/i.test(targetDevice || '');

      const baseOpts = {
        silent: true,
        printBackground: false,
        deviceName: targetDevice || undefined,
        margins: { marginType: 'none' },
        color: false,
        scaleFactor: 100,
      };

      // Always send exact measured receipt height first so POS-80 cuts tight after the footer without blank feed
      let res = await runWebContentsPrint(printWin.webContents, {
        ...baseOpts,
        pageSize: { width: isVirtualPrinter ? 76000 : 72000, height: heightMicrons },
      });

      if (!res.success) {
        res = await runWebContentsPrint(printWin.webContents, {
          ...baseOpts,
          usePrinterDefaultPageSize: true,
        });
      }

      if (!res.success) {
        console.warn('Silent print failed:', res.failureReason);
        return { success: false, failureReason: res.failureReason };
      }

      console.log('Silent print completed successfully to:', targetDevice || 'Default');
      return { success: true, printer: targetDevice };
    }

    // Legacy fallback if called without standalone receipt HTML
    const legacyRes = await runWebContentsPrint(mainWindow.webContents, {
      silent: true,
      printBackground: true,
      deviceName: targetDevice || undefined,
      margins: { marginType: 'none' },
      color: false,
      usePrinterDefaultPageSize: true,
    });

    if (!legacyRes.success) {
      console.warn('Silent print failed:', legacyRes.failureReason);
      return { success: false, failureReason: legacyRes.failureReason };
    }

    console.log('Silent print completed successfully to:', targetDevice || 'Default');
    return { success: true, printer: targetDevice };
  } catch (err) {
    console.error('Silent print exception:', err);
    return { success: false, error: err.message, failureReason: err.message };
  } finally {
    if (printWin && !printWin.isDestroyed()) {
      printWin.close();
    }
    if (tempHtmlPath) {
      try {
        fs.unlinkSync(tempHtmlPath);
      } catch {
        // ignore temp cleanup failure
      }
    }
  }
});

// ── IPC Handlers for Windows Safe File System Data Storage ──
ipcMain.handle('get-app-data-path', () => {
  return getDbDir();
});

ipcMain.handle('read-file-data', async (event, filename) => {
  try {
    const filePath = path.join(getDbDir(), filename);
    if (!fs.existsSync(filePath)) return null;
    const content = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(content);
  } catch (err) {
    console.error(`Error reading data file ${filename}:`, err);
    return null;
  }
});

ipcMain.handle('write-file-data', async (event, filename, data) => {
  try {
    const filePath = path.join(getDbDir(), filename);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error(`Error writing data file ${filename}:`, err);
    return false;
  }
});

ipcMain.handle('export-data-backup', async (event, dataJson) => {
  try {
    const defaultName = `BroastedKozhi_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Backup Data',
      defaultPath: path.join(app.getPath('documents'), defaultName),
      filters: [{ name: 'JSON Backup Files', extensions: ['json'] }]
    });

    if (canceled || !filePath) return { success: false, reason: 'canceled' };

    fs.writeFileSync(filePath, JSON.stringify(dataJson, null, 2), 'utf8');
    return { success: true, filePath };
  } catch (err) {
    console.error('Error exporting backup:', err);
    return { success: false, reason: err.message };
  }
});

ipcMain.handle('import-data-backup', async () => {
  try {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Backup Data',
      defaultPath: app.getPath('documents'),
      filters: [{ name: 'JSON Backup Files', extensions: ['json'] }],
      properties: ['openFile']
    });

    if (canceled || !filePaths || filePaths.length === 0) return null;

    const content = fs.readFileSync(filePaths[0], 'utf8');
    return JSON.parse(content);
  } catch (err) {
    console.error('Error importing backup:', err);
    return null;
  }
});

// ── Auto Updater Handlers ──
ipcMain.handle('get-app-version', () => app.getVersion());

ipcMain.handle('check-for-updates', async () => {
  try {
    if (!app.isPackaged) {
      return {
        available: false,
        version: '1.2.0',
        releaseNotes: 'Running in development mode.'
      };
    }
    const result = await autoUpdater.checkForUpdates();
    const currentVersion = app.getVersion();
    const remoteVersion = result?.updateInfo?.version;
    const available = !!remoteVersion && remoteVersion !== currentVersion;
    return {
      available,
      version: remoteVersion || currentVersion,
      releaseNotes: result?.updateInfo?.releaseNotes || 'Performance improvements and security updates.'
    };
  } catch (err) {
    console.log('Update check error:', err.message);
    return { available: false, error: err.message };
  }
});

ipcMain.handle('start-download-update', (event) => {
  if (!app.isPackaged) {
    // Simulated smooth progress for dev / demonstration
    let progress = 0;
    const interval = setInterval(() => {
      progress += 10;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        if (mainWindow) mainWindow.webContents.send('update-downloaded', { version: '1.1.0' });
      } else {
        if (mainWindow) mainWindow.webContents.send('update-progress', { percent: progress, bytesPerSecond: 2097152 });
      }
    }, 400);
    return { success: true };
  }

  try {
    autoUpdater.downloadUpdate();
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('restart-and-install', () => {
  if (!app.isPackaged) {
    app.relaunch();
    app.exit(0);
    return;
  }
  autoUpdater.quitAndInstall(false, true);
});

autoUpdater.on('download-progress', (progressObj) => {
  if (mainWindow) {
    mainWindow.webContents.send('update-progress', progressObj);
  }
});

autoUpdater.on('update-downloaded', (info) => {
  if (mainWindow) {
    mainWindow.webContents.send('update-downloaded', info);
  }
});

autoUpdater.on('error', (err) => {
  if (mainWindow) {
    mainWindow.webContents.send('update-error', err ? err.message : 'Update failed');
  }
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
