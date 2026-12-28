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
  PictureInPicture2,
  Sparkles,
} from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';
import { resolveDynamicIslandProfile } from '../data/dynamicIsland';

const FPS_OPTIONS = [30, 60, 90, 120] as const;
const QUALITY_OPTIONS: Array<{ id: 'sd' | 'hd' | 'fhd'; label: string; hint: string }> = [
  { id: 'sd', label: 'SD', hint: '480p' },
  { id: 'hd', label: 'HD', hint: '720p' },
  { id: 'fhd', label: 'FHD', hint: '1080p' },
];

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
    mirrorStatus,
    liveTransfer,
    transfers,
    cancelTransfer,
  } = useSynergi();

  const liveScreen = liveStreams.screen;
  const islandProfile = resolveDynamicIslandProfile(activeDevice?.name, activeDevice?.model);
  const [islandExpanded, setIslandExpanded] = useState(false);
  const [recentShot, setRecentShot] = useState<string | null>(null);
  const [targetFps, setTargetFps] = useState<number>(60);
  const [quality, setQuality] = useState<'sd' | 'hd' | 'fhd'>('hd');
  const [sizeScale, setSizeScale] = useState<number>(100); // 70%..125% vivo-style resize slider
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [floatingOpen, setFloatingOpen] = useState(false);

  // Pause main MJPEG view whenever the pop-out floating window is active (zero duplicate stream decode!)
  useEffect(() => {
    window.synergi?.isFloatingMirrorOpen?.().then((open) => setFloatingOpen(Boolean(open)));
    const off = window.synergi?.onFloatingMirrorState?.((open) => setFloatingOpen(Boolean(open)));
    return () => {
      off?.();
    };
  }, []);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState({ w: 640, h: 640 });
  const pointerDownRef = useRef<{ x: number; y: number; t: number } | null>(null);

  // Track available stage width/height so landscape NEVER overlaps dock or side panel!
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r) setStageSize({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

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

  const handleFpsChange = (fps: number) => {
    setTargetFps(fps);
    pushToPhone('mirror-config', { targetFps: fps, quality });
    pushToast(`Target refresh: ${fps} FPS`, 'info');
  };

  const handleQualityChange = (q: 'sd' | 'hd' | 'fhd') => {
    setQuality(q);
    pushToPhone('mirror-config', { targetFps, quality: q });
    pushToast(`Quality set to ${q.toUpperCase()}`, 'info');
  };

  useEffect(() => {
    pushToPhone('mirror-audio', {
      mode: settings.mirrorAudioOutput,
      muted: mirrorAudioMuted,
    });
  }, [settings.mirrorAudioOutput, mirrorAudioMuted, pushToPhone]);

  // Whenever live mirroring begins (or reconnects), immediately push our active quality, FPS & audio settings
  const hasLiveScreen = Boolean(liveScreen);
  useEffect(() => {
    if (!hasLiveScreen) return;
    pushToPhone('mirror-config', { targetFps, quality });
    pushToPhone('mirror-audio', {
      mode: settings.mirrorAudioOutput,
      muted: mirrorAudioMuted,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasLiveScreen]);

  // Real Web Audio API player for live PCM 16-bit 24kHz mono stream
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
        const reader = res.body.getReader();
        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          setAudioPlaying(true);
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

  // Compute exact container box for portrait OR properly-rotated landscape (ZERO black sliver & ZERO overlap!)
  const streamIsLandscape = Boolean(liveScreen && liveScreen.width > liveScreen.height);
  const manualRotate = mirrorRotated && !streamIsLandscape;

  const boxDims = useMemo(() => {
    const rawRatio =
      liveScreen && liveScreen.width > 0 && liveScreen.height > 0
        ? liveScreen.width / liveScreen.height
        : 9 / 20;
    const effectiveRatio = manualRotate ? 1 / rawRatio : rawRatio;

    const availW = Math.max(240, stageSize.w - (manualRotate || streamIsLandscape ? 32 : 96));
    const availH = Math.max(220, stageSize.h - 90);
    const scaleFactor = sizeScale / 100;

    let w = availW;
    let h = w / effectiveRatio;
    if (h > availH) {
      h = availH;
      w = h * effectiveRatio;
    }
    w = Math.min(availW, Math.round(w * scaleFactor));
    h = Math.min(availH, Math.round(h * scaleFactor));
    // Re-lock aspect ratio after clamping
    if (w / h > effectiveRatio) w = Math.round(h * effectiveRatio);
    else h = Math.round(w / effectiveRatio);
    return { w: Math.max(200, w), h: Math.max(160, h) };
  }, [liveScreen, manualRotate, streamIsLandscape, stageSize, sizeScale]);

  const toNorm = (e: React.PointerEvent<HTMLImageElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    let nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    let ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    if (manualRotate) {
      const rx = 1 - ny;
      const ry = nx;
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

  const handlePopOut = async () => {
    if (window.synergi?.openFloatingMirror) {
      await window.synergi.openFloatingMirror();
      pushToast('Opened floating resizable mirror window!', 'success');
    } else {
      window.open(`${window.location.origin}/#floating-mirror`, 'synergi-mirror', 'width=340,height=700,resizable=yes');
    }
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

  const isWideView = manualRotate || streamIsLandscape || stageSize.w < 540 || stageSize.h < 470;

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:gap-5 min-w-0 w-full lg:h-full items-stretch overflow-x-hidden">
      {/* Center Stage: Resizable Edge-to-Edge Phone Frame + Non-Overlapping Control Dock */}
      <section ref={stageRef} className="flex-1 flex flex-col items-center justify-center gap-3 min-h-[280px] min-w-0">
        <div className={`flex items-center justify-center gap-3 min-h-0 ${isWideView ? 'flex-col' : 'flex-row'}`}>
          <div
            style={{ width: boxDims.w, height: boxDims.h }}
            className={`relative overflow-hidden flex items-center justify-center transition-[width,height] duration-150 shadow-[0_24px_64px_rgba(11,28,48,0.22)] shrink-0 ${
              liveScreen
                ? 'rounded-[30px] bg-black border-[5px] border-[#0F1F33]'
                : 'rounded-[30px] bg-surface-container-low border-[5px] border-outline-variant'
            }`}
          >
            {liveScreen && floatingOpen ? (
              <div className="w-full h-full flex flex-col items-center justify-center text-center gap-4 px-6 bg-surface-container-low/95">
                <div className="w-14 h-14 rounded-2xl bg-primary-container/15 text-primary flex items-center justify-center border border-primary/25">
                  <PictureInPicture2 className="w-7 h-7" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-headline text-title-md text-on-surface">
                    Active in Floating Window
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant max-w-[220px]">
                    Paused here to save resources while mirroring in the pop-out window.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => window.synergi?.closeFloatingMirror?.()}
                  className="px-4 py-2 rounded-DEFAULT bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm shadow-sm"
                >
                  Bring Back Here
                </button>
              </div>
            ) : liveScreen ? (
              <>
                <img
                  src={liveScreen.mjpegUrl}
                  alt="Live shared phone screen"
                  draggable={false}
                  onPointerDown={handlePointerDown}
                  onPointerUp={handlePointerUp}
                  title="Click to tap • Drag to swipe on your phone"
                  style={
                    manualRotate
                      ? {
                          width: boxDims.h,
                          height: boxDims.w,
                          maxWidth: 'none',
                          maxHeight: 'none',
                          transform: 'rotate(-90deg)',
                        }
                      : { width: '100%', height: '100%' }
                  }
                  className="object-fill select-none cursor-pointer"
                />

                {islandProfile && islandState && (
                  <button
                    type="button"
                    onClick={() => setIslandExpanded((v) => !v)}
                    style={{
                      width: islandExpanded ? 260 : Math.min(196, islandProfile.widthDp),
                      height: islandExpanded ? 80 : Math.min(32, islandProfile.heightDp),
                      borderRadius: islandExpanded ? 20 : islandProfile.cornerRadiusDp,
                      top: 8,
                    }}
                    className="absolute left-1/2 -translate-x-1/2 z-20 bg-[#0B1C30]/95 backdrop-blur-md text-white border border-white/15 shadow-lg px-3 flex flex-col justify-center overflow-hidden"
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
                          <span>{islandState.pct}%</span>
                        </span>
                        <span className="w-2.5 h-2.5 rounded-full bg-black ring-1 ring-white/20 shrink-0" />
                        <span className="font-mono text-[10px] text-white/85 tabular-nums truncate">
                          {islandState.speedMbPs} MB/s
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
                            >
                              <X className="w-3.5 h-3.5 text-white/75" />
                            </span>
                          )}
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                          <div className="h-full rounded-full bg-[#0066CC]" style={{ width: `${islandState.pct}%` }} />
                        </div>
                        <div className="flex items-center justify-between font-mono text-[10px] text-white/80">
                          <span>{islandState.pct}% • {islandState.speedMbPs} MB/s</span>
                          <span>{islandProfile.label}</span>
                        </div>
                      </div>
                    )}
                  </button>
                )}
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center gap-3 px-6">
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
                      ? 'Tap "Screen Mirroring" on the Android app (choose Entire screen).'
                      : 'Scan the QR code on Home / Connect to mirror your phone live.'}
                  </span>
                </div>
                {!activeDevice && (
                  <button
                    type="button"
                    onClick={() => navigate('connect')}
                    className="px-4 py-2 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm"
                  >
                    Connect Phone
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Non-overlapping Control Dock (horizontal below phone on wide/compact windows, vertical beside on tall desktop!) */}
          <div
            className={`bg-surface-container-high/95 backdrop-blur-md border border-outline-variant rounded-2xl p-1.5 flex flex-wrap justify-center gap-1 shadow-[0_12px_32px_rgba(11,28,48,0.08)] shrink-0 ${
              isWideView ? 'flex-row items-center max-w-full' : 'flex-col'
            }`}
          >
            <button type="button" title="Back" onClick={() => handleNav('back')} className="w-9 h-9 rounded-xl hover:bg-surface-container flex items-center justify-center">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button type="button" title="Home" onClick={() => handleNav('home')} className="w-9 h-9 rounded-xl hover:bg-surface-container flex items-center justify-center">
              <Circle className="w-4 h-4" />
            </button>
            <button type="button" title="Recents" onClick={() => handleNav('recents')} className="w-9 h-9 rounded-xl hover:bg-surface-container flex items-center justify-center">
              <Square className="w-4 h-4" />
            </button>
            <div className={isWideView ? 'w-px h-6 bg-outline-variant mx-0.5' : 'h-px bg-outline-variant my-0.5'} />
            <button type="button" title="Pop-out Floating Resizable Window" onClick={handlePopOut} className="w-9 h-9 rounded-xl hover:bg-surface-container text-primary flex items-center justify-center">
              <PictureInPicture2 className="w-4 h-4" />
            </button>
            <button type="button" title="Screenshot" onClick={handleScreenshot} className="w-9 h-9 rounded-xl hover:bg-surface-container text-primary flex items-center justify-center">
              <ScanLine className="w-4 h-4" />
            </button>
            <button type="button" title="Webcam" onClick={() => navigate('webcam')} className="w-9 h-9 rounded-xl hover:bg-surface-container text-primary flex items-center justify-center">
              <Video className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Audio Mute/Unmute"
              onClick={() => setMirrorAudioMuted(!mirrorAudioMuted)}
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                mirrorAudioMuted ? 'hover:bg-surface-container text-on-surface-variant' : 'bg-primary-container text-on-primary-container'
              }`}
            >
              {mirrorAudioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              title="Rotate Landscape / Portrait"
              onClick={() => setMirrorRotated(!mirrorRotated)}
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                mirrorRotated ? 'bg-primary/15 text-primary' : 'hover:bg-surface-container'
              }`}
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Pin on Top"
              onClick={() => updateSettings({ pinMirrorOnTop: !settings.pinMirrorOnTop })}
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                settings.pinMirrorOnTop ? 'bg-secondary-container text-on-secondary-container' : 'hover:bg-surface-container text-secondary'
              }`}
            >
              <Pin className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Clean Telemetry & Resize Slider Bar BELOW phone */}
        <div className="flex items-center gap-3 flex-wrap justify-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-container/90 border border-outline-variant font-mono text-[11.5px] text-on-surface-variant tabular-nums">
            <span className={`w-2 h-2 rounded-full ${liveScreen ? 'bg-secondary live-dot' : 'bg-outline'}`} />
            <span className="font-semibold text-on-surface">
              {liveScreen ? liveScreen.deviceName : activeDevice?.name || 'Standby'}
            </span>
            {liveScreen && (
              <>
                <span>•</span>
                <span className="text-secondary font-semibold">
                  {liveScreen.fps > 0 ? `${liveScreen.fps} FPS` : 'LIVE'}
                </span>
                <span>•</span>
                <span>{(mirrorStatus?.quality || quality).toUpperCase()}</span>
                {((mirrorStatus && mirrorStatus.width > 0) || liveScreen.width > 0) && (
                  <>
                    <span>•</span>
                    <span>
                      {mirrorStatus && mirrorStatus.width > 0
                        ? `${mirrorStatus.width}×${mirrorStatus.height}`
                        : `${liveScreen.width}×${liveScreen.height}`}
                    </span>
                  </>
                )}
              </>
            )}
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container/90 border border-outline-variant text-[11px] font-mono text-on-surface-variant">
            <span>Size</span>
            <input
              type="range"
              min={65}
              max={115}
              value={sizeScale}
              onChange={(e) => setSizeScale(Number(e.target.value))}
              className="w-20 accent-primary cursor-pointer"
            />
            <span className="w-8 tabular-nums">{sizeScale}%</span>
          </div>
        </div>
      </section>

      {/* Right-Side Panel — fixed width on desktop, full width stacked below on smaller screens (ZERO clipping!) */}
      <aside className="w-full lg:w-[300px] xl:w-[348px] shrink-0 flex flex-col gap-3.5 min-w-0 overflow-y-auto overflow-x-hidden pr-0.5">
        {/* Quality (SD / HD / FHD) + Refresh Rate (30 / 60 / 90 / 120 FPS) */}
        <div className="glass-panel border border-outline-variant rounded-xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              <h2 className="font-headline text-title-md text-on-surface">Picture Quality</h2>
            </div>
            <span className="font-body text-[11px] text-on-surface-variant">
              {mirrorStatus && mirrorStatus.width > 0
                ? `${mirrorStatus.quality.toUpperCase()} • ${mirrorStatus.targetFps} FPS`
                : 'Ready'}
            </span>
          </div>
          <div className="bg-surface-container-low border border-outline-variant rounded-full p-1 grid grid-cols-3 gap-1">
            {QUALITY_OPTIONS.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => handleQualityChange(q.id)}
                className={`py-1.5 rounded-full font-label text-label-sm transition-colors ${
                  quality === q.id
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {q.label} <span className="opacity-70 text-[10px]">{q.hint}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Gauge className="w-4 h-4 text-primary" />
            <span className="font-headline text-[13.5px] font-semibold text-on-surface">Smoothness</span>
          </div>
          <div className="bg-surface-container-low border border-outline-variant rounded-full p-1 grid grid-cols-4 gap-1">
            {FPS_OPTIONS.map((fps) => (
              <button
                key={fps}
                type="button"
                onClick={() => handleFpsChange(fps)}
                className={`py-1.5 rounded-full font-label text-[12px] transition-colors ${
                  targetFps === fps
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {fps}
              </button>
            ))}
          </div>
        </div>

        {/* Mirror Sound Output */}
        <div className="glass-panel border border-outline-variant rounded-xl p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Speaker className="w-4 h-4 text-primary shrink-0" />
              <h2 className="font-headline text-title-md text-on-surface truncate">Sound Output</h2>
            </div>
            <span className={`font-mono text-[11px] whitespace-nowrap shrink-0 ${mirrorStatus?.audioError ? 'text-amber-600' : 'text-secondary'}`}>
              {mirrorStatus?.audioError
                ? 'Perm Needed'
                : audioPlaying
                  ? 'Audio Live'
                  : mirrorStatus?.audioCapturing
                    ? 'Capturing'
                    : 'Ready'}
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
          {mirrorStatus?.audioError && (
            <p className="text-[11px] leading-snug text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              {mirrorStatus.audioError}
            </p>
          )}
          <div className="flex items-center justify-between pt-0.5">
            <button type="button" onClick={() => navigate('webcam')} className="inline-flex items-center gap-1 font-label text-[12px] text-primary hover:underline">
              <Video className="w-3.5 h-3.5" /> Webcam
            </button>
            <button type="button" onClick={handlePopOut} className="inline-flex items-center gap-1 font-label text-[12px] text-primary hover:underline">
              <PictureInPicture2 className="w-3.5 h-3.5" /> Floating Window
            </button>
            <button type="button" onClick={() => navigate('hotspot')} className="inline-flex items-center gap-1 font-label text-[12px] text-primary hover:underline">
              <Radio className="w-3.5 h-3.5" /> Hotspot
            </button>
          </div>
        </div>

        {/* Live Phone Notifications */}
        <div className="bg-surface-container-high border border-outline-variant rounded-xl p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-title-md text-on-surface truncate">Messages</h2>
            <button
              type="button"
              onClick={() => navigate('notifications')}
              className="font-mono text-[11px] text-primary hover:underline whitespace-nowrap shrink-0"
            >
              {latestNotifs.length} new • View all
            </button>
          </div>
          <div className="flex flex-col gap-2">
            {latestNotifs.map((n) => (
              <div
                key={n.id}
                onClick={() => navigate('notifications')}
                className="bg-surface-container border border-outline-variant hover:border-primary/50 rounded-lg p-3 flex flex-col gap-0.5 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-label text-[12px] truncate ${n.accent === 'secondary' ? 'text-secondary' : 'text-primary'}`}>
                    {n.title}
                  </span>
                  <span className="font-mono text-[11px] text-on-surface-variant whitespace-nowrap shrink-0">
                    {n.timeLabel}
                  </span>
                </div>
                <p className="font-body text-[12.5px] text-on-surface line-clamp-2">{n.body}</p>
              </div>
            ))}
            {latestNotifs.length === 0 && (
              <div className="text-center py-3 text-[12.5px] text-on-surface-variant">All caught up!</div>
            )}
          </div>
        </div>

        {/* Recent Screenshots */}
        <div className="bg-surface-container-high border border-outline-variant rounded-xl p-4 flex flex-col gap-2.5">
          <h2 className="font-headline text-title-md text-on-surface">Recent Screenshots</h2>
          {recentShot ? (
            <div className="bg-surface-container border border-outline-variant rounded-lg p-3 flex flex-col gap-2">
              <img src={recentShot} alt="Recent screenshot" className="w-full h-28 object-cover rounded-sm" />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => copyImageToClipboard(recentShot, 'Screenshot copied')}
                  className="px-3 py-1 rounded-lg bg-surface-container-high border border-outline-variant font-label text-label-sm"
                >
                  Copy
                </button>
                <button
                  type="button"
                  onClick={handleSaveRecentShot}
                  className="px-3 py-1 rounded-lg bg-primary-container text-on-primary-container font-label text-label-sm"
                >
                  Save
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-surface-container border border-dashed border-outline-variant rounded-lg p-4 text-center text-[12.5px] text-on-surface-variant">
              No screenshots captured yet.
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
