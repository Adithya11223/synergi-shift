import React from 'react';
import {
  ArrowLeftRight,
  Home,
  FolderOpen,
  Images,
  Smartphone,
  ClipboardPaste,
  FileText,
  Download,
  Sun,
  Moon,
} from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';
import { useTheme } from '../context/ThemeContext';
import type { ScreenRoute } from '../types';

const NAV_ITEMS: Array<{ route: ScreenRoute; label: string; icon: React.FC<{ className?: string }>; matches: ScreenRoute[] }> = [
  { route: 'connect', label: 'Home', icon: Home, matches: ['connect', 'diagnostics'] },
  { route: 'files', label: 'Phone Files', icon: FolderOpen, matches: ['files', 'transfers'] },
  { route: 'gallery', label: 'Gallery', icon: Images, matches: ['gallery', 'photo-preview'] },
  { route: 'mirror', label: 'Screen Mirror', icon: Smartphone, matches: ['mirror', 'webcam', 'hotspot', 'notifications'] },
  { route: 'clipboard', label: 'Clipboard', icon: ClipboardPaste, matches: ['clipboard'] },
  { route: 'notes', label: 'Notes', icon: FileText, matches: ['notes'] },
  { route: 'versions', label: 'Updates', icon: Download, matches: ['versions'] },
];

export const Sidebar: React.FC = () => {
  const { route, navigate, activeDevice, activeTransfersCount, unreadNotificationsCount, systemInfo } = useSynergi();
  const { resolvedTheme, setThemeMode } = useTheme();
  const isElectron = Boolean(window.synergi?.isElectron);

  return (
    <aside className="w-[72px] lg:w-[232px] h-full glass-sidebar border-r border-outline-variant/45 flex flex-col justify-between p-2.5 lg:p-4 shrink-0 select-none transition-[width] duration-200">
      <div className="flex flex-col gap-5">
        {isElectron && window.synergi?.platform === 'darwin' && <div className="h-5 app-drag -mx-2.5 lg:-mx-4 -mt-2.5 lg:-mt-4" />}

        {/* Brand Header — keeps original horizontal-arrows SYNERGi Shift icon */}
        <button
          type="button"
          onClick={() => navigate('connect')}
          title="SYNERGi Shift"
          className="flex items-center justify-center lg:justify-start gap-3 px-0 lg:px-2 pt-1 text-left group app-no-drag"
        >
          <div className="w-9 h-9 rounded-[10px] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0 shadow-[0_6px_18px_rgba(27,104,113,0.28)] group-hover:bg-primary group-hover:scale-105 transition-transform">
            <ArrowLeftRight className="w-[18px] h-[18px]" />
          </div>
          <div className="hidden lg:flex flex-col min-w-0">
            <span className="font-headline text-[15px] font-semibold text-on-surface leading-tight truncate">
              SYNERGi Shift
            </span>
            <span className="font-body text-[11px] text-on-surface-variant leading-tight">
              v{systemInfo.version}
            </span>
          </div>
        </button>

        {/* Primary Navigation — auto-collapses cleanly on narrow windows */}
        <nav aria-label="Sidebar Navigation" className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ route: itemRoute, label, icon: Icon, matches }) => {
            const active = matches.includes(route);
            return (
              <button
                key={itemRoute}
                type="button"
                title={label}
                aria-current={active ? 'page' : undefined}
                onClick={() => navigate(itemRoute)}
                className={`relative w-full flex items-center justify-center lg:justify-between gap-2.5 px-0 lg:px-3 py-2.5 lg:py-2 rounded-[10px] font-label text-[13px] ${
                  active
                    ? 'bg-primary-container text-on-primary-container shadow-[0_6px_16px_rgba(27,104,113,0.24)]'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/75'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span className="hidden lg:inline truncate">{label}</span>
                </span>
                {itemRoute === 'files' && activeTransfersCount > 0 && (
                  <span
                    className={`hidden lg:inline px-1.5 py-0.5 rounded-full font-mono text-[10.5px] leading-none tabular-nums ${
                      active ? 'bg-white/25 text-white' : 'bg-secondary-container text-on-secondary-container'
                    }`}
                  >
                    {activeTransfersCount}
                  </span>
                )}
                {itemRoute === 'mirror' && unreadNotificationsCount > 0 && (
                  <span
                    className={`hidden lg:inline px-1.5 py-0.5 rounded-full font-mono text-[10.5px] leading-none tabular-nums ${
                      active ? 'bg-white/25 text-white' : 'bg-primary-container/15 text-primary'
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

      {/* Bottom Controls */}
      <div className="flex flex-col gap-2.5">
        <div
          role="group"
          aria-label="Appearance"
          className="p-1 rounded-full bg-surface-container-high/80 border border-outline-variant/40 grid grid-cols-1 lg:grid-cols-2 gap-1"
        >
          <button
            type="button"
            title="Light Mode"
            onClick={() => setThemeMode('light')}
            className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-full font-label text-[11.5px] ${
              resolvedTheme === 'light'
                ? 'bg-surface-container text-on-surface shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Light</span>
          </button>
          <button
            type="button"
            title="Dark Mode"
            onClick={() => setThemeMode('dark')}
            className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-full font-label text-[11.5px] ${
              resolvedTheme === 'dark'
                ? 'bg-surface-container text-on-surface shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Dark</span>
          </button>
        </div>

        <button
          type="button"
          title={activeDevice ? `${activeDevice.name} • Settings` : 'Settings'}
          onClick={() => navigate('settings')}
          aria-current={route === 'settings' ? 'page' : undefined}
          className={`w-full text-left rounded-[12px] p-2 lg:p-2.5 flex items-center justify-center lg:justify-start gap-2.5 border spring-card ${
            route === 'settings'
              ? 'bg-surface-container border-primary/50 shadow-sm'
              : 'bg-surface-container/75 border-outline-variant/40 hover:border-primary/40'
          }`}
        >
          <div
            className={`w-9 h-9 rounded-[9px] flex items-center justify-center shrink-0 ${
              activeDevice
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-surface-container-high text-on-surface-variant'
            }`}
          >
            <Smartphone className="w-[18px] h-[18px]" />
          </div>
          <div className="hidden lg:flex flex-col min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  activeDevice ? 'bg-secondary live-dot' : 'bg-outline/50'
                }`}
              />
              <span className="font-headline text-[13px] font-semibold text-on-surface truncate">
                {activeDevice ? activeDevice.name : 'No phone'}
              </span>
            </div>
            <span className="font-body text-[11px] text-on-surface-variant tabular-nums truncate">
              {activeDevice
                ? activeDevice.battery != null
                  ? `Connected • ${activeDevice.battery}%${activeDevice.charging ? '⚡' : ''}`
                  : 'Connected'
                : 'Open settings'}
            </span>
          </div>
        </button>
      </div>
    </aside>
  );
};
