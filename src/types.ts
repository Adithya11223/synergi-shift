export type ScreenRoute =
  | 'connect'
  | 'files'
  | 'transfers'
  | 'gallery'
  | 'photo-preview'
  | 'mirror'
  | 'webcam'
  | 'hotspot'
  | 'clipboard'
  | 'notes'
  | 'notifications'
  | 'diagnostics'
  | 'settings'
  | 'versions';

export type PhoneFolder =
  | 'Downloads'
  | 'DCIM'
  | 'Documents'
  | 'WhatsApp Media'
  | 'Screenshots'
  | 'APKs';

export interface PairedDevice {
  id: string;
  name: string;
  model: string;
  status: 'active' | 'ready' | 'offline';
  ip: string;
  link: string;
  speedMbps: number;
  battery: number | null;
  charging?: boolean;
  signalBars?: number | null;
  networkType?: string;
  manufacturer?: string;
  lastSeen: string;
  storageUsedGb: number;
  storageTotalGb: number;
}

export interface PhoneFileItem {
  id: string;
  name: string;
  folder: PhoneFolder;
  kind: 'image' | 'video' | 'folder' | 'document' | 'apk' | 'archive';
  size: string;
  sizeBytes: number;
  dateLabel: string;
  thumbnail?: string;
  itemCount?: number;
  path: string;
  dataUrl?: string;
  downloadUrl?: string;
}

export interface GalleryItem {
  id: string;
  name: string;
  src: string;
  group: 'Today' | 'Yesterday' | 'This Week';
  kind: 'photo' | 'video';
  duration?: string;
  capturedAt: string;
  dimensions: string;
  size: string;
  camera: string;
  exposure: string;
  phonePath: string;
}

export interface TransferItem {
  id: string;
  fileName: string;
  direction: 'phone-to-pc' | 'pc-to-phone';
  kind: 'video' | 'archive' | 'image' | 'document' | 'apk';
  transferredMb: number;
  totalMb: number;
  speedMbPs: number;
  status: 'active' | 'paused' | 'completed' | 'cancelled';
  timeLabel: string;
}

export interface ClipboardItem {
  id: string;
  kind: 'text' | 'url' | 'image';
  source: 'From Phone' | 'From PC';
  timeLabel: string;
  content: string;
  imageSrc?: string;
  pinned?: boolean;
}

export interface SyncedNote {
  id: string;
  title: string;
  body: string;
  updatedLabel: string;
  updatedAt: number;
  attachments: Array<{
    id: string;
    name: string;
    src: string;
    meta: string;
  }>;
}

export type NotificationApp = 'WhatsApp' | 'Messages (SMS)' | 'Gmail' | 'Calendar' | 'Slack';

export interface PhoneNotification {
  id: string;
  app: NotificationApp;
  title: string;
  body: string;
  timeLabel: string;
  canReply?: boolean;
  notifKey?: string;
  repliedText?: string;
  dismissed?: boolean;
  accent?: 'primary' | 'secondary';
}

export interface AppSettings {
  autoSyncClipboard: boolean;
  liveNotifications: boolean;
  highRefreshMirror: boolean;
  launchOnStartup: boolean;
  minimizeToTray: boolean;
  soundEffects?: boolean;
  quietHoursEnabled?: boolean;
  quietHoursStart?: string;
  quietHoursEnd?: string;
  themeMode?: 'light' | 'dark' | 'system';
  downloadFolder: string;
  mirrorAudioOutput: 'laptop' | 'phone' | 'both';
  pinMirrorOnTop: boolean;
  webcamLens: '50mp' | 'wide' | 'front';
  webcamOrientation?: 'auto' | 'portrait' | 'landscape';
  webcamResolution?: 480 | 720 | 1080;
  webcamFps?: 30 | 60;
  webcamBitrate?: 'low' | 'medium' | 'high';
  webcamMirror?: boolean;
  webcamMic: 'phone' | 'laptop';
  webcamAutoFrame: boolean;
  webcamBlur: boolean;
  webcamNoiseCancel: boolean;
  notifFilters: Record<NotificationApp, boolean>;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'error';
}

export interface DiagnosticsState {
  linkSpeedMbps: number;
  latencyMs: number;
  packetLossPct: number;
  channel: string;
  codec: string;
  historyMs: number[];
  lastTestedAt: string;
  testing: boolean;
}

export interface HotspotState {
  connected: boolean;
  dataUsedGb: number;
  bars: number;
  networkType: string;
  connectedSince: number | null;
}

export interface CastAppItem {
  id: string;
  name: string;
  subtitle: string;
  icon: 'chat' | 'music' | 'camera' | 'browser' | 'notes' | 'files';
  color: 'secondary' | 'primary';
}
