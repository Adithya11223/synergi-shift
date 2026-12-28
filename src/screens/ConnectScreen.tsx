import React, { useState } from 'react';
import {
  ArrowUpDown,
  Bell,
  Smartphone,
  FolderOpen,
  Images,
  ClipboardPaste,
  FileText,
  Copy,
  RefreshCw,
  BatteryCharging,
  Battery,
} from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';
import { QrCodeSvg } from '../components/QrCodeSvg';

const SignalBars: React.FC<{ bars: number | null | undefined; label?: string }> = ({ bars, label }) => {
  const hasRealSignal = typeof bars === 'number' && bars >= 0;
  const active = hasRealSignal ? Math.max(0, Math.min(4, bars)) : 0;
  const heights = [5, 8, 11, 14];
  return (
    <div className="inline-flex items-center gap-1.5" title={hasRealSignal ? `${label || 'Signal'} ${active}/4` : 'Update phone app to show live signal'}>
      <div className="flex items-end gap-[2px] h-[14px]">
        {heights.map((h, i) => (
          <span
            key={h}
            style={{ height: h }}
            className={`w-[3px] rounded-[1px] transition-colors ${
              hasRealSignal && i < active ? 'bg-secondary' : 'bg-outline-variant/45'
            }`}
          />
        ))}
      </div>
      {label ? (
        <span className="font-headline text-[11.5px] font-semibold text-on-surface tracking-tight">{label}</span>
      ) : hasRealSignal ? (
        <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">{active}/4</span>
      ) : null}
    </div>
  );
};

/**
 * Sleek universal front-facing Android smartphone illustration with vibrant
 * built-in wallpaper, punch-hole camera, slim bezel, and live status bar.
 * Transparent surroundings — looks seamless in both Light and Dark mode!
 */
const FrontAndroidPhone: React.FC<{
  battery?: number | null;
  charging?: boolean;
  signalBars?: number | null;
  networkType?: string;
  compact?: boolean;
}> = ({ battery, charging, signalBars, networkType, compact = false }) => {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const bars = typeof signalBars === 'number' && signalBars >= 0 ? Math.min(4, signalBars) : 0;

  if (compact) {
    return (
      <div className="w-[34px] h-[60px] rounded-[9px] bg-[#162026] p-[2.5px] shadow-[0_6px_14px_rgba(0,0,0,0.3)] border border-white/15 shrink-0">
        <div
          className="w-full h-full rounded-[6.5px] relative overflow-hidden"
          style={{
            background:
              'radial-gradient(circle at 28% 22%, #6EE7B7 0%, transparent 52%), radial-gradient(circle at 75% 78%, #38BDF8 0%, transparent 56%), linear-gradient(155deg, #0D474D 0%, #0B1D26 55%, #164E63 100%)',
          }}
        >
          <span className="w-[4px] h-[4px] rounded-full bg-black absolute top-[3px] left-1/2 -translate-x-1/2" />
          <div className="absolute bottom-[4px] left-1/2 -translate-x-1/2 w-[14px] h-[2px] rounded-full bg-white/55" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-center py-2 spring-card">
      {/* Subtle ambient glow behind phone */}
      <div
        aria-hidden="true"
        className="absolute w-36 h-56 rounded-full blur-2xl opacity-35 pointer-events-none"
        style={{ background: 'linear-gradient(160deg, #2DD4BF, #38BDF8)' }}
      />
      {/* Sleek metallic frame */}
      <div className="relative w-[132px] h-[258px] rounded-[28px] bg-gradient-to-b from-[#2B3A42] via-[#121A1F] to-[#1D2830] p-[4px] shadow-[0_24px_48px_rgba(0,0,0,0.38),0_0_0_1px_rgba(255,255,255,0.16)]">
        {/* Glass Screen with Vibrant Aurora Wallpaper */}
        <div
          className="w-full h-full rounded-[24px] relative overflow-hidden flex flex-col justify-between px-3 py-2.5 select-none"
          style={{
            background:
              'radial-gradient(ellipse 95% 65% at 20% 18%, rgba(121, 219, 141, 0.78), transparent 62%), radial-gradient(ellipse 85% 60% at 85% 74%, rgba(56, 189, 248, 0.78), transparent 60%), radial-gradient(ellipse 70% 50% at 50% 48%, rgba(168, 85, 247, 0.42), transparent 65%), linear-gradient(165deg, #061D22 0%, #0A2E36 48%, #071921 100%)',
          }}
        >
          {/* Subtle glass reflection sheen */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(125deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 34%, transparent 55%)',
            }}
          />

          {/* Top Status Bar + Punch-hole camera */}
          <div className="relative z-10 flex items-center justify-between text-[8px] font-medium text-white/90">
            <span className="tabular-nums">{hh}:{mm}</span>
            <span className="w-[7px] h-[7px] rounded-full bg-black ring-1 ring-white/25 absolute left-1/2 -translate-x-1/2" />
            <div className="flex items-center gap-1">
              {networkType && <span className="text-[7px] font-bold">{networkType}</span>}
              <div className="flex items-end gap-[1px] h-[7px]">
                {[3, 4.5, 6, 7.5].map((h, i) => (
                  <span
                    key={h}
                    style={{ height: h }}
                    className={`w-[1.5px] rounded-[0.5px] ${
                      signalBars == null ? 'bg-white/40' : i < bars ? 'bg-white' : 'bg-white/30'
                    }`}
                  />
                ))}
              </div>
              <span className="tabular-nums">{battery != null ? `${battery}%` : ''}</span>
            </div>
          </div>

          {/* Lockscreen Clock & Aesthetic Wallpaper Depth */}
          <div className="relative z-10 flex flex-col items-center -mt-12">
            <span className="font-headline text-[30px] font-semibold tracking-[-1px] text-white leading-none drop-shadow-md tabular-nums">
              {hh}:{mm}
            </span>
            <span className="font-body text-[9px] text-white/80 mt-1">
              {charging ? 'Charging' : 'Connected'}
            </span>
          </div>

          {/* Bottom Dock / Gesture Pill */}
          <div className="relative z-10 flex flex-col items-center gap-2">
            <div className="w-full grid grid-cols-4 gap-1.5 px-1">
              <div className="h-[18px] rounded-[6px] bg-white/25 backdrop-blur-sm border border-white/20" />
              <div className="h-[18px] rounded-[6px] bg-white/20 backdrop-blur-sm border border-white/15" />
              <div className="h-[18px] rounded-[6px] bg-white/25 backdrop-blur-sm border border-white/20" />
              <div className="h-[18px] rounded-[6px] bg-white/20 backdrop-blur-sm border border-white/15" />
            </div>
            <div className="w-10 h-[3px] rounded-full bg-white/75" />
          </div>
        </div>

        {/* Subtle side buttons */}
        <span aria-hidden="true" className="absolute -right-[2px] top-16 w-[2px] h-10 rounded-r bg-white/20" />
        <span aria-hidden="true" className="absolute -right-[2px] top-28 w-[2px] h-6 rounded-r bg-white/20" />
      </div>
    </div>
  );
};

export const ConnectScreen: React.FC = () => {
  const {
    systemInfo,
    devices,
    activeDevice,
    connectDevice,
    unpairDevice,
    refreshPin,
    copyPin,
    navigate,
    activeTransfersCount,
    unreadNotificationsCount,
  } = useSynergi();

  const [showQrOverride, setShowQrOverride] = useState(false);

  return (
    <div className="flex flex-col gap-7 max-w-6xl w-full">
      {/* Header */}
      <header className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-on-surface">Home</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {activeDevice
              ? `${activeDevice.name} is connected and ready.`
              : 'Pair your Android phone to share files, photos, and your screen.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('transfers')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-container border border-outline-variant/50 hover:border-primary/50 font-label text-label-sm text-on-surface shadow-sm"
          >
            <ArrowUpDown className="w-4 h-4 text-primary" />
            <span>Transfers</span>
            {activeTransfersCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-mono text-[10.5px] leading-none tabular-nums">
                {activeTransfersCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('notifications')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-container border border-outline-variant/50 hover:border-primary/50 font-label text-label-sm text-on-surface shadow-sm"
          >
            <Bell className="w-4 h-4 text-primary" />
            <span>Alerts</span>
            {unreadNotificationsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-primary-container/15 text-primary font-mono text-[10.5px] leading-none tabular-nums">
                {unreadNotificationsCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Two-Column Native Desktop Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 glass-panel border border-outline-variant/45 rounded-lg p-7 flex flex-col items-center text-center gap-5">
          {activeDevice && !showQrOverride ? (
            <>
              <div className="w-full flex items-center justify-between gap-2 flex-wrap">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
                  <span className="w-2 h-2 rounded-full bg-secondary live-dot" />
                  Connected
                </div>

                {/* Live Mobile Signal (e.g. 5G + bars) + Battery */}
                <div className="flex items-center gap-3 px-3 py-1 rounded-full bg-surface-container-low/90 border border-outline-variant/40">
                  <SignalBars bars={activeDevice.signalBars} label={activeDevice.networkType || undefined} />
                  <span className="w-px h-3.5 bg-outline-variant/50" />
                  <div className="inline-flex items-center gap-1 font-mono text-[12px] text-on-surface tabular-nums">
                    {activeDevice.charging ? (
                      <BatteryCharging className="w-4 h-4 text-secondary" />
                    ) : (
                      <Battery className="w-4 h-4 text-primary" />
                    )}
                    <span>{activeDevice.battery != null ? `${activeDevice.battery}%` : '--%'}</span>
                  </div>
                </div>
              </div>

              {/* Sleek Universal Front-Facing Android Phone with Wallpaper */}
              <FrontAndroidPhone
                battery={activeDevice.battery}
                charging={activeDevice.charging}
                signalBars={activeDevice.signalBars}
                networkType={activeDevice.networkType}
              />

              <div className="flex flex-col gap-0.5">
                <h2 className="font-headline text-headline-lg text-on-surface">{activeDevice.name}</h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {activeDevice.battery != null
                    ? `${activeDevice.battery}% battery${activeDevice.charging ? ' • Charging' : ''}`
                    : 'Ready to use'}
                </p>
              </div>

              <div className="flex items-center gap-3 flex-wrap justify-center w-full pt-1">
                <button
                  type="button"
                  onClick={() => navigate('mirror')}
                  className="flex-1 min-w-[140px] px-5 py-2.5 rounded-DEFAULT bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-lg shadow-sm"
                >
                  Open Mirror
                </button>
                <button
                  type="button"
                  onClick={() => navigate('files')}
                  className="flex-1 min-w-[140px] px-5 py-2.5 rounded-DEFAULT bg-surface-container border border-outline-variant/60 hover:border-primary/50 text-on-surface font-label text-label-lg"
                >
                  Phone Files
                </button>
              </div>

              <div className="w-full pt-3 border-t border-outline-variant/35 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => unpairDevice(activeDevice.id)}
                  className="px-3.5 py-1.5 rounded-full text-error hover:bg-error-container font-label text-label-sm"
                >
                  Forget Device
                </button>
                <button
                  type="button"
                  onClick={() => setShowQrOverride(true)}
                  className="font-label text-label-sm text-primary hover:underline"
                >
                  Pair another phone
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-high text-on-surface-variant font-label text-label-sm">
                <span className="w-2 h-2 rounded-full bg-secondary live-dot" />
                Ready to pair
              </div>

              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-md text-on-surface">Pair your phone</h2>
                <p className="font-body text-body-sm text-on-surface-variant max-w-xs">
                  Open SYNERGi Shift on your Android phone and scan this code.
                </p>
              </div>

              <div className="p-4 bg-white rounded-lg border border-outline-variant/40 shadow-sm">
                <QrCodeSvg value={systemInfo.companionUrl} size={184} />
              </div>

              <div className="w-full bg-surface-container-low/80 border border-outline-variant/40 rounded-md px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex flex-col items-start">
                  <span className="font-body text-[11px] text-on-surface-variant">Pairing Code</span>
                  <span className="font-mono text-[22px] font-medium tracking-[2px] text-on-surface tabular-nums leading-tight">
                    {systemInfo.pin.replace('-', ' ')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={copyPin}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-DEFAULT bg-surface-container border border-outline-variant/60 hover:border-primary/50 font-label text-label-sm text-on-surface"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy PIN
                  </button>
                  <button
                    type="button"
                    onClick={refreshPin}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-DEFAULT bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    New Code
                  </button>
                </div>
              </div>

              {activeDevice && showQrOverride && (
                <button
                  type="button"
                  onClick={() => setShowQrOverride(false)}
                  className="font-label text-label-sm text-on-surface-variant hover:text-primary"
                >
                  Back to {activeDevice.name}
                </button>
              )}
            </>
          )}
        </section>

        {/* Right Column: Your Phones & Quick Access */}
        <div className="lg:col-span-6 flex flex-col gap-5">
          <section className="glass-panel border border-outline-variant/45 rounded-lg p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-on-surface">Your Phones</h2>
              <button
                type="button"
                onClick={() => navigate('settings')}
                className="font-label text-label-sm text-primary hover:underline"
              >
                Manage
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
              {devices.length === 0 ? (
                <div className="rounded-md bg-surface-container-low/70 border border-dashed border-outline-variant/60 p-6 text-center flex flex-col items-center gap-1.5">
                  <Smartphone className="w-6 h-6 text-on-surface-variant" />
                  <span className="font-headline text-title-md text-on-surface">No paired phones yet</span>
                  <span className="font-body text-body-sm text-on-surface-variant max-w-xs">
                    Scan the QR code to connect your phone.
                  </span>
                </div>
              ) : (
                devices.map((device) => {
                  const isActive = device.status === 'active';
                  return (
                    <div
                      key={device.id}
                      className={`rounded-md p-3 flex items-center justify-between gap-3 border spring-card ${
                        isActive
                          ? 'bg-surface-container border-secondary/40'
                          : 'bg-surface-container-low/60 border-outline-variant/35'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <FrontAndroidPhone
                          compact
                          battery={device.battery}
                          charging={device.charging}
                          signalBars={device.signalBars}
                          networkType={device.networkType}
                        />
                        <div className="flex flex-col min-w-0 gap-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-headline text-title-md text-on-surface truncate">
                              {device.name}
                            </span>
                            {isActive && (
                              <span className="w-2 h-2 rounded-full bg-secondary live-dot shrink-0" />
                            )}
                          </div>
                          {isActive ? (
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                                {device.battery != null
                                  ? `${device.battery}%${device.charging ? '⚡' : ''}`
                                  : 'Connected'}
                              </span>
                              <SignalBars bars={device.signalBars} label={device.networkType || undefined} />
                            </div>
                          ) : (
                            <span className="font-body text-body-sm text-on-surface-variant truncate">
                              {device.status === 'offline' ? 'Offline' : device.lastSeen}
                            </span>
                          )}
                        </div>
                      </div>
                      {isActive ? (
                        <button
                          type="button"
                          onClick={() => navigate('mirror')}
                          className="px-3.5 py-1.5 rounded-DEFAULT bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm shrink-0"
                        >
                          Open Mirror
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => connectDevice(device.id)}
                          className="px-3.5 py-1.5 rounded-DEFAULT bg-surface-container border border-outline-variant/60 hover:border-primary/50 text-on-surface font-label text-label-sm shrink-0"
                        >
                          Connect
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="glass-panel border border-outline-variant/45 rounded-lg p-6 flex flex-col gap-3.5">
            <h2 className="font-headline text-title-lg text-on-surface">Quick Access</h2>
            <div className="grid grid-cols-2 gap-3">
              {[
                { route: 'files' as const, label: 'Phone Files', icon: FolderOpen },
                { route: 'gallery' as const, label: 'Gallery', icon: Images },
                { route: 'clipboard' as const, label: 'Clipboard', icon: ClipboardPaste },
                { route: 'notes' as const, label: 'Notes', icon: FileText },
              ].map(({ route, label, icon: Icon }) => (
                <button
                  key={route}
                  type="button"
                  onClick={() => navigate(route)}
                  className="p-4 rounded-md bg-surface-container-low/75 border border-outline-variant/40 hover:border-primary/45 hover:bg-surface-container flex items-center gap-3 text-left spring-card"
                >
                  <div className="w-9 h-9 rounded-[9px] bg-primary-container/12 text-primary flex items-center justify-center shrink-0">
                    <Icon className="w-[18px] h-[18px]" />
                  </div>
                  <span className="font-label text-label-lg text-on-surface">{label}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
