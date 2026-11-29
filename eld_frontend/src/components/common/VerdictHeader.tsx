import { AlertTriangle, ShieldAlert, ShieldCheck } from 'lucide-react';
import { STRINGS, translateCategory } from '../../i18n';
import type { LanguageCode, RiskLevel } from '../../types/api';
import { SpeakButton } from './SpeakButton';

interface VerdictHeaderProps {
  riskLevel: RiskLevel;
  category: string;
  language: LanguageCode;
  isSpeaking?: boolean;
  onPlaySpeech?: () => void;
  onStopSpeech?: () => void;
  compact?: boolean;
}

export function VerdictHeader({
  riskLevel,
  category,
  language,
  isSpeaking = false,
  onPlaySpeech,
  onStopSpeech,
  compact = false,
}: VerdictHeaderProps) {
  const t = STRINGS[language];
  const isHigh = riskLevel === 'HIGH';
  const isMed = riskLevel === 'MEDIUM';

  let surfaceClass = 'liquid-glass-mint';
  let accentText = 'text-[#087A5B]';
  let iconBg = 'bg-[#E1F8F1] text-[#087A5B]';
  let title = t.safeTitle;
  let subtitle = t.safeSubtitle;
  let riskWord = t.riskSafe;
  let Icon = ShieldCheck;

  if (isHigh) {
    surfaceClass = 'liquid-glass-coral';
    accentText = 'text-[#B92B27]';
    iconBg = 'bg-[#FF746D]/20 text-[#B92B27]';
    title = t.dangerTitle;
    subtitle = t.dangerSubtitle;
    riskWord = t.riskDanger;
    Icon = ShieldAlert;
  } else if (isMed) {
    surfaceClass = 'liquid-glass-gold';
    accentText = 'text-[#8A4F00]';
    iconBg = 'bg-[#F2CF83]/35 text-[#8A4F00]';
    title = t.cautionTitle;
    subtitle = t.cautionSubtitle;
    riskWord = t.riskCaution;
    Icon = AlertTriangle;
  }

  const catLabel = translateCategory(category, language);

  return (
    <div
      lang={language}
      className={`rounded-3xl ${surfaceClass} ${
        compact ? 'p-5' : 'p-5 lg:px-7 lg:py-6'
      }`}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <div
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${iconBg} border border-white/80 shadow-sm`}
          >
            <Icon className="h-8 w-8 shrink-0" />
          </div>
          <div>
            <span className={`inline-block rounded-full bg-white/80 px-3 py-0.5 text-xs font-bold tracking-wide mb-1.5 border border-white ${accentText}`}>
              {riskWord} · {catLabel}
            </span>
            <h2 className={`text-[1.35rem] lg:text-[1.7rem] font-extrabold tracking-tight leading-snug ${accentText}`}>
              {title}
            </h2>
            <p className="mt-1 text-base font-semibold text-[#142B3D]/85">
              {subtitle}
            </p>
          </div>
        </div>

        {onPlaySpeech && onStopSpeech && (
          <div className="shrink-0">
            <SpeakButton
              language={language}
              isSpeaking={isSpeaking}
              label={isSpeaking ? t.listenStopBtn : t.listenAdviceAgain}
              onPlay={onPlaySpeech}
              onStop={onStopSpeech}
              size="large"
            />
          </div>
        )}
      </div>
    </div>
  );
}
