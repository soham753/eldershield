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
