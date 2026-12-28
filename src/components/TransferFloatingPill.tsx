import React from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';

function fmtSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Dynamic Island-style floating transfer progress pill on Desktop.
 * Always reflects real streamed bytes, exact %, MB/s speed, and completion state.
 */
export const TransferFloatingPill: React.FC = () => {
  const { liveTransfer, navigate } = useSynergi();

  if (!liveTransfer) return null;

  const isDone = liveTransfer.status === 'completed';
  const isError = liveTransfer.status === 'error';
  const isSending = liveTransfer.direction === 'sending';
  const sizeText =
    liveTransfer.totalBytes && liveTransfer.totalBytes > 0
      ? `${fmtSize(liveTransfer.transferredBytes)} / ${fmtSize(liveTransfer.totalBytes)}`
      : '';

  return (
    <button
      type="button"
      onClick={() => navigate('transfers')}
      className="fixed top-4 left-1/2 -translate-x-1/2 z-[55] w-[360px] max-w-[92vw] rounded-2xl bg-[#0B1C30]/95 dark:bg-[#081523]/95 text-white border border-white/15 shadow-[0_18px_50px_rgba(0,0,0,0.45)] backdrop-blur-xl px-4 py-3 flex flex-col gap-2 text-left transition-all toast-enter"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
              isDone
                ? 'bg-emerald-500/20 text-emerald-300'
                : isError
                  ? 'bg-red-500/20 text-red-300'
                  : 'bg-teal-500/20 text-teal-300'
            }`}
          >
            {isDone ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : isError ? (
              <AlertTriangle className="w-4 h-4" />
            ) : isSending ? (
              <ArrowUp className="w-4 h-4" />
            ) : (
              <ArrowDown className="w-4 h-4" />
            )}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[12.5px] font-semibold truncate text-white">
              {liveTransfer.fileName}
            </span>
            <span className="text-[11px] font-mono text-white/65 tabular-nums truncate">
              {isDone
                ? `Completed • ${fmtSize(liveTransfer.totalBytes) || '100%'}`
                : isError
                  ? 'Transfer interrupted — retrying'
                  : `${isSending ? 'Sending' : 'Receiving'}${sizeText ? ` • ${sizeText}` : ''} • ${liveTransfer.speedMbPs} MB/s`}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isDone && !isError && <Loader2 className="w-3.5 h-3.5 text-teal-300 animate-spin" />}
          <span
            className={`font-mono text-[13px] font-bold tabular-nums ${
              isDone ? 'text-emerald-300' : isError ? 'text-red-300' : 'text-teal-300'
            }`}
          >
            {liveTransfer.pct}%
          </span>
        </div>
      </div>

      <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-200 ${
            isDone ? 'bg-emerald-400' : isError ? 'bg-red-400' : 'bg-gradient-to-r from-teal-400 to-cyan-300'
          }`}
          style={{ width: `${Math.max(2, Math.min(100, liveTransfer.pct))}%` }}
        />
      </div>
    </button>
  );
};
