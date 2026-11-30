import { useEffect, useRef, useState } from 'react';

/**
 * Real-time microphone audio level analyzer using Web Audio API.
 * Calculates normalized RMS volume (0.0 to 1.0) while isActive is true.
 * Automatically cleans up audio tracks and audio context when inactive.
 */
export function useMicAudioLevel(isActive: boolean, externalStream?: MediaStream | null): number {
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const animFrameRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!isActive) {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      setAudioLevel(0);
      return;
    }

    let isMounted = true;

    async function initAudio() {
      try {
        const hasExternal = Boolean(
          externalStream && externalStream.getAudioTracks().some((track) => track.readyState === 'live'),
        );
        if (!hasExternal && (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)) {
          return;
        }

        const stream = hasExternal
          ? (externalStream as MediaStream)
          : await navigator.mediaDevices.getUserMedia({
              audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              },
            });

        if (!isMounted) {
          if (!hasExternal) {
            stream.getTracks().forEach((track) => track.stop());
          }
          return;
        }

        streamRef.current = hasExternal ? null : stream;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContextClass) return;

        const audioCtx = new AudioContextClass();
        audioCtxRef.current = audioCtx;
        if (audioCtx.state === 'suspended') {
          void audioCtx.resume().catch(() => {});
        }

        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.4;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        let smoothedLevel = 0;

        const checkVolume = () => {
          if (!isMounted) return;

          analyser.getByteFrequencyData(dataArray);

          // Calculate average energy
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const rawAvg = sum / dataArray.length; // 0 to 255
          const normalized = Math.min(1, Math.max(0, rawAvg / 128));

          // Simple low-pass smoothing for natural fluid UI motion
          smoothedLevel = smoothedLevel * 0.6 + normalized * 0.4;
          setAudioLevel(Number(smoothedLevel.toFixed(3)));

          animFrameRef.current = requestAnimationFrame(checkVolume);
        };

        checkVolume();
      } catch {
        // User denied mic permission or media device error - fail gracefully
        if (isMounted) setAudioLevel(0);
      }
    }

    initAudio();

    return () => {
      isMounted = false;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [isActive, externalStream]);

  return audioLevel;
}
