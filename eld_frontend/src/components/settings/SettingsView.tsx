import { useEffect } from 'react';
import {
  Globe,
  Settings,
  Type,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { LANGUAGE_LABELS, STRINGS } from '../../i18n';
import type { LanguageCode } from '../../types/api';

interface SettingsViewProps {
  isOpen: boolean;
  isDesktop: boolean;
  language: LanguageCode;
  elderName: string;
  fontSize: 'normal' | 'large' | 'xlarge';
  voiceAutoRead: boolean;
  speechSpeed: number;
  callPauseMs?: number;
  voiceVariant: 'default' | 'alternate';
  autoDetectLanguage: boolean;
  reducedMotion: boolean;
  useLocalizedNumerals: boolean;
  isDemoMode: boolean;
  onLanguageChange: (lang: LanguageCode) => void;
  onElderNameChange: (name: string) => void;
  onFontSizeChange: (size: 'normal' | 'large' | 'xlarge') => void;
  onVoiceAutoReadChange: (enabled: boolean) => void;
  onSpeechSpeedChange: (speed: number) => void;
  onCallPauseMsChange?: (ms: number) => void;
  onVoiceVariantChange: (variant: 'default' | 'alternate') => void;
  onAutoDetectLanguageChange: (enabled: boolean) => void;
  onReducedMotionChange: (enabled: boolean) => void;
  onLocalizedNumeralsChange: (enabled: boolean) => void;
  onGoToFamily: () => void;
  onClose: () => void;
}

export function SettingsView({
  isOpen,
  language,
  elderName,
  fontSize,
  voiceAutoRead,
  speechSpeed,
  callPauseMs = 1800,
  voiceVariant,
  autoDetectLanguage,
  reducedMotion,
  useLocalizedNumerals,
  onLanguageChange,
  onElderNameChange,
  onFontSizeChange,
  onVoiceAutoReadChange,
  onSpeechSpeedChange,
  onCallPauseMsChange,
  onVoiceVariantChange,
  onAutoDetectLanguageChange,
  onReducedMotionChange,
  onLocalizedNumeralsChange,
  onClose,
}: SettingsViewProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  const t = STRINGS[language];

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/75"
    >
      <div className="card w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4 border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-blue" />
            <h2 className="text-xl font-bold">{t.settingsTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-mut hover:text-ink"
            aria-label={t.closeBtn}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-5">
          {/* Language Selector */}
          <div>
            <label className="flex items-center gap-2 text-xs font-bold text-mut mb-2">
              <Globe className="h-4 w-4 text-blue" />
              <span>{t.languageLabel}</span>
            </label>
            <div className="seg bg-mist p-1 flex-wrap gap-1">
              {(['gu', 'hi', 'en', 'mr', 'ta', 'bn'] as LanguageCode[]).map((code) => {
                const isSelected = language === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onLanguageChange(code)}
                    className={isSelected ? 'on' : ''}
                    style={{ minWidth: '30%', flex: '1 1 30%' }}
                  >
                    {LANGUAGE_LABELS[code].native}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Elder Name Input */}
          <div>
            <label className="flex items-center gap-2 text-xs font-bold text-mut mb-1.5">
              <User className="h-4 w-4 text-blue" />
              <span>{t.elderNameLabel}</span>
            </label>
            <input
              type="text"
              value={elderName}
              onChange={(e) => onElderNameChange(e.target.value)}
              placeholder={t.elderNamePlaceholder}
              className="w-full rounded-xl border border-line p-3 text-sm focus:border-blue focus:outline-none"
            />
          </div>

          {/* Text Size Selector */}
          <div>
            <label className="flex items-center gap-2 text-xs font-bold text-mut mb-2">
              <Type className="h-4 w-4 text-blue" />
              <span>{t.textSizeLabel}</span>
            </label>
            <div className="seg bg-mist p-1">
              {(
                [
                  { key: 'normal', label: t.sizeNormalLabel },
                  { key: 'large', label: t.sizeLargeLabel },
                  { key: 'xlarge', label: t.sizeExtraLabel },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onFontSizeChange(item.key)}
                  className={fontSize === item.key ? 'on' : ''}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Voice Auto-Read Toggle */}
          <label className="toggle">
            <span className="flex items-center gap-2 font-medium">
              <Volume2 className="h-4 w-4 text-blue" />
              <span>{t.speakResultAuto}</span>
            </span>
            <input
              type="checkbox"
              checked={voiceAutoRead}
              onChange={(e) => onVoiceAutoReadChange(e.target.checked)}
            />
          </label>

          <div>
            <label htmlFor="speech-voice" className="block text-xs font-bold text-mut mb-2">{t.voiceVariantLabel}</label>
            <select id="speech-voice" value={voiceVariant} onChange={(event) => onVoiceVariantChange(event.target.value === 'alternate' ? 'alternate' : 'default')} className="w-full rounded-xl border border-line p-3 text-sm">
              <option value="default">{({ en: 'Haley', gu: 'Bhavna', hi: 'Anjali', mr: 'Pooja', ta: 'Kavya', bn: 'Afsana' })[language]} ({t.voiceDefaultLabel})</option>
              <option value="alternate">{({ en: 'Meena', gu: 'Hetal', hi: 'Ajay', mr: 'Pratik', ta: 'Gokul', bn: 'Mamun' })[language]} ({t.voiceAlternateLabel})</option>
            </select>
          </div>

          {/* Speech Speed Toggle */}
          <label className="toggle">
            <span className="font-medium">{t.autoDetectLanguageLabel}</span>
            <input type="checkbox" checked={autoDetectLanguage} onChange={(event) => onAutoDetectLanguageChange(event.target.checked)} />
          </label>

          <div>
            <label className="block text-xs font-bold text-mut mb-2">
              {t.speakingSpeedTitle}
            </label>
            <div className="seg bg-mist p-1">
              <button
                type="button"
                onClick={() => onSpeechSpeedChange(0.8)}
                className={speechSpeed < 0.95 ? 'on' : ''}
              >
                {t.speedSlow}
              </button>
              <button
                type="button"
                onClick={() => onSpeechSpeedChange(1.0)}
                className={speechSpeed >= 0.95 ? 'on' : ''}
              >
                {t.speedNormal}
              </button>
            </div>
          </div>

          {onCallPauseMsChange && (
            <div>
              <label className="block text-xs font-bold text-mut mb-2">
                {t.voicePauseTitle}
              </label>
              <div className="seg bg-mist p-1">
                <button
                  type="button"
                  onClick={() => onCallPauseMsChange(1800)}
                  className={callPauseMs < 2300 ? 'on' : ''}
                >
                  {t.pauseNormal}
                </button>
                <button
                  type="button"
                  onClick={() => onCallPauseMsChange(2800)}
                  className={callPauseMs >= 2300 ? 'on' : ''}
                >
                  {t.pausePatient}
                </button>
              </div>
            </div>
          )}

          {/* Reduced Motion Toggle */}
          <label className="toggle">
            <span className="font-medium">{t.reducedMotionLabel}</span>
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => onReducedMotionChange(e.target.checked)}
            />
          </label>

          {/* Localized Numerals Toggle */}
          <label className="toggle">
            <span className="font-medium">{t.localizedNumeralsLabel}</span>
            <input
              type="checkbox"
              checked={useLocalizedNumerals}
              onChange={(e) => onLocalizedNumeralsChange(e.target.checked)}
            />
          </label>
        </div>

        <div className="mt-6 border-t border-line pt-4 text-right">
          <button
            type="button"
            onClick={onClose}
            className="b-blue btn"
            style={{ width: '100%', margin: 0 }}
          >
            {t.closeSettingsBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
