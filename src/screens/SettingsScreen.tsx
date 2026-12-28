import React, { useState } from 'react';
import { Smartphone, MonitorDown, RotateCcw, X } from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';
import { Toggle } from '../components/Toggle';

export const SettingsScreen: React.FC = () => {
  const {
    activeDevice,
    unpairDevice,
    navigate,
    settings,
    updateSettings,
    chooseDownloadFolder,
    resetDemoData,
    pushToast,
    systemInfo,
    checkingUpdate,
    checkForUpdates,
  } = useSynergi();

  const [showFolderModal, setShowFolderModal] = useState(false);
  const [folderDraft, setFolderDraft] = useState(settings.downloadFolder);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleChangeFolder = async () => {
    if (window.synergi?.isElectron) {
      await chooseDownloadFolder();
      return;
    }
    setFolderDraft(settings.downloadFolder);
    setShowFolderModal(true);
  };

  return (
    <div className="flex flex-col gap-gutter-xl max-w-4xl w-full">
      <header className="flex flex-col gap-0.5">
        <h1 className="font-headline text-headline-lg text-on-surface">Device &amp; Continuity Settings</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Manage your paired Android phone, Wi-Fi streaming quality, Windows desktop options, and transfer paths.
        </p>
      </header>

      {/* Connected Phone Summary Card */}
      <section className="glass-panel border border-outline-variant rounded-xl p-gutter-xl flex items-center justify-between gap-gutter-lg flex-wrap">
        <div className="flex items-center gap-gutter-lg">
          <div className="w-14 h-14 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <Smartphone className="w-7 h-7" />
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <h2 className="font-headline text-headline-md text-on-surface">
                {activeDevice ? activeDevice.name : 'No Device Paired'}
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                  activeDevice
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'bg-surface-container-low text-on-surface-variant'
                }`}
              >
                {activeDevice ? 'Connected' : 'Offline'}
              </span>
            </div>
            <p className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {activeDevice
                ? `${activeDevice.ip} • ${activeDevice.link} • ${activeDevice.battery}% Battery`
                : 'Scan the QR code on Home / Connect to pair a device'}
            </p>
          </div>
        </div>
        {activeDevice ? (
          <button
            type="button"
            onClick={() => unpairDevice(activeDevice.id)}
            className="px-4 py-2 rounded-full border border-error/50 text-error hover:bg-error-container hover:text-on-error-container font-label text-label-lg transition-colors shrink-0"
          >
            Unpair Device
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('connect')}
            className="px-4 py-2 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-lg transition-colors shrink-0"
          >
            Pair Device
          </button>
        )}
      </section>

      {/* Continuity Features */}
      <section className="flex flex-col gap-gutter-sm">
        <h2 className="font-label text-label-sm text-on-surface-variant">CONTINUITY &amp; STREAMING</h2>
        <div className="glass-panel border border-outline-variant rounded-xl divide-y divide-outline-variant overflow-hidden">
          <div className="flex items-center justify-between px-gutter-xl py-gutter-lg gap-4">
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-on-surface">Auto-Sync Super Clipboard</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Instantly share copied text and images between PC and Android
              </span>
            </div>
            <Toggle
              checked={settings.autoSyncClipboard}
              onChange={(v) => updateSettings({ autoSyncClipboard: v })}
              ariaLabel="Auto-Sync Super Clipboard"
            />
          </div>

          <div className="flex items-center justify-between px-gutter-xl py-gutter-lg gap-4">
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-on-surface">Live Phone Notifications</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Display incoming Android alerts inside the Screen Mirror panel
              </span>
            </div>
            <Toggle
              checked={settings.liveNotifications}
              onChange={(v) => updateSettings({ liveNotifications: v })}
              ariaLabel="Live Phone Notifications"
            />
          </div>

          <div className="flex items-center justify-between px-gutter-xl py-gutter-lg gap-4">
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-on-surface">
                High-Refresh Screen Mirroring (120Hz)
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Use hardware H.265 encoding over local 5GHz Wi-Fi
              </span>
            </div>
            <Toggle
              checked={settings.highRefreshMirror}
              onChange={(v) => updateSettings({ highRefreshMirror: v })}
              ariaLabel="High-Refresh Screen Mirroring"
            />
          </div>
        </div>
      </section>

      {/* Windows & Desktop App Preferences */}
      <section className="flex flex-col gap-gutter-sm">
        <h2 className="font-label text-label-sm text-on-surface-variant">WINDOWS &amp; DESKTOP SOFTWARE</h2>
        <div className="glass-panel border border-outline-variant rounded-xl divide-y divide-outline-variant overflow-hidden">
          <div className="flex items-center justify-between px-gutter-xl py-gutter-lg gap-4">
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-on-surface">Launch on System Startup</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Automatically start SYNERGi Shift when signing into Windows or macOS
              </span>
            </div>
            <Toggle
              checked={settings.launchOnStartup}
              onChange={(v) => updateSettings({ launchOnStartup: v })}
              ariaLabel="Launch on System Startup"
            />
          </div>

          <div className="flex items-center justify-between px-gutter-xl py-gutter-lg gap-4">
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-on-surface">Minimize to System Tray</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Keep clipboard sync and phone notifications alive in the background
              </span>
            </div>
            <Toggle
              checked={settings.minimizeToTray}
              onChange={(v) => updateSettings({ minimizeToTray: v })}
              ariaLabel="Minimize to System Tray"
            />
          </div>
        </div>
      </section>

      {/* Storage Path */}
      <section className="flex flex-col gap-gutter-sm">
        <h2 className="font-label text-label-sm text-on-surface-variant">LOCAL TRANSFERS</h2>
        <div className="glass-panel border border-outline-variant rounded-xl p-gutter-xl flex items-center justify-between gap-gutter-md flex-wrap">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-headline text-title-md text-on-surface">Default Download Folder</span>
            <span className="font-mono text-mono-md text-on-surface-variant break-all">
              {settings.downloadFolder}
            </span>
          </div>
          <button
            type="button"
            onClick={handleChangeFolder}
            className="px-4 py-2 rounded-full bg-surface-container-low border border-outline-variant hover:border-primary font-label text-label-lg text-on-surface transition-colors shrink-0"
          >
            Change Folder
          </button>
        </div>
      </section>

      {/* Software Build Summary */}
      <section className="glass-panel border border-outline-variant rounded-xl p-gutter-lg flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex items-center gap-gutter-md">
          <div className="w-11 h-11 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <MonitorDown className="w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-title-md text-on-surface">
              SYNERGi Shift Desktop v{systemInfo.version}
            </span>
            <span className="font-mono text-mono-sm text-on-surface-variant">
              Platform: {systemInfo.platform} ({systemInfo.arch}) • Companion Port: {systemInfo.serverPort}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={checkingUpdate}
            onClick={() => void checkForUpdates(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-secondary-container/70 border border-secondary/30 hover:bg-secondary-container font-label text-label-sm text-on-secondary-container transition-colors disabled:opacity-60"
          >
            {checkingUpdate ? 'Checking...' : 'Check Updates'}
          </button>
          <button
            type="button"
            onClick={() => navigate('versions')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/25 hover:bg-primary/15 font-label text-label-sm text-primary transition-colors"
          >
            Versions &amp; Downloads
          </button>
        {confirmReset ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-label-sm text-on-surface"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                resetDemoData();
                setConfirmReset(false);
              }}
              className="px-3 py-1.5 rounded-full bg-error text-on-error font-label text-label-sm"
            >
              Confirm Reset
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-low border border-outline-variant hover:border-error hover:text-error font-label text-label-sm text-on-surface-variant transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Data
          </button>
        )}
        </div>
      </section>

      {/* Inline Folder Path Modal for Web Preview (Electron uses native OS dialog) */}
      {showFolderModal && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/30 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowFolderModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel border border-outline-variant rounded-xl p-6 max-w-md w-full shadow-2xl flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-on-surface">Default Download Folder</h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowFolderModal(false)}
                className="w-8 h-8 rounded-full hover:bg-surface-container-low flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              value={folderDraft}
              onChange={(e) => setFolderDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && folderDraft.trim()) {
                  updateSettings({ downloadFolder: folderDraft.trim() });
                  pushToast('Download folder updated', 'success');
                  setShowFolderModal(false);
                }
                if (e.key === 'Escape') setShowFolderModal(false);
              }}
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container border border-outline-variant focus:border-primary focus:outline-none font-mono text-mono-sm"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowFolderModal(false)}
                className="px-4 py-2 rounded-full bg-surface-container-low border border-outline-variant font-label text-label-sm text-on-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!folderDraft.trim()) return;
                  updateSettings({ downloadFolder: folderDraft.trim() });
                  pushToast('Download folder updated', 'success');
                  setShowFolderModal(false);
                }}
                className="px-5 py-2 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm"
              >
                Save Folder
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
