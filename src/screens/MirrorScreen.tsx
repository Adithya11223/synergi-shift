import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Wifi,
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
  Gauge,
} from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';
import { resolveDynamicIslandProfile } from '../data/dynamicIsland';

const FPS_OPTIONS = [30, 60, 90, 120] as const;

export const MirrorScreen: React.FC = () => {
  const {
    activeDevice,
    systemInfo,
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
    liveStreams,
    liveTransfer,
    transfers,
    cancelTransfer,
  } = useSynergi();

  const liveScreen = liveStreams.screen;
  const islandProfile = resolveDynamicIslandProfile(activeDevice?.name, activeDevice?.model);
  const [islandExpanded, setIslandExpanded] = useState(false);
  const [recentShot, setRecentShot] = useState<string | null>(null);
  const [targetFps, setTargetFps] = useState<number>(60);
  const [audioPlaying, setAudioPlaying] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const pointerDownRef = useRef<{ x: number; y: number; t: number } | null>(null);

  // Push control command straight to the connected Android phone via SSE
  const pushToPhone = useCallback(async (type: string, payload: Record<string, any>) => {
    try {
      if (window.synergi?.isElectron) {
        await window.synergi.pushToPhone(type, payload);
      } else {
        await fetch('/api/push', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ type, payload }),
        });
      }
    } catch {
      // offline
    }
  }, []);

  // Push FPS changes live to Android ScreenMirrorService
  const handleFpsChange = (fps: number) => {
    setTargetFps(fps);
    pushToPhone('mirror-config', { targetFps: fps });
    pushToast(`Target refresh set to ${fps} FPS`, 'info');
  };

  // Push Audio routing mode live to Android ScreenMirrorService
  useEffect(() => {
    pushToPhone('mirror-audio', {
      mode: settings.mirrorAudioOutput,
      muted: mirrorAudioMuted,
    });
  }, [settings.mirrorAudioOutput, mirrorAudioMuted, pushToPhone]);

  // Real Web Audio API player for live PCM 16-bit 24kHz mono stream from Android
  useEffect(() => {
    const shouldPlayOnLaptop =
      Boolean(liveScreen) &&
      !mirrorAudioMuted &&
      (settings.mirrorAudioOutput === 'laptop' || settings.mirrorAudioOutput === 'both');

    if (!shouldPlayOnLaptop) {
      setAudioPlaying(false);
      return;
    }

    let cancelled = false;
    const ac = new AbortController();
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx({ sampleRate: 24000 });
    let nextTime = ctx.currentTime + 0.05;
    let leftover = new Uint8Array(0);

    (async () => {
      try {
        if (ctx.state === 'suspended') await ctx.resume();
        const port = systemInfo.serverPort || 47820;
        const res = await fetch(`http://127.0.0.1:${port}/api/audio/stream`, { signal: ac.signal });
        if (!res.ok || !res.body) return;
        setAudioPlaying(true);
        const reader = res.body.getReader();
        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          const combined = new Uint8Array(leftover.length + value.length);
          combined.set(leftover, 0);
          combined.set(value, leftover.length);
          const evenLen = combined.length - (combined.length % 2);
          leftover = combined.slice(evenLen);
          if (evenLen === 0) continue;

          const samples = evenLen / 2;
          const view = new DataView(combined.buffer, combined.byteOffset, evenLen);
          const audioBuf = ctx.createBuffer(1, samples, 24000);
          const ch = audioBuf.getChannelData(0);
          for (let i = 0; i < samples; i++) {
            ch[i] = view.getInt16(i * 2, true) / 32768;
          }
          const src = ctx.createBufferSource();
          src.buffer = audioBuf;
          src.connect(ctx.destination);
          const startAt = Math.max(ctx.currentTime + 0.02, nextTime);
          src.start(startAt);
          nextTime = startAt + audioBuf.duration;
        }
      } catch {
        // stopped or aborted
      } finally {
        setAudioPlaying(false);
      }
    })();

    return () => {
      cancelled = true;
      ac.abort();
      ctx.close().catch(() => {});
    };
  }, [liveScreen?.channel, mirrorAudioMuted, settings.mirrorAudioOutput, systemInfo.serverPort]);

  // Real laptop-to-phone touch & swipe input mapping
  const toNorm = (e: React.PointerEvent<HTMLImageElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    let nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    let ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    if (mirrorRotated) {
      const rx = ny;
      const ry = 1 - nx;
      nx = rx;
      ny = ry;
    }
    return {
      x: Math.max(0.01, Math.min(0.99, nx)),
      y: Math.max(0.01, Math.min(0.99, ny)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLImageElement>) => {
    const pt = toNorm(e);
    pointerDownRef.current = { x: pt.x, y: pt.y, t: Date.now() };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLImageElement>) => {
    const start = pointerDownRef.current;
    pointerDownRef.current = null;
    if (!start) return;
    const end = toNorm(e);
    const dist = Math.hypot(end.x - start.x, end.y - start.y);
    const elapsed = Math.max(80, Math.min(800, Date.now() - start.t));
    if (dist < 0.035) {
      pushToPhone('input', { action: 'tap', xNorm: end.x, yNorm: end.y });
    } else {
      pushToPhone('input', {
        action: 'swipe',
        x1Norm: start.x,
        y1Norm: start.y,
        x2Norm: end.x,
        y2Norm: end.y,
        durationMs: elapsed,
      });
    }
  };

  const handleNav = (key: 'back' | 'home' | 'recents') => {
    pushToPhone('input', { action: 'nav', key });
  };

  const activeQueueTransfer = transfers.find((t) => t.status === 'active') ?? null;
  const islandState = liveTransfer
    ? {
        id: null as string | null,
        direction: liveTransfer.direction,
        fileName: liveTransfer.fileName,
        pct: liveTransfer.pct,
        speedMbPs: liveTransfer.speedMbPs,
        status: liveTransfer.status,
      }
    : activeQueueTransfer
      ? {
          id: activeQueueTransfer.id,
          direction: activeQueueTransfer.direction === 'phone-to-pc' ? ('receiving' as const) : ('sending' as const),
          fileName: activeQueueTransfer.fileName,
          pct: Math.min(100, Math.round((activeQueueTransfer.transferredMb / Math.max(0.1, activeQueueTransfer.totalMb)) * 100)),
          speedMbPs: activeQueueTransfer.speedMbPs,
          status: 'active' as const,
        }
      : null;

  const aspectRatio = useMemo(() => {
    if (liveScreen && liveScreen.width > 0 && liveScreen.height > 0) {
      const r = liveScreen.width / liveScreen.height;
      return mirrorRotated ? 1 / r : r;
    }
    return mirrorRotated ? 20 / 9 : 9 / 20;
  }, [liveScreen, mirrorRotated]);

  const latestNotifs = notifications
    .filter((n) => !n.dismissed && settings.notifFilters[n.app] !== false)
    .slice(0, 3);

  const handleScreenshot = async () => {
    if (!liveScreen?.snapshotUrl) {
      pushToast('Start live screen sharing from your phone to capture a screenshot.', 'info');
      return;
    }
    try {
      const res = await fetch(`${liveScreen.snapshotUrl}&t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('No frame');
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      setRecentShot(dataUrl);
      addGallerySnapshot(`MirrorShot_${Date.now()}.jpg`, dataUrl);
    } catch {
      pushToast('Could not capture snapshot — check live stream.', 'error');
    }
  };

  const handleSaveRecentShot = () => {
    if (!recentShot) return;
    const a = document.createElement('a');
    a.href = recentShot;
    a.download = `SynergiShift_Screenshot_${Date.now()}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    pushToast('Saved screenshot to computer', 'success');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg min-w-0 h-full items-center">
      {/* Center: Interactive Edge-to-Edge Live Phone Frame + Slim Control Dock */}
      <section className="xl:col-span-8 flex flex-col items-center justify-center gap-3 min-h-0">
        <div className="flex items-center justify-center gap-4 min-h-0">
          <div
            style={{
              aspectRatio: String(aspectRatio),
              height: mirrorRotated ? 'min(360px, 52vh)' : 'min(720px, calc(100vh - 124px))',
              maxWidth: mirrorRotated ? 'min(720px, 58vw)' : '380px',
            }}
            className={`relative overflow-hidden transition-all duration-300 shadow-[0_24px_64px_rgba(11,28,48,0.20)] ${
              liveScreen
                ? 'rounded-[34px] bg-black border-[6px] border-[#0F1F33]'
                : 'rounded-[34px] bg-surface-container-low border-[5px] border-outline-variant'
            }`}
          >
            {liveScreen ? (
              <>
                <img
                  ref={imgRef}
                  src={liveScreen.mjpegUrl}
                  alt="Live shared phone screen"
                  draggable={false}
                  onPointerDown={handlePointerDown}
                  onPointerUp={handlePointerUp}
                  title="Click to tap • Drag to swipe on your phone (enable Accessibility Control on Android)"
                  className={`w-full h-full object-contain bg-black select-none cursor-pointer ${
                    mirrorRotated ? 'rotate-90' : ''
                  }`}
                />

                {islandProfile && islandState && (
                  <button
                    type="button"
                    onClick={() => setIslandExpanded((v) => !v)}
                    style={{
                      width: islandExpanded ? 268 : Math.min(200, islandProfile.widthDp),
                      height: islandExpanded ? 82 : Math.min(34, islandProfile.heightDp),
                      borderRadius: islandExpanded ? 22 : islandProfile.cornerRadiusDp,
                      top: 8,
                    }}
                    className="absolute left-1/2 -translate-x-1/2 z-20 bg-[#0B1C30]/95 backdrop-blur-md text-white border border-white/15 shadow-[0_10px_28px_rgba(0,0,0,0.45)] transition-all duration-200 px-3 flex flex-col justify-center overflow-hidden"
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
                        <span className="w-2.5 h-2.5 rounded-full bg-black ring-1 ring-white/20 shrink-0" />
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
                )}
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center gap-3 px-6">
                <div className="w-3 h-3 rounded-full bg-on-surface/25 absolute top-3.5 left-1/2 -translate-x-1/2" />
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center border ${
                    activeDevice
                      ? 'bg-secondary-container/70 border-secondary/30 text-secondary'
                      : 'bg-surface-container border-outline-variant text-on-surface-variant'
                  }`}
                >
                  <Wifi className="w-6 h-6" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-headline text-title-md text-on-surface">
                    {activeDevice ? `${activeDevice.name} Connected` : 'No Phone Connected'}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    {activeDevice
                      ? 'Tap "Screen Mirroring" on the Android app to start live mirroring.'
                      : 'Scan the QR code on Home / Connect to mirror your phone live.'}
                  </span>
                </div>
                {!activeDevice && (
                  <button
                    type="button"
                    onClick={() => navigate('connect')}
                    className="px-4 py-2 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm transition-colors"
                  >
                    Connect Phone
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Slim Control Dock — REAL Android Back / Home / Recents! */}
          <div className="bg-surface-container-high/95 backdrop-blur-md border border-outline-variant rounded-2xl p-2 flex flex-col gap-1.5 shadow-[0_12px_32px_rgba(11,28,48,0.08)]">
            <button
              type="button"
              title="Back (Android)"
              aria-label="Back"
              onClick={() => handleNav('back')}
              className="w-10 h-10 rounded-xl hover:bg-surface-container text-on-surface flex items-center justify-center"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              title="Home (Android)"
              aria-label="Home"
              onClick={() => handleNav('home')}
              className="w-10 h-10 rounded-xl hover:bg-surface-container text-on-surface flex items-center justify-center"
            >
              <Circle className="w-5 h-5" />
            </button>
            <button
              type="button"
              title="Recents (Android)"
              aria-label="Recents"
              onClick={() => handleNav('recents')}
              className="w-10 h-10 rounded-xl hover:bg-surface-container text-on-surface flex items-center justify-center"
            >
              <Square className="w-[18px] h-[18px]" />
            </button>
            <div className="h-px bg-outline-variant my-0.5" />
            <button
              type="button"
              title="Screenshot"
              aria-label="Screenshot"
              onClick={handleScreenshot}
              className="w-10 h-10 rounded-xl hover:bg-surface-container text-primary flex items-center justify-center"
            >
              <ScanLine className="w-5 h-5" />
            </button>
            <button
              type="button"
              title="Use Phone as Webcam"
              aria-label="Use Phone as Webcam"
              onClick={() => navigate('webcam')}
              className="w-10 h-10 rounded-xl hover:bg-surface-container text-primary flex items-center justify-center"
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
              className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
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
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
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
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                settings.pinMirrorOnTop
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'hover:bg-surface-container text-secondary'
              }`}
            >
              <Pin className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Clean Live Telemetry Strip BELOW the phone */}
        <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-surface-container/90 border border-outline-variant font-mono text-[11.5px] text-on-surface-variant tabular-nums">
          <span className={`w-2 h-2 rounded-full ${liveScreen ? 'bg-secondary live-dot' : 'bg-outline'}`} />
          <span className="font-semibold text-on-surface">
            {liveScreen ? liveScreen.deviceName : activeDevice?.name || 'Standby'}
          </span>
          {liveScreen ? (
            <>
              <span>•</span>
              <span className="text-secondary font-semibold">
                {liveScreen.fps > 0 ? `${liveScreen.fps} FPS` : 'LIVE'} (Target {targetFps})
              </span>
              {liveScreen.width > 0 && (
                <>
                  <span>•</span>
                  <span>
                    {liveScreen.width}×{liveScreen.height}
                  </span>
                </>
              )}
              <span>•</span>
              <span>TCP Direct</span>
            </>
          ) : (
            <span>• Waiting for stream</span>
          )}
        </div>
      </section>

      {/* Right-Side Panel: Target FPS, Audio Output Routing, Notifications & Screenshots */}
      <aside className="xl:col-span-4 flex flex-col gap-gutter-md min-w-0">
        {/* Target Refresh Rate Selector (30 / 60 / 90 / 120 FPS) */}
        <div className="glass-panel border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gauge className="w-[18px] h-[18px] text-primary shrink-0" />
              <h2 className="font-headline text-title-md text-on-surface">Refresh Rate</h2>
            </div>
            <span className="font-mono text-mono-sm text-secondary whitespace-nowrap">TCP Binary</span>
          </div>
          <div className="bg-surface-container-low border border-outline-variant rounded-full p-1 grid grid-cols-4 gap-1">
            {FPS_OPTIONS.map((fps) => (
              <button
                key={fps}
                type="button"
                onClick={() => handleFpsChange(fps)}
                className={`py-1.5 rounded-full font-label text-label-sm transition-colors ${
                  targetFps === fps
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {fps} FPS
              </button>
            ))}
          </div>
        </div>

        {/* Mirror Sound Output Routing */}
        <div className="glass-panel border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Speaker className="w-[18px] h-[18px] text-primary shrink-0" />
              <h2 className="font-headline text-title-md text-on-surface truncate">Mirror Sound Output</h2>
            </div>
            <span className="font-mono text-mono-sm text-secondary whitespace-nowrap shrink-0">
              {audioPlaying ? 'Audio Live' : 'Ready'}
            </span>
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
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-title-md text-on-surface truncate">Live Phone Notifications</h2>
            <button
              type="button"
              onClick={() => navigate('notifications')}
              className="font-mono text-mono-sm text-primary hover:underline whitespace-nowrap shrink-0"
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
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-label text-label-sm truncate ${
                      n.accent === 'secondary' ? 'text-secondary' : 'text-primary'
                    }`}
                  >
                    {n.title}
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant whitespace-nowrap shrink-0">
                    {n.timeLabel}
                  </span>
                </div>
                <p className="font-body text-body-sm text-on-surface line-clamp-2">{n.body}</p>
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
          {recentShot ? (
            <div className="bg-surface-container border border-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md">
              <img src={recentShot} alt="Recent screenshot" className="w-full h-32 object-cover rounded-sm" />
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">Live capture</span>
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
          ) : (
            <div className="bg-surface-container border border-dashed border-outline-variant rounded-lg p-6 text-center text-body-sm text-on-surface-variant">
              No screenshots captured yet.
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
