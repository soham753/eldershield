import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Flag,
  Mic,
  MicOff,
  PhoneCall,
  Radio,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GuardianCharacter } from '../components/character/GuardianCharacter';
import { useVoiceraVoice } from '../features/voice/useVoiceraVoice';
import { cleanLocalizedText, STRINGS, translateIndicator } from '../i18n';
import { streamChatTurn } from '../services/api';
import type {
  GuardianExpression,
  LanguageCode,
  RiskLevel,
  ThreatIndicator,
} from '../types/api';

export interface ConversationEntry {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
  risk_level?: RiskLevel;
  category?: string;
  indicators?: ThreatIndicator[];
  recommended_actions?: string[];
  suggested_replies?: string[];
  providers_used?: string[];
}

interface ChatPageProps {
  language: LanguageCode;
  isDesktop: boolean;
  voiceAutoRead: boolean;
  speechSpeed: number;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  onRefreshHistory: () => void;
}

const STARTER_PROMPTS: Record<LanguageCode, string[]> = {
  gu: [
    'મને અજાણ્યા નંબર પરથી પોલીસ કહીને ફોન આવ્યો છે, શું કરવું?',
    'શું બેંક અધિકારીને OTP કે પાસવર્ડ આપવો સલામત છે?',
    'કુરિયર પાર્સલમાં ગેરકાયદે વસ્તુઓ હોવાનો કૉલ આવ્યો છે.',
    'ડિજિટલ અરેસ્ટ સ્કેમ શું છે અને તેનાથી કેવી રીતે બચવું?',
  ],
  hi: [
    'मुझे अनजान नंबर से पुलिस बताकर फोन आया है, क्या करूँ?',
    'क्या बैंक अधिकारी को OTP या पिन देना सुरक्षित है?',
    'कूरियर पार्सल में गैरकानूनी सामान होने का कॉल आया है।',
    'डिजिटल अरेस्ट क्या होता है और इससे कैसे सुरक्षित रहें?',
  ],
  en: [
    'I received a call from someone claiming to be police, what should I do?',
    'Is it ever safe to share an OTP or PIN with a bank manager?',
    'A courier says my parcel has illegal items and demands a customs fine.',
    'What is a Digital Arrest scam and how do I protect myself?',
  ],
  mr: [
    'मला अनोळखी नंबरवरून पोलीस म्हणून फोन आला आहे, काय करावे?',
    'बँक अधिकाऱ्याला OTP किंवा पिन देणे सुरक्षित आहे का?',
    'कुरिअर पार्सलमध्ये बेकायदेशीर वस्तू असल्याचे सांगितले जात आहे.',
    'डिजिटल अटक फसवणूक काय आहे आणि त्यापासून कसे वाचावे?',
  ],
  ta: [
    'காவல்துறை எனக்கூறி அடையாளம் தெரியாத எண்ணிலிருந்து அழைப்பு வந்தது, என்ன செய்ய வேண்டும்?',
    'வங்கி மேலாளரிடம் OTP அல்லது PIN-ஐப் பகிர்வது பாதுகாப்பானதா?',
    'கூரியர் பார்சலில் சட்டவிரோதப் பொருட்கள் உள்ளதாகக் கூறுகிறார்கள்.',
    'டிஜிட்டல் கைது மோசடி என்றால் என்ன, அதிலிருந்து தற்காத்துக் கொள்வது எப்படி?',
  ],
  bn: [
    'অচেনা নম্বর থেকে পুলিশ পরিচয় দিয়ে ফোন এসেছে, কী করব?',
    'ব্যাংক কর্মকর্তাকে OTP বা পিন দেওয়া কি নিরাপদ?',
    'কুরিয়ার পার্সেলটিতে অবৈধ জিনিস আছে বলে দাবি করা হচ্ছে।',
    'ডিজিটাল অ্যারেস্ট প্রতারণা কী এবং কীভাবে বাঁচব?',
  ],
};

export function ChatPage({
  language,
  isDesktop,
  voiceAutoRead,
  speechSpeed,
  initialPrompt,
  onConsumeInitialPrompt,
  onRefreshHistory,
}: ChatPageProps) {
  const t = STRINGS[language];
  const [entries, setEntries] = useState<ConversationEntry[]>([]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  const [chatTitle, setChatTitle] = useState<string>('New Conversation');
  const [isVoiceOutputOn, setIsVoiceOutputOn] = useState(voiceAutoRead);
  const [isAutoListenOn, setIsAutoListenOn] = useState(false);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const sendMessageRef = useRef<(text: string) => void>(() => {});
  const voiceOutputRef = useRef(isVoiceOutputOn);

  useEffect(() => {
    voiceOutputRef.current = isVoiceOutputOn;
  }, [isVoiceOutputOn]);

  const welcomeMessage: Record<LanguageCode, string> = {
    gu: 'નમસ્તે! હું કવચ છું, તમારો AI સુરક્ષા સાથી. કોઈ શંકાસ્પદ કૉલ, WhatsApp મેસેજ કે લિંક વિશે પૂછો — આપણે શાંતિથી સાથે તપાસ કરીએ.',
    hi: 'नमस्ते! मैं कवच हूँ, आपका AI सुरक्षा साथी। किसी भी संदिग्ध कॉल, WhatsApp मैसेज या लिंक के बारे में पूछें — हम आराम से साथ जांच करेंगे।',
    en: "Namaste! I'm Kavach, your AI Safety Companion. Tell me about any suspicious call, SMS, or WhatsApp message, and we can talk through it step by step.",
    mr: 'नमस्कार! मी कवच आहे, तुमचा AI सुरक्षा सोबती. कोणत्याही संशयास्पद कॉल, SMS किंवा मेसेजविषयी विचारा — आपण एकत्र सुरक्षित तपासू.',
    ta: 'வணக்கம்! நான் கவச், உங்கள் AI பாதுகாப்பு தோழன். சந்தேகத்திற்கிடமான அழைப்பு அல்லது செய்தி குறித்துக் கேளுங்கள் — நாம் இணைந்து சரிபார்ப்போம்.',
    bn: 'নমস্কার! আমি কবচ, আপনার AI সুরক্ষা সাথী। যেকোনো সন্দেহজনক কল বা বার্তা সম্পর্কে আমাকে জানান — আমরা একসাথে যাচাই করব।',
  };

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries, isThinking]);

  const {
    isSupported,
    isListening,
    isResponding,
    liveTranscript,
    audioLevel,
    silenceSecondsRemaining,
    voiceError,
    clearVoiceError,
    toggleListening,
    stopListening,
    speakText,
    stopSpeaking,
  } = useVoiceraVoice({
    language,
    autoListen: isAutoListenOn,
    voiceEnabled: isVoiceOutputOn,
    isThinking,
    speechRate: speechSpeed,
    onSendTranscript: (transcript) => {
      setInput('');
      sendMessageRef.current(transcript);
    },
  });

  useEffect(() => {
    if (isListening && liveTranscript) {
      setInput(liveTranscript);
    }
  }, [isListening, liveTranscript]);

  const handleSend = useCallback(
    async (textToSend: string) => {
      const trimmed = textToSend.trim();
      if (!trimmed || isThinking) return;

      stopSpeaking();
      const userEntry: ConversationEntry = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: trimmed,
      };
      const aiId = `a-${Date.now() + 1}`;
      const aiPlaceholder: ConversationEntry = {
        id: aiId,
        role: 'assistant',
        content: '',
        isStreaming: true,
      };

      setEntries((prev) => [...prev, userEntry, aiPlaceholder]);
      setInput('');
      setIsThinking(true);

      let latestText = '';
      try {
        await streamChatTurn(trimmed, language, chatId, chatTitle, {
          onChatId: (id) => setChatId(id),
          onToken: (fullText) => {
            latestText = fullText;
            setIsThinking(false);
            setEntries((prev) =>
              prev.map((e) =>
                e.id === aiId ? { ...e, content: fullText, isStreaming: true } : e
              )
            );
          },
          onMeta: (meta) => {
            setEntries((prev) =>
              prev.map((e) =>
                e.id === aiId
                  ? {
                      ...e,
                      isStreaming: false,
                      risk_level: meta.risk_level,
                      category: meta.category,
                      indicators: meta.indicators,
                      recommended_actions: meta.recommended_actions,
                      suggested_replies: meta.suggested_replies,
                      providers_used: meta.providers_used,
                    }
                  : e
              )
            );
          },
          onTitle: (newTitle) => setChatTitle(newTitle),
        });

        setEntries((prev) =>
          prev.map((e) => (e.id === aiId ? { ...e, isStreaming: false } : e))
        );
        onRefreshHistory();

        if (voiceOutputRef.current && latestText) {
          speakText(cleanLocalizedText(latestText, language), language);
        }
      } catch {
        setEntries((prev) =>
          prev.map((e) =>
            e.id === aiId
              ? {
                  ...e,
                  content:
                    'I am having trouble connecting right now. Please try again or call 1930 for urgent help.',
                  isStreaming: false,
                }
              : e
          )
        );
      } finally {
        setIsThinking(false);
      }
    },
    [chatId, chatTitle, language, onRefreshHistory, speakText, stopSpeaking, isThinking]
  );

  useEffect(() => {
    sendMessageRef.current = handleSend;
  }, [handleSend]);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      handleSend(initialPrompt.trim());
      onConsumeInitialPrompt?.();
    }
  }, [initialPrompt, handleSend, onConsumeInitialPrompt]);

  const handleMicToggle = () => {
    if (isListening) {
      stopListening(true);
    } else {
      clearVoiceError();
      toggleListening();
    }
  };

  const lastAssistant = [...entries].reverse().find((e) => e.role === 'assistant');
  const guardianState: GuardianExpression = isListening
    ? 'listening'
    : isThinking
      ? 'processing'
      : isResponding
        ? 'speaking'
        : lastAssistant?.risk_level === 'HIGH'
          ? 'danger'
          : lastAssistant?.risk_level === 'MEDIUM'
            ? 'warn'
            : lastAssistant
              ? 'success'
              : 'idle';

  const latestSuggestions =
    lastAssistant?.suggested_replies && lastAssistant.suggested_replies.length > 0
      ? lastAssistant.suggested_replies
      : entries.length === 0
        ? STARTER_PROMPTS[language]
        : [];

  return (
    <div className={isDesktop ? 'grid grid-cols-12 gap-6 items-start' : 'flex flex-col gap-4'}>
      {/* Left Guardian Companion Column */}
      <div className={isDesktop ? 'col-span-4 sticky top-6' : ''}>
        <div className="card flex flex-col items-center text-center gap-3">
          {chatTitle !== 'New Conversation' && (
            <span className="tag t-low">
              {chatTitle}
            </span>
          )}

          <GuardianCharacter
            state={guardianState}
            size={isDesktop ? 170 : 120}
            audioLevel={isListening ? audioLevel : 0}
          />

          <p className="text-sm font-medium text-mut leading-relaxed">
            {welcomeMessage[language]}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 w-full pt-1">
            <button
              type="button"
              onClick={handleMicToggle}
              className={`mic ${isListening ? 'bg-bad animate-pulse' : ''}`}
              style={{ padding: '0.6rem 1.1rem', fontSize: '0.9rem' }}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              <span>{isListening ? t.finishAndCheckBtn : t.micButtonText}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !isVoiceOutputOn;
                setIsVoiceOutputOn(next);
                if (!next) stopSpeaking();
              }}
              className={`btn b-line ${isVoiceOutputOn ? 'bg-blueS text-blue font-bold' : ''}`}
              style={{ width: 'auto', margin: 0, padding: '0.55rem 0.9rem', fontSize: '0.85rem' }}
            >
              {isVoiceOutputOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              <span>{isVoiceOutputOn ? 'Voice On' : 'Muted'}</span>
            </button>

            {isSupported && (
              <button
                type="button"
                onClick={() => setIsAutoListenOn((v) => !v)}
                className={`btn b-line ${isAutoListenOn ? 'bg-okS text-[#066C4A] font-bold' : ''}`}
                style={{ width: 'auto', margin: 0, padding: '0.55rem 0.9rem', fontSize: '0.85rem' }}
              >
                <Radio className="h-3.5 w-3.5" />
                <span>Auto-Listen</span>
              </button>
            )}

            {entries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  stopListening(false);
                  setEntries([]);
                  setChatId(null);
                  setChatTitle('New Conversation');
                }}
                className="btn b-line"
                style={{ width: 'auto', margin: 0, padding: '0.55rem 0.9rem', fontSize: '0.85rem' }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>New Chat</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Right Conversational Thread Column */}
      <div className={isDesktop ? 'col-span-8 flex flex-col gap-4' : 'flex flex-col gap-3'}>
        <div className="card flex flex-col gap-4 min-h-[420px] max-h-[64vh] overflow-y-auto">
          {/* Welcome initial bubble */}
          <div className="flex justify-start">
            <div className="bg-[#F6F8FB] border border-line max-w-[88%] rounded-2xl p-4">
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <span className="text-xs font-bold text-blue inline-flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Kavach</span>
                </span>
                <button
                  type="button"
                  onClick={() => speakText(welcomeMessage[language], language)}
                  className="text-xs font-bold text-blue hover:underline"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-sm font-medium text-ink leading-relaxed">
                {welcomeMessage[language]}
              </p>
            </div>
          </div>

          {entries.map((entry) => {
            if (entry.role === 'user') {
              return (
                <div key={entry.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl bg-blue px-4 py-3 text-sm font-semibold text-white shadow-sm leading-relaxed">
                    {entry.content}
                  </div>
                </div>
              );
            }

            const isCurrentStreaming = entry.isStreaming;
            const hasRisk = Boolean(entry.risk_level);
            const level =
              entry.risk_level === 'HIGH'
                ? 'high'
                : entry.risk_level === 'MEDIUM'
                  ? 'medium'
                  : 'low';

            return (
              <div key={entry.id} className="flex justify-start">
                <div className="max-w-[90%] rounded-2xl bg-white border border-line p-4 shadow-sm flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-blue">Kavach</span>
                      {hasRisk && (
                        <span className={`tag t-${level}`}>
                          {entry.risk_level}
                        </span>
                      )}
                    </div>
                    {entry.content && !isCurrentStreaming && (
                      <button
                        type="button"
                        onClick={() => speakText(cleanLocalizedText(entry.content, language), language)}
                        className="text-xs font-bold text-blue hover:underline"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <p className="text-sm font-medium text-ink leading-relaxed whitespace-pre-wrap">
                    {entry.content || (isCurrentStreaming ? t.checkingThinking : '')}
                  </p>

                  {entry.indicators && entry.indicators.length > 0 && (
                    <div className="rounded-xl bg-mist p-2.5 text-xs">
                      <b className="block mb-1 text-ink">{t.whyIThinkSo}:</b>
                      <ul className="list-disc pl-4 space-y-0.5 text-mut">
                        {entry.indicators.map((ind, i) => (
                          <li key={i}>{translateIndicator(ind.name, language)}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {entry.recommended_actions && entry.recommended_actions.length > 0 && (
                    <div className="rounded-xl bg-okS p-2.5 text-xs text-[#066C4A]">
                      <b className="block mb-1">{t.whatToDo}:</b>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {entry.recommended_actions.map((act, i) => (
                          <li key={i}>{act}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isThinking && (
            <div className="flex justify-start">
              <div className="bg-[#F6F8FB] border border-line rounded-2xl px-4 py-3 text-xs font-semibold text-mut animate-pulse">
                {t.checkingThinking}
              </div>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Suggestion Chips */}
        {latestSuggestions.length > 0 && !isThinking && (
          <div className="flex flex-wrap gap-1.5">
            {latestSuggestions.map((suggestion, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleSend(suggestion)}
                className="chip text-xs"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}

        {/* Text Input Row */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="card flex items-center gap-2 p-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.whatHappenedPlaceholder}
            disabled={isThinking}
            className="flex-1 rounded-xl bg-transparent px-3 py-2 text-sm focus:outline-none"
          />

          <button
            type="submit"
            disabled={!input.trim() || isThinking}
            className="b-blue btn"
            style={{ width: 'auto', padding: '0.6rem 1.1rem', margin: 0 }}
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
