import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchGeminiSpeechAudio } from '../../services/api';
import type { LanguageCode } from '../../types/api';
import { cleanSpeechText } from './cleanSpeechText';

const LANG_BCP47: Record<LanguageCode, string> = {
  gu: 'gu-IN',
  hi: 'hi-IN',
  en: 'en-IN',
  mr: 'mr-IN',
  ta: 'ta-IN',
  bn: 'bn-IN',
};

export function useSpeechSynthesis() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const manualStopRef = useRef(false);
  const requestRef = useRef(0);

  const stop = useCallback(() => {
    requestRef.current += 1;
    manualStopRef.current = true;
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.resume();
        window.speechSynthesis.cancel();
      } catch {
        // ignore browser speechSynthesis errors
      }
    }
    utteranceRef.current = null;
    setIsSpeaking(false);
  }, []);

  useEffect(() => () => { stop(); }, [stop]);

  const speak = useCallback(
    async (
      text: string,
      language: LanguageCode,
      rate = 0.88,
      onComplete?: () => void,
    ) => {
      text = cleanSpeechText(text);
      if (!text) {
        onComplete?.();
        return;
      }
      stop();
      manualStopRef.current = false;
      const requestId = requestRef.current;

      // Step 1: Try authentic Gemini Neural TTS audio from backend
      try {
        setIsSpeaking(true);
        const audioBlob = await fetchGeminiSpeechAudio(text, language);
        if (manualStopRef.current || requestId !== requestRef.current) return;

        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        audioRef.current = audio;
        let usedFallback = false;
        const fallback = () => {
          if (usedFallback) return;
          usedFallback = true;
          URL.revokeObjectURL(audioUrl);
          audioRef.current = null;
          if (requestId === requestRef.current && !manualStopRef.current) {
            speakBrowserNative(text, language, rate, onComplete);
          }
        };

        audio.onended = () => {
          setIsSpeaking(false);
          audioRef.current = null;
          URL.revokeObjectURL(audioUrl);
          if (!manualStopRef.current) {
            onComplete?.();
          }
        };

        audio.onerror = fallback;

        try { await audio.play(); } catch { fallback(); }
        return;
      } catch {
        // Step 2: Fall back to native browser SpeechSynthesis if Gemini is unavailable
        if (requestId === requestRef.current && !manualStopRef.current) {
          speakBrowserNative(text, language, rate, onComplete);
        }
      }
    },
    [stop],
  );

  const speakBrowserNative = useCallback(
    (
      text: string,
      language: LanguageCode,
      rate = 0.88,
      onComplete?: () => void,
    ) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
        setIsSpeaking(false);
        onComplete?.();
        return;
      }

      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utteranceRef.current = utterance; // Prevent GC mid-speech
      const targetLang = LANG_BCP47[language];
      const voices = window.speechSynthesis.getVoices();

      // Prefer Google/Female/Premium regional voice matching language prefix
      const match =
        voices.find(
          (v) =>
            (v.name.includes('Google') || v.name.includes('Female') || v.name.includes('Premium')) &&
            v.lang.toLowerCase().startsWith(language),
        ) || voices.find((v) => v.lang.toLowerCase().startsWith(language));

      if (match) {
        utterance.voice = match;
        utterance.lang = match.lang;
      } else {
        utterance.lang = targetLang;
      }
      utterance.rate = rate;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        setIsSpeaking(false);
        utteranceRef.current = null;
        if (!manualStopRef.current) {
          onComplete?.();
        }
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        utteranceRef.current = null;
      };
      window.speechSynthesis.speak(utterance);
    },
    [],
  );

  return { isSpeaking, speak, stop };
}
