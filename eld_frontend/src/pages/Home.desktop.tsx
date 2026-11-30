import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  HeartPulse,
  Mic,
  Moon,
  Phone,
  PhoneCall,
  Smile,
  Sparkles,
  Sun,
  Sunset,
  Users,
} from 'lucide-react';
import { GuardianCharacter } from '../components/character/GuardianCharacter';
import {
  formatLocalizedDate,
  formatTemplate,
  getGreeting,
  STRINGS,
} from '../i18n';
import {
  fetchAppointments,
  fetchCheckInStatus,
  fetchDailyRoutine,
  logMedicineIntake,
  logWellnessCheckIn,
} from '../services/api';
import type {
  DailyRoutineResponse,
  DoctorAppointment,
  HistoryItemSummary,
  LanguageCode,
  MedicineSlot,
  ScamAnalysisResult,
  TrustedContact,
  WellnessCheckInStatus,
} from '../types/api';

export interface HomePageProps {
  language: LanguageCode;
  elderName: string;
  history: HistoryItemSummary[];
  primaryContact: TrustedContact | null;
  useLocalizedNumerals: boolean;
  speakingCardId: string | null;
  storageAvailable?: boolean;
  onStartVoice: () => void;
  onOpenTextCheck: () => void;
  onOpenScreenshotCheck: () => void;
  onGoToLearn: () => void;
  onGoToRoutine?: () => void;
  onSeeAllHistory: () => void;
  onSelectHistoryItem: (result: ScamAnalysisResult) => void;
  onPlayCardSpeech: (cardId: string, text: string) => void;
  onStopSpeech: () => void;
}

export function HomeDesktop({
  language,
  elderName,
  history,
  primaryContact,
  useLocalizedNumerals,
  storageAvailable = true,
  onStartVoice,
  onOpenTextCheck,
  onGoToRoutine,
  onSeeAllHistory,
  onSelectHistoryItem,
}: HomePageProps) {
  const t = STRINGS[language];
  const greetingText = elderName?.trim()
    ? `${t.goodToSeeYou}, ${elderName.trim()}`
    : getGreeting(language, elderName);

  const recentItems = history.slice(0, 4);

  const checksTotal = history.length;
  const suspiciousTotal = history.filter((i) => i.risk_level === 'MEDIUM').length;
  const scamsStoppedTotal = history.filter((i) => i.risk_level === 'HIGH').length;
  const familyAlertsTotal = 0;

  // Animated counter hook
  const [animatedChecks, setAnimatedChecks] = useState(0);
  const [animatedSuspicious, setAnimatedSuspicious] = useState(0);
  const [animatedScams, setAnimatedScams] = useState(0);
  const [animatedAlerts, setAnimatedAlerts] = useState(0);

  // Daily Routine & Health State
  const [dailyRoutine, setDailyRoutine] = useState<DailyRoutineResponse | null>(null);
  const [wellnessStatus, setWellnessStatus] = useState<WellnessCheckInStatus | null>(null);
  const [nextAppt, setNextAppt] = useState<DoctorAppointment | null>(null);
  const [routineError, setRoutineError] = useState('');

  useEffect(() => {
    fetchDailyRoutine().then(setDailyRoutine).catch(() => {});
    fetchCheckInStatus().then(setWellnessStatus).catch(() => {});
    fetchAppointments('default_elder', true).then((items) => {
      setNextAppt(items.length > 0 ? items[0] : null);
    }).catch(() => {});
  }, [storageAvailable]);

  const handleSlotToggle = async (slot: MedicineSlot, medicineName: string, isTaken: boolean) => {
    if (isTaken || !dailyRoutine) return;
    setRoutineError('');
    try {
      await logMedicineIntake({ slot, medicine_name: medicineName });
      setDailyRoutine(await fetchDailyRoutine());
    } catch {
      setRoutineError(t.saveMedicineFailed);
    }
  };

  const handleHomeCheckIn = async () => {
    setRoutineError('');
    try {
      await logWellnessCheckIn({ mood: 'happy', reported_physical: 'feeling well' });
      const status = await fetchCheckInStatus();
      setWellnessStatus({
        checked_in_today: true,
        last_checkin_time: new Date().toISOString(),
        streak_days: status.streak_days,
        status_message: t.wellnessCheckedIn,
      });
    } catch {
      setRoutineError(t.checkInFailedError);
    }
  };

  useEffect(() => {
    let start: number | null = null;
    const duration = 900;

    const step = (timestamp: number) => {
      if (!start) start = timestamp;
      const progress = Math.min(1, (timestamp - start) / duration);
      // Ease-out cubic
      const ease = 1 - Math.pow(1 - progress, 3);
      setAnimatedChecks(Math.round(checksTotal * ease));
      setAnimatedSuspicious(Math.round(suspiciousTotal * ease));
      setAnimatedScams(Math.round(scamsStoppedTotal * ease));
      setAnimatedAlerts(Math.round(familyAlertsTotal * ease));

      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };

    const raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [checksTotal, suspiciousTotal, scamsStoppedTotal, familyAlertsTotal]);

  const handlePickRecent = (item: HistoryItemSummary) => {
    const syntheticResult: ScamAnalysisResult = {
      transcript: item.transcript_preview,
      language: item.language,
      risk_level: item.risk_level,
      category: item.category,
      indicators: item.indicators || [],
      explanation: item.explanation || '',
      recommended_actions: item.recommended_actions || [],
      model_assisted: item.model_assisted,
      needs_clarification: false,
      limitations: [],
      history_id: item.id,
      demo_mode: false,
    };
    onSelectHistoryItem(syntheticResult);
  };

  return (
    <>
      {/* Top Header */}
      <div className="top">
        <div>
          <h1>{greetingText}</h1>
          <p>{t.protectionActiveSubtitle}</p>
        </div>
        <a className="sos" href="tel:1930" aria-label={t.emergency1930}>
          <Phone className="h-5 w-5" />
          <span>{t.emergency1930}</span>
        </a>
      </div>

      {/* Dark Console Hero Card */}
      <section className="console">
        <div>
          <h2>{t.consoleHeading}</h2>
          <p>{t.consolePrompt}</p>
          <div className="row">
            <button
              type="button"
              onClick={onStartVoice}
              className="mic"
            >
              <span className="dot">
                <Mic className="h-6 w-6" />
              </span>
              <span>
                {t.micButtonText}
                <small>{t.micButtonSub}</small>
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenTextCheck}
              className="ghost"
            >
              {t.typeInsteadBtnText}
            </button>
          </div>
        </div>

        <div className="stage">
          <div className="bubble">{t.kavachBubble}</div>
          <GuardianCharacter state="hello" size={240} />
          <div className="wave sm" id="hw">
            {Array.from({ length: 26 }, (_, i) => (
              <i
                key={i}
                style={
                  {
                    '--h': `${30 + Math.abs(Math.sin(i * 1.7)) * 70}%`,
                    animationDelay: `${(i * 0.09) % 1.4}s`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        </div>
      </section>

      {/* 4-Column Stats Card */}
      <div className="card stats">
        <div className="stat">
          <b>{animatedChecks}</b>
          <span>{t.statsChecksDone}</span>
        </div>
        <div className="stat">
          <b>{animatedSuspicious}</b>
          <span>{t.statsSuspicious}</span>
        </div>
        <div className="stat">
          <b>{animatedScams}</b>
          <span>High-risk checks</span>
        </div>
        <div className="stat">
          <b>{animatedAlerts}</b>
          <span>Family alerts sent (not available)</span>
        </div>
      </div>

      {/* Today's Routine & Schedule Quick Overview */}
      <div className="card" style={{ marginTop: '1.2rem' }}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-blueS text-blue flex items-center justify-center shrink-0">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{t.routineTitle}</h2>
              <p className="text-xs text-mut" style={{ margin: 0 }}>
                {formatTemplate(t.takenOfLabel, {
                  done: String(dailyRoutine?.completed_slots ?? 0),
                  total: String(dailyRoutine?.total_slots ?? 0),
                })}{' '}
                · {dailyRoutine?.adherence_percentage ?? 0}% {t.routineAdherence}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {wellnessStatus?.checked_in_today ? (
              <span className="tag t-low flex items-center gap-1.5 text-xs py-1 px-3">
                <Check className="h-3.5 w-3.5 stroke-[3]" />
                <span>{t.wellnessCheckedIn}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={handleHomeCheckIn}
                className="btn b-blue flex items-center gap-1 text-xs py-1.5 px-3"
                style={{ margin: 0, width: 'auto' }}
              >
                <Smile className="h-4 w-4" />
                <span>{t.wellnessCheckInNow}</span>
              </button>
            )}

            {onGoToRoutine && (
              <button
                type="button"
                onClick={onGoToRoutine}
                className="btn b-line flex items-center gap-1 text-xs py-1.5 px-3"
                style={{ margin: 0, width: 'auto' }}
              >
                <span>{t.viewDetails}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* 4 Slots Grid */}
        {routineError && (
          <p role="alert" className="text-xs font-semibold text-bad mb-2">
            {routineError}
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {dailyRoutine?.slots.map((s) => {
            const isTaken = s.is_taken;
            const slotLabel =
              s.slot === 'morning'
                ? t.slotMorningShort
                : s.slot === 'afternoon'
                  ? t.slotAfternoonShort
                  : s.slot === 'evening'
                    ? t.slotEveningShort
                    : t.slotNightShort;
            const slotIcon =
              s.slot === 'morning' ? (
                <Sun className="h-4 w-4 text-amber" />
              ) : s.slot === 'afternoon' ? (
                <Sparkles className="h-4 w-4 text-blue" />
              ) : s.slot === 'evening' ? (
                <Sunset className="h-4 w-4 text-warn" />
              ) : (
                <Moon className="h-4 w-4 text-[#6F8BFF]" />
              );

            return (
              <button
                key={s.slot}
                type="button"
                disabled={isTaken || s.medicines.length === 0}
                onClick={() =>
                  handleSlotToggle(s.slot, s.medicines[0] || t.medicationsLabel, isTaken)
                }
                className={`p-3 rounded-xl border text-left transition flex items-start justify-between gap-2 ${
                  isTaken
                    ? 'border-ok/30 bg-okS/30'
                    : 'border-line bg-[#FAFBFD] hover:bg-white hover:border-blue/40 shadow-none hover:shadow-sm'
                }`}
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    {slotIcon}
                    <b className="text-xs text-ink">{slotLabel}</b>
                  </div>
                  <div className="text-xs text-mut line-clamp-1 mt-1 font-medium">
                    {s.medicines[0] || t.noMedicineScheduled}
                  </div>
                </div>

                <div
                  className={`h-5 w-5 rounded-full flex items-center justify-center shrink-0 border ${
                    isTaken
                      ? 'bg-ok border-ok text-white'
                      : 'border-line bg-white text-transparent'
                  }`}
                >
                  <Check className="h-3 w-3 stroke-[3]" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Next Clinic Visit Notification Strip */}
        {nextAppt && (
          <div className="mt-3 pt-3 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-mut">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-blue" />
              <span>
                <b>{t.nextClinicVisit}:</b> {nextAppt.doctor_name}{' '}
                {nextAppt.clinic_or_hospital ? `(${nextAppt.clinic_or_hospital})` : ''} ·{' '}
                {formatLocalizedDate(nextAppt.appointment_time, language, useLocalizedNumerals)}
              </span>
            </div>
            {nextAppt.phone && (
              <a
                href={`tel:${nextAppt.phone}`}
                className="text-blue font-bold flex items-center gap-1 hover:underline"
              >
                <PhoneCall className="h-3 w-3" />
                <span>{t.callClinicBtn}</span>
              </a>
            )}
          </div>
        )}
      </div>

      {/* Lower 2-Column Grid */}
      <div className="grid g2" style={{ marginTop: '1.2rem' }}>
        {/* Recent Checks */}
        <div className="card">
          <div
            className="row"
            style={{ justifyContent: 'space-between', marginBottom: '0.8rem' }}
          >
            <h2>{t.recentChecksTitle}</h2>
            <button
              type="button"
              onClick={onSeeAllHistory}
              style={{ color: 'var(--blue)', fontWeight: 700 }}
            >
              {t.viewAllBtn}
            </button>
          </div>

          {recentItems.length > 0 ? (
            recentItems.map((item) => {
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

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handlePickRecent(item)}
                  className="item"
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
                        ? t.activityTypeVoice
                        : t.activityTypeText}
                    </small>
                    <q>
                      {item.transcript_preview.length > 90
                        ? `${item.transcript_preview.slice(0, 90)}…`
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

        {/* Immediate Help Card */}
        <div className="card help">
          <h2>{t.needHelpTitle}</h2>
          <p style={{ margin: 0, color: 'var(--mut)' }}>{t.needHelpSub}</p>
          <a className="btn b-red" href="tel:1930">
            <PhoneCall className="h-5 w-5" />
            <span>{t.call1930Helpline}</span>
          </a>
          {primaryContact ? (
            <a
              className="btn b-line"
              href={`tel:${primaryContact.contact_value}`}
            >
              <Users className="h-5 w-5" />
              <span>
                {formatTemplate(t.callPrimaryContact, {
                  name: primaryContact.display_name.split(' ')[0],
                })}
              </span>
            </a>
          ) : (
            <button
              type="button"
              className="btn b-line opacity-75 cursor-default"
              disabled
            >
              <Users className="h-5 w-5" />
              <span>{t.callFamilyFallback}</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
}
