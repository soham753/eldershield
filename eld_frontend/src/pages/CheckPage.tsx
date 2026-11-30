import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  FileText,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneCall,
  PhoneOff,
  Plus,
  RotateCcw,
  Send,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GuardianCharacter } from '../components/character/GuardianCharacter';
import { MarkdownView } from '../components/common/MarkdownView';
import { useVoiceraVoice } from '../features/voice/useVoiceraVoice';
import { useVoiceCallSession } from '../features/voice/useVoiceCallSession';
import { cleanLocalizedText, LANGUAGE_LABELS, STRINGS, translateIndicator } from '../i18n';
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
  replyLanguage?: LanguageCode;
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
  callPauseMs?: number;
  autoDetectLanguage?: boolean;
  isAiKeyMissing?: boolean;
  isCloudVoiceKeyMissing?: boolean;
  onShowToast?: (message: string) => void;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  autoStartCall?: boolean;
  onConsumeStartCall?: () => void;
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

const WAVE_BAR_WEIGHTS = [
  0.42, 0.68, 0.95, 0.62, 1, 0.78, 0.52, 0.88, 0.7, 1, 0.6, 0.84, 0.48, 0.74, 0.4,
];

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
    ready: string;
    transcribing: string;
    voiceOn: string;
    voiceMuted: string;
    resetBtn: string;
    clearBtn: string;
    conversationBadge: string;
    listeningBadge: string;
    speakHint: string;
    listeningHint: string;
    speakingHint: string;
    stopSpeakingBtn: string;
    voiceModeBadge: string;
    assistantName: string;
    aiSavedBadge: string;
    patTip: string;
    startCall: string;
    endCall: string;
    inCallBadge: string;
    autoSendIn: string;
    tapToInterrupt: string;
    tapToSendNow: string;
    callPausedTitle: string;
    callPausedHint: string;
    micMutedLabel: string;
    muteMicBtn: string;
    unmuteMicBtn: string;
    callStandbyBtn: string;
    fullScreen: string;
    exitFullScreen: string;
  }
> = {
  en: {
    title: 'Live Transcript',
    subtitle: 'Realtime speech & assistant responses',
    empty: 'No conversation yet',
    emptySub: 'Start a voice call or type on the left. Your live speech and Kavach’s responses will appear here.',
    listening: 'Listening to you... Speak naturally',
    speaking: 'Kavach is speaking...',
    thinking: 'Kavach is thinking...',
    speakPrompt: 'Tap to start a continuous voice call with Kavach',
    tapToSpeak: 'Start Voice Call',
    tapToStop: 'Send Now',
    liveUserPrefix: 'You (speaking live):',
    ready: 'Ready for call',
    transcribing: 'Transcribing…',
    voiceOn: 'Voice On',
    voiceMuted: 'Muted',
    resetBtn: 'Reset',
    clearBtn: 'Clear',
    conversationBadge: 'Voice Chat',
    listeningBadge: 'Listening',
    speakHint: 'Just like a phone call — pauses send automatically, and Kavach listens again after replying.',
    listeningHint: 'Speak freely. Pausing briefly sends your message automatically.',
    speakingHint: 'Kavach is speaking. After replying, the microphone turns back on for you.',
    stopSpeakingBtn: 'Stop voice',
    voiceModeBadge: 'Voice Call Assistant',
    assistantName: 'Kavach',
    aiSavedBadge: 'AI Saved',
    patTip: 'Tap Kavach to say hello',
    startCall: 'Start Voice Call',
    endCall: 'End Call',
    inCallBadge: 'In Call',
    autoSendIn: 'Auto-sending in {n}s…',
    tapToInterrupt: 'Tap mic to interrupt & speak',
    tapToSendNow: 'Tap mic to send now',
    callPausedTitle: 'Microphone paused — ready when you are',
    callPausedHint: 'No speech detected. Tap the microphone to keep talking, or press End Call.',
    micMutedLabel: 'Microphone Muted',
    muteMicBtn: 'Mute Mic',
    unmuteMicBtn: 'Unmute Mic',
    callStandbyBtn: 'Resume Talking',
    fullScreen: 'Full Screen',
    exitFullScreen: 'Exit Full Screen',
  },
  gu: {
    title: 'લાઈવ ટ્રાન્સક્રિપ્ટ',
    subtitle: 'રીઅલ-ટાઇમ વાતચીત અને જવાબો',
    empty: 'હજુ સુધી કોઈ વાતચીત નથી',
    emptySub: 'ડાબી બાજુ વોઇસ કૉલ શરૂ કરો અથવા ટાઈપ કરો. તમારી બોલેલી વાતચીત અને કવચના જવાબો અહીં લખાશે.',
    listening: 'હું સાંભળી રહ્યો છું... સહજ રીતે બોલો',
    speaking: 'કવચ બોલી રહ્યું છે...',
    thinking: 'કવચ વિચારી રહ્યું છે...',
    speakPrompt: 'કવચ સાથે ફોન કૉલની જેમ વાત શરૂ કરવા ટેપ કરો',
    tapToSpeak: 'વોઇસ કૉલ શરૂ કરો',
    tapToStop: 'હમણાં મોકલો',
    liveUserPrefix: 'તમે (લાઈવ બોલી રહ્યા છો):',
    ready: 'કૉલ માટે તૈયાર',
    transcribing: 'તમારું બોલેલું સમજાઈ રહ્યું છે…',
    voiceOn: 'અવાજ ચાલુ',
    voiceMuted: 'મ્યૂટ',
    resetBtn: 'નવી વાતચીત',
    clearBtn: 'સાફ કરો',
    conversationBadge: 'વોઇસ વાતચીત',
    listeningBadge: 'સાંભળી રહ્યું છે',
    speakHint: 'બિલકુલ ફોન કૉલ જેવું — બોલીને અટકતાં જ સંદેશ આપમેળે જશે અને જવાબ પછી ફરીથી સાંભળવાનું શરૂ થશે.',
    listeningHint: 'સહજ રીતે બોલો. થોડો વિરામ લેતાં જ સંદેશ આપમેળે મોકલાઈ જશે.',
    speakingHint: 'કવચ જવાબ આપી રહ્યું છે. જવાબ પૂર્ણ થતાં જ માઇક આપમેળે ફરી ચાલુ થશે.',
    stopSpeakingBtn: 'અવાજ રોકો',
    voiceModeBadge: 'વોઇસ કૉલ સાથી',
    assistantName: 'કવચ',
    aiSavedBadge: 'AI એ સાચવ્યું',
    patTip: 'કવચને થપથપાવો',
    startCall: 'વોઇસ કૉલ શરૂ કરો',
    endCall: 'કૉલ પૂરો કરો',
    inCallBadge: 'કૉલ ચાલુ છે',
    autoSendIn: '{n} સેકન્ડમાં આપમેળે મોકલાશે…',
    tapToInterrupt: 'વચ્ચે બોલવા માઇક પર ટેપ કરો',
    tapToSendNow: 'હમણાં જ મોકલવા ટેપ કરો',
    callPausedTitle: 'માઇક વિરામ પર છે — તમે તૈયાર હો ત્યારે ટેપ કરો',
    callPausedHint: 'કોઈ અવાજ સંભળાયો નથી. આગળ વાત કરવા માઇક પર ટેપ કરો અથવા કૉલ પૂરો કરો.',
    micMutedLabel: 'માઇક્રોફોન મ્યૂટ છે',
    muteMicBtn: 'માઇક મ્યૂટ કરો',
    unmuteMicBtn: 'માઇક ચાલુ કરો',
    callStandbyBtn: 'ફરી બોલવાનું શરૂ કરો',
    fullScreen: 'ફુલ સ્ક્રીન',
    exitFullScreen: 'નાનું કરો',
  },
  hi: {
    title: 'लाइव बातचीत ट्रांसक्रिप्ट',
    subtitle: 'रियल-टाइम बातचीत और जवाब',
    empty: 'अभी तक कोई बातचीत नहीं हुई',
    emptySub: 'बाईं ओर वॉइस कॉल शुरू करें या टाइप करें। आपकी आवाज़ और कवच के उत्तर यहाँ दिखेंगे।',
    listening: 'मैं सुन रहा हूँ... आराम से बोलें',
    speaking: 'कवच बोल रहा है...',
    thinking: 'कवच सोच रहा है...',
    speakPrompt: 'कवच से फ़ोन कॉल की तरह बात शुरू करने के लिए टैप करें',
    tapToSpeak: 'वॉइस कॉल शुरू करें',
    tapToStop: 'अभी भेजें',
    liveUserPrefix: 'आप (लाइव बोल रहे हैं):',
    ready: 'कॉल के लिए तैयार',
    transcribing: 'आपकी बात लिखी जा रही है…',
    voiceOn: 'आवाज़ चालू',
    voiceMuted: 'म्यूट',
    resetBtn: 'नई बातचीत',
    clearBtn: 'साफ़ करें',
    conversationBadge: 'वॉइस बातचीत',
    listeningBadge: 'सुन रहा है',
    speakHint: 'बिल्कुल फ़ोन कॉल जैसा — रुकते ही संदेश अपने-आप जाएगा और जवाब के बाद माइक फिर से चालू होगा।',
    listeningHint: 'बोलते रहें। रुकने पर आपका संदेश अपने-आप चला जाएगा।',
    speakingHint: 'कवच बोल रहा है। उत्तर पूरा होते ही माइक अपने-आप फिर शुरू होगा।',
    stopSpeakingBtn: 'आवाज़ रोकें',
    voiceModeBadge: 'वॉइस कॉल साथी',
    assistantName: 'कवच',
    aiSavedBadge: 'AI ने सहेजा',
    patTip: 'कवच को थपथपाएँ',
    startCall: 'वॉइस कॉल शुरू करें',
    endCall: 'कॉल समाप्त करें',
    inCallBadge: 'कॉल चालू है',
    autoSendIn: '{n} सेकंड में स्वतः भेजा जाएगा…',
    tapToInterrupt: 'बोलने के लिए माइक टैप करें',
    tapToSendNow: 'तुरंत भेजने के लिए टैप करें',
    callPausedTitle: 'माइक रुका हुआ है — तैयार होने पर टैप करें',
    callPausedHint: 'कोई आवाज़ नहीं सुनाई दी। बात जारी रखने के लिए माइक दबाएँ या कॉल समाप्त करें।',
    micMutedLabel: 'माइक म्यूट है',
    muteMicBtn: 'माइक म्यूट करें',
    unmuteMicBtn: 'माइक चालू करें',
    callStandbyBtn: 'फिर से बोलें',
    fullScreen: 'फ़ुल स्क्रीन',
    exitFullScreen: 'सामान्य आकार',
  },
  mr: {
    title: 'थेट संभाषण ट्रान्सक्रिप्ट',
    subtitle: 'रिअल-टाइम संभाषण आणि उत्तरे',
    empty: 'अद्याप कोणतेही संभाषण नाही',
    emptySub: 'डावीकडे व्हॉइस कॉल सुरू करा किंवा टाइप करा. तुमचे बोलणे आणि कवचचे उत्तर येथे दिसेल.',
    listening: 'मी ऐकत आहे... सहज बोला',
    speaking: 'कवच बोलत आहे...',
    thinking: 'कवच विचार करत आहे...',
    speakPrompt: 'कवचशी फोन कॉलप्रमाणे बोलण्यासाठी टॅप करा',
    tapToSpeak: 'व्हॉइस कॉल सुरू करा',
    tapToStop: 'आता पाठवा',
    liveUserPrefix: 'तुम्ही (लाइव्ह बोलत आहात):',
    ready: 'कॉलसाठी तयार',
    transcribing: 'तुमचे बोलणे लिहिले जात आहे…',
    voiceOn: 'आवाज चालू',
    voiceMuted: 'म्यूट',
    resetBtn: 'नवीन संभाषण',
    clearBtn: 'साफ करा',
    conversationBadge: 'व्हॉइस संभाषण',
    listeningBadge: 'ऐकत आहे',
    speakHint: 'अगदी फोन कॉलसारखे — थांबल्यावर संदेश आपोआप जाईल आणि उत्तरानंतर माइक पुन्हा सुरू होईल.',
    listeningHint: 'सहज बोला. थोडे थांबल्यावर तुमचा संदेश आपोआप पाठवला जाईल.',
    speakingHint: 'कवच उत्तर देत आहे. बोलणे पूर्ण झाल्यावर माइक आपोआप पुन्हा चालू होईल.',
    stopSpeakingBtn: 'आवाज थांबवा',
    voiceModeBadge: 'व्हॉइस कॉल साथी',
    assistantName: 'कवच',
    aiSavedBadge: 'AI ने जतन केले',
    patTip: 'कवचला थोपटा',
    startCall: 'व्हॉइस कॉल सुरू करा',
    endCall: 'कॉल बंद करा',
    inCallBadge: 'कॉल सुरू आहे',
    autoSendIn: '{n} सेकंदात आपोआप पाठवले जाईल…',
    tapToInterrupt: 'मध्ये बोलण्यासाठी माइक दाबा',
    tapToSendNow: 'लगेच पाठवण्यासाठी टॅप करा',
    callPausedTitle: 'माइक विरामवर आहे — तयार असाल तेव्हा टॅप करा',
    callPausedHint: 'आवाज ऐकू आला नाही. पुन्हा बोलण्यासाठी माइक दाबा किंवा कॉल बंद करा.',
    micMutedLabel: 'माइक म्यूट आहे',
    muteMicBtn: 'माइक म्यूट करा',
    unmuteMicBtn: 'माइक सुरू करा',
    callStandbyBtn: 'पुन्हा बोलणे सुरू करा',
    fullScreen: 'पूर्ण स्क्रीन',
    exitFullScreen: 'सामान्य दृश्य',
  },
  ta: {
    title: 'நேரலை டிரான்ஸ்கிரிப்ட்',
    subtitle: 'நிகழ்நேர பேச்சு மற்றும் பதில்கள்',
    empty: 'இன்னும் உரையாடல் இல்லை',
    emptySub: 'இடதுபுறத்தில் குரல் அழைப்பைத் தொடங்கவும் அல்லது தட்டச்சு செய்யவும். உங்கள் பேச்சும் கவசத்தின் பதில்களும் இங்கே தோன்றும்.',
    listening: 'நான் கேட்கிறேன்... இயல்பாகப் பேசுங்கள்',
    speaking: 'கவசம் பேசுகிறது...',
    thinking: 'கவசம் சிந்திக்கிறது...',
    speakPrompt: 'கவசத்துடன் தொலைபேசி அழைப்பு போலப் பேசத் தட்டவும்',
    tapToSpeak: 'குரல் அழைப்பைத் தொடங்கு',
    tapToStop: 'இப்போதே அனுப்பு',
    liveUserPrefix: 'நீங்கள் (பேசுகிறீர்கள்):',
    ready: 'அழைப்புக்குத் தயார்',
    transcribing: 'உங்கள் பேச்சு எழுதப்படுகிறது…',
    voiceOn: 'குரல் இயக்கத்தில்',
    voiceMuted: 'அமைதி',
    resetBtn: 'மீட்டமை',
    clearBtn: 'அழி',
    conversationBadge: 'குரல் உரையாடல்',
    listeningBadge: 'கேட்கிறது',
    speakHint: 'தொலைபேசி அழைப்பு போல — நிறுத்தியவுடன் செய்தி தானாக அனுப்பப்படும், பதிலுக்குப் பின் மைக் மீண்டும் திறக்கும்.',
    listeningHint: 'இயல்பாகப் பேசுங்கள். சற்று நிறுத்தினால் செய்தி தானாகவே அனுப்பப்படும்.',
    speakingHint: 'கவசம் பதில் அளிக்கிறது. பதில் முடிந்ததும் மைக் தானாகத் தொடங்கும்.',
    stopSpeakingBtn: 'குரலை நிறுத்து',
    voiceModeBadge: 'குரல் அழைப்பு துணை',
    assistantName: 'கவசம்',
    aiSavedBadge: 'AI சேமித்தது',
    patTip: 'கவசத்தைத் தட்டவும்',
    startCall: 'குரல் அழைப்பைத் தொடங்கு',
    endCall: 'அழைப்பை முடி',
    inCallBadge: 'அழைப்பில்',
    autoSendIn: '{n} வினாடியில் அனுப்பப்படும்…',
    tapToInterrupt: 'இடையிட்டு பேச மைக்கைத் தட்டவும்',
    tapToSendNow: 'உடனே அனுப்பத் தட்டவும்',
    callPausedTitle: 'மைக் இடைநிறுத்தப்பட்டது — பேசத் தயாரானதும் தட்டவும்',
    callPausedHint: 'பேச்சு எதுவும் கேட்கவில்லை. தொடர மைக்கைத் தட்டவும் அல்லது அழைப்பை முடிக்கவும்.',
    micMutedLabel: 'மைக் அமைதியில் உள்ளது',
    muteMicBtn: 'மைக்கை அணை',
    unmuteMicBtn: 'மைக்கை இயக்கு',
    callStandbyBtn: 'மீண்டும் பேசு',
    fullScreen: 'முழுத்திரை',
    exitFullScreen: 'வெளியேறு',
  },
  bn: {
    title: 'লাইভ ট্রান্সক্রিপ্ট',
    subtitle: 'রিয়েল-টাইম কথা ও কবচের উত্তর',
    empty: 'এখনও কোনো কথোপকথন নেই',
    emptySub: 'বাম দিকে ভয়েস কল শুরু করুন বা টাইপ করুন। আপনার কথা ও কবচের উত্তর এখানে সরাসরি আসবে।',
    listening: 'আমি শুনছি... স্বাভাবিকভাবে বলুন',
    speaking: 'কবচ বলছে...',
    thinking: 'কবচ ভাবছে...',
    speakPrompt: 'কবচের সাথে ফোন কলের মতো কথা শুরু করতে ট্যাপ করুন',
    tapToSpeak: 'ভয়েস কল শুরু করুন',
    tapToStop: 'এখনই পাঠান',
    liveUserPrefix: 'আপনি (লাইভ বলছেন):',
    ready: 'কলের জন্য প্রস্তুত',
    transcribing: 'আপনার কথা লেখা হচ্ছে…',
    voiceOn: 'কণ্ঠস্বর চালু',
    voiceMuted: 'মিউট',
    resetBtn: 'নতুন করে শুরু',
    clearBtn: 'মুছুন',
    conversationBadge: 'ভয়েস কথা',
    listeningBadge: 'শুনছে',
    speakHint: 'ফোন কলের মতো — কথা থামালেই বার্তা স্বয়ংক্রিয়ভাবে যাবে এবং উত্তরের পর মাইক আবার চালু হবে।',
    listeningHint: 'স্বাভাবিকভাবে বলুন। একটু থামলেই আপনার কথা স্বয়ংক্রিয়ভাবে পাঠানো হবে।',
    speakingHint: 'কবচ উত্তর দিচ্ছে। কথা শেষ হলেই মাইক আবার চালু হয়ে যাবে।',
    stopSpeakingBtn: 'কথা থামান',
    voiceModeBadge: 'ভয়েস কল সাথী',
    assistantName: 'কবচ',
    aiSavedBadge: 'AI সংরক্ষিত',
    patTip: 'কবচকে আলতো ছুঁয়ে দিন',
    startCall: 'ভয়েস কল শুরু করুন',
    endCall: 'কল শেষ করুন',
    inCallBadge: 'কল চলছে',
    autoSendIn: '{n} সেকেন্ডে পাঠানো হচ্ছে…',
    tapToInterrupt: 'মাঝে কথা বলতে মাইকে ট্যাপ করুন',
    tapToSendNow: 'এখনই পাঠাতে ট্যাপ করুন',
    callPausedTitle: 'মাইক বিরতিতে আছে — প্রস্তুত হলে ট্যাপ করুন',
    callPausedHint: 'কোনো কথা শোনা যায়নি। কথা চালিয়ে যেতে মাইকে ট্যাপ করুন অথবা কল শেষ করুন।',
    micMutedLabel: 'মাইক মিউট করা',
    muteMicBtn: 'মাইক মিউট',
    unmuteMicBtn: 'মাইক চালু',
    callStandbyBtn: 'আবার কথা বলুন',
    fullScreen: 'পূর্ণ স্ক্রিন',
    exitFullScreen: 'সাধারণ আকার',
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

function formatCallDuration(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CheckPage({
  language,
  elderName = '',
  voiceAutoRead = true,
  speechSpeed = 0.85,
  callPauseMs = 1800,
  autoDetectLanguage = true,
  isAiKeyMissing = false,
  isCloudVoiceKeyMissing = false,
  onShowToast,
  initialPrompt,
  onConsumeInitialPrompt,
  autoStartCall = false,
  onConsumeStartCall,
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
      setNoteError(t.notesLoadFailed);
    }
  }, [t.notesLoadFailed]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  useEffect(() => {
    if (!showNotesModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowNotesModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showNotesModal]);

  const chatFeedRef = useRef<HTMLDivElement | null>(null);
  const sendMessageRef = useRef<(text: string, pendingId?: string, detectedLanguage?: LanguageCode) => void>(() => {});
  const pendingVoiceIdRef = useRef<string | null>(null);
  const voiceOutputRef = useRef(isVoiceOutputOn);
  const mountedRef = useRef(true);
  const streamAbortRef = useRef<AbortController | null>(null);
  const speechStartCbRef = useRef<() => void>(() => {});
  const idleTimeoutCbRef = useRef<() => void>(() => {});
  const emptySpeechCbRef = useRef<(reason: 'no_speech' | 'network') => void>(() => {});
  const inCallRef = useRef(false);
  const onShowToastRef = useRef(onShowToast);
  const isAiKeyMissingRef = useRef(isAiKeyMissing);
  const toastAiKeyNotSetRef = useRef(t.toastAiKeyNotSet);
  const lastUnavailableToastRef = useRef(false);
  onShowToastRef.current = onShowToast;
  isAiKeyMissingRef.current = isAiKeyMissing;
  toastAiKeyNotSetRef.current = t.toastAiKeyNotSet;
  useEffect(() => { voiceOutputRef.current = isVoiceOutputOn; }, [isVoiceOutputOn]);
  useEffect(() => { setIsVoiceOutputOn(voiceAutoRead); }, [voiceAutoRead]);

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
    silenceSecondsRemaining,
    voiceError,
    clearVoiceError,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
  } = useVoiceraVoice({
    language,
    autoListen: false,
    voiceEnabled: isVoiceOutputOn,
    isThinking,
    speechRate: speechSpeed,
    silenceTimeoutMs: callPauseMs,
    idleListenTimeoutMs: 18000,
    autoDetectLanguage,
    onSpeechStart: () => speechStartCbRef.current(),
    onIdleTimeout: () => idleTimeoutCbRef.current(),
    onNoSpeech: (reason) => emptySpeechCbRef.current(reason),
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

  const abortInFlight = useCallback(() => {
    streamAbortRef.current?.abort();
  }, []);

  const {
    inCall,
    callPaused,
    isCallMuted,
    callDurationSec,
    startCall,
    endCall,
    toggleCallMute,
    markTurnDispatched,
    notifySpeechStarted,
    handleIdleTimeout,
    handleEmptySpeech,
    handlePrimaryCallAction,
  } = useVoiceCallSession({
    isSupported,
    isListening,
    isTranscribing,
    isResponding,
    isThinking,
    speechStatus,
    voiceEnabled: isVoiceOutputOn,
    onStartListening: startListening,
    onStopListening: stopListening,
    onStopSpeaking: stopSpeaking,
    onAbortInFlight: abortInFlight,
    onClearVoiceError: clearVoiceError,
  });

  inCallRef.current = inCall;
  speechStartCbRef.current = notifySpeechStarted;

  useEffect(() => {
    const unavailableWithoutCloudKey = speechStatus === 'unavailable' && isCloudVoiceKeyMissing;
    if (unavailableWithoutCloudKey && !lastUnavailableToastRef.current) {
      lastUnavailableToastRef.current = true;
      onShowToastRef.current?.(t.toastCloudVoiceKeyNotSet);
    } else if (!unavailableWithoutCloudKey) {
      lastUnavailableToastRef.current = false;
    }
  }, [speechStatus, isCloudVoiceKeyMissing, t.toastCloudVoiceKeyNotSet]);
  idleTimeoutCbRef.current = handleIdleTimeout;
  emptySpeechCbRef.current = handleEmptySpeech;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      streamAbortRef.current?.abort();
      stopSpeaking();
    };
  }, [stopSpeaking]);

  const markTurnDispatchedRef = useRef(markTurnDispatched);
  markTurnDispatchedRef.current = markTurnDispatched;

  const handleSend = useCallback(
    async (textToSend: string, pendingId?: string, detectedLanguage?: LanguageCode) => {
      const trimmed = textToSend.trim();
      if (!trimmed || isThinking) return;
      const replyLanguage = detectedLanguage || language;

      stopSpeaking();
      streamAbortRef.current?.abort();
      const requestAbort = new AbortController();
      streamAbortRef.current = requestAbort;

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
        replyLanguage,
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
      markTurnDispatchedRef.current();

      let latestText = '';
      let speechStarted = false;
      let responseRevealed = false;
      let responseComplete = false;
      const revealResponse = () => {
        if (!mountedRef.current || requestAbort.signal.aborted) return;
        responseRevealed = true;
        setEntries((prev) => prev.map((entry) => entry.id === aiId
          ? { ...entry, content: latestText, replyLanguage, isStreaming: false, preparingSpeech: false }
          : entry));
      };
      const prepareSpeech = () => {
        if (!mountedRef.current || requestAbort.signal.aborted) return;
        if (speechStarted || !latestText) return;
        if (!voiceOutputRef.current) { revealResponse(); return; }
        speechStarted = true;
        setEntries((prev) => prev.map((entry) => entry.id === aiId
          ? { ...entry, preparingSpeech: true }
          : entry));
        speakText(cleanLocalizedText(latestText, replyLanguage), replyLanguage, revealResponse);
      };
      const now = new Date();
      const localTimeStr = now.toString();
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
            onChatId: (newId) => { if (mountedRef.current) setChatId(newId); },
            onToken: (fullText) => {
              if (!mountedRef.current || requestAbort.signal.aborted) return;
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
              if (!mountedRef.current || requestAbort.signal.aborted) return;
              responseComplete = true;
              if ((!meta.providers_used || meta.providers_used.length === 0) && isAiKeyMissingRef.current) {
                onShowToastRef.current?.(toastAiKeyNotSetRef.current);
              }
              setEntries((prev) =>
                prev.map((e) =>
                  e.id === aiId
                    ? {
                        ...e,
                        replyLanguage,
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
          localTz,
          requestAbort.signal,
          inCallRef.current
        );

        if (!mountedRef.current || requestAbort.signal.aborted) return;
        loadNotes();

        if (!speechStarted) prepareSpeech();
        if (!latestText) revealResponse();
      } catch (err) {
        if (requestAbort.signal.aborted || !mountedRef.current) return;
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
        if (mountedRef.current) setIsThinking(false);
      }
    },
    [chatId, isThinking, language, loadNotes, speakText, stopSpeaking]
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

  const startCallRef = useRef(startCall);
  startCallRef.current = startCall;
  useEffect(() => {
    if (!autoStartCall) return;
    if (isSupported && !inCall) {
      onConsumeStartCall?.();
      startCallRef.current();
      return;
    }
    const clearTimer = window.setTimeout(() => onConsumeStartCall?.(), 2500);
    return () => window.clearTimeout(clearTimer);
  }, [autoStartCall, isSupported, inCall, onConsumeStartCall]);

  const handleMicToggle = () => {
    if (!isSupported) {
      onShowToastRef.current?.(isCloudVoiceKeyMissing ? t.toastCloudVoiceKeyNotSet : t.toastFeatureNeedsKey);
      return;
    }
    handlePrimaryCallAction();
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
      setNoteError(t.saveNoteFailed);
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
      setNoteError(t.notesDeleteFailed);
    }
  };

  const [isFullScreen, setIsFullScreen] = useState(false);
  const prevInCallRef = useRef(false);

  useEffect(() => {
    if (inCall && !prevInCallRef.current) {
      setIsFullScreen(true);
    } else if (!inCall && prevInCallRef.current) {
      setIsFullScreen(false);
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => {});
      }
    }
    prevInCallRef.current = inCall;
  }, [inCall]);

  useEffect(() => {
    if (!isFullScreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showNotesModal) {
        setIsFullScreen(false);
      }
    };
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && !inCallRef.current) {
        setIsFullScreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [isFullScreen, showNotesModal]);

  const toggleFullScreen = useCallback(() => {
    setIsFullScreen((prev) => {
      const next = !prev;
      if (typeof document !== 'undefined') {
        if (next && !document.fullscreenElement) {
          void document.documentElement.requestFullscreen?.().catch(() => {});
        } else if (!next && document.fullscreenElement) {
          void document.exitFullscreen?.().catch(() => {});
        }
      }
      return next;
    });
  }, []);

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
      <div className={isFullScreen ? 'check-fullscreen-root' : 'check-page-shell'}>
      {/* Top Header */}
      <div className="top check-page-header" style={{ marginBottom: '1.1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.85rem' }}>{t.chatWithKavach}</h1>
          <p style={{ margin: '0.2rem 0 0', color: 'var(--mut)' }}>{t.chatWithKavachSub}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowNotesModal(true)}
            title={t.navNotes}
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
            <span>
              {t.navNotes} ({notes.length})
            </span>
          </button>

          <button
            type="button"
            onClick={toggleFullScreen}
            aria-pressed={isFullScreen}
            title={isFullScreen ? tr.exitFullScreen : tr.fullScreen}
            className="check-fullscreen-btn"
          >
            {isFullScreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            <span>{isFullScreen ? tr.exitFullScreen : tr.fullScreen}</span>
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              {inCall ? (
                <span className="check-call-pill">
                  <span className="check-call-dot" />
                  <span>
                    {tr.inCallBadge} · {formatCallDuration(callDurationSec)}
                  </span>
                </span>
              ) : (
                <span
                  style={{
                    width: '9px',
                    height: '9px',
                    borderRadius: '50%',
                    background: isListening
                      ? '#EF4444'
                      : isResponding
                        ? '#3B82F6'
                        : isThinking || isTranscribing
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
              )}
              <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--ink)' }}>
                {isTranscribing
                  ? tr.transcribing
                  : isListening
                    ? tr.listeningBadge
                    : isResponding
                      ? tr.speaking
                      : isThinking
                        ? tr.thinking
                        : isCallMuted
                          ? tr.micMutedLabel
                          : callPaused
                            ? tr.callStandbyBtn
                            : tr.ready}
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
                title={isVoiceOutputOn ? tr.voiceOn : tr.voiceMuted}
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
                <span>{isVoiceOutputOn ? tr.voiceOn : tr.voiceMuted}</span>
              </button>

              {entries.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (inCall) endCall();
                    else {
                      stopSpeaking();
                      stopListening(false);
                      streamAbortRef.current?.abort();
                    }
                    setEntries([]);
                    setChatId(null);
                  }}
                  title={tr.resetBtn}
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
                  <span>{tr.resetBtn}</span>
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
            {/* Voice-first Language Pill */}
            <div className="check-voice-badge">
              <AudioLines className="h-3.5 w-3.5" />
              <span>
                {tr.voiceModeBadge} · {LANGUAGE_LABELS[language].native}
              </span>
            </div>

            {/* Animated Halo around Guardian Character */}
            <div
              className="check-avatar-halo"
              data-voice-state={
                isListening
                  ? 'listening'
                  : isResponding
                    ? 'speaking'
                    : isThinking || isTranscribing
                      ? 'thinking'
                      : 'idle'
              }
              title={tr.patTip}
              style={{
                position: 'relative',
                width: '210px',
                height: '210px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              }}
            >
              <GuardianCharacter
                state={guardianState}
                size={172}
                audioLevel={audioLevel}
                label={tr.patTip}
              />
            </div>

            {/* Stage Heading & Reassuring Subtitle */}
            <div style={{ textAlign: 'center', maxWidth: '420px' }}>
              <h3
                style={{
                  margin: '1.25rem 0 0.35rem',
                  fontSize: '1.2rem',
                  fontWeight: 700,
                  color: isListening ? '#DC2626' : isResponding ? 'var(--blue)' : 'var(--ink)',
                  transition: 'color 0.2s ease',
                }}
              >
                {isTranscribing
                  ? tr.transcribing
                  : isListening
                    ? tr.listening
                    : isResponding
                      ? tr.speaking
                      : isThinking
                        ? tr.thinking
                        : isCallMuted
                          ? tr.micMutedLabel
                          : callPaused
                            ? tr.callPausedTitle
                            : tr.speakPrompt}
              </h3>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--mut)' }}>
                {isListening
                  ? tr.listeningHint
                  : isResponding
                    ? tr.speakingHint
                    : callPaused
                      ? tr.callPausedHint
                      : tr.speakHint}
              </p>
            </div>

            {/* Live Audio-Reactive Equalizer Waveform */}
            <div
              className="voice-wave"
              data-mode={
                isListening
                  ? 'listening'
                  : isResponding
                    ? 'speaking'
                    : isThinking || isTranscribing
                      ? 'thinking'
                      : 'idle'
              }
              aria-hidden="true"
              style={{ marginTop: '0.85rem' }}
            >
              {WAVE_BAR_WEIGHTS.map((weight, idx) => {
                const activeScale = isListening
                  ? Math.min(1, 0.26 + audioLevel * 1.15 * weight)
                  : undefined;
                return (
                  <span
                    key={idx}
                    className="voice-wave-bar"
                    style={
                      isListening
                        ? { transform: `scaleY(${activeScale?.toFixed(2)})` }
                        : { animationDelay: `${(idx % 6) * 110}ms` }
                    }
                  />
                );
              })}
            </div>

            {isListening && silenceSecondsRemaining !== null && (
              <div className="check-countdown-pill" role="status">
                <span>{tr.autoSendIn.replace('{n}', String(silenceSecondsRemaining))}</span>
              </div>
            )}

            {/* Prominent Call & Voice Action Dock */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.55rem',
                marginTop: '1.15rem',
              }}
            >
              <div className="check-call-dock">
                {inCall && (
                  <button
                    type="button"
                    onClick={toggleCallMute}
                    aria-label={isCallMuted ? tr.unmuteMicBtn : tr.muteMicBtn}
                    aria-pressed={isCallMuted}
                    title={isCallMuted ? tr.unmuteMicBtn : tr.muteMicBtn}
                    className="check-call-mute"
                  >
                    {isCallMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                  </button>
                )}

                <div
                  className="check-mic-wrap"
                  data-listening={isListening ? 'true' : 'false'}
                >
                  <span className="check-mic-ring" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={handleMicToggle}
                    disabled={!isSupported || isThinking || isTranscribing}
                    aria-label={
                      !inCall
                        ? tr.startCall
                        : isListening
                          ? tr.tapToSendNow
                          : isResponding
                            ? tr.tapToInterrupt
                            : tr.callStandbyBtn
                    }
                    aria-pressed={isListening}
                    className="check-mic-action"
                    title={
                      !inCall
                        ? tr.startCall
                        : isListening
                          ? tr.tapToSendNow
                          : isResponding
                            ? tr.tapToInterrupt
                            : tr.callStandbyBtn
                    }
                    style={{
                      position: 'relative',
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
                    {!inCall ? (
                      <PhoneCall className="h-8 w-8" />
                    ) : isListening ? (
                      <Send className="h-7 w-7" />
                    ) : (
                      <Mic className="h-8 w-8" />
                    )}
                  </button>
                </div>

                {inCall && (
                  <button
                    type="button"
                    onClick={endCall}
                    aria-label={tr.endCall}
                    title={tr.endCall}
                    className="check-call-end"
                  >
                    <PhoneOff className="h-6 w-6" />
                  </button>
                )}
              </div>

              <span
                style={{
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  color: isListening ? '#DC2626' : 'var(--ink)',
                  letterSpacing: '0.01em',
                }}
              >
                {!inCall
                  ? tr.startCall
                  : isListening
                    ? tr.tapToSendNow
                    : isResponding
                      ? tr.tapToInterrupt
                      : callPaused || isCallMuted
                        ? tr.callStandbyBtn
                        : tr.inCallBadge}
              </span>
              {!inCall && isResponding && (
                <button
                  type="button"
                  onClick={stopSpeaking}
                  className="check-stop-voice"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>{tr.stopSpeakingBtn}</span>
                </button>
              )}
              {(!isSupported || voiceError) && (
                <p className="check-voice-error" role="status">
                  {!isSupported
                    ? t.toastVoiceUnsupported
                    : voiceError === 'network'
                      ? t.networkSpeechError
                      : voiceError === 'no_speech'
                        ? t.toastNoSpeech
                        : t.toastMicError}
                </p>
              )}
              {speechStatus !== 'idle' && (
                <p className="check-voice-error" role="status">
                  {speechStatus === 'preparing' && t.speechPreparingSpoken}
                  {speechStatus === 'playing' && `${t.listenBtn}…`}
                  {speechStatus === 'browser' && `${t.listenBtn} (${speechProvider || 'browser'})`}
                  {speechStatus === 'unavailable' && (
                    <>
                      {t.speechUnavailableNote}{' '}
                      <button type="button" className="btn b-line" onClick={retryPlayback}>
                        {t.retryVoiceBtn}
                      </button>
                    </>
                  )}
                  {speechStatus === 'blocked' && (
                    <>
                      {t.speechBlockedNote}{' '}
                      <button type="button" className="btn b-line" onClick={retryPlayback}>
                        {t.playResponseBtn}
                      </button>
                    </>
                  )}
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
                  {t.pasteClipboardBtn}
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={!input.trim() || isThinking || isListening || isTranscribing}
              title={t.sendBtn}
              aria-label={t.sendBtn}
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
                {isListening ? tr.listeningBadge : tr.conversationBadge}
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
                  title={tr.clearBtn}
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
                  <span>{tr.clearBtn}</span>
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
                          {entry.content}
                          {entry.preparingTranscription && (
                            <span style={{ display: 'block', marginTop: '0.3rem', opacity: 0.8, fontSize: '0.75rem' }}>
                              {t.speechFinishingTranscript}
                            </span>
                          )}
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
                            {tr.assistantName}
                          </span>
                          {entry.content && !isCurrentStreaming && (
                            <button
                              type="button"
                              onClick={() => {
                                const readLang = entry.replyLanguage || language;
                                const clean = cleanLocalizedText(entry.content, readLang);
                                speakText(clean, readLang);
                              }}
                              title={t.readAloudLabel}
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
                                ? t.riskDangerousBadge
                                : level === 'medium'
                                  ? t.riskSuspiciousBadge
                                  : t.riskUncertainBadge}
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
                              {entry.preparingSpeech ? t.speechPreparingVoice : t.speechCheckingStatus}
                            </span>
                          )}
                        </div>

                        {!isCurrentStreaming && entry.indicators && entry.indicators.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.15rem' }}>
                            {entry.indicators.map((ind, indIdx) => (
                              <span
                                key={`${ind.name}-${indIdx}`}
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  padding: '0.2rem 0.55rem',
                                  borderRadius: '999px',
                                  background: 'var(--mist)',
                                  color: 'var(--ink2)',
                                  border: '1px solid var(--line)',
                                }}
                              >
                                {translateIndicator(ind.name, language)}
                              </span>
                            ))}
                          </div>
                        )}

                        {!isCurrentStreaming && entry.recommended_actions && entry.recommended_actions.length > 0 && (
                          <div
                            style={{
                              marginTop: '0.2rem',
                              padding: '0.55rem 0.75rem',
                              borderRadius: '0.75rem',
                              background: '#F8FAFC',
                              border: '1px solid var(--line)',
                            }}
                          >
                            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--ink2)', marginBottom: '0.25rem' }}>
                              {t.whatToDo}
                            </div>
                            <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.8rem', lineHeight: 1.45, color: 'var(--ink)' }}>
                              {entry.recommended_actions.slice(0, 4).map((action, actIdx) => (
                                <li key={actIdx}>{action}</li>
                              ))}
                            </ul>
                          </div>
                        )}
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
                        {isTranscribing ? t.speechPreparingMsg : tr.liveUserPrefix}
                      </span>
                      {liveTranscript || (isTranscribing ? t.speechPreparingMsg : tr.listening)}
                    </div>
                  </div>
                )}

              </>
            )}
          </div>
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
                    {t.navNotes}
                  </h3>
                  <span style={{ fontSize: '0.8rem', color: 'var(--mut)' }}>
                    {t.savedNotesHeading.replace('{n}', String(notes.length))}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNotesModal(false)}
                title={t.closeBtn}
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
              {noteError && (
                <p role="alert" style={{ color: '#b42318' }}>
                  {noteError}{' '}
                  <button type="button" onClick={() => void loadNotes()}>
                    {t.retryLoadingBtn}
                  </button>
                </p>
              )}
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
                  <strong>{t.notesTitle}:</strong> {t.notesSubtitle}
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
                    <Plus className="h-4 w-4 text-blue-600" /> {t.createNoteTitle}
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
                    <option value="reminder">⏰ {t.noteCategoryReminder}</option>
                    <option value="medicine">💊 {t.noteCategoryMedicine}</option>
                    <option value="doctor">🩺 {t.noteCategoryDoctor}</option>
                    <option value="family">👨‍👩‍👧 {t.noteCategoryFamily}</option>
                    <option value="general">📝 {t.noteCategoryGeneral}</option>
                  </select>
                </div>

                <input
                  type="text"
                  placeholder={t.noteTitlePlaceholder}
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
                  placeholder={t.detailsPlaceholder}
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
                    <span>{isSavingNote ? t.savingLabel : t.saveNoteBtn}</span>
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
                  {t.yourNotesTitle} ({notes.length})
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
                    {t.noNotesYet}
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
                                🤖 {tr.aiSavedBadge}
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
                              title={t.closeBtn}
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
                {t.closeBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
