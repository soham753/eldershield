import { formatLocalizedDate } from '../../i18n';
import type { HistoryItemSummary, LanguageCode } from '../../types/api';
import { RiskBadge } from './RiskBadge';

interface HistoryRowProps {
  item: HistoryItemSummary;
  language: LanguageCode;
  useLocalizedNumerals?: boolean;
  isSelected?: boolean;
  onClick: () => void;
}

export function HistoryRow({
  item,
  language,
  useLocalizedNumerals = false,
  isSelected = false,
  onClick,
}: HistoryRowProps) {
  const formattedTime = formatLocalizedDate(item.created_at, language, useLocalizedNumerals);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full flex-col gap-1.5 rounded-2xl border p-3.5 text-left transition ${
        isSelected
          ? 'border-[#0B6B4F] bg-[#E6F4EE]/70 shadow-soft'
          : 'border-[#E3DDD2] bg-[#FFFBF5] hover:border-[#0B6B4F]/60 hover:bg-[#E6F4EE]/30'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <RiskBadge
          riskLevel={item.risk_level}
          language={language}
          category={item.category}
        />
        <span className="text-xs font-semibold text-[#4A5B6C] shrink-0">
          {formattedTime}
        </span>
      </div>
      <p className="line-clamp-1 text-sm font-semibold text-[#12263A]">
        “{item.transcript_preview}”
      </p>
    </button>
  );
}
