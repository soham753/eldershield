import { AlertTriangle, ShieldAlert, ShieldCheck } from 'lucide-react';
import { STRINGS, translateCategory } from '../../i18n';
import type { LanguageCode, RiskLevel } from '../../types/api';

interface RiskBadgeProps {
  riskLevel: RiskLevel;
  language: LanguageCode;
  category?: string;
  className?: string;
}

export function RiskBadge({
  riskLevel,
  language,
  category,
  className = '',
}: RiskBadgeProps) {
  const t = STRINGS[language];
  const catLabel = category ? translateCategory(category, language) : '';

  if (riskLevel === 'HIGH') {
    return (
      <span
        lang={language}
        className={`inline-flex items-center gap-1.5 rounded-full border border-[#FF746D]/45 bg-[#FF746D]/15 px-3 py-1 text-xs sm:text-sm font-bold text-[#B92B27] backdrop-blur-sm ${className}`}
      >
        <ShieldAlert className="h-4 w-4 shrink-0 text-[#B92B27]" />
        <span>
          {t.riskDanger}
          {catLabel ? ` · ${catLabel}` : ''}
        </span>
      </span>
    );
  }

  if (riskLevel === 'MEDIUM') {
    return (
      <span
        lang={language}
        className={`inline-flex items-center gap-1.5 rounded-full border border-[#F2CF83]/70 bg-[#F2CF83]/28 px-3 py-1 text-xs sm:text-sm font-bold text-[#8A4F00] backdrop-blur-sm ${className}`}
      >
        <AlertTriangle className="h-4 w-4 shrink-0 text-[#8A4F00]" />
        <span>
          {t.riskCaution}
          {catLabel ? ` · ${catLabel}` : ''}
        </span>
      </span>
    );
  }

  return (
    <span
      lang={language}
      className={`inline-flex items-center gap-1.5 rounded-full border border-[#64DCCB]/55 bg-[#E1F8F1] px-3 py-1 text-xs sm:text-sm font-bold text-[#087A5B] backdrop-blur-sm ${className}`}
    >
      <ShieldCheck className="h-4 w-4 shrink-0 text-[#087A5B]" />
      <span>{t.riskSafe}</span>
    </span>
  );
}
