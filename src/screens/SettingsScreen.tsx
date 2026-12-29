import React, { useState } from 'react';
import { Smartphone, Sun, Moon, Monitor, RotateCcw, X, FolderOpen } from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';
import { useTheme, type ThemeMode } from '../context/ThemeContext';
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

  const { themeMode, setThemeMode } = useTheme();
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

  const themeOptions: Array<{ id: ThemeMode; label: string; desc: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'light', label: 'Light', desc: 'Bright & crisp', icon: Sun },
    { id: 'dark', label: 'Dark', desc: 'Easy on eyes', icon: Moon },
    { id: 'system', label: 'System', desc: 'Match device', icon: Monitor },
  ];

  return (
    <div className="flex flex-col gap-6 max-w-3xl w-full mx-auto">
      <header className="flex flex-col gap-0.5">
        <h1 className="font-headline text-headline-lg text-on-surface">Settings</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Personalize appearance, downloads, and your paired phone.
        </p>
      </header>

      {/* Appearance (Light / Dark / System) */}
      <section className="flex flex-col gap-2.5">
        <h2 className="font-label text-label-sm text-on-surface-variant px-1">Appearance</h2>
        <div className="glass-panel border border-outline-variant/45 rounded-lg p-4 grid grid-cols-3 gap-3">
          {themeOptions.map(({ id, label, desc, icon: Icon }) => {
            const active = themeMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setThemeMode(id)}
                className={`p-4 rounded-md border flex flex-col items-center gap-2 text-center spring-card ${
                  active
                    ? 'bg-primary-container/12 border-primary text-on-surface ring-1 ring-primary/30'
                    : 'bg-surface-container-low/65 border-outline-variant/40 text-on-surface-variant hover:border-primary/40 hover:text-on-surface'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center ${
                    active ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container text-on-surface-variant'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex flex-col">
                  <span className="font-headline text-title-md text-on-surface">{label}</span>
                  <span className="font-body text-[11px] text-on-surface-variant">{desc}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Paired Devices */}
      <section className="flex flex-col gap-2.5">
        <h2 className="font-label text-label-sm text-on-surface-variant px-1">Paired Device</h2>
        <div className="glass-panel border border-outline-variant/45 rounded-lg p-5 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-md flex items-center justify-center shrink-0 ${
                activeDevice ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-high text-on-surface-variant'
              }`}
            >
              <Smartphone className="w-6 h-6" />
            </div>
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <span className="font-headline text-title-lg text-on-surface">
                  {activeDevice ? activeDevice.name : 'No phone paired'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full font-label text-[11px] ${
                    activeDevice ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-high text-on-surface-variant'
                  }`}
                >
                  {activeDevice ? 'Connected' : 'Offline'}
                </span>
              </div>
              <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                {activeDevice
                  ? activeDevice.battery != null
                    ? `${activeDevice.battery}% battery`
                    : 'Remembered on this computer'
                  : 'Pair a phone from Home'}
              </span>
            </div>
          </div>
          {activeDevice ? (
            <button
              type="button"
              onClick={() => unpairDevice(activeDevice.id)}
              className="px-4 py-2 rounded-DEFAULT border border-error/45 text-error hover:bg-error-container font-label text-label-sm"
            >
              Forget Device
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('connect')}
              className="px-4 py-2 rounded-DEFAULT bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm"
            >
              Pair Phone
            </button>
          )}
        </div>
      </section>

      {/* Preferences */}
      <section className="flex flex-col gap-2.5">
        <h2 className="font-label text-label-sm text-on-surface-variant px-1">Preferences</h2>
        <div className="glass-panel border border-outline-variant/45 rounded-lg divide-y divide-outline-variant/35 overflow-hidden">
          {[
            {
              title: 'Sync clipboard automatically',
              desc: 'Share copied text and links between phone and laptop',
              value: settings.autoSyncClipboard,
              set: (v: boolean) => updateSettings({ autoSyncClipboard: v }),
            },
            {
              title: 'Show phone notifications',
              desc: 'See incoming messages and reply right from your laptop',
              value: settings.liveNotifications,
              set: (v: boolean) => updateSettings({ liveNotifications: v }),
            },
            {
              title: 'Start when laptop turns on',
              desc: 'Open SYNERGi Shift automatically on sign-in',
              value: settings.launchOnStartup,
              set: (v: boolean) => updateSettings({ launchOnStartup: v }),
            },
            {
              title: 'Sound feedback & alerts',
              desc: 'Play sounds for connect, disconnect, transfer success & errors',
              value: settings.soundEffects !== false,
              set: (v: boolean) => updateSettings({ soundEffects: v }),
            },
            {
              title: 'Quiet Hours',
              desc: `Mute non-urgent notification alerts (${settings.quietHoursStart || '22:00'} – ${settings.quietHoursEnd || '07:00'}). Calls, OTPs & transfers still come through.`,
              value: Boolean(settings.quietHoursEnabled),
              set: (v: boolean) => updateSettings({ quietHoursEnabled: v }),
            },
            {
              title: 'Keep running in menu bar',
              desc: 'Stay connected in the background when the window closes',
              value: settings.minimizeToTray,
              set: (v: boolean) => updateSettings({ minimizeToTray: v }),
            },
          ].map((row) => (
            <div key={row.title} className="flex items-center justify-between px-5 py-4 gap-4">
              <div className="flex flex-col">
                <span className="font-headline text-title-md text-on-surface">{row.title}</span>
                <span className="font-body text-body-sm text-on-surface-variant">{row.desc}</span>
              </div>
              <Toggle checked={row.value} onChange={row.set} ariaLabel={row.title} />
            </div>
          ))}
        </div>
        {settings.quietHoursEnabled && (
          <div className="glass-panel border border-outline-variant/45 rounded-lg px-5 py-3.5 flex items-center justify-between gap-4 flex-wrap">
            <span className="font-body text-body-sm text-on-surface-variant">Quiet Hours Schedule</span>
            <div className="flex items-center gap-2">
              <input
                type="time"
                aria-label="Quiet Hours start"
                value={settings.quietHoursStart || '22:00'}
                onChange={(e) => updateSettings({ quietHoursStart: e.target.value })}
                className="px-2.5 py-1 rounded-DEFAULT bg-surface-container border border-outline-variant/60 font-mono text-[12px] text-on-surface"
              />
              <span className="text-on-surface-variant text-xs">to</span>
              <input
                type="time"
                aria-label="Quiet Hours end"
                value={settings.quietHoursEnd || '07:00'}
                onChange={(e) => updateSettings({ quietHoursEnd: e.target.value })}
                className="px-2.5 py-1 rounded-DEFAULT bg-surface-container border border-outline-variant/60 font-mono text-[12px] text-on-surface"
              />
            </div>
          </div>
        )}
      </section>

      {/* Downloads Folder */}
      <section className="flex flex-col gap-2.5">
        <h2 className="font-label text-label-sm text-on-surface-variant px-1">Downloads Folder</h2>
        <div className="glass-panel border border-outline-variant/45 rounded-lg p-5 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[10px] bg-primary-container/12 text-primary flex items-center justify-center shrink-0">
              <FolderOpen className="w-5 h-5" />
            </div>
            <span className="font-body text-body-md text-on-surface truncate">
              {settings.downloadFolder}
            </span>
          </div>
          <button
            type="button"
            onClick={handleChangeFolder}
            className="px-4 py-2 rounded-DEFAULT bg-surface-container border border-outline-variant/60 hover:border-primary/50 font-label text-label-sm text-on-surface shrink-0"
          >
            Choose Folder
          </button>
        </div>
      </section>

      {/* App Info */}
      <section className="glass-panel border border-outline-variant/45 rounded-lg p-5 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex flex-col">
          <span className="font-headline text-title-md text-on-surface">
            SYNERGi Shift v{systemInfo.version}
          </span>
          <span className="font-body text-body-sm text-on-surface-variant">
            Up to date and ready
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={checkingUpdate}
            onClick={() => void checkForUpdates(true)}
            className="px-3.5 py-1.5 rounded-DEFAULT bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm disabled:opacity-60"
          >
            {checkingUpdate ? 'Checking...' : 'Check Updates'}
          </button>
          {confirmReset ? (
            <>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded-DEFAULT bg-surface-container border border-outline-variant/60 font-label text-label-sm text-on-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setConfirmReset(false);
                }}
                className="px-3 py-1.5 rounded-DEFAULT bg-error text-on-error font-label text-label-sm"
              >
                Reset
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-DEFAULT bg-surface-container border border-outline-variant/60 hover:border-error/60 hover:text-error font-label text-label-sm text-on-surface-variant"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset App
            </button>
          )}
        </div>
      </section>

      <footer className="text-center pt-2 pb-4 flex flex-col items-center gap-0.5">
        <span className="font-label text-[12px] text-on-surface-variant">
          Designed and Built by Synergi Group
        </span>
        <span className="font-body text-[11px] text-on-surface-variant/80">
          All Copyrights Reserved @ SynergiShift • Made by Synergi Group
        </span>
      </footer>

      {showFolderModal && (
        <div
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowFolderModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel border border-outline-variant/50 rounded-lg p-6 max-w-md w-full shadow-2xl flex flex-col gap-4 screen-enter"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-on-surface">Downloads Folder</h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowFolderModal(false)}
                className="w-8 h-8 rounded-full hover:bg-surface-container-high flex items-center justify-center"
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
                  pushToast('Downloads folder updated', 'success');
                  setShowFolderModal(false);
                }
                if (e.key === 'Escape') setShowFolderModal(false);
              }}
              className="w-full px-3.5 py-2.5 rounded-DEFAULT bg-surface-container border border-outline-variant/60 focus:border-primary focus:outline-none font-body text-body-md text-on-surface"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowFolderModal(false)}
                className="px-4 py-2 rounded-DEFAULT bg-surface-container border border-outline-variant/60 font-label text-label-sm text-on-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!folderDraft.trim()) return;
                  updateSettings({ downloadFolder: folderDraft.trim() });
                  pushToast('Downloads folder updated', 'success');
                  setShowFolderModal(false);
                }}
                className="px-5 py-2 rounded-DEFAULT bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
