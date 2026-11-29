import { useState } from 'react';
import { ArrowLeft, Phone } from 'lucide-react';
import { EmergencyBranchModal } from '../components/analysis/EmergencyBranchModal';
import { VerdictCard } from '../components/common/VerdictCard';
import { STRINGS } from '../i18n';
import type {
  LanguageCode,
  ScamAnalysisResult,
  TrustedContact,
} from '../types/api';

export interface ResultPageProps {
  result: ScamAnalysisResult;
  language: LanguageCode;
  elderName: string;
  isSpeaking: boolean;
  primaryContact: TrustedContact | null;
  alertSent: boolean;
  useLocalizedNumerals: boolean;
  onPlaySpeech: () => void;
  onStopSpeech: () => void;
  onAlertFamily: () => void;
  onCheckAnother: () => void;
}

export function ResultDesktop({
  result,
  language,
  elderName,
  isSpeaking,
  primaryContact,
  alertSent,
  onPlaySpeech,
  onStopSpeech,
  onAlertFamily,
  onCheckAnother,
}: ResultPageProps) {
  const t = STRINGS[language];
  const [showEmergency, setShowEmergency] = useState(false);

  const primaryContactName = primaryContact
    ? primaryContact.display_name.split(' ')[0]
    : 'Family';

  return (
    <>
      {/* Top Header */}
      <div className="top">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCheckAnother}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-mut hover:text-ink"
            aria-label="Back to Check"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1>{t.checkPageTitle}</h1>
            <p>{t.checkPageSubtitle}</p>
          </div>
        </div>
        <a className="sos" href="tel:1930" aria-label={t.emergency1930}>
          <Phone className="h-5 w-5" />
          <span>{t.emergency1930}</span>
        </a>
      </div>

      {/* Main Container */}
      <div style={{ maxWidth: '860px', margin: '0 auto' }}>
        <VerdictCard
          result={result}
          language={language}
          elderName={elderName}
          primaryContactName={primaryContactName}
          isSpeakingAdvice={isSpeaking}
          onToggleSpeakAdvice={() => {
            if (isSpeaking) {
              onStopSpeech();
            } else {
              onPlaySpeech();
            }
          }}
          onCheckAnother={onCheckAnother}
          onAlertFamily={onAlertFamily}
          isAlertSent={alertSent}
          onOpenEmergencyModal={() => setShowEmergency(true)}
        />
      </div>

      {/* Emergency Branch Modal */}
      <EmergencyBranchModal
        isOpen={showEmergency}
        language={language}
        onClose={() => setShowEmergency(false)}
      />
    </>
  );
}
