import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageCode } from '../../types/api';
import { useMicAudioLevel } from './useMicAudioLevel';
import { useSpeechSynthesis } from './useSpeechSynthesis';
import { fetchHealth, transcribeRecording } from '../../services/api';

const LANG_BCP47: Record<LanguageCode, string> = {
  gu: 'gu-IN',
  hi: 'hi-IN',
  en: 'en-IN',
  mr: 'mr-IN',
  ta: 'ta-IN',
  bn: 'bn-IN',
};

interface UseVoiceraVoiceOptions {
  language: LanguageCode;
  autoListen?: boolean;
  voiceEnabled?: boolean;
  isThinking?: boolean;
  speechRate?: number;
  silenceTimeoutMs?: number;
  onSendTranscript: (transcript: string) => void;
}

export type VoiceErrorCode =
  | 'mic_denied'
  | 'no_speech'
  | 'network'
  | 'unsupported'
  | 'unknown'
  | null;

/**
 * Unified Voicera voice-to-text & text-to-speech hook:
 * - Web Speech API (continuous + interimResults) with live transcript updates
 * - Real-time Web Audio API audioLevel metering (0.0 to 1.0)
 * - 3.0-second silence auto-send calibrated for senior cadence + 25-second inactivity guard
 * - Safe SpeechSynthesis with utterance retention & Chrome GC prevention
 * - Resilient auto-listen loop with voice error mapping
 */
export function useVoiceraVoice({
  language,
  autoListen = false,
  voiceEnabled = true,
  isThinking = false,
  speechRate = 0.85,
  silenceTimeoutMs = 2200,
  onSendTranscript,
}: UseVoiceraVoiceOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isResponding, setIsResponding] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const { speak: speakAudio, stop: stopAudio, isSpeaking } = useSpeechSynthesis();
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<VoiceErrorCode>(null);
  const [silenceSecondsRemaining, setSilenceSecondsRemaining] = useState<number | null>(null);
  const [deepgramAvailable, setDeepgramAvailable] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingSetupRef = useRef<Promise<void> | null>(null);
  const sessionRef = useRef(0);
  const submittingRef = useRef(false);
  const finishRef = useRef<(submit: boolean) => void>(() => {});

  useEffect(() => {
    let active = true;
    fetchHealth().then((health) => { if (active) setDeepgramAvailable(Boolean(health.providers.deepgram_configured)); }).catch(() => {});
    return () => { active = false; };
  }, []);

  // Real-time microphone audio level (RMS)
  const audioLevel = useMicAudioLevel(isListening);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const inactivityTimerRef = useRef<number | null>(null);
  const transcriptRef = useRef('');
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const isManualStopRef = useRef(false);
  const isManualRecognitionStopRef = useRef(false);

  // State refs to eliminate stale closure bugs
  const isAutoListenRef = useRef(autoListen);
  const isVoiceEnabledRef = useRef(voiceEnabled);
  const isThinkingRef = useRef(isThinking);
  const isRespondingRef = useRef(isResponding);
  const isListeningRef = useRef(isListening);
  const onSendRef = useRef(onSendTranscript);
  const silenceTimeoutRef = useRef(silenceTimeoutMs);

  useEffect(() => {
    isAutoListenRef.current = autoListen;
    isVoiceEnabledRef.current = voiceEnabled;
    isThinkingRef.current = isThinking;
    isRespondingRef.current = isResponding;
    isListeningRef.current = isListening;
    onSendRef.current = onSendTranscript;
    silenceTimeoutRef.current = silenceTimeoutMs;
  }, [autoListen, voiceEnabled, isThinking, isResponding, isListening, onSendTranscript, silenceTimeoutMs]);

  const browserSupported =
    typeof window !== 'undefined' &&
    Boolean(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition,
    );
  const isSupported = browserSupported || (deepgramAvailable && typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia));

  const clearSilenceTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    setSilenceSecondsRemaining(null);
  }, []);

  const startListening = useCallback(() => {
    if (submittingRef.current) return false;
    if (!recognitionRef.current && !deepgramAvailable) {
      setVoiceError('unsupported');
      return false;
    }

    setVoiceError(null);
    stopAudio();
    setLiveTranscript('');
    transcriptRef.current = '';
    clearSilenceTimers();
    isManualRecognitionStopRef.current = false;
    const session = ++sessionRef.current;
    submittingRef.current = false;

    if (isListeningRef.current) return true;

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.lang = LANG_BCP47[language];
          recognitionRef.current.start();
        } catch (error) {
          if (!deepgramAvailable) throw error;
        }
      }
      setIsListening(true);

      if (deepgramAvailable && typeof MediaRecorder !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        recordingSetupRef.current = navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
          if (session !== sessionRef.current) { stream.getTracks().forEach((track) => track.stop()); return; }
          streamRef.current = stream;
          chunksRef.current = [];
          const recorder = new MediaRecorder(stream);
          recorderRef.current = recorder;
          recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
          recorder.start();
        }).catch(() => { if (!recognitionRef.current) { setVoiceError('mic_denied'); setIsListening(false); } });
      }

      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      inactivityTimerRef.current = window.setTimeout(() => {
        if (isListeningRef.current) finishRef.current(true);
      }, 30000); // 30s inactivity guard
    } catch {
      return false;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsResponding(false);
    return true;
  }, [clearSilenceTimers, language, deepgramAvailable, stopAudio]);

  // Initialize SpeechRecognition once
  useEffect(() => {
    if (!browserSupported) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = LANG_BCP47[language];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);

      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setLiveTranscript(transcript);
      transcriptRef.current = transcript;

      // A final result can arrive after Stop; retain it without scheduling another send.
      if (isManualRecognitionStopRef.current) return;

      // Reset & start silence timer
      clearSilenceTimers();

      const timeoutMs = silenceTimeoutRef.current;
      let remainingSec = Math.ceil(timeoutMs / 1000);
      setSilenceSecondsRemaining(remainingSec);

      countdownIntervalRef.current = window.setInterval(() => {
        remainingSec -= 1;
        if (remainingSec > 0) {
          setSilenceSecondsRemaining(remainingSec);
        } else {
          setSilenceSecondsRemaining(null);
          if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
        }
      }, 1000);

      silenceTimerRef.current = window.setTimeout(() => {
        clearSilenceTimers();
        if (transcriptRef.current.trim() && recognitionRef.current) {
          isManualRecognitionStopRef.current = true;
          try {
            recognitionRef.current.stop();
          } catch {
            // ignore
          }
          finishRef.current(true);
        }
      }, timeoutMs);
    };

    rec.onend = () => {
      if (!recorderRef.current && !recordingSetupRef.current) setIsListening(false);
      clearSilenceTimers();

      // Recognition can end before the silence timer fires.
      if (!isManualRecognitionStopRef.current && transcriptRef.current.trim()) {
        finishRef.current(true);
        return;
      }

      // Auto-listen loop: seamlessly restart after speech finishes
      if (isAutoListenRef.current && !isManualRecognitionStopRef.current) {
        window.setTimeout(() => {
          if (
            isAutoListenRef.current &&
            !isManualRecognitionStopRef.current &&
            !(typeof window !== 'undefined' && window.speechSynthesis?.speaking) &&
            !isRespondingRef.current &&
            !isThinkingRef.current
          ) {
            startListening();
          }
        }, 800);
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onerror = (event: any) => {
      if (recorderRef.current || recordingSetupRef.current) return;
      setIsListening(false);
      clearSilenceTimers();
      const err = event?.error;
      if (err === 'not-allowed' || err === 'service-not-allowed' || err === 'audio-capture') {
        setVoiceError('mic_denied');
      } else if (err === 'no-speech') {
        setVoiceError('no_speech');
      } else if (err === 'network') {
        setVoiceError('network');
      } else if (err && err !== 'aborted') {
        setVoiceError('unknown');
      }
    };

    recognitionRef.current = rec;

    return () => {
      clearSilenceTimers();
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      try {
        rec.stop();
      } catch {
        // ignore
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearSilenceTimers, browserSupported]);

  // Sync recognition language dynamically when language changes
  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = LANG_BCP47[language];
    }
  }, [language]);

  const stopListening = useCallback(
    (submitIfText = true) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      isManualRecognitionStopRef.current = true;
      clearSilenceTimers();
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);

      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      if (submitIfText) setIsTranscribing(true);

      const session = sessionRef.current;
      void (async () => {
        await recordingSetupRef.current;
        recordingSetupRef.current = null;
        const recorder = recorderRef.current;
        let recording: Blob | null = null;
        if (recorder && recorder.state !== 'inactive') {
          recording = await new Promise<Blob>((resolve) => {
            recorder.onstop = () => resolve(new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' }));
            recorder.stop();
          });
        }
        recorderRef.current = null;
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        if (session !== sessionRef.current || !submitIfText) return;
        let text = transcriptRef.current.trim();
        if (recording && recording.size) {
          try { text = (await transcribeRecording(recording, language, text ? 6000 : 15000)).trim() || text; }
          catch { /* The browser transcript remains available if cloud transcription fails. */ }
        }
        if (session !== sessionRef.current) return;
        if (text) onSendRef.current(text);
        else setVoiceError('no_speech');
      })().finally(() => { if (session === sessionRef.current) { submittingRef.current = false; setIsTranscribing(false); } });
    },
    [clearSilenceTimers, language],
  );

  useEffect(() => { finishRef.current = stopListening; }, [stopListening]);
  useEffect(() => () => {
    sessionRef.current += 1;
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const toggleListening = useCallback(() => {
    if (!isSupported) return false;
    if (isListeningRef.current) {
      stopListening(true);
    } else {
      startListening();
    }
    return true;
  }, [isSupported, startListening, stopListening]);

  const speakText = useCallback(
    (text: string, langOverride?: LanguageCode) => {
      if (!text.trim()) return;
      isManualStopRef.current = false;
      void speakAudio(text, langOverride || language, speechRate, () => {
        if (isAutoListenRef.current && isVoiceEnabledRef.current && !isManualStopRef.current) {
          window.setTimeout(() => {
            if (!isListeningRef.current && !isThinkingRef.current) startListening();
          }, 300);
        }
      });
    },
    [language, speechRate, startListening, speakAudio],
  );

  const stopSpeaking = useCallback(() => {
    stopAudio();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      isManualStopRef.current = true;
      try {
        window.speechSynthesis.resume();
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
    setIsResponding(false);
    utteranceRef.current = null;
  }, [stopAudio]);

  const resetTranscript = useCallback(() => {
    setLiveTranscript('');
    transcriptRef.current = '';
    clearSilenceTimers();
  }, [clearSilenceTimers]);

  const clearVoiceError = useCallback(() => setVoiceError(null), []);

  return {
    isSupported,
    isListening,
    isTranscribing,
    isResponding: isResponding || isSpeaking,
    liveTranscript,
    audioLevel,
    silenceSecondsRemaining,
    voiceError,
    clearVoiceError,
    startListening,
    stopListening,
    toggleListening,
    speakText,
    stopSpeaking,
    resetTranscript,
  };
}
