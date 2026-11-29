import { Mic } from 'lucide-react';
import { STRINGS } from '../../i18n';
import type { LanguageCode } from '../../types/api';

interface MicButtonProps {
  language: LanguageCode;
  onClick: () => void;
  size?: 'mobile' | 'desktop';
}

export function MicButton({ language, onClick, size = 'mobile' }: MicButtonProps) {
  const t = STRINGS[language];
  const isDesktop = size === 'desktop';

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={onClick}
        aria-label={t.tapAndSpeak}
        className={`mic-breath group relative inline-flex items-center justify-center gap-3.5 rounded-full bg-gradient-to-br from-[#087A5B] via-[#0A8B68] to-[#065E46] text-white border border-white/35 transition-all duration-300 hover:scale-[1.02] hover:brightness-105 active:scale-[0.97] select-none cursor-pointer ${
          isDesktop
            ? 'min-h-[64px] px-8 py-4 text-lg'
            : 'min-h-[72px] w-full max-w-[320px] px-7 py-4 text-lg'
        }`}
      >
        {/* Inner Liquid Sheen */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-b from-white/25 to-transparent"
        />
        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm border border-white/30">
          <Mic className="h-6 w-6 text-white" />
        </span>
        <span className="relative flex flex-col items-start text-left">
          <span lang={language} className="font-extrabold tracking-tight leading-tight">
            {t.tapAndSpeak}
          </span>
          <span lang={language} className="text-xs font-medium text-[#E1F8F1]/90">
            {t.tapAndSpeakHint}
          </span>
        </span>
      </button>
    </div>
  );
}
