import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { playSound, setSoundsEnabled } from '../utils/sounds';
import {
  SEED_CLIPBOARD,
  SEED_DEVICES,
  SEED_DIAGNOSTICS,
  SEED_FILES,
  SEED_GALLERY,
  SEED_HOTSPOT,
  SEED_NOTES,
  SEED_NOTIFICATIONS,
  SEED_SETTINGS,
  SEED_TRANSFERS,
} from '../data/seed';
import type {
  AppSettings,
  ClipboardItem,
  DiagnosticsState,
  GalleryItem,
  HotspotState,
  NotificationApp,
  PairedDevice,
  PhoneFileItem,
  PhoneFolder,
  PhoneNotification,
  ScreenRoute,
  SyncedNote,
  ToastMessage,
  TransferItem,
} from '../types';

export interface SystemInfo {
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
}

const STORAGE_KEY = 'synergi_shift_desktop_real_v1';

export interface AvailableUpdate {
  version: string;
  tag: string;
  releaseUrl: string;
  downloadUrl: string;
  notes: string;
}

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] ?? 0) > (pb[i] ?? 0)) return 1;
    if ((pa[i] ?? 0) < (pb[i] ?? 0)) return -1;
  }
  return 0;
}

function generatePin(): string {
  const n = Math.floor(100000 + Math.random() * 900000);
  const s = String(n);
  return `${s.slice(0, 3)}-${s.slice(3)}`;
}

function nowHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function loadPersisted() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

interface SynergiContextValue {
  route: ScreenRoute;
  navigate: (route: ScreenRoute) => void;
  systemInfo: SystemInfo;
  lanConnected: boolean;
  devices: PairedDevice[];
  activeDevice: PairedDevice | null;
  connectDevice: (id: string) => void;
  unpairDevice: (id: string) => void;
  refreshPin: () => Promise<void>;
  copyPin: () => Promise<void>;
  openCompanionPreview: () => void;

  files: PhoneFileItem[];
  activeFolder: PhoneFolder;
  setActiveFolder: (folder: PhoneFolder) => void;
  uploadFilesFromPc: (fileList: FileList | File[]) => void;
  downloadFileToPc: (item: PhoneFileItem) => void;
  createFolder: (name: string) => void;
  deleteFileItem: (id: string) => void;

  gallery: GalleryItem[];
  selectedPhotoId: string;
  openPhotoPreview: (id: string) => void;
  addGallerySnapshot: (name: string, dataUrl: string) => void;
  downloadGalleryItem: (item: GalleryItem) => void;
  deleteGalleryItem: (id: string) => void;
  copyImageToClipboard: (src: string, label?: string) => Promise<void>;

  transfers: TransferItem[];
  activeTransfersCount: number;
  cancelTransfer: (id: string) => void;
  clearCompletedTransfers: () => void;
  openDownloadFolder: () => Promise<void>;

  clipboard: ClipboardItem[];
  copyTextToClipboard: (text: string, label?: string) => Promise<void>;
  addClipboardItem: (content: string, source?: 'From PC' | 'From Phone', kind?: 'text' | 'url') => void;
  captureSystemClipboard: () => Promise<void>;
  togglePinClipboardItem: (id: string) => void;
  clearClipboardHistory: () => void;
  deleteClipboardItem: (id: string) => void;

  notes: SyncedNote[];
  activeNoteId: string;
  setActiveNoteId: (id: string) => void;
  createNote: () => void;
  updateNote: (id: string, patch: Partial<Pick<SyncedNote, 'title' | 'body'>>) => void;
  deleteNote: (id: string) => void;
  insertPhotoIntoNote: (photo: { name: string; src: string; meta: string }, noteId?: string) => void;
  removeNoteAttachment: (noteId: string, attachmentId: string) => void;
  exportNoteMarkdown: (note: SyncedNote) => void;
  sendNoteToPhone: (note: SyncedNote) => Promise<void>;

  notifications: PhoneNotification[];
  unreadNotificationsCount: number;
  replyToNotification: (id: string, text: string) => void;
  dismissNotification: (id: string) => void;
  clearAllNotifications: () => void;
  restoreAllNotifications: () => void;

  diagnostics: DiagnosticsState;
  runPingTest: () => Promise<void>;

  hotspot: HotspotState;
  toggleHotspot: () => void;

  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  toggleNotifFilter: (app: NotificationApp) => void;
  chooseDownloadFolder: () => Promise<void>;
  resetDemoData: () => void;

  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  mirrorRotated: boolean;
  setMirrorRotated: (v: boolean) => void;
  mirrorAudioMuted: boolean;
  setMirrorAudioMuted: (v: boolean) => void;

  activeCastApp: string | null;
  setActiveCastApp: (id: string | null) => void;

  liveStreams: {
    webcam: LiveStreamFrame | null;
    screen: LiveStreamFrame | null;
  };
  liveTransfer: LiveTransferProgress | null;
  controlTransfer: (fileName: string, action: 'pause' | 'resume' | 'cancel', pct?: number) => Promise<void>;
  mediaPopup: MediaPopupItem | null;
  dismissMediaPopup: () => void;
  callState: CallHandoffState | null;
  otpItem: OtpItem | null;
  dismissOtp: () => void;
  sendCallAction: (action: 'answer' | 'hangup') => Promise<void>;
  syncWebcamConfig: (patch: {
    camera?: 'front' | 'back';
    orientation?: 'auto' | 'portrait' | 'landscape';
    resolution?: 480 | 720 | 1080;
    fps?: 30 | 60;
    bitrate?: 'low' | 'medium' | 'high';
    mirror?: boolean;
  }) => Promise<void>;
  mirrorStatus: MirrorStatusAck | null;
  availableUpdate: AvailableUpdate | null;
  checkingUpdate: boolean;
  checkForUpdates: (manual?: boolean) => Promise<void>;
  dismissUpdateBanner: () => void;
}

export interface OtpItem {
  code: string;
  app: string;
  title: string;
  deviceName: string;
  ts: number;
}

export interface CallHandoffState {
  state: 'ringing' | 'active' | 'idle';
  caller: string;
  number: string;
  deviceName: string;
  timestamp: number;
}

export interface MirrorStatusAck {
  width: number;
  height: number;
  targetFps: number;
  quality: string;
  audioMode: string;
  audioCapturing: boolean;
  audioError: string;
}

export interface MediaPopupItem {
  id: string;
  uriId: number;
  name: string;
  kind: 'screenshot' | 'download' | 'photo';
  sizeBytes: number;
  mime: string;
  path: string;
  previewDataUrl: string;
  deviceName: string;
  receivedAt: number;
}

export interface LiveTransferProgress {
  direction: 'sending' | 'receiving';
  fileName: string;
  transferredBytes?: number;
  totalBytes?: number;
  pct: number;
  speedMbPs: number;
  status: 'active' | 'completed' | 'paused' | 'error';
  deviceName: string;
  updatedAt: number;
}

export interface LiveStreamFrame {
  channel: 'webcam' | 'screen';
  mjpegUrl: string;
  snapshotUrl: string;
  fps: number;
  width: number;
  height: number;
  deviceName: string;
  updatedAt: number;
}

function dedupeDevices(list: PairedDevice[]): PairedDevice[] {
  const seen = new Map<string, PairedDevice>();
  for (const d of list) {
    const key = String(d.name || d.id).trim().toLowerCase().replace(/\s+/g, ' ');
    const prev = seen.get(key);
    if (!prev || (d.status === 'active' && prev.status !== 'active')) {
      seen.set(key, d);
    }
  }
  return Array.from(seen.values());
}

const SynergiContext = createContext<SynergiContextValue | null>(null);

export const SynergiProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const persisted = useMemo(() => loadPersisted(), []);

  const [route, setRoute] = useState<ScreenRoute>('connect');
  const [devices, setDevices] = useState<PairedDevice[]>(dedupeDevices(persisted?.devices ?? SEED_DEVICES));
  const [files, setFiles] = useState<PhoneFileItem[]>(persisted?.files ?? SEED_FILES);
  const [activeFolder, setActiveFolder] = useState<PhoneFolder>('DCIM');
  const [gallery, setGallery] = useState<GalleryItem[]>(persisted?.gallery ?? SEED_GALLERY);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string>(
    persisted?.gallery?.[0]?.id ?? SEED_GALLERY[0]?.id ?? ''
  );
  const [transfers, setTransfers] = useState<TransferItem[]>(persisted?.transfers ?? SEED_TRANSFERS);
  const [clipboard, setClipboard] = useState<ClipboardItem[]>(persisted?.clipboard ?? SEED_CLIPBOARD);
  const [notes, setNotes] = useState<SyncedNote[]>(persisted?.notes ?? SEED_NOTES);
  const [activeNoteId, setActiveNoteId] = useState<string>(persisted?.notes?.[0]?.id ?? SEED_NOTES[0]?.id ?? '');
  const [notifications, setNotifications] = useState<PhoneNotification[]>(
    persisted?.notifications ?? SEED_NOTIFICATIONS
  );
  const [settings, setSettings] = useState<AppSettings>({
    ...SEED_SETTINGS,
    ...(persisted?.settings ?? {}),
    notifFilters: {
      ...SEED_SETTINGS.notifFilters,
      ...(persisted?.settings?.notifFilters ?? {}),
    },
  });
  const [diagnostics, setDiagnostics] = useState<DiagnosticsState>(SEED_DIAGNOSTICS);
  const [hotspot, setHotspot] = useState<HotspotState>(SEED_HOTSPOT);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [mirrorRotated, setMirrorRotated] = useState(false);
  const [mirrorAudioMuted, setMirrorAudioMuted] = useState(false);
  const [activeCastApp, setActiveCastApp] = useState<string | null>(null);
  const [lanConnected, setLanConnected] = useState(false);
  const [liveStreams, setLiveStreams] = useState<{ webcam: LiveStreamFrame | null; screen: LiveStreamFrame | null }>({
    webcam: null,
    screen: null,
  });
  const [liveTransfer, setLiveTransfer] = useState<LiveTransferProgress | null>(null);
  const [mediaPopup, setMediaPopup] = useState<MediaPopupItem | null>(null);
  const [callState, setCallState] = useState<CallHandoffState | null>(null);
  const [otpItem, setOtpItem] = useState<OtpItem | null>(null);
  const lastBatteryAlertRef = useRef<'full' | 'low' | null>(null);
  const settingsRef = useRef<AppSettings>(settings);
  settingsRef.current = settings;
  const noteSyncTimerRef = useRef<number | null>(null);
  const dismissMediaPopup = useCallback(() => setMediaPopup(null), []);
  const [mirrorStatus, setMirrorStatus] = useState<MirrorStatusAck | null>(null);
  const [availableUpdate, setAvailableUpdate] = useState<AvailableUpdate | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const defaultPin = useMemo(() => generatePin(), []);
  const [systemInfo, setSystemInfo] = useState<SystemInfo>({
    hostname: 'SYNERGi Laptop',
    platform: typeof navigator !== 'undefined' ? navigator.platform : 'win32',
    arch: 'x64',
    localIp: '127.0.0.1',
    serverPort: 47820,
    downloadDir: settings.downloadFolder,
    version: '3.0.3',
    pin: defaultPin,
    companionUrl: `http://127.0.0.1:47820/?pin=${defaultPin.replace('-', '')}`,
    wifiName: 'Local LAN',
    pairedCount: 0,
    connectedCount: 0,
  });

  const lastLocalClipboardRef = useRef<string>('');
  const completedNoticeRef = useRef<Set<string>>(new Set());

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    if (tone === 'error') playSound('error');
    else if (tone === 'success' && /received|sent|saved|copied|moved|complete/i.test(text)) playSound('success');
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Outbound helper: push items from laptop to paired mobile phones
  const pushToPhone = useCallback(async (type: string, payload: Record<string, any>) => {
    try {
      if (window.synergi?.isElectron) {
        const res = await window.synergi.pushToPhone(type, payload);
        return res.delivered;
      }
      const res = await fetch('/api/push', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type, payload }),
      });
      if (res.ok) {
        const data = await res.json();
        return Number(data.delivered || 0);
      }
    } catch {
      // Offline / no LAN server
    }
    return 0;
  }, []);

  // Unified handler for incoming phone events (from Electron IPC OR browser SSE)
  const handlePhoneEvent = useCallback(
    (event: { type: string; payload: any }) => {
      if (!event) return;
      if (event.type === 'pin-refreshed' && event.payload?.pin) {
        setSystemInfo((prev) => ({
          ...prev,
          pin: event.payload.pin,
          companionUrl: event.payload.companionUrl || prev.companionUrl,
        }));
      } else if (event.type === 'network-changed' && event.payload?.localIp) {
        setSystemInfo((prev) => ({
          ...prev,
          localIp: event.payload.localIp,
          companionUrl: event.payload.companionUrl || prev.companionUrl,
        }));
      } else if (event.type === 'paired' && event.payload?.deviceName) {
        const cleanName = String(event.payload.deviceName).trim();
        const key = cleanName.toLowerCase().replace(/\s+/g, ' ');
        const dev: PairedDevice = {
          id: `dev-${key}`,
          name: cleanName,
          model: event.payload.model || '',
          manufacturer: event.payload.manufacturer || '',
          status: 'active',
          ip: event.payload.ip || 'LAN',
          link: 'Wi-Fi 6 (LAN)',
          speedMbps: 1200,
          battery: typeof event.payload.battery === 'number' ? event.payload.battery : null,
          charging: Boolean(event.payload.charging),
          signalBars: typeof event.payload.signalBars === 'number' ? event.payload.signalBars : null,
          networkType: event.payload.networkType || '',
          lastSeen: 'Connected now',
          storageUsedGb: 0,
          storageTotalGb: 0,
        };
        setDevices((prev) =>
          dedupeDevices([
            dev,
            ...prev
              .filter((d) => d.name.trim().toLowerCase().replace(/\s+/g, ' ') !== key)
              .map((d) => (d.status === 'active' ? { ...d, status: 'ready' as const } : d)),
          ])
        );
        pushToast(
          event.payload.reconnected
            ? `${dev.name} reconnected automatically!`
            : `${dev.name} paired over local Wi-Fi!`,
          'success'
        );
      } else if (event.type === 'device-battery' && event.payload?.deviceName) {
        const key = String(event.payload.deviceName).trim().toLowerCase().replace(/\s+/g, ' ');
        const lvl = Number(event.payload.battery);
        const isCharging = Boolean(event.payload.charging);
        if (lvl >= 100 && isCharging && lastBatteryAlertRef.current !== 'full') {
          lastBatteryAlertRef.current = 'full';
          pushToast(`${event.payload.deviceName} is 100% charged — safe to unplug.`, 'success');
        } else if (lvl > 0 && lvl <= 20 && !isCharging && lastBatteryAlertRef.current !== 'low') {
          lastBatteryAlertRef.current = 'low';
          pushToast(`${event.payload.deviceName} battery low (${lvl}%) — plug in soon.`, 'info');
        } else if (lvl > 25 && lvl < 95) {
          lastBatteryAlertRef.current = null;
        }
        setDevices((prev) =>
          prev.map((d) =>
            d.name.trim().toLowerCase().replace(/\s+/g, ' ') === key
              ? {
                  ...d,
                  battery: lvl,
                  charging: isCharging,
                  signalBars: typeof event.payload.signalBars === 'number' ? event.payload.signalBars : d.signalBars,
                  networkType: event.payload.networkType || d.networkType,
                }
              : d
          )
        );
      } else if (event.type === 'otp' && event.payload?.code) {
        setOtpItem({
          code: String(event.payload.code),
          app: String(event.payload.app || 'Messages'),
          title: String(event.payload.title || ''),
          deviceName: String(event.payload.deviceName || 'Phone'),
          ts: Number(event.payload.ts || Date.now()),
        });
        playSound('success');
      } else if (event.type === 'device-forgotten' && event.payload) {
        const key = String(event.payload.deviceName || '').trim().toLowerCase().replace(/\s+/g, ' ');
        setDevices((prev) =>
          prev.filter((d) => d.name.trim().toLowerCase().replace(/\s+/g, ' ') !== key)
        );
        pushToast(`Forgot ${event.payload.deviceName || 'device'}`, 'info');
      } else if (event.type === 'device-online' && event.payload?.deviceName) {
        const cleanName = String(event.payload.deviceName || 'Android Phone').trim();
        const key = cleanName.toLowerCase().replace(/\s+/g, ' ');
        setSystemInfo((prev) => ({ ...prev, connectedCount: Math.max(1, prev.connectedCount ?? 1) }));
        setDevices((prev) => {
          const existing = prev.find((d) => d.name.trim().toLowerCase().replace(/\s+/g, ' ') === key);
          if (!existing || existing.status !== 'active') {
            playSound('connect');
          }
          const updated: PairedDevice = {
            id: existing?.id || `dev-${key}`,
            name: cleanName,
            model: existing?.model || 'Android Companion • Known Device',
            manufacturer: existing?.manufacturer || '',
            status: 'active',
            ip: event.payload.ip || existing?.ip || 'LAN',
            link: existing?.link || 'Wi-Fi 6 (LAN)',
            speedMbps: existing?.speedMbps || 1200,
            battery: typeof event.payload.battery === 'number' ? event.payload.battery : (existing?.battery ?? null),
            charging: typeof event.payload.charging === 'boolean' ? event.payload.charging : (existing?.charging ?? false),
            signalBars: existing?.signalBars ?? null,
            networkType: existing?.networkType || '',
            lastSeen: 'Connected now',
            storageUsedGb: existing?.storageUsedGb || 0,
            storageTotalGb: existing?.storageTotalGb || 0,
          };
          return dedupeDevices([
            updated,
            ...prev
              .filter((d) => d.name.trim().toLowerCase().replace(/\s+/g, ' ') !== key)
              .map((d) => (d.status === 'active' ? { ...d, status: 'ready' as const } : d)),
          ]);
        });
      } else if (event.type === 'device-offline' && event.payload?.deviceName) {
        const key = String(event.payload.deviceName || '').trim().toLowerCase().replace(/\s+/g, ' ');
        setDevices((prev) => {
          const wasActive = prev.some((d) => d.name.trim().toLowerCase().replace(/\s+/g, ' ') === key && d.status === 'active');
          if (wasActive) playSound('disconnect');
          return prev.map((d) =>
            d.name.trim().toLowerCase().replace(/\s+/g, ' ') === key
              ? { ...d, status: 'offline' as const, lastSeen: 'Reconnecting...' }
              : d
          );
        });
        setSystemInfo((prev) => ({ ...prev, connectedCount: 0 }));
      } else if ((event.type === 'stream-status' || event.type === 'stream-frame') && event.payload) {
        const ch = event.payload.channel === 'screen' ? 'screen' : 'webcam';
        const port = systemInfo.serverPort || 47820;
        setLiveStreams((prev) => ({
          ...prev,
          [ch]: {
            channel: ch,
            mjpegUrl: `http://127.0.0.1:${port}/api/stream/mjpeg?channel=${ch}`,
            snapshotUrl: `http://127.0.0.1:${port}/api/stream/snapshot?channel=${ch}`,
            fps: Number(event.payload.fps || 0),
            width: Number(event.payload.width || 0),
            height: Number(event.payload.height || 0),
            deviceName: event.payload.deviceName || 'Android Phone',
            updatedAt: Number(event.payload.updatedAt || Date.now()),
          },
        }));
      } else if (event.type === 'stream-stopped' && event.payload?.channel) {
        const ch = event.payload.channel === 'screen' ? 'screen' : 'webcam';
        setLiveStreams((prev) => ({ ...prev, [ch]: null }));
      } else if (event.type === 'mirror-status' && event.payload) {
        setMirrorStatus({
          width: Number(event.payload.width || 0),
          height: Number(event.payload.height || 0),
          targetFps: Number(event.payload.targetFps || 60),
          quality: String(event.payload.quality || 'hd'),
          audioMode: String(event.payload.audioMode || 'laptop'),
          audioCapturing: Boolean(event.payload.audioCapturing),
          audioError: String(event.payload.audioError || ''),
        });
      } else if (event.type === 'media-popup' && event.payload?.previewDataUrl) {
        setMediaPopup({
          id: String(event.payload.id || `mp-${Date.now()}`),
          uriId: Number(event.payload.uriId || 0),
          name: String(event.payload.name || 'image.jpg'),
          kind: event.payload.kind === 'screenshot' || event.payload.kind === 'download' ? event.payload.kind : 'photo',
          sizeBytes: Number(event.payload.sizeBytes || 0),
          mime: String(event.payload.mime || 'image/jpeg'),
          path: String(event.payload.path || ''),
          previewDataUrl: String(event.payload.previewDataUrl),
          deviceName: String(event.payload.deviceName || 'Android Phone'),
          receivedAt: Number(event.payload.receivedAt || Date.now()),
        });
      } else if (event.type === 'transfer-progress' && event.payload) {
        const p = event.payload;
        const pct = Math.max(0, Math.min(100, Number(p.pct || 0)));
        const speedMbPs = Number(p.speedMbPs || 0);
        const totalBytes = typeof p.totalBytes === 'number' ? p.totalBytes : undefined;
        const transferredBytes = typeof p.transferredBytes === 'number' ? p.transferredBytes : undefined;
        const fileName = String(p.fileName || 'Transfer');
        const statusVal = p.status === 'cancelled' ? 'cancelled' : p.status === 'paused' ? 'paused' : p.status === 'completed' ? 'completed' : p.status === 'error' ? 'error' : 'active';
        if (statusVal === 'cancelled') {
          setLiveTransfer((cur) => (cur && cur.fileName === fileName ? null : cur));
        } else {
          setLiveTransfer({
            direction: p.direction === 'receiving' ? 'receiving' : 'sending',
            fileName,
            transferredBytes,
            totalBytes,
            pct,
            speedMbPs,
            status: statusVal,
            deviceName: String(p.deviceName || 'Android Phone'),
            updatedAt: Number(p.updatedAt || Date.now()),
          });
        }
        setTransfers((prev) =>
          prev.map((t) => {
            if (t.fileName !== fileName) return t;
            const totMb = totalBytes && totalBytes > 0 ? Math.max(0.1, Number((totalBytes / (1024 * 1024)).toFixed(1))) : t.totalMb;
            const doneMb = transferredBytes !== undefined
              ? Number((transferredBytes / (1024 * 1024)).toFixed(1))
              : Number(((pct / 100) * totMb).toFixed(1));
            return {
              ...t,
              totalMb: totMb,
              transferredMb: statusVal === 'cancelled' ? t.transferredMb : Math.min(totMb, doneMb),
              speedMbPs: statusVal === 'paused' || statusVal === 'cancelled' ? 0 : (speedMbPs || t.speedMbPs),
              status: statusVal === 'completed' ? 'completed' : statusVal === 'cancelled' || statusVal === 'error' ? 'cancelled' : statusVal === 'paused' ? 'paused' : 'active',
              timeLabel: statusVal === 'completed' ? nowHHMM() : statusVal === 'paused' ? 'Paused' : 'Now',
            };
          })
        );
        if (statusVal === 'completed') {
          playSound('success');
          window.setTimeout(() => {
            setLiveTransfer((cur) => (cur && cur.status === 'completed' ? null : cur));
          }, 3200);
        }
      } else if (event.type === 'device-offline' && event.payload?.deviceId) {
        const id = `live-${event.payload.deviceId}`;
        setSystemInfo((prev) => ({ ...prev, connectedCount: Math.max(0, (prev.connectedCount ?? 1) - 1) }));
        setDevices((prev) =>
          prev.map((d) => (d.id === id ? { ...d, status: 'ready', lastSeen: 'Disconnected' } : d))
        );
        pushToast(`${event.payload.deviceName || 'Phone'} disconnected`, 'info');
      } else if (event.type === 'remote' && event.payload?.action) {
        if (event.payload.action === 'command' && event.payload.command) {
          pushToast(`Remote: ${String(event.payload.command).replace('_', ' ')}`, 'info');
        }
      } else if (event.type === 'clipboard' && event.payload?.content) {
        const text = String(event.payload.content);
        const isUrl = /^https?:\/\//i.test(text.trim());
        // Actually write into the Windows/macOS system clipboard (avoid echoing back!)
        lastLocalClipboardRef.current = text;
        if (window.synergi?.isElectron) {
          window.synergi.writeClipboardText(text).catch(() => {});
        } else if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(text).catch(() => {});
        }
        setClipboard((prev) => {
          if (prev[0]?.content === text) return prev;
          return [
            {
              id: `c-${Date.now()}`,
              kind: isUrl ? 'url' : 'text',
              source: 'From Phone',
              timeLabel: nowHHMM(),
              content: text,
            },
            ...prev.slice(0, 29),
          ];
        });
        pushToast('Copied from phone to laptop clipboard!', 'success');
      } else if (event.type === 'notification' && event.payload?.body) {
        const s = settingsRef.current;
        const isQuietNow = (() => {
          if (!s.quietHoursEnabled) return false;
          const now = new Date();
          const curMin = now.getHours() * 60 + now.getMinutes();
          const parseMin = (hhmm: string, def: number) => {
            const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
            return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : def;
          };
          const start = parseMin(s.quietHoursStart || '22:00', 22 * 60);
          const end = parseMin(s.quietHoursEnd || '07:00', 7 * 60);
          return start <= end ? curMin >= start && curMin < end : curMin >= start || curMin < end;
        })();
        setNotifications((prev) => [
          {
            id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            app: (event.payload.app as NotificationApp) || 'Messages (SMS)',
            title: event.payload.title || 'Phone Notification',
            body: event.payload.body,
            timeLabel: 'Just now',
            canReply: Boolean(event.payload.canReply !== false),
            notifKey: event.payload.notifKey ? String(event.payload.notifKey) : undefined,
            accent: event.payload.app === 'WhatsApp' ? 'secondary' : 'primary',
          },
          ...prev.slice(0, 49),
        ]);
        if (!isQuietNow && s.liveNotifications) {
          pushToast(`New notification: ${event.payload.title || 'Phone'}`, 'info');
        }
      } else if (event.type === 'file' && event.payload?.name) {
        const sizeBytes = Number(event.payload.sizeBytes || 0);
        const newFile: PhoneFileItem = {
          id: `f-${Date.now()}`,
          name: event.payload.name,
          folder: 'Downloads',
          kind: event.payload.mime?.startsWith('image/')
            ? 'image'
            : event.payload.mime?.startsWith('video/')
              ? 'video'
              : 'document',
          size: formatBytes(sizeBytes),
          sizeBytes,
          dateLabel: 'Today',
          thumbnail: event.payload.previewDataUrl,
          dataUrl: event.payload.previewDataUrl,
          downloadUrl: event.payload.downloadUrl,
          path: event.payload.savedPath || `/Downloads/SynergiShift/${event.payload.name}`,
        };
        setFiles((prev) => [newFile, ...prev]);
        setTransfers((prev) => [
          {
            id: `t-${Date.now()}`,
            fileName: event.payload.name,
            direction: 'phone-to-pc',
            kind: newFile.kind === 'image' ? 'image' : newFile.kind === 'video' ? 'video' : 'document',
            transferredMb: Math.max(0.1, Number((sizeBytes / (1024 * 1024)).toFixed(1))),
            totalMb: Math.max(0.1, Number((sizeBytes / (1024 * 1024)).toFixed(1))),
            speedMbPs: 118,
            status: 'completed',
            timeLabel: nowHHMM(),
          },
          ...prev,
        ]);
        pushToast(`Received ${event.payload.name} from phone`, 'success');
      } else if (event.type === 'call-state' && event.payload) {
        const st = event.payload.state;
        if (st === 'idle') {
          setCallState(null);
        } else {
          setCallState({
            state: st === 'active' ? 'active' : 'ringing',
            caller: String(event.payload.caller || 'Incoming Call'),
            number: String(event.payload.number || ''),
            deviceName: String(event.payload.deviceName || 'Android Phone'),
            timestamp: Number(event.payload.timestamp || Date.now()),
          });
        }
      } else if (event.type === 'note' && event.payload?.title) {
        const incomingId = String(event.payload.noteId || '').trim();
        const isSilent = Boolean(event.payload.silent);
        setNotes((prev) => {
          const existingIdx = incomingId ? prev.findIndex((n) => n.id === incomingId) : -1;
          if (existingIdx >= 0) {
            const updated = [...prev];
            updated[existingIdx] = {
              ...updated[existingIdx],
              title: event.payload.title,
              body: event.payload.body || '',
              updatedLabel: 'Just now',
              updatedAt: Date.now(),
            };
            return updated;
          }
          const note: SyncedNote = {
            id: incomingId || `n-${Date.now()}`,
            title: event.payload.title,
            body: event.payload.body || '',
            updatedLabel: 'Just now',
            updatedAt: Date.now(),
            attachments: [],
          };
          setActiveNoteId(note.id);
          return [note, ...prev];
        });
        if (!isSilent) {
          pushToast(`Synced note "${event.payload.title}" from phone`, 'success');
        }
      }
    },
    [pushToast, systemInfo.serverPort]
  );

  // Hydrate system info + subscribe to Electron IPC or browser SSE
  useEffect(() => {
    let cancelled = false;
    let es: EventSource | null = null;

    async function hydrate() {
      if (window.synergi?.isElectron) {
        try {
          const info = await window.synergi.getSystemInfo();
          if (!cancelled && info) {
            setSystemInfo(info);
            setLanConnected(true);
            setSettings((prev) => ({
              ...prev,
              downloadFolder: prev.downloadFolder === SEED_SETTINGS.downloadFolder ? info.downloadDir : prev.downloadFolder,
            }));
            window.synergi.setMinimizeToTray(settings.minimizeToTray);
            window.synergi.setLaunchAtLogin(settings.launchOnStartup);
            setSoundsEnabled(settings.soundEffects !== false);
          }
        } catch {
          // keep fallback
        }
        return;
      }

      try {
        const res = await fetch('/api/info', { signal: AbortSignal.timeout(1200) });
        if (res.ok) {
          const info = await res.json();
          if (!cancelled) {
            setSystemInfo((prev) => ({ ...prev, ...info }));
            setLanConnected(true);
            es = new EventSource('/api/events');
            es.onmessage = (evt) => {
              try {
                handlePhoneEvent(JSON.parse(evt.data));
              } catch {
                // ignore malformed chunk
              }
            };
            es.onerror = () => {
              if (!cancelled) setLanConnected(false);
            };
          }
        }
      } catch {
        if (!cancelled) setLanConnected(false);
      }
    }

    hydrate();
    return () => {
      cancelled = true;
      es?.close();
    };
  }, [handlePhoneEvent, settings.minimizeToTray]);

  // Listen to Electron clipboard watcher & live phone companion events
  useEffect(() => {
    if (!window.synergi?.isElectron) return;

    const offClip = window.synergi.onClipboardChange((text) => {
      if (!text || text === lastLocalClipboardRef.current) return;
      if (!settings.autoSyncClipboard) return;
      lastLocalClipboardRef.current = text;
      const isUrl = /^https?:\/\//i.test(text.trim());
      setClipboard((prev) => {
        if (prev[0]?.content === text) return prev;
        return [
          {
            id: `c-${Date.now()}`,
            kind: isUrl ? 'url' : 'text',
            source: 'From PC',
            timeLabel: nowHHMM(),
            content: text,
          },
          ...prev.slice(0, 29),
        ];
      });
      // Automatically push laptop clipboard changes to paired phones
      pushToPhone('clipboard', { content: text });
    });

    const offPhone = window.synergi.onPhoneEvent(handlePhoneEvent);

    return () => {
      offClip?.();
      offPhone?.();
    };
  }, [settings.autoSyncClipboard, handlePhoneEvent, pushToPhone]);

  // Persist core user state
  useEffect(() => {
    try {
      const compactFiles = files.map((f) => ({
        ...f,
        dataUrl: f.dataUrl && f.dataUrl.length < 300000 ? f.dataUrl : undefined,
      }));
      const compactGallery = gallery.slice(0, 30);
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          devices,
          files: compactFiles,
          gallery: compactGallery,
          transfers: transfers.slice(0, 30),
          clipboard: clipboard.slice(0, 30),
          notes,
          notifications: notifications.slice(0, 40),
          settings,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }, [devices, files, gallery, transfers, clipboard, notes, notifications, settings]);

  // Progress active transfers smoothly
  useEffect(() => {
    const hasActive = transfers.some((t) => t.status === 'active');
    if (!hasActive) return;

    const timer = window.setInterval(() => {
      setTransfers((prev) =>
        prev.map((item) => {
          if (item.status !== 'active') return item;
          const delta = Math.max(0.5, item.totalMb * 0.055);
          const next = Math.min(item.totalMb, item.transferredMb + delta);
          if (next >= item.totalMb) {
            if (!completedNoticeRef.current.has(item.id)) {
              completedNoticeRef.current.add(item.id);
              window.setTimeout(() => pushToast(`Transfer complete: ${item.fileName}`, 'success'), 0);
            }
            return {
              ...item,
              transferredMb: item.totalMb,
              status: 'completed',
              timeLabel: nowHHMM(),
            };
          }
          return {
            ...item,
            transferredMb: Number(next.toFixed(1)),
            speedMbPs: Math.round(92 + Math.random() * 34),
          };
        })
      );
    }, 850);

    return () => window.clearInterval(timer);
  }, [transfers, pushToast]);

  // Tick hotspot data usage gently when connected
  useEffect(() => {
    if (!hotspot.connected) return;
    const timer = window.setInterval(() => {
      setHotspot((prev) => ({
        ...prev,
        dataUsedGb: Number((prev.dataUsedGb + 0.01).toFixed(2)),
      }));
    }, 5000);
    return () => window.clearInterval(timer);
  }, [hotspot.connected]);

  const activeDevice = useMemo(() => devices.find((d) => d.status === 'active') ?? null, [devices]);
  const activeTransfersCount = useMemo(
    () => transfers.filter((t) => t.status === 'active').length,
    [transfers]
  );
  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.dismissed && settings.notifFilters[n.app] !== false).length,
    [notifications, settings.notifFilters]
  );

  const navigate = useCallback((next: ScreenRoute) => {
    setRoute(next);
  }, []);

  const connectDevice = useCallback(
    (id: string) => {
      setDevices((prev) =>
        prev.map((d) =>
          d.id === id
            ? { ...d, status: 'active', lastSeen: 'Connected now' }
            : d.status === 'active'
              ? { ...d, status: 'ready', lastSeen: 'Ready on Wi-Fi' }
              : d
        )
      );
      const found = devices.find((d) => d.id === id);
      pushToast(`Connected to ${found?.name ?? 'device'}`, 'success');
    },
    [devices, pushToast]
  );

  const unpairDevice = useCallback(
    (id: string) => {
      const target = devices.find((d) => d.id === id);
      const idOrName = target?.name || id;
      if (window.synergi?.forgetDevice) {
        window.synergi.forgetDevice(idOrName).catch(() => {});
      } else {
        fetch('/api/forget-device', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id: idOrName, name: target?.name }),
        }).catch(() => {});
      }
      setDevices((prev) => prev.filter((d) => d.id !== id));
      pushToast(`Forgot ${target?.name ?? 'device'} — scan QR code to pair again.`, 'info');
    },
    [devices, pushToast]
  );

  const refreshPin = useCallback(async () => {
    if (window.synergi?.isElectron) {
      const res = await window.synergi.refreshPin();
      setSystemInfo((prev) => ({ ...prev, pin: res.pin, companionUrl: res.companionUrl }));
      pushToast(`New pairing PIN: ${res.pin}`, 'success');
      return;
    }
    try {
      const res = await fetch('/api/refresh-pin', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setSystemInfo((prev) => ({ ...prev, pin: data.pin, companionUrl: data.companionUrl }));
        pushToast(`New pairing PIN: ${data.pin}`, 'success');
        return;
      }
    } catch {
      // offline fallback
    }
    const newPin = generatePin();
    setSystemInfo((prev) => ({
      ...prev,
      pin: newPin,
      companionUrl: `http://${prev.localIp}:${prev.serverPort}/?pin=${newPin.replace('-', '')}`,
    }));
    pushToast(`QR code & PIN refreshed (${newPin})`, 'success');
  }, [pushToast]);

  const openCompanionPreview = useCallback(() => {
    if (window.synergi?.isElectron) {
      window.synergi.openExternal(systemInfo.companionUrl);
      return;
    }
    window.open(systemInfo.companionUrl, '_blank', 'noopener,noreferrer');
  }, [systemInfo.companionUrl]);

  const copyTextToClipboard = useCallback(
    async (text: string, label = 'Copied to clipboard') => {
      lastLocalClipboardRef.current = text;
      try {
        if (window.synergi?.isElectron) {
          await window.synergi.writeClipboardText(text);
        } else if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
        }
        await pushToPhone('clipboard', { content: text });
        pushToast(label, 'success');
      } catch {
        pushToast(label, 'info');
      }
    },
    [pushToast, pushToPhone]
  );

  const copyPin = useCallback(async () => {
    await copyTextToClipboard(systemInfo.pin, `PIN ${systemInfo.pin} copied`);
  }, [copyTextToClipboard, systemInfo.pin]);

  const copyImageToClipboard = useCallback(
    async (src: string, label = 'Image copied to clipboard') => {
      try {
        if (window.synergi?.isElectron) {
          const res = await fetch(src);
          const blob = await res.blob();
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.readAsDataURL(blob);
          });
          await window.synergi.writeClipboardImageDataUrl(dataUrl);
          pushToast(label, 'success');
          return;
        }
        if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
          const res = await fetch(src);
          const blob = await res.blob();
          const pngBlob =
            blob.type === 'image/png'
              ? blob
              : await new Promise<Blob>((resolve, reject) => {
                  const img = new Image();
                  img.crossOrigin = 'anonymous';
                  img.onload = () => {
                    const canvas = document.createElement('canvas');
                    canvas.width = img.naturalWidth;
                    canvas.height = img.naturalHeight;
                    canvas.getContext('2d')?.drawImage(img, 0, 0);
                    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/png');
                  };
                  img.onerror = reject;
                  img.src = src;
                });
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
          pushToast(label, 'success');
          return;
        }
      } catch {
        // fallback below
      }
      pushToast('Added image reference to Super Clipboard', 'info');
      setClipboard((prev) => [
        {
          id: `c-${Date.now()}`,
          kind: 'image',
          source: 'From PC',
          timeLabel: nowHHMM(),
          content: label,
          imageSrc: src,
        },
        ...prev,
      ]);
    },
    [pushToast, systemInfo.serverPort]
  );

  const uploadFilesFromPc = useCallback(
    (fileList: FileList | File[]) => {
      const list = Array.from(fileList);
      if (list.length === 0) return;

      if (!activeDevice) {
        pushToast('Connect your phone first before sending files.', 'error');
        return;
      }

      list.forEach((file) => {
        const isImage = file.type.startsWith('image/');
        const isVideo = file.type.startsWith('video/');
        const isApk = file.name.toLowerCase().endsWith('.apk');
        const isArchive = /\.(zip|rar|7z|tar|gz)$/i.test(file.name);
        const totalMb = Math.max(0.1, Number((file.size / (1024 * 1024)).toFixed(1)));
        const kind: TransferItem['kind'] = isImage ? 'image' : isVideo ? 'video' : isApk ? 'apk' : isArchive ? 'archive' : 'document';
        const transferId = `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

        const sendViaZeroCopyOrBase64 = async () => {
          // Preferred path on Electron: ZERO-COPY direct disk path streaming (supports 3GB / 20GB+ movies!)
          const nativePath =
            window.synergi?.isElectron && typeof window.synergi.getPathForFile === 'function'
              ? window.synergi.getPathForFile(file)
              : '';

          setTransfers((prev) => [
            {
              id: transferId,
              fileName: file.name,
              direction: 'pc-to-phone',
              kind,
              transferredMb: 0,
              totalMb,
              speedMbPs: 0,
              status: 'active',
              timeLabel: 'Now',
            },
            ...prev.filter((t) => !(t.fileName === file.name && (t.status === 'active' || t.status === 'paused'))),
          ]);

          setLiveTransfer({
            direction: 'sending',
            fileName: file.name,
            transferredBytes: 0,
            totalBytes: file.size,
            pct: 0,
            speedMbPs: 0,
            status: 'active',
            deviceName: activeDevice.name,
            updatedAt: Date.now(),
          });

          try {
            let res: { ok: boolean; downloadUrl?: string; delivered?: number; error?: string } = { ok: false };

            if (nativePath && window.synergi?.shareFilePathToPhone) {
              res = await window.synergi.shareFilePathToPhone(
                nativePath,
                file.name,
                file.type || 'application/octet-stream'
              );
            } else if (file.size < 35 * 1024 * 1024) {
              const dataUrl = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result));
                reader.onerror = () => reject(new Error('Could not read file'));
                reader.readAsDataURL(file);
              });
              if (window.synergi?.shareFileToPhone) {
                res = await window.synergi.shareFileToPhone(file.name, file.type || 'application/octet-stream', dataUrl);
              } else {
                const r = await fetch('/api/desktop-file', {
                  method: 'POST',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({
                    name: file.name,
                    mime: file.type || 'application/octet-stream',
                    dataUrl,
                  }),
                });
                res = await r.json();
              }
            } else {
              throw new Error('Large files (>35 MB) require the desktop app so they can stream directly from disk.');
            }

            if (!res.ok || !res.downloadUrl) {
              throw new Error(res.error || 'Failed to prepare file for streaming');
            }
            if (!res.delivered || res.delivered <= 0) {
              throw new Error(`Could not reach ${activeDevice.name}. Keep SYNERGi Shift connected on your phone.`);
            }

            const item: PhoneFileItem = {
              id: `f-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: file.name,
              folder: activeFolder,
              kind,
              size: formatBytes(file.size),
              sizeBytes: file.size,
              dateLabel: 'Today',
              downloadUrl: res.downloadUrl,
              path: `/Internal Storage/${activeFolder}/${file.name}`,
            };
            setFiles((prev) => [item, ...prev]);

            pushToast(`Streaming ${file.name} (${formatBytes(file.size)}) to ${activeDevice.name}...`, 'info');
          } catch (err: any) {
            const msg = err?.message || `Failed to send ${file.name}`;
            setTransfers((prev) =>
              prev.map((t) => (t.id === transferId ? { ...t, status: 'cancelled', timeLabel: nowHHMM() } : t))
            );
            setLiveTransfer({
              direction: 'sending',
              fileName: file.name,
              transferredBytes: 0,
              totalBytes: file.size,
              pct: 0,
              speedMbPs: 0,
              status: 'error',
              deviceName: activeDevice.name,
              updatedAt: Date.now(),
            });
            window.setTimeout(() => {
              setLiveTransfer((cur) => (cur && cur.status === 'error' ? null : cur));
            }, 3500);
            pushToast(msg, 'error');
          }
        };

        void sendViaZeroCopyOrBase64();
      });
    },
    [activeFolder, activeDevice, pushToast]
  );

  const downloadFileToPc = useCallback(
    (item: PhoneFileItem) => {
      if (item.kind === 'folder') {
        pushToast(`Opened folder "${item.name}" (${item.itemCount ?? 0} items)`, 'info');
        return;
      }

      const url = item.downloadUrl || item.dataUrl || item.thumbnail;
      if (url) {
        const a = document.createElement('a');
        a.href = url;
        a.download = item.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else {
        // Real downloadable metadata placeholder for seeded non-binary items
        const blob = new Blob(
          [`SYNERGi Shift file reference\nName: ${item.name}\nPath: ${item.path}\nSize: ${item.size}\n`],
          { type: 'text/plain;charset=utf-8' }
        );
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = item.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
      }

      const totalMb = Math.max(0.4, Number((item.sizeBytes / (1024 * 1024)).toFixed(1)));
      const transferKind = item.kind;
      setTransfers((prev) => [
        {
          id: `t-${Date.now()}`,
          fileName: item.name,
          direction: 'phone-to-pc',
          kind: transferKind,
          transferredMb: totalMb,
          totalMb,
          speedMbPs: 121,
          status: 'completed',
          timeLabel: nowHHMM(),
        },
        ...prev,
      ]);
      pushToast(`Downloaded ${item.name}`, 'success');
    },
    [pushToast, systemInfo.serverPort]
  );

  const createFolder = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      setFiles((prev) => [
        {
          id: `folder-${Date.now()}`,
          name: clean,
          folder: activeFolder,
          kind: 'folder',
          size: '0 items',
          sizeBytes: 0,
          dateLabel: 'Today',
          itemCount: 0,
          path: `/Internal Storage/${activeFolder}/${clean}`,
        },
        ...prev,
      ]);
      pushToast(`Created folder "${clean}" in ${activeFolder}`, 'success');
    },
    [activeFolder, pushToast]
  );

  const deleteFileItem = useCallback(
    (id: string) => {
      const target = files.find((f) => f.id === id);
      setFiles((prev) => prev.filter((f) => f.id !== id));
      pushToast(`Removed ${target?.name ?? 'item'}`, 'info');
    },
    [files, pushToast]
  );

  const openPhotoPreview = useCallback((id: string) => {
    setSelectedPhotoId(id);
    setRoute('photo-preview');
  }, []);

  const addGallerySnapshot = useCallback(
    (name: string, dataUrl: string) => {
      const item: GalleryItem = {
        id: `g-${Date.now()}`,
        name,
        src: dataUrl,
        group: 'Today',
        kind: 'photo',
        capturedAt: `Today, ${nowHHMM()}`,
        dimensions: '1920 × 1080',
        size: '1.8 MB',
        camera: `${activeDevice?.name ?? 'Phone'} • Continuity Capture`,
        exposure: 'Auto • 60 FPS Snapshot',
        phonePath: `/Pictures/SynergiShift/${name}`,
      };
      setGallery((prev) => [item, ...prev]);
      pushToast(`Saved ${name} to Gallery`, 'success');
    },
    [activeDevice, pushToast]
  );

  const downloadGalleryItem = useCallback(
    (item: GalleryItem) => {
      const a = document.createElement('a');
      a.href = item.src;
      a.download = item.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTransfers((prev) => [
        {
          id: `t-${Date.now()}`,
          fileName: item.name,
          direction: 'phone-to-pc',
          kind: item.kind === 'video' ? 'video' : 'image',
          transferredMb: 4.8,
          totalMb: 4.8,
          speedMbPs: 124,
          status: 'completed',
          timeLabel: nowHHMM(),
        },
        ...prev,
      ]);
      pushToast(`Downloaded ${item.name}`, 'success');
    },
    [pushToast, systemInfo.serverPort]
  );

  const deleteGalleryItem = useCallback(
    (id: string) => {
      const idx = gallery.findIndex((g) => g.id === id);
      const target = gallery[idx];
      const next = gallery.filter((g) => g.id !== id);
      setGallery(next);
      if (selectedPhotoId === id) {
        setSelectedPhotoId(next[Math.max(0, idx - 1)]?.id ?? '');
        if (next.length === 0) setRoute('gallery');
      }
      pushToast(`Removed ${target?.name ?? 'photo'} from Gallery`, 'info');
    },
    [gallery, selectedPhotoId, pushToast]
  );

  const controlTransfer = useCallback(
    async (fileName: string, action: 'pause' | 'resume' | 'cancel', pct = 0) => {
      const port = systemInfo.serverPort || 47820;
      try {
        await fetch(`http://127.0.0.1:${port}/api/transfer/control`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ fileName, action, pct }),
        });
        if (action === 'cancel') {
          setLiveTransfer((cur) => (cur && cur.fileName === fileName ? null : cur));
          setTransfers((prev) =>
            prev.map((t) =>
              t.fileName === fileName && (t.status === 'active' || t.status === 'paused')
                ? { ...t, status: 'cancelled', speedMbPs: 0, timeLabel: nowHHMM() }
                : t
            )
          );
          pushToast(`Cancelled ${fileName}`, 'info');
        } else if (action === 'pause') {
          setLiveTransfer((cur) => (cur && cur.fileName === fileName ? { ...cur, status: 'paused', speedMbPs: 0 } : cur));
          setTransfers((prev) =>
            prev.map((t) =>
              t.fileName === fileName && t.status === 'active'
                ? { ...t, status: 'paused', speedMbPs: 0, timeLabel: 'Paused' }
                : t
            )
          );
          pushToast(`Paused ${fileName}`, 'info');
        } else {
          setLiveTransfer((cur) => (cur && cur.fileName === fileName ? { ...cur, status: 'active' } : cur));
          setTransfers((prev) =>
            prev.map((t) =>
              t.fileName === fileName && t.status === 'paused'
                ? { ...t, status: 'active', timeLabel: 'Now' }
                : t
            )
          );
          pushToast(`Resuming ${fileName}...`, 'info');
        }
      } catch {
        pushToast(`Could not ${action} transfer`, 'error');
      }
    },
    [systemInfo.serverPort, pushToast]
  );

  const cancelTransfer = useCallback(
    (id: string) => {
      const found = transfers.find((t) => t.id === id);
      if (found) {
        void controlTransfer(found.fileName, 'cancel', 0);
      } else {
        setTransfers((prev) => prev.map((t) => (t.id === id ? { ...t, status: 'cancelled', timeLabel: nowHHMM() } : t)));
      }
    },
    [transfers, controlTransfer]
  );

  const clearCompletedTransfers = useCallback(() => {
    setTransfers((prev) => prev.filter((t) => t.status === 'active' || t.status === 'paused'));
    pushToast('Cleared completed transfers', 'info');
  }, [pushToast]);

  const openDownloadFolder = useCallback(async () => {
    if (window.synergi?.isElectron) {
      await window.synergi.openDownloadFolder(settings.downloadFolder);
      return;
    }
    pushToast(`Download folder: ${settings.downloadFolder} (opens natively in Desktop app)`, 'info');
  }, [settings.downloadFolder, pushToast]);

  const addClipboardItem = useCallback(
    (content: string, source: 'From PC' | 'From Phone' = 'From PC', kind?: 'text' | 'url') => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const detectedKind = kind ?? (/^https?:\/\//i.test(trimmed) ? 'url' : 'text');
      setClipboard((prev) => [
        {
          id: `c-${Date.now()}`,
          kind: detectedKind,
          source,
          timeLabel: nowHHMM(),
          content: trimmed,
        },
        ...prev,
      ]);
      if (source === 'From PC') {
        pushToPhone('clipboard', { content: trimmed });
      }
      pushToast('Synced to Super Clipboard', 'success');
    },
    [pushToast, pushToPhone]
  );

  const captureSystemClipboard = useCallback(async () => {
    try {
      let text = '';
      if (window.synergi?.isElectron) {
        text = await window.synergi.readClipboardText();
      } else if (navigator.clipboard?.readText) {
        text = await navigator.clipboard.readText();
      }
      if (!text.trim()) {
        pushToast('System clipboard is empty or blocked', 'info');
        return;
      }
      addClipboardItem(text, 'From PC');
    } catch {
      pushToast('Grant clipboard permission or paste manually below', 'info');
    }
  }, [addClipboardItem, pushToast]);

  const togglePinClipboardItem = useCallback((id: string) => {
    setClipboard((prev) => prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)));
  }, []);

  const clearClipboardHistory = useCallback(() => {
    setClipboard((prev) => prev.filter((c) => c.pinned));
    pushToast('Cleared unpinned clipboard items', 'info');
  }, [pushToast]);

  const deleteClipboardItem = useCallback((id: string) => {
    setClipboard((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const createNote = useCallback(() => {
    const newNote: SyncedNote = {
      id: `n-${Date.now()}`,
      title: 'Untitled Synced Note',
      body: '',
      updatedLabel: 'Now',
      updatedAt: Date.now(),
      attachments: [],
    };
    setNotes((prev) => [newNote, ...prev]);
    setActiveNoteId(newNote.id);
    pushToast('Created new synced note', 'success');
  }, [pushToast]);

  const updateNote = useCallback(
    (id: string, patch: Partial<Pick<SyncedNote, 'title' | 'body'>>) => {
      let latestTitle = '';
      let latestBody = '';
      setNotes((prev) =>
        prev.map((n) => {
          if (n.id !== id) return n;
          const next = { ...n, ...patch, updatedLabel: 'Just now', updatedAt: Date.now() };
          latestTitle = next.title;
          latestBody = next.body;
          return next;
        })
      );
      if (noteSyncTimerRef.current) window.clearTimeout(noteSyncTimerRef.current);
      noteSyncTimerRef.current = window.setTimeout(() => {
        if (!latestTitle.trim() && !latestBody.trim()) return;
        const port = systemInfo.serverPort || 47820;
        void fetch(`http://127.0.0.1:${port}/api/push`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            type: 'note',
            payload: { noteId: id, title: latestTitle || 'Untitled Note', body: latestBody, silent: true },
          }),
        }).catch(() => {});
      }, 500);
    },
    [systemInfo.serverPort]
  );

  const sendCallAction = useCallback(
    async (action: 'answer' | 'hangup') => {
      const port = systemInfo.serverPort || 47820;
      try {
        await fetch(`http://127.0.0.1:${port}/api/call-action`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action }),
        });
        if (action === 'hangup') setCallState(null);
        else {
          setCallState((prev) => (prev ? { ...prev, state: 'active' } : null));
        }
      } catch {
        pushToast('Could not reach phone for call control.', 'error');
      }
    },
    [systemInfo.serverPort, pushToast]
  );

  const syncWebcamConfig = useCallback(
    async (patch: {
      camera?: 'front' | 'back';
      orientation?: 'auto' | 'portrait' | 'landscape';
      resolution?: 480 | 720 | 1080;
      fps?: 30 | 60;
      bitrate?: 'low' | 'medium' | 'high';
      mirror?: boolean;
    }) => {
      const nextCamera = patch.camera ?? (settings.webcamLens === 'front' ? 'front' : 'back');
      const nextOrientation = patch.orientation ?? settings.webcamOrientation ?? 'landscape';
      const nextResolution = patch.resolution ?? settings.webcamResolution ?? 720;
      const nextFps = patch.fps ?? settings.webcamFps ?? 30;
      const nextBitrate = patch.bitrate ?? settings.webcamBitrate ?? 'medium';
      const nextMirror = patch.mirror ?? settings.webcamMirror ?? false;

      setSettings((prev) => ({
        ...prev,
        webcamLens: nextCamera === 'front' ? 'front' : '50mp',
        webcamOrientation: nextOrientation,
        webcamResolution: nextResolution,
        webcamFps: nextFps,
        webcamBitrate: nextBitrate,
        webcamMirror: nextMirror,
      }));

      const port = systemInfo.serverPort || 47820;
      try {
        await fetch(`http://127.0.0.1:${port}/api/webcam/config`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            camera: nextCamera,
            orientation: nextOrientation,
            resolution: nextResolution,
            fps: nextFps,
            bitrate: nextBitrate,
            mirror: nextMirror,
          }),
        });
      } catch {
        // silent fallback if offline
      }
    },
    [settings, systemInfo.serverPort]
  );

  const deleteNote = useCallback(
    (id: string) => {
      const remaining = notes.filter((n) => n.id !== id);
      setNotes(remaining);
      if (activeNoteId === id) {
        setActiveNoteId(remaining[0]?.id ?? '');
      }
      pushToast('Deleted note', 'info');
    },
    [notes, activeNoteId, pushToast]
  );

  const insertPhotoIntoNote = useCallback(
    (photo: { name: string; src: string; meta: string }, noteId?: string) => {
      const targetId = noteId || activeNoteId || notes[0]?.id;
      if (!targetId) {
        const created: SyncedNote = {
          id: `n-${Date.now()}`,
          title: 'Quick Photo Note',
          body: '',
          updatedLabel: 'Now',
          updatedAt: Date.now(),
          attachments: [{ id: `att-${Date.now()}`, ...photo }],
        };
        setNotes([created]);
        setActiveNoteId(created.id);
      } else {
        setNotes((prev) =>
          prev.map((n) =>
            n.id === targetId
              ? {
                  ...n,
                  updatedLabel: 'Just now',
                  updatedAt: Date.now(),
                  attachments: [{ id: `att-${Date.now()}`, ...photo }, ...n.attachments],
                }
              : n
          )
        );
      }
      pushToast(`Inserted ${photo.name} into synced note`, 'success');
    },
    [activeNoteId, notes, pushToast]
  );

  const removeNoteAttachment = useCallback((noteId: string, attachmentId: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? {
              ...n,
              updatedLabel: 'Just now',
              updatedAt: Date.now(),
              attachments: n.attachments.filter((a) => a.id !== attachmentId),
            }
          : n
      )
    );
  }, []);

  const sendNoteToPhone = useCallback(
    async (note: SyncedNote) => {
      await copyTextToClipboard(`${note.title}\n\n${note.body}`, 'Note copied & pushed to phone');
      await pushToPhone('note', { noteId: note.id, title: note.title, body: note.body, silent: false });
    },
    [copyTextToClipboard, pushToPhone]
  );

  const exportNoteMarkdown = useCallback(
    (note: SyncedNote) => {
      const md = `# ${note.title}\n\n${note.body}\n${
        note.attachments.length
          ? `\n## Attachments\n${note.attachments.map((a) => `- ${a.name} (${a.meta})`).join('\n')}\n`
          : ''
      }`;
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${note.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'note'}.md`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      pushToast('Exported note as Markdown', 'success');
    },
    [pushToast, systemInfo.serverPort]
  );

  const replyToNotification = useCallback(
    (id: string, text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const target = notifications.find((n) => n.id === id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, repliedText: clean } : n)));
      pushToPhone('reply', {
        text: clean,
        notificationId: id,
        notifKey: target?.notifKey || '',
      });
      pushToast(
        target?.notifKey
          ? `Sent reply to ${target.app} on phone!`
          : 'Reply forwarded to phone notification.',
        'success'
      );
    },
    [notifications, pushToast, pushToPhone]
  );

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, dismissed: true } : n)));
  }, []);

  const clearAllNotifications = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, dismissed: true })));
    pushToast('Cleared all notifications', 'info');
  }, [pushToast]);

  const restoreAllNotifications = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, dismissed: false })));
    pushToast('Restored notifications', 'info');
  }, [pushToast]);

  const dismissUpdateBanner = useCallback(() => setAvailableUpdate(null), []);

  const checkForUpdates = useCallback(
    async (manual = false) => {
      setCheckingUpdate(true);
      try {
        const res = await fetch('https://api.github.com/repos/Adithya11223/synergi-shift/releases/latest', {
          headers: { Accept: 'application/vnd.github+json' },
          signal: AbortSignal.timeout(6000),
        });
        if (!res.ok) {
          if (manual) pushToast('Could not check updates right now', 'info');
          return;
        }
        const data = await res.json();
        const latestTag = String(data.tag_name || '').trim();
        const latestVer = latestTag.replace(/^v/i, '');
        if (latestVer && compareSemver(latestVer, systemInfo.version) > 0) {
          const isWin = `${systemInfo.platform} ${navigator.userAgent}`.toLowerCase().includes('win');
          const assets: Array<{ name: string; browser_download_url: string }> = data.assets || [];
          const match = assets.find((a) =>
            isWin ? a.name.toLowerCase().endsWith('-nsis.exe') : a.name.toLowerCase().endsWith('.dmg')
          );
          setAvailableUpdate({
            version: latestVer,
            tag: latestTag,
            releaseUrl: data.html_url || 'https://github.com/Adithya11223/synergi-shift/releases/latest',
            downloadUrl: match?.browser_download_url || data.html_url || 'https://github.com/Adithya11223/synergi-shift/releases/latest',
            notes: String(data.body || '').slice(0, 200),
          });
          if (manual) pushToast(`Update available: v${latestVer}`, 'success');
        } else {
          setAvailableUpdate(null);
          if (manual) pushToast(`You are on the latest version (v${systemInfo.version})`, 'success');
        }
      } catch {
        if (manual) pushToast('Offline — unable to reach GitHub Releases', 'info');
      } finally {
        setCheckingUpdate(false);
      }
    },
    [pushToast, systemInfo.platform, systemInfo.version]
  );

  // Silent OTA update check on launch
  useEffect(() => {
    const t = window.setTimeout(() => {
      void checkForUpdates(false);
    }, 3500);
    return () => window.clearTimeout(t);
  }, [checkForUpdates]);

  const runPingTest = useCallback(async () => {
    setDiagnostics((prev) => ({ ...prev, testing: true }));
    const samples: number[] = [];
    let okCount = 0;
    const pingUrl = window.synergi?.isElectron
      ? `http://127.0.0.1:${systemInfo.serverPort}/api/ping`
      : '/api/ping';
    for (let i = 0; i < 4; i++) {
      const start = performance.now();
      try {
        const res = await fetch(pingUrl, { signal: AbortSignal.timeout(1000) });
        if (res.ok) {
          okCount += 1;
          samples.push(Number(Math.max(0.3, performance.now() - start).toFixed(1)));
        }
      } catch {
        // unreachable
      }
      await new Promise((r) => setTimeout(r, 140));
    }
    const lossPct = Math.round(((4 - okCount) / 4) * 100);
    const avg = samples.length ? Number((samples.reduce((a, b) => a + b, 0) / samples.length).toFixed(1)) : 0;
    setLanConnected(okCount > 0);
    setDiagnostics((prev) => ({
      ...prev,
      latencyMs: avg,
      packetLossPct: lossPct,
      historyMs: samples.length ? [...prev.historyMs.slice(-8), ...samples].slice(-12) : prev.historyMs,
      lastTestedAt: nowHHMM(),
      testing: false,
    }));
    if (okCount === 0) {
      pushToast('LAN Companion Server is not reachable', 'error');
    } else {
      pushToast(`LAN ping complete — ${avg} ms avg, ${lossPct}% loss`, 'success');
    }
  }, [pushToast, systemInfo.serverPort]);

  const toggleHotspot = useCallback(() => {
    setHotspot((prev) => {
      const next = !prev.connected;
      pushToast(
        next ? `Connected laptop to ${activeDevice?.name ?? 'phone'} 5G Hotspot` : 'Disconnected from 5G Hotspot',
        next ? 'success' : 'info'
      );
      return {
        ...prev,
        connected: next,
        connectedSince: next ? Date.now() : null,
      };
    });
  }, [activeDevice, pushToast]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (typeof patch.pinMirrorOnTop === 'boolean' && window.synergi?.isElectron) {
        window.synergi.setAlwaysOnTop(patch.pinMirrorOnTop);
      }
      if (typeof patch.launchOnStartup === 'boolean' && window.synergi?.isElectron) {
        window.synergi.setLaunchAtLogin(patch.launchOnStartup);
      }
      if (typeof patch.minimizeToTray === 'boolean' && window.synergi?.isElectron) {
        window.synergi.setMinimizeToTray(patch.minimizeToTray);
      }
      if (typeof patch.downloadFolder === 'string' && window.synergi?.isElectron) {
        window.synergi.setDownloadFolder(patch.downloadFolder);
      }
      if (typeof patch.soundEffects === 'boolean') {
        setSoundsEnabled(patch.soundEffects);
      }
      return next;
    });
  }, []);

  const toggleNotifFilter = useCallback((app: NotificationApp) => {
    setSettings((prev) => ({
      ...prev,
      notifFilters: {
        ...prev.notifFilters,
        [app]: !prev.notifFilters[app],
      },
    }));
  }, []);

  const chooseDownloadFolder = useCallback(async () => {
    if (window.synergi?.isElectron) {
      const picked = await window.synergi.selectDownloadFolder();
      if (picked) {
        updateSettings({ downloadFolder: picked });
        pushToast('Download folder updated', 'success');
      }
    }
  }, [updateSettings, pushToast]);

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setDevices(SEED_DEVICES);
    setFiles(SEED_FILES);
    setGallery(SEED_GALLERY);
    setSelectedPhotoId('');
    setTransfers(SEED_TRANSFERS);
    setClipboard(SEED_CLIPBOARD);
    setNotes(SEED_NOTES);
    setActiveNoteId('');
    setNotifications(SEED_NOTIFICATIONS);
    setSettings(SEED_SETTINGS);
    setDiagnostics(SEED_DIAGNOSTICS);
    setHotspot(SEED_HOTSPOT);
    pushToast('Cleared all local app data', 'info');
  }, [pushToast]);

  const value: SynergiContextValue = {
    route,
    navigate,
    systemInfo,
    lanConnected,
    devices,
    activeDevice,
    connectDevice,
    unpairDevice,
    refreshPin,
    copyPin,
    openCompanionPreview,
    files,
    activeFolder,
    setActiveFolder,
    uploadFilesFromPc,
    downloadFileToPc,
    createFolder,
    deleteFileItem,
    gallery,
    selectedPhotoId,
    openPhotoPreview,
    addGallerySnapshot,
    downloadGalleryItem,
    deleteGalleryItem,
    copyImageToClipboard,
    transfers,
    activeTransfersCount,
    cancelTransfer,
    clearCompletedTransfers,
    openDownloadFolder,
    clipboard,
    copyTextToClipboard,
    addClipboardItem,
    captureSystemClipboard,
    togglePinClipboardItem,
    clearClipboardHistory,
    deleteClipboardItem,
    notes,
    activeNoteId,
    setActiveNoteId,
    createNote,
    updateNote,
    deleteNote,
    insertPhotoIntoNote,
    removeNoteAttachment,
    exportNoteMarkdown,
    sendNoteToPhone,
    notifications,
    unreadNotificationsCount,
    replyToNotification,
    dismissNotification,
    clearAllNotifications,
    restoreAllNotifications,
    diagnostics,
    runPingTest,
    hotspot,
    toggleHotspot,
    settings,
    updateSettings,
    toggleNotifFilter,
    chooseDownloadFolder,
    resetDemoData,
    toasts,
    pushToast,
    dismissToast,
    mirrorRotated,
    setMirrorRotated,
    mirrorAudioMuted,
    setMirrorAudioMuted,
    activeCastApp,
    setActiveCastApp,
    liveStreams,
    liveTransfer,
    controlTransfer,
    mediaPopup,
    dismissMediaPopup,
    callState,
    otpItem,
    dismissOtp: () => setOtpItem(null),
    sendCallAction,
    syncWebcamConfig,
    mirrorStatus,
    availableUpdate,
    checkingUpdate,
    checkForUpdates,
    dismissUpdateBanner,
  };

  return <SynergiContext.Provider value={value}>{children}</SynergiContext.Provider>;
};

export function useSynergi(): SynergiContextValue {
  const ctx = useContext(SynergiContext);
  if (!ctx) throw new Error('useSynergi must be used within SynergiProvider');
  return ctx;
}
