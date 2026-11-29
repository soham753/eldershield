import { useEffect, useState } from 'react';
import { Mic } from 'lucide-react';
import { formatTemplate, LANGUAGE_LABELS, STRINGS } from '../../i18n';
import type {
  GuardianExpression,
  LanguageCode,
  ScamAnalysisResult,
  VoiceState,
} from '../../types/api';
import { GuardianCharacter } from '../character/GuardianCharacter';

export interface VoiceInteractionProps {
  isOpen: boolean;
  voiceState: VoiceState;
  language: LanguageCode;
  audioLevel: number;
  liveTranscript?: string;
  sttProvider?: string | null;
  errorMessage?: string | null;
  silenceSecondsRemaining: number | null;
  analysisResult: ScamAnalysisResult | null;
  isSpeaking: boolean;
  onLanguageChange: (lang: LanguageCode) => void;
  onStartListening: () => void;
  onStopAndAnalyze: () => void;
  onCancel: () => void;
  onTypeInstead: () => void;
  onReplayResponse?: () => void;
  onStopSpeech?: () => void;
  onViewFullReport?: () => void;
}

export function VoiceInteraction({
  isOpen,
  voiceState,
  language,
  audioLevel,
  liveTranscript = '',
  errorMessage,
  silenceSecondsRemaining,
  onLanguageChange,
  onStopAndAnalyze,
  onCancel,
}: VoiceInteractionProps) {
  const t = STRINGS[language];
  const [thinkingIndex, setThinkingIndex] = useState(0);

  const isThinking =
    voiceState === 'transcribing' || voiceState === 'analyzing';
  const isListening =
    voiceState === 'listening' || voiceState === 'requesting_permission';

  // Cycle thinking step labels every 550ms
  useEffect(() => {
    if (!isThinking) {
      setThinkingIndex(0);
      return;
    }
    const interval = setInterval(() => {
      setThinkingIndex((prev) => (prev + 1) % t.thinkingSteps.length);
    }, 550);
    return () => clearInterval(interval);
  }, [isThinking, t.thinkingSteps.length]);

  if (!isOpen) return null;

  const kavachState: GuardianExpression = isThinking
    ? 'think'
    : isListening
      ? 'listen'
      : voiceState === 'error' || errorMessage
        ? 'warn'
        : 'hello';

  const heading = isThinking ? t.checkingThinking : t.imListening;

  const currentThinkingText =
    t.thinkingSteps[thinkingIndex] || t.thinkingSteps[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Voice Interaction"
      className={`ov show ${isListening ? 'listen' : ''}`}
    >
      {/* Top Floating Language Switcher */}
      <div className="absolute top-5 right-5 z-20 flex gap-1 rounded-xl bg-ink2 p-1">
        {(['gu', 'hi', 'en'] as LanguageCode[]).map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => onLanguageChange(code)}
            className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
              language === code ? 'bg-white text-ink' : 'text-[#8FA0BC] hover:text-white'
            }`}
          >
            {code === 'gu' ? 'ગુજ' : code === 'hi' ? 'हिन्दी' : 'EN'}
          </button>
        ))}
      </div>

      {/* Kavach Guardian Character */}
      <div id="ovkv" className="relative">
        <GuardianCharacter
          state={kavachState}
          audioLevel={isListening ? audioLevel : 0}
          size={210}
        />
      </div>

      {/* 40-Bar Waveform reactive to Web Audio RMS audioLevel */}
      <div
        className="wave sm"
        id="ovwave"
        style={{ width: 'min(480px, 92vw)', overflow: 'hidden' }}
      >
        {Array.from({ length: 40 }, (_, i) => {
          // Calculate dynamic height based on audioLevel + sine pattern
          const base = 25 + Math.abs(Math.sin(i * 0.42)) * 60;
          const boost = isListening ? audioLevel * 55 * Math.abs(Math.cos(i * 0.35)) : 0;
          const h = Math.min(100, Math.max(15, base + boost));
          return (
            <i
              key={i}
              style={
                {
                  '--h': `${h}%`,
                  animationDelay: `${(i * 0.08) % 1.4}s`,
                } as React.CSSProperties
              }
            />
          );
        })}
      </div>

      <h2>{heading}</h2>

      {/* Silence Auto-Send Countdown Pill */}
      {isListening &&
        silenceSecondsRemaining !== null &&
        silenceSecondsRemaining <= 3 && (
          <div className="rounded-full bg-blue/20 border border-blue/40 px-3.5 py-1 text-xs font-bold text-[#8FA0BC] animate-pulse">
            {formatTemplate(t.silenceAutoCountdown, {
              n: String(silenceSecondsRemaining),
            })}
          </div>
        )}

      {/* Live Transcript / Kavach Working Card */}
      <div className="live">
        <small id="ovlang">
          {isThinking
            ? t.kavachIsWorking
            : `${t.liveTranscriptTitle} · ${LANGUAGE_LABELS[language].locale}`}
        </small>
        <span id="live" className="block text-white">
          {isThinking
            ? currentThinkingText
            : liveTranscript.trim() || t.startSpeakingPrompt}
        </span>
      </div>

      {/* Error display if mic blocked or failed */}
      {errorMessage && (
        <div className="text-bad text-sm font-semibold max-w-md">
          {errorMessage}
        </div>
      )}

      {/* Action Buttons Row */}
      {!isThinking && (
        <div className="row" id="ovbtn" style={{ marginTop: '0.8rem' }}>
          <button
            type="button"
            onClick={onStopAndAnalyze}
            className="mic"
            style={{ padding: '0.9rem 1.6rem' }}
          >
            <Mic className="h-5 w-5" />
            <span>{t.finishAndCheckBtn}</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="ghost"
          >
            {t.cancelOverlayBtn}
          </button>
        </div>
      )}
    </div>
  );
}
