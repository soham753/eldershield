import { useCallback, useEffect, useRef, useState } from 'react';
import { playCallTone, unlockCallAudio } from './callAudio';
import type { SpeechStatus } from './useSpeechSynthesis';

export interface UseVoiceCallSessionOptions {
  isSupported: boolean;
  isListening: boolean;
  isTranscribing: boolean;
  isResponding: boolean;
  isThinking: boolean;
  speechStatus: SpeechStatus;
  voiceEnabled: boolean;
  onStartListening: () => boolean;
  onStopListening: (submitIfText?: boolean) => void;
  onStopSpeaking: () => void;
  onAbortInFlight: () => void;
  onClearVoiceError?: () => void;
}

/**
 * Coordinates a full-duplex-feeling turn loop during an active ElderShield voice call:
 * 1) Unlocks Web Audio on Start Call
 * 2) Tracks call duration and mute/standby state
 * 3) Waits until both streaming LLM response AND audio playback settle (+ acoustic echo cooldown)
 *    before automatically re-arming microphone capture for the user's next utterance.
 */
export function useVoiceCallSession({
  isSupported,
  isListening,
  isTranscribing,
  isResponding,
  isThinking,
  speechStatus,
  voiceEnabled,
  onStartListening,
  onStopListening,
  onStopSpeaking,
  onAbortInFlight,
  onClearVoiceError,
}: UseVoiceCallSessionOptions) {
  const [inCall, setInCall] = useState(false);
  const [callPaused, setCallPaused] = useState(false);
  const [isCallMuted, setIsCallMuted] = useState(false);
  const [callDurationSec, setCallDurationSec] = useState(0);

  const awaitingRearmRef = useRef(false);
  const consecutiveEmptyTurnsRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);
  const voiceEnabledRef = useRef(voiceEnabled);
  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled;
  }, [voiceEnabled]);

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => { clearRetryTimer(); }, [clearRetryTimer]);

  useEffect(() => {
    if (!inCall) {
      setCallDurationSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setCallDurationSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [inCall]);

  // Auto-rearm microphone cleanly once reply generation AND speech playback finish.
  useEffect(() => {
    if (!inCall || isCallMuted || callPaused || !awaitingRearmRef.current) return;
    if (isListening) {
      awaitingRearmRef.current = false;
      consecutiveEmptyTurnsRef.current = 0;
      return;
    }

    const speechBusy =
      isResponding ||
      speechStatus === 'preparing' ||
      speechStatus === 'playing' ||
      speechStatus === 'browser';
    if (isThinking || isTranscribing || speechBusy) return;

    if (speechStatus === 'blocked') {
      awaitingRearmRef.current = false;
      setCallPaused(true);
      return;
    }

    const cooldownMs = voiceEnabledRef.current && speechStatus !== 'unavailable' ? 450 : 650;
    const timer = window.setTimeout(() => {
      if (!awaitingRearmRef.current) return;
      awaitingRearmRef.current = false;
      onClearVoiceError?.();
      const started = onStartListening();
      if (started) {
        playCallTone('ready', voiceEnabledRef.current);
      } else {
        setCallPaused(true);
      }
    }, cooldownMs);

    return () => window.clearTimeout(timer);
  }, [
    inCall,
    isCallMuted,
    callPaused,
    isThinking,
    isTranscribing,
    isResponding,
    isListening,
    speechStatus,
    onStartListening,
    onClearVoiceError,
  ]);

  const startCall = useCallback(() => {
    if (!isSupported) return false;
    clearRetryTimer();
    unlockCallAudio();
    onClearVoiceError?.();
    awaitingRearmRef.current = false;
    consecutiveEmptyTurnsRef.current = 0;
    setIsCallMuted(false);
    setCallPaused(false);
    setInCall(true);
    playCallTone('start', voiceEnabledRef.current);
    const started = onStartListening();
    if (!started) {
      setInCall(false);
      return false;
    }
    return true;
  }, [clearRetryTimer, isSupported, onStartListening, onClearVoiceError]);

  const endCall = useCallback(() => {
    clearRetryTimer();
    awaitingRearmRef.current = false;
    consecutiveEmptyTurnsRef.current = 0;
    setInCall(false);
    setCallPaused(false);
    setIsCallMuted(false);
    onStopSpeaking();
    onStopListening(false);
    onAbortInFlight();
    playCallTone('end', voiceEnabledRef.current);
  }, [clearRetryTimer, onAbortInFlight, onStopListening, onStopSpeaking]);

  const toggleCallMute = useCallback(() => {
    if (!inCall) return;
    clearRetryTimer();
    if (!isCallMuted) {
      awaitingRearmRef.current = false;
      setIsCallMuted(true);
      onStopListening(false);
    } else {
      unlockCallAudio();
      onClearVoiceError?.();
      setIsCallMuted(false);
      setCallPaused(false);
      if (!isThinking && !isTranscribing && !isResponding) {
        onStartListening();
      }
    }
  }, [clearRetryTimer, inCall, isCallMuted, isThinking, isTranscribing, isResponding, onStartListening, onStopListening, onClearVoiceError]);

  const markTurnDispatched = useCallback(() => {
    consecutiveEmptyTurnsRef.current = 0;
    if (inCall) {
      awaitingRearmRef.current = true;
    }
  }, [inCall]);

  const notifySpeechStarted = useCallback(() => {
    consecutiveEmptyTurnsRef.current = 0;
  }, []);

  const handleIdleTimeout = useCallback(() => {
    if (!inCall) return;
    clearRetryTimer();
    awaitingRearmRef.current = false;
    setCallPaused(true);
  }, [clearRetryTimer, inCall]);

  const handleEmptySpeech = useCallback(
    (reason: 'no_speech' | 'network') => {
      if (!inCall || isCallMuted) return;
      if (reason === 'network') {
        awaitingRearmRef.current = false;
        setCallPaused(true);
        return;
      }
      consecutiveEmptyTurnsRef.current += 1;
      if (consecutiveEmptyTurnsRef.current >= 2) {
        awaitingRearmRef.current = false;
        setCallPaused(true);
        return;
      }
      clearRetryTimer();
      // Retry listening cleanly once in case of a brief cough/breath or premature recognition stop.
      retryTimerRef.current = window.setTimeout(() => {
        retryTimerRef.current = null;
        if (!inCall || isCallMuted || callPaused || isThinking || isResponding || isListening) return;
        onClearVoiceError?.();
        onStartListening();
      }, 450);
    },
    [clearRetryTimer, inCall, isCallMuted, callPaused, isThinking, isResponding, isListening, onStartListening, onClearVoiceError],
  );

  const handlePrimaryCallAction = useCallback(() => {
    if (!inCall) {
      startCall();
      return;
    }
    clearRetryTimer();
    unlockCallAudio();
    if (isResponding || speechStatus === 'preparing') {
      // Barge-in: interrupt assistant playback immediately and listen to the user.
      awaitingRearmRef.current = false;
      onStopSpeaking();
      setCallPaused(false);
      setIsCallMuted(false);
      onClearVoiceError?.();
      retryTimerRef.current = window.setTimeout(() => {
        retryTimerRef.current = null;
        if (onStartListening()) playCallTone('ready', voiceEnabledRef.current);
      }, 120);
      return;
    }
    if (isListening) {
      onStopListening(true);
      return;
    }
    if (!isThinking && !isTranscribing) {
      setCallPaused(false);
      setIsCallMuted(false);
      onClearVoiceError?.();
      if (onStartListening()) playCallTone('ready', voiceEnabledRef.current);
    }
  }, [
    inCall,
    startCall,
    isResponding,
    speechStatus,
    onStopSpeaking,
    onClearVoiceError,
    onStartListening,
    isListening,
    onStopListening,
    isThinking,
    isTranscribing,
  ]);

  return {
    inCall,
    callPaused,
    isCallMuted,
    callDurationSec,
    startCall,
    endCall,
    toggleCallMute,
    markTurnDispatched,
    notifySpeechStarted,
    handleIdleTimeout,
    handleEmptySpeech,
    handlePrimaryCallAction,
  };
}
