import { BookOpen, Phone, Volume2, VolumeX } from 'lucide-react';
import { SAFETY_SCAM_GUIDES } from '../data/safetyScams';
import { STRINGS } from '../i18n';
import type { LanguageCode } from '../types/api';

export interface LearnPageProps {
  language: LanguageCode;
  speakingCardId: string | null;
  onPlayCardSpeech: (cardId: string, text: string) => void;
  onStopSpeech: () => void;
  onTestExample: (exampleText: string) => void;
}

export function LearnDesktop({
  language,
  speakingCardId,
  onPlayCardSpeech,
  onStopSpeech,
  onTestExample,
}: LearnPageProps) {
  const t = STRINGS[language];

  return (
    <>
      {/* Top Header */}
      <div className="top">
        <div>
          <h1>{t.safetyGuideTitle}</h1>
          <p>{t.safetyGuideSubtitle}</p>
        </div>
        <a className="sos" href="tel:1930" aria-label={t.emergency1930}>
          <Phone className="h-5 w-5" />
          <span>{t.emergency1930}</span>
        </a>
      </div>

      {/* Accordion Card (max-width: 860px) */}
      <div className="card" style={{ maxWidth: '860px', margin: '0 auto' }}>
        {SAFETY_SCAM_GUIDES.map((guide, idx) => {
          const title = guide.title[language] || guide.title.en;
          const explanation =
            guide.explanation[language] || guide.explanation.en;
          const warningSigns =
            guide.warningSigns[language] || guide.warningSigns.en;
          const whatToDo = guide.whatToDo[language] || guide.whatToDo.en;
          const whatNotToDo =
            guide.whatNotToDo[language] || guide.whatNotToDo.en;
          const example =
            guide.exampleMessage[language] || guide.exampleMessage.en;
          const isSpeaking = speakingCardId === guide.id;

          return (
            <details key={guide.id} open={idx === 0}>
              <summary>
                <span>{title}</span>
                <BookOpen className="h-5 w-5 text-mut" />
              </summary>

              <p>{explanation}</p>

              {/* TTS Listen Button */}
              <div className="my-2">
                <button
                  type="button"
                  onClick={() => {
                    if (isSpeaking) {
                      onStopSpeech();
                    } else {
                      onPlayCardSpeech(guide.id, `${title}. ${explanation}`);
                    }
                  }}
                  className="flex items-center gap-1.5 text-xs font-bold text-blue hover:underline"
                >
                  {isSpeaking ? (
                    <>
                      <VolumeX className="h-4 w-4" />
                      <span>{t.stopAudio}</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4" />
                      <span>{t.listenToAdvice}</span>
                    </>
                  )}
                </button>
              </div>

              <h3>{t.warningSignsLabel}</h3>
              <div className="chips">
                {warningSigns.map((sign, signIdx) => (
                  <span key={signIdx} className="chip">
                    {sign}
                  </span>
                ))}
              </div>

              <div className="two">
                <div className="do">
                  <b>{t.doLabel}</b>
                  {whatToDo.map((act, actIdx) => (
                    <div key={actIdx} className="mb-1">
                      • {act}
                    </div>
                  ))}
                </div>
                <div className="dont">
                  <b>{t.dontLabel}</b>
                  {whatNotToDo.map((dont, dontIdx) => (
                    <div key={dontIdx} className="mb-1">
                      • {dont}
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3 text-right">
                <button
                  type="button"
                  onClick={() => onTestExample(example)}
                  className="text-xs font-bold text-blue hover:underline"
                >
                  {t.tryCheckingThisExample} →
                </button>
              </div>
            </details>
          );
        })}
      </div>
    </>
  );
}
