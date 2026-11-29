import type {
  AlertPreviewResponse,
  ChatTurnMessage,
  ChatTurnResponse,
  DailyRoutineResponse,
  DoctorAppointment,
  HealthResponse,
  HistoryItemSummary,
  LanguageCode,
  MedicineSlot,
  RiskLevel,
  ScamAnalysisResult,
  ThreatIndicator,
  TrustedContact,
  WellnessCheckInRecord,
  WellnessCheckInStatus,
} from '../types/api';

const API_BASE = (
  import.meta.env.VITE_API_BASE_URL
    ? import.meta.env.VITE_API_BASE_URL
    : (typeof window !== 'undefined' && (window.location.port === '3000' || window.location.port === '' || window.location.port === '80' || window.location.port === '443') ? '' : 'http://localhost:8000')
).replace(/\/$/, '');
const V1 = `${API_BASE}/api/v1`;

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${V1}/health`);
  if (!res.ok) throw new Error('Health check failed');
  return res.json();
}

export async function analyzeText(
  text: string,
  languageHint: LanguageCode,
): Promise<ScamAnalysisResult> {
  const res = await fetch(`${V1}/analyze/text`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      language_hint: languageHint,
      save_history: true,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Server error (${res.status}): Failed to analyze text.`);
  }
  return res.json();
}

export async function submitVoiceTurn(
  audioBlob: Blob,
  languageHint: LanguageCode,
): Promise<ScamAnalysisResult> {
  const form = new FormData();
  form.append('audio', audioBlob, 'utterance.webm');
  form.append('language_hint', languageHint);
  form.append('save_history', 'true');

  const res = await fetch(`${V1}/voice/turn`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Server error (${res.status}): Voice analysis failed.`);
  }
  return res.json();
}

export async function transcribeRecording(audio: Blob, language: LanguageCode, timeoutMs = 15000): Promise<string> {
  const form = new FormData();
  form.append('audio', audio, audio.type.includes('mp4') ? 'utterance.m4a' : 'utterance.webm');
  form.append('language_hint', language);
  const response = await fetch(`${V1}/voice/transcribe`, { method: 'POST', body: form, signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error('Speech transcription unavailable');
  return (await response.json()).transcript || '';
}

export async function sendChatTurn(
  messages: ChatTurnMessage[],
  languageHint: LanguageCode,
  sessionId?: string,
): Promise<ChatTurnResponse> {
  const res = await fetch(`${V1}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages,
      language_hint: languageHint,
      session_id: sessionId,
      save_history: true,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Server error (${res.status}): Chat request failed.`);
  }
  return res.json();
}

export interface StreamChatCallbacks {
  onChatId?: (chatId: string) => void;
  onToken: (fullText: string) => void;
  onMeta?: (meta: {
    chat_id?: string;
    risk_level: RiskLevel;
    category: string;
    indicators: ThreatIndicator[];
    recommended_actions: string[];
    suggested_replies: string[];
    providers_used: string[];
  }) => void;
  onTitle?: (title: string) => void;
}

export async function streamChatTurn(
  userMessage: string,
  languageHint: LanguageCode,
  chatId: string | null,
  chatName: string,
  callbacks: StreamChatCallbacks,
  userTime?: string,
  userTimezone?: string,
): Promise<void> {
  try {
    const defaultTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    const defaultTimezone = typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'Asia/Kolkata';

    const res = await fetch(`${V1}/chat/stream`, {
      method: 'POST',
      signal: AbortSignal.timeout(60000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_message: userMessage,
        language_hint: languageHint,
        chat_id: chatId,
        chat_name: chatName,
        save_history: true,
        user_time: userTime || defaultTime,
        user_timezone: userTimezone || defaultTimezone,
      }),
    });

    if (!res.ok || !res.body) {
      throw new Error('Streaming chat failed');
    }

    const headerChatId = res.headers.get('X-Chat-Id');
    if (headerChatId) callbacks.onChatId?.(headerChatId);

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let cleanText = '';
    let metaDelivered = false;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const metaMarker = '\n|META|:';
      const titleMarker = '\n|TITLE|:';
      const metaIdx = buffer.indexOf(metaMarker);
      const titleIdx = buffer.indexOf(titleMarker);

      if (metaIdx === -1 && titleIdx === -1) {
        cleanText = buffer;
        // Do not briefly display protocol markers when they arrive across chunks.
        for (const marker of [metaMarker, titleMarker]) {
          for (let length = marker.length - 1; length > 0; length--) {
            if (cleanText.endsWith(marker.slice(0, length))) {
              cleanText = cleanText.slice(0, -length);
              break;
            }
          }
        }
        callbacks.onToken(cleanText);
      } else {
        const cutIdx =
          metaIdx !== -1 && titleIdx !== -1
            ? Math.min(metaIdx, titleIdx)
            : Math.max(metaIdx, titleIdx);
        cleanText = buffer.slice(0, cutIdx);
        callbacks.onToken(cleanText);
      }
      if (!metaDelivered) {
        const match = buffer.match(/\n\|META\|:(\{[^\n]*\})/);
        if (match) {
          try {
            callbacks.onMeta?.(JSON.parse(match[1]));
            metaDelivered = true;
          } catch { /* Wait for the rest of the metadata. */ }
        }
      }
    }

    const metaMatch = buffer.match(/\n\|META\|:(\{[^\n]*\})/);
    if (metaMatch && !metaDelivered) {
      try {
        callbacks.onMeta?.(JSON.parse(metaMatch[1]));
      } catch {
        // ignore malformed meta
      }
    }
    const titleMatch = buffer.match(/\n\|TITLE\|:([^\n]+)/);
    if (titleMatch) {
      callbacks.onTitle?.(titleMatch[1].trim());
    }
  } catch (error) {
    const errorMsg = error instanceof Error && error.name === 'TimeoutError'
      ? 'The assistant took too long to respond. Please try again.'
      : error instanceof Error ? error.message : 'Multi-agent stream interrupted';
    callbacks.onToken(`⚠️ Service Error: ${errorMsg}. Please ensure the ElderShield multi-agent backend is online.`);
    throw new Error(errorMsg);
  }
}

export async function fetchHistory(riskLevel?: string): Promise<HistoryItemSummary[]> {
  const params = new URLSearchParams({ limit: '30' });
  if (riskLevel) params.set('risk_level', riskLevel);
  const res = await fetch(`${V1}/history?${params.toString()}`);
  if (!res.ok) throw new Error(`History fetch failed (${res.status})`);
  const data = await res.json();
  return data.items || [];
}

export async function fetchContacts(): Promise<TrustedContact[]> {
  const res = await fetch(`${V1}/contacts`);
  if (!res.ok) throw new Error(`Contacts fetch failed (${res.status})`);
  return await res.json();
}

export async function createContact(payload: {
  display_name: string;
  relationship: string;
  contact_value: string;
  consent_status: 'granted' | 'pending';
}): Promise<TrustedContact> {
  const res = await fetch(`${V1}/contacts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Failed to save trusted contact (${res.status})`);
  }
  return res.json();
}

export async function createAlertPreview(payload: {
  scam_check_id?: string | null;
  trusted_contact_id: string;
  risk_level: string;
  category: string;
  language: LanguageCode;
}): Promise<AlertPreviewResponse> {
  const res = await fetch(`${V1}/alerts/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Could not create alert preview (${res.status})`);
  }
  return res.json();
}

/** Synthesize spoken WAV audio using Google Gemini Neural TTS via backend */
export async function fetchGeminiSpeechAudio(
  text: string,
  language: LanguageCode,
): Promise<Blob> {
  const res = await fetch(`${V1}/voice/speak`, {
    method: 'POST',
    signal: AbortSignal.timeout(7500),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Gemini speech synthesis failed (${res.status})`);
  }
  return res.blob();
}

export async function fetchDailyRoutine(
  elderId: string = 'default_elder',
  dateStr?: string,
): Promise<DailyRoutineResponse> {
  const q = new URLSearchParams({ elder_id: elderId });
  if (dateStr) q.set('date', dateStr);
  const res = await fetch(`${V1}/routine?${q.toString()}`);
  if (!res.ok) throw new Error(`Failed to load routine (${res.status})`);
  return res.json();
}

export async function logMedicineIntake(payload: {
  elder_id?: string;
  medicine_name: string;
  slot: MedicineSlot;
  notes?: string;
}): Promise<{ status: string; slot: string; medicine_name: string; logged_at: string }> {
  const res = await fetch(`${V1}/routine/medicine`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ elder_id: 'default_elder', ...payload }),
  });
  if (!res.ok) throw new Error(`Failed to log intake (${res.status})`);
  return res.json();
}

export async function fetchAppointments(
  elderId: string = 'default_elder',
): Promise<DoctorAppointment[]> {
  const res = await fetch(
    `${V1}/routine/appointments?elder_id=${encodeURIComponent(elderId)}`,
  );
  if (!res.ok) throw new Error(`Failed to fetch appointments (${res.status})`);
  return res.json();
}

export async function createAppointment(payload: {
  elder_id?: string;
  doctor_name: string;
  specialty?: string;
  clinic_or_hospital?: string;
  appointment_time: string;
  phone?: string;
  notes?: string;
}): Promise<DoctorAppointment> {
  const res = await fetch(`${V1}/routine/appointments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ elder_id: 'default_elder', ...payload }),
  });
  if (!res.ok) throw new Error(`Failed to create appointment (${res.status})`);
  return res.json();
}

export async function fetchCheckInStatus(
  elderId: string = 'default_elder',
): Promise<WellnessCheckInStatus> {
  const res = await fetch(
    `${V1}/checkin/status?elder_id=${encodeURIComponent(elderId)}`,
  );
  if (!res.ok) throw new Error(`Failed to fetch check-in status (${res.status})`);
  return res.json();
}

export async function logWellnessCheckIn(payload: {
  elder_id?: string;
  mood?: string;
  reported_physical?: string;
  alert_family_if_missed?: boolean;
  notes?: string;
}): Promise<WellnessCheckInRecord> {
  const res = await fetch(`${V1}/checkin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      elder_id: 'default_elder',
      mood: 'calm',
      reported_physical: 'good',
      alert_family_if_missed: true,
      ...payload,
    }),
  });
  if (!res.ok) throw new Error(`Failed to log wellness check-in (${res.status})`);
  return res.json();
}

export interface ElderNote {
  note_id: string;
  elder_id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  source: string;
  created_at: string;
  reminder_at?: string | null;
  is_task?: boolean;
  completed?: boolean;
}

export async function fetchNotes(limit: number = 50): Promise<ElderNote[]> {
  const res = await fetch(`${V1}/notes?limit=${limit}`);
  if (!res.ok) throw new Error(`Failed to load notes (${res.status})`);
  return res.json();
}

export async function createNote(payload: {
  title: string;
  content: string;
  category?: 'medicine' | 'doctor' | 'reminder' | 'family' | 'general';
  tags?: string[];
  reminder_at?: string | null;
  is_task?: boolean;
}): Promise<ElderNote> {
  const res = await fetch(`${V1}/notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to save note (${res.status})`);
  return res.json();
}

export async function updateNote(noteId: string, payload: { reminder_at?: string | null; completed?: boolean }): Promise<ElderNote> {
  const res = await fetch(`${V1}/notes/${encodeURIComponent(noteId)}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Could not update item.');
  return res.json();
}

export async function deleteNote(noteId: string): Promise<void> {
  const res = await fetch(`${V1}/notes/${encodeURIComponent(noteId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`Failed to delete note (${res.status})`);
}
