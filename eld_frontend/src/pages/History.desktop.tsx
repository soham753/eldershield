import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Phone,
  Search,
} from 'lucide-react';
import { GuardianCharacter } from '../components/character/GuardianCharacter';
import { VerdictCard } from '../components/common/VerdictCard';
import { formatLocalizedDate, STRINGS } from '../i18n';
import type {
  HistoryItemSummary,
  LanguageCode,
  RiskLevel,
  ScamAnalysisResult,
} from '../types/api';

export interface HistoryPageProps {
  language: LanguageCode;
  history: HistoryItemSummary[];
  isSpeaking: boolean;
  useLocalizedNumerals: boolean;
  onPlaySpeech: (text: string, lang: LanguageCode) => void;
  onStopSpeech: () => void;
  onCheckAnother?: () => void;
}

export function HistoryDesktop({
  language,
  history,
  isSpeaking,
  useLocalizedNumerals,
  onPlaySpeech,
  onStopSpeech,
  onCheckAnother,
}: HistoryPageProps) {
  const t = STRINGS[language];
  const [filter, setFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    history.length > 0 ? history[0].id : null
  );

  const q = searchQuery.trim().toLowerCase();
  const filtered = history.filter((item) => {
    const itemLevel =
      item.risk_level === 'HIGH'
        ? 'high'
        : item.risk_level === 'MEDIUM'
          ? 'medium'
          : 'low';
    const matchesFilter = filter === 'all' ? true : itemLevel === filter;
    const matchesSearch =
      !q ||
      item.transcript_preview.toLowerCase().includes(q) ||
      item.explanation.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    return matchesFilter && matchesSearch;
  });

  const selectedItem =
    filtered.find((item) => item.id === selectedId) ||
    filtered[0] ||
    (history.length > 0 ? history[0] : null);

  const selectedResult: ScamAnalysisResult | null = selectedItem
    ? {
        transcript: selectedItem.transcript_preview,
        language: selectedItem.language,
        risk_level: selectedItem.risk_level,
        category: selectedItem.category,
        indicators: selectedItem.indicators || [],
        explanation: selectedItem.explanation || '',
        recommended_actions: selectedItem.recommended_actions || [],
        model_assisted: selectedItem.model_assisted,
        needs_clarification: false,
        limitations: [],
        history_id: selectedItem.id,
        demo_mode: false,
      }
    : null;

  return (
    <>
      {/* Top Header */}
      <div className="top">
        <div>
          <h1>{t.historyTitle}</h1>
          <p>{t.historySubtitle}</p>
        </div>
        <a className="sos" href="tel:1930" aria-label={t.emergency1930}>
          <Phone className="h-5 w-5" />
          <span>{t.emergency1930}</span>
        </a>
      </div>

      {/* Split-Screen 2-Column Grid */}
      <div
        className="grid g3"
        style={{ alignItems: 'start', gridTemplateColumns: '1fr 1.2fr' }}
      >
        {/* Left Column: Filter Pills + Search + Item List */}
        <div className="card">
          <div className="filters">
            {(['all', 'high', 'medium', 'low'] as const).map((f) => {
              const label =
                f === 'all'
                  ? t.filterAll
                  : f === 'high'
                    ? t.filterHigh
                    : f === 'medium'
                      ? t.filterMedium
                      : t.filterLow;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={filter === f ? 'on' : ''}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-mut" />
            <input
              type="search"
              placeholder={t.historySearchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-line bg-[#FAFBFD] pl-9 pr-3 py-2 text-sm focus:border-blue focus:outline-none"
            />
          </div>

          {filtered.length > 0 ? (
            filtered.map((item) => {
              const lvl =
                item.risk_level === 'HIGH'
                  ? 'high'
                  : item.risk_level === 'MEDIUM'
                    ? 'medium'
                    : 'low';
              const lvlLabel =
                lvl === 'high'
                  ? t.filterHigh
                  : lvl === 'medium'
                    ? t.filterMedium
                    : t.filterLow;
              const isSelected = selectedItem?.id === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`item ${isSelected ? 'on' : ''}`}
                >
                  <span className={`tag t-${lvl}`}>
                    {lvl === 'low' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    <span>{lvlLabel}</span>
                  </span>
                  <div>
                    <small>
                      {item.input_mode === 'voice'
                        ? 'Phone call'
                        : 'Message / SMS'}
                    </small>
                    <q>
                      {item.transcript_preview.length > 60
                        ? `${item.transcript_preview.slice(0, 60)}…`
                        : item.transcript_preview}
                    </q>
                  </div>
                  <span className="meta">
                    {formatLocalizedDate(
                      item.created_at,
                      language,
                      useLocalizedNumerals
                    )}
                  </span>
                </button>
              );
            })
          ) : (
            <div className="empty">{t.emptyHistory}</div>
          )}
        </div>

        {/* Right Column: VerdictCard for selected item */}
        <div>
          {selectedResult ? (
            <VerdictCard
              result={selectedResult}
              language={language}
              isSpeakingAdvice={isSpeaking}
              onToggleSpeakAdvice={() => {
                if (isSpeaking) {
                  onStopSpeech();
                } else {
                  onPlaySpeech(selectedResult.explanation, language);
                }
              }}
              onCheckAnother={onCheckAnother}
            />
          ) : (
            <div className="card empty">
              <GuardianCharacter state="hello" size={150} />
              <h2 style={{ marginTop: '0.6rem' }}>{t.noCheckYet}</h2>
              <p>{t.emptyHistory}</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
