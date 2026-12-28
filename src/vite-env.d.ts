/// <reference types="vite/client" />

export interface SynergiDesktopAPI {
  isElectron: boolean;
  platform: string;
  getPathForFile: (file: File) => string;
  getSystemInfo: () => Promise<{
    hostname: string;
    platform: string;
    arch: string;
    localIp: string;
    serverPort: number;
    downloadDir: string;
    version: string;
    pin: string;
    companionUrl: string;
    wifiName: string;
    pairedCount?: number;
    connectedCount?: number;
    connectedDevices?: Array<{ id: string; name: string; ip: string; connected: boolean; pairedAt: number }>;
  }>;
  refreshPin: () => Promise<{ pin: string; companionUrl: string }>;
  selectDownloadFolder: () => Promise<string | null>;
  setDownloadFolder: (folder: string) => Promise<boolean>;
  openDownloadFolder: (folder?: string) => Promise<boolean>;
  openExternal: (url: string) => Promise<boolean>;
  readClipboardText: () => Promise<string>;
  writeClipboardText: (text: string) => Promise<boolean>;
  writeClipboardImageDataUrl: (dataUrl: string) => Promise<boolean>;
  setAlwaysOnTop: (flag: boolean) => Promise<boolean>;
  setLaunchAtLogin: (enabled: boolean) => Promise<boolean>;
  setMinimizeToTray: (enabled: boolean) => Promise<boolean>;
  forgetDevice: (idOrName: string) => Promise<{ ok: boolean; removed: boolean }>;
  prepareDragFile: (item: { name: string; uriId: number; type: string; path: string }) => Promise<{ ok: boolean; filePath?: string | null }>;
  startNativeDrag: (item: { name: string; uriId: number; type: string; path: string }) => void;
  openFloatingMirror: () => Promise<boolean>;
  isFloatingMirrorOpen: () => Promise<boolean>;
  resizeFloatingMirror: (width: number, height: number) => Promise<boolean>;
  closeFloatingMirror: () => Promise<boolean>;
  onFloatingMirrorState: (cb: (open: boolean) => void) => () => void;
  pushToPhone: (type: string, payload: Record<string, any>) => Promise<{ ok: boolean; delivered: number }>;
  shareFileToPhone: (name: string, mime: string, dataUrl: string) => Promise<{ ok: boolean; name?: string; downloadUrl?: string; sizeBytes?: number; delivered?: number; error?: string }>;
  shareFilePathToPhone: (filePath: string, name: string, mime: string) => Promise<{ ok: boolean; name?: string; downloadUrl?: string; sizeBytes?: number; delivered?: number; error?: string }>;
  saveFileToDisk: (name: string, base64Data: string, targetDir?: string) => Promise<{ ok: boolean; path?: string; error?: string }>;
  windowAction: (action: 'minimize' | 'maximize' | 'close') => Promise<void>;
  onClipboardChange: (cb: (text: string) => void) => () => void;
  onPhoneEvent: (cb: (event: { type: string; payload: any }) => void) => () => void;
}

declare global {
  interface Window {
    synergi?: SynergiDesktopAPI;
  }
}
