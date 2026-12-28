// Crisp synthesized Web Audio cues for SYNERGi Shift (zero asset bloat, macOS & Windows)
export type SoundKind = 'success' | 'connect' | 'disconnect' | 'error';

let audioCtx: AudioContext | null = null;
let soundEnabled = true;

export function setSoundsEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

function getCtx(): AudioContext | null {
  if (!soundEnabled) return null;
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  peakGain = 0.08
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playSound(kind: SoundKind): void {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    switch (kind) {
      case 'success':
        // Warm ascending triad chime (C5 -> E5 -> G5)
        playTone(ctx, 523.25, 0, 0.14, 'sine', 0.075);
        playTone(ctx, 659.25, 0.08, 0.16, 'sine', 0.075);
        playTone(ctx, 783.99, 0.16, 0.24, 'sine', 0.08);
        break;
      case 'connect':
        // Crisp gentle double pip (E5 -> A5)
        playTone(ctx, 659.25, 0, 0.12, 'sine', 0.07);
        playTone(ctx, 880.0, 0.09, 0.20, 'sine', 0.075);
        break;
      case 'disconnect':
        // Soft descending alert (G4 -> D4)
        playTone(ctx, 392.0, 0, 0.18, 'triangle', 0.065);
        playTone(ctx, 293.66, 0.13, 0.26, 'triangle', 0.06);
        break;
      case 'error':
        // Distinct alert double-pulse (A3 -> F3)
        playTone(ctx, 220.0, 0, 0.14, 'sawtooth', 0.045);
        playTone(ctx, 174.61, 0.15, 0.22, 'sawtooth', 0.045);
        break;
    }
  } catch {
    // Ignore autoplay or audio device failures silently
  }
}
