import React, { useEffect, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';

interface SplashIntroProps {
  version?: string;
}

/**
 * Glossy 1.6s animated launch intro matching SYNERGi Shift's Mist Pearl & Oceanic Slate design.
 */
export const SplashIntro: React.FC<SplashIntroProps> = ({ version = '3.0.3' }) => {
  const [phase, setPhase] = useState<'in' | 'out' | 'done'>('in');

  useEffect(() => {
    const tOut = window.setTimeout(() => setPhase('out'), 1250);
    const tDone = window.setTimeout(() => setPhase('done'), 1680);
    return () => {
      window.clearTimeout(tOut);
      window.clearTimeout(tDone);
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-surface text-on-surface transition-all duration-400 select-none ${
        phase === 'out' ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Soft radial ambient glow */}
      <div
        aria-hidden="true"
        className="absolute w-[420px] h-[420px] rounded-full bg-primary/12 blur-[90px] pointer-events-none"
      />

      <div className="relative flex flex-col items-center gap-5 px-6 text-center screen-enter">
        {/* Animated Logo Mark */}
        <div className="relative flex items-center justify-center">
          <div className="absolute -inset-3 rounded-[28px] bg-primary/15 blur-xl animate-pulse" />
          <div className="relative w-20 h-20 rounded-[22px] bg-primary-container text-on-primary-container shadow-[0_18px_46px_rgba(27,104,113,0.35)] flex items-center justify-center">
            <ArrowLeftRight className="w-10 h-10" strokeWidth={2.3} />
          </div>
        </div>

        {/* Title & Tagline */}
        <div className="flex flex-col items-center gap-1.5">
          <h1 className="font-headline text-[30px] font-bold tracking-tight text-on-surface leading-none">
            SYNERGi Shift
          </h1>
          <p className="font-body text-[13.5px] text-on-surface-variant">
            Seamless Phone &amp; PC Continuity
          </p>
        </div>

        {/* Smooth Progress Sweep */}
        <div className="w-44 h-1 rounded-full bg-surface-container-high overflow-hidden mt-1">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary via-secondary to-primary transition-all ease-out"
            style={{
              width: phase === 'out' ? '100%' : '82%',
              transitionDuration: '1100ms',
            }}
          />
        </div>
      </div>

      {/* Subtle Footer Attribution */}
      <div className="absolute bottom-7 flex flex-col items-center gap-0.5 text-center px-4">
        <span className="font-label text-[11.5px] text-on-surface-variant">
          Designed and Built by Synergi Group
        </span>
        <span className="font-mono text-[10.5px] text-on-surface-variant/70">
          v{version}
        </span>
      </div>
    </div>
  );
};
