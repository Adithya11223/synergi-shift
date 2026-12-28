import React from 'react';
import { ArrowLeft, Radio, MessageCircle, Music, Camera } from 'lucide-react';
import { CAST_APPS } from '../data/seed';
import { useSynergi } from '../context/SynergiContext';

export const HotspotScreen: React.FC = () => {
  const { activeDevice, hotspot, toggleHotspot, navigate, setActiveCastApp } = useSynergi();

  const renderIcon = (icon: string) => {
    if (icon === 'chat') return <MessageCircle className="w-[22px] h-[22px]" />;
    if (icon === 'music') return <Music className="w-[22px] h-[22px]" />;
    return <Camera className="w-[22px] h-[22px]" />;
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
          <h1 className="font-headline text-headline-lg text-on-surface">Instant Hotspot &amp; App Cast</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Share 5G mobile data with one click and launch Android apps in standalone desktop windows.
          </p>
        </div>
      </header>

      {/* Instant Hotspot Card */}
      <section className="glass-panel border border-outline-variant rounded-xl p-gutter-xl flex items-center justify-between gap-gutter-lg flex-wrap">
        <div className="flex items-center gap-gutter-lg">
          <div
            className={`w-14 h-14 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              hotspot.connected
                ? 'bg-secondary text-on-secondary'
                : 'bg-secondary-container text-on-secondary-container'
            }`}
          >
            <Radio className="w-7 h-7" />
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <h2 className="font-headline text-headline-md text-on-surface">
                {activeDevice ? `${activeDevice.name} 5G Instant Hotspot` : '5G Instant Hotspot'}
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                  hotspot.connected
                    ? 'bg-secondary text-on-secondary'
                    : 'bg-secondary-container text-on-secondary-container'
                }`}
              >
                {hotspot.connected ? 'Connected' : 'Ready'}
              </span>
            </div>
            <p className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {hotspot.networkType} • {hotspot.bars} Bars • {hotspot.dataUsedGb.toFixed(2)} GB used today
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={toggleHotspot}
          className={`px-6 py-3 rounded-full font-label text-label-lg transition-colors shrink-0 ${
            hotspot.connected
              ? 'border border-error/50 text-error hover:bg-error-container hover:text-on-error-container'
              : 'bg-primary-container hover:bg-primary text-on-primary-container'
          }`}
        >
          {hotspot.connected ? 'Disconnect Hotspot' : 'Connect Laptop to 5G'}
        </button>
      </section>

      {/* App Cast Launcher */}
      <section className="flex flex-col gap-gutter-md">
        <h2 className="font-headline text-title-lg text-on-surface">Launch Phone Apps in Desktop Windows</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
          {CAST_APPS.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => setActiveCastApp(app.id)}
              className="glass-panel border border-outline-variant hover:border-primary rounded-xl p-gutter-lg flex items-center gap-gutter-md text-left transition-colors"
            >
              <div
                className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
                  app.color === 'secondary'
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'bg-surface-container-low text-primary'
                }`}
              >
                {renderIcon(app.icon)}
              </div>
              <div className="flex flex-col">
                <span className="font-headline text-title-md text-on-surface">{app.name}</span>
                <span className="font-body text-body-sm text-on-surface-variant">{app.subtitle}</span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
