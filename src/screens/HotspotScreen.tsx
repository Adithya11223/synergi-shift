import React from 'react';
import {
  ArrowLeft,
  Radio,
  MessageCircle,
  Music,
  Camera,
  Phone,
  Globe,
  MessageSquare,
  ExternalLink,
  Smartphone,
  Signal,
} from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';

interface RealPhoneApp {
  id: string;
  name: string;
  subtitle: string;
  packageName: string;
  action: 'mirror' | 'webcam';
  icon: 'whatsapp' | 'spotify' | 'camera' | 'phone' | 'messages' | 'chrome';
  accent: 'secondary' | 'primary';
}

const REAL_APPS: RealPhoneApp[] = [
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    subtitle: 'Opens real WhatsApp in live mirror window',
    packageName: 'com.whatsapp',
    action: 'mirror',
    icon: 'whatsapp',
    accent: 'secondary',
  },
  {
    id: 'spotify',
    name: 'Spotify',
    subtitle: 'Opens real Spotify on your phone + audio',
    packageName: 'com.spotify.music',
    action: 'mirror',
    icon: 'spotify',
    accent: 'secondary',
  },
  {
    id: 'camera',
    name: 'Pro Camera',
    subtitle: 'Opens live Camera Sharing webcam stream',
    packageName: 'camera',
    action: 'webcam',
    icon: 'camera',
    accent: 'primary',
  },
  {
    id: 'phone',
    name: 'Phone',
    subtitle: 'Opens dialer inside live mirror window',
    packageName: 'phone',
    action: 'mirror',
    icon: 'phone',
    accent: 'primary',
  },
  {
    id: 'messages',
    name: 'Messages',
    subtitle: 'Opens SMS app inside live mirror window',
    packageName: 'messages',
    action: 'mirror',
    icon: 'messages',
    accent: 'secondary',
  },
  {
    id: 'chrome',
    name: 'Chrome',
    subtitle: 'Opens browser inside live mirror window',
    packageName: 'com.android.chrome',
    action: 'mirror',
    icon: 'chrome',
    accent: 'primary',
  },
];

export const HotspotScreen: React.FC = () => {
  const { activeDevice, navigate, pushToast, systemInfo } = useSynergi();

  const bars = Math.max(0, Math.min(4, activeDevice?.signalBars ?? 0));
  const netLabel = activeDevice?.networkType || (activeDevice ? 'Connected' : 'No phone');

  const sendPhoneCommand = async (type: string, payload: Record<string, unknown>) => {
    const port = systemInfo.serverPort || 47820;
    const res = await fetch(`http://127.0.0.1:${port}/api/push`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type, payload }),
    });
    return res.json().catch(() => ({ ok: false, delivered: 0 }));
  };

  const handleOpenHotspotSettings = async () => {
    if (!activeDevice) {
      pushToast('Connect your phone first to open Hotspot settings.', 'error');
      return;
    }
    const r = await sendPhoneCommand('open-hotspot-settings', {});
    if (r.ok && r.delivered > 0) {
      pushToast(`Opened Hotspot & Tethering settings on ${activeDevice.name}.`, 'success');
    } else {
      pushToast(`Could not reach ${activeDevice.name}. Keep SYNERGi Shift open on your phone.`, 'error');
    }
  };

  const handleLaunchApp = async (app: RealPhoneApp) => {
    if (!activeDevice) {
      pushToast('Connect your phone first to launch apps.', 'error');
      return;
    }
    if (app.action === 'webcam') {
      navigate('webcam');
      pushToast(`Open Continuity Camera on ${activeDevice.name} to stream live video.`, 'info');
      return;
    }
    const r = await sendPhoneCommand('launch-app', {
      packageName: app.packageName,
      appName: app.name,
    });
    if (r.ok && r.delivered > 0) {
      pushToast(`Launching ${app.name} on ${activeDevice.name}...`, 'success');
    } else {
      pushToast(`Could not reach ${activeDevice.name}.`, 'error');
    }
    if (window.synergi?.openFloatingMirror) {
      await window.synergi.openFloatingMirror();
    } else {
      navigate('mirror');
    }
  };

  const renderIcon = (icon: RealPhoneApp['icon']) => {
    switch (icon) {
      case 'whatsapp':
        return <MessageCircle className="w-[22px] h-[22px]" />;
      case 'spotify':
        return <Music className="w-[22px] h-[22px]" />;
      case 'camera':
        return <Camera className="w-[22px] h-[22px]" />;
      case 'phone':
        return <Phone className="w-[22px] h-[22px]" />;
      case 'messages':
        return <MessageSquare className="w-[22px] h-[22px]" />;
      case 'chrome':
        return <Globe className="w-[22px] h-[22px]" />;
    }
  };

  return (
    <div className="flex flex-col gap-gutter-xl max-w-5xl w-full">
      <header className="flex items-center gap-gutter-md">
        <button
          type="button"
          aria-label="Back to Screen Mirror"
          onClick={() => navigate('mirror')}
          className="w-10 h-10 rounded-full bg-surface-container border border-outline-variant text-on-surface flex items-center justify-center hover:border-primary transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex flex-col">
          <h1 className="font-headline text-headline-lg text-on-surface">Hotspot &amp; Launch Phone Apps</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Use your phone&apos;s live hotspot (auto-reconnects instantly) and launch real Android apps in a floating mirror window.
          </p>
        </div>
      </header>

      {/* Real Hotspot Status Card */}
      <section className="glass-panel border border-outline-variant rounded-xl p-gutter-xl flex items-center justify-between gap-gutter-lg flex-wrap">
        <div className="flex items-center gap-gutter-lg">
          <div
            className={`w-14 h-14 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              activeDevice
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-surface-container-low text-on-surface-variant'
            }`}
          >
            <Radio className="w-7 h-7" />
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-headline text-headline-md text-on-surface">
                {activeDevice ? `${activeDevice.name} Hotspot` : 'No Phone Connected'}
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                  activeDevice
                    ? 'bg-secondary text-on-secondary'
                    : 'bg-surface-container-low text-on-surface-variant border border-outline-variant'
                }`}
              >
                {activeDevice ? 'Ready' : 'Offline'}
              </span>
            </div>
            <div className="flex items-center gap-3 text-body-sm text-on-surface-variant flex-wrap">
              <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm">
                <Signal className="w-3.5 h-3.5 text-secondary" />
                {activeDevice ? `${netLabel} • ${bars}/4 Bars` : 'Waiting for phone connection'}
              </span>
              {activeDevice && (
                <span className="font-body text-[12px]">
                  Turn on your phone hotspot &amp; connect laptop Wi-Fi — SYNERGi Shift reconnects automatically.
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleOpenHotspotSettings()}
          disabled={!activeDevice}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-primary-container hover:bg-primary disabled:opacity-45 text-on-primary-container font-label text-label-lg transition-colors shrink-0"
        >
          <ExternalLink className="w-4 h-4" />
          Open Hotspot Settings on Phone
        </button>
      </section>

      {/* Real Phone App Launcher */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="font-headline text-title-lg text-on-surface">Launch Phone Apps on Desktop</h2>
          <span className="inline-flex items-center gap-1.5 text-[12px] text-on-surface-variant">
            <Smartphone className="w-3.5 h-3.5" />
            Opens the real app on your phone inside Screen Mirror
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
          {REAL_APPS.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => void handleLaunchApp(app)}
              className="glass-panel border border-outline-variant hover:border-primary rounded-xl p-gutter-lg flex items-center gap-gutter-md text-left transition-colors"
            >
              <div
                className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
                  app.accent === 'secondary'
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'bg-surface-container-low text-primary'
                }`}
              >
                {renderIcon(app.icon)}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-title-md text-on-surface">{app.name}</span>
                <span className="font-body text-body-sm text-on-surface-variant truncate">{app.subtitle}</span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
