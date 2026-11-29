import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { STRINGS } from '../../i18n';
import type { LanguageCode } from '../../types/api';

interface SpeakButtonProps {
  language: LanguageCode;
  isSpeaking: boolean;
  label?: string;
  onPlay: () => void;
  onStop: () => void;
  className?: string;
  size?: 'default' | 'large';
}

export function SpeakButton({
  language,
  isSpeaking,
  label,
  onPlay,
  onStop,
  className = '',
  size = 'default',
}: SpeakButtonProps) {
  const t = STRINGS[language];
  const displayLabel = label ?? (isSpeaking ? t.listenStopBtn : t.listenBtn);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isSpeaking) {
      onStop();
    } else {
      onPlay();
    }
  };

  const padClasses =
    size === 'large'
      ? 'px-5 py-3 text-base min-h-[48px]'
      : 'px-4 py-2 text-sm min-h-[44px]';

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={displayLabel}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-bold transition-all duration-200 ${
        isSpeaking
          ? 'bg-[#FF746D] text-white shadow-coral hover:brightness-105'
          : 'liquid-glass-mint text-[#087A5B] hover:bg-[#087A5B] hover:text-white'
      } ${padClasses} ${className}`}
    >
      {isSpeaking ? (
        <VolumeX className="h-4 w-4 animate-pulse shrink-0" />
      ) : (
        <Volume2 className="h-4 w-4 shrink-0" />
      )}
      <span>{displayLabel}</span>
    </button>
  );
}
