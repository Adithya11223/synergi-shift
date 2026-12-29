import React, { useEffect, useState } from 'react';
import { KeyRound, Copy, Check, X, ShieldCheck } from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';

/**
 * Floating OTP / Verification Code popup with 1-click Copy and 60s auto-clear clipboard safety.
 */
export const OtpPopup: React.FC = () => {
  const { otpItem, dismissOtp, copyTextToClipboard } = useSynergi();
  const [copied, setCopied] = useState(false);
  const [autoClear, setAutoClear] = useState(true);

  useEffect(() => {
    setCopied(false);
  }, [otpItem?.ts]);

  useEffect(() => {
    if (!otpItem) return;
    const t = window.setTimeout(() => dismissOtp(), 45000);
    return () => window.clearTimeout(t);
  }, [otpItem, dismissOtp]);

  if (!otpItem) return null;

  const handleCopy = async () => {
    await copyTextToClipboard(otpItem.code, `OTP ${otpItem.code} copied!`);
    setCopied(true);
    if (autoClear) {
      const codeSnap = otpItem.code;
      window.setTimeout(async () => {
        try {
          if (window.synergi?.readClipboardText && window.synergi?.writeClipboardText) {
            const cur = await window.synergi.readClipboardText();
            if (cur.trim() === codeSnap) {
              await window.synergi.writeClipboardText('');
            }
          }
        } catch {}
      }, 60000);
    }
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed top-5 right-5 z-[65] w-[310px] max-w-[92vw] rounded-2xl glass-panel border border-secondary/45 shadow-[0_24px_60px_rgba(0,0,0,0.34)] p-4 flex flex-col gap-3 toast-enter">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <KeyRound className="w-4 h-4" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-label text-[11px] font-semibold text-secondary">Verification Code</span>
            <span className="font-body text-[11px] text-on-surface-variant truncate">
              {otpItem.app} • {otpItem.deviceName}
            </span>
          </div>
        </div>
        <button
          type="button"
          aria-label="Dismiss OTP"
          onClick={dismissOtp}
          className="w-7 h-7 rounded-full hover:bg-surface-container-low text-on-surface-variant flex items-center justify-center shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="rounded-xl bg-surface-container-low border border-outline-variant/60 px-4 py-3 flex items-center justify-between gap-3">
        <span className="font-mono text-[26px] font-bold tracking-[0.18em] text-on-surface tabular-nums select-all truncate">
          {otpItem.code}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <button
        type="button"
        onClick={() => setAutoClear((v) => !v)}
        className="flex items-center gap-1.5 text-[11px] font-body text-on-surface-variant hover:text-on-surface w-fit"
      >
        <ShieldCheck className={`w-3.5 h-3.5 ${autoClear ? 'text-secondary' : 'opacity-40'}`} />
        <span>Auto-clear clipboard after 60s ({autoClear ? 'ON' : 'OFF'})</span>
      </button>
    </div>
  );
};
