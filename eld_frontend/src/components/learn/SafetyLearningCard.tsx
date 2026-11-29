import {
  AlertTriangle,
  CheckCircle2,
  Gift,
  Headphones,
  Landmark,
  Package,
  Play,
  QrCode,
  ShieldAlert,
  TrendingUp,
  VideoOff,
  XCircle,
} from 'lucide-react';
import type { SafetyScamGuide } from '../../data/safetyScams';
import { STRINGS } from '../../i18n';
import type { LanguageCode } from '../../types/api';
import { GlassButton } from '../common/GlassButton';
import { GlassCard } from '../common/GlassCard';
import { SpeakButton } from '../common/SpeakButton';

export interface SafetyLearningCardProps {
  guide: SafetyScamGuide;
  language: LanguageCode;
  isSpeaking: boolean;
  onPlaySpeech: () => void;
  onStopSpeech: () => void;
  onTestExample?: (exampleText: string) => void;
}

const ICONS = {
  video_off: VideoOff,
  landmark: Landmark,
  package: Package,
  shield_alert: ShieldAlert,
  qr: QrCode,
  trending: TrendingUp,
  gift: Gift,
  headphones: Headphones,
};

export function SafetyLearningCard({
  guide,
  language,
  isSpeaking,
  onPlaySpeech,
  onStopSpeech,
  onTestExample,
}: SafetyLearningCardProps) {
  const t = STRINGS[language];
  const Icon = ICONS[guide.iconKey];

  const iconStyles = {
    coral: 'from-[#FF746D]/25 to-[#FF746D]/10 text-[#B92B27] border-[#FF746D]/35',
    emerald: 'from-[#087A5B]/20 to-[#E1F8F1] text-[#087A5B] border-[#64DCCB]/50',
    gold: 'from-[#F2CF83]/45 to-[#F2CF83]/15 text-[#8A4F00] border-[#F2CF83]/60',
    aqua: 'from-[#64DCCB]/35 to-[#E1F8F1] text-[#087A5B] border-[#64DCCB]/55',
  }[guide.accent];

  const title = guide.title[language] || guide.title.en;
  const explanation = guide.explanation[language] || guide.explanation.en;
  const exampleMessage = guide.exampleMessage[language] || guide.exampleMessage.en;
  const warningSigns = guide.warningSigns[language] || guide.warningSigns.en;
  const whatToDo = guide.whatToDo[language] || guide.whatToDo.en;
  const whatNotToDo = guide.whatNotToDo[language] || guide.whatNotToDo.en;

  return (
    <GlassCard interactive padding="md" className="flex flex-col justify-between gap-4">
      <div className="flex flex-col gap-4">
        {/* Header with Illustration Badge & Audio Button */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br border shadow-sm ${iconStyles}`}
            >
              <Icon className="h-7 w-7" />
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold text-[#142B3D] leading-snug">
              {title}
            </h3>
          </div>

          <SpeakButton
            language={language}
            isSpeaking={isSpeaking}
            onPlay={onPlaySpeech}
            onStop={onStopSpeech}
          />
        </div>

        {/* Simple Explanation */}
        <p className="text-sm sm:text-base font-medium text-[#142B3D]/85 leading-relaxed">
          {explanation}
        </p>

        {/* Example Suspicious Message */}
        <div className="rounded-2xl bg-[#FF746D]/[0.08] border border-[#FF746D]/25 p-3.5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#B92B27] mb-1">
            {t.learnExampleLabel}
          </div>
          <p className="text-sm font-semibold italic text-[#142B3D] leading-relaxed">
            {exampleMessage}
          </p>
        </div>

        {/* Warning Signs */}
        <div>
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#8A4F00] mb-1.5">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>{t.learnWarningSignsLabel}</span>
          </div>
          <ul className="flex flex-wrap gap-1.5">
            {warningSigns.map((sign, i) => (
              <li
                key={i}
                className="rounded-full bg-[#F2CF83]/25 border border-[#F2CF83]/55 px-3 py-1 text-xs font-bold text-[#6E3F00]"
              >
                {sign}
              </li>
            ))}
          </ul>
        </div>

        {/* What To Do vs What Not To Do */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#E1F8F1]/80 border border-[#64DCCB]/45 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#087A5B] mb-2">
              <CheckCircle2 className="h-4 w-4" />
              <span>{t.learnWhatToDoLabel}</span>
            </div>
            <ul className="flex flex-col gap-1.5">
              {whatToDo.map((item, i) => (
                <li key={i} className="text-xs sm:text-sm font-semibold text-[#142B3D] flex items-start gap-1.5">
                  <span className="text-[#087A5B] font-bold">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl bg-[#FF746D]/[0.08] border border-[#FF746D]/30 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#B92B27] mb-2">
              <XCircle className="h-4 w-4" />
              <span>{t.learnWhatNotToDoLabel}</span>
            </div>
            <ul className="flex flex-col gap-1.5">
              {whatNotToDo.map((item, i) => (
                <li key={i} className="text-xs sm:text-sm font-semibold text-[#142B3D] flex items-start gap-1.5">
                  <span className="text-[#B92B27] font-bold">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {onTestExample && (
        <GlassButton
          variant="mint"
          size="compact"
          fullWidth
          onClick={() => onTestExample(exampleMessage)}
        >
          <Play className="h-4 w-4" />
          <span>{t.learnTestExampleBtn}</span>
        </GlassButton>
      )}
    </GlassCard>
  );
}
