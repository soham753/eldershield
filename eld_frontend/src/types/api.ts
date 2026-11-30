export type LanguageCode = 'gu' | 'hi' | 'en' | 'mr' | 'ta' | 'bn';
export type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW_UNCERTAIN';
export type VoiceState =
  | 'idle'
  | 'requesting_permission'
  | 'listening'
  | 'transcribing'
  | 'analyzing'
  | 'responding'
  | 'completed'
  | 'result'
  | 'error';

export type GuardianExpression =
  | 'idle'
  | 'hello'
  | 'listening'
  | 'listen'
  | 'processing'
  | 'think'
  | 'speaking'
  | 'success'
  | 'safe'
  | 'warn'
  | 'danger'
  | 'error';

export type ActiveTab = 'home' | 'check' | 'chat' | 'routine' | 'history' | 'family' | 'learn' | 'notes' | 'schedule';

export interface ChatTurnMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatTurnResponse {
  reply: string;
  language: LanguageCode;
  risk_level: RiskLevel;
  category: string;
  indicators: ThreatIndicator[];
  recommended_actions: string[];
  suggested_replies: string[];
  providers_used: string[];
  model_assisted: boolean;
  demo_mode: boolean;
  history_id?: string | null;
}

export interface ThreatIndicator {
  name: string;
  evidence: string;
}

export interface ScamAnalysisResult {
  transcript: string;
  language: LanguageCode;
  risk_level: RiskLevel;
  category: string;
  indicators: ThreatIndicator[];
  explanation: string;
  recommended_actions: string[];
  model_assisted: boolean;
  needs_clarification: boolean;
  limitations: string[];
  history_id?: string | null;
  demo_mode: boolean;
  stt_provider?: string;
  latency_ms?: number | null;
}

export interface HistoryItemSummary {
  id: string;
  transcript_preview: string;
  language: LanguageCode;
  input_mode: 'voice' | 'text';
  risk_level: RiskLevel;
  category: string;
  explanation: string;
  indicators: ThreatIndicator[];
  recommended_actions: string[];
  model_assisted: boolean;
  created_at: string;
}

export interface TrustedContact {
  id: string;
  display_name: string;
  relationship?: string | null;
  masked_contact: string;
  contact_value: string;
  consent_status: 'pending' | 'granted' | 'revoked';
  created_at: string;
}

export interface AlertPreviewResponse {
  preview_id: string;
  trusted_contact_id: string;
  contact_name: string;
  message_preview: string;
  requires_confirmation: boolean;
  delivery_status: 'preview_only';
  created_at: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  demo_mode: boolean;
  storage_backend?: 'mongodb';
  mongodb_configured?: boolean;
  providers: {
    groq_configured: boolean;
    gemini_configured?: boolean;
    deepgram_configured?: boolean;
    mongodb_connected: boolean;
  };
}

export interface FeedbackSubmission {
  scam_check_id: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment?: string;
}

export type MedicineSlot = 'morning' | 'afternoon' | 'evening' | 'night';

export interface DailySlotStatus {
  slot: MedicineSlot;
  label: string;
  medicines: string[];
  taken_medicines?: string[];
  is_taken: boolean;
  taken_at?: string | null;
}

export interface DailyRoutineResponse {
  date: string;
  elder_id: string;
  slots: DailySlotStatus[];
  total_slots: number;
  completed_slots: number;
  adherence_percentage: number;
}

export interface DoctorAppointment {
  id: string;
  elder_id: string;
  doctor_name: string;
  specialty?: string | null;
  clinic_or_hospital?: string | null;
  appointment_time: string;
  phone?: string | null;
  notes?: string | null;
  is_completed: boolean;
  created_at: string;
}

export interface WellnessCheckInStatus {
  checked_in_today: boolean;
  last_checkin_time?: string | null;
  streak_days: number;
  status_message: string;
}

export interface WellnessCheckInRecord {
  id: string;
  elder_id: string;
  checkin_time: string;
  mood: string;
  reported_physical: string;
  alert_family_if_missed: boolean;
  notes?: string | null;
}
