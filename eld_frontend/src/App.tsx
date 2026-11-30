import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { EmergencyBranchModal } from './components/analysis/EmergencyBranchModal';
import { Toast } from './components/common/Toast';
import { LanguagePickerScreen } from './components/onboarding/LanguagePickerScreen';
import { SettingsView } from './components/settings/SettingsView';
import { ScreenshotCheckModal } from './components/text/ScreenshotCheckModal';
import { useSpeechSynthesis } from './features/voice/useSpeechSynthesis';
import { getVoiceVariant, saveVoiceVariant } from './features/voice/voicePreference';
import { nextUndismissedReminder, reminderKey } from './features/reminders/dueReminder';
import { useBreakpoint } from './hooks/useBreakpoint';
import { STRINGS } from './i18n';
import { DesktopShell } from './layouts/DesktopShell';
import { MobileShell } from './layouts/MobileShell';
import { CheckPage } from './pages/CheckPage';
import { FamilyDesktop } from './pages/Family.desktop';
import { HistoryDesktop } from './pages/History.desktop';
import { HomeDesktop } from './pages/Home.desktop';
import { LearnDesktop } from './pages/Learn.desktop';
import { ResultDesktop } from './pages/Result.desktop';
import { RoutinePage } from './pages/RoutinePage';
import { NotesPage } from './pages/NotesPage';
import {
  analyzeText,
  createAlertPreview,
  createContact,
  fetchContacts,
  fetchHealth,
  fetchHistory,
  fetchDueNotes,
  subscribeHealth,
} from './services/api';
import type {
  ActiveTab,
  HistoryItemSummary,
  LanguageCode,
  ScamAnalysisResult,
  TrustedContact,
} from './types/api';

const TAB_ROUTES: Record<ActiveTab, string> = {
  home: '/',
  check: '/check',
  chat: '/chat',
  routine: '/routine',
  history: '/history',
  family: '/family',
  learn: '/learn',
  notes: '/notes',
  schedule: '/schedule',
};

function pathToTab(pathname: string): ActiveTab {
  if (pathname.startsWith('/check') || pathname.startsWith('/result')) return 'check';
  if (pathname.startsWith('/chat')) return 'chat';
  if (pathname.startsWith('/routine')) return 'routine';
  if (pathname.startsWith('/history')) return 'history';
  if (pathname.startsWith('/family')) return 'family';
  if (pathname.startsWith('/learn')) return 'learn';
  if (pathname.startsWith('/notes')) return 'notes';
  if (pathname.startsWith('/schedule')) return 'schedule';
  return 'home';
}

const VALID_LANGUAGES = new Set<LanguageCode>(['gu', 'hi', 'en', 'mr', 'ta', 'bn']);
const VALID_FONT_SIZES = new Set<'normal' | 'large' | 'xlarge'>(['normal', 'large', 'xlarge']);

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function App() {
  const { isDesktop } = useBreakpoint();
  const location = useLocation();
  const navigate = useNavigate();

  const activeTab = pathToTab(location.pathname);

  // 1. Language & First-launch Onboarding
  const [language, setLanguage] = useState<LanguageCode>(() => {
    const saved = readStorage('eldershield_lang') as LanguageCode | null;
    return saved && VALID_LANGUAGES.has(saved) ? saved : 'gu';
  });
  const [showLanguagePicker, setShowLanguagePicker] = useState<boolean>(() => {
    return !readStorage('eldershield_lang');
  });

  // 2. Elder Profile & Accessibility Settings
  const [elderName, setElderName] = useState<string>(() => {
    return readStorage('eldershield_elder_name') || '';
  });
  const [fontSize, setFontSize] = useState<'normal' | 'large' | 'xlarge'>(() => {
    const saved = readStorage('eldershield_font_size') as 'normal' | 'large' | 'xlarge' | null;
    return saved && VALID_FONT_SIZES.has(saved) ? saved : 'normal';
  });
  const [voiceAutoRead, setVoiceAutoRead] = useState<boolean>(() => {
    const saved = readStorage('eldershield_voice_autoread');
    return saved !== null ? saved === 'true' : true;
  });
  const [speechSpeed, setSpeechSpeed] = useState<number>(() => {
    const saved = readStorage('eldershield_speech_speed');
    const parsed = saved ? parseFloat(saved) : 0.85;
    return Number.isFinite(parsed) ? Math.min(1.5, Math.max(0.5, parsed)) : 0.85;
  });
  const [callPauseMs, setCallPauseMs] = useState<number>(() => {
    const saved = readStorage('eldershield_call_pause_ms');
    const parsed = saved ? parseInt(saved, 10) : 1800;
    return parsed === 2800 ? 2800 : 1800;
  });
  const [voiceVariant, setVoiceVariant] = useState<'default' | 'alternate'>(getVoiceVariant);
  const [autoDetectLanguage, setAutoDetectLanguage] = useState(() => {
    return readStorage('eldershield_auto_detect_language') !== 'false';
  });
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    const saved = readStorage('eldershield_reduced_motion');
    if (saved !== null) return saved === 'true';
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  });
  const [useLocalizedNumerals, setUseLocalizedNumerals] = useState<boolean>(() => {
    return readStorage('eldershield_local_numerals') === 'true';
  });
  const [showSettings, setShowSettings] = useState(false);

  // 3. App & Conversation State
  const [analysisResult, setAnalysisResult] = useState<ScamAnalysisResult | null>(null);
  const [pendingChatPrompt, setPendingChatPrompt] = useState<string | null>(null);
  const [pendingStartCall, setPendingStartCall] = useState(false);
  const [history, setHistory] = useState<HistoryItemSummary[]>([]);
  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [deepgramConfigured, setDeepgramConfigured] = useState(false);
  const [storageState, setStorageState] = useState<'ok' | 'disconnected' | 'offline'>('ok');
  const [storageAvailable, setStorageAvailable] = useState(false);
  const [alertSent, setAlertSent] = useState(false);

  // 4. Modals & Feedback
  const [showScreenshotSheet, setShowScreenshotSheet] = useState(false);
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [toastState, setToastState] = useState<{ text: string; id: number } | null>(null);
  const toastCounterRef = useRef(0);
  const hasShownKeyToastRef = useRef(false);
  const languageRef = useRef(language);
  languageRef.current = language;
  const [dueReminder, setDueReminder] = useState<{ key: string; title: string } | null>(null);
  const [dismissedReminders, setDismissedReminders] = useState<string[]>(() => {
    const raw = readStorage('eldershield_dismissed_reminders');
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
    } catch {
      return [];
    }
  });
  const dismissedRemindersRef = useRef<string[]>(dismissedReminders);
  const [speakingCardId, setSpeakingCardId] = useState<string | null>(null);

  const { isSpeaking, speak, stop } = useSpeechSynthesis();

  const showToast = useCallback((msg: string) => {
    toastCounterRef.current += 1;
    setToastState({ text: msg, id: toastCounterRef.current });
  }, []);

  // Apply root accessibility attributes
  useEffect(() => {
    document.documentElement.setAttribute('data-font-size', fontSize);
    writeStorage('eldershield_font_size', fontSize);
  }, [fontSize]);

  useEffect(() => {
    document.documentElement.setAttribute('data-reduced-motion', reducedMotion ? 'true' : 'false');
    writeStorage('eldershield_reduced_motion', reducedMotion.toString());
  }, [reducedMotion]);

  useEffect(() => {
    dismissedRemindersRef.current = dismissedReminders;
    writeStorage('eldershield_dismissed_reminders', JSON.stringify(dismissedReminders.slice(-100)));
  }, [dismissedReminders]);

  useEffect(() => {
    document.documentElement.setAttribute('lang', language);
  }, [language]);

  const refreshData = useCallback(async () => {
    try {
      const [histItems, contactItems] = await Promise.all([fetchHistory(), fetchContacts()]);
      setHistory(histItems);
      setContacts(contactItems);
    } catch {
      // Fallback handled in services/api.ts
    }
  }, []);

  useEffect(() => {
    fetchHealth()
      .then((h) => {
        setIsDemoMode(Boolean(h.demo_mode));
        setDeepgramConfigured(Boolean(h.providers.deepgram_configured));
        if (h.demo_mode && !hasShownKeyToastRef.current) {
          hasShownKeyToastRef.current = true;
          showToast(STRINGS[languageRef.current].toastAiKeyNotSet);
        }
      })
      .catch(() => setIsDemoMode(false));
  }, [refreshData, showToast]);

  useEffect(() => subscribeHealth((health) => {
    const available = health?.providers.mongodb_connected === true;
    setStorageAvailable(available);
    setStorageState(available ? 'ok' : health ? 'disconnected' : 'offline');
    if (health) {
      const demo = Boolean(health.demo_mode);
      setIsDemoMode(demo);
      setDeepgramConfigured(Boolean(health.providers.deepgram_configured));
      if (demo && !hasShownKeyToastRef.current) {
        hasShownKeyToastRef.current = true;
        showToast(STRINGS[languageRef.current].toastAiKeyNotSet);
      }
    }
  }), [showToast]);

  useEffect(() => { if (storageAvailable) void refreshData(); }, [storageAvailable, refreshData]);

  useEffect(() => {
    if (!storageAvailable) { setDueReminder(null); return; }
    let active = true;
    const checkReminders = async () => {
      try {
        const notes = await fetchDueNotes();
        const due = nextUndismissedReminder(notes, dismissedRemindersRef.current);
        if (active) setDueReminder(due ? { key: reminderKey(due), title: due.title } : null);
      } catch { /* The schedule page reports connection errors. */ }
    };
    void checkReminders();
    const timer = window.setInterval(checkReminders, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [storageAvailable]);

  const dismissDueReminder = (key: string) => {
    setDismissedReminders((ids) => (ids.includes(key) ? ids : [...ids, key]));
    setDueReminder((curr) => (curr?.key === key ? null : curr));
  };

  const handleAnalyzeText = async (text: string, langHint = language) => {
    stop();
    try {
      const res = await analyzeText(text, langHint);
      setAnalysisResult(res);
      setShowScreenshotSheet(false);
      setAlertSent(false);
      navigate('/result');
      await refreshData();
      if (res.demo_mode || !res.model_assisted) {
        showToast(STRINGS[language].toastAiKeyNotSet);
      }
      if (voiceAutoRead) {
        speak(res.explanation, res.language, speechSpeed);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : STRINGS[language].analysisFailedFallback;
      showToast(msg);
    }
  };

  const handleSelectLanguage = (code: LanguageCode, playGreeting = true) => {
    setLanguage(code);
    writeStorage('eldershield_lang', code);
    setShowLanguagePicker(false);
    stop();
    if (playGreeting) {
      speak(STRINGS[code].spokenGreeting, code, speechSpeed);
    }
  };

  const handleTabChange = (tab: ActiveTab) => {
    stop();
    setSpeakingCardId(null);
    navigate(TAB_ROUTES[tab]);
  };

  const handleAlertFamily = async () => {
    if (!analysisResult) return;
    const primary = contacts[0];
    if (primary) {
      try {
        const preview = await createAlertPreview({
          scam_check_id: analysisResult.history_id || 'manual_preview',
          trusted_contact_id: primary.id,
          risk_level: analysisResult.risk_level,
          category: analysisResult.category,
          language,
        });
        setAlertSent(true);
        showToast(preview.message_preview);
      } catch {
        showToast(STRINGS[language].alertPreviewToastFailed);
      }
    } else {
      showToast(STRINGS[language].addTrustedContactFirstToast);
    }
  };

  const handleAddContact = async (newContact: {
    display_name: string;
    relationship: string;
    contact_value: string;
  }) => {
    try {
      const created = await createContact({
        display_name: newContact.display_name,
        relationship: newContact.relationship,
        contact_value: newContact.contact_value,
        consent_status: 'granted',
      });
      setContacts((prev) => [created, ...prev]);
      showToast(STRINGS[language].toastContactSaved);
    } catch (err) {
      showToast(STRINGS[language].errContactSaveFailed);
      throw err;
    }
  };

  const handlePlayCardSpeech = (cardId: string, text: string) => {
    setSpeakingCardId(cardId);
    speak(text, language, speechSpeed, () => {
      setSpeakingCardId((curr) => (curr === cardId ? null : curr));
    });
  };

  const handleStopSpeech = () => {
    stop();
    setSpeakingCardId(null);
  };

  const primaryContact = contacts[0] || null;

  const routesContent = (
    <Routes>
      <Route
        path="/"
        element={
          <HomeDesktop
            language={language}
            elderName={elderName}
            history={history}
            primaryContact={primaryContact}
            useLocalizedNumerals={useLocalizedNumerals}
            speakingCardId={speakingCardId}
            storageAvailable={storageAvailable}
            onStartVoice={() => {
              setPendingStartCall(true);
              navigate('/check');
            }}
            onOpenTextCheck={() => navigate('/check')}
            onOpenScreenshotCheck={() => setShowScreenshotSheet(true)}
            onGoToLearn={() => navigate('/learn')}
            onGoToRoutine={() => navigate('/routine')}
            onSeeAllHistory={() => navigate('/history')}
            onSelectHistoryItem={(res) => {
              setAnalysisResult(res);
              navigate('/result');
            }}
            onPlayCardSpeech={handlePlayCardSpeech}
            onStopSpeech={handleStopSpeech}
          />
        }
      />
      <Route
        path="/check"
        element={
          <CheckPage
            language={language}
            elderName={elderName}
            primaryContact={primaryContact}
            voiceAutoRead={voiceAutoRead}
            speechSpeed={speechSpeed}
            callPauseMs={callPauseMs}
            autoDetectLanguage={autoDetectLanguage}
            isAiKeyMissing={isDemoMode}
            isCloudVoiceKeyMissing={!deepgramConfigured}
            onShowToast={showToast}
            initialPrompt={pendingChatPrompt}
            onConsumeInitialPrompt={() => setPendingChatPrompt(null)}
            autoStartCall={pendingStartCall}
            onConsumeStartCall={() => setPendingStartCall(false)}
          />
        }
      />
      <Route
        path="/chat"
        element={
          <CheckPage
            language={language}
            elderName={elderName}
            primaryContact={primaryContact}
            voiceAutoRead={voiceAutoRead}
            speechSpeed={speechSpeed}
            callPauseMs={callPauseMs}
            autoDetectLanguage={autoDetectLanguage}
            isAiKeyMissing={isDemoMode}
            isCloudVoiceKeyMissing={!deepgramConfigured}
            onShowToast={showToast}
            initialPrompt={pendingChatPrompt}
            onConsumeInitialPrompt={() => setPendingChatPrompt(null)}
            autoStartCall={pendingStartCall}
            onConsumeStartCall={() => setPendingStartCall(false)}
          />
        }
      />
      <Route
        path="/history"
        element={
          <HistoryDesktop
            language={language}
            history={history}
            isSpeaking={isSpeaking}
            useLocalizedNumerals={useLocalizedNumerals}
            onPlaySpeech={(txt, l) => speak(txt, l, speechSpeed)}
            onStopSpeech={handleStopSpeech}
            onCheckAnother={() => navigate('/check')}
          />
        }
      />
      <Route
        path="/routine"
        element={<RoutinePage language={language} elderName={elderName} storageAvailable={storageAvailable} />}
      />
      <Route
        path="/notes"
        element={
          <NotesPage
            mode="notes"
            language={language}
            storageAvailable={storageAvailable}
            useLocalizedNumerals={useLocalizedNumerals}
          />
        }
      />
      <Route
        path="/schedule"
        element={
          <NotesPage
            mode="schedule"
            language={language}
            storageAvailable={storageAvailable}
            useLocalizedNumerals={useLocalizedNumerals}
          />
        }
      />
      <Route
        path="/family"
        element={
          <FamilyDesktop
            language={language}
            elderName={elderName}
            contacts={contacts}
            storageAvailable={storageAvailable}
            voiceAutoRead={voiceAutoRead}
            onAddContact={handleAddContact}
          />
        }
      />
      <Route
        path="/learn"
        element={
          <LearnDesktop
            language={language}
            speakingCardId={speakingCardId}
            onPlayCardSpeech={handlePlayCardSpeech}
            onStopSpeech={handleStopSpeech}
            onTestExample={(example) => {
              navigate('/check');
              handleAnalyzeText(example);
            }}
          />
        }
      />
      <Route
        path="/result"
        element={
          analysisResult ? (
            <ResultDesktop
              result={analysisResult}
              language={language}
              elderName={elderName}
              isSpeaking={isSpeaking}
              primaryContact={primaryContact}
              alertSent={alertSent}
              useLocalizedNumerals={useLocalizedNumerals}
              onPlaySpeech={() =>
                speak(analysisResult.explanation, analysisResult.language, speechSpeed)
              }
              onStopSpeech={handleStopSpeech}
              onAlertFamily={handleAlertFamily}
              onCheckAnother={() => {
                handleStopSpeech();
                setAnalysisResult(null);
                navigate('/check');
              }}
            />
          ) : (
            <Navigate to="/check" replace />
          )
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );

  const t = STRINGS[language];
  const storageWarning =
    storageState === 'disconnected'
      ? t.storageDisconnectedBanner
      : storageState === 'offline'
        ? t.backendUnavailableBanner
        : '';

  return (
    <>
      {showLanguagePicker && (
        <LanguagePickerScreen
          currentLanguage={language}
          onSelectLanguage={(code) => handleSelectLanguage(code, true)}
        />
      )}

      {isDesktop ? (
        <DesktopShell
          language={language}
          activeTab={activeTab}
          fontSize={fontSize}
          onTabChange={handleTabChange}
          onLanguageChange={(code) => handleSelectLanguage(code, false)}
          onFontSizeChange={setFontSize}
          onOpenSettings={() => setShowSettings(true)}
          onTriggerDemoPanel={() => {}}
        >
          {storageWarning && <p role="status" className="card" style={{ marginBottom: '1rem' }}>{storageWarning}</p>}
          {routesContent}
        </DesktopShell>
      ) : (
        <MobileShell
          language={language}
          activeTab={activeTab}
          onTabChange={handleTabChange}
          onLanguageChange={(code) => handleSelectLanguage(code, false)}
          onOpenLanguagePicker={() => setShowLanguagePicker(true)}
          onOpenSettings={() => setShowSettings(true)}
          onTriggerDemoPanel={() => {}}
        >
          {storageWarning && <p role="status" className="card" style={{ marginBottom: '1rem' }}>{storageWarning}</p>}
          {routesContent}
        </MobileShell>
      )}

      {/* Global Toast Component */}
      <Toast key={toastState?.id} message={toastState?.text ?? null} onClose={() => setToastState(null)} />
      {dueReminder && (
        <div role="status" className="reminder-banner">
          <span>
            {t.reminderPrefixText} <strong>{dueReminder.title}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              navigate('/schedule');
              dismissDueReminder(dueReminder.key);
            }}
          >
            {t.viewScheduleBtn}
          </button>
          <button
            type="button"
            aria-label={t.dismissReminderAria}
            onClick={() => dismissDueReminder(dueReminder.key)}
          >
            ×
          </button>
        </div>
      )}

      {/* Screenshot Modal */}
      <ScreenshotCheckModal
        isOpen={showScreenshotSheet}
        language={language}
        isSubmitting={false}
        onSubmit={(text) => handleAnalyzeText(text)}
        onShowToast={showToast}
        onClose={() => setShowScreenshotSheet(false)}
      />

      {/* Emergency Branch Modal */}
      <EmergencyBranchModal
        isOpen={showEmergencyModal}
        language={language}
        onClose={() => setShowEmergencyModal(false)}
      />

      {/* Settings Modal */}
      <SettingsView
        isOpen={showSettings}
        isDesktop={isDesktop}
        language={language}
        elderName={elderName}
        fontSize={fontSize}
        voiceAutoRead={voiceAutoRead}
        speechSpeed={speechSpeed}
        callPauseMs={callPauseMs}
        voiceVariant={voiceVariant}
        autoDetectLanguage={autoDetectLanguage}
        reducedMotion={reducedMotion}
        useLocalizedNumerals={useLocalizedNumerals}
        isDemoMode={isDemoMode}
        onLanguageChange={(code) => handleSelectLanguage(code, false)}
        onElderNameChange={(name) => {
          setElderName(name);
          writeStorage('eldershield_elder_name', name);
        }}
        onFontSizeChange={setFontSize}
        onVoiceAutoReadChange={(enabled) => {
          setVoiceAutoRead(enabled);
          writeStorage('eldershield_voice_autoread', enabled.toString());
        }}
        onSpeechSpeedChange={(speed) => {
          setSpeechSpeed(speed);
          writeStorage('eldershield_speech_speed', speed.toString());
        }}
        onCallPauseMsChange={(ms) => {
          setCallPauseMs(ms);
          writeStorage('eldershield_call_pause_ms', ms.toString());
        }}
        onVoiceVariantChange={(variant) => {
          setVoiceVariant(variant);
          saveVoiceVariant(variant);
        }}
        onAutoDetectLanguageChange={(enabled) => {
          setAutoDetectLanguage(enabled);
          writeStorage('eldershield_auto_detect_language', String(enabled));
        }}
        onReducedMotionChange={(enabled) => {
          setReducedMotion(enabled);
        }}
        onLocalizedNumeralsChange={(enabled) => {
          setUseLocalizedNumerals(enabled);
          writeStorage('eldershield_local_numerals', enabled.toString());
        }}
        onGoToFamily={() => {
          setShowSettings(false);
          navigate('/family');
        }}
        onClose={() => setShowSettings(false)}
      />
    </>
  );
}

export default App;

