/** Stop only after sound has been heard and then remains quiet for a full pause. */
export function createSilenceDetector(onSilence: () => void, silenceMs = 3500, threshold = 0.08) {
  let heardSound = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const reset = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    heardSound = false;
  };
  return {
    update(level: number) {
      if (level >= threshold) {
        heardSound = true;
        if (timer !== undefined) clearTimeout(timer);
        timer = undefined;
      } else if (heardSound && timer === undefined) {
        timer = setTimeout(() => { reset(); onSilence(); }, silenceMs);
      }
    },
    reset,
  };
}

export interface AdaptiveVadOptions {
  onSpeechEnd: () => void;
  onCountdown?: (secondsRemaining: number | null) => void;
  onSpeechStart?: () => void;
  silenceMs?: number;
  minThreshold?: number;
  maxThreshold?: number;
}

/**
 * Adaptive voice-activity detector for hands-free call turns.
 * Calibrates ambient noise floor so quiet voices are caught without noisy rooms blocking auto-send.
 */
export function createAdaptiveVad({
  onSpeechEnd,
  onCountdown,
  onSpeechStart,
  silenceMs = 1800,
  minThreshold = 0.055,
  maxThreshold = 0.22,
}: AdaptiveVadOptions) {
  let currentSilenceMs = Math.max(800, silenceMs);
  let heardSound = false;
  let speechFrames = 0;
  let noiseFloor = 0.03;
  let calibratedFrames = 0;
  let silenceTimer: ReturnType<typeof setTimeout> | undefined;
  let countdownInterval: ReturnType<typeof setInterval> | undefined;

  const clearTimers = (emitNull = true) => {
    if (silenceTimer !== undefined) {
      clearTimeout(silenceTimer);
      silenceTimer = undefined;
    }
    if (countdownInterval !== undefined) {
      clearInterval(countdownInterval);
      countdownInterval = undefined;
    }
    if (emitNull) onCountdown?.(null);
  };

  const reset = () => {
    clearTimers(true);
    heardSound = false;
    speechFrames = 0;
    noiseFloor = 0.03;
    calibratedFrames = 0;
  };

  const startSilenceCountdown = () => {
    if (silenceTimer !== undefined) return;
    let remaining = Math.max(1, Math.ceil(currentSilenceMs / 1000));
    onCountdown?.(remaining);
    countdownInterval = setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        onCountdown?.(remaining);
      } else {
        if (countdownInterval !== undefined) {
          clearInterval(countdownInterval);
          countdownInterval = undefined;
        }
        onCountdown?.(null);
      }
    }, 1000);
    silenceTimer = setTimeout(() => {
      reset();
      onSpeechEnd();
    }, currentSilenceMs);
  };

  const triggerSpeechActivity = () => {
    if (!heardSound) {
      heardSound = true;
      onSpeechStart?.();
    }
    clearTimers(true);
  };

  const update = (level: number) => {
    if (!heardSound && calibratedFrames < 10 && level < 0.14) {
      noiseFloor = calibratedFrames === 0 ? level : noiseFloor * 0.7 + level * 0.3;
      calibratedFrames += 1;
    }

    const threshold = Math.min(maxThreshold, Math.max(minThreshold, noiseFloor * 1.9));
    if (level >= threshold) {
      speechFrames += 1;
      // Require 2 frames or a clear peak above threshold to ignore button-click transients.
      if (heardSound || speechFrames >= 2 || level >= threshold * 1.35) {
        triggerSpeechActivity();
      }
    } else {
      speechFrames = 0;
      if (!heardSound && level > 0.002 && level < threshold * 0.85) {
        noiseFloor = noiseFloor * 0.92 + level * 0.08;
      }
      if (heardSound && silenceTimer === undefined) {
        startSilenceCountdown();
      }
    }
  };

  return {
    update,
    markSpeechActivity: triggerSpeechActivity,
    hasHeardSpeech: () => heardSound,
    setSilenceMs(nextMs: number) {
      currentSilenceMs = Math.max(800, nextMs);
    },
    reset,
  };
}
