import React from 'react';
import {
  ArrowLeftRight,
  QrCode,
  FolderOpen,
  Images,
  Smartphone,
  ClipboardPaste,
  FileText,
  Download,
} from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';
import type { ScreenRoute } from '../types';

const NAV_ITEMS: Array<{ route: ScreenRoute; label: string; icon: React.FC<{ className?: string }>; matches: ScreenRoute[] }> = [
  { route: 'connect', label: 'Home / Connect', icon: QrCode, matches: ['connect', 'diagnostics'] },
  { route: 'files', label: 'Phone Files', icon: FolderOpen, matches: ['files', 'transfers'] },
  { route: 'gallery', label: 'Gallery', icon: Images, matches: ['gallery', 'photo-preview'] },
  { route: 'mirror', label: 'Screen Mirror', icon: Smartphone, matches: ['mirror', 'webcam', 'hotspot', 'notifications'] },
  { route: 'clipboard', label: 'Super Clipboard', icon: ClipboardPaste, matches: ['clipboard'] },
  { route: 'notes', label: 'Notes', icon: FileText, matches: ['notes'] },
  { route: 'versions', label: 'Versions & Downloads', icon: Download, matches: ['versions'] },
];

export const Sidebar: React.FC = () => {
  const { route, navigate, activeDevice, activeTransfersCount, unreadNotificationsCount, systemInfo } = useSynergi();

  const isElectron = Boolean(window.synergi?.isElectron);

  return (
    <aside className="w-64 h-full glass-sidebar border-r border-outline-variant flex flex-col justify-between p-gutter-lg shrink-0 select-none">
      <div className="flex flex-col gap-gutter-xl">
        {/* macOS traffic light spacer when running in hidden titlebar Electron mode */}
        {isElectron && window.synergi?.platform === 'darwin' && <div className="h-4 app-drag -mx-4 -mt-4" />}

        {/* Brand Header */}
        <button
          type="button"
          onClick={() => navigate('connect')}
          className="flex items-center gap-gutter-md px-gutter-sm pt-gutter-xs text-left group app-no-drag"
        >
          <div className="w-9 h-9 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(0,102,204,0.22)] group-hover:bg-primary transition-colors">
            <ArrowLeftRight className="w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-title-lg text-on-surface leading-tight">SYNERGi Shift</span>
            <span className="font-mono text-mono-sm text-on-surface-variant">
              Desktop v{systemInfo.version}
            </span>
          </div>
        </button>

        {/* 6 Primary Navigation Tabs */}
        <nav aria-label="Sidebar Navigation" className="flex flex-col gap-gutter-xs">
          {NAV_ITEMS.map(({ route: itemRoute, label, icon: Icon, matches }) => {
            const active = matches.includes(route);
            return (
              <button
                key={itemRoute}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => navigate(itemRoute)}
                className={`w-full flex items-center justify-between gap-gutter-md px-gutter-md py-2.5 rounded-lg font-label text-label-lg transition-all duration-150 ${
                  active
                    ? 'bg-primary-container text-on-primary-container shadow-[0_6px_16px_rgba(0,102,204,0.2)]'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container/90'
                }`}
              >
                <span className="flex items-center gap-gutter-md min-w-0">
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="truncate">{label}</span>
                </span>
                {itemRoute === 'files' && activeTransfersCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full font-mono text-[11px] leading-none tabular-nums ${
                      active
                        ? 'bg-white/25 text-white'
                        : 'bg-secondary-container text-on-secondary-container'
                    }`}
                  >
                    {activeTransfersCount}
                  </span>
                )}
                {itemRoute === 'mirror' && unreadNotificationsCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full font-mono text-[11px] leading-none tabular-nums ${
                      active
                        ? 'bg-white/25 text-white'
                        : 'bg-primary/10 text-primary'
                    }`}
                  >
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Pinned Phone Status Card */}
      <button
        type="button"
        onClick={() => navigate('settings')}
        aria-current={route === 'settings' ? 'page' : undefined}
        className={`w-full text-left rounded-lg p-gutter-md flex items-center gap-gutter-md transition-colors border ${
          route === 'settings'
            ? 'bg-surface-container border-primary/50 shadow-sm'
            : 'bg-surface-container-high border-outline-variant hover:border-primary/50'
        }`}
      >
        <div
          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border ${
            route === 'settings'
              ? 'bg-primary-container border-primary/20 text-on-primary-container'
              : activeDevice
                ? 'bg-surface-container border-outline-variant text-secondary'
                : 'bg-surface-container border-outline-variant text-on-surface-variant'
          }`}
        >
          <Smartphone className="w-5 h-5" />
        </div>
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                activeDevice ? 'bg-secondary live-dot' : 'bg-outline'
              }`}
            />
            <span className="font-headline text-title-md text-on-surface truncate">
              {activeDevice ? activeDevice.name : 'No Phone Connected'}
            </span>
          </div>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums truncate">
            {activeDevice
              ? `${activeDevice.link} • ${activeDevice.battery != null ? `${activeDevice.battery}%${activeDevice.charging ? '⚡' : ''}` : '--%'}`
              : 'Click to pair phone'}
          </span>
        </div>
      </button>
    </aside>
  );
};
