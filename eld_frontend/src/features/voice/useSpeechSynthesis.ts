import { useCallback, useEffect, useRef, useState } from 'react';
import { subscribeHealth, fetchSpeechAudio } from '../../services/api';
import type { LanguageCode } from '../../types/api';
import { cleanSpeechText } from './cleanSpeechText';
import { splitSpeechText } from './speechSegments';
import { getVoiceVariant } from './voicePreference';
import { streamSpeech } from './streamSpeech';

const LANG_BCP47: Record<LanguageCode, string> = {
  gu: 'gu-IN', hi: 'hi-IN', en: 'en-IN', mr: 'mr-IN', ta: 'ta-IN', bn: 'bn-IN',
};

export type SpeechStatus = 'idle' | 'preparing' | 'playing' | 'browser' | 'blocked' | 'unavailable';

export function useSpeechSynthesis() {
  const [speechStatus, setSpeechStatus] = useState<SpeechStatus>('idle');
  const [speechProvider, setSpeechProvider] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const requestsRef = useRef(new Set<AbortController>());
  const retryRef = useRef<(() => void) | null>(null);
  const replayRef = useRef<(() => void) | null>(null);
  const pendingStartRef = useRef<(() => void) | null>(null);
  const requestRef = useRef(0);
  const cloudConfiguredRef = useRef(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
    }
    return subscribeHealth((health) => {
      cloudConfiguredRef.current = Boolean(health?.providers.deepgram_configured);
    });
  }, []);

  const releaseAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = null;
  }, []);

  const stop = useCallback(() => {
    requestRef.current++;
    requestsRef.current.forEach((request) => request.abort());
    requestsRef.current.clear();
    retryRef.current = null;
    pendingStartRef.current?.();
    releaseAudio();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch { /* Browser speech may already be closed. */ }
    }
    utteranceRef.current = null;
    setSpeechStatus('idle');
    setSpeechProvider('');
  }, [releaseAudio]);

  useEffect(() => () => { stop(); }, [stop]);

  const retryPlayback = useCallback(() => {
    if (retryRef.current) retryRef.current();
    else replayRef.current?.();
  }, []);

  const speak = useCallback((rawText: string, language: LanguageCode, rate = 0.88, onComplete?: () => void, onReady?: () => void) => {
    const text = cleanSpeechText(rawText);
    const voiceVariant = getVoiceVariant();
    stop();
    if (!text) { onReady?.(); onComplete?.(); return; }
    replayRef.current = () => {
      speak(rawText, language, rate, onComplete);
    };
    const requestId = requestRef.current;
    const segments = splitSpeechText(text);
    let ready = false;
    const current = () => requestId === requestRef.current;
    const notifyReady = () => {
      if (ready) return;
      ready = true;
      if (pendingStartRef.current === notifyReady) pendingStartRef.current = null;
      onReady?.();
    };
    pendingStartRef.current = notifyReady;
    setSpeechStatus('preparing');
    const prepared = new Map<number, Promise<Awaited<ReturnType<typeof fetchSpeechAudio>> | null>>();
    const prepareSegment = (index: number) => {
      if (!prepared.has(index)) {
        const controller = new AbortController();
        requestsRef.current.add(controller);
        const timer = window.setTimeout(() => controller.abort(), 18000);
        prepared.set(index, fetchSpeechAudio(segments[index], language, controller.signal, voiceVariant)
          .catch(() => null)
          .finally(() => { window.clearTimeout(timer); requestsRef.current.delete(controller); }));
      }
      return prepared.get(index)!;
    };

    const useBrowser = (remainingText: string) => {
      if (!current()) return;
      releaseAudio();
      if (typeof window === 'undefined' || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
        setSpeechStatus('unavailable');
        notifyReady();
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(remainingText);
      utteranceRef.current = utterance;
      utterance.lang = LANG_BCP47[language];
      utterance.rate = rate;
      const voices = window.speechSynthesis.getVoices();
      const matchingVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith(language));
      const match = matchingVoices[voiceVariant === 'alternate' && matchingVoices.length > 1 ? 1 : 0];
      if (voices.length && !match) {
        utteranceRef.current = null;
        setSpeechStatus('unavailable');
        notifyReady();
        return;
      }
      if (match) utterance.voice = match;
      const timeout = window.setTimeout(() => {
        if (!current() || utteranceRef.current !== utterance) return;
        setSpeechStatus('blocked');
        retryRef.current = () => useBrowser(remainingText);
        notifyReady();
      }, 2000);
      utterance.onstart = () => {
        if (!current() || utteranceRef.current !== utterance) return;
        window.clearTimeout(timeout);
        retryRef.current = null;
        setSpeechProvider('browser');
        setSpeechStatus('browser');
        notifyReady();
      };
      utterance.onend = () => {
        window.clearTimeout(timeout);
        if (!current() || utteranceRef.current !== utterance) return;
        retryRef.current = null;
        utteranceRef.current = null;
        setSpeechStatus('idle');
        notifyReady();
        onComplete?.();
      };
      utterance.onerror = () => {
        window.clearTimeout(timeout);
        if (!current() || utteranceRef.current !== utterance) return;
        setSpeechStatus('unavailable');
        retryRef.current = () => useBrowser(remainingText);
        notifyReady();
      };
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        window.clearTimeout(timeout);
        setSpeechStatus('unavailable');
        notifyReady();
      }
    };

    const playSegment = async (index: number): Promise<void> => {
      if (!current()) return;
      if (index >= segments.length) {
        releaseAudio();
        setSpeechStatus('idle');
        onComplete?.();
        return;
      }
      if (!cloudConfiguredRef.current) {
        useBrowser(segments.slice(index).join(' '));
        return;
      }
      setSpeechStatus('preparing');
      if (window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) {
        const controller = new AbortController();
        requestsRef.current.add(controller);
        let started = false;
        const timer = window.setTimeout(() => controller.abort(), 18000);
        try {
          await streamSpeech(segments[index], language, voiceVariant, rate, controller.signal, () => {
            if (!current()) return;
            started = true;
            window.clearTimeout(timer);
            setSpeechProvider('deepgram');
            setSpeechStatus('playing');
            notifyReady();
          });
          if (current()) await playSegment(index + 1);
          return;
        } catch (err) {
          if (!current()) return;
          if (started) {
            // The listener may have heard part of this segment; never replay it automatically.
            setSpeechStatus('unavailable');
            notifyReady();
            return;
          }
          if (err instanceof Error && err.message === 'Audio playback is blocked') {
            retryRef.current = () => {
              if (!current()) return;
              void playSegment(index);
            };
            setSpeechStatus('blocked');
            notifyReady();
            return;
          }
          // Before any audio was heard, fall back to batch and then browser speech.
        } finally {
          window.clearTimeout(timer);
          requestsRef.current.delete(controller);
        }
      }
      try {
        const result = await prepareSegment(index);
        if (!current()) return;
        if (!result) throw new Error('Cloud speech unavailable');
        releaseAudio();
        const url = URL.createObjectURL(result.audio);
        const audio = new Audio(url);
        audio.playbackRate = Math.max(0.5, Math.min(1.5, rate));
        audioUrlRef.current = url;
        audioRef.current = audio;
        setSpeechProvider(result.provider);
        let failed = false;
        const fallback = () => {
          if (failed || !current() || audioRef.current !== audio) return;
          failed = true;
          requestsRef.current.forEach((request) => request.abort());
          requestsRef.current.clear();
          useBrowser(segments.slice(index).join(' '));
        };
        audio.onended = () => {
          if (!current() || audioRef.current !== audio) return;
          releaseAudio();
          void playSegment(index + 1);
        };
        audio.onerror = fallback;
        const attemptPlayback = () => {
          if (!current() || audioRef.current !== audio) return;
          setSpeechStatus('preparing');
          // This call is synchronous on retry, preserving the user's click gesture.
          void audio.play().then(() => {
            if (!current() || audioRef.current !== audio) return;
            retryRef.current = null;
            setSpeechStatus('playing');
            notifyReady();
            if (index + 1 < segments.length) void prepareSegment(index + 1);
          }).catch((error: unknown) => {
            if (!current() || audioRef.current !== audio) return;
            if (error instanceof DOMException && error.name === 'NotAllowedError') {
              retryRef.current = attemptPlayback;
              setSpeechStatus('blocked');
              notifyReady();
            } else {
              fallback();
            }
          });
        };
        attemptPlayback();
      } catch {
        if (!current()) return;
        useBrowser(segments.slice(index).join(' '));
      }
    };
    void playSegment(0);
  }, [releaseAudio, stop]);

  return { isSpeaking: speechStatus === 'playing' || speechStatus === 'browser', speechStatus, speechProvider, speak, stop, retryPlayback };
}
