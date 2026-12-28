import React, { useState } from 'react';
import {
  ArrowUpDown,
  Bell,
  Activity,
  Radio,
  Smartphone,
  FolderOpen,
  Images,
  ClipboardPaste,
  FileText,
  ExternalLink,
  Check,
  Copy,
  RefreshCw,
} from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';
import { QrCodeSvg } from '../components/QrCodeSvg';

export const ConnectScreen: React.FC = () => {
  const {
    systemInfo,
    devices,
    activeDevice,
    connectDevice,
    unpairDevice,
    refreshPin,
    copyPin,
    copyTextToClipboard,
    openCompanionPreview,
    lanConnected,
    navigate,
    activeTransfersCount,
    unreadNotificationsCount,
  } = useSynergi();

  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showQrOverride, setShowQrOverride] = useState(false);

  const handleCopyUrl = async () => {
    await copyTextToClipboard(systemInfo.companionUrl, 'Companion URL copied');
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <div className="flex flex-col gap-gutter-xl max-w-6xl w-full">
      {/* Top Workspace Header */}
      <header className="flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-on-surface">Connect &amp; Pair Devices</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Scan with SYNERGi Shift on Android or select a paired device on your local Wi-Fi 6 network.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm flex-wrap">
          <button
            type="button"
            onClick={() => navigate('transfers')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container border border-outline-variant hover:border-primary font-label text-label-lg text-on-surface transition-colors"
          >
            <ArrowUpDown className="w-[18px] h-[18px] text-primary" />
            <span>Transfers</span>
            {activeTransfersCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-mono text-[11px] leading-none tabular-nums">
                {activeTransfersCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('notifications')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container border border-outline-variant hover:border-primary font-label text-label-lg text-on-surface transition-colors"
          >
            <Bell className="w-[18px] h-[18px] text-primary" />
            <span>Notifications</span>
            {unreadNotificationsCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-mono text-[11px] leading-none tabular-nums">
                {unreadNotificationsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('diagnostics')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container border border-outline-variant hover:border-primary font-label text-label-lg text-on-surface transition-colors"
          >
            <Activity className="w-[18px] h-[18px] text-secondary" />
            <span>Diagnostics</span>
          </button>
        </div>
      </header>

      {/* Two-Column Liquid Glass Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left Column: Known Device Status (like Wi-Fi) OR QR Pairing Card */}
        <section className="lg:col-span-6 glass-panel border border-outline-variant rounded-xl p-gutter-xl flex flex-col items-center text-center gap-gutter-lg shadow-[0_20px_50px_rgba(11,28,48,0.08)]">
          {activeDevice && !showQrOverride ? (
            <>
              <div className="inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-full bg-secondary-container border border-secondary/35">
                <span className="w-2 h-2 rounded-full bg-secondary live-dot" />
                <span className="font-mono text-mono-sm text-on-secondary-container tabular-nums">
                  Known Device • Connected on Wi-Fi
                </span>
              </div>

              <div className="w-20 h-20 rounded-2xl bg-secondary-container/80 border border-secondary/35 text-on-secondary-container flex items-center justify-center">
                <Smartphone className="w-10 h-10" />
              </div>

              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-lg text-on-surface">{activeDevice.name}</h2>
                <p className="font-mono text-mono-sm text-on-surface-variant">
                  {activeDevice.ip} • {activeDevice.link} • {activeDevice.battery != null ? `${activeDevice.battery}%${activeDevice.charging ? '⚡' : ''} Battery` : '--%'}
                </p>
                <p className="font-body text-body-sm text-on-surface-variant max-w-sm mt-1">
                  Automatically remembered like Wi-Fi. No need to scan the QR code again unless you forget this device.
                </p>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap justify-center w-full">
                <button
                  type="button"
                  onClick={() => navigate('files')}
                  className="flex-1 min-w-[140px] px-5 py-2.5 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-lg transition-colors"
                >
                  Browse Phone Files
                </button>
                <button
                  type="button"
                  onClick={() => navigate('mirror')}
                  className="flex-1 min-w-[140px] px-5 py-2.5 rounded-full bg-surface-container border border-outline-variant hover:border-primary text-on-surface font-label text-label-lg transition-colors"
                >
                  Screen Mirror
                </button>
              </div>

              <div className="w-full pt-2 border-t border-outline-variant flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => unpairDevice(activeDevice.id)}
                  className="px-4 py-1.5 rounded-full border border-error/40 text-error hover:bg-error-container font-label text-label-sm transition-colors"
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
              <div className="inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-full bg-secondary-container border border-secondary/35">
                <span className="w-2 h-2 rounded-full bg-secondary live-dot" />
                <span className="font-mono text-mono-sm text-on-secondary-container tabular-nums">
                  {systemInfo.localIp} • {systemInfo.wifiName}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-md text-on-surface">Scan QR Code to Link</h2>
                <p className="font-body text-body-sm text-on-surface-variant text-pretty max-w-sm">
                  Open SYNERGi Shift on your Android phone (or any mobile camera) and scan this live LAN pairing code.
                </p>
              </div>

              {/* Crisp White QR Code Frame */}
              <div className="p-5 bg-surface-container rounded-xl border-2 border-primary/25 shadow-[0_8px_24px_rgba(0,78,159,0.08)]">
                <QrCodeSvg value={systemInfo.companionUrl} size={188} />
              </div>

              {/* Companion Link pill */}
              <div className="flex items-center gap-2 max-w-full flex-wrap justify-center">
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant hover:border-primary font-mono text-[12px] text-on-surface-variant hover:text-primary transition-colors max-w-full"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{systemInfo.companionUrl}</span>
                  {copiedUrl ? <Check className="w-3.5 h-3.5 text-secondary shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                </button>
                {lanConnected && (
                  <button
                    type="button"
                    onClick={openCompanionPreview}
                    className="px-3 py-1 rounded-full bg-secondary-container/70 border border-secondary/30 font-label text-[11px] text-on-secondary-container hover:bg-secondary-container transition-colors"
                  >
                    Open Companion
                  </button>
                )}
              </div>

              {/* PIN & Actions */}
              <div className="w-full bg-surface-container-low border border-outline-variant rounded-lg p-gutter-md flex items-center justify-between gap-gutter-md flex-wrap">
                <div className="flex items-center gap-gutter-sm">
                  <Radio className="w-[18px] h-[18px] text-secondary" />
                  <span className="font-mono text-mono-md text-on-surface tabular-nums">
                    PIN: {systemInfo.pin}
                  </span>
                </div>
                <div className="flex items-center gap-gutter-xs">
                  <button
                    type="button"
                    onClick={copyPin}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy PIN
                  </button>
                  <button
                    type="button"
                    onClick={refreshPin}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Refresh QR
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

        {/* Right Column: Paired Devices & Quick Launch */}
        <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
          {/* Paired & Nearby Devices */}
          <section className="glass-panel border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md shadow-[0_12px_32px_rgba(11,28,48,0.05)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-on-surface">Paired &amp; Nearby Phones</h2>
              <button
                type="button"
                onClick={() => navigate('settings')}
                className="font-label text-label-sm text-primary hover:underline"
              >
                Manage
              </button>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {devices.length === 0 ? (
                <div className="rounded-lg bg-surface-container-low border border-dashed border-outline-variant p-6 text-center flex flex-col items-center gap-2">
                  <Smartphone className="w-6 h-6 text-on-surface-variant" />
                  <span className="font-headline text-title-md text-on-surface">No phones connected yet</span>
                  <span className="font-body text-body-sm text-on-surface-variant max-w-xs">
                    Scan the QR code on the left with the SYNERGi Shift Android app (or click Open Companion) to link your real device.
                  </span>
                </div>
              ) : (
                devices.map((device) => {
                  const isActive = device.status === 'active';
                  return (
                    <div
                      key={device.id}
                      className={`rounded-lg p-gutter-md flex items-center justify-between gap-gutter-md border transition-colors ${
                        isActive
                          ? 'bg-surface-container-high border-secondary/40'
                          : 'bg-surface-container-low border-outline-variant'
                      }`}
                    >
                      <div className="flex items-center gap-gutter-md min-w-0">
                        <div
                          className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
                            isActive
                              ? 'bg-secondary-container text-on-secondary-container'
                              : 'bg-surface-container border border-outline-variant text-on-surface-variant'
                          }`}
                        >
                          <Smartphone className="w-[22px] h-[22px]" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-headline text-title-md text-on-surface truncate">
                              {device.name}
                            </span>
                            {isActive && (
                              <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
                                Active
                              </span>
                            )}
                            {device.status === 'offline' && (
                              <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container font-label text-label-sm">
                                Unpaired
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums truncate">
                            {isActive
                              ? `${device.ip} • ${device.battery != null ? `${device.battery}%${device.charging ? '⚡' : ''} Battery` : '--%'}`
                              : `${device.status === 'offline' ? 'Tap Connect to re-link' : 'Ready on Wi-Fi'} • ${device.lastSeen}`}
                          </span>
                        </div>
                      </div>
                      {isActive ? (
                        <button
                          type="button"
                          onClick={() => navigate('mirror')}
                          className="px-3.5 py-1.5 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm transition-colors shrink-0"
                        >
                          Mirror
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => connectDevice(device.id)}
                          className="px-3.5 py-1.5 rounded-full bg-surface-container border border-outline-variant hover:border-primary text-on-surface font-label text-label-sm transition-colors shrink-0"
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

          {/* Continuity Capabilities */}
          <section className="glass-panel border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md shadow-[0_12px_32px_rgba(11,28,48,0.05)]">
            <h2 className="font-headline text-title-lg text-on-surface">Active Continuity Channels</h2>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => navigate('files')}
                className="p-gutter-md rounded-lg bg-surface-container-low border border-outline-variant hover:border-primary flex items-center gap-gutter-sm transition-colors text-left"
              >
                <FolderOpen className="w-5 h-5 text-primary shrink-0" />
                <span className="font-label text-label-lg text-on-surface">Phone Explorer</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('gallery')}
                className="p-gutter-md rounded-lg bg-surface-container-low border border-outline-variant hover:border-primary flex items-center gap-gutter-sm transition-colors text-left"
              >
                <Images className="w-5 h-5 text-primary shrink-0" />
                <span className="font-label text-label-lg text-on-surface">Instant Gallery</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('clipboard')}
                className="p-gutter-md rounded-lg bg-surface-container-low border border-outline-variant hover:border-primary flex items-center gap-gutter-sm transition-colors text-left"
              >
                <ClipboardPaste className="w-5 h-5 text-primary shrink-0" />
                <span className="font-label text-label-lg text-on-surface">Super Clipboard</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('notes')}
                className="p-gutter-md rounded-lg bg-surface-container-low border border-outline-variant hover:border-primary flex items-center gap-gutter-sm transition-colors text-left"
              >
                <FileText className="w-5 h-5 text-primary shrink-0" />
                <span className="font-label text-label-lg text-on-surface">Synced Notes</span>
              </button>
            </div>
          </section>

          {/* Local Windows Companion Notice */}
          <section className="glass-panel border border-outline-variant rounded-xl px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-on-surface">
                {window.synergi?.isElectron
                  ? 'Native Desktop App Active'
                  : lanConnected
                    ? 'LAN Companion Server Live'
                    : 'Web Preview Mode'}
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                {window.synergi?.isElectron || lanConnected
                  ? `Listening on ${systemInfo.localIp}:${systemInfo.serverPort} • ${systemInfo.connectedCount ?? 0} live phone${(systemInfo.connectedCount ?? 0) === 1 ? '' : 's'} connected`
                  : `Run Windows app or "npm run server" to pair a real Android phone on ${systemInfo.localIp}`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('settings')}
              className="px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface shrink-0"
            >
              Details
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
