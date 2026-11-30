import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageCode } from '../../types/api';
import { useMicAudioLevel } from './useMicAudioLevel';
import { useSpeechSynthesis } from './useSpeechSynthesis';
import { subscribeHealth, transcribeRecordingResult } from '../../services/api';
import { createAdaptiveVad } from './silenceDetector';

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
  idleListenTimeoutMs?: number;
  autoDetectLanguage?: boolean;
  onSpeechStart?: () => void;
  onIdleTimeout?: () => void;
  onNoSpeech?: (reason: 'no_speech' | 'network') => void;
  onPreparingTranscript?: (transcript: string) => void;
  onCancelTranscript?: () => void;
  onSendTranscript: (transcript: string, detectedLanguage?: LanguageCode) => void;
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
 * - Web Speech API with live transcript updates, with cloud STT as a fallback
 * - Real-time Web Audio API audioLevel metering (0.0 to 1.0)
 * - Silence auto-stop and a maximum recording duration
 * - Safe SpeechSynthesis with utterance retention & Chrome GC prevention
 * - Resilient auto-listen loop with voice error mapping
 */
export function useVoiceraVoice({
  language,
  autoListen = false,
  voiceEnabled = true,
  isThinking = false,
  speechRate = 0.85,
  silenceTimeoutMs = 1800,
  idleListenTimeoutMs = 0,
  autoDetectLanguage = false,
  onSpeechStart,
  onIdleTimeout,
  onNoSpeech,
  onPreparingTranscript,
  onCancelTranscript,
  onSendTranscript,
}: UseVoiceraVoiceOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isResponding, setIsResponding] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const { speak: speakAudio, stop: stopAudio, isSpeaking, speechStatus, speechProvider, retryPlayback } = useSpeechSynthesis();
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<VoiceErrorCode>(null);
  const [silenceSecondsRemaining, setSilenceSecondsRemaining] = useState<number | null>(null);
  const [cloudTranscriptionConfigured, setCloudTranscriptionConfigured] = useState(false);
  const [deepgramConfigured, setDeepgramConfigured] = useState(false);
  const [micStream, setMicStream] = useState<MediaStream | null>(null);
  const [expectingRecorder, setExpectingRecorder] = useState(false);
  const recognitionActiveRef = useRef(false);
  const autoDetectTurnRef = useRef(false);
  const cloudRetryAfterRef = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingSetupRef = useRef<Promise<void> | null>(null);
  const sessionRef = useRef(0);
  const submittingRef = useRef(false);
  const transcriptionRequestRef = useRef<AbortController | null>(null);
  const previousLanguageRef = useRef(language);
  const finishRef = useRef<(submit: boolean) => void>(() => {});
  const isListeningRef = useRef(isListening);
  isListeningRef.current = isListening;
  const onSpeechStartRef = useRef(onSpeechStart);
  const onIdleTimeoutRef = useRef(onIdleTimeout);
  const onNoSpeechRef = useRef(onNoSpeech);
  const idleListenTimeoutRef = useRef(idleListenTimeoutMs);
  const idleStandbyTimerRef = useRef<number | null>(null);
  const lastTranscriptTextRef = useRef('');
  const autoStopRef = useRef(
    createAdaptiveVad({
      silenceMs: silenceTimeoutMs,
      onSpeechEnd: () => finishRef.current(true),
      onCountdown: (sec) => {
        if (isListeningRef.current) setSilenceSecondsRemaining(sec);
      },
      onSpeechStart: () => {
        if (idleStandbyTimerRef.current) {
          clearTimeout(idleStandbyTimerRef.current);
          idleStandbyTimerRef.current = null;
        }
        onSpeechStartRef.current?.();
      },
    }),
  );

  useEffect(() => {
    autoStopRef.current.setSilenceMs(silenceTimeoutMs);
  }, [silenceTimeoutMs]);

  useEffect(() => subscribeHealth((health) => {
    setCloudTranscriptionConfigured(Boolean(health?.providers.deepgram_configured || health?.providers.groq_configured));
    setDeepgramConfigured(Boolean(health?.providers.deepgram_configured));
  }), []);

  // Real-time microphone audio level (RMS) — reuse open MediaRecorder stream when available
  const audioLevel = useMicAudioLevel(isListening && (!expectingRecorder || micStream !== null), micStream);
  const audioLevelRef = useRef(0);
  audioLevelRef.current = audioLevel;

  useEffect(() => {
    if (isListening) autoStopRef.current.update(audioLevel);
    else autoStopRef.current.reset();
  }, [audioLevel, isListening]);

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
  const onSendRef = useRef(onSendTranscript);
  const onPreparingRef = useRef(onPreparingTranscript);
  const onCancelRef = useRef(onCancelTranscript);
  const silenceTimeoutRef = useRef(silenceTimeoutMs);

  useEffect(() => {
    isAutoListenRef.current = autoListen;
    isVoiceEnabledRef.current = voiceEnabled;
    isThinkingRef.current = isThinking;
    isRespondingRef.current = isResponding;
    isListeningRef.current = isListening;
    onSendRef.current = onSendTranscript;
    onPreparingRef.current = onPreparingTranscript;
    onCancelRef.current = onCancelTranscript;
    onSpeechStartRef.current = onSpeechStart;
    onIdleTimeoutRef.current = onIdleTimeout;
    onNoSpeechRef.current = onNoSpeech;
    idleListenTimeoutRef.current = idleListenTimeoutMs;
    silenceTimeoutRef.current = silenceTimeoutMs;
  }, [
    autoListen,
    voiceEnabled,
    isThinking,
    isResponding,
    isListening,
    onSendTranscript,
    onPreparingTranscript,
    onCancelTranscript,
    onSpeechStart,
    onIdleTimeout,
    onNoSpeech,
    idleListenTimeoutMs,
    silenceTimeoutMs,
  ]);

  const browserSupported =
    typeof window !== 'undefined' &&
    Boolean(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition,
    );
  const isSupported = browserSupported || (cloudTranscriptionConfigured && typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia));

  const clearSilenceTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    if (idleStandbyTimerRef.current) {
      clearTimeout(idleStandbyTimerRef.current);
      idleStandbyTimerRef.current = null;
    }
    setSilenceSecondsRemaining(null);
  }, []);

  const scheduleRecognitionSilence = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }

    const timeoutMs = silenceTimeoutRef.current;
    let remainingSec = Math.ceil(timeoutMs / 1000);
    setSilenceSecondsRemaining(remainingSec);

    countdownIntervalRef.current = window.setInterval(() => {
      remainingSec -= 1;
      if (remainingSec > 0) {
        setSilenceSecondsRemaining(remainingSec);
      } else {
        setSilenceSecondsRemaining(null);
        if (countdownIntervalRef.current) {
          clearInterval(countdownIntervalRef.current);
          countdownIntervalRef.current = null;
        }
      }
    }, 1000);

    silenceTimerRef.current = window.setTimeout(() => {
      if (isListeningRef.current && audioLevelRef.current >= 0.08) {
        scheduleRecognitionSilence();
        return;
      }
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
  }, [clearSilenceTimers]);

  const startListening = useCallback(() => {
    if (submittingRef.current) return false;
    if (isListeningRef.current) return true;
    if (!recognitionRef.current && !cloudTranscriptionConfigured) {
      setVoiceError('unsupported');
      return false;
    }

    setVoiceError(null);
    stopAudio();
    setLiveTranscript('');
    transcriptRef.current = '';
    lastTranscriptTextRef.current = '';
    clearSilenceTimers();
    autoStopRef.current.reset();
    isManualRecognitionStopRef.current = false;
    const session = ++sessionRef.current;
    submittingRef.current = false;
    const canRecord = typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
    const autoTurn = autoDetectLanguage && cloudTranscriptionConfigured && canRecord;
    autoDetectTurnRef.current = autoTurn;
    recognitionActiveRef.current = false;
    setMicStream(null);
    const shouldRecord = Boolean(
      cloudTranscriptionConfigured &&
        (autoTurn || !browserSupported || Date.now() >= cloudRetryAfterRef.current) &&
        typeof MediaRecorder !== 'undefined' &&
        navigator.mediaDevices?.getUserMedia,
    );
    setExpectingRecorder(shouldRecord);

    try {
      if (recognitionRef.current && !autoTurn) {
        try {
          recognitionRef.current.lang = LANG_BCP47[language];
          recognitionRef.current.start();
          recognitionActiveRef.current = true;
        } catch (error) {
          if (!cloudTranscriptionConfigured) throw error;
        }
      }
      setIsListening(true);

      if (shouldRecord) {
        recordingSetupRef.current = navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
          if (session !== sessionRef.current) { stream.getTracks().forEach((track) => track.stop()); return; }
          streamRef.current = stream;
          setMicStream(stream);
          chunksRef.current = [];
          const recorder = new MediaRecorder(stream);
          recorderRef.current = recorder;
          recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
          recorder.start();
        }).catch(() => {
          recordingSetupRef.current = null;
          setExpectingRecorder(false);
          setMicStream(null);
          if (!recognitionActiveRef.current) { setVoiceError('mic_denied'); setIsListening(false); }
        });
      }

      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      inactivityTimerRef.current = window.setTimeout(() => {
        if (isListeningRef.current) finishRef.current(true);
      }, 120000); // Maximum recording duration; silence normally stops sooner.

      const idleMs = idleListenTimeoutRef.current;
      if (idleMs > 0) {
        idleStandbyTimerRef.current = window.setTimeout(() => {
          if (
            isListeningRef.current &&
            !submittingRef.current &&
            !transcriptRef.current.trim() &&
            !autoStopRef.current.hasHeardSpeech()
          ) {
            finishRef.current(false);
            onIdleTimeoutRef.current?.();
          }
        }, idleMs);
      }
    } catch {
      return false;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsResponding(false);
    return true;
  }, [clearSilenceTimers, language, cloudTranscriptionConfigured, deepgramConfigured, autoDetectLanguage, browserSupported, stopAudio]);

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
      if (idleStandbyTimerRef.current) {
        clearTimeout(idleStandbyTimerRef.current);
        idleStandbyTimerRef.current = null;
      }

      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setLiveTranscript(transcript);
      transcriptRef.current = transcript;

      // A final result can arrive after Stop; retain it without scheduling another send.
      if (isManualRecognitionStopRef.current) return;

      const normalized = transcript.trim();
      if (!normalized) return;

      if (normalized !== lastTranscriptTextRef.current) {
        lastTranscriptTextRef.current = normalized;
        autoStopRef.current.markSpeechActivity();
      }
      scheduleRecognitionSilence();
    };

    rec.onend = () => {
      recognitionActiveRef.current = false;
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
      recognitionActiveRef.current = false;
      if (recorderRef.current || recordingSetupRef.current) return;
      setIsListening(false);
      clearSilenceTimers();
      const err = event?.error;
      if (err === 'not-allowed' || err === 'service-not-allowed' || err === 'audio-capture') {
        setVoiceError('mic_denied');
      } else if (err === 'no-speech') {
        setVoiceError('no_speech');
        if (!isManualRecognitionStopRef.current) onNoSpeechRef.current?.('no_speech');
      } else if (err === 'network') {
        setVoiceError('network');
        if (!isManualRecognitionStopRef.current) onNoSpeechRef.current?.('network');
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
  }, [clearSilenceTimers, scheduleRecognitionSilence, browserSupported]);

  // Sync recognition language dynamically when language changes
  useEffect(() => {
    // Do not continue speaking a reply using the previously selected language.
    stopAudio();
    if (previousLanguageRef.current !== language) {
      previousLanguageRef.current = language;
      if (isListeningRef.current || submittingRef.current) finishRef.current(false);
    }
    if (recognitionRef.current) {
      recognitionRef.current.lang = LANG_BCP47[language];
    }
  }, [language, stopAudio]);

  const stopListening = useCallback(
    (submitIfText = true) => {
      autoStopRef.current.reset();
      if (submittingRef.current) {
        if (!submitIfText) {
          sessionRef.current += 1;
          transcriptionRequestRef.current?.abort();
          onCancelRef.current?.();
          setIsTranscribing(false);
        }
        return;
      }
      submittingRef.current = true;
      isManualRecognitionStopRef.current = true;
      clearSilenceTimers();
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);

      const recognition = recognitionActiveRef.current ? recognitionRef.current : null;
      recognitionActiveRef.current = false;
      // The final browser transcript can arrive after stop() is called.
      const recognitionDone: Promise<void> = submitIfText && recognition && isListeningRef.current && typeof recognition.addEventListener === 'function'
        ? new Promise((resolve) => {
            let finished = false;
            const complete = () => {
              if (finished) return;
              finished = true;
              window.clearTimeout(timeout);
              recognition.removeEventListener('end', complete);
              resolve();
            };
            const timeout = window.setTimeout(complete, 800);
            recognition.addEventListener('end', complete, { once: true });
          })
        : Promise.resolve();
      try {
        recognition?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      setExpectingRecorder(false);
      setMicStream(null);
      if (submitIfText) setIsTranscribing(true);
      let displayedTranscript = false;
      const displayPending = (text: string) => {
        if (!displayedTranscript && text.trim()) {
          displayedTranscript = true;
          onPreparingRef.current?.(text.trim());
        }
      };
      if (submitIfText) displayPending(transcriptRef.current);
      else onCancelRef.current?.();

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
        await recognitionDone;
        if (session !== sessionRef.current || !submitIfText) return;
        let text = transcriptRef.current.trim();
        let detectedLanguage: LanguageCode | undefined;
        displayPending(text);
        let transcriptionFailed = false;
        // A successful browser transcript is already the final result for this
        // turn. Only send the recording to cloud STT when no text was captured.
        if (!text && recording && recording.size) {
          const controller = new AbortController();
          transcriptionRequestRef.current = controller;
          try {
            const result = await transcribeRecordingResult(recording, language, autoDetectTurnRef.current ? 25000 : 15000, controller.signal, autoDetectTurnRef.current);
            text = (result.transcript || '').trim();
            if (result.detected_language && ['en', 'gu', 'hi', 'mr', 'ta', 'bn'].includes(result.detected_language)) detectedLanguage = result.detected_language;
          }
          catch { if (!controller.signal.aborted) { transcriptionFailed = true; cloudRetryAfterRef.current = Date.now() + 60_000; } /* Keep any browser transcript. */ }
          finally { if (transcriptionRequestRef.current === controller) transcriptionRequestRef.current = null; }
        }
        if (session !== sessionRef.current) return;
        if (text) onSendRef.current(text, detectedLanguage);
        else {
          const reason = transcriptionFailed ? 'network' : 'no_speech';
          setVoiceError(reason);
          onNoSpeechRef.current?.(reason);
        }
      })().finally(() => { submittingRef.current = false; if (session === sessionRef.current) setIsTranscribing(false); });
    },
    [clearSilenceTimers, language],
  );

  useEffect(() => { finishRef.current = stopListening; }, [stopListening]);
  useEffect(() => () => {
    sessionRef.current += 1;
    transcriptionRequestRef.current?.abort();
    autoStopRef.current.reset();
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
    (text: string, langOverride?: LanguageCode, onReady?: () => void) => {
      if (!text.trim()) { onReady?.(); return; }
      isManualStopRef.current = false;
      void speakAudio(text, langOverride || language, speechRate, () => {
        if (isAutoListenRef.current && isVoiceEnabledRef.current && !isManualStopRef.current) {
          window.setTimeout(() => {
            if (!isListeningRef.current && !isThinkingRef.current) startListening();
          }, 300);
        }
      }, onReady);
    },
    [language, speechRate, startListening, speakAudio],
  );

  const stopSpeaking = useCallback(() => {
    isManualStopRef.current = true;
    stopAudio();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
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
    speechStatus,
    speechProvider,
    retryPlayback,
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
