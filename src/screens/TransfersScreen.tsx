import React from 'react';
import {
  ArrowLeft,
  Film,
  FileArchive,
  Image as ImageIcon,
  FileText,
  Pause,
  Play,
  X,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';
import type { TransferItem } from '../types';

export const TransfersScreen: React.FC = () => {
  const { transfers, activeDevice, controlTransfer, cancelTransfer, clearCompletedTransfers, openDownloadFolder, navigate } =
    useSynergi();

  const active = transfers.filter((t) => t.status === 'active' || t.status === 'paused');
  const finished = transfers.filter((t) => t.status !== 'active' && t.status !== 'paused');

  const renderIcon = (kind: TransferItem['kind']) => {
    if (kind === 'video') return <Film className="w-5 h-5" />;
    if (kind === 'archive') return <FileArchive className="w-5 h-5" />;
    if (kind === 'image') return <ImageIcon className="w-5 h-5" />;
    return <FileText className="w-5 h-5" />;
  };

  return (
    <div className="flex flex-col gap-gutter-xl max-w-5xl w-full">
      <header className="flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            aria-label="Back to Phone Files"
            onClick={() => navigate('files')}
            className="w-10 h-10 rounded-full bg-surface-container border border-outline-variant text-on-surface flex items-center justify-center hover:border-primary transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex flex-col">
            <h1 className="font-headline text-headline-lg text-on-surface">Transfer Queue &amp; History</h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Direct phone-to-laptop transfers
            </p>
          </div>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={openDownloadFolder}
            className="px-4 py-2 rounded-full bg-surface-container border border-outline-variant hover:border-primary font-label text-label-lg text-on-surface transition-colors"
          >
            Open Download Folder
          </button>
          <button
            type="button"
            onClick={clearCompletedTransfers}
            className="px-4 py-2 rounded-full bg-surface-container border border-outline-variant hover:border-primary font-label text-label-lg text-on-surface-variant transition-colors"
          >
            Clear Completed
          </button>
        </div>
      </header>

      {/* Active Transfers */}
      <section className="flex flex-col gap-gutter-sm">
        <h2 className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">
          In Progress ({active.length})
        </h2>
        {active.length === 0 ? (
          <div className="bg-surface-container border border-outline-variant rounded-xl p-8 text-center text-on-surface-variant text-body-md">
            All transfers are complete. Drop a file in Phone Files to start a new transfer.
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            {active.map((item) => {
              const pct = Math.min(100, Math.round((item.transferredMb / Math.max(0.1, item.totalMb)) * 100));
              const isIncoming = item.direction === 'phone-to-pc';
              const isPaused = item.status === 'paused';
              return (
                <div
                  key={item.id}
                  className={`glass-panel border rounded-xl p-gutter-lg flex flex-col gap-gutter-sm ${
                    isPaused ? 'border-amber-400/45' : isIncoming ? 'border-primary/35' : 'border-outline-variant'
                  }`}
                >
                  <div className="flex items-center justify-between gap-gutter-md min-w-0">
                    <div className="flex items-center gap-gutter-md min-w-0 flex-1">
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                          isPaused
                            ? 'bg-amber-500/15 text-amber-400'
                            : isIncoming
                              ? 'bg-primary-container text-on-primary-container'
                              : 'bg-secondary-container text-on-secondary-container'
                        }`}
                      >
                        {renderIcon(item.kind)}
                      </div>
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="font-headline text-title-md text-on-surface truncate">
                          {item.fileName}
                        </span>
                        <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums truncate">
                          {isIncoming
                            ? `${activeDevice?.name ?? 'Phone'} → Laptop`
                            : `Laptop → ${activeDevice?.name ?? 'Phone'}`}{' '}
                          • {item.transferredMb} MB / {item.totalMb} MB ({pct}%)
                          {isPaused ? ' • Paused' : ''}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-mono-md text-secondary tabular-nums mr-1">
                        {isPaused ? 'Paused' : `${item.speedMbPs} MB/s`}
                      </span>
                      <button
                        type="button"
                        aria-label={isPaused ? 'Resume transfer' : 'Pause transfer'}
                        onClick={() => void controlTransfer(item.fileName, isPaused ? 'resume' : 'pause', pct)}
                        className="w-8 h-8 rounded-full bg-surface-container-low text-on-surface hover:text-primary flex items-center justify-center"
                      >
                        {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        aria-label="Cancel transfer"
                        onClick={() => cancelTransfer(item.id)}
                        className="w-8 h-8 rounded-full bg-surface-container-low text-on-surface-variant hover:text-error flex items-center justify-center"
                      >
                        <X className="w-[18px] h-[18px]" />
                      </button>
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full bg-surface-container-low overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isPaused ? 'bg-amber-400' : isIncoming ? 'bg-primary-container' : 'bg-secondary'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Completed Transfers */}
      <section className="flex flex-col gap-gutter-sm">
        <h2 className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">
          Completed Today ({finished.length})
        </h2>
        <div className="glass-panel border border-outline-variant rounded-xl divide-y divide-outline-variant overflow-hidden">
          {finished.length === 0 ? (
            <div className="p-8 text-center text-on-surface-variant text-body-sm">No completed transfers yet.</div>
          ) : (
            finished.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between px-gutter-xl py-gutter-md gap-gutter-md"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  {item.status === 'cancelled' ? (
                    <XCircle className="w-5 h-5 text-error shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="font-headline text-title-md text-on-surface truncate">
                      {item.fileName}
                    </span>
                    <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      {item.status === 'cancelled'
                        ? 'Cancelled'
                        : item.direction === 'phone-to-pc'
                          ? `Received from ${activeDevice?.name ?? 'Phone'}`
                          : `Sent to ${activeDevice?.name ?? 'Phone'}`}{' '}
                      • {item.totalMb} MB
                    </span>
                  </div>
                </div>
                <span className="font-mono text-mono-sm text-on-surface-variant shrink-0">
                  {item.timeLabel}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
