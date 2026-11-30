/**
 * Lightweight Web Audio cues for ElderShield voice call state transitions
 * (unlocks audio playback on user gesture and plays soft chime cues without external assets).
 */

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Ctor = window.AudioContext || (window as any).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new Ctor();
  }
  return sharedCtx;
}

export function unlockCallAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

export function playCallTone(kind: 'start' | 'ready' | 'end', enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime + 0.01;
    const notes: Array<{ freq: number; delay: number; duration: number; gain: number }> =
      kind === 'start'
        ? [
            { freq: 523.25, delay: 0, duration: 0.08, gain: 0.045 },
            { freq: 659.25, delay: 0.085, duration: 0.11, gain: 0.05 },
          ]
        : kind === 'end'
          ? [
              { freq: 523.25, delay: 0, duration: 0.08, gain: 0.04 },
              { freq: 392.0, delay: 0.085, duration: 0.12, gain: 0.04 },
            ]
          : [{ freq: 587.33, delay: 0, duration: 0.08, gain: 0.038 }];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.delay);
      amp.gain.setValueAtTime(0.0001, now + n.delay);
      amp.gain.exponentialRampToValueAtTime(n.gain, now + n.delay + 0.015);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.duration);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.duration + 0.02);
    }
  } catch {
    // Web Audio chimes are non-essential feedback; ignore browser restriction errors.
  }
}
