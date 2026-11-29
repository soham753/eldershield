import { Check, Volume2 } from 'lucide-react';
import { LANGUAGE_LABELS, STRINGS } from '../../i18n';
import type { LanguageCode } from '../../types/api';
import { GuardianCharacter } from '../character/GuardianCharacter';

interface LanguagePickerScreenProps {
  currentLanguage: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
}

export function LanguagePickerScreen({
  currentLanguage,
  onSelectLanguage,
}: LanguagePickerScreenProps) {
  const languages: LanguageCode[] = ['gu', 'hi', 'en', 'mr', 'ta', 'bn'];
  const t = STRINGS[currentLanguage];

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-mist p-6 sm:p-10 overflow-y-auto"
    >
      <div className="relative z-10 mx-auto w-full max-w-xl flex flex-col items-center text-center my-auto">
        <GuardianCharacter state="hello" size={160} />

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink">
          {t.chooseLanguageTitle}
        </h1>
        <p className="mt-2 text-base text-mut">
          {t.chooseLanguageSub}
        </p>

        <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
          {languages.map((code) => {
            const isSelected = currentLanguage === code;
            const meta = LANGUAGE_LABELS[code];

            return (
              <button
                key={code}
                type="button"
                onClick={() => onSelectLanguage(code)}
                aria-pressed={isSelected}
                className={`flex min-h-[76px] w-full items-center justify-between rounded-2xl p-4 sm:p-5 text-left border transition ${
                  isSelected
                    ? 'border-blue bg-blueS shadow-sm'
                    : 'border-line bg-white hover:bg-[#F6F8FB]'
                }`}
              >
                <div>
                  <div className="text-xl font-bold text-ink leading-tight">
                    {meta.native}
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-mut">
                    {meta.greeting}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-mist px-2.5 py-1 text-xs font-bold text-ink">
                    {meta.short}
                  </span>
                  {isSelected && (
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue text-white shadow-sm">
                      <Check className="h-4 w-4 stroke-[3]" />
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative z-10 mx-auto w-full max-w-md mt-6 text-center text-xs font-semibold text-mut">
        {t.appName} · {t.appTagline}
      </div>
    </div>
  );
}
