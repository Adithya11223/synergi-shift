'use strict';

const { app, BrowserWindow, Tray, Menu, ipcMain, clipboard, dialog, shell, nativeImage } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { startLanServer } = require('./lan-server.cjs');
const { createRemoteController } = require('./remote-control.cjs');

let mainWindow = null;
let floatingMirrorWindow = null;
let tray = null;
let trayMenu = null;
let lanServer = null;
let remoteCtrl = null;
let clipboardTimer = null;
let lastClipboardText = '';
let isQuitting = false;
let minimizeToTray = true;
let activeDownloadDir = path.join(os.homedir(), 'Downloads', 'SynergiShift');

const isDev = !app.isPackaged;

// Prevent multiple instances from clashing on LAN port 47820 on Windows/macOS
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function updateTrayAlwaysOnTop(flag) {
  if (!trayMenu) return;
  const item = trayMenu.items.find((i) => i.label === 'Always on Top');
  if (item) item.checked = Boolean(flag);
}

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'build', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 820,
    minHeight: 580,
    title: 'SYNERGi Shift Desktop',
    backgroundColor: '#E8EEF7',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    autoHideMenuBar: process.platform === 'win32',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else if (isDev) {
    mainWindow.loadURL('http://localhost:5173').catch(() => {
      mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && minimizeToTray && tray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createTray() {
  const trayPath = path.join(__dirname, '..', 'build', 'tray.png');
  if (!fs.existsSync(trayPath)) return;

  const img = nativeImage.createFromPath(trayPath);
  tray = new Tray(img.resize({ width: 18, height: 18 }));
  tray.setToolTip('SYNERGi Shift Desktop');

  trayMenu = Menu.buildFromTemplate([
    {
      label: 'Open SYNERGi Shift',
      click: () => {
        if (!mainWindow) createWindow();
        else {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: 'Always on Top',
      type: 'checkbox',
      checked: false,
      click: (item) => {
        mainWindow?.setAlwaysOnTop(item.checked);
      },
    },
    { type: 'separator' },
    {
      label: 'Open Downloads Folder',
      click: () => {
        fs.mkdirSync(activeDownloadDir, { recursive: true });
        shell.openPath(activeDownloadDir);
      },
    },
    { type: 'separator' },
    {
      label: 'Quit SYNERGi Shift',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(trayMenu);
  tray.on('double-click', () => {
    if (!mainWindow) createWindow();
    else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function registerIpc() {
  ipcMain.handle('synergi:get-system-info', () => {
    return lanServer
      ? lanServer.getInfo()
      : {
          hostname: os.hostname(),
          platform: process.platform,
          arch: process.arch,
          localIp: '127.0.0.1',
          serverPort: 47820,
          downloadDir: activeDownloadDir,
          version: app.getVersion(),
          pin: '000-000',
          companionUrl: 'http://127.0.0.1:47820',
          wifiName: 'Local LAN',
          pairedCount: 0,
        };
  });

  ipcMain.handle('synergi:refresh-pin', () => lanServer.refreshPin());

  ipcMain.handle('synergi:select-download-folder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory', 'createDirectory'],
      title: 'Choose SYNERGi Shift Download Folder',
      defaultPath: activeDownloadDir,
    });
    if (result.canceled || !result.filePaths.length) return null;
    activeDownloadDir = result.filePaths[0];
    lanServer?.setDownloadDir(activeDownloadDir);
    return activeDownloadDir;
  });

  ipcMain.handle('synergi:set-download-folder', (_evt, folder) => {
    if (folder && typeof folder === 'string') {
      try {
        fs.mkdirSync(folder, { recursive: true });
        activeDownloadDir = folder;
        lanServer?.setDownloadDir(activeDownloadDir);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  });

  ipcMain.handle('synergi:open-download-folder', async (_evt, folder) => {
    const target = folder && fs.existsSync(folder) ? folder : activeDownloadDir;
    fs.mkdirSync(target, { recursive: true });
    await shell.openPath(target);
    return true;
  });

  ipcMain.handle('synergi:open-external', async (_evt, url) => {
    if (/^https?:\/\//i.test(String(url || ''))) {
      await shell.openExternal(String(url));
      return true;
    }
    return false;
  });

  ipcMain.handle('synergi:read-clipboard', () => clipboard.readText());
  ipcMain.handle('synergi:write-clipboard', (_evt, text) => {
    lastClipboardText = String(text || '');
    clipboard.writeText(lastClipboardText);
    return true;
  });

  ipcMain.handle('synergi:write-clipboard-image', (_evt, dataUrl) => {
    const img = nativeImage.createFromDataURL(String(dataUrl || ''));
    if (!img.isEmpty()) {
      clipboard.writeImage(img);
      return true;
    }
    return false;
  });

  ipcMain.handle('synergi:set-always-on-top', (_evt, flag) => {
    const next = Boolean(flag);
    mainWindow?.setAlwaysOnTop(next);
    updateTrayAlwaysOnTop(next);
    return next;
  });

  ipcMain.handle('synergi:set-launch-at-login', (_evt, enabled) => {
    try {
      const open = Boolean(enabled);
      if (process.platform === 'win32') {
        app.setLoginItemSettings({ openAtLogin: open, path: process.execPath });
      } else {
        app.setLoginItemSettings({ openAtLogin: open });
      }
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('synergi:set-minimize-to-tray', (_evt, enabled) => {
    minimizeToTray = Boolean(enabled);
    return minimizeToTray;
  });

  ipcMain.handle('synergi:forget-device', (_evt, idOrName) => {
    return { ok: true, removed: lanServer ? lanServer.forgetDevice(idOrName) : false };
  });

  // Pre-cache phone file for instant native OS drag-out (Finder / Explorer / Desktop / WhatsApp)
  const dragCacheDir = path.join(os.tmpdir(), 'synergi-shift-drag');
  const dragCacheMap = new Map();

  async function downloadPhoneFileToCache(item) {
    if (!item || !item.name) return null;
    const key = `${item.uriId || 0}:${item.type || ''}:${item.path || ''}:${item.name}`;
    const existing = dragCacheMap.get(key);
    if (existing && fs.existsSync(existing)) return existing;

    fs.mkdirSync(dragCacheDir, { recursive: true });
    const safeName = path.basename(String(item.name)).replace(/[<>:"/\\|?*]/g, '_');
    const targetPath = path.join(dragCacheDir, safeName);
    const port = lanServer ? lanServer.getInfo().serverPort : 47820;
    const qs = new URLSearchParams();
    if (item.uriId > 0) qs.set('id', String(item.uriId));
    if (item.type) qs.set('type', item.type);
    if (item.path) qs.set('path', item.path);
    qs.set('name', item.name);

    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/phone-fs/download?${qs.toString()}`, {
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(targetPath, buf);
      dragCacheMap.set(key, targetPath);
      return targetPath;
    } catch {
      return null;
    }
  }

  ipcMain.handle('synergi:prepare-drag-file', async (_evt, item) => {
    const filePath = await downloadPhoneFileToCache(item);
    return { ok: Boolean(filePath), filePath };
  });

  ipcMain.on('synergi:start-native-drag', (evt, item) => {
    const key = `${item?.uriId || 0}:${item?.type || ''}:${item?.path || ''}:${item?.name || ''}`;
    const filePath = dragCacheMap.get(key);
    if (!filePath || !fs.existsSync(filePath)) return;

    const fallbackIcon = path.join(__dirname, '..', 'build', 'tray.png');
    let icon = nativeImage.createEmpty();
    if (fs.existsSync(fallbackIcon)) {
      icon = nativeImage.createFromPath(fallbackIcon).resize({ width: 32, height: 32 });
    }
    try {
      evt.sender.startDrag({ file: filePath, icon });
    } catch {
      // Ignore if OS rejects drag
    }
  });

  ipcMain.handle('synergi:is-floating-mirror-open', () =>
    Boolean(floatingMirrorWindow && !floatingMirrorWindow.isDestroyed())
  );

  ipcMain.handle('synergi:open-floating-mirror', () => {
    if (floatingMirrorWindow && !floatingMirrorWindow.isDestroyed()) {
      floatingMirrorWindow.show();
      floatingMirrorWindow.focus();
      mainWindow?.webContents.send('synergi:floating-mirror-state', true);
      return true;
    }
    floatingMirrorWindow = new BrowserWindow({
      width: 340,
      height: 700,
      minWidth: 220,
      minHeight: 220,
      frame: false,
      alwaysOnTop: true,
      resizable: true,
      transparent: false,
      backgroundColor: '#000000',
      title: 'SYNERGi Mirror',
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    if (isDev && process.env.VITE_DEV_SERVER_URL) {
      floatingMirrorWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}#floating-mirror`);
    } else if (isDev) {
      floatingMirrorWindow.loadURL('http://localhost:5173#floating-mirror').catch(() => {
        floatingMirrorWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), { hash: 'floating-mirror' });
      });
    } else {
      floatingMirrorWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), { hash: 'floating-mirror' });
    }
    mainWindow?.webContents.send('synergi:floating-mirror-state', true);
    floatingMirrorWindow.on('closed', () => {
      floatingMirrorWindow = null;
      mainWindow?.webContents.send('synergi:floating-mirror-state', false);
    });
    return true;
  });

  ipcMain.handle('synergi:resize-floating-mirror', (_evt, { width, height }) => {
    if (floatingMirrorWindow && !floatingMirrorWindow.isDestroyed()) {
      floatingMirrorWindow.setSize(Math.max(220, Math.round(width)), Math.max(220, Math.round(height)));
      return true;
    }
    return false;
  });

  ipcMain.handle('synergi:close-floating-mirror', () => {
    if (floatingMirrorWindow && !floatingMirrorWindow.isDestroyed()) {
      floatingMirrorWindow.close();
    }
    floatingMirrorWindow = null;
    mainWindow?.webContents.send('synergi:floating-mirror-state', false);
    return true;
  });

  ipcMain.handle('synergi:push-to-phone', (_evt, { type, payload }) => {
    const delivered = lanServer ? lanServer.pushToPhones({ type, payload }) : 0;
    return { ok: true, delivered };
  });

  ipcMain.handle('synergi:share-file-to-phone', (_evt, { name, mime, dataUrl }) => {
    try {
      if (!lanServer) return { ok: false, error: 'LAN server unavailable' };
      return lanServer.shareFileFromDesktop({ name, mime, dataUrl });
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('synergi:share-file-path-to-phone', (_evt, { filePath, name, mime }) => {
    try {
      if (!lanServer) return { ok: false, error: 'LAN server unavailable' };
      return lanServer.shareFilePathFromDesktop({ filePath, name, mime });
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('synergi:save-file', (_evt, { name, base64Data, targetDir }) => {
    try {
      const dir = targetDir || activeDownloadDir;
      fs.mkdirSync(dir, { recursive: true });
      const safeName = path.basename(String(name || 'file'));
      const fullPath = path.join(dir, safeName);
      fs.writeFileSync(fullPath, Buffer.from(base64Data, 'base64'));
      return { ok: true, path: fullPath };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('synergi:window-action', (_evt, action) => {
    if (!mainWindow) return;
    if (action === 'minimize') mainWindow.minimize();
    if (action === 'maximize') {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    }
    if (action === 'close') mainWindow.close();
  });
}

function startClipboardWatcher() {
  lastClipboardText = clipboard.readText();
  clipboardTimer = setInterval(() => {
    const current = clipboard.readText();
    if (current && current !== lastClipboardText) {
      lastClipboardText = current;
      mainWindow?.webContents.send('synergi:clipboard-changed', current);
    }
  }, 1400);
}

app.whenReady().then(() => {
  remoteCtrl = createRemoteController();
  lanServer = startLanServer({
    port: 47820,
    downloadDir: activeDownloadDir,
    onEvent: (event) => {
      if (event && event.type === 'remote') {
        remoteCtrl?.handle(event.payload);
      } else if (event && event.type === 'open-url' && event.payload?.url && /^https?:\/\//i.test(event.payload.url)) {
        void shell.openExternal(event.payload.url);
      }
      mainWindow?.webContents.send('synergi:phone-event', event);
      if (floatingMirrorWindow && !floatingMirrorWindow.isDestroyed()) {
        floatingMirrorWindow.webContents.send('synergi:phone-event', event);
      }
    },
  });

  registerIpc();
  createWindow();
  createTray();
  startClipboardWatcher();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else mainWindow?.show();
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  if (clipboardTimer) clearInterval(clipboardTimer);
  remoteCtrl?.dispose();
  lanServer?.close();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
