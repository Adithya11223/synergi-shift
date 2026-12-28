import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Circle, Square, RotateCw, X, Minus, Maximize2 } from 'lucide-react';

/**
 * Frameless, always-on-top, draggable & freely resizable floating phone mirror window
 * with true AUTOMATIC portrait ↔ landscape rotation matching the live phone orientation.
 */
export const FloatingMirrorWindow: React.FC = () => {
  const [manualRotated, setManualRotated] = useState(false);
  const [streamSize, setStreamSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [port, setPort] = useState(47820);
  const [fps, setFps] = useState(0);
  const lastOrientationRef = useRef<'portrait' | 'landscape' | null>(null);
  const pointerDownRef = useRef<{ x: number; y: number; t: number } | null>(null);

  const streamIsLandscape = streamSize.w > 0 && streamSize.h > 0 && streamSize.w > streamSize.h;
  const effectiveManualRotate = manualRotated && !streamIsLandscape;
  const isWide = streamIsLandscape || effectiveManualRotate;

  useEffect(() => {
    window.synergi?.getSystemInfo().then((info) => {
      if (info?.serverPort) setPort(info.serverPort);
    });
    const off = window.synergi?.onPhoneEvent((event) => {
      if ((event.type === 'stream-status' || event.type === 'stream-frame') && event.payload?.channel === 'screen') {
        const w = Number(event.payload.width || 0);
        const h = Number(event.payload.height || 0);
        setFps(Number(event.payload.fps || 0));
        if (w > 0 && h > 0) {
          setStreamSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
          const nextOrient: 'portrait' | 'landscape' = w > h ? 'landscape' : 'portrait';
          if (lastOrientationRef.current !== nextOrient) {
            lastOrientationRef.current = nextOrient;
            setManualRotated(false);
            if (nextOrient === 'landscape') {
              const targetH = 390;
              const targetW = Math.min(900, Math.max(580, Math.round((w / h) * (targetH - 72))));
              window.synergi?.resizeFloatingMirror(targetW, targetH);
            } else {
              window.synergi?.resizeFloatingMirror(340, 700);
            }
          }
        }
      }
    });
    return () => {
      off?.();
    };
  }, []);

  const pushInput = async (payload: Record<string, any>) => {
    try {
      await window.synergi?.pushToPhone('input', payload);
    } catch {
      // ignore
    }
  };

  const toNorm = (e: React.PointerEvent<HTMLImageElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    let nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    let ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    if (effectiveManualRotate) {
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

  const handleToggleRotate = () => {
    const next = !manualRotated;
    setManualRotated(next);
    if (next) window.synergi?.resizeFloatingMirror(720, 390);
    else window.synergi?.resizeFloatingMirror(340, 700);
  };

  const applyPreset = (w: number, h: number) => {
    if (isWide) window.synergi?.resizeFloatingMirror(h, w);
    else window.synergi?.resizeFloatingMirror(w, h);
  };

  return (
    <div className="w-screen h-screen bg-black flex flex-col overflow-hidden select-none text-white">
      {/* Draggable slim title bar */}
      <div className="h-9 px-2.5 flex items-center justify-between bg-[#07151A] border-b border-white/10 shrink-0 app-drag">
        <div className="flex items-center gap-1.5 font-mono text-[11px] text-white/85">
          <span className="w-2 h-2 rounded-full bg-[#79DB8D]" />
          <span>Mirror{fps > 0 ? ` • ${fps} FPS` : ''}</span>
        </div>
        <div className="flex items-center gap-1 app-no-drag">
          <button
            type="button"
            title="Small"
            onClick={() => applyPreset(260, 560)}
            className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-mono"
          >
            S
          </button>
          <button
            type="button"
            title="Medium"
            onClick={() => applyPreset(340, 720)}
            className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-mono"
          >
            M
          </button>
          <button
            type="button"
            title="Large"
            onClick={() => applyPreset(420, 880)}
            className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-mono"
          >
            L
          </button>
          <button
            type="button"
            title="Rotate"
            onClick={handleToggleRotate}
            className={`w-6 h-6 rounded hover:bg-white/15 flex items-center justify-center ${effectiveManualRotate ? 'bg-white/20' : ''}`}
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Close Floating Window"
            onClick={() => window.synergi?.closeFloatingMirror()}
            className="w-6 h-6 rounded hover:bg-red-500/80 flex items-center justify-center"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Edge-to-edge interactive live phone feed */}
      <div className="flex-1 min-h-0 relative bg-black flex items-center justify-center overflow-hidden">
        <img
          src={`http://127.0.0.1:${port}/api/stream/mjpeg?channel=screen`}
          alt="Floating Phone Mirror"
          draggable={false}
          onPointerDown={(e) => {
            const pt = toNorm(e);
            pointerDownRef.current = { x: pt.x, y: pt.y, t: Date.now() };
          }}
          onPointerUp={(e) => {
            const start = pointerDownRef.current;
            pointerDownRef.current = null;
            if (!start) return;
            const end = toNorm(e);
            const dist = Math.hypot(end.x - start.x, end.y - start.y);
            if (dist < 0.035) pushInput({ action: 'tap', xNorm: end.x, yNorm: end.y });
            else
              pushInput({
                action: 'swipe',
                x1Norm: start.x,
                y1Norm: start.y,
                x2Norm: end.x,
                y2Norm: end.y,
                durationMs: Math.max(80, Math.min(800, Date.now() - start.t)),
              });
          }}
          style={
            effectiveManualRotate
              ? {
                  width: 'calc(100vh - 72px)',
                  height: '100vw',
                  maxWidth: 'none',
                  maxHeight: 'none',
                  transform: 'rotate(-90deg)',
                }
              : undefined
          }
          className="w-full h-full object-contain cursor-pointer"
        />
      </div>

      {/* Slim bottom nav bar */}
      <div className="h-9 bg-[#07151A] border-t border-white/10 flex items-center justify-around shrink-0">
        <button
          type="button"
          onClick={() => pushInput({ action: 'nav', key: 'back' })}
          className="p-1.5 rounded hover:bg-white/10"
          title="Back"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => pushInput({ action: 'nav', key: 'home' })}
          className="p-1.5 rounded hover:bg-white/10"
          title="Home"
        >
          <Circle className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => pushInput({ action: 'nav', key: 'recents' })}
          className="p-1.5 rounded hover:bg-white/10"
          title="Recents"
        >
          <Square className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => applyPreset(340, 700)}
          className="p-1.5 rounded hover:bg-white/10 opacity-70"
          title="Reset size"
        >
          {isWide ? <Maximize2 className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
};
