'use strict';

const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('synergi', {
  isElectron: true,
  platform: process.platform,
  getPathForFile: (file) => {
    try {
      return webUtils && typeof webUtils.getPathForFile === 'function' ? webUtils.getPathForFile(file) : (file?.path || '');
    } catch {
      return file?.path || '';
    }
  },
  getSystemInfo: () => ipcRenderer.invoke('synergi:get-system-info'),
  refreshPin: () => ipcRenderer.invoke('synergi:refresh-pin'),
  selectDownloadFolder: () => ipcRenderer.invoke('synergi:select-download-folder'),
  setDownloadFolder: (folder) => ipcRenderer.invoke('synergi:set-download-folder', folder),
  openDownloadFolder: (folder) => ipcRenderer.invoke('synergi:open-download-folder', folder),
  openExternal: (url) => ipcRenderer.invoke('synergi:open-external', url),
  readClipboardText: () => ipcRenderer.invoke('synergi:read-clipboard'),
  writeClipboardText: (text) => ipcRenderer.invoke('synergi:write-clipboard', text),
  writeClipboardImageDataUrl: (dataUrl) => ipcRenderer.invoke('synergi:write-clipboard-image', dataUrl),
  setAlwaysOnTop: (flag) => ipcRenderer.invoke('synergi:set-always-on-top', flag),
  setLaunchAtLogin: (enabled) => ipcRenderer.invoke('synergi:set-launch-at-login', enabled),
  setMinimizeToTray: (enabled) => ipcRenderer.invoke('synergi:set-minimize-to-tray', enabled),
  forgetDevice: (idOrName) => ipcRenderer.invoke('synergi:forget-device', idOrName),
  prepareDragFile: (item) => ipcRenderer.invoke('synergi:prepare-drag-file', item),
  startNativeDrag: (item) => ipcRenderer.send('synergi:start-native-drag', item),
  openFloatingMirror: () => ipcRenderer.invoke('synergi:open-floating-mirror'),
  isFloatingMirrorOpen: () => ipcRenderer.invoke('synergi:is-floating-mirror-open'),
  resizeFloatingMirror: (width, height) => ipcRenderer.invoke('synergi:resize-floating-mirror', { width, height }),
  closeFloatingMirror: () => ipcRenderer.invoke('synergi:close-floating-mirror'),
  onFloatingMirrorState: (cb) => {
    const handler = (_evt, open) => cb(Boolean(open));
    ipcRenderer.on('synergi:floating-mirror-state', handler);
    return () => ipcRenderer.removeListener('synergi:floating-mirror-state', handler);
  },
  pushToPhone: (type, payload) => ipcRenderer.invoke('synergi:push-to-phone', { type, payload }),
  shareFileToPhone: (name, mime, dataUrl) =>
    ipcRenderer.invoke('synergi:share-file-to-phone', { name, mime, dataUrl }),
  shareFilePathToPhone: (filePath, name, mime) =>
    ipcRenderer.invoke('synergi:share-file-path-to-phone', { filePath, name, mime }),
  saveFileToDisk: (name, base64Data, targetDir) =>
    ipcRenderer.invoke('synergi:save-file', { name, base64Data, targetDir }),
  windowAction: (action) => ipcRenderer.invoke('synergi:window-action', action),
  onClipboardChange: (cb) => {
    const handler = (_evt, text) => cb(text);
    ipcRenderer.on('synergi:clipboard-changed', handler);
    return () => ipcRenderer.removeListener('synergi:clipboard-changed', handler);
  },
  onPhoneEvent: (cb) => {
    const handler = (_evt, payload) => cb(payload);
    ipcRenderer.on('synergi:phone-event', handler);
    return () => ipcRenderer.removeListener('synergi:phone-event', handler);
  },
});
