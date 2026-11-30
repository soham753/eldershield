import { SPEECH_STREAM_URL } from '../../services/api';
import type { LanguageCode } from '../../types/api';
import type { VoiceVariant } from './voicePreference';

/** Stream little-endian mono PCM and schedule the frames in arrival order. */
export async function streamSpeech(
  text: string,
  language: LanguageCode,
  variant: VoiceVariant,
  rate: number,
  signal: AbortSignal,
  onStarted: () => void,
): Promise<void> {
  const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) throw new Error('Streaming audio is not supported');
  const context = new AudioContextClass();
  const sources = new Set<AudioBufferSourceNode>();
  const stop = () => {
    sources.forEach((source) => { try { source.stop(); } catch { /* Already ended. */ } });
    void context.close().catch(() => {});
  };
  signal.addEventListener('abort', stop, { once: true });
  try {
    let resumeTimer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        context.resume(),
        new Promise<never>((_resolve, reject) => { resumeTimer = setTimeout(() => reject(new Error('Audio playback is blocked')), 1500); }),
      ]);
    } finally { if (resumeTimer) clearTimeout(resumeTimer); }
    if (signal.aborted) throw new Error('Speech cancelled');
    if (context.state !== 'running') throw new Error('Audio playback is blocked');
    const response = await fetch(SPEECH_STREAM_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language, voice_variant: variant }), signal,
    });
    if (!response.ok || !response.body) throw new Error('Streaming speech unavailable');
    const reader = response.body.getReader();
    let trailing: number | undefined;
    let nextStart = context.currentTime + 0.06;
    let started = false;
    let lastFinished: Promise<void> = Promise.resolve();
    const playbackRate = Math.max(0.5, Math.min(1.5, rate));
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value?.length) continue;
      let bytes = value;
      if (trailing !== undefined) {
        bytes = new Uint8Array(value.length + 1);
        bytes[0] = trailing;
        bytes.set(value, 1);
      }
      trailing = bytes.length % 2 ? bytes[bytes.length - 1] : undefined;
      const sampleCount = Math.floor(bytes.length / 2);
      if (!sampleCount) continue;
      const audio = context.createBuffer(1, sampleCount, 24000);
      const samples = audio.getChannelData(0);
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      for (let i = 0; i < sampleCount; i++) samples[i] = view.getInt16(i * 2, true) / 32768;
      const source = context.createBufferSource();
      source.buffer = audio;
      source.playbackRate.value = playbackRate;
      source.connect(context.destination);
      sources.add(source);
      lastFinished = new Promise((resolve) => { source.onended = () => { sources.delete(source); resolve(); }; });
      nextStart = Math.max(nextStart, context.currentTime + 0.02);
      source.start(nextStart);
      nextStart += audio.duration / playbackRate;
      if (!started) { started = true; onStarted(); }
    }
    if (!started || trailing !== undefined) throw new Error('Invalid speech audio stream');
    await Promise.race([
      lastFinished,
      new Promise<void>((resolve) => {
        if (signal.aborted) { resolve(); return; }
        signal.addEventListener('abort', () => resolve(), { once: true });
      }),
    ]);
  } finally {
    signal.removeEventListener('abort', stop);
    stop();
  }
}
