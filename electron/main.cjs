const { app, BrowserWindow, Menu, shell, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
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
    autoHideMenuBar: true,
    show: false
  });

  mainWindow.setMenuBarVisibility(false);
  if (typeof mainWindow.removeMenu === 'function') {
    mainWindow.removeMenu();
  }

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

function isThermalPosPrinter(deviceName) {
  if (!deviceName) return false;
  if (/pdf|xps|onenote|fax|microsoft print/i.test(deviceName)) return false;
  return /pos|80|58|thermal|receipt|billquick|bill|helett|xprinter|epson.*tm|tvs|citizen|bixolon|rongta|star/i.test(deviceName);
}

function getRawSpoolScriptPath() {
  const scriptPath = path.join(app.getPath('temp'), 'bk-raw-spool-v1.ps1');
  if (!fs.existsSync(scriptPath)) {
    const psContent = `param([string]$PrinterName, [string]$BinPath)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.IO;
using System.Runtime.InteropServices;

public class BkRawPrinter {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public class DOCINFOW {
    [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;
    [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;
    [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;
  }

  [DllImport("winspool.drv", EntryPoint = "OpenPrinterW", SetLastError = true, CharSet = CharSet.Unicode)]
  public static extern bool OpenPrinter(string szPrinter, out IntPtr hPrinter, IntPtr pd);

  [DllImport("winspool.drv", EntryPoint = "ClosePrinter", SetLastError = true)]
  public static extern bool ClosePrinter(IntPtr hPrinter);

  [DllImport("winspool.drv", EntryPoint = "StartDocPrinterW", SetLastError = true, CharSet = CharSet.Unicode)]
  public static extern int StartDocPrinter(IntPtr hPrinter, int level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOW di);

  [DllImport("winspool.drv", EntryPoint = "EndDocPrinter", SetLastError = true)]
  public static extern bool EndDocPrinter(IntPtr hPrinter);

  [DllImport("winspool.drv", EntryPoint = "StartPagePrinter", SetLastError = true)]
  public static extern bool StartPagePrinter(IntPtr hPrinter);

  [DllImport("winspool.drv", EntryPoint = "EndPagePrinter", SetLastError = true)]
  public static extern bool EndPagePrinter(IntPtr hPrinter);

  [DllImport("winspool.drv", EntryPoint = "WritePrinter", SetLastError = true)]
  public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);

  public static int SendFile(string printerName, string filePath, string docName) {
    byte[] bytes = File.ReadAllBytes(filePath);
    IntPtr hPrinter = IntPtr.Zero;
    if (!OpenPrinter(printerName, out hPrinter, IntPtr.Zero)) {
      return Marshal.GetLastWin32Error();
    }
    try {
      DOCINFOW di = new DOCINFOW { pDocName = docName, pDataType = "RAW" };
      if (StartDocPrinter(hPrinter, 1, di) == 0) return Marshal.GetLastWin32Error();
      try {
        if (!StartPagePrinter(hPrinter)) return Marshal.GetLastWin32Error();
        try {
          IntPtr ptr = Marshal.AllocCoTaskMem(bytes.Length);
          try {
            Marshal.Copy(bytes, 0, ptr, bytes.Length);
            int written = 0;
            if (!WritePrinter(hPrinter, ptr, bytes.Length, out written)) return Marshal.GetLastWin32Error();
            return written == bytes.Length ? 0 : -1;
          } finally {
            Marshal.FreeCoTaskMem(ptr);
          }
        } finally {
          EndPagePrinter(hPrinter);
        }
      } finally {
        EndDocPrinter(hPrinter);
      }
    } finally {
      ClosePrinter(hPrinter);
    }
  }
}
"@
$rc = [BkRawPrinter]::SendFile($PrinterName, $BinPath, "Broasted Kozhi Thermal Receipt")
if ($rc -ne 0) {
  throw "Raw print failed with Win32 error $rc"
}
`;
    fs.writeFileSync(scriptPath, psContent, 'utf8');
  }
  return scriptPath;
}

function sendRawBytesToWindowsPrinter(printerName, buffer) {
  return new Promise((resolve) => {
    const binPath = path.join(
      app.getPath('temp'),
      `bk-escpos-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.bin`
    );
    try {
      fs.writeFileSync(binPath, buffer);
      const scriptPath = getRawSpoolScriptPath();
      execFile(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath, printerName, binPath],
        { windowsHide: true, timeout: 15000 },
        (err, stdout, stderr) => {
          try {
            fs.unlinkSync(binPath);
          } catch {
            // ignore cleanup failure
          }
          if (err) {
            resolve({ success: false, failureReason: stderr || err.message });
          } else {
            resolve({ success: true });
          }
        }
      );
    } catch (err) {
      try {
        if (fs.existsSync(binPath)) fs.unlinkSync(binPath);
      } catch {
        // ignore cleanup failure
      }
      resolve({ success: false, failureReason: err.message });
    }
  });
}

function bitmapToEscPosRaster(bitmapBuf, widthPx, heightPx) {
  const dotsPerRow = 576;
  const bytesPerRow = dotsPerRow / 8; // 72 bytes per row (203 DPI 72mm head)
  const copyWidth = Math.min(widthPx, dotsPerRow);
  const rows = [];
  let firstDarkRow = -1;
  let lastDarkRow = -1;
  let darkPixels = 0;

  for (let y = 0; y < heightPx; y += 1) {
    const rowBytes = Buffer.alloc(bytesPerRow);
    let rowHasInk = false;
    const rowOffset = y * widthPx * 4;
    for (let x = 0; x < copyWidth; x += 1) {
      const idx = rowOffset + x * 4;
      const b = bitmapBuf[idx];
      const g = bitmapBuf[idx + 1];
      const r = bitmapBuf[idx + 2];
      const a = bitmapBuf[idx + 3];
      const luma = 0.114 * b + 0.587 * g + 0.299 * r;
      if (a > 128 && luma < 205) {
        rowBytes[x >> 3] |= 0x80 >> (x & 7);
        rowHasInk = true;
        darkPixels += 1;
      }
    }
    rows.push(rowBytes);
    if (rowHasInk) {
      if (firstDarkRow === -1) firstDarkRow = y;
      lastDarkRow = y;
    }
  }

  // Abort raw path cleanly if bitmap appears blank so GDI fallback can handle it
  if (darkPixels < 40 || firstDarkRow < 0 || lastDarkRow < firstDarkRow) {
    return null;
  }

  const trimmedRows = rows.slice(firstDarkRow, lastDarkRow + 1);
  const totalRows = trimmedRows.length;
  const bandMaxRows = 128;
  const chunks = [
    Buffer.from([0x1b, 0x40]), // ESC @ initialize printer
    Buffer.from([0x1b, 0x61, 0x00]), // ESC a 0 left-align
  ];

  for (let start = 0; start < totalRows; start += bandMaxRows) {
    const bandHeight = Math.min(bandMaxRows, totalRows - start);
    chunks.push(
      Buffer.from([
        0x1d,
        0x76,
        0x30,
        0x00, // GS v 0 normal density
        bytesPerRow & 0xff,
        (bytesPerRow >> 8) & 0xff,
        bandHeight & 0xff,
        (bandHeight >> 8) & 0xff,
      ])
    );
    for (let i = 0; i < bandHeight; i += 1) {
      chunks.push(trimmedRows[start + i]);
    }
  }

  // Feed tiny 2mm breathing space after footer and trigger immediate cutter cut
  chunks.push(Buffer.from([0x1b, 0x4a, 16])); // ESC J 16 (~2mm)
  chunks.push(Buffer.from([0x1d, 0x56, 0x42, 16])); // GS V 66 16 (feed cutter gap + 2mm & cut)

  return Buffer.concat(chunks);
}

async function renderHtmlToThermalEscPos(tempHtmlPath) {
  let offWin = null;
  try {
    offWin = new BrowserWindow({
      show: false,
      width: 576,
      height: 1200,
      useContentSize: true,
      backgroundColor: '#ffffff',
      webPreferences: {
        offscreen: true,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    await offWin.loadFile(tempHtmlPath);

    const metrics = await offWin.webContents.executeJavaScript(`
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
        const rect = root.getBoundingClientRect();
        return {
          width: Math.ceil(rect.width || 272),
          height: Math.ceil(rect.height || root.scrollHeight || 400),
        };
      })()
    `);

    const zoom = 576 / Math.max(200, Number(metrics.width) || 272);
    offWin.webContents.setZoomFactor(zoom);
    const totalPhysHeight = Math.max(120, Math.ceil((Number(metrics.height) || 400) * zoom) + 8);
    const sliceMaxHeight = 2800;

    if (totalPhysHeight <= sliceMaxHeight) {
      offWin.setContentSize(576, totalPhysHeight);
      await offWin.webContents.executeJavaScript(
        'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'
      );
      await new Promise((r) => setTimeout(r, 90));
      let img = await offWin.webContents.capturePage({ x: 0, y: 0, width: 576, height: totalPhysHeight });
      if (img.getSize().width !== 576) {
        img = img.resize({ width: 576, quality: 'best' });
      }
      const sz = img.getSize();
      return bitmapToEscPosRaster(img.toBitmap(), sz.width, sz.height);
    }

    // Tall multi-page thermal receipt: capture in clean vertical slices & concatenate bitmaps
    offWin.setContentSize(576, sliceMaxHeight);
    const sliceBitmaps = [];
    let combinedHeight = 0;
    for (let y = 0; y < totalPhysHeight; y += sliceMaxHeight) {
      const sliceH = Math.min(sliceMaxHeight, totalPhysHeight - y);
      const cssScrollY = y / zoom;
      await offWin.webContents.executeJavaScript(
        `window.scrollTo(0, ${cssScrollY}); new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`
      );
      await new Promise((r) => setTimeout(r, 80));
      let img = await offWin.webContents.capturePage({ x: 0, y: 0, width: 576, height: sliceH });
      if (img.getSize().width !== 576) {
        img = img.resize({ width: 576, quality: 'best' });
      }
      const sz = img.getSize();
      const bmp = img.toBitmap();
      const expectedBytes = 576 * sz.height * 4;
      sliceBitmaps.push(bmp.subarray(0, expectedBytes));
      combinedHeight += sz.height;
    }
    return bitmapToEscPosRaster(Buffer.concat(sliceBitmaps), 576, combinedHeight);
  } catch (err) {
    console.warn('Offscreen thermal raster failed:', err.message);
    return null;
  } finally {
    if (offWin && !offWin.isDestroyed()) {
      offWin.close();
    }
  }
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

    // Preferred path: render self-contained thermal receipt HTML
    if (options.html && typeof options.html === 'string') {
      const tempName = `bk-receipt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.html`;
      tempHtmlPath = path.join(app.getPath('temp'), tempName);
      fs.writeFileSync(tempHtmlPath, options.html, 'utf8');

      // 1. Best Path for Windows POS-80/Helett Thermal Printers:
      //    Send trimmed 1-bit ESC/POS RAW raster + immediate cut directly to spooler
      //    (completely eliminates 297mm blank bottom paper feed and top margins).
      if (process.platform === 'win32' && isThermalPosPrinter(targetDevice)) {
        const escPosBuf = await renderHtmlToThermalEscPos(tempHtmlPath);
        if (escPosBuf && escPosBuf.length > 0) {
          const rawRes = await sendRawBytesToWindowsPrinter(targetDevice, escPosBuf);
          if (rawRes.success) {
            console.log('RAW ESC/POS thermal print completed to:', targetDevice);
            return { success: true, printer: targetDevice };
          }
          console.warn('RAW ESC/POS fallback to GDI:', rawRes.failureReason);
        }
      }

      // 2. Fallback / Virtual PDF Printer Path:
      //    Measure content height accurately and set exact 80mm CSS @page dimensions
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

      const isVirtualPrinter = /pdf|xps|onenote|fax/i.test(targetDevice || '');
      const pageWidthMicrons = isVirtualPrinter ? 76000 : 80000;
      const heightMicrons = Math.max(40000, Math.ceil((Number(heightPx) || 300) * 264.5833) + 2000);
      const pageWidthMm = Math.round(pageWidthMicrons / 1000);
      const pageHeightMm = Math.ceil(heightMicrons / 1000);

      await printWin.webContents.insertCSS(`
        @page {
          size: ${pageWidthMm}mm ${pageHeightMm}mm;
          margin: 0mm !important;
        }
      `);
      await printWin.webContents.executeJavaScript(
        'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'
      );

      const baseOpts = {
        silent: true,
        printBackground: false,
        deviceName: targetDevice || undefined,
        margins: { marginType: 'none' },
        color: false,
        scaleFactor: 100,
        preferCSSPageSize: true,
      };

      let res = await runWebContentsPrint(printWin.webContents, {
        ...baseOpts,
        pageSize: { width: pageWidthMicrons, height: heightMicrons },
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

// ── Auto Updater Helpers & Handlers ──
function isNewerSemver(remoteVer, currentVer) {
  if (!remoteVer || !currentVer) return false;
  const rParts = String(remoteVer).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const cParts = String(currentVer).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(rParts.length, cParts.length);
  for (let i = 0; i < len; i++) {
    const r = rParts[i] || 0;
    const c = cParts[i] || 0;
    if (r > c) return true;
    if (r < c) return false;
  }
  return false;
}

function formatReleaseNotesText(notes) {
  if (!notes) return 'Performance improvements and updates.';
  if (Array.isArray(notes)) {
    const joined = notes
      .map((entry) => (typeof entry === 'string' ? entry : entry?.note || ''))
      .filter(Boolean)
      .join('\n');
    return joined.replace(/<[^>]+>/g, '').trim() || 'Performance improvements and updates.';
  }
  return String(notes).replace(/<[^>]+>/g, '').trim() || 'Performance improvements and updates.';
}

ipcMain.handle('get-app-version', () => app.getVersion());

ipcMain.handle('check-for-updates', async () => {
  try {
    if (!app.isPackaged) {
      return {
        available: false,
        version: app.getVersion(),
        releaseNotes: 'Running in development mode.'
      };
    }
    const result = await autoUpdater.checkForUpdates();
    const currentVersion = app.getVersion();
    const remoteVersion = result?.updateInfo?.version;
    const available = isNewerSemver(remoteVersion, currentVersion);
    return {
      available,
      version: remoteVersion || currentVersion,
      releaseNotes: formatReleaseNotesText(result?.updateInfo?.releaseNotes)
    };
  } catch (err) {
    console.log('Update check error:', err.message);
    return { available: false, error: err.message };
  }
});

ipcMain.handle('start-download-update', async () => {
  if (!app.isPackaged) {
    let progress = 0;
    const interval = setInterval(() => {
      progress += 10;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        if (mainWindow) mainWindow.webContents.send('update-downloaded', { version: app.getVersion() });
      } else {
        if (mainWindow) mainWindow.webContents.send('update-progress', { percent: progress, bytesPerSecond: 2097152 });
      }
    }, 350);
    return { success: true };
  }

  try {
    await autoUpdater.downloadUpdate();
    return { success: true };
  } catch (err) {
    const msg = err?.message || 'Download failed';
    if (mainWindow) mainWindow.webContents.send('update-error', msg);
    return { success: false, error: msg };
  }
});

ipcMain.handle('restart-and-install', () => {
  if (!app.isPackaged) {
    app.relaunch();
    app.exit(0);
    return;
  }
  // isSilent = true (no setup wizard), isForceRunAfter = true (reopen updated app automatically)
  setImmediate(() => {
    autoUpdater.quitAndInstall(true, true);
  });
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
  Menu.setApplicationMenu(null);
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
