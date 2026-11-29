import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { EmergencyBranchModal } from './components/analysis/EmergencyBranchModal';
import { Toast } from './components/common/Toast';
import { LanguagePickerScreen } from './components/onboarding/LanguagePickerScreen';
import { SettingsView } from './components/settings/SettingsView';
import { ScreenshotCheckModal } from './components/text/ScreenshotCheckModal';
import { VoiceInteraction } from './components/voice/VoiceInteraction';
import { useSpeechSynthesis } from './features/voice/useSpeechSynthesis';
import { useVoiceraVoice } from './features/voice/useVoiceraVoice';
import { getVoiceVariant, saveVoiceVariant } from './features/voice/voicePreference';
import { nextUndismissedReminder, reminderKey } from './features/reminders/dueReminder';
import { useBreakpoint } from './hooks/useBreakpoint';
import { STRINGS } from './i18n';
import { DesktopShell } from './layouts/DesktopShell';
import { MobileShell } from './layouts/MobileShell';
import { CheckPage } from './pages/CheckPage';
import { FamilyDesktop } from './pages/Family.desktop';
import { FamilyMobile } from './pages/Family.mobile';
import { HistoryDesktop } from './pages/History.desktop';
import { HistoryMobile } from './pages/History.mobile';
import { HomeDesktop } from './pages/Home.desktop';
import { HomeMobile } from './pages/Home.mobile';
import { LearnDesktop } from './pages/Learn.desktop';
import { LearnMobile } from './pages/Learn.mobile';
import { ResultDesktop } from './pages/Result.desktop';
import { ResultMobile } from './pages/Result.mobile';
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
} from './services/api';
import type {
  ActiveTab,
  HistoryItemSummary,
  LanguageCode,
  ScamAnalysisResult,
  TrustedContact,
  VoiceState,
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

export function App() {
  const { isDesktop } = useBreakpoint();
  const location = useLocation();
  const navigate = useNavigate();

  const activeTab = pathToTab(location.pathname);

  // 1. Language & First-launch Onboarding
  const [language, setLanguage] = useState<LanguageCode>(() => {
    return (localStorage.getItem('eldershield_lang') as LanguageCode) || 'gu';
  });
  const [showLanguagePicker, setShowLanguagePicker] = useState<boolean>(() => {
    return !localStorage.getItem('eldershield_lang');
  });

  // 2. Elder Profile & Accessibility Settings
  const [elderName, setElderName] = useState<string>(() => {
    return localStorage.getItem('eldershield_elder_name') || '';
  });
  const [fontSize, setFontSize] = useState<'normal' | 'large' | 'xlarge'>(() => {
    return (localStorage.getItem('eldershield_font_size') as 'normal' | 'large' | 'xlarge') || 'normal';
  });
  const [voiceAutoRead, setVoiceAutoRead] = useState<boolean>(() => {
    const saved = localStorage.getItem('eldershield_voice_autoread');
    return saved !== null ? saved === 'true' : true;
  });
  const [speechSpeed, setSpeechSpeed] = useState<number>(() => {
    const saved = localStorage.getItem('eldershield_speech_speed');
    return saved ? parseFloat(saved) : 0.85;
  });
  const [voiceVariant, setVoiceVariant] = useState<'default' | 'alternate'>(getVoiceVariant);
  const [autoDetectLanguage, setAutoDetectLanguage] = useState(() => {
    try { return localStorage.getItem('eldershield_auto_detect_language') !== 'false'; } catch { return true; }
  });
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    const saved = localStorage.getItem('eldershield_reduced_motion');
    if (saved !== null) return saved === 'true';
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  });
  const [useLocalizedNumerals, setUseLocalizedNumerals] = useState<boolean>(() => {
    return localStorage.getItem('eldershield_local_numerals') === 'true';
  });
  const [showSettings, setShowSettings] = useState(false);

  // 3. App & Conversation State
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [showVoiceScreen, setShowVoiceScreen] = useState(false);
  const [voiceResult, setVoiceResult] = useState<ScamAnalysisResult | null>(null);
  const [analysisResult, setAnalysisResult] = useState<ScamAnalysisResult | null>(null);
  const [pendingChatPrompt, setPendingChatPrompt] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItemSummary[]>([]);
  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [alertSent, setAlertSent] = useState(false);

  // 4. Modals & Feedback
  const [showScreenshotSheet, setShowScreenshotSheet] = useState(false);
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [dueReminder, setDueReminder] = useState<{ key: string; title: string } | null>(null);
  const [dismissedReminders, setDismissedReminders] = useState<string[]>([]);
  const [speakingCardId, setSpeakingCardId] = useState<string | null>(null);

  const { isSpeaking, speak, stop } = useSpeechSynthesis();

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  // Apply root accessibility attributes
  useEffect(() => {
    document.documentElement.setAttribute('data-font-size', fontSize);
    localStorage.setItem('eldershield_font_size', fontSize);
  }, [fontSize]);

  useEffect(() => {
    document.documentElement.setAttribute('data-reduced-motion', reducedMotion ? 'true' : 'false');
    localStorage.setItem('eldershield_reduced_motion', reducedMotion.toString());
  }, [reducedMotion]);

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
      .then((h) => setIsDemoMode(h.demo_mode))
      .catch(() => setIsDemoMode(false));
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    let active = true;
    const checkReminders = async () => {
      try {
        const notes = await fetchDueNotes();
        const due = nextUndismissedReminder(notes, dismissedReminders);
        if (active) setDueReminder(due ? { key: reminderKey(due), title: due.title } : null);
      } catch { /* The schedule page reports connection errors. */ }
    };
    void checkReminders();
    const timer = window.setInterval(checkReminders, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [dismissedReminders, location.pathname]);

  // Voice handler for when speech finishes in overlay
  const handleVoiceTranscriptReady = useCallback(
    async (finalTranscript: string, detectedLanguage?: LanguageCode) => {
      if (!finalTranscript.trim()) return;
      stop();
      setVoiceState('analyzing');
      try {
        const res = await analyzeText(finalTranscript, detectedLanguage || language);
        setVoiceResult(res);
        setAnalysisResult(res);
        setVoiceState('completed');
        setShowVoiceScreen(false);
        setAlertSent(false);
        await refreshData();
        navigate('/result');
        if (voiceAutoRead) {
          speak(res.explanation, res.language, speechSpeed);
        }
      } catch {
        setVoiceState('error');
        showToast(STRINGS[language].toastMicError);
      }
    },
    [language, refreshData, showToast, speak, speechSpeed, voiceAutoRead, stop, navigate],
  );

  const overlayVoice = useVoiceraVoice({
    language,
    autoListen: false,
    voiceEnabled: voiceAutoRead,
    isThinking: voiceState === 'analyzing',
    speechRate: speechSpeed,
    autoDetectLanguage,
    onSendTranscript: handleVoiceTranscriptReady,
  });

  // Cleanly teardown overlay voice when user navigates to /chat
  useEffect(() => {
    if (location.pathname === '/chat' && showVoiceScreen) {
      overlayVoice.stopListening(false);
      setShowVoiceScreen(false);
    }
  }, [location.pathname, overlayVoice, showVoiceScreen]);

  const handleStartVoice = () => {
    stop();
    if (!overlayVoice.isSupported) {
      showToast(STRINGS[language].toastVoiceUnsupported);
      navigate('/check');
      return;
    }
    setVoiceResult(null);
    overlayVoice.resetTranscript();
    setShowVoiceScreen(true);
    setVoiceState('listening');
    overlayVoice.startListening();
  };

  const handleStopAndAnalyze = () => {
    overlayVoice.stopListening(true);
  };

  const handleCancelVoice = () => {
    overlayVoice.stopListening(false);
    stop();
    setVoiceState('idle');
    setShowVoiceScreen(false);
  };

  const handleAnalyzeText = async (text: string, langHint = language) => {
    stop();
    try {
      const res = await analyzeText(text, langHint);
      setAnalysisResult(res);
      setShowScreenshotSheet(false);
      setShowVoiceScreen(false);
      setVoiceState('result');
      setAlertSent(false);
      navigate('/result');
      await refreshData();
      if (voiceAutoRead) {
        speak(res.explanation, res.language, speechSpeed);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not complete safety check right now.';
      showToast(msg);
    }
  };

  const handleSelectLanguage = (code: LanguageCode, playGreeting = true) => {
    setLanguage(code);
    localStorage.setItem('eldershield_lang', code);
    setShowLanguagePicker(false);
    stop();
    if (playGreeting) {
      speak(STRINGS[code].spokenGreeting, code, speechSpeed);
    }
  };

  const handleTabChange = (tab: ActiveTab) => {
    stop();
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
        showToast('Could not create an alert preview. No message was sent.');
      }
    } else {
      showToast('Add a trusted contact first. No message was sent.');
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
    } catch {
      showToast(STRINGS[language].errContactSaveFailed);
    }
  };

  const handlePlayCardSpeech = (cardId: string, text: string) => {
    setSpeakingCardId(cardId);
    speak(text, language, speechSpeed);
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
          isDesktop ? (
            <HomeDesktop
              language={language}
              elderName={elderName}
              history={history}
              primaryContact={primaryContact}
              useLocalizedNumerals={useLocalizedNumerals}
              speakingCardId={speakingCardId}
              onStartVoice={() => navigate('/check')}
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
          ) : (
            <HomeMobile
              language={language}
              elderName={elderName}
              history={history}
              primaryContact={primaryContact}
              useLocalizedNumerals={useLocalizedNumerals}
              speakingCardId={speakingCardId}
              onStartVoice={() => navigate('/check')}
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
          )
        }
      />
      <Route
        path="/check"
        element={
          <CheckPage
            language={language}
            elderName={elderName}
            primaryContact={primaryContact}
            autoDetectLanguage={autoDetectLanguage}
            analysisResult={analysisResult}
            isSpeaking={isSpeaking}
            alertSent={alertSent}
            onAnalyzeText={handleAnalyzeText}
            onStartVoice={handleStartVoice}
            onOpenScreenshotCheck={() => setShowScreenshotSheet(true)}
            onPlaySpeech={(txt) => speak(txt, language, speechSpeed)}
            onStopSpeech={handleStopSpeech}
            onAlertFamily={handleAlertFamily}
            onResetCheck={() => {
              handleStopSpeech();
              setAnalysisResult(null);
            }}
            onOpenEmergencyModal={() => setShowEmergencyModal(true)}
            onNavigateToChat={() => navigate('/chat')}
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
            autoDetectLanguage={autoDetectLanguage}
            initialPrompt={pendingChatPrompt}
            onConsumeInitialPrompt={() => setPendingChatPrompt(null)}
          />
        }
      />
      <Route
        path="/history"
        element={
          isDesktop ? (
            <HistoryDesktop
              language={language}
              history={history}
              isSpeaking={isSpeaking}
              useLocalizedNumerals={useLocalizedNumerals}
              onPlaySpeech={(txt, l) => speak(txt, l, speechSpeed)}
              onStopSpeech={handleStopSpeech}
              onCheckAnother={() => navigate('/check')}
            />
          ) : (
            <HistoryMobile
              language={language}
              history={history}
              isSpeaking={isSpeaking}
              useLocalizedNumerals={useLocalizedNumerals}
              onPlaySpeech={(txt, l) => speak(txt, l, speechSpeed)}
              onStopSpeech={handleStopSpeech}
              onCheckAnother={() => navigate('/check')}
            />
          )
        }
      />
      <Route
        path="/routine"
        element={<RoutinePage language={language} elderName={elderName} />}
      />
      <Route path="/notes" element={<NotesPage mode="notes" />} />
      <Route path="/schedule" element={<NotesPage mode="schedule" />} />
      <Route
        path="/family"
        element={
          isDesktop ? (
            <FamilyDesktop
              language={language}
              elderName={elderName}
              contacts={contacts}
              onAddContact={handleAddContact}
            />
          ) : (
            <FamilyMobile
              language={language}
              elderName={elderName}
              contacts={contacts}
              onAddContact={handleAddContact}
            />
          )
        }
      />
      <Route
        path="/learn"
        element={
          isDesktop ? (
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
          ) : (
            <LearnMobile
              language={language}
              speakingCardId={speakingCardId}
              onPlayCardSpeech={handlePlayCardSpeech}
              onStopSpeech={handleStopSpeech}
              onTestExample={(example) => {
                navigate('/check');
                handleAnalyzeText(example);
              }}
            />
          )
        }
      />
      <Route
        path="/result"
        element={
          analysisResult ? (
            isDesktop ? (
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
                  setVoiceState('idle');
                  navigate('/check');
                }}
              />
            ) : (
              <ResultMobile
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
                  setVoiceState('idle');
                  navigate('/check');
                }}
              />
            )
          ) : (
            <Navigate to="/check" replace />
          )
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );

  const getOverlayErrorText = () => {
    const code = overlayVoice.voiceError;
    if (!code) return null;
    const t = STRINGS[language];
    if (code === 'mic_denied') return t.toastMicError;
    if (code === 'no_speech') return t.toastNoSpeech;
    if (code === 'unsupported') return t.toastVoiceUnsupported;
    if (code === 'network') return 'Speech transcription is unavailable. Try again or type your message.';
    return t.toastMicError;
  };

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
          {routesContent}
        </MobileShell>
      )}

      {/* Full-Screen Dark Voice Overlay */}
      <VoiceInteraction
        isOpen={showVoiceScreen}
        voiceState={overlayVoice.voiceError ? 'error' : overlayVoice.isTranscribing ? 'transcribing' : voiceState}
        language={language}
        audioLevel={overlayVoice.audioLevel}
        liveTranscript={overlayVoice.liveTranscript}
        sttProvider="webspeech"
        errorMessage={getOverlayErrorText()}
        silenceSecondsRemaining={overlayVoice.silenceSecondsRemaining}
        analysisResult={voiceResult}
        isSpeaking={isSpeaking}
        onLanguageChange={(code) => handleSelectLanguage(code, false)}
        onStartListening={handleStartVoice}
        onStopAndAnalyze={handleStopAndAnalyze}
        onCancel={handleCancelVoice}
        onTypeInstead={() => {
          handleCancelVoice();
          navigate('/check');
        }}
      />

      {/* Global Toast Component */}
      <Toast message={toastMessage} onClose={() => setToastMessage(null)} />
      {dueReminder && <div role="status" className="reminder-banner"><span>Reminder: <strong>{dueReminder.title}</strong></span><button type="button" onClick={() => { navigate('/schedule'); setDismissedReminders((ids) => [...ids, dueReminder.key]); }}>View schedule</button><button type="button" aria-label="Dismiss reminder" onClick={() => setDismissedReminders((ids) => [...ids, dueReminder.key])}>×</button></div>}

      {/* Screenshot Modal */}
      <ScreenshotCheckModal
        isOpen={showScreenshotSheet}
        language={language}
        isSubmitting={false}
        onSubmit={(text) => handleAnalyzeText(text)}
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
        voiceVariant={voiceVariant}
        autoDetectLanguage={autoDetectLanguage}
        reducedMotion={reducedMotion}
        useLocalizedNumerals={useLocalizedNumerals}
        isDemoMode={isDemoMode}
        onLanguageChange={(code) => handleSelectLanguage(code, false)}
        onElderNameChange={(name) => {
          setElderName(name);
          localStorage.setItem('eldershield_elder_name', name);
        }}
        onFontSizeChange={setFontSize}
        onVoiceAutoReadChange={(enabled) => {
          setVoiceAutoRead(enabled);
          localStorage.setItem('eldershield_voice_autoread', enabled.toString());
        }}
        onSpeechSpeedChange={(speed) => {
          setSpeechSpeed(speed);
          localStorage.setItem('eldershield_speech_speed', speed.toString());
        }}
        onVoiceVariantChange={(variant) => {
          setVoiceVariant(variant);
          saveVoiceVariant(variant);
        }}
        onAutoDetectLanguageChange={(enabled) => {
          setAutoDetectLanguage(enabled);
          try { localStorage.setItem('eldershield_auto_detect_language', String(enabled)); } catch { /* Keep the current-session choice. */ }
        }}
        onReducedMotionChange={(enabled) => {
          setReducedMotion(enabled);
        }}
        onLocalizedNumeralsChange={(enabled) => {
          setUseLocalizedNumerals(enabled);
          localStorage.setItem('eldershield_local_numerals', enabled.toString());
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

