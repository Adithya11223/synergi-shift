import React, { useEffect, useState } from 'react';
import { Phone, PhoneOff, PhoneCall, Smartphone } from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Call Handoff floating popup synced live from the connected Android phone.
 * Shows caller name/number with real Answer and Hang up buttons.
 */
export const CallHandoffPopup: React.FC = () => {
  const { callState, sendCallAction } = useSynergi();
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!callState || callState.state !== 'active') {
      setElapsed(0);
      return;
    }
    const started = Date.now();
    const id = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [callState?.state, callState?.timestamp]);

  if (!callState || callState.state === 'idle') return null;

  const isRinging = callState.state === 'ringing';

  return (
    <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[60] w-[350px] max-w-[92vw] rounded-2xl glass-panel border border-outline-variant/65 shadow-[0_24px_64px_rgba(0,0,0,0.34)] p-4 flex flex-col gap-3 toast-enter">
      <div className="flex items-center gap-3">
        <div
          className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
            isRinging
              ? 'bg-emerald-500/15 text-emerald-500 animate-pulse'
              : 'bg-primary/15 text-primary'
          }`}
        >
          {isRinging ? <PhoneCall className="w-6 h-6" /> : <Phone className="w-6 h-6" />}
        </div>
        <div className="flex flex-col min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] font-label text-on-surface-variant">
            <Smartphone className="w-3 h-3" />
            <span className="truncate">
              {callState.deviceName} • {isRinging ? 'Incoming call' : `Active • ${formatElapsed(elapsed)}`}
            </span>
          </div>
          <span className="font-headline text-title-md text-on-surface truncate">
            {callState.caller || 'Incoming Call'}
          </span>
          {callState.number && callState.number !== callState.caller && (
            <span className="font-mono text-[11.5px] text-on-surface-variant truncate">
              {callState.number}
            </span>
          )}
        </div>
      </div>

      <div className={`grid gap-2.5 ${isRinging ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {isRinging && (
          <button
            type="button"
            onClick={() => void sendCallAction('answer')}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-label text-label-sm shadow-sm transition-colors"
          >
            <Phone className="w-4 h-4" />
            Answer
          </button>
        )}
        <button
          type="button"
          onClick={() => void sendCallAction('hangup')}
          className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-red-600 hover:bg-red-500 text-white font-label text-label-sm shadow-sm transition-colors"
        >
          <PhoneOff className="w-4 h-4" />
          {isRinging ? 'Decline' : 'Hang up'}
        </button>
      </div>
    </div>
  );
};
