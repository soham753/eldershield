import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  PhoneCall,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatTemplate, STRINGS } from '../../i18n';
import type { LanguageCode, ScamAnalysisResult } from '../../types/api';
import { GuardianCharacter } from '../character/GuardianCharacter';
import { MarkdownView } from './MarkdownView';

export interface VerdictCardProps {
  result: ScamAnalysisResult;
  language: LanguageCode;
  elderName?: string;
  primaryContactName?: string;
  isSpeakingAdvice?: boolean;
  onToggleSpeakAdvice?: () => void;
  onCheckAnother?: () => void;
  onAlertFamily?: () => void;
  isAlertSent?: boolean;
  onOpenEmergencyModal?: () => void;
}

export function computeRiskScore(result: ScamAnalysisResult): number {
  const indicatorCount = result.indicators?.length || 0;
  if (result.risk_level === 'HIGH') {
    return Math.min(97, 85 + Math.min(12, indicatorCount * 4));
  }
  if (result.risk_level === 'MEDIUM') {
    return Math.min(75, 45 + Math.min(25, indicatorCount * 6));
  }
  return Math.max(4, Math.min(20, 4 + indicatorCount * 4));
}

export function VerdictCard({
  result,
  language,
  primaryContactName = 'Family',
  isSpeakingAdvice = false,
  onToggleSpeakAdvice,
  onCheckAnother,
  onAlertFamily,
  isAlertSent = false,
  onOpenEmergencyModal,
}: VerdictCardProps) {
  const t = STRINGS[language];

  const level =
    result.risk_level === 'HIGH'
      ? 'high'
      : result.risk_level === 'MEDIUM'
        ? 'medium'
        : 'low';


  const kavachMood =
    level === 'high' ? 'danger' : level === 'medium' ? 'warn' : 'safe';

  const title =
    level === 'high'
      ? t.verdictDangerous
      : level === 'medium'
        ? t.verdictSuspicious
        : 'Uncertain — verify independently';

  // Actions list with localized name replacement
  const actions =
    level === 'high'
      ? t.actsHigh.map((a) => formatTemplate(a, { name: primaryContactName }))
      : level === 'medium'
        ? t.actsMedium.map((a) => formatTemplate(a, { name: primaryContactName }))
        : t.actsLow.map((a) => formatTemplate(a, { name: primaryContactName }));

  // Reasons list: use indicators if present, else explanation or localized fallback
  const reasons: string[] =
    result.indicators && result.indicators.length > 0
      ? result.indicators.map((i) =>
          i.evidence ? `${i.name} — ${i.evidence}` : i.name
        )
      : result.explanation
        ? [result.explanation]
        : [t.noPatternMatched];


  return (
    <div className="card rv">
      {/* Colored Verdict Banner */}
      <div className={`verdict v-${level}`}>
        <GuardianCharacter state={kavachMood} size={120} />

        <div>
          <h2>{title}</h2>
          <div className="text-sm opacity-95">
            <MarkdownView content={result.explanation} />
          </div>
        </div>
      </div>

      {/* Quoted user text */}
      {result.transcript && (
        <div className="quote">“{result.transcript}”</div>
      )}

      {/* Why I think so */}
      <h3>{t.whyIThinkSo}</h3>
      <ul className="list">
        {reasons.map((reason, idx) => (
          <li key={idx}>
            {level === 'low' ? (
              <CheckCircle2 className="h-5 w-5 text-ok shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-warn shrink-0 mt-0.5" />
            )}
            <span>{reason}</span>
          </li>
        ))}
      </ul>

      {/* What to do */}
      <h3>{t.whatToDo}</h3>
      <ul className="list">
        {actions.map((act, idx) => (
          <li key={idx}>
            <CheckCircle2 className="h-5 w-5 text-ok shrink-0 mt-0.5" />
            <span>{act}</span>
          </li>
        ))}
      </ul>

      {/* Actions Row */}
      <div className="row" style={{ marginTop: '1.2rem' }}>
        {onToggleSpeakAdvice && (
          <button
            type="button"
            onClick={onToggleSpeakAdvice}
            className="b-blue btn"
          >
            {isSpeakingAdvice ? (
              <>
                <VolumeX className="h-5 w-5" />
                <span>{t.stopAudio}</span>
              </>
            ) : (
              <>
                <Volume2 className="h-5 w-5" />
                <span>{t.listenToAdvice}</span>
              </>
            )}
          </button>
        )}

        {onCheckAnother && (
          <button
            type="button"
            onClick={onCheckAnother}
            className="btn b-line"
            style={{ width: 'auto', margin: 0 }}
          >
            <Mic className="h-5 w-5" />
            <span>{t.checkAnotherBtn}</span>
          </button>
        )}

        {level === 'high' && onAlertFamily && (
          <button
            type="button"
            onClick={onAlertFamily}
            disabled={isAlertSent}
            className={`btn ${isAlertSent ? 'b-line opacity-75' : 'b-red'}`}
            style={{ width: 'auto', margin: 0 }}
          >
            <PhoneCall className="h-5 w-5" />
            <span>
              {isAlertSent
                ? 'Preview created — no message sent'
                : `Preview alert for ${primaryContactName}`}
            </span>
          </button>
        )}
      </div>

      {/* Emergency Branch link if High risk */}
      {level === 'high' && onOpenEmergencyModal && (
        <div className="mt-4 pt-3 border-t border-line text-center">
          <button
            type="button"
            onClick={onOpenEmergencyModal}
            className="text-sm font-bold text-bad hover:underline"
          >
            {t.iAlreadySharedLink}
          </button>
        </div>
      )}
    </div>
  );
}
