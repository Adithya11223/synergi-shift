import type {
  AppSettings,
  CastAppItem,
  ClipboardItem,
  DiagnosticsState,
  GalleryItem,
  HotspotState,
  PairedDevice,
  PhoneFileItem,
  PhoneNotification,
  SyncedNote,
  TransferItem,
} from '../types';

// No hardcoded/fake devices, files, photos, notifications, clipboard items, or notes.
// Every list starts genuinely empty and populates ONLY from real connections & user actions.
export const SEED_DEVICES: PairedDevice[] = [];
export const SEED_FILES: PhoneFileItem[] = [];
export const SEED_GALLERY: GalleryItem[] = [];
export const SEED_TRANSFERS: TransferItem[] = [];
export const SEED_CLIPBOARD: ClipboardItem[] = [];
export const SEED_NOTES: SyncedNote[] = [];
export const SEED_NOTIFICATIONS: PhoneNotification[] = [];

export const SEED_SETTINGS: AppSettings = {
  autoSyncClipboard: true,
  liveNotifications: true,
  highRefreshMirror: true,
  launchOnStartup: false,
  minimizeToTray: true,
  downloadFolder: 'Downloads/SynergiShift',
  mirrorAudioOutput: 'laptop',
  pinMirrorOnTop: false,
  webcamLens: '50mp',
  webcamMic: 'phone',
  webcamAutoFrame: true,
  webcamBlur: true,
  webcamNoiseCancel: true,
  notifFilters: {
    WhatsApp: true,
    'Messages (SMS)': true,
    Gmail: true,
    Calendar: true,
    Slack: true,
  },
};

export const SEED_DIAGNOSTICS: DiagnosticsState = {
  linkSpeedMbps: 0,
  latencyMs: 0,
  packetLossPct: 0,
  channel: 'Idle',
  codec: 'Ready',
  historyMs: [],
  lastTestedAt: 'Not tested',
  testing: false,
};

export const SEED_HOTSPOT: HotspotState = {
  connected: false,
  dataUsedGb: 0,
  bars: 0,
  networkType: 'Not connected',
  connectedSince: null,
};

export const CAST_APPS: CastAppItem[] = [
  { id: 'whatsapp', name: 'WhatsApp', subtitle: 'Open floating window', icon: 'chat', color: 'secondary' },
  { id: 'spotify', name: 'Spotify', subtitle: 'Audio routed to Laptop', icon: 'music', color: 'primary' },
  { id: 'camera', name: 'Pro Camera', subtitle: 'Remote shutter & viewfinder', icon: 'camera', color: 'primary' },
];
