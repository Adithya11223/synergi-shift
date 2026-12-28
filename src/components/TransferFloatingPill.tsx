import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Pause,
  Play,
  X,
  GripHorizontal,
} from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';

const POS_KEY = 'synergi_transfer_pill_pos_v1';

function fmtSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function loadSavedPos(): { x: number; y: number } | null {
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (typeof p.x === 'number' && typeof p.y === 'number') return p;
  } catch {}
  return null;
}

/**
 * Draggable Dynamic Island-style floating transfer progress pill on Desktop.
 * - Drag it anywhere on screen (remembers position!)
 * - Strict truncation & overflow-hidden so even massive filenames never clip outside
 * - Real Pause, Resume, and Cancel controls
 */
export const TransferFloatingPill: React.FC = () => {
  const {
    liveTransfer,
    navigate,
    controlTransfer,
  } = useSynergi();

  const cardRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => loadSavedPos());
  const [dragging, setDragging] = useState(false);

  // Clamp saved position on window resize so pill is always reachable
  useEffect(() => {
    const clamp = () => {
      setPos((cur) => {
        if (!cur) return null;
        const w = cardRef.current?.offsetWidth ?? 370;
        const h = cardRef.current?.offsetHeight ?? 92;
        return {
          x: Math.max(12, Math.min(window.innerWidth - w - 12, cur.x)),
          y: Math.max(12, Math.min(window.innerHeight - h - 12, cur.y)),
        };
      });
    };
    window.addEventListener('resize', clamp);
    return () => window.removeEventListener('resize', clamp);
  }, []);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const w = cardRef.current?.offsetWidth ?? 370;
      const h = cardRef.current?.offsetHeight ?? 92;
      const nx = Math.max(12, Math.min(window.innerWidth - w - 12, d.origX + (e.clientX - d.startX)));
      const ny = Math.max(12, Math.min(window.innerHeight - h - 12, d.origY + (e.clientY - d.startY)));
      setPos({ x: nx, y: ny });
    };
    const onUp = () => {
      setDragging(false);
      dragRef.current = null;
      setPos((cur) => {
        if (cur) {
          try { localStorage.setItem(POS_KEY, JSON.stringify(cur)); } catch {}
        }
        return cur;
      });
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragging]);

  if (!liveTransfer) return null;

  const isDone = liveTransfer.status === 'completed';
  const isError = liveTransfer.status === 'error';
  const isPaused = liveTransfer.status === 'paused';
  const isSending = liveTransfer.direction === 'sending';
  const sizeText =
    liveTransfer.totalBytes && liveTransfer.totalBytes > 0
      ? `${fmtSize(liveTransfer.transferredBytes)} / ${fmtSize(liveTransfer.totalBytes)}`
      : '';

  const startDrag = (e: React.PointerEvent) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.preventDefault();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.left,
      origY: rect.top,
    };
    setPos({ x: rect.left, y: rect.top });
    setDragging(true);
  };

  const style: React.CSSProperties = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px` }
    : { right: '20px', bottom: '20px' };

  return (
    <div
      ref={cardRef}
      style={style}
      className={`fixed z-[55] w-[370px] max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl bg-[#0B1C30]/96 dark:bg-[#081523]/96 text-white border border-white/15 shadow-[0_20px_56px_rgba(0,0,0,0.5)] backdrop-blur-xl toast-enter select-none ${
        dragging ? 'cursor-grabbing scale-[1.01]' : ''
      }`}
    >
      {/* Top Drag Strip */}
      <div
        onPointerDown={startDrag}
        title="Drag to move anywhere"
        className="flex items-center justify-between px-3.5 pt-2 pb-1 cursor-grab active:cursor-grabbing text-white/45 hover:text-white/75"
      >
        <div className="flex items-center gap-1.5 text-[10px] font-label tracking-wide uppercase">
          <GripHorizontal className="w-3.5 h-3.5" />
          <span>{isDone ? 'Transfer Complete' : isPaused ? 'Transfer Paused' : isError ? 'Transfer Issue' : 'Live Transfer • Drag to move'}</span>
        </div>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => navigate('transfers')}
          className="text-[10px] font-label text-teal-300 hover:text-teal-200"
        >
          Queue
        </button>
      </div>

      {/* Main Content */}
      <div className="px-3.5 pb-3 pt-1 flex flex-col gap-2.5 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
              isDone
                ? 'bg-emerald-500/20 text-emerald-300'
                : isError
                  ? 'bg-red-500/20 text-red-300'
                  : isPaused
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-teal-500/20 text-teal-300'
            }`}
          >
            {isDone ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : isError ? (
              <AlertTriangle className="w-4 h-4" />
            ) : isPaused ? (
              <Pause className="w-4 h-4" />
            ) : isSending ? (
              <ArrowUp className="w-4 h-4" />
            ) : (
              <ArrowDown className="w-4 h-4" />
            )}
          </div>

          <div className="flex flex-col min-w-0 flex-1 overflow-hidden">
            <span className="text-[12.5px] font-semibold truncate text-white block">
              {liveTransfer.fileName}
            </span>
            <span className="text-[11px] font-mono text-white/65 tabular-nums truncate block">
              {isDone
                ? `Completed • ${fmtSize(liveTransfer.totalBytes) || '100%'}`
                : isPaused
                  ? `Paused${sizeText ? ` • ${sizeText}` : ''}`
                  : isError
                    ? 'Interrupted — tap Resume to retry'
                    : `${isSending ? 'Sending' : 'Receiving'}${sizeText ? ` • ${sizeText}` : ''}${liveTransfer.speedMbPs > 0 ? ` • ${liveTransfer.speedMbPs} MB/s` : ''}`}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0 pl-1">
            {!isDone && !isError && !isPaused && <Loader2 className="w-3.5 h-3.5 text-teal-300 animate-spin" />}
            <span
              className={`font-mono text-[13px] font-bold tabular-nums w-10 text-right ${
                isDone ? 'text-emerald-300' : isError ? 'text-red-300' : isPaused ? 'text-amber-300' : 'text-teal-300'
              }`}
            >
              {liveTransfer.pct}%
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-200 ${
              isDone
                ? 'bg-emerald-400'
                : isError
                  ? 'bg-red-400'
                  : isPaused
                    ? 'bg-amber-400'
                    : 'bg-gradient-to-r from-teal-400 to-cyan-300'
            }`}
            style={{ width: `${Math.max(2, Math.min(100, liveTransfer.pct))}%` }}
          />
        </div>

        {/* Real Pause / Resume / Cancel Actions */}
        {!isDone && (
          <div className="flex items-center justify-end gap-2 pt-0.5">
            <button
              type="button"
              onClick={() =>
                void controlTransfer(
                  liveTransfer.fileName,
                  isPaused || isError ? 'resume' : 'pause',
                  liveTransfer.pct
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white text-[11.5px] font-label transition-colors"
            >
              {isPaused || isError ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{isPaused || isError ? 'Resume' : 'Pause'}</span>
            </button>
            <button
              type="button"
              onClick={() => void controlTransfer(liveTransfer.fileName, 'cancel', liveTransfer.pct)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/20 hover:bg-red-500/35 text-red-200 text-[11.5px] font-label transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
