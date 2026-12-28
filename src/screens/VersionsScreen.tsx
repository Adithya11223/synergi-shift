import React, { useMemo, useState } from 'react';
import {
  Download,
  Monitor,
  Apple,
  Smartphone,
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';

const REPO_KEY = 'synergi_shift_github_repo';

interface ReleaseEntry {
  version: string;
  date: string;
  tag: string;
  latest?: boolean;
  highlights: string[];
}

const RELEASES: ReleaseEntry[] = [
  {
    version: '2.6.6',
    date: 'Dec 29, 2026',
    tag: 'v2.6.6',
    latest: true,
    highlights: [
      'Turbo 4-stream parallel HTTP Range transfer engine (up to 100 GB+ files, TCP_NODELAY, 1 MB desktop buffers, 512 KB Android buffers) to saturate 100% of Wi-Fi 6 / Hotspot / USB bandwidth!',
      'Zero-RAM Phone → PC raw binary streaming (/api/file/raw) removing the old 35 MB Android upload cap completely',
      'Dynamic Island removed completely from Android app, Screen Mirror, and landing page',
      'Draggable overflow-proof Desktop Transfer Pill with real Pause / Resume / Cancel',
    ],
  },
  {
    version: '2.6.5',
    date: 'Dec 29, 2026',
    tag: 'v2.6.5',
    highlights: [
      'Removed Dynamic Island overlay feature completely from Android app, Screen Mirror, and landing page (clean standard transfer notifications only + no overlay permission required)',
      'Keeps draggable overflow-proof Desktop Transfer Pill with real Pause / Resume / Cancel and zero-copy 3 GB+ movie streaming',
    ],
  },
  {
    version: '2.6.4',
    date: 'Dec 29, 2026',
    tag: 'v2.6.4',
    highlights: [
      'Draggable floating Transfer Pill: drag it anywhere on screen (position saved automatically), starts cleanly at bottom-right so it never covers header buttons, strict truncation with zero text overflow!',
      'Real Pause, Resume & Cancel buttons on both the floating pill and Transfers Queue — pauses cleanly and resumes 3 GB+ movies from the exact byte via HTTP Range',
      'Fixed duplicate entries in the Transfers Queue when re-adding the same file',
    ],
  },
  {
    version: '2.6.3',
    date: 'Dec 29, 2026',
    tag: 'v2.6.3',
    highlights: [
      'FIXED 3 GB+ movie & large file transfers: zero-copy disk streaming on desktop (webUtils.getPathForFile + HTTP Range 206 resume) — zero RAM limit, zero fake "Sent" toasts!',
      'FIXED Android large-file OOM crash: replaced in-memory ByteArrayOutputStream with 64 KB chunked disk streaming directly to Downloads/SYNERGi Shift with automatic HTTP Range resume (5 attempts)',
      'Added live Desktop Floating Transfer Pill (Dynamic Island style) showing exact filename, %, GB/MB transferred, MB/s speed & completion chime synced with Transfers screen',
      'Added 1-tap Dynamic Island Transfer Pill (Display over other apps) row on Android Status screen so the cutout progress pill appears over every app',
    ],
  },
  {
    version: '2.6.2',
    date: 'Dec 29, 2026',
    tag: 'v2.6.2',
    highlights: [
      'Replaced demo Hotspot & App Cast mockups with 100% real actions: live phone signal/network type, 1-tap Open Hotspot Settings on Phone, and real app launching (WhatsApp, Spotify, Camera, Phone, Messages, Chrome) straight into your floating mirror window',
    ],
  },
  {
    version: '2.6.1',
    date: 'Dec 29, 2026',
    tag: 'v2.6.1',
    highlights: [
      'Vivo Office Kit-style instant Hotspot & Wi-Fi auto-reconnect (UDP discovery beacon on port 47823 + dynamic IP refresh)',
      'Synchronized bidirectional heartbeat every 4s with 10s watchdog so phone and laptop never show conflicting Connected / Disconnected states',
      'Preserves live battery, 5G signal bars, and storage when reconnecting automatically',
      'Sound feedback & alerts on both desktop and phone (connect, disconnect, transfer success, failure & error alerts) with a toggle in Settings',
      'Reliable Start on PC Startup login item registration on both Windows and macOS',
    ],
  },
  {
    version: '2.6.0',
    date: 'Dec 29, 2026',
    tag: 'v2.6.0',
    highlights: [
      'Full Camera Sharing (Phone as Webcam): Front/Back camera, Orientation (Auto/Portrait/Landscape), 480p / 720p / 1080p resolution, 30 / 60 FPS frame rate, Low / Medium / High bitrate & Picture Mirroring synced live with Android',
      'Call Handoff popup on desktop: incoming & active phone calls sync live with caller name/number and Answer / Hang up controls',
      'Notifications Handoff upgrade: direct View in Mirror button + System Settings tip when notifications are missing',
      'Image Handoff expanded window (45s) for HDR camera shots alongside instant screenshots with Copy & Save',
      'Continuous two-way Notes sync: live debounced updates across laptop and phone without creating duplicates',
    ],
  },
  {
    version: '2.5.8',
    date: 'Dec 29, 2026',
    tag: 'v2.5.8',
    highlights: [
      'Fixes 30-second screen-off disconnect on Android (WakeLock + Wi-Fi Low-Latency Lock + ConnectivityManager auto-reconnect)',
      'Silent session reconnect on brief Wi-Fi drops or laptop restarts without losing pairing',
      'Faster 10s keepalive heartbeat with 4s offline grace window so device status stays accurate and never flickers',
      'Automatic retry (up to 3 attempts) on interrupted uploads & downloads so file transfers continue smoothly',
      '1-tap Battery Unrestricted option on Android Status screen to keep background sync alive on OriginOS / FuntouchOS',
    ],
  },
  {
    version: '2.5.7',
    date: 'Dec 29, 2026',
    tag: 'v2.5.7',
    highlights: [
      'Live 5G NSA/SA detection on Android 12+ (DisplayInfoListener), two-pane Phone Files layout, and enforced phone mute in Laptop audio mode',
      'Native OS drag-out from Phone Files, responsive small-window layout polish, and improved dark-mode QR scanning',
    ],
  },
  {
    version: '2.5.2',
    date: 'Dec 29, 2026',
    tag: 'v2.5.2',
    highlights: [
      'Real 5G / 4G / 3G / Wi-Fi signal label + exact signal strength bars (reads CellSignalStrengthNr on 5G SA/NSA and sends immediately on connect)',
      'Sleek universal front-facing Android phone with vibrant aurora wallpaper & live status bar on Home (seamless transparent background in Light & Dark modes)',
    ],
  },
  {
    version: '2.5.1',
    date: 'Dec 29, 2026',
    tag: 'v2.5.1',
    highlights: [
      'Shows your exact Android About Phone Device Name on desktop (reads Settings.Global.DEVICE_NAME live)',
      'Live Battery percentage + charging indicator and real Mobile Signal strength bars right on the Home page',
      'Model-matched studio phone PNG renders on Home (iQOO 13, Google Pixel, Redmi / Xiaomi, Samsung Galaxy)',
    ],
  },
  {
    version: '2.5.0',
    date: 'Dec 29, 2026',
    tag: 'v2.5.0',
    highlights: [
      'Complete traditional desktop redesign (Mist Pearl Light & Oceanic Slate Dark themes) with glossy surfaces and smooth spring animations',
      'Added Light / Dark / System appearance selector in Settings and quick Light / Dark pill in the sidebar',
      'Removed technical clutter (IP addresses, ports, protocol jargon, and raw pairing URLs) for a calm, everyday user experience',
      'Preserved the horizontal-arrows SYNERGi Shift logo on desktop and added matching horizontal-arrows adaptive launcher icon for the Android APK',
    ],
  },
  {
    version: '2.4.11',
    date: 'Dec 29, 2026',
    tag: 'v2.4.11',
    highlights: [
      'FIXED Screen Mirror Quality (SD / HD / FHD) & Refresh Rate (30 / 60 / 90 / 120 FPS): thread-safe VirtualDisplay resize (detach surface → resize → re-attach) with live mirror-status acknowledgement pill showing actual phone resolution, quality & FPS!',
      'FIXED Mirror Sound Output (Laptop / Phone / Both): added MODIFY_AUDIO_SETTINGS permission, automatic AudioPlaybackCapture restart when switching back from Phone mode, clean phone volume save/mute/restore, and clear permission status hint',
      'FIXED Live WhatsApp / SMS / Telegram / Gmail / Slack Direct Reply: real Android RemoteInput integration sends replies typed inside SYNERGi Shift Desktop straight into the phone conversation',
      'Auto-pushes active desktop Quality, Refresh Rate & Audio Output settings immediately when a live screen mirror session starts',
    ],
  },
  {
    version: '2.4.10',
    date: 'Dec 29, 2026',
    tag: 'v2.4.10',
    highlights: [
      'Instant Mobile Screenshot & Image-Download Desktop Pop-up (original Frosted Azure & Mint Liquid Glass card) with 1-click Copy & Save actions!',
      'Android MediaCaptureWatcher ContentObserver watches newly taken screenshots & downloaded images in real time',
      'Full-resolution Copy writes straight into macOS/Windows clipboard; Save streams directly to your default download folder',
    ],
  },
  {
    version: '2.4.9',
    date: 'Dec 29, 2026',
    tag: 'v2.4.9',
    highlights: [
      'FIXED Landscape Screen Mirror: automatic true landscape VirtualDisplay resize on phone rotation + proper swapped-axis manual rotation + non-overlapping dock layout!',
      'Added Quality selector (SD 480p / HD 720p / FHD 1080p) alongside Refresh Rate (30 / 60 / 90 / 120 FPS) with 2-frame ImageReader buffer for near-zero latency',
      'Added Pop-out Floating Resizable Mirror Window (always-on-top, draggable, S/M/L presets, vivo Office Kit style) + live Size slider',
      'Android 14/15 Screen Mirror now defaults to Entire Screen (MediaProjectionConfig.createConfigForDefaultDisplay) so Phone, Contacts & WhatsApp mirror smoothly',
      'FIXED Laptop audio mute: saves/zeroes/restores phone media volume cleanly when routing audio to Laptop',
      'Phone Files: Single-click photo & video preview lightbox (playable HTML5 video, Prev/Next, keyboard arrows) + multi-select checkboxes + Select All + batch Save to PC!',
    ],
  },
  {
    version: '2.4.8',
    date: 'Dec 29, 2026',
    tag: 'v2.4.8',
    highlights: [
      'Persistent raw TCP binary streaming (port 47822, TCP_NODELAY) + live 30 / 60 / 90 / 120 FPS Refresh Rate selector',
      'Real laptop-to-phone touch, swipe, Back, Home & Recents control via Android AccessibilityService (no root/ADB!)',
      'Real Screen Mirror internal audio capture (AudioPlaybackCapture) with Laptop / Phone / Both routing via Web Audio API',
      'Real live Android battery percentage & charging status (removed hardcoded 88%)',
      'PhoneFileServer explicit 0.0.0.0:47821 bind with reuseAddress + 1-tap All Files Access & Touch Control prompts on Status screen',
    ],
  },
  {
    version: '2.4.7',
    date: 'Dec 29, 2026',
    tag: 'v2.4.7',
    highlights: [
      'Known Devices (Wi-Fi style): Deduplicates paired phones permanently and reconnects silently via /api/reconnect until you tap Forget Device — no repeated QR scanning!',
      'Full vivo-Office-Kit-style Phone File Manager: Real live MediaStore counts & browsing for Recent files, Images, Videos, Audio, Documents, WhatsApp, Telegram & Phone Storage with JPEG thumbnails',
      'Embedded authenticated Android PhoneFileServer (port 47821) + loopback desktop proxy (zero CORS, no 35 MB Base64 limit!)',
      'Instant 2-way Drag & Drop: Drag any phone file to save straight into your selected default download folder (with Open Folder button), or drag PC files to send to your phone',
    ],
  },
  {
    version: '2.4.6',
    date: 'Dec 29, 2026',
    tag: 'v2.4.6',
    highlights: [
      'FIXED Screen Mirror layout: edge-to-edge full-bleed phone bezel sized precisely to real stream aspect ratio (zero double status bar or gray side gutters)',
      'HUGE latency fix: switched from Base64/JSON/IPC per frame to raw binary JPEG upload (/api/stream/raw) + direct zero-IPC MJPEG streaming (/api/stream/mjpeg) for ~3–4× faster frame rate',
      'Clean live telemetry pill below the phone frame (FPS, resolution, MJPEG Direct) + fixed notification timestamp wrapping',
      'Filtered out redundant Android "SYNERGi Shift is sharing or recording screen" notification',
    ],
  },
  {
    version: '2.4.5',
    date: 'Dec 28, 2026',
    tag: 'v2.4.5',
    highlights: [
      'Fixed Android APK CI build error (Kotlin forward reference in MainActivity) — all 5 release downloads live!',
      'FIXED Android 15 (iQOO 13) foreground sync crash: added CHANGE_NETWORK_STATE & CHANGE_WIFI_STATE required for connectedDevice FGS type',
      'FIXED Phone → Laptop system clipboard: incoming clipboard text now writes straight into macOS/Windows OS clipboard (Cmd+V / Ctrl+V works!)',
      'FIXED Laptop → Phone auto clipboard sync: copying on your PC automatically pushes to paired phones',
      'Added Android Share Sheet target (ACTION_SEND) + auto-clipboard sync when opening SYNERGi Shift after copying',
      'Fixed Screen Mirroring even dimensions, buffer rewind, and live frame count / real error surfacing',
    ],
  },
  {
    version: '2.4.3',
    date: 'Dec 28, 2026',
    tag: 'v2.4.3',
    highlights: [
      'Android APK completely rebuilt to match ALL 10 Stitch mobile UI screens (Connect, CameraX QR Scanner, 6-digit Pairing Code, Onboarding, Status, Quick Share, Webcam, Remote Trackpad, Notification Sync, Settings)',
      'Removed raw Laptop URL / Device Name / PIN form from Android Connect home screen — clean QR-first Stitch flow!',
      'Real Android MediaProjection live screen mirroring & live CameraX Continuity Webcam streaming directly to desktop',
      'Real 2-way file transfer (chunked upload progress + SSE phone receiver saving to Downloads/SYNERGi Shift) with automatic Dynamic Island pill',
      'Added macOS afterPack ad-hoc codesign hook so downloaded .dmg apps open without Gatekeeper "damaged" errors',
    ],
  },
  {
    version: '2.4.2',
    date: 'Dec 28, 2026',
    tag: 'v2.4.2',
    highlights: [
      'Removed ALL hardcoded demo devices, files, photos, notifications, clipboard items, and notes — 100% real data only',
      'Honest disconnected/empty states on Connect, Screen Mirror, Phone Files, Gallery, Webcam, and Notifications',
      'Automatic OTA update checker built into both Desktop and Android apps (checks GitHub Releases)',
      'Fixes port 47820 conflict & real LAN ping diagnostics (no simulated latency)',
    ],
  },
  {
    version: '2.4.1',
    date: 'Dec 28, 2026',
    tag: 'v2.4.1',
    highlights: [
      'Android: Fixed edge-to-edge safe-area padding below Dynamic Island / camera cutout',
      'Android: Added real Google Play Services QR Scanner & Wi-Fi/Hotspot Auto-Find Laptop',
      'Android: Displays friendly device name (e.g. iQOO 13 instead of I2401) & proper red/mint status banners',
      'macOS: Enabled ad-hoc signing (fixes Gatekeeper "damaged" warning on Apple Silicon)',
    ],
  },
  {
    version: '2.4.0',
    date: 'Dec 28, 2026',
    tag: 'v2.4.0',
    highlights: [
      'Automatic Dynamic Island Live Transfer Pill fitted to exact camera-cutout dimensions (iQOO 13, Pixel 9 Pro, Galaxy S25 Ultra, OnePlus 13, Xiaomi 15, realme GT 7 Pro & more)',
      'Real two-way LAN file transfer (Phone → Laptop & Laptop → Phone) with live % and MB/s updates',
      'Live Phone Camera & Screen Share streaming over local Wi-Fi',
      'Native Android Kotlin companion app scaffold with background NotificationListenerService',
      'Windows NSIS Setup (.exe) & Portable (.exe) packaging with automatic TCP 47820 firewall rule',
    ],
  },
  {
    version: '2.3.0',
    date: 'Dec 27, 2026',
    tag: 'v2.3.0',
    highlights: [
      'Frosted Azure & Mint iOS 26 Liquid Glass redesign across all 13 desktop screens',
      'Two-way Super Clipboard with pinning, URL detection, and system clipboard watcher',
      'Synced Notes editor with phone photo insertion and Markdown (.md) export',
      'Interactive Screen Mirror dock with rotation, screenshots, and Always-on-Top pinning',
    ],
  },
  {
    version: '2.2.0',
    date: 'Dec 20, 2026',
    tag: 'v2.2.0',
    highlights: [
      'Embedded local Node.js LAN Companion Server with 6-digit PIN & SVG QR pairing',
      'Phone Files explorer with drag-and-drop PC-to-Phone upload queue',
      'Network & Device Diagnostics with live latency sparkline chart',
    ],
  },
];

export const VersionsScreen: React.FC = () => {
  const { systemInfo, copyTextToClipboard, openCompanionPreview, pushToast } = useSynergi();

  const [repoInput, setRepoInput] = useState<string>(() => {
    try {
      return localStorage.getItem(REPO_KEY) || 'Adithya11223/synergi-shift';
    } catch {
      return 'Adithya11223/synergi-shift';
    }
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const detectedOs = useMemo<'windows' | 'mac' | 'linux'>(() => {
    const p = `${systemInfo.platform} ${navigator.userAgent}`.toLowerCase();
    if (p.includes('win')) return 'windows';
    if (p.includes('mac') || p.includes('darwin')) return 'mac';
    return 'linux';
  }, [systemInfo.platform]);

  const cleanRepo = repoInput.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
  const hasRepo = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(cleanRepo);

  const saveRepo = (val: string) => {
    setRepoInput(val);
    try {
      localStorage.setItem(REPO_KEY, val);
    } catch {
      // ignore
    }
  };

  const releaseBase = hasRepo ? `https://github.com/${cleanRepo}/releases/download/v${systemInfo.version}` : null;
  const winNsisUrl = releaseBase ? `${releaseBase}/SynergiShift-${systemInfo.version}-win-x64-nsis.exe` : null;
  const winPortableUrl = releaseBase ? `${releaseBase}/SynergiShift-${systemInfo.version}-win-x64-portable.exe` : null;
  const macDmgUrl = releaseBase ? `${releaseBase}/SynergiShift-${systemInfo.version}-mac-arm64.dmg` : null;
  const androidApkUrl = releaseBase ? `${releaseBase}/SynergiShift-android.apk` : null;

  const copyCmd = async (key: string, cmd: string) => {
    await copyTextToClipboard(cmd, `Copied: ${cmd}`);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const triggerDownload = (url: string | null, fallbackMsg: string) => {
    if (url) {
      if (window.synergi?.isElectron) window.synergi.openExternal(url);
      else window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    pushToast(fallbackMsg, 'info');
  };

  return (
    <div className="flex flex-col gap-gutter-xl max-w-5xl w-full">
      {/* Header */}
      <header className="flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-headline text-headline-lg text-on-surface">
              Versions &amp; Downloads
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-mono text-mono-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary live-dot" />
              v{systemInfo.version} Latest
            </span>
          </div>
          <p className="font-body text-body-md text-on-surface-variant">
            Download SYNERGi Shift for Windows, macOS, or Android and review release updates.
          </p>
        </div>

        <button
          type="button"
          onClick={openCompanionPreview}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface transition-colors"
        >
          <ExternalLink className="w-4 h-4 text-primary" />
          Open Phone Web Companion
        </button>
      </header>

      {/* Primary Download Cards: Windows & macOS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
        {/* Windows Card */}
        <section
          className={`glass-panel rounded-xl p-gutter-xl flex flex-col justify-between gap-gutter-lg border shadow-[0_18px_42px_rgba(11,28,48,0.07)] ${
            detectedOs === 'windows' ? 'border-primary ring-2 ring-primary/15' : 'border-outline-variant'
          }`}
        >
          <div className="flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-3">
              <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <Monitor className="w-6 h-6" />
              </div>
              {detectedOs === 'windows' && (
                <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary font-label text-[11px]">
                  Recommended for you
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-md text-on-surface">
                SYNERGi Shift for Windows
              </h2>
              <p className="font-mono text-mono-sm text-on-surface-variant">
                Windows 10 / 11 • 64-bit (x64) • v{systemInfo.version}
              </p>
            </div>

            <ul className="flex flex-col gap-1.5 text-body-sm text-on-surface-variant">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" />
                Setup Wizard installer (.exe) with Desktop &amp; Start Menu shortcuts
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" />
                Works on Windows 10 &amp; 11 with easy setup wizard
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" />
                System Tray background sync &amp; optional Launch at Login
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    winNsisUrl,
                    'Paste your GitHub repo below or run "npm run dist:win" on Windows to download the .exe installer.'
                  )
                }
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-lg transition-colors"
              >
                <Download className="w-4 h-4" />
                Download .exe Installer
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    winPortableUrl,
                    'Paste your GitHub repo below or run "npm run dist:win" on Windows to get the portable .exe.'
                  )
                }
                className="px-4 py-2.5 rounded-full bg-surface-container border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface transition-colors"
              >
                Portable .exe
              </button>
            </div>
            <button
              type="button"
              onClick={() => copyCmd('win-cmd', 'npm install && npm run dist:win')}
              className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant hover:border-primary flex items-center justify-between gap-2 font-mono text-[12px] text-on-surface-variant"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Terminal className="w-3.5 h-3.5 shrink-0 text-primary" />
                npm install &amp;&amp; npm run dist:win
              </span>
              {copiedKey === 'win-cmd' ? (
                <Check className="w-3.5 h-3.5 text-secondary shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
            </button>
          </div>
        </section>

        {/* macOS Card */}
        <section
          className={`glass-panel rounded-xl p-gutter-xl flex flex-col justify-between gap-gutter-lg border shadow-[0_18px_42px_rgba(11,28,48,0.07)] ${
            detectedOs === 'mac' ? 'border-primary ring-2 ring-primary/15' : 'border-outline-variant'
          }`}
        >
          <div className="flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-3">
              <div className="w-12 h-12 rounded-xl bg-on-surface text-surface-container flex items-center justify-center shrink-0">
                <Apple className="w-6 h-6" />
              </div>
              {detectedOs === 'mac' && (
                <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-[11px]">
                  Recommended • Built locally
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-md text-on-surface">
                SYNERGi Shift for macOS
              </h2>
              <p className="font-mono text-mono-sm text-on-surface-variant">
                macOS 12+ • Apple Silicon (arm64) • v{systemInfo.version}
              </p>
            </div>

            <ul className="flex flex-col gap-1.5 text-body-sm text-on-surface-variant">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" />
                Native macOS app bundle ready at <code className="font-mono text-[11px]">release/mac-arm64/SYNERGi Shift.app</code>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" />
                Menu bar tray icon, native clipboard sync &amp; file picker
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" />
                Embedded LAN companion server starts automatically
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    macDmgUrl,
                    'macOS app is already built at release/mac-arm64/SYNERGi Shift.app. Run "npm run dist:mac" to build a .dmg.'
                  )
                }
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-lg transition-colors"
              >
                <Download className="w-4 h-4" />
                Download for Mac (.dmg)
              </button>
              <button
                type="button"
                onClick={() => copyCmd('mac-open', 'open "release/mac-arm64/SYNERGi Shift.app"')}
                className="px-4 py-2.5 rounded-full bg-surface-container border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface transition-colors"
              >
                Copy Open Cmd
              </button>
            </div>
            <button
              type="button"
              onClick={() => copyCmd('mac-cmd', 'npm run dist:mac')}
              className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant hover:border-primary flex items-center justify-between gap-2 font-mono text-[12px] text-on-surface-variant"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Terminal className="w-3.5 h-3.5 shrink-0 text-primary" />
                npm run dist:mac
              </span>
              {copiedKey === 'mac-cmd' ? (
                <Check className="w-3.5 h-3.5 text-secondary shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
            </button>
          </div>
        </section>
      </div>

      {/* Android Companion Strip */}
      <section className="glass-panel border border-outline-variant rounded-xl p-gutter-lg flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex items-center gap-gutter-md min-w-0">
          <div className="w-11 h-11 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-headline text-title-lg text-on-surface">
              Android Companion (.apk) — Clean Companion App
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">
              Android 8.0+ • Automatically adapts to supported camera cutouts &amp; falls back to standard notifications elsewhere.
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                androidApkUrl,
                'Open android/ in Android Studio or link your GitHub repo below to download the CI-built APK.'
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-secondary text-on-secondary font-label text-label-sm hover:opacity-95 transition-opacity"
          >
            <Download className="w-4 h-4" />
            Android .apk
          </button>
          <button
            type="button"
            onClick={openCompanionPreview}
            className="px-4 py-2 rounded-full bg-surface-container border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface"
          >
            Use Web Companion
          </button>
        </div>
      </section>

      {/* Link GitHub Release Repo */}
      <section className="glass-panel border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary" />
            <h2 className="font-headline text-title-md text-on-surface">
              GitHub Releases Download Source
            </h2>
          </div>
          <span
            className={`font-mono text-[11px] px-2 py-0.5 rounded-full ${
              hasRepo
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-surface-container-low text-on-surface-variant'
            }`}
          >
            {hasRepo ? `Linked: ${cleanRepo}` : 'Not linked yet'}
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="text"
            value={repoInput}
            onChange={(e) => saveRepo(e.target.value)}
            placeholder="username/synergi-shift (or full GitHub URL)"
            className="flex-1 min-w-[240px] px-3.5 py-2 rounded-lg bg-surface-container border border-outline-variant focus:border-primary focus:outline-none font-mono text-mono-sm"
          />
          {hasRepo && (
            <button
              type="button"
              onClick={() => triggerDownload(`https://github.com/${cleanRepo}/releases`, '')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container-low border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface"
            >
              <ExternalLink className="w-3.5 h-3.5 text-primary" />
              All Releases
            </button>
          )}
        </div>
        <p className="font-body text-body-sm text-on-surface-variant">
          Once you push this project and tag <code className="font-mono text-[12px]">v{systemInfo.version}</code>, GitHub Actions builds and publishes the Windows <code className="font-mono text-[12px]">.exe</code> installers, Android <code className="font-mono text-[12px]">.apk</code>, and <code className="font-mono text-[12px]">SHA256SUMS.txt</code> automatically.
        </p>
      </section>

      {/* Version Changelog Timeline */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" />
          <h2 className="font-headline text-title-lg text-on-surface">Release History</h2>
        </div>

        <div className="flex flex-col gap-gutter-md">
          {RELEASES.map((rel) => (
            <article
              key={rel.version}
              className={`glass-panel border rounded-xl p-gutter-xl flex flex-col gap-gutter-md ${
                rel.latest ? 'border-primary/40' : 'border-outline-variant'
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <span className="font-headline text-headline-md text-on-surface">
                    v{rel.version}
                  </span>
                  {rel.latest && (
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-[11px]">
                      Latest
                    </span>
                  )}
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    {rel.tag}
                  </span>
                </div>
                <span className="font-mono text-mono-sm text-on-surface-variant">{rel.date}</span>
              </div>

              <ul className="flex flex-col gap-1.5 text-body-md text-on-surface">
                {rel.highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
