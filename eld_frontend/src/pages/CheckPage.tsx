import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FileText,
  Mic,
  MicOff,
  Phone,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GuardianCharacter } from '../components/character/GuardianCharacter';
import { MarkdownView } from '../components/common/MarkdownView';
import { useVoiceraVoice } from '../features/voice/useVoiceraVoice';
import { cleanLocalizedText, STRINGS, translateIndicator } from '../i18n';
import {
  createNote,
  deleteNote,
  fetchNotes,
  streamChatTurn,
  type ElderNote,
} from '../services/api';
import type {
  GuardianExpression,
  LanguageCode,
  RiskLevel,
  ScamAnalysisResult,
  ThreatIndicator,
  TrustedContact,
} from '../types/api';

export interface ConversationEntry {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
  preparingSpeech?: boolean;
  preparingTranscription?: boolean;
  risk_level?: RiskLevel;
  category?: string;
  indicators?: ThreatIndicator[];
  recommended_actions?: string[];
  suggested_replies?: string[];
  providers_used?: string[];
}

export interface CheckPageProps {
  language: LanguageCode;
  elderName?: string;
  primaryContact?: TrustedContact | null;
  analysisResult?: ScamAnalysisResult | null;
  isSpeaking?: boolean;
  alertSent?: boolean;
  voiceAutoRead?: boolean;
  speechSpeed?: number;
  autoDetectLanguage?: boolean;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  onAnalyzeText?: (text: string) => Promise<void>;
  onStartVoice?: () => void;
  onOpenScreenshotCheck?: () => void;
  onPlaySpeech?: (text: string) => void;
  onStopSpeech?: () => void;
  onAlertFamily?: () => void;
  onResetCheck?: () => void;
  onOpenEmergencyModal?: () => void;
  onNavigateToChat?: () => void;
}

const TRANSCRIPT_I18N: Record<
  LanguageCode,
  {
    title: string;
    subtitle: string;
    empty: string;
    emptySub: string;
    listening: string;
    speaking: string;
    thinking: string;
    speakPrompt: string;
    tapToSpeak: string;
    tapToStop: string;
    liveUserPrefix: string;
  }
> = {
  en: {
    title: 'Live Transcript',
    subtitle: 'Realtime speech & assistant responses',
    empty: 'No conversation yet',
    emptySub: 'Tap the microphone or type on the left. Your live speech and Kavach’s responses will appear here.',
    listening: 'Listening to you... Speak in your language',
    speaking: 'Kavach is speaking...',
    thinking: 'Kavach is thinking...',
    speakPrompt: 'Tap microphone to speak or type a message below',
    tapToSpeak: 'Tap to Speak',
    tapToStop: 'Tap to Stop',
    liveUserPrefix: 'You (speaking live):',
  },
  gu: {
    title: 'લાઈવ ટ્રાન્સક્રિપ્ટ',
    subtitle: 'રીઅલ-ટાઇમ વાતચીત અને જવાબો',
    empty: 'હજુ સુધી કોઈ વાતચીત નથી',
    emptySub: 'ડાબી બાજુ માઇક્રોફોન પર ટેપ કરો અથવા ટાઈપ કરો. તમારી બોલેલી વાતચીત અને કવચના જવાબો અહીં લખાશે.',
    listening: 'હું સાંભળી રહ્યો છું... તમારી ભાષામાં બોલો',
    speaking: 'કવચ બોલી રહ્યું છે...',
    thinking: 'કવચ વિચારી રહ્યું છે...',
    speakPrompt: 'કવચ સાથે વાત કરવા માઇક્રોફોન પર ટેપ કરો અથવા નીચે લખો',
    tapToSpeak: 'બોલવા માટે ટેપ કરો',
    tapToStop: 'બોલવાનું બંધ કરો',
    liveUserPrefix: 'તમે (લાઈવ બોલી રહ્યા છો):',
  },
  hi: {
    title: 'लाइव बातचीत ट्रांसक्रिप्ट',
    subtitle: 'रियल-टाइम बातचीत और जवाब',
    empty: 'अभी तक कोई बातचीत नहीं हुई',
    emptySub: 'बाईं ओर माइक पर टैप करें या टाइप करें। आपकी आवाज़ और कवच के उत्तर यहाँ दिखेंगे।',
    listening: 'मैं सुन रहा हूँ... अपनी भाषा में बोलें',
    speaking: 'कवच बोल रहा है...',
    thinking: 'कवच सोच रहा है...',
    speakPrompt: 'कवच से बात करने के लिए माइक दबाएँ या नीचे लिखें',
    tapToSpeak: 'बोलने के लिए टैप करें',
    tapToStop: 'बोलना समाप्त करें',
    liveUserPrefix: 'आप (लाइव बोल रहे हैं):',
  },
  mr: {
    title: 'थेट संभाषण ट्रान्सक्रिप्ट',
    subtitle: 'रिअल-टाइम संभाषण आणि उत्तरे',
    empty: 'अद्याप कोणतेही संभाषण नाही',
    emptySub: 'डावीकडे माइकवर टॅप करा किंवा टाइप करा. तुमचे बोलणे आणि कवचचे उत्तर येथे दिसेल.',
    listening: 'मी ऐकत आहे... तुमच्या भाषेत बोला',
    speaking: 'कवच बोलत आहे...',
    thinking: 'कवच विचार करत आहे...',
    speakPrompt: 'कवचशी बोलण्यासाठी माइक दाबा किंवा खाली टाइप करा',
    tapToSpeak: 'बोलण्यासाठी टॅप करा',
    tapToStop: 'बोलणे थांबवा',
    liveUserPrefix: 'तुम्ही (लाइव्ह बोलत आहात):',
  },
  ta: {
    title: 'நேரலை டிரான்ஸ்கிரிப்ட்',
    subtitle: 'நிகழ்நேர பேச்சு மற்றும் பதில்கள்',
    empty: 'இன்னும் உரையாடல் இல்லை',
    emptySub: 'இடதுபுறத்தில் மைக்கை தட்டவும் அல்லது தட்டச்சு செய்யவும். உங்கள் பேச்சும் கவசத்தின் பதில்களும் இங்கே தோன்றும்.',
    listening: 'நான் கேட்கிறேன்... உங்கள் மொழியில் பேசுங்கள்',
    speaking: 'கவசம் பேசுகிறது...',
    thinking: 'கவசம் சிந்திக்கிறது...',
    speakPrompt: 'கவசத்துடன் பேச மைக்கை அழுத்தவும் அல்லது தட்டச்சு செய்யவும்',
    tapToSpeak: 'பேச தட்டவும்',
    tapToStop: 'பேசுவதை நிறுத்தவும்',
    liveUserPrefix: 'நீங்கள் (பேசுகிறீர்கள்):',
  },
  bn: {
    title: 'লাইভ ট্রান্সক্রিপ্ট',
    subtitle: 'রিয়েল-টাইম কথা ও কবচের উত্তর',
    empty: 'এখনও কোনো কথোপকথন নেই',
    emptySub: 'বাম দিকে মাইকে চাপ দিন বা টাইপ করুন। আপনার কথা ও কবচের উত্তর এখানে সরাসরি আসবে।',
    listening: 'আমি শুনছি... আপনার ভাষায় বলুন',
    speaking: 'কবচ বলছে...',
    thinking: 'কবচ ভাবছে...',
    speakPrompt: 'কবচের সাথে কথা বলতে মাইকে ট্যাপ করুন বা নিচে লিখুন',
    tapToSpeak: 'কথা বলতে ট্যাপ করুন',
    tapToStop: 'কথা শেষ করুন',
    liveUserPrefix: 'আপনি (লাইভ বলছেন):',
  },
};

export interface CategorizedPrompt {
  id: string;
  category: 'care' | 'security' | 'health' | 'companion';
  icon: string;
  text: string;
}

export type PromptCategoryKey = 'all' | 'care' | 'security' | 'health' | 'companion';

const CATEGORIZED_STARTER_PROMPTS: Record<LanguageCode, CategorizedPrompt[]> = {
  en: [
    {
      id: 'en-c1',
      category: 'care',
      icon: '💊',
      text: 'I took my morning medicine, please log it',
    },
    {
      id: 'en-s1',
      category: 'security',
      icon: '🛡️',
      text: 'A caller asked for my bank OTP or PIN',
    },
    {
      id: 'en-h1',
      category: 'health',
      icon: '🩺',
      text: 'When is my next doctor appointment?',
    },
    {
      id: 'en-s2',
      category: 'security',
      icon: '🚨',
      text: 'A caller says he is from police and I am under digital arrest',
    },
    {
      id: 'en-m1',
      category: 'companion',
      icon: '📩',
      text: 'Explain what this bank SMS or bill means in simple words',
    },
    {
      id: 'en-c2',
      category: 'care',
      icon: '☀️',
      text: 'Namaste Kavach! What is my wellness routine for today?',
    },
    {
      id: 'en-n1',
      category: 'care',
      icon: '📝',
      text: 'Remember note: Doctor told me to take BP tablet after breakfast',
    },
  ],
  gu: [
    {
      id: 'gu-c1',
      category: 'care',
      icon: '💊',
      text: 'મેં મારી સવારની દવા લઈ લીધી છે, નોંધી લો',
    },
    {
      id: 'gu-s1',
      category: 'security',
      icon: '🛡️',
      text: 'કોલરે મારા બેંક એકાઉન્ટનો OTP કે પિન માંગ્યો',
    },
    {
      id: 'gu-h1',
      category: 'health',
      icon: '🩺',
      text: 'મારી આગામી ડૉક્ટર મુલાકાત ક્યારે છે?',
    },
    {
      id: 'gu-s2',
      category: 'security',
      icon: '🚨',
      text: 'કોલર કહે છે કે તે સીબીઆઈમાંથી છે અને ડિજિટલ અરેસ્ટ છે',
    },
    {
      id: 'gu-m1',
      category: 'companion',
      icon: '📩',
      text: 'આ બેંક SMS કે લાઈટ બિલનો સરળ અર્થ શું થાય છે?',
    },
    {
      id: 'gu-c2',
      category: 'care',
      icon: '☀️',
      text: 'નમસ્તે કવચ! મારી આજની દિનચર્યા શું છે?',
    },
    {
      id: 'gu-n1',
      category: 'care',
      icon: '📝',
      text: 'નોંધ રાખો: ડૉક્ટરે નાસ્તા પછી બીપીની દવા લેવાનું કહ્યું છે',
    },
  ],
  hi: [
    {
      id: 'hi-c1',
      category: 'care',
      icon: '💊',
      text: 'मैंने सुबह की दवाई ले ली है, नोट कर लें',
    },
    {
      id: 'hi-s1',
      category: 'security',
      icon: '🛡️',
      text: 'कॉलर ने मेरे बैंक खाते का OTP या पिन मांगा',
    },
    {
      id: 'hi-h1',
      category: 'health',
      icon: '🩺',
      text: 'मेरी अगली डॉक्टर विज़िट कब है?',
    },
    {
      id: 'hi-s2',
      category: 'security',
      icon: '🚨',
      text: 'कॉलर कह रहा है कि वह पुलिस से है और डिजिटल अरेस्ट है',
    },
    {
      id: 'hi-m1',
      category: 'companion',
      icon: '📩',
      text: 'इस बैंक SMS या बिजली बिल का सरल अर्थ क्या है?',
    },
    {
      id: 'hi-c2',
      category: 'care',
      icon: '☀️',
      text: 'नमस्ते कवच! मेरी आज की दिनचर्या क्या है?',
    },
    {
      id: 'hi-n1',
      category: 'care',
      icon: '📝',
      text: 'नोट लिखो: डॉक्टर ने नाश्ते के बाद बीपी की गोली लेने को कहा है',
    },
  ],
  mr: [
    {
      id: 'mr-c1',
      category: 'care',
      icon: '💊',
      text: 'मी सकाळची औषध घेतली आहे, नोंद करा',
    },
    {
      id: 'mr-s1',
      category: 'security',
      icon: '🛡️',
      text: 'कॉलरने बँक खात्याचा OTP किंवा पिन मागितला',
    },
    {
      id: 'mr-h1',
      category: 'health',
      icon: '🩺',
      text: 'माझी पुढील डॉक्टरांची भेट कधी आहे?',
    },
    {
      id: 'mr-s2',
      category: 'security',
      icon: '🚨',
      text: 'कॉलर म्हणतोय तो पोलिसांतून आहे आणि डिजिटल अटक झाली आहे',
    },
    {
      id: 'mr-m1',
      category: 'companion',
      icon: '📩',
      text: 'या बँकेच्या SMS चा किंवा बिलाचा अर्थ काय?',
    },
    {
      id: 'mr-c2',
      category: 'care',
      icon: '☀️',
      text: 'नमस्ते कवच! माझी आजची दिनचर्या काय आहे?',
    },
    {
      id: 'mr-n1',
      category: 'care',
      icon: '📝',
      text: 'नोंद ठेवा: डॉक्टरांनी नाश्त्यानंतर बीपीची गोळी घेण्यास सांगितले आहे',
    },
  ],
  ta: [
    {
      id: 'ta-c1',
      category: 'care',
      icon: '💊',
      text: 'நான் காலை மருந்து சாப்பிட்டுவிட்டேன், குறித்துக்கொள்ளுங்கள்',
    },
    {
      id: 'ta-s1',
      category: 'security',
      icon: '🛡️',
      text: 'அழைப்பாளர் எனது வங்கி OTP அல்லது PIN கேட்டார்',
    },
    {
      id: 'ta-h1',
      category: 'health',
      icon: '🩺',
      text: 'எனது அடுத்த மருத்துவ சந்திப்பு எப்போது?',
    },
    {
      id: 'ta-s2',
      category: 'security',
      icon: '🚨',
      text: 'காவல்துறையில் இருந்து பேசுகிறேன் என்று கூறி டிஜிட்டல் கைது என்கிறார்கள்',
    },
    {
      id: 'ta-m1',
      category: 'companion',
      icon: '📩',
      text: 'இந்த வங்கி SMS அல்லது கட்டணச் செய்தியின் அர்த்தம் என்ன?',
    },
    {
      id: 'ta-c2',
      category: 'care',
      icon: '☀️',
      text: 'வணக்கம் கவச்! இன்று எனது ஆரோக்கிய அட்டவணை என்ன?',
    },
    {
      id: 'ta-n1',
      category: 'care',
      icon: '📝',
      text: 'குறிப்பு வையுங்கள்: காலை உணவுக்குப் பின் பிபி மாத்திரை சாப்பிடவும்',
    },
  ],
  bn: [
    {
      id: 'bn-c1',
      category: 'care',
      icon: '💊',
      text: 'আমি সকালের ওষুধ খেয়েছি, লিখে রাখুন',
    },
    {
      id: 'bn-s1',
      category: 'security',
      icon: '🛡️',
      text: 'কলার আমার ব্যাংক ওটিপি বা পিন চেয়েছে',
    },
    {
      id: 'bn-h1',
      category: 'health',
      icon: '🩺',
      text: 'আমার পরবর্তী ডাক্তার অ্যাপয়েন্টমেন্ট কবে?',
    },
    {
      id: 'bn-s2',
      category: 'security',
      icon: '🚨',
      text: 'পুলিশ সেজে ফোন করে ডিজিটাল অ্যারেস্টের ভয় দেখাচ্ছে',
    },
    {
      id: 'bn-m1',
      category: 'companion',
      icon: '📩',
      text: 'এই ব্যাংক এসএমএস বা বিদ্যুৎ বিলের বার্তার অর্থ কী?',
    },
    {
      id: 'bn-c2',
      category: 'care',
      icon: '☀️',
      text: 'নমস্কার কবচ! আজকের আমার রুটিন কী?',
    },
    {
      id: 'bn-n1',
      category: 'care',
      icon: '📝',
      text: 'নোট রাখুন: ডাক্তার প্রাতঃরাশের পর প্রেসারের ওষুধ খেতে বলেছেন',
    },
  ],
};

function KavachAvatar({
  state = 'idle',
  size = 38,
}: {
  state?: GuardianExpression;
  size?: number;
}) {
  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: `${Math.round(size * 0.3)}px`,
        background: '#FFF3E4',
        border: '1.5px solid #FFE2C2',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        flexShrink: 0,
        boxShadow: '0 2px 6px rgba(255, 176, 32, 0.15)',
      }}
    >
      <div style={{ transform: 'scale(0.85)', transformOrigin: 'center center' }}>
        <GuardianCharacter state={state} size={size} />
      </div>
    </div>
  );
}

export function CheckPage({
  language,
  elderName = '',
  voiceAutoRead = true,
  speechSpeed = 0.85,
  autoDetectLanguage = true,
  initialPrompt,
  onConsumeInitialPrompt,
}: CheckPageProps) {
  const t = STRINGS[language];
  const tr = TRANSCRIPT_I18N[language] || TRANSCRIPT_I18N.en;
  const [entries, setEntries] = useState<ConversationEntry[]>([]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  const [isVoiceOutputOn, setIsVoiceOutputOn] = useState(voiceAutoRead);
  const [notes, setNotes] = useState<ElderNote[]>([]);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [newNoteCategory, setNewNoteCategory] = useState<'medicine' | 'doctor' | 'reminder' | 'family' | 'general'>('reminder');
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [noteError, setNoteError] = useState('');

  const loadNotes = useCallback(async () => {
    try {
      const data = await fetchNotes(50);
      setNotes(data);
      setNoteError('');
    } catch {
      setNoteError('Could not load notes. Check the backend connection and try again.');
    }
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const chatFeedRef = useRef<HTMLDivElement | null>(null);
  const sendMessageRef = useRef<(text: string, pendingId?: string, detectedLanguage?: LanguageCode) => void>(() => {});
  const pendingVoiceIdRef = useRef<string | null>(null);
  const voiceOutputRef = useRef(isVoiceOutputOn);
  useEffect(() => { voiceOutputRef.current = isVoiceOutputOn; }, [isVoiceOutputOn]);

  // Scroll ONLY the inner chat feed, never scrolling the browser window
  useEffect(() => {
    if (chatFeedRef.current) {
      chatFeedRef.current.scrollTop = chatFeedRef.current.scrollHeight;
    }
  }, [entries, isThinking]);

  const {
    isSupported,
    isListening,
    isTranscribing,
    isResponding,
    speechStatus,
    speechProvider,
    retryPlayback,
    liveTranscript,
    audioLevel,
    voiceError,
    clearVoiceError,
    toggleListening,
    stopListening,
    speakText,
    stopSpeaking,
  } = useVoiceraVoice({
    language,
    autoListen: false,
    voiceEnabled: isVoiceOutputOn,
    isThinking,
    speechRate: speechSpeed,
    autoDetectLanguage,
    onPreparingTranscript: (transcript) => {
      if (pendingVoiceIdRef.current) return;
      const id = `voice-${Date.now()}`;
      pendingVoiceIdRef.current = id;
      setEntries((prev) => [...prev, { id, role: 'user', content: transcript, preparingTranscription: true }]);
    },
    onCancelTranscript: () => {
      const pendingId = pendingVoiceIdRef.current;
      pendingVoiceIdRef.current = null;
      if (pendingId) setEntries((prev) => prev.filter((entry) => entry.id !== pendingId));
    },
    onSendTranscript: (transcript, detectedLanguage) => {
      setInput('');
      const pendingId = pendingVoiceIdRef.current || undefined;
      pendingVoiceIdRef.current = null;
      sendMessageRef.current(transcript, pendingId, detectedLanguage);
    },
  });

  const handleSend = useCallback(
    async (textToSend: string, pendingId?: string, detectedLanguage?: LanguageCode) => {
      const trimmed = textToSend.trim();
      if (!trimmed || isThinking) return;
      const replyLanguage = detectedLanguage || language;

      stopSpeaking();
      const userEntry: ConversationEntry = {
        id: pendingId || `u-${Date.now()}`,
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

      setEntries((prev) => {
        const exists = pendingId && prev.some((entry) => entry.id === pendingId);
        return exists
          ? [...prev.map((entry) => entry.id === pendingId ? userEntry : entry), aiPlaceholder]
          : [...prev, userEntry, aiPlaceholder];
      });
      setInput('');
      setIsThinking(true);

      let latestText = '';
      let speechStarted = false;
      let responseRevealed = false;
      let responseComplete = false;
      const revealResponse = () => {
        responseRevealed = true;
        setEntries((prev) => prev.map((entry) => entry.id === aiId
          ? { ...entry, content: latestText, isStreaming: false, preparingSpeech: false }
          : entry));
      };
      const prepareSpeech = () => {
        if (speechStarted || !latestText) return;
        if (!voiceOutputRef.current) { revealResponse(); return; }
        speechStarted = true;
        setEntries((prev) => prev.map((entry) => entry.id === aiId
          ? { ...entry, preparingSpeech: true }
          : entry));
        speakText(cleanLocalizedText(latestText, replyLanguage), replyLanguage, revealResponse);
      };
      const now = new Date();
      const localTimeStr =
        now.toString();
      const localTz =
        typeof Intl !== 'undefined'
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : 'Asia/Kolkata';

      try {
        await streamChatTurn(
          trimmed,
          replyLanguage,
          chatId,
          trimmed.slice(0, 30),
          {
            onChatId: (newId) => setChatId(newId),
            onToken: (fullText) => {
              latestText = fullText;
              if (!voiceOutputRef.current || responseRevealed) {
                setEntries((prev) => prev.map((e) => e.id === aiId
                  ? { ...e, content: fullText, isStreaming: !responseComplete }
                  : e));
              }
              if (chatFeedRef.current) {
                chatFeedRef.current.scrollTop = chatFeedRef.current.scrollHeight;
              }
            },
            onMeta: (meta) => {
              responseComplete = true;
              setEntries((prev) =>
                prev.map((e) =>
                  e.id === aiId
                    ? {
                        ...e,
                        risk_level: meta.risk_level,
                        category: meta.category,
                        indicators: meta.indicators,
                        recommended_actions: meta.recommended_actions,
                        suggested_replies: meta.suggested_replies,
                        providers_used: meta.providers_used,
                        isStreaming: !responseRevealed,
                      }
                    : e
                )
              );
              prepareSpeech();
            },
          },
          localTimeStr,
          localTz
        );

        loadNotes();

        if (!speechStarted) prepareSpeech();
        if (!latestText) revealResponse();
      } catch (err) {
        if (speechStarted) stopSpeaking();
        const errorMsg = err instanceof Error ? err.message : 'Server error';
        setEntries((prev) =>
          prev.map((e) =>
            e.id === aiId
              ? {
                  ...e,
                  content: `⚠️ ${errorMsg}`,
                  isStreaming: false,
                }
              : e
          )
        );
      } finally {
        setIsThinking(false);
      }
    },
    [chatId, isThinking, isVoiceOutputOn, language, speakText, stopSpeaking]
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

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) setInput(clip);
    } catch {
      // clipboard access not available
    }
  };

  const handleCreateManualNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim() || !newNoteContent.trim() || isSavingNote) return;
    setIsSavingNote(true);
    setNoteError('');
    try {
      const saved = await createNote({
        title: newNoteTitle.trim(),
        content: newNoteContent.trim(),
        category: newNoteCategory,
      });
      setNotes((prev) => [saved, ...prev.filter((n) => n.note_id !== saved.note_id)]);
      setNewNoteTitle('');
      setNewNoteContent('');
    } catch {
      setNoteError('Could not save this note. Your text is still here; please try again.');
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleDeleteNote = async (id: string) => {
    try {
      await deleteNote(id);
      setNotes((prev) => prev.filter((n) => n.note_id !== id));
      setNoteError('');
    } catch {
      setNoteError('Could not delete this note. Please try again.');
    }
  };

  const lastAssistant = [...entries].reverse().find((e) => e.role === 'assistant');
  const guardianState: GuardianExpression = isListening
    ? 'listening'
    : isResponding
      ? 'speaking'
      : isThinking || isTranscribing
        ? 'processing'
        : lastAssistant?.risk_level === 'HIGH'
          ? 'danger'
          : lastAssistant?.risk_level === 'MEDIUM'
            ? 'warn'
            : lastAssistant
              ? 'success'
              : 'idle';

  return (
    <>
      {/* Top Header */}
      <div className="top check-page-header" style={{ marginBottom: '1.1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.85rem' }}>{t.chatWithKavach}</h1>
          <p style={{ margin: '0.2rem 0 0', color: 'var(--mut)' }}>{t.chatWithKavachSub}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            type="button"
            onClick={() => setShowNotesModal(true)}
            title="Elder Notes & Reminders"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.55rem 1rem',
              borderRadius: '0.85rem',
              border: '1.5px solid var(--line)',
              background: notes.length > 0 ? '#FEF3C7' : '#FFFFFF',
              color: notes.length > 0 ? '#92400E' : 'var(--ink)',
              fontSize: '0.86rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
            }}
          >
            <FileText className="h-4 w-4 text-amber-600" />
            <span>Notes ({notes.length})</span>
          </button>

          <a className="sos" href="tel:1930" aria-label={t.emergency1930}>
            <Phone className="h-5 w-5" />
            <span>{t.emergency1930}</span>
          </a>
        </div>
      </div>

      {/* Main Two-Column Layout: Center Character on Left/Center, Live Transcript on Right */}
      <div className="realtime-voice-grid check-workspace">
        {/* Left/Center Column: Character Stage & Voice Interaction */}
        <div
          className="card check-stage"
          style={{
            display: 'flex',
            flexDirection: 'column',
            padding: '1.25rem 1.5rem',
            borderRadius: '1.4rem',
            border: '1px solid var(--line)',
            background: 'linear-gradient(180deg, #FFFFFF 0%, #FAFBFE 100%)',
            boxShadow: '0 6px 24px -8px rgba(14, 26, 43, 0.08)',
            position: 'relative',
          }}
        >
          {/* Top Bar of Stage */}
          <div
            className="check-stage-toolbar"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingBottom: '0.85rem',
              borderBottom: '1px solid var(--line)',
              width: '100%',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <span
                style={{
                  width: '9px',
                  height: '9px',
                  borderRadius: '50%',
                  background: isListening
                    ? '#EF4444'
                    : isResponding
                      ? '#3B82F6'
                      : isThinking
                        ? '#F59E0B'
                        : '#10B981',
                  boxShadow: isListening
                    ? '0 0 0 4px rgba(239, 68, 68, 0.25)'
                    : isResponding
                      ? '0 0 0 4px rgba(59, 130, 246, 0.25)'
                      : 'none',
                  display: 'inline-block',
                }}
              />
              <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--ink)' }}>
                {isTranscribing
                  ? 'Transcribing…'
                  : isListening
                  ? tr.listening
                  : isResponding
                    ? tr.speaking
                    : isThinking
                      ? tr.thinking
                      : 'Ready to help'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={() => {
                  const next = !isVoiceOutputOn;
                  voiceOutputRef.current = next;
                  setIsVoiceOutputOn(next);
                  if (!next) stopSpeaking();
                }}
                title={isVoiceOutputOn ? 'Voice Output Enabled' : 'Voice Muted'}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.75rem',
                  border: '1px solid var(--line)',
                  background: isVoiceOutputOn ? 'var(--blueS)' : '#FFFFFF',
                  color: isVoiceOutputOn ? 'var(--blue)' : 'var(--mut)',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {isVoiceOutputOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                <span>{isVoiceOutputOn ? 'Voice On' : 'Muted'}</span>
              </button>

              {entries.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    stopListening(false);
                    setEntries([]);
                    setChatId(null);
                  }}
                  title="Start New Chat"
                  disabled={isThinking || isTranscribing}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.4rem 0.75rem',
                    borderRadius: '0.75rem',
                    border: '1px solid var(--line)',
                    background: '#FFFFFF',
                    color: 'var(--mut)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Central Hero Character Stage */}
          <div
            className="check-stage-content"
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1.75rem 1rem 1rem',
            }}
          >
            {/* Animated Halo around Guardian Character */}
            <div
              className="check-avatar-halo"
              style={{
                position: 'relative',
                width: '210px',
                height: '210px',
                borderRadius: '50%',
                background: isListening
                  ? 'radial-gradient(circle, #FEF2F2 0%, #FEE2E2 100%)'
                  : isResponding
                    ? 'radial-gradient(circle, #EFF6FF 0%, #DBEAFE 100%)'
                    : 'radial-gradient(circle, #FFFDF8 0%, #FFF3E4 100%)',
                border: `3px solid ${
                  isListening
                    ? '#F87171'
                    : isResponding
                      ? '#60A5FA'
                      : '#FDBA74'
                }`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: isListening
                  ? '0 0 0 12px rgba(239, 68, 68, 0.15), 0 16px 36px -4px rgba(239, 68, 68, 0.25)'
                  : isResponding
                    ? '0 0 0 12px rgba(59, 130, 246, 0.15), 0 16px 36px -4px rgba(59, 130, 246, 0.25)'
                    : '0 0 0 8px rgba(251, 146, 60, 0.08), 0 12px 30px -4px rgba(251, 146, 60, 0.15)',
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              }}
            >
              <GuardianCharacter
                state={guardianState}
                size={160}
                audioLevel={audioLevel}
              />
            </div>

            {/* Stage Heading & Reassuring Subtitle */}
            <div style={{ textAlign: 'center', maxWidth: '420px' }}>
              <h3
                style={{
                  margin: '1.25rem 0 0.35rem',
                  fontSize: '1.2rem',
                  fontWeight: 700,
                  color: isListening ? '#DC2626' : 'var(--ink)',
                  transition: 'color 0.2s ease',
                }}
              >
                {isTranscribing
                  ? 'Transcribing…'
                  : isListening
                  ? tr.listening
                  : isResponding
                    ? tr.speaking
                    : isThinking
                      ? tr.thinking
                      : tr.speakPrompt}
              </h3>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--mut)' }}>
                {isListening
                  ? 'Speak naturally. Recording stops after a pause, or tap the microphone to finish.'
                  : 'Talk through a suspicious call or message, or ask Kavach for help.'}
              </p>
            </div>

            {/* Prominent Voice Action Button */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.45rem',
                marginTop: '1.35rem',
              }}
            >
              <button
                type="button"
                onClick={handleMicToggle}
                disabled={!isSupported || isThinking || isTranscribing}
                aria-label={isListening ? tr.tapToStop : tr.tapToSpeak}
                aria-pressed={isListening}
                className="check-mic-action"
                title={isListening ? 'Stop listening' : 'Start speaking'}
                style={{
                  width: '76px',
                  height: '76px',
                  borderRadius: '50%',
                  background: isListening
                    ? 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)'
                    : 'linear-gradient(135deg, #2B5BFF 0%, #173FB5 100%)',
                  color: '#FFFFFF',
                  display: 'grid',
                  placeItems: 'center',
                  border: '4px solid #FFFFFF',
                  boxShadow: isListening
                    ? '0 0 0 6px rgba(239, 68, 68, 0.3), 0 10px 28px rgba(239, 68, 68, 0.45)'
                    : '0 0 0 6px rgba(43, 91, 255, 0.2), 0 10px 28px rgba(43, 91, 255, 0.35)',
                  cursor: 'pointer',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  transform: isListening ? 'scale(1.08)' : 'scale(1)',
                }}
              >
                {isListening ? <MicOff className="h-8 w-8" /> : <Mic className="h-8 w-8" />}
              </button>
              <span
                style={{
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  color: isListening ? '#DC2626' : 'var(--ink)',
                  letterSpacing: '0.01em',
                }}
              >
                {isListening ? tr.tapToStop : tr.tapToSpeak}
              </span>
              {(!isSupported || voiceError) && (
                <p className="check-voice-error" role="status">
                  {!isSupported ? 'Voice input is not available in this browser. Please type below.' : voiceError === 'network' ? 'Speech transcription is unavailable. Try again, turn off automatic language detection in Settings, or type below.' : voiceError === 'no_speech' ? 'No speech was detected. Please try again or type below.' : 'Microphone unavailable. Check its permission or type below.'}
                </p>
              )}
              {speechStatus !== 'idle' && (
                <p className="check-voice-error" role="status">
                  {speechStatus === 'preparing' && 'Preparing spoken response…'}
                  {speechStatus === 'playing' && `Speaking${speechProvider === 'deepgram' ? ' with Deepgram' : ''}…`}
                  {speechStatus === 'browser' && 'Using your browser voice.'}
                  {speechStatus === 'unavailable' && <>Voice playback is unavailable. You can read the response below. <button type="button" className="btn b-line" onClick={retryPlayback}>Retry voice</button></>}
                  {speechStatus === 'blocked' && <>Playback could not start automatically. <button type="button" className="btn b-line" onClick={retryPlayback}>Play response</button></>}
                </p>
              )}
            </div>
          </div>

          {/* Clean Bottom Text Input Capsule */}
          <form
            className="check-composer"
            onSubmit={(e) => {
              e.preventDefault();
              if (!isListening && !isTranscribing) handleSend(input);
            }}
            style={{
              marginTop: 'auto',
              paddingTop: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              width: '100%',
            }}
          >
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                background: '#FAFBFD',
                border: '1.5px solid var(--line)',
                borderRadius: '1.25rem',
                padding: '0.45rem 0.85rem',
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
              }}
            >
              <input
                type="text"
                aria-label={t.typeOrTapMic}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={isListening ? (liveTranscript || t.imListening) : t.typeOrTapMic}
                disabled={isThinking || isListening || isTranscribing}
                style={{
                  flex: 1,
                  border: 0,
                  outline: 'none',
                  background: 'transparent',
                  fontSize: '0.92rem',
                  color: 'var(--ink)',
                  fontFamily: 'inherit',
                }}
              />
              {!input && (
                <button
                  type="button"
                  onClick={handlePaste}
                  disabled={isThinking || isListening || isTranscribing}
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: 'var(--mut)',
                    padding: '0.2rem 0.55rem',
                    borderRadius: '0.4rem',
                    cursor: 'pointer',
                    border: 0,
                    background: 'transparent',
                  }}
                >
                  Paste
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={!input.trim() || isThinking || isListening || isTranscribing}
              title="Send message"
              aria-label="Send message"
              style={{
                width: '2.6rem',
                height: '2.6rem',
                borderRadius: '50%',
                background: 'var(--blue)',
                color: '#FFFFFF',
                display: 'grid',
                placeItems: 'center',
                border: 0,
                flexShrink: 0,
                cursor: input.trim() && !isThinking ? 'pointer' : 'not-allowed',
                opacity: input.trim() && !isThinking ? 1 : 0.45,
                boxShadow: '0 4px 12px rgba(43, 91, 255, 0.25)',
              }}
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* Right Column: Live Transcript & Activity Panel */}
        <div
          className="card check-transcript"
          style={{
            display: 'flex',
            flexDirection: 'column',
            padding: 0,
            borderRadius: '1.4rem',
            border: '1px solid var(--line)',
            background: '#FFFFFF',
            overflow: 'hidden',
            boxShadow: '0 6px 24px -8px rgba(14, 26, 43, 0.08)',
            minHeight: '560px',
          }}
        >
          {/* Transcript Panel Header */}
          <div
            className="check-transcript-header"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.9rem 1.25rem',
              borderBottom: '1px solid var(--line)',
              background: 'linear-gradient(180deg, #FFFFFF 0%, #FAFBFD 100%)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <FileText className="h-4 w-4" style={{ color: 'var(--blue)' }} />
              <div>
                <b style={{ fontSize: '0.96rem', color: 'var(--ink)', display: 'block' }}>
                  {tr.title}
                </b>
                <span style={{ fontSize: '0.74rem', color: 'var(--mut)' }}>
                  {tr.subtitle}
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.2rem 0.55rem',
                  borderRadius: '1rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  background: isListening ? '#FEF2F2' : '#ECFDF5',
                  color: isListening ? '#DC2626' : '#059669',
                  border: `1px solid ${isListening ? '#FECACA' : '#A7F3D0'}`,
                }}
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: isListening ? '#DC2626' : '#059669',
                    display: 'inline-block',
                  }}
                />
                {isListening ? 'Listening' : 'Conversation'}
              </span>
              {entries.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    stopListening(false);
                    setEntries([]);
                    setChatId(null);
                  }}
                  title="Clear transcript"
                  disabled={isThinking || isTranscribing}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    padding: '0.25rem 0.55rem',
                    borderRadius: '0.5rem',
                    border: '1px solid var(--line)',
                    background: '#FFFFFF',
                    color: 'var(--mut)',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Transcript Feed */}
          <div
            ref={chatFeedRef}
            className="check-transcript-feed"
            aria-live="polite"
            style={{
              flex: 1,
              overflowY: 'auto',
              maxHeight: 'calc(100vh - 300px)',
              padding: '1.1rem 1.15rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.9rem',
              background: 'linear-gradient(180deg, #FFFFFF 0%, #FAFBFE 100%)',
            }}
          >
            {entries.length === 0 && !isListening && !isTranscribing && !isThinking ? (
              <div
                className="check-empty"
                style={{
                  margin: 'auto',
                  textAlign: 'center',
                  padding: '2rem 1rem',
                  color: 'var(--mut)',
                  maxWidth: '320px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.65rem',
                }}
              >
                <KavachAvatar state="hello" size={48} />
                <b style={{ color: 'var(--ink)', fontSize: '0.95rem' }}>{tr.empty}</b>
                <p style={{ margin: 0, fontSize: '0.82rem', lineHeight: 1.45 }}>
                  {tr.emptySub}
                </p>
              </div>
            ) : (
              <>
                {/* Render Conversation Entries */}
                {entries.map((entry) => {
                  if (entry.role === 'user') {
                    return (
                      <div key={entry.id} style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <div
                          style={{
                            maxWidth: '88%',
                            borderRadius: '1.1rem',
                            borderBottomRightRadius: '0.25rem',
                            background: 'var(--blue)',
                            color: '#FFFFFF',
                            padding: '0.75rem 1rem',
                            fontSize: '0.9rem',
                            fontWeight: 500,
                            lineHeight: 1.45,
                            boxShadow: '0 3px 10px -2px rgba(43, 91, 255, 0.35)',
                          }}
                        >
                          <MarkdownView content={entry.content} style={{ color: '#FFFFFF' }} />
                          {entry.preparingTranscription && <span style={{ display: 'block', marginTop: '0.3rem', opacity: 0.8, fontSize: '0.75rem' }}>Finishing transcription…</span>}
                        </div>
                      </div>
                    );
                  }

                  const isCurrentStreaming = entry.isStreaming;
                  const hasRisk = Boolean(entry.risk_level) && !isCurrentStreaming;
                  const level =
                    entry.risk_level === 'HIGH'
                      ? 'high'
                      : entry.risk_level === 'MEDIUM'
                        ? 'medium'
                        : 'low';

                  return (
                    <div
                      key={entry.id}
                      style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}
                    >
                      <KavachAvatar
                        state={
                          isCurrentStreaming
                            ? 'processing'
                            : entry.risk_level === 'HIGH'
                              ? 'danger'
                              : entry.risk_level === 'MEDIUM'
                                ? 'warn'
                                : 'idle'
                        }
                        size={32}
                      />
                      <div
                        style={{
                          maxWidth: '88%',
                          borderRadius: '1.1rem',
                          borderBottomLeftRadius: '0.25rem',
                          background: '#FFFFFF',
                          border: '1px solid var(--line)',
                          padding: '0.85rem 1rem',
                          boxShadow: '0 2px 8px -2px rgba(14, 26, 43, 0.05)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.55rem',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.5rem',
                          }}
                        >
                          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink)' }}>
                            Kavach
                          </span>
                          {entry.content && !isCurrentStreaming && (
                            <button
                              type="button"
                              onClick={() => {
                                const clean = cleanLocalizedText(entry.content, language);
                                speakText(clean, language);
                              }}
                              title="Read aloud"
                              style={{
                                border: 0,
                                background: 'transparent',
                                color: 'var(--mut)',
                                cursor: 'pointer',
                                padding: '0.2rem',
                                display: 'grid',
                                placeItems: 'center',
                              }}
                            >
                              <Volume2 className="h-3.5 w-3.5 hover:text-blue-600" />
                            </button>
                          )}
                        </div>

                        {hasRisk && (
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.25rem 0.6rem',
                              borderRadius: '0.5rem',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              background:
                                level === 'high'
                                  ? 'var(--badS)'
                                  : level === 'medium'
                                    ? 'var(--warnS)'
                                    : 'var(--okS)',
                              color:
                                level === 'high'
                                  ? 'var(--bad)'
                                  : level === 'medium'
                                    ? 'var(--warn)'
                                    : 'var(--ok)',
                              border: `1px solid ${
                                level === 'high'
                                  ? 'var(--badB)'
                                  : level === 'medium'
                                    ? 'var(--warnB)'
                                    : 'var(--okB)'
                              }`,
                            }}
                          >
                            <span>
                              {level === 'high' ? '🚨' : level === 'medium' ? '⚠️' : '🛡️'}
                            </span>
                            <span>
                              {level === 'high'
                                ? 'Dangerous Scam'
                                : level === 'medium'
                                  ? 'Suspicious Caution'
                                  : 'Uncertain · verify independently'}
                            </span>
                          </div>
                        )}

                        <div
                          style={{
                            fontSize: '0.88rem',
                            lineHeight: 1.5,
                            color: 'var(--ink)',
                          }}
                        >
                          {entry.content ? (
                            <MarkdownView content={entry.content} />
                          ) : (
                            <span style={{ color: 'var(--mut)', fontStyle: 'italic' }}>
                              {entry.preparingSpeech ? 'Preparing voice…' : 'Checking...'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Live speech transcription bubble while talking */}
                {(isListening || (isTranscribing && !entries.some((entry) => entry.preparingTranscription))) && !isThinking && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <div
                      style={{
                        maxWidth: '88%',
                        borderRadius: '1.1rem',
                        borderBottomRightRadius: '0.25rem',
                        background: 'var(--blueS)',
                        border: '1.5px dashed var(--blue)',
                        color: 'var(--blue)',
                        padding: '0.75rem 1rem',
                        fontSize: '0.88rem',
                        fontWeight: 500,
                        lineHeight: 1.45,
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          display: 'block',
                          opacity: 0.8,
                          marginBottom: '0.2rem',
                        }}
                      >
                        {isTranscribing ? 'Preparing your message…' : tr.liveUserPrefix}
                      </span>
                      {liveTranscript || (isTranscribing ? 'Transcribing your speech…' : tr.listening)}
                    </div>
                  </div>
                )}

              </>
            )}
          </div>
        </div>
      </div>
      {/* Elder Notes & Memory Modal */}
      {showNotesModal && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowNotesModal(false);
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '680px',
              maxHeight: '90vh',
              backgroundColor: '#FFFFFF',
              borderRadius: '1.25rem',
              boxShadow: '0 20px 40px -8px rgba(15, 23, 42, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              border: '1px solid var(--line)',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '1.25rem 1.5rem',
                borderBottom: '1px solid var(--line)',
                background: 'linear-gradient(180deg, #FDFEFE 0%, #F8FAFC 100%)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '0.6rem',
                    background: '#FEF3C7',
                    color: '#92400E',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: '1.15rem',
                      fontWeight: 700,
                      color: 'var(--ink)',
                    }}
                  >
                    Elder Notes & Memory
                  </h3>
                  <span style={{ fontSize: '0.8rem', color: 'var(--mut)' }}>
                    Saved reminders, doctor instructions & routine notes ({notes.length})
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNotesModal(false)}
                title="Close"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--line)',
                  background: '#FFFFFF',
                  color: 'var(--mut)',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '1.25rem 1.5rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.25rem',
              }}
            >
              {/* AI Auto-Save Tip Banner */}
              {noteError && <p role="alert" style={{ color: '#b42318' }}>{noteError} <button type="button" onClick={() => void loadNotes()}>Retry loading</button></p>}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.75rem',
                  padding: '0.85rem 1rem',
                  borderRadius: '0.85rem',
                  background: '#EEF2FF',
                  border: '1px solid #C7D2FE',
                  color: '#3730A3',
                  fontSize: '0.85rem',
                  lineHeight: 1.45,
                }}
              >
                <span style={{ fontSize: '1.2rem', lineHeight: 1 }}>💡</span>
                <div>
                  <strong>AI note taking:</strong> When an AI provider is available, you can ask Kavach:
                  <em> &ldquo;Kavach, note down that doctor told me to take medicine at 9 PM&rdquo;</em>.
                  Check the assistant's response and this list to confirm it was saved.
                </div>
              </div>

              {/* Add Note Card */}
              <form
                onSubmit={handleCreateManualNote}
                style={{
                  padding: '1rem',
                  borderRadius: '0.85rem',
                  border: '1px dashed var(--line)',
                  background: '#FAFBFD',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.9rem',
                      fontWeight: 700,
                      color: 'var(--ink)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                    }}
                  >
                    <Plus className="h-4 w-4 text-blue-600" /> Add a Quick Note / Reminder
                  </span>
                  <select
                    value={newNoteCategory}
                    onChange={(e) =>
                      setNewNoteCategory(
                        e.target.value as 'medicine' | 'doctor' | 'reminder' | 'family' | 'general'
                      )
                    }
                    style={{
                      fontSize: '0.8rem',
                      padding: '0.3rem 0.6rem',
                      borderRadius: '0.5rem',
                      border: '1px solid var(--line)',
                      background: '#FFFFFF',
                      color: 'var(--ink)',
                      fontWeight: 600,
                    }}
                  >
                    <option value="reminder">⏰ Reminder</option>
                    <option value="medicine">💊 Medicine</option>
                    <option value="doctor">🩺 Doctor</option>
                    <option value="family">👨‍👩‍👧 Family</option>
                    <option value="general">📝 General</option>
                  </select>
                </div>

                <input
                  type="text"
                  placeholder="Note title (e.g., Morning Walk or BP Medicine)"
                  value={newNoteTitle}
                  onChange={(e) => setNewNoteTitle(e.target.value)}
                  style={{
                    padding: '0.55rem 0.75rem',
                    borderRadius: '0.55rem',
                    border: '1px solid var(--line)',
                    background: '#FFFFFF',
                    fontSize: '0.9rem',
                    color: 'var(--ink)',
                    outline: 'none',
                  }}
                />

                <textarea
                  placeholder="Details (e.g., Take 1 tablet with warm water after 8:30 AM breakfast)"
                  rows={2}
                  value={newNoteContent}
                  onChange={(e) => setNewNoteContent(e.target.value)}
                  style={{
                    padding: '0.55rem 0.75rem',
                    borderRadius: '0.55rem',
                    border: '1px solid var(--line)',
                    background: '#FFFFFF',
                    fontSize: '0.88rem',
                    color: 'var(--ink)',
                    outline: 'none',
                    resize: 'none',
                    fontFamily: 'inherit',
                  }}
                />

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="submit"
                    disabled={!newNoteTitle.trim() || !newNoteContent.trim() || isSavingNote}
                    style={{
                      padding: '0.5rem 1.1rem',
                      borderRadius: '0.65rem',
                      background: 'var(--blue)',
                      color: '#FFFFFF',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      border: 0,
                      cursor:
                        !newNoteTitle.trim() || !newNoteContent.trim() || isSavingNote
                          ? 'not-allowed'
                          : 'pointer',
                      opacity:
                        !newNoteTitle.trim() || !newNoteContent.trim() || isSavingNote
                          ? 0.5
                          : 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isSavingNote ? 'Saving...' : 'Save Note'}</span>
                  </button>
                </div>
              </form>

              {/* Saved Notes List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <span
                  style={{
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: 'var(--mut)',
                  }}
                >
                  Saved Notes ({notes.length})
                </span>

                {notes.length === 0 ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '2rem 1rem',
                      color: 'var(--mut)',
                      fontSize: '0.9rem',
                      border: '1px dashed var(--line)',
                      borderRadius: '0.85rem',
                    }}
                  >
                    No notes recorded yet.
                    <br />
                    Ask Kavach: <em>&ldquo;Note down that I took my morning medicine&rdquo;</em> or add one above!
                  </div>
                ) : (
                  notes.map((n) => {
                    const catIcon =
                      n.category === 'medicine'
                        ? '💊'
                        : n.category === 'doctor'
                          ? '🩺'
                          : n.category === 'family'
                            ? '👨‍👩‍👧'
                            : n.category === 'reminder'
                              ? '⏰'
                              : '📝';

                    const isAiSaved = n.source === 'ai_agent' || n.source === 'voice';

                    let timeDisplay = '';
                    try {
                      timeDisplay = new Date(n.created_at).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                    } catch {
                      timeDisplay = n.created_at;
                    }

                    return (
                      <div
                        key={n.note_id}
                        style={{
                          padding: '0.85rem 1rem',
                          borderRadius: '0.85rem',
                          border: '1px solid var(--line)',
                          background: '#FFFFFF',
                          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.4rem',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ fontSize: '1.1rem' }}>{catIcon}</span>
                            <span
                              style={{
                                fontWeight: 700,
                                fontSize: '0.92rem',
                                color: 'var(--ink)',
                              }}
                            >
                              {n.title}
                            </span>
                            {isAiSaved && (
                              <span
                                style={{
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  padding: '0.15rem 0.45rem',
                                  borderRadius: '0.4rem',
                                  background: '#EFF6FF',
                                  color: '#2563EB',
                                  border: '1px solid #DBEAFE',
                                }}
                              >
                                🤖 AI Saved
                              </span>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                            <span style={{ fontSize: '0.75rem', color: 'var(--mut)' }}>
                              {timeDisplay}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteNote(n.note_id)}
                              title="Delete note"
                              style={{
                                border: 0,
                                background: 'transparent',
                                color: 'var(--mut)',
                                cursor: 'pointer',
                                padding: '0.2rem',
                                borderRadius: '0.3rem',
                                display: 'grid',
                                placeItems: 'center',
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5 hover:text-red-500" />
                            </button>
                          </div>
                        </div>
                        <p
                          style={{
                            margin: 0,
                            fontSize: '0.88rem',
                            color: '#334155',
                            lineHeight: 1.45,
                            whiteSpace: 'pre-wrap',
                          }}
                        >
                          {n.content}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div
              style={{
                padding: '0.85rem 1.5rem',
                borderTop: '1px solid var(--line)',
                background: '#FAFBFD',
                display: 'flex',
                justifyContent: 'flex-end',
              }}
            >
              <button
                type="button"
                onClick={() => setShowNotesModal(false)}
                style={{
                  padding: '0.5rem 1.25rem',
                  borderRadius: '0.65rem',
                  border: '1px solid var(--line)',
                  background: '#FFFFFF',
                  color: 'var(--ink)',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
