import { ChevronRight, MessageSquare, Phone } from 'lucide-react';
import { formatLocalizedDate, STRINGS } from '../../i18n';
import type { HistoryItemSummary, LanguageCode } from '../../types/api';
import { RiskBadge } from './RiskBadge';

interface ActivityCardProps {
  item: HistoryItemSummary;
  language: LanguageCode;
  useLocalizedNumerals?: boolean;
  isSelected?: boolean;
  compact?: boolean;
  onClick: () => void;
}

export function ActivityCard({
  item,
  language,
  useLocalizedNumerals = false,
  isSelected = false,
  compact = false,
  onClick,
}: ActivityCardProps) {
  const t = STRINGS[language];
  const formattedTime = formatLocalizedDate(item.created_at, language, useLocalizedNumerals);
  const isVoice = item.input_mode === 'voice';

  const selectedStyle = isSelected
    ? 'liquid-glass-mint border-[#087A5B]/55 shadow-glass-hover'
    : item.risk_level === 'HIGH'
      ? 'bg-[#FF746D]/[0.07] hover:bg-[#FF746D]/[0.12] border-[#FF746D]/30'
      : item.risk_level === 'MEDIUM'
        ? 'bg-[#F2CF83]/[0.12] hover:bg-[#F2CF83]/[0.2] border-[#F2CF83]/45'
        : 'bg-white/60 hover:bg-white/85 border-white/75';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex w-full flex-col gap-2.5 rounded-2xl border p-4 text-left backdrop-blur-md transition-all duration-200 min-h-[48px] ${selectedStyle}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <RiskBadge
            riskLevel={item.risk_level}
            language={language}
            category={item.category}
          />
          <span className="inline-flex items-center gap-1 rounded-full bg-white/75 px-2.5 py-0.5 text-xs font-semibold text-[#142B3D]/75 border border-white/80">
            {isVoice ? <Phone className="h-3 w-3 text-[#087A5B]" /> : <MessageSquare className="h-3 w-3 text-[#087A5B]" />}
            <span>{isVoice ? t.activityTypeVoice : t.activityTypeText}</span>
          </span>
        </div>
        <span className="text-xs font-semibold text-[#142B3D]/60 shrink-0">
          {formattedTime}
        </span>
      </div>

      <p
        className={`text-sm sm:text-base font-semibold text-[#142B3D] leading-snug ${
          compact ? 'line-clamp-1' : 'line-clamp-2'
        }`}
      >
        “{item.transcript_preview}”
      </p>

      <div className="flex items-center justify-between pt-0.5">
        <span className="text-xs font-bold text-[#087A5B] inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
          <span>{t.viewDetails}</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </button>
  );
}
