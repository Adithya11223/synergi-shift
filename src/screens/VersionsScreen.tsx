import React from 'react';
import {
  Download,
  Monitor,
  Apple,
  Smartphone,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
  Lock,
  Wifi,
  Zap,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';

const REPO = 'Adithya11223/synergi-shift';

export const VersionsScreen: React.FC = () => {
  const {
    systemInfo,
    availableUpdate,
    checkingUpdate,
    checkForUpdates,
    pushToast,
  } = useSynergi();

  const ver = systemInfo.version || '3.0.0';
  const tag = `v${ver}`;
  const isMac = systemInfo.platform === 'darwin' || /mac/i.test(navigator.userAgent);
  const isWin = systemInfo.platform === 'win32' || /win/i.test(navigator.userAgent);

  const winInstallerUrl = `https://github.com/${REPO}/releases/download/${tag}/SynergiShift-${ver}-win-x64-nsis.exe`;
  const winPortableUrl = `https://github.com/${REPO}/releases/download/${tag}/SynergiShift-${ver}-win-x64-portable.exe`;
  const macDmgUrl = `https://github.com/${REPO}/releases/download/${tag}/SynergiShift-${ver}-mac-arm64.dmg`;
  const androidApkUrl = `https://github.com/${REPO}/releases/download/${tag}/SynergiShift-android.apk`;
  const landingUrl = 'https://synergi-shift.vercel.app/';

  const openLink = (url: string, label: string) => {
    if (window.synergi?.openExternal) {
      void window.synergi.openExternal(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
    pushToast(`Opening ${label}...`, 'info');
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl w-full pb-8">
      {/* Header + Live Update Check */}
      <header className="glass-panel border border-outline-variant/50 rounded-2xl p-5 sm:p-6 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-headline text-headline-lg text-on-surface">Updates &amp; Downloads</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-mono text-[11.5px] font-semibold">
              v{ver}
            </span>
          </div>
          <p className="font-body text-body-md text-on-surface-variant">
            {availableUpdate
              ? `A newer version (v${availableUpdate.version}) is ready to install.`
              : 'You are running the latest version of SYNERGi Shift.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {availableUpdate && (
            <button
              type="button"
              onClick={() => openLink(availableUpdate.downloadUrl, `v${availableUpdate.version}`)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-secondary text-on-secondary font-label text-label-sm shadow-sm hover:opacity-95 transition-opacity"
            >
              <Download className="w-4 h-4" />
              Update to v{availableUpdate.version}
            </button>
          )}
          <button
            type="button"
            disabled={checkingUpdate}
            onClick={() => void checkForUpdates(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary-container hover:bg-primary disabled:opacity-60 text-on-primary-container font-label text-label-sm transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
            {checkingUpdate ? 'Checking...' : 'Check for Updates'}
          </button>
        </div>
      </header>

      {/* Platform Downloads */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Windows */}
        <article
          className={`glass-panel rounded-2xl p-5 flex flex-col justify-between gap-5 border ${
            isWin ? 'border-primary/60 ring-1 ring-primary/15' : 'border-outline-variant/50'
          }`}
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 rounded-xl bg-primary-container/12 text-primary flex items-center justify-center">
                <Monitor className="w-5 h-5" />
              </div>
              {isWin && (
                <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-[10.5px]">
                  This PC
                </span>
              )}
            </div>
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">Windows</h2>
              <p className="font-body text-[12.5px] text-on-surface-variant">Windows 10 / 11 • 64-bit</p>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => openLink(winInstallerUrl, 'Windows Installer')}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm transition-colors"
            >
              <Download className="w-4 h-4" />
              Download (.exe)
            </button>
            <button
              type="button"
              onClick={() => openLink(winPortableUrl, 'Windows Portable')}
              className="w-full py-2 px-4 rounded-full bg-surface-container-low border border-outline-variant/60 hover:border-primary/50 text-on-surface font-label text-[12px] transition-colors"
            >
              Portable Version
            </button>
          </div>
        </article>

        {/* macOS */}
        <article
          className={`glass-panel rounded-2xl p-5 flex flex-col justify-between gap-5 border ${
            isMac ? 'border-primary/60 ring-1 ring-primary/15' : 'border-outline-variant/50'
          }`}
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 rounded-xl bg-on-surface text-surface-container flex items-center justify-center">
                <Apple className="w-5 h-5" />
              </div>
              {isMac && (
                <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-[10.5px]">
                  This Mac
                </span>
              )}
            </div>
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">macOS</h2>
              <p className="font-body text-[12.5px] text-on-surface-variant">macOS 12+ • Apple Silicon</p>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => openLink(macDmgUrl, 'macOS Installer')}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm transition-colors"
            >
              <Download className="w-4 h-4" />
              Download (.dmg)
            </button>
            <button
              type="button"
              onClick={() => openLink(landingUrl, 'SYNERGi Shift Website')}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-full bg-surface-container-low border border-outline-variant/60 hover:border-primary/50 text-on-surface font-label text-[12px] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Download Page
            </button>
          </div>
        </article>

        {/* Android */}
        <article className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-5 border border-outline-variant/50">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center">
                <Smartphone className="w-5 h-5" />
              </div>
              <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant font-label text-[10.5px]">
                Companion
              </span>
            </div>
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">Android</h2>
              <p className="font-body text-[12.5px] text-on-surface-variant">Android 8.0+ • Phone Companion</p>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => openLink(androidApkUrl, 'Android App')}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-secondary hover:opacity-95 text-on-secondary font-label text-label-sm transition-opacity"
            >
              <Download className="w-4 h-4" />
              Download (.apk)
            </button>
            <span className="text-center font-body text-[11px] text-on-surface-variant py-1.5">
              Uninstall old APK before updating
            </span>
          </div>
        </article>
      </section>

      {/* Important Information */}
      <section className="glass-panel border border-outline-variant/50 rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-primary" />
          <h2 className="font-headline text-title-lg text-on-surface">Important Information</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {[
            {
              icon: Lock,
              title: '100% Private & Direct',
              desc: 'Your files, clipboard, notes, calls, and screen never touch any cloud server. Everything transfers directly over your Wi-Fi or mobile hotspot.',
            },
            {
              icon: ShieldCheck,
              title: 'Multi-User Device Isolation',
              desc: 'Every laptop–phone pair uses its own unique identity and private session token, keeping different people’s data completely separate on shared Wi-Fi.',
            },
            {
              icon: Zap,
              title: 'High-Speed Large Transfers',
              desc: 'Supports multi-GB and up to 100 GB+ files directly from disk with pause, resume, and automatic reconnection.',
            },
            {
              icon: Wifi,
              title: 'Setup Tips',
              desc: 'On Android, set Battery Usage for SYNERGi Shift to Unrestricted so background sync stays alive. On macOS, use Privacy & Security → Open Anyway if prompted.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="p-4 rounded-xl bg-surface-container-low/75 border border-outline-variant/40 flex items-start gap-3"
            >
              <div className="w-9 h-9 rounded-lg bg-primary-container/12 text-primary flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <span className="font-headline text-title-md text-on-surface">{title}</span>
                <p className="font-body text-[12.5px] text-on-surface-variant leading-relaxed">{desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 pt-1 text-[12px] text-on-surface-variant">
          <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" />
          <span>No account, subscription, or cloud database required. Free for personal Windows, macOS, and Android continuity.</span>
        </div>
      </section>

      {/* Terms & Conditions & Privacy Guarantee */}
      <section className="glass-panel border border-outline-variant/50 rounded-2xl p-5 sm:p-6 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-secondary" />
            <h2 className="font-headline text-title-lg text-on-surface">Terms &amp; Conditions • Privacy Guarantee</h2>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-[11px] font-semibold">
            Zero Data Collection
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 text-[12.5px] font-body text-on-surface-variant leading-relaxed">
          <p>
            <strong className="text-on-surface">1. Zero Data Leakage:</strong> SYNERGi Shift is a local-only continuity application. No files, photos, videos, clipboard contents, notes, notifications, call details, camera feeds, or personal information are ever sent to Synergi Group, its developers, advertisers, or any external cloud server.
          </p>
          <p>
            <strong className="text-on-surface">2. Direct Device-to-Device Privacy:</strong> Every feature works strictly between your paired laptop and phone over your private Wi-Fi or mobile hotspot. Each pair is protected by a unique laptop ID, random 6-digit PIN, and private session token so separate users on the same Wi-Fi never share or mix data.
          </p>
          <p>
            <strong className="text-on-surface">3. Permissions &amp; Control:</strong> Device permissions (Files, Camera, Notifications, Phone, Accessibility) are used solely on your own devices to run the features you turn on. You may revoke access immediately at any time using <strong className="text-on-surface">Forget Device</strong> or by uninstalling the app.
          </p>
          <p>
            <strong className="text-on-surface">4. Safe Use &amp; Responsibility:</strong> SYNERGi Shift is designed to be risk-free for personal use. Please keep your 6-digit pairing PIN private, pair only with devices you own or trust, and verify third-party network security when using public Wi-Fi.
          </p>
          <p>
            <strong className="text-on-surface">5. Ownership &amp; Rights:</strong> SYNERGi Shift is designed, built, and maintained by <strong className="text-on-surface">Synergi Group</strong>. All Copyrights Reserved @ SynergiShift.
          </p>
        </div>
      </section>

      {/* Mandatory Synergi Group Brand & Copyright Footer */}
      <footer className="glass-panel border border-outline-variant/50 rounded-2xl p-6 flex flex-col items-center justify-center text-center gap-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container/10 text-primary font-label text-[11.5px] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Designed and Built by Synergi Group</span>
        </div>
        <p className="font-headline text-title-md text-on-surface">
          Made by Synergi Group
        </p>
        <p className="font-body text-[12.5px] text-on-surface-variant">
          All Copyrights Reserved @ SynergiShift
        </p>
        <p className="font-mono text-[11px] text-on-surface-variant/80">
          SYNERGi Shift • Version {ver}
        </p>
      </footer>
    </div>
  );
};
