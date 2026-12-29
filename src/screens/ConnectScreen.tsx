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
  Zap,
  Wifi,
  Signal,
  Bluetooth,
  MapPin,
  Radio,
  Flashlight,
  Volume2,
  Plane,
  SlidersHorizontal,
  BellRing,
} from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';
import { QrCodeSvg } from '../components/QrCodeSvg';

/** Filled horizontal battery capsule matching live percentage (green/amber/red). */
const BatteryPill: React.FC<{ level: number | null; charging?: boolean }> = ({ level, charging }) => {
  const pct = level == null ? 0 : Math.max(0, Math.min(100, Math.round(level)));
  const fillClass =
    level == null
      ? 'bg-outline-variant/50'
      : pct <= 20
        ? 'bg-error'
        : pct <= 40
          ? 'bg-amber-400'
          : 'bg-secondary';

  return (
    <div className="inline-flex items-center gap-1.5" title={level != null ? `${pct}% battery${charging ? ' (Charging)' : ''}` : 'Battery unknown'}>
      <div className="relative inline-flex items-center">
        {/* Battery body */}
        <div className="w-[24px] h-[12px] rounded-[3.5px] border border-on-surface-variant/75 p-[1.5px] flex items-center bg-transparent">
          <div
            style={{ width: `${pct}%` }}
            className={`h-full rounded-[1.5px] transition-all duration-300 ${fillClass}`}
          />
        </div>
        {/* Positive terminal nub */}
        <span className="w-[2px] h-[5px] rounded-r-[1px] bg-on-surface-variant/75 ml-[1px]" />
      </div>
      {charging && <Zap className="w-3 h-3 text-secondary fill-secondary -ml-0.5" />}
      <span className="font-mono text-[12px] text-on-surface tabular-nums">
        {level != null ? `${pct}%` : '--%'}
      </span>
    </div>
  );
};

/** Crisp signal bars + network type (5G / 4G / Wi-Fi). */
const SignalBars: React.FC<{ bars: number | null | undefined; label?: string }> = ({ bars, label }) => {
  const hasRealSignal = typeof bars === 'number' && bars >= 0;
  const active = hasRealSignal ? Math.max(0, Math.min(4, bars)) : 0;
  const heights = [4.5, 7.5, 10.5, 13.5];

  return (
    <div
      className="inline-flex items-center gap-1.5"
      title={hasRealSignal ? `${label || 'Signal'} ${active}/4` : 'Install latest phone app for live 5G signal'}
    >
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
 * Precise flagship front-facing Android phone illustration (9:19.5 aspect ratio)
 * with slim titanium frame, accurately scaled punch-hole camera, vibrant aurora
 * wallpaper, and transparent surroundings for seamless Light & Dark modes.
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
      <div className="w-[30px] h-[64px] rounded-[7px] bg-gradient-to-b from-[#33444D] via-[#121B20] to-[#1E2A31] p-[2px] shadow-[0_6px_14px_rgba(0,0,0,0.32)] ring-1 ring-white/15 shrink-0">
        <div
          className="w-full h-full rounded-[5px] relative overflow-hidden"
          style={{
            background:
              'radial-gradient(circle at 26% 20%, rgba(110,231,183,0.9), transparent 55%), radial-gradient(circle at 78% 76%, rgba(56,189,248,0.88), transparent 58%), linear-gradient(160deg, #0D474D 0%, #091B22 52%, #154E63 100%)',
          }}
        >
          {/* Tiny proportional punch-hole camera */}
          <span className="w-[2.5px] h-[2.5px] rounded-full bg-black/95 absolute top-[2.5px] left-1/2 -translate-x-1/2" />
          <div className="absolute bottom-[3px] left-1/2 -translate-x-1/2 w-[11px] h-[1.5px] rounded-full bg-white/60" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-center py-2 spring-card">
      {/* Subtle ambient glow behind phone */}
      <div
        aria-hidden="true"
        className="absolute w-44 h-72 rounded-full blur-3xl opacity-30 pointer-events-none"
        style={{ background: 'linear-gradient(160deg, #2DD4BF, #38BDF8)' }}
      />
      {/* Precise 9:19.5 metallic flagship bezel */}
      <div className="relative w-[124px] h-[264px] lg:w-[154px] lg:h-[328px] rounded-[26px] lg:rounded-[30px] bg-gradient-to-b from-[#394A54] via-[#131C22] to-[#23313A] p-[3.5px] shadow-[0_26px_54px_rgba(0,0,0,0.44),0_0_0_1px_rgba(255,255,255,0.18)]">
        {/* Crisp Edge-to-Edge Glass Display */}
        <div
          className="w-full h-full rounded-[26.5px] relative overflow-hidden flex flex-col justify-between px-3.5 py-2.5 select-none"
          style={{
            background:
              'radial-gradient(ellipse 98% 62% at 18% 16%, rgba(121, 219, 141, 0.80), transparent 60%), radial-gradient(ellipse 90% 58% at 84% 76%, rgba(56, 189, 248, 0.80), transparent 60%), radial-gradient(ellipse 75% 48% at 48% 50%, rgba(168, 85, 247, 0.36), transparent 65%), linear-gradient(168deg, #061D22 0%, #0A2E36 48%, #071921 100%)',
          }}
        >
          {/* Specular glass reflection sheen */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(128deg, rgba(255,255,255,0.20) 0%, rgba(255,255,255,0.025) 36%, transparent 56%)',
            }}
          />

          {/* Status bar + small accurate punch-hole camera */}
          <div className="relative z-10 flex items-center justify-between text-[8.5px] font-medium text-white/95">
            <span className="tabular-nums">{hh}:{mm}</span>
            <span className="w-[6px] h-[6px] rounded-full bg-black ring-1 ring-white/25 absolute left-1/2 -translate-x-1/2 top-[1px]" />
            <div className="flex items-center gap-1">
              {networkType && <span className="text-[7px] font-bold tracking-tight">{networkType}</span>}
              <div className="flex items-end gap-[1px] h-[7px]">
                {[3, 4.5, 6, 7.5].map((h, i) => (
                  <span
                    key={h}
                    style={{ height: h }}
                    className={`w-[1.5px] rounded-[0.5px] ${
                      signalBars == null ? 'bg-white/35' : i < bars ? 'bg-white' : 'bg-white/28'
                    }`}
                  />
                ))}
              </div>
              <span className="tabular-nums">{battery != null ? `${battery}%` : ''}</span>
            </div>
          </div>

          {/* Lockscreen Clock & Status */}
          <div className="relative z-10 flex flex-col items-center -mt-20">
            <span className="font-headline text-[36px] font-semibold tracking-[-1.2px] text-white leading-none drop-shadow-md tabular-nums">
              {hh}:{mm}
            </span>
            <span className="font-body text-[9.5px] text-white/85 mt-1.5">
              {charging ? 'Charging' : 'Connected'}
            </span>
          </div>

          {/* Frosted Quick Dock + Home Indicator */}
          <div className="relative z-10 flex flex-col items-center gap-2.5 pb-0.5">
            <div className="w-full grid grid-cols-4 gap-2 px-1">
              <div className="h-[22px] rounded-[7px] bg-white/24 backdrop-blur-md border border-white/20" />
              <div className="h-[22px] rounded-[7px] bg-white/18 backdrop-blur-md border border-white/15" />
              <div className="h-[22px] rounded-[7px] bg-white/24 backdrop-blur-md border border-white/20" />
              <div className="h-[22px] rounded-[7px] bg-white/18 backdrop-blur-md border border-white/15" />
            </div>
            <div className="w-12 h-[3px] rounded-full bg-white/75" />
          </div>
        </div>

        {/* Crisp side power & volume rails */}
        <span aria-hidden="true" className="absolute -right-[1.5px] top-16 w-[2px] h-14 rounded-r bg-white/25" />
        <span aria-hidden="true" className="absolute -right-[1.5px] top-[136px] w-[2px] h-8 rounded-r bg-white/25" />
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
    pushToast,
    unreadNotificationsCount,
  } = useSynergi();

  const [showQrOverride, setShowQrOverride] = useState(false);

  const sendQuickControl = async (control: string, label: string, direct = false) => {
    if (!activeDevice) {
      pushToast('Connect your phone first to use Phone Controls.', 'error');
      return;
    }
    const port = systemInfo.serverPort || 47820;
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/push`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'quick-control', payload: { control } }),
      });
      const data = await res.json().catch(() => ({ ok: false, delivered: 0 }));
      if (data.ok && data.delivered > 0) {
        pushToast(
          direct ? `Triggered ${label} on ${activeDevice.name}` : `Opened ${label} panel on ${activeDevice.name}`,
          'success'
        );
      } else {
        pushToast(`Could not reach ${activeDevice.name}.`, 'error');
      }
    } catch {
      pushToast(`Failed to reach ${activeDevice.name}.`, 'error');
    }
  };

  return (
    <div className="flex flex-col gap-7 max-w-6xl w-full mx-auto">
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 glass-panel border border-outline-variant/45 rounded-lg p-5 lg:p-7 flex flex-col items-center text-center gap-4 lg:gap-5">
          {activeDevice && !showQrOverride ? (
            <>
              <div className="w-full flex items-center justify-between gap-2 flex-wrap">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
                  <span className="w-2 h-2 rounded-full bg-secondary live-dot" />
                  Connected
                </div>

                {/* Live Mobile Signal (e.g. 5G + bars) + Filled Battery Bar */}
                <div className="flex items-center gap-3 px-3.5 py-1.5 rounded-full bg-surface-container-low/90 border border-outline-variant/40">
                  <SignalBars bars={activeDevice.signalBars} label={activeDevice.networkType || undefined} />
                  <span className="w-px h-3.5 bg-outline-variant/50" />
                  <BatteryPill level={activeDevice.battery} charging={activeDevice.charging} />
                </div>
              </div>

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
                        <div className="flex flex-col min-w-0 gap-1">
                          <div className="flex items-center gap-2">
                            <span className="font-headline text-title-md text-on-surface truncate">
                              {device.name}
                            </span>
                            {isActive && (
                              <span className="w-2 h-2 rounded-full bg-secondary live-dot shrink-0" />
                            )}
                          </div>
                          {isActive ? (
                            <div className="flex items-center gap-3 flex-wrap">
                              <BatteryPill level={device.battery} charging={device.charging} />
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

          {/* Phone Control Center (Notification Center style quick actions) */}
          <section className="glass-panel border border-outline-variant/45 rounded-lg p-5 sm:p-6 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-headline text-title-lg text-on-surface">Phone Controls</h2>
              <span className="font-body text-[11px] text-on-surface-variant">
                {activeDevice ? activeDevice.name : 'Connect phone'}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {[
                { id: 'wifi', label: 'Wi-Fi', icon: Wifi, direct: false },
                { id: 'mobile-data', label: 'Mobile Data', icon: Signal, direct: false },
                { id: 'bluetooth', label: 'Bluetooth', icon: Bluetooth, direct: false },
                { id: 'location', label: 'Location', icon: MapPin, direct: false },
                { id: 'hotspot', label: 'Hotspot', icon: Radio, direct: false },
                { id: 'airplane', label: 'Airplane', icon: Plane, direct: false },
                { id: 'torch', label: 'Flashlight', icon: Flashlight, direct: true },
                { id: 'ringer', label: 'Sound Mode', icon: Volume2, direct: true },
                { id: 'find-phone', label: 'Find Phone', icon: BellRing, direct: true },
                { id: 'quick-settings', label: 'Shade', icon: SlidersHorizontal, direct: true },
              ].map(({ id, label, icon: Icon, direct }) => (
                <button
                  key={id}
                  type="button"
                  disabled={!activeDevice}
                  onClick={() => void sendQuickControl(id, label, direct)}
                  className="p-3 rounded-md bg-surface-container-low/75 border border-outline-variant/40 hover:border-primary/45 hover:bg-surface-container disabled:opacity-45 flex items-center gap-2.5 text-left min-w-0 spring-card"
                >
                  <div
                    className={`w-8 h-8 rounded-[9px] flex items-center justify-center shrink-0 ${
                      direct
                        ? 'bg-secondary-container text-on-secondary-container'
                        : 'bg-primary-container/12 text-primary'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="font-label text-[12px] text-on-surface truncate">{label}</span>
                </button>
              ))}
            </div>
            <p className="font-body text-[11px] text-on-surface-variant leading-snug">
              Flashlight, Sound Mode, Find Phone &amp; Shade act directly; radios open the phone&apos;s quick panel.
            </p>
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
