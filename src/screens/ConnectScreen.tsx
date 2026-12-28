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
import { resolvePhoneModelImage } from '../data/phoneModels';

const SignalBars: React.FC<{ bars: number | null | undefined; label?: string }> = ({ bars, label }) => {
  const active = bars == null ? 0 : Math.max(0, Math.min(4, bars));
  const heights = [5, 8, 11, 14];
  return (
    <div className="inline-flex items-center gap-1.5" title="Mobile signal strength">
      <div className="flex items-end gap-[2px] h-[14px]">
        {heights.map((h, i) => (
          <span
            key={h}
            style={{ height: h }}
            className={`w-[3px] rounded-[1px] transition-colors ${
              i < active ? 'bg-secondary' : 'bg-outline-variant/60'
            }`}
          />
        ))}
      </div>
      {label ? (
        <span className="font-body text-[12px] text-on-surface-variant">{label}</span>
      ) : (
        <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">{active}/4</span>
      )}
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

  const activePhoneAsset = activeDevice
    ? resolvePhoneModelImage(activeDevice.name, activeDevice.model, activeDevice.manufacturer)
    : null;

  return (
    <div className="flex flex-col gap-7 max-w-6xl w-full">
      {/* Header — clean, calm, human copy */}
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
        {/* Left: Connected Phone Card with REAL MODEL PNG + Battery + Signal OR QR Pairing Card */}
        <section className="lg:col-span-6 glass-panel border border-outline-variant/45 rounded-lg p-7 flex flex-col items-center text-center gap-5">
          {activeDevice && !showQrOverride && activePhoneAsset ? (
            <>
              <div className="w-full flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
                  <span className="w-2 h-2 rounded-full bg-secondary live-dot" />
                  Connected
                </div>

                {/* Live Battery + Mobile Signal Range */}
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

              {/* Exact Phone Model Studio PNG Render */}
              <div className="w-full flex items-center justify-center py-2">
                <div className="w-40 h-52 rounded-xl bg-white flex items-center justify-center p-2 shadow-[0_14px_34px_rgba(0,0,0,0.08)] border border-outline-variant/30 spring-card overflow-hidden">
                  <img
                    src={activePhoneAsset.src}
                    alt={activeDevice.name}
                    className="w-full h-full object-contain select-none"
                    draggable={false}
                  />
                </div>
              </div>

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

        {/* Right Column: Your Phones (with model PNG thumbs!) & Quick Access */}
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
                  const modelAsset = resolvePhoneModelImage(device.name, device.model, device.manufacturer);
                  return (
                    <div
                      key={device.id}
                      className={`rounded-md p-3 flex items-center justify-between gap-3 border spring-card ${
                        isActive
                          ? 'bg-surface-container border-secondary/40'
                          : 'bg-surface-container-low/60 border-outline-variant/35'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-12 rounded-[9px] bg-white border border-outline-variant/35 flex items-center justify-center p-1 shrink-0 overflow-hidden shadow-sm">
                          <img
                            src={modelAsset.src}
                            alt={device.name}
                            className="w-full h-full object-contain select-none"
                            draggable={false}
                          />
                        </div>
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
