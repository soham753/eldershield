import { useCallback, useEffect, useState } from 'react';
import { Bell, CalendarDays, CheckCircle2, FileText, Trash2 } from 'lucide-react';
import { formatLocalizedDate, STRINGS } from '../i18n';
import { createNote, deleteNote, fetchNotes, updateNote, type ElderNote } from '../services/api';
import type { LanguageCode } from '../types/api';

function toLocalDatetimeValue(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function NotesPage({
  mode,
  language,
  storageAvailable = true,
  useLocalizedNumerals = false,
}: {
  mode: 'notes' | 'schedule';
  language: LanguageCode;
  storageAvailable?: boolean;
  useLocalizedNumerals?: boolean;
}) {
  const t = STRINGS[language];
  const isSchedule = mode === 'schedule';
  const [items, setItems] = useState<ElderNote[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [reminder, setReminder] = useState('');
  const [draftReminders, setDraftReminders] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const next = await fetchNotes();
      setItems(next);
      setDraftReminders((prev) => {
        const mapped: Record<string, string> = { ...prev };
        for (const item of next) {
          if (!(item.note_id in mapped)) {
            mapped[item.note_id] = toLocalDatetimeValue(item.reminder_at);
          }
        }
        return mapped;
      });
      setError('');
    } catch {
      setError(t.loadItemsFailed);
    }
  }, [t.loadItemsFailed]);

  useEffect(() => {
    void refresh();
  }, [refresh, mode, storageAvailable]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || (isSchedule && !reminder)) return;
    let reminderIso: string | null = null;
    if (reminder) {
      const parsed = new Date(reminder);
      if (Number.isNaN(parsed.getTime())) {
        setError(t.invalidReminderDate);
        return;
      }
      reminderIso = parsed.toISOString();
    }
    setSaving(true);
    try {
      await createNote({
        title: title.trim(),
        content: content.trim() || title.trim(),
        category: 'reminder',
        is_task: isSchedule,
        reminder_at: reminderIso,
      });
      setTitle('');
      setContent('');
      setReminder('');
      await refresh();
    } catch {
      setError(t.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  const editReminder = async (item: ElderNote, value: string) => {
    let reminderIso: string | null = null;
    if (value) {
      const parsed = new Date(value);
      if (Number.isNaN(parsed.getTime())) {
        setError(t.invalidReminderDate);
        return;
      }
      reminderIso = parsed.toISOString();
    }
    try {
      await updateNote(item.note_id, { reminder_at: reminderIso });
      setDraftReminders((prev) => ({ ...prev, [item.note_id]: value }));
      await refresh();
    } catch {
      setError(t.updateReminderFailed);
    }
  };

  const displayed = items.filter((item) => (isSchedule ? item.is_task || item.reminder_at : !item.is_task));
  return (
    <>
      <div className="top">
        <div>
          <h1>{isSchedule ? t.scheduleTitle : t.notesTitle}</h1>
          <p>{isSchedule ? t.scheduleSubtitle : t.notesSubtitle}</p>
        </div>
      </div>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <section className="card">
          <h2>{isSchedule ? t.addTaskTitle : t.createNoteTitle}</h2>
          <form onSubmit={save} className="flex flex-col gap-4">
            <label className="font-semibold">
              {isSchedule ? t.taskFieldLabel : t.titleFieldLabel}
              <input
                className="note-field"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={150}
                placeholder={isSchedule ? t.taskPlaceholder : t.notePlaceholder}
              />
            </label>
            <label className="font-semibold">
              {t.detailsFieldLabel} <span className="text-mut font-normal">{t.optionalLabel}</span>
              <textarea
                className="note-field"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                maxLength={2000}
                rows={3}
                placeholder={t.detailsPlaceholder}
              />
            </label>
            <label className="font-semibold">
              {isSchedule ? t.dateTimeLabel : t.reminderOptionalLabel}
              <input
                className="note-field"
                type="datetime-local"
                value={reminder}
                onChange={(e) => setReminder(e.target.value)}
                required={isSchedule}
              />
            </label>
            <p className="text-sm text-mut">{t.reminderOpenHint}</p>
            <button className="btn b-blue" disabled={saving}>
              {saving ? t.savingLabel : isSchedule ? t.saveTaskBtn : t.saveNoteBtn}
            </button>
          </form>
        </section>
        <section className="card">
          <h2>{isSchedule ? t.tasksAndRemindersTitle : t.yourNotesTitle}</h2>
          {error && (
            <p role="alert" className="text-bad">
              {error}{' '}
              <button type="button" onClick={() => void refresh()} className="underline">
                {t.retryBtn}
              </button>
            </p>
          )}
          {!displayed.length && !error && (
            <p className="routine-empty">{isSchedule ? t.noTasksYet : t.noNotesYet}</p>
          )}
          <div className="flex flex-col gap-3">
            {displayed.map((item) => {
              const draftVal = draftReminders[item.note_id] ?? toLocalDatetimeValue(item.reminder_at);
              return (
                <article key={item.note_id} className="note-item">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        {item.is_task ? <CalendarDays size={19} /> : <FileText size={19} />}
                        <strong>{item.title}</strong>
                      </div>
                      <p className="text-mut mt-2 whitespace-pre-wrap">{item.content}</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`${item.title} — ${t.closeBtn}`}
                      onClick={async () => {
                        try {
                          await deleteNote(item.note_id);
                          await refresh();
                        } catch {
                          setError(t.deleteItemFailed);
                        }
                      }}
                    >
                      <Trash2 size={19} />
                    </button>
                  </div>
                  {item.reminder_at && (
                    <p className="note-reminder">
                      <Bell size={16} />{' '}
                      {formatLocalizedDate(item.reminder_at, language, useLocalizedNumerals)}
                    </p>
                  )}
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="note-reminder-label">
                      {item.reminder_at ? t.changeReminderLabel : t.setReminderLabel}
                      <input
                        type="datetime-local"
                        value={draftVal}
                        onChange={(e) =>
                          setDraftReminders((prev) => ({ ...prev, [item.note_id]: e.target.value }))
                        }
                      />
                    </label>
                    <button
                      type="button"
                      className="btn b-line"
                      style={{ width: 'auto', margin: 0, padding: '0.45rem 0.85rem' }}
                      disabled={!draftVal}
                      onClick={() => void editReminder(item, draftVal)}
                    >
                      {t.saveReminderBtn}
                    </button>
                  </div>
                  {item.reminder_at && (
                    <button
                      type="button"
                      className="text-sm text-blue underline"
                      onClick={() => void editReminder(item, '')}
                    >
                      {t.removeReminderBtn}
                    </button>
                  )}
                  {item.is_task && (
                    <button
                      type="button"
                      className="btn b-line"
                      onClick={async () => {
                        try {
                          await updateNote(item.note_id, { completed: !item.completed });
                          await refresh();
                        } catch {
                          setError(t.updateTaskFailed);
                        }
                      }}
                    >
                      <CheckCircle2 size={18} />
                      {item.completed ? t.completedUndoBtn : t.markCompletedBtn}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </>
  );
}
