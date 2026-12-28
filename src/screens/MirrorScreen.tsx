import React, { useEffect, useState } from 'react';
import {
  Wifi,
  Camera,
  MessageCircle,
  Folder,
  Music,
  ArrowLeft,
  Circle,
  Square,
  ScanLine,
  Video,
  Volume2,
  VolumeX,
  RotateCw,
  Pin,
  Speaker,
  Radio,
  ArrowUp,
  ArrowDown,
  Check,
  X,
} from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';
import { resolveDynamicIslandProfile } from '../data/dynamicIsland';

export const MirrorScreen: React.FC = () => {
  const {
    activeDevice,
    navigate,
    notifications,
    settings,
    updateSettings,
    mirrorRotated,
    setMirrorRotated,
    mirrorAudioMuted,
    setMirrorAudioMuted,
    addGallerySnapshot,
    copyImageToClipboard,
    pushToast,
    setActiveCastApp,
    liveStreams,
    liveTransfer,
    transfers,
    cancelTransfer,
  } = useSynergi();

  const liveScreen = liveStreams.screen;
  const islandProfile = resolveDynamicIslandProfile(activeDevice?.name, activeDevice?.model);
  const [islandExpanded, setIslandExpanded] = useState(false);

  // Pick live remote transfer event first, else active local queue transfer
  const activeQueueTransfer = transfers.find((t) => t.status === 'active') ?? null;
  const islandState = liveTransfer
    ? {
        id: null as string | null,
        direction: liveTransfer.direction,
        fileName: liveTransfer.fileName,
        pct: liveTransfer.pct,
        speedMbPs: liveTransfer.speedMbPs,
        status: liveTransfer.status,
        meta: `${liveTransfer.pct}% • ${liveTransfer.speedMbPs} MB/s`,
      }
    : activeQueueTransfer
      ? {
          id: activeQueueTransfer.id,
          direction: activeQueueTransfer.direction === 'phone-to-pc' ? 'receiving' as const : 'sending' as const,
          fileName: activeQueueTransfer.fileName,
          pct: Math.min(100, Math.round((activeQueueTransfer.transferredMb / Math.max(0.1, activeQueueTransfer.totalMb)) * 100)),
          speedMbPs: activeQueueTransfer.speedMbPs,
          status: 'active' as const,
          meta: `${activeQueueTransfer.transferredMb} / ${activeQueueTransfer.totalMb} MB`,
        }
      : null;

  const [phoneClock, setPhoneClock] = useState('14:15');
  const [recentShot, setRecentShot] = useState('./images/clipboard_preview_thumb.jpg');
  const [phoneScreenView, setPhoneScreenView] = useState<'home' | 'gallery' | 'recents'>('home');

  useEffect(() => {
    const updateClock = () => {
      const d = new Date();
      setPhoneClock(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    };
    updateClock();
    const t = window.setInterval(updateClock, 15000);
    return () => window.clearInterval(t);
  }, []);

  const latestNotifs = notifications
    .filter((n) => !n.dismissed && settings.notifFilters[n.app] !== false)
    .slice(0, 2);

  const handleScreenshot = () => {
    if (liveScreen?.dataUrl) {
      setRecentShot(liveScreen.dataUrl);
      addGallerySnapshot(`MirrorShot_${Date.now()}.jpg`, liveScreen.dataUrl);
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 540;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#E8EEF7';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, 64);
      ctx.fillStyle = '#0B1C30';
      ctx.font = 'bold 22px Inter, sans-serif';
      ctx.fillText(phoneClock, 28, 40);
      ctx.fillStyle = '#006C4A';
      ctx.fillText(`${activeDevice?.battery ?? 84}%`, 458, 40);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.drawImage(img, 24, 100, 492, 620);
        const dataUrl = canvas.toDataURL('image/png');
        setRecentShot(dataUrl);
        addGallerySnapshot(`MirrorShot_${Date.now()}.png`, dataUrl);
      };
      img.onerror = () => {
        const shotSrc = './images/synergi_gallery_city.jpg';
        setRecentShot(shotSrc);
        addGallerySnapshot(`MirrorShot_${Date.now()}.jpg`, shotSrc);
      };
      img.src =
        phoneScreenView === 'gallery' ? './images/synergi_gallery_sunset.jpg' : './images/synergi_gallery_city.jpg';
      return;
    }
    const shotSrc = './images/synergi_gallery_city.jpg';
    setRecentShot(shotSrc);
    addGallerySnapshot(`MirrorShot_${Date.now()}.jpg`, shotSrc);
  };

  const handleSaveRecentShot = () => {
    const a = document.createElement('a');
    a.href = recentShot;
    a.download = `SynergiShift_Screenshot_${Date.now()}.${recentShot.startsWith('data:image/png') ? 'png' : 'jpg'}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    pushToast('Saved screenshot to computer', 'success');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-xl min-w-0 h-full items-center">
      {/* Center: Live Android Phone Frame + Floating Control Dock */}
      <section className="xl:col-span-8 flex items-center justify-center gap-gutter-lg py-2">
        {/* Realistic Android Phone Frame */}
        <div
          className={`rounded-[28px] bg-surface border-[5px] border-outline-variant shadow-[0_24px_60px_rgba(11,28,48,0.14)] flex flex-col overflow-hidden relative transition-all duration-300 ${
            mirrorRotated ? 'w-[620px] h-[340px]' : 'w-[340px] h-[690px]'
          }`}
        >
          {/* Phone Status Bar with Auto-Fitted Dynamic Island Camera Cutout */}
          <div className="px-5 py-2.5 flex items-center justify-between bg-surface-container text-on-surface-variant font-mono text-mono-sm tabular-nums border-b border-outline-variant/40 relative min-h-[48px]">
            <span>{phoneClock}</span>

            {islandProfile && islandState ? (
              <button
                type="button"
                onClick={() => setIslandExpanded((v) => !v)}
                style={{
                  width: islandExpanded ? 296 : islandProfile.widthDp,
                  height: islandExpanded ? 88 : islandProfile.heightDp,
                  borderRadius: islandExpanded ? 22 : islandProfile.cornerRadiusDp,
                  top: Math.max(6, Math.round(islandProfile.topDp * 0.72)),
                }}
                className="absolute left-1/2 -translate-x-1/2 z-20 bg-[#0B1C30] text-white border border-white/15 shadow-[0_10px_28px_rgba(11,28,48,0.32)] transition-all duration-200 px-3 flex flex-col justify-center overflow-hidden"
                title={`Auto-fitted for ${islandProfile.label} (${islandProfile.widthDp}×${islandProfile.heightDp}dp • Top ${islandProfile.topDp}dp)`}
              >
                {!islandExpanded ? (
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold">
                      {islandState.status === 'completed' ? (
                        <Check className="w-3.5 h-3.5 text-[#82F5C1]" />
                      ) : islandState.direction === 'receiving' ? (
                        <ArrowDown className="w-3.5 h-3.5 text-[#82F5C1]" />
                      ) : (
                        <ArrowUp className="w-3.5 h-3.5 text-[#58A6FF]" />
                      )}
                      <span className={islandState.status === 'completed' ? 'text-[#82F5C1]' : 'text-white'}>
                        {islandState.pct}%
                      </span>
                    </span>
                    <span
                      style={{
                        width: 12,
                        height: 12,
                      }}
                      className="rounded-full bg-black ring-1 ring-white/15 shrink-0"
                    />
                    <span className="font-mono text-[10px] text-white/85 tabular-nums truncate">
                      {islandState.status === 'completed'
                        ? islandState.direction === 'receiving'
                          ? 'Done'
                          : 'Sent'
                        : `${islandState.speedMbPs} MB/s`}
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5 w-full text-left py-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-headline text-[11px] font-semibold text-white truncate">
                        {islandState.fileName}
                      </span>
                      {islandState.id && (
                        <span
                          role="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            cancelTransfer(islandState.id!);
                            setIslandExpanded(false);
                          }}
                          className="text-white/70 hover:text-white"
                          title="Cancel transfer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          islandState.status === 'completed' ? 'bg-[#82F5C1]' : 'bg-[#0066CC]'
                        }`}
                        style={{ width: `${islandState.pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between font-mono text-[10px] text-white/80 tabular-nums">
                      <span>
                        {islandState.pct}% • {islandState.speedMbPs} MB/s
                      </span>
                      <span>{islandProfile.label}</span>
                    </div>
                  </div>
                )}
              </button>
            ) : (
              <div className="w-3 h-3 rounded-full bg-on-surface/85 ring-2 ring-outline-variant/50" />
            )}

            <div className="flex items-center gap-1.5">
              <Wifi className="w-3.5 h-3.5 text-secondary" />
              <span>{activeDevice?.battery ?? 84}%</span>
            </div>
          </div>

          {/* Standard fallback bar when connected phone does NOT support Dynamic Island */}
          {!islandProfile && islandState && (
            <div className="px-4 py-1.5 bg-primary/10 border-b border-primary/20 flex items-center justify-between font-mono text-[11px] text-primary">
              <span className="truncate">
                {islandState.direction === 'receiving' ? 'Receiving' : 'Sending'} {islandState.pct}%
              </span>
              <span>{islandState.speedMbPs} MB/s</span>
            </div>
          )}

          {/* Mirrored Phone Screen Content */}
          <div className={`flex-1 bg-surface-container-low p-4 flex gap-4 min-h-0 ${mirrorRotated ? 'flex-row items-center' : 'flex-col'}`}>
            <div className={`bg-surface-container border border-outline-variant rounded-xl p-3 flex items-center justify-between ${mirrorRotated ? 'w-48 shrink-0 flex-col items-start gap-2' : ''}`}>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-secondary live-dot" />
                <span className="font-headline text-title-md text-on-surface">SYNERGi Shift</span>
              </div>
              <span className="font-mono text-mono-sm text-secondary">
                {liveScreen
                  ? `${liveScreen.width || 640}×${liveScreen.height || 1080} LIVE`
                  : settings.highRefreshMirror
                    ? '1080p 120fps'
                    : '1080p 60fps'}
              </span>
            </div>

            {phoneScreenView === 'recents' ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center">
                <div className="w-40 h-52 rounded-xl overflow-hidden border-2 border-primary shadow-md bg-surface-container">
                  <img src="./images/synergi_gallery_city.jpg" alt="Active app preview" className="w-full h-36 object-cover" />
                  <div className="p-2 text-left text-body-sm font-semibold text-on-surface">Gallery</div>
                </div>
                <button
                  type="button"
                  onClick={() => setPhoneScreenView('home')}
                  className="px-4 py-1.5 rounded-full bg-primary-container text-on-primary-container text-label-sm"
                >
                  Open App
                </button>
              </div>
            ) : liveScreen?.dataUrl ? (
              <img
                src={liveScreen.dataUrl}
                alt="Live shared phone screen"
                className="flex-1 w-full min-h-0 object-contain rounded-xl border border-outline-variant bg-on-surface/5"
              />
            ) : (
              <>
                <img
                  src={phoneScreenView === 'gallery' ? './images/synergi_gallery_sunset.jpg' : './images/synergi_gallery_city.jpg'}
                  alt="Mirrored phone screen"
                  className={`object-cover rounded-xl border border-outline-variant cursor-pointer ${
                    mirrorRotated ? 'flex-1 h-full min-w-0' : 'w-full h-64'
                  }`}
                  onClick={() => setPhoneScreenView((v) => (v === 'gallery' ? 'home' : 'gallery'))}
                />

                {!mirrorRotated && (
                  <div className="grid grid-cols-4 gap-2.5 mt-auto">
                    <button
                      type="button"
                      onClick={() => navigate('webcam')}
                      className="h-14 rounded-xl bg-surface-container border border-outline-variant hover:border-primary flex items-center justify-center text-primary transition-colors"
                      title="Open Camera"
                    >
                      <Camera className="w-6 h-6" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveCastApp('whatsapp')}
                      className="h-14 rounded-xl bg-surface-container border border-outline-variant hover:border-secondary flex items-center justify-center text-secondary transition-colors"
                      title="Open WhatsApp"
                    >
                      <MessageCircle className="w-6 h-6" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('files')}
                      className="h-14 rounded-xl bg-surface-container border border-outline-variant hover:border-primary flex items-center justify-center text-on-surface transition-colors"
                      title="Open Files"
                    >
                      <Folder className="w-6 h-6" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveCastApp('spotify')}
                      className="h-14 rounded-xl bg-surface-container border border-outline-variant hover:border-warning flex items-center justify-center text-warning transition-colors"
                      title="Open Spotify"
                    >
                      <Music className="w-6 h-6" />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Android Gesture Bar */}
          <button
            type="button"
            aria-label="Phone Home gesture"
            onClick={() => setPhoneScreenView('home')}
            className="py-2.5 bg-surface-container-low flex justify-center w-full"
          >
            <div className="w-24 h-1 rounded-full bg-outline/70" />
          </button>
        </div>

        {/* Floating Slim Control Dock */}
        <div className="bg-surface-container-high border border-outline-variant rounded-xl p-2 flex flex-col gap-gutter-sm shadow-[0_12px_32px_rgba(11,28,48,0.08)]">
          <button
            type="button"
            title="Back"
            aria-label="Back"
            onClick={() => setPhoneScreenView('home')}
            className="w-10 h-10 rounded-lg hover:bg-surface-container text-on-surface flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            title="Home"
            aria-label="Home"
            onClick={() => setPhoneScreenView('home')}
            className="w-10 h-10 rounded-lg hover:bg-surface-container text-on-surface flex items-center justify-center"
          >
            <Circle className="w-5 h-5" />
          </button>
          <button
            type="button"
            title="Recents"
            aria-label="Recents"
            onClick={() => setPhoneScreenView((v) => (v === 'recents' ? 'home' : 'recents'))}
            className={`w-10 h-10 rounded-lg flex items-center justify-center ${
              phoneScreenView === 'recents'
                ? 'bg-primary/10 text-primary'
                : 'hover:bg-surface-container text-on-surface'
            }`}
          >
            <Square className="w-[18px] h-[18px]" />
          </button>
          <div className="h-px bg-outline-variant my-0.5" />
          <button
            type="button"
            title="Screenshot"
            aria-label="Screenshot"
            onClick={handleScreenshot}
            className="w-10 h-10 rounded-lg hover:bg-surface-container text-primary flex items-center justify-center"
          >
            <ScanLine className="w-5 h-5" />
          </button>
          <button
            type="button"
            title="Use Phone as Webcam"
            aria-label="Use Phone as Webcam"
            onClick={() => navigate('webcam')}
            className="w-10 h-10 rounded-lg hover:bg-surface-container text-primary flex items-center justify-center"
          >
            <Video className="w-5 h-5" />
          </button>
          <button
            type="button"
            title="Audio On/Off"
            aria-label="Toggle Audio"
            onClick={() => {
              setMirrorAudioMuted(!mirrorAudioMuted);
              pushToast(mirrorAudioMuted ? 'Mirror audio unmuted' : 'Mirror audio muted', 'info');
            }}
            className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
              mirrorAudioMuted
                ? 'hover:bg-surface-container text-on-surface-variant'
                : 'bg-primary-container text-on-primary-container'
            }`}
          >
            {mirrorAudioMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
          <button
            type="button"
            title="Rotate"
            aria-label="Rotate Screen"
            onClick={() => setMirrorRotated(!mirrorRotated)}
            className={`w-10 h-10 rounded-lg flex items-center justify-center ${
              mirrorRotated ? 'bg-primary/10 text-primary' : 'hover:bg-surface-container text-on-surface'
            }`}
          >
            <RotateCw className="w-5 h-5" />
          </button>
          <button
            type="button"
            title="Pin on Top"
            aria-label="Pin on Top"
            onClick={() => {
              const next = !settings.pinMirrorOnTop;
              updateSettings({ pinMirrorOnTop: next });
              pushToast(next ? 'Window pinned on top' : 'Window unpinned', 'info');
            }}
            className={`w-10 h-10 rounded-lg flex items-center justify-center ${
              settings.pinMirrorOnTop
                ? 'bg-secondary-container text-on-secondary-container'
                : 'hover:bg-surface-container text-secondary'
            }`}
          >
            <Pin className="w-5 h-5" />
          </button>
        </div>
      </section>

      {/* Right-Side Panel: Audio Output Routing, Live Notifications & Recent Screenshots */}
      <aside className="xl:col-span-4 flex flex-col gap-gutter-md">
        {/* Mirror Sound Output Routing */}
        <div className="glass-panel border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Speaker className="w-[18px] h-[18px] text-primary" />
              <h2 className="font-headline text-title-md text-on-surface">Mirror Sound Output</h2>
            </div>
            <span className="font-mono text-mono-sm text-secondary">Low Latency</span>
          </div>
          <div className="bg-surface-container-low border border-outline-variant rounded-full p-1 grid grid-cols-3 gap-1">
            {(['laptop', 'phone', 'both'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => updateSettings({ mirrorAudioOutput: opt })}
                className={`py-1.5 rounded-full font-label text-label-sm capitalize transition-colors ${
                  settings.mirrorAudioOutput === opt
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => navigate('webcam')}
              className="inline-flex items-center gap-1.5 font-label text-label-sm text-primary hover:underline"
            >
              <Video className="w-4 h-4" />
              <span>Switch to Phone Webcam</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('hotspot')}
              className="inline-flex items-center gap-1.5 font-label text-label-sm text-primary hover:underline"
            >
              <Radio className="w-4 h-4" />
              <span>Hotspot</span>
            </button>
          </div>
        </div>

        {/* Live Phone Notifications */}
        <div className="bg-surface-container-high border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-md text-on-surface">Live Phone Notifications</h2>
            <button
              type="button"
              onClick={() => navigate('notifications')}
              className="font-mono text-mono-sm text-primary hover:underline"
            >
              {latestNotifs.length} new • View all
            </button>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {latestNotifs.map((n) => (
              <div
                key={n.id}
                onClick={() => navigate('notifications')}
                className="bg-surface-container border border-outline-variant hover:border-primary/50 rounded-lg p-gutter-md flex flex-col gap-1 cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-label text-label-sm ${
                      n.accent === 'secondary' ? 'text-secondary' : 'text-primary'
                    }`}
                  >
                    {n.title}
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant">{n.timeLabel}</span>
                </div>
                <p className="font-body text-body-sm text-on-surface">{n.body}</p>
              </div>
            ))}
            {latestNotifs.length === 0 && (
              <div className="text-center py-4 text-body-sm text-on-surface-variant">All caught up!</div>
            )}
          </div>
        </div>

        {/* Recent Screenshots */}
        <div className="bg-surface-container-high border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-md text-on-surface">Recent Screenshots</h2>
          <div className="bg-surface-container border border-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md">
            <img
              src={recentShot}
              alt="Recent screenshot"
              className="w-full h-32 object-cover rounded-sm"
            />
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">1080 × 2400</span>
              <div className="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => copyImageToClipboard(recentShot, 'Screenshot copied')}
                  className="px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm hover:border-primary"
                >
                  Copy
                </button>
                <button
                  type="button"
                  onClick={handleSaveRecentShot}
                  className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary-container font-label text-label-sm hover:bg-primary"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
